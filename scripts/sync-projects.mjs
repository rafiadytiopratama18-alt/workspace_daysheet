#!/usr/bin/env node
/**
 * Daysheet Portofolio — GitHub Sync & Pure-Local Builder
 *
 * Tugas script ini:
 * 1. Clone atau `git pull` commit terakhir dari setiap repo di `config/projects.json`
 * 2. Install dependensi jika dibutuhkan dan belum up-to-date
 * 3. Build ulang setiap project dalam mode PURE-LOCAL (0% Supabase) ke `public/apps/<id>/`
 * 4. Menyalin aset root publik yang direferensikan sub-aplikasi ke `public/`
 * 5. Menulis manifest commit terbaru ke `src/generated/repos-manifest.json`
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const configPath = path.join(rootDir, "config", "projects.json");
const manifestOutPath = path.join(rootDir, "src", "generated", "repos-manifest.json");
const publicDir = path.join(rootDir, "public");

const args = new Set(process.argv.slice(2));
const skipInstall = args.has("--skip-install");
const skipPull = args.has("--skip-pull");
const optimizeOnly = args.has("--optimize-html-only");
const onlyArg = process.argv.find((a) => a.startsWith("--only="));
const onlyId = onlyArg ? onlyArg.split("=")[1] : null;

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
const npxCmd = isWin ? "npx.cmd" : "npx";
const githubToken = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();

function log(msg) {
  console.log(`[daysheet-sync] ${msg}`);
}

function withAuthUrl(gitUrl) {
  if (!githubToken || !gitUrl.startsWith("https://github.com/")) return gitUrl;
  return gitUrl.replace("https://github.com/", `https://x-access-token:${githubToken}@github.com/`);
}

function run(command, cmdArgs, options = {}) {
  const cwd = options.cwd || rootDir;
  const safeArgs = cmdArgs.map((a) => (githubToken ? a.replaceAll(githubToken, "***") : a));
  const label = `${command} ${safeArgs.join(" ")}`;
  log(`> (${path.relative(rootDir, cwd) || "."}) ${label}`);
  const result = spawnSync(command, cmdArgs, {
    cwd,
    stdio: options.capture ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: isWin && command.endsWith(".cmd"),
    encoding: "utf8",
    env: { ...process.env, ...(options.env || {}) },
  });
  if (result.error) {
    throw new Error(`Gagal menjalankan "${label}": ${result.error.message}`);
  }
  if (result.status !== 0) {
    const stderr = options.capture ? result.stderr : "";
    throw new Error(`Command gagal (exit ${result.status}): ${label}\n${stderr}`);
  }
  return options.capture ? (result.stdout || "").trim() : "";
}

function sha256File(filePath) {
  if (!fs.existsSync(filePath)) return "";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry.startsWith(".")) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function ensureDependencies(project, repoPath) {
  if (project.buildMode !== "vite") return;
  const pkgFile = path.join(repoPath, "package.json");
  if (!fs.existsSync(pkgFile)) return;

  const nodeModulesDir = path.join(repoPath, "node_modules");
  const lockFile = path.join(repoPath, "package-lock.json");
  const stampFile = path.join(nodeModulesDir, ".daysheet-deps-hash");
  const currentHash = sha256File(fs.existsSync(lockFile) ? lockFile : pkgFile);

  if (skipInstall && fs.existsSync(nodeModulesDir)) {
    log(`Melewati npm install (--skip-install) untuk ${path.basename(repoPath)}`);
    return;
  }

  if (fs.existsSync(nodeModulesDir) && fs.existsSync(stampFile)) {
    const prevHash = fs.readFileSync(stampFile, "utf8").trim();
    if (prevHash === currentHash) {
      log(`Dependensi ${path.basename(repoPath)} sudah up-to-date.`);
      return;
    }
  }

  log(`Menginstal dependensi untuk ${path.basename(repoPath)}...`);
  run(npmCmd, ["install", "--no-audit", "--no-fund"], { cwd: repoPath });
  if (fs.existsSync(nodeModulesDir)) {
    fs.writeFileSync(stampFile, currentHash, "utf8");
  }
}

function syncGitRepo(project) {
  const repoPath = path.join(rootDir, project.repoDir);
  fs.mkdirSync(path.dirname(repoPath), { recursive: true });
  const remoteUrl = withAuthUrl(project.gitUrl);

  if (!fs.existsSync(path.join(repoPath, ".git"))) {
    log(`Clone repository ${project.gitUrl} -> ${project.repoDir}`);
    run("git", ["clone", "--branch", project.branch, "--depth", "15", remoteUrl, repoPath]);
  } else if (!skipPull) {
    log(`Menarik commit terbaru untuk ${project.name} (${project.branch})...`);
    if (githubToken) {
      run("git", ["remote", "set-url", "origin", remoteUrl], { cwd: repoPath });
    }
    run("git", ["fetch", "origin", project.branch, "--depth", "15"], { cwd: repoPath });
    run("git", ["reset", "--hard", `origin/${project.branch}`], { cwd: repoPath });
    run("git", ["clean", "-fd", "-e", "node_modules"], { cwd: repoPath });
  } else {
    log(`Melewati git pull (--skip-pull) untuk ${project.name}`);
  }

  const format = "%H%x1f%h%x1f%s%x1f%an%x1f%aI";
  const rawLog = run("git", ["log", "-n", "8", `--pretty=format:${format}`], {
    cwd: repoPath,
    capture: true,
  });

  const commits = rawLog
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [sha, shortSha, message, author, date] = line.split("\x1f");
      return {
        sha,
        shortSha,
        message,
        author,
        date,
        url: `${project.repoUrl}/commit/${sha}`,
      };
    });

  return {
    repoPath,
    latestCommit: commits[0] || null,
    recentCommits: commits,
  };
}

function buildStaticWeddingApp(project, repoPath) {
  const outDir = path.join(publicDir, "apps", project.id);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const staticFiles = [
    "app.js",
    "database.js",
    "style.css",
    "gudetama.css",
    "logo-daysheet.png",
    "wedding1.jpeg",
  ];
  for (const file of staticFiles) {
    const src = path.join(repoPath, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(outDir, file));
    }
  }

  const shimSrc = path.join(rootDir, "adapters", "wedding", "local-supabase-shim.js");
  fs.copyFileSync(shimSrc, path.join(outDir, "local-supabase-shim.js"));

  let html = fs.readFileSync(path.join(repoPath, "index.html"), "utf8");
  html = html.replace(
    /<script\s+src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js[^"]*"><\/script>\s*<script\s+src="supabase-config\.js[^"]*"><\/script>/i,
    `<script src="local-supabase-shim.js"></script>`,
  );
  html = html.replace(/Memuat data dari Supabase\.\.\./g, "Memuat data...");
  fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
  log(`Berhasil membangun ${project.name} (static pure-local) ke public/apps/${project.id}`);
}

function buildStaticInvNandoApp(project, repoPath) {
  const outDir = path.join(publicDir, "apps", project.id);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  copyRecursive(path.join(repoPath, "assets"), path.join(outDir, "assets"));
  copyRecursive(path.join(repoPath, "src"), path.join(outDir, "src"));

  // Replace original demo credentials in copied JS files (without modifying upstream repo)
  const rewriteInvNandoCreds = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        rewriteInvNandoCreds(full);
      } else if (entry.name.endsWith(".js")) {
        const raw = fs.readFileSync(full, "utf8");
        const next = raw
          .replace(/master@istock\.id/g, "demo.owner@ponsel.local")
          .replace(/jaksel@istock\.id/g, "demo.jaksel@ponsel.local")
          .replace(/bandung@istock\.id/g, "demo.bandung@ponsel.local")
          .replace(/'master123'/g, "'istockdemo26'")
          .replace(/"master123"/g, '"istockdemo26"')
          .replace(/'karyawan123'/g, "'cabangdemo26'")
          .replace(/"karyawan123"/g, '"cabangdemo26"');
        if (next !== raw) fs.writeFileSync(full, next, "utf8");
      }
    }
  };
  rewriteInvNandoCreds(path.join(outDir, "src"));

  const bootstrapSrc = path.join(rootDir, "adapters", "inv-nando", "local-bootstrap.js");
  fs.copyFileSync(bootstrapSrc, path.join(outDir, "local-bootstrap.js"));

  // Remove unused 2.6MB banner PNG from copied output to keep deployments lean
  const unusedBanner = path.join(outDir, "assets", "img", "banner-iphones.png");
  if (fs.existsSync(unusedBanner)) {
    fs.unlinkSync(unusedBanner);
  }

  let html = fs.readFileSync(path.join(repoPath, "index.html"), "utf8");
  html = html.replace(
    /(<script\s+type="module"\s+src="\.\/src\/app\.js[^"]*"><\/script>)/i,
    `<script src="./local-bootstrap.js"></script>\n  $1`,
  );
  fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
  log(`Berhasil membangun ${project.name} (static pure-local) ke public/apps/${project.id}`);
}

/**
 * Post-processes built app index.html (inside public/apps/<id>/ only, never repos/):
 * 1. Converts render-blocking Google Fonts <link rel="stylesheet"> into non-blocking media="print" onload
 * 2. Strips dead/unused preconnect hints (workers.dev / cdn.jsdelivr.net)
 * Idempotent: safe to run repeatedly and cleans any prior preload/noscript wrappers.
 */
function optimizeBuiltAppHtml(appDir) {
  const htmlPath = path.join(appDir, "index.html");
  if (!fs.existsSync(htmlPath)) return;
  let html = fs.readFileSync(htmlPath, "utf8");
  const original = html;

  // Remove dead external preconnect / dns-prefetch tags
  html = html.replace(
    /[ \t]*<link[^>]+href=["'](?:https?:)?\/\/(?:inventory-ria\.laptopasoy123\.workers\.dev|cdn\.jsdelivr\.net)[^"']*["'][^>]*>\r?\n?/gi,
    "",
  );

  // Normalize any previously injected preload+noscript Google Fonts wrappers cleanly
  html = html.replace(
    /<link\b[^>]*rel=["']preload["'][^>]*href=["'](https:\/\/fonts\.googleapis\.com\/css2[^"']*)["'][^>]*>(?:<noscript>[\s\S]*?<\/noscript>)+/gi,
    (_m, href) => `<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'" />`,
  );

  // Convert standard render-blocking Google Fonts stylesheets to non-blocking media="print" onload
  html = html.replace(
    /<link\b([^>]*href=["']https:\/\/fonts\.googleapis\.com\/css2[^"']*["'][^>]*)>/gi,
    (fullMatch, attrs) => {
      if (/onload=/i.test(attrs) || !/rel=["']stylesheet["']/i.test(attrs)) {
        return fullMatch;
      }
      const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
      if (!hrefMatch) return fullMatch;
      return `<link rel="stylesheet" href="${hrefMatch[1]}" media="print" onload="this.media='all'" />`;
    },
  );

  if (html !== original) {
    fs.writeFileSync(htmlPath, html, "utf8");
  }
}

function findViteBin(repoPath) {
  const candidates = [
    path.join(repoPath, "node_modules", "vite", "bin", "vite.js"),
    path.join(repoPath, "apps", "web", "node_modules", "vite", "bin", "vite.js"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function buildPureLocalApp(project, repoPath) {
  if (project.buildMode === "static-wedding") {
    buildStaticWeddingApp(project, repoPath);
    return;
  }
  if (project.buildMode === "static-inv-nando") {
    buildStaticInvNandoApp(project, repoPath);
    return;
  }

  const viteConfigPath = project.viteConfig ? path.join(rootDir, project.viteConfig) : null;
  if (!viteConfigPath || !fs.existsSync(viteConfigPath)) {
    throw new Error(`Adapter Vite config tidak ditemukan untuk project: ${project.id}`);
  }

  log(`Membangun ${project.name} dalam mode PURE-LOCAL (tanpa Supabase)...`);
  const viteBin = findViteBin(repoPath);
  if (viteBin) {
    run(process.execPath, [viteBin, "build", "--config", viteConfigPath], { cwd: repoPath });
  } else {
    run(npxCmd, ["vite", "build", "--config", `"${viteConfigPath}"`], { cwd: repoPath });
  }
}

function syncSharedPublicAssets() {
  fs.mkdirSync(publicDir, { recursive: true });
  const copies = [
    [path.join(rootDir, "repos", "FieldForceHub", "public", "daysheet-logo.png"), "daysheet-logo.png"],
    [path.join(rootDir, "repos", "inventory_plat", "public", "gbw-stamp.png"), "gbw-stamp.png"],
    [path.join(rootDir, "repos", "Putri-sayur", "public", "daysheet-loading-logo.png"), "daysheet-loading-logo.png"],
    [path.join(rootDir, "repos", "Putri-sayur", "public", "store-logo-default.svg"), "store-logo-default.svg"],
    [path.join(rootDir, "repos", "dakar-andi", "public", "logo-bsm.png"), "logo-bsm.png"],
    [path.join(rootDir, "repos", "dakar-andi", "public", "logo-bsm-dark.png"), "logo-bsm-dark.png"],
    [path.join(rootDir, "repos", "dakar-andi", "public", "logo-bsm-emblem.png"), "logo-bsm-emblem.png"],
    [path.join(rootDir, "repos", "dakar-andi", "public", "maplibre-gl-worker.mjs"), "maplibre-gl-worker.mjs"],
    [path.join(rootDir, "repos", "System_Daysheet", "public", "logo-daysheet.png"), "logo-daysheet.png"],
    [path.join(rootDir, "repos", "System_Daysheet", "public", "logo-daymoment.svg"), "logo-daymoment.svg"],
    [path.join(rootDir, "repos", "inv_jcf", "client", "public", "jcf-logo.png"), "jcf-logo.png"],
  ];

  for (const [src, targetName] of copies) {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(publicDir, targetName));
    }
  }
}

function loadExistingManifest() {
  if (!fs.existsSync(manifestOutPath)) return { syncedAt: null, projects: {} };
  try {
    return JSON.parse(fs.readFileSync(manifestOutPath, "utf8"));
  } catch {
    return { syncedAt: null, projects: {} };
  }
}

async function main() {
  if (optimizeOnly) {
    for (const base of [path.join(publicDir, "apps"), path.join(rootDir, "prebuilt-apps")]) {
      if (!fs.existsSync(base)) continue;
      for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          optimizeBuiltAppHtml(path.join(base, entry.name));
        }
      }
    }
    log("Optimasi HTML seluruh aplikasi selesai.");
    return;
  }

  const startedAt = Date.now();
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const existingManifest = loadExistingManifest();
  const projectsManifest = { ...(existingManifest.projects || {}) };

  const targets = onlyId
    ? config.projects.filter((p) => p.id === onlyId)
    : config.projects;

  if (targets.length === 0) {
    throw new Error(`Project "${onlyId}" tidak ditemukan di config/projects.json`);
  }

  for (const project of targets) {
    log(`=== Memproses ${project.name} (${project.repoOwner}/${project.repoName}) ===`);
    try {
      const { repoPath, latestCommit, recentCommits } = syncGitRepo(project);
      ensureDependencies(project, repoPath);
      buildPureLocalApp(project, repoPath);
      optimizeBuiltAppHtml(path.join(publicDir, "apps", project.id));

      projectsManifest[project.id] = {
        id: project.id,
        repoOwner: project.repoOwner,
        repoName: project.repoName,
        branch: project.branch,
        builtAt: new Date().toISOString(),
        latestCommit,
        recentCommits,
      };
    } catch (err) {
      const fallbackDir = path.join(rootDir, "prebuilt-apps", project.id);
      if (fs.existsSync(path.join(fallbackDir, "index.html"))) {
        log(
          `Peringatan: gagal menarik ${project.repoOwner}/${project.repoName} (${
            err instanceof Error ? err.message : String(err)
          }). Menggunakan snapshot prebuilt-apps/${project.id} (set GITHUB_TOKEN atau ubah repo ke Public agar auto-sync aktif).`,
        );
        const outDir = path.join(publicDir, "apps", project.id);
        fs.rmSync(outDir, { recursive: true, force: true });
        copyRecursive(fallbackDir, outDir);
        optimizeBuiltAppHtml(outDir);
      } else {
        throw err;
      }
    }
  }

  syncSharedPublicAssets();

  const finalManifest = {
    syncedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    projects: projectsManifest,
  };

  fs.mkdirSync(path.dirname(manifestOutPath), { recursive: true });
  fs.writeFileSync(manifestOutPath, JSON.stringify(finalManifest, null, 2), "utf8");
  log(`Selesai! Manifest tersimpan di src/generated/repos-manifest.json (${Math.round(finalManifest.durationMs / 1000)}s).`);
}

main().catch((err) => {
  console.error(`[daysheet-sync] ERROR:`, err instanceof Error ? err.message : err);
  process.exit(1);
});

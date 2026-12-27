#!/usr/bin/env node
/**
 * Daysheet Portofolio — GitHub Sync & Pure-Local Builder
 *
 * Tugas script ini:
 * 1. Clone atau `git pull` commit terakhir dari setiap repo GitHub di `config/projects.json`
 * 2. Install dependensi jika belum ada atau jika package-lock.json berubah
 * 3. Build ulang setiap project dalam mode PURE-LOCAL (0% Supabase) ke `public/apps/<id>/`
 * 4. Menyalin aset branding Daysheet (`daysheet-logo.png`, `gbw-stamp.png`) ke `public/`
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
const onlyArg = process.argv.find((a) => a.startsWith("--only="));
const onlyId = onlyArg ? onlyArg.split("=")[1] : null;

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
const npxCmd = isWin ? "npx.cmd" : "npx";

function log(msg) {
  console.log(`[daysheet-sync] ${msg}`);
}

function run(command, cmdArgs, options = {}) {
  const cwd = options.cwd || rootDir;
  const label = `${command} ${cmdArgs.join(" ")}`;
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

function ensureDependencies(repoPath) {
  const nodeModulesDir = path.join(repoPath, "node_modules");
  const lockFile = path.join(repoPath, "package-lock.json");
  const pkgFile = path.join(repoPath, "package.json");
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

  if (!fs.existsSync(path.join(repoPath, ".git"))) {
    log(`Clone repository ${project.gitUrl} -> ${project.repoDir}`);
    run("git", ["clone", "--branch", project.branch, "--depth", "15", project.gitUrl, repoPath]);
  } else if (!skipPull) {
    log(`Menarik commit terbaru untuk ${project.name} (${project.branch})...`);
    run("git", ["fetch", "origin", project.branch, "--depth", "15"], { cwd: repoPath });
    run("git", ["reset", "--hard", `origin/${project.branch}`], { cwd: repoPath });
    run("git", ["clean", "-fd", "-e", "node_modules"], { cwd: repoPath });
  } else {
    log(`Melewati git pull (--skip-pull) untuk ${project.name}`);
  }

  // Ambil metadata commit terakhir + 8 commit terakhir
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

function buildPureLocalApp(project, repoPath) {
  const adapterConfigMap = {
    "fieldforce-hub": path.join(rootDir, "adapters", "fieldforce", "vite.config.local.mjs"),
    "inventory-plat": path.join(rootDir, "adapters", "inventory-plat", "vite.config.local.mjs"),
  };

  const viteConfigPath = adapterConfigMap[project.id];
  if (!viteConfigPath || !fs.existsSync(viteConfigPath)) {
    throw new Error(`Adapter Vite config tidak ditemukan untuk project: ${project.id}`);
  }

  log(`Membangun ${project.name} dalam mode PURE-LOCAL (tanpa Supabase)...`);
  const viteBin = path.join(repoPath, "node_modules", "vite", "bin", "vite.js");
  if (fs.existsSync(viteBin)) {
    run(process.execPath, [viteBin, "build", "--config", viteConfigPath], { cwd: repoPath });
  } else {
    run(npxCmd, ["vite", "build", "--config", `"${viteConfigPath}"`], { cwd: repoPath });
  }
}

function syncSharedPublicAssets() {
  fs.mkdirSync(publicDir, { recursive: true });
  const ffPublic = path.join(rootDir, "repos", "FieldForceHub", "public");
  const invPublic = path.join(rootDir, "repos", "inventory_plat", "public");

  // Prefer higher-resolution daysheet-logo.png from FieldForceHub if available
  const logoCandidates = [
    path.join(ffPublic, "daysheet-logo.png"),
    path.join(invPublic, "daysheet-logo.png"),
  ];
  for (const src of logoCandidates) {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(publicDir, "daysheet-logo.png"));
      break;
    }
  }

  const stampSrc = path.join(invPublic, "gbw-stamp.png");
  if (fs.existsSync(stampSrc)) {
    fs.copyFileSync(stampSrc, path.join(publicDir, "gbw-stamp.png"));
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
    const { repoPath, latestCommit, recentCommits } = syncGitRepo(project);
    ensureDependencies(repoPath);
    buildPureLocalApp(project, repoPath);

    projectsManifest[project.id] = {
      id: project.id,
      repoOwner: project.repoOwner,
      repoName: project.repoName,
      branch: project.branch,
      builtAt: new Date().toISOString(),
      latestCommit,
      recentCommits,
    };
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

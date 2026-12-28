import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(__dirname, "src", "generated", "repos-manifest.json");
const syncScriptPath = path.join(__dirname, "scripts", "sync-projects.mjs");
const publicAppsDir = path.join(__dirname, "public", "apps");
const distAppsDir = path.join(__dirname, "dist", "apps");

let syncInProgress = false;
let lastSyncLogs: string[] = [];
let lastSyncError: string | null = null;
let lastSyncFinishedAt: string | null = null;

function createEmbeddedAppsMiddleware(appsBaseDir: string) {
  return (req: any, res: any, next: any) => {
    const rawUrl = req.url || "";
    const pathname = rawUrl.split("?")[0];
    const match = pathname.match(/^\/apps\/([a-z0-9-]+)(\/|\/index\.html)?$/i);
    if (!match) {
      next();
      return;
    }

    const appId = match[1];
    const suffix = match[2] || "";
    const htmlPath = path.join(appsBaseDir, appId, "index.html");

    if (!fs.existsSync(htmlPath)) {
      next();
      return;
    }

    // Ensure trailing slash when visiting /apps/<id> so relative ./assets/ resolves inside /apps/<id>/
    if (suffix === "") {
      res.statusCode = 302;
      res.setHeader("Location", `/apps/${appId}/`);
      res.end();
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(fs.readFileSync(htmlPath));
  };
}

function collectAppsPreloadMap(appsBaseDir: string): Record<string, { scripts: string[]; styles: string[] }> {
  const map: Record<string, { scripts: string[]; styles: string[] }> = {};
  if (!fs.existsSync(appsBaseDir)) return map;

  for (const entry of fs.readdirSync(appsBaseDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const htmlPath = path.join(appsBaseDir, id, "index.html");
    if (!fs.existsSync(htmlPath)) continue;

    const html = fs.readFileSync(htmlPath, "utf8");
    const scripts: string[] = [];
    const styles: string[] = [];

    const toAbs = (raw: string) => {
      const clean = raw.trim();
      if (!clean || /^https?:\/\//i.test(clean) || clean.startsWith("//") || clean.startsWith("data:")) {
        return null;
      }
      if (clean.startsWith("/")) return clean;
      return `/apps/${id}/${clean.replace(/^\.\//, "")}`;
    };

    for (const m of html.matchAll(/<script[^>]+src=["']([^"']+)["'][^>]*>/gi)) {
      const abs = toAbs(m[1]);
      if (abs && !scripts.includes(abs)) scripts.push(abs);
    }
    for (const m of html.matchAll(/<link[^>]+rel=["']modulepreload["'][^>]+href=["']([^"']+)["'][^>]*>/gi)) {
      const abs = toAbs(m[1]);
      if (abs && !scripts.includes(abs)) scripts.push(abs);
    }
    for (const m of html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["'][^>]*>/gi)) {
      const abs = toAbs(m[1]);
      if (abs && !styles.includes(abs)) styles.push(abs);
    }

    map[id] = { scripts: scripts.slice(0, 5), styles: styles.slice(0, 4) };
  }

  return map;
}

function buildPrebootSnippet(preloadMap: Record<string, { scripts: string[]; styles: string[] }>): string {
  const serialized = JSON.stringify(preloadMap).replace(/</g, "\\u003c");
  return `<script>(function(){var M=${serialized};window.__DAYSHEET_PRELOAD__=M;var h=document.head;function add(rel,href,asT,co){var l=document.createElement("link");l.rel=rel;l.href=href;if(asT)l.as=asT;if(co)l.crossOrigin="anonymous";h.appendChild(l);}var p=new URLSearchParams(location.search);var ws=p.get("workspace");if(ws&&M[ws]){add("preload","/apps/"+ws+"/","document");var e=M[ws];for(var i=0;i<e.styles.length;i++)add("preload",e.styles[i],"style");for(var j=0;j<e.scripts.length;j++)add("preload",e.scripts[j],"script",true);}else if(!/^\\/admin\\b/i.test(location.pathname)){add("preload","/models/daysheet-desk.glb","fetch",true);}})();</script>`;
}

function daysheetLocalSyncPlugin(): Plugin {
  return {
    name: "daysheet-local-sync-api",
    transformIndexHtml(html) {
      const preloadMap = collectAppsPreloadMap(publicAppsDir);
      const snippet = buildPrebootSnippet(preloadMap);
      return html.replace("<!--__DAYSHEET_PREBOOT__-->", snippet);
    },
    configureServer(server) {
      server.middlewares.use(createEmbeddedAppsMiddleware(publicAppsDir));
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || "";
        const pathname = rawUrl.split("?")[0];

        if (pathname === "/__daysheet/status" && req.method === "GET") {
          let manifest = null;
          try {
            if (fs.existsSync(manifestPath)) {
              manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
            }
          } catch {
            manifest = null;
          }
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(
            JSON.stringify({
              localSyncAvailable: true,
              syncInProgress,
              lastSyncError,
              lastSyncFinishedAt,
              logs: lastSyncLogs.slice(-40),
              manifest,
            }),
          );
          return;
        }

        if (pathname === "/__daysheet/sync" && req.method === "POST") {
          if (syncInProgress) {
            res.statusCode = 409;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: false, error: "Sinkronisasi sedang berjalan..." }));
            return;
          }

          const urlObj = new URL(rawUrl, "http://localhost");
          const only = urlObj.searchParams.get("only");

          syncInProgress = true;
          lastSyncLogs = [`Memulai sinkronisasi GitHub${only ? ` (${only})` : " (semua project)"}...`];
          lastSyncError = null;

          const spawnArgs = [syncScriptPath];
          if (only && /^[a-z0-9-]+$/i.test(only)) {
            spawnArgs.push(`--only=${only}`);
          }

          const child = spawn(process.execPath, spawnArgs, {
            cwd: __dirname,
            stdio: ["ignore", "pipe", "pipe"],
          });

          const pushLines = (chunk: Buffer) => {
            const lines = chunk
              .toString("utf8")
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean);
            lastSyncLogs.push(...lines);
            if (lastSyncLogs.length > 100) {
              lastSyncLogs = lastSyncLogs.slice(-100);
            }
          };

          child.stdout.on("data", pushLines);
          child.stderr.on("data", pushLines);

          child.on("close", (code) => {
            syncInProgress = false;
            lastSyncFinishedAt = new Date().toISOString();
            if (code !== 0) {
              lastSyncError = `Proses sync selesai dengan kode error ${code}.`;
            } else {
              lastSyncLogs.push("Sinkronisasi & build pure-local berhasil!");
            }
          });

          child.on("error", (err) => {
            syncInProgress = false;
            lastSyncFinishedAt = new Date().toISOString();
            lastSyncError = err.message;
          });

          res.statusCode = 202;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: true, started: true }));
          return;
        }

        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(createEmbeddedAppsMiddleware(distAppsDir));
    },
    closeBundle() {
      const distIndex = path.join(__dirname, "dist", "index.html");
      const distAdminDir = path.join(__dirname, "dist", "admin");
      if (fs.existsSync(distIndex)) {
        fs.mkdirSync(distAdminDir, { recursive: true });
        fs.copyFileSync(distIndex, path.join(distAdminDir, "index.html"));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), daysheetLocalSyncPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) {
            return "vendor-three";
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/inv_jcf");
const clientRoot = path.resolve(repoRoot, "client");
const outDir = path.resolve(rootWorkspace, "public/apps/inv-jcf");

const browserBackendPath = path.resolve(__dirname, "browser-backend.ts");
const expressShimPath = path.resolve(__dirname, "shims/express.ts");
const cryptoShimPath = path.resolve(__dirname, "shims/crypto.ts");
const fsPathShimPath = path.resolve(__dirname, "shims/fs-path.ts");
const noopMwShimPath = path.resolve(__dirname, "shims/noop-mw.ts");
const pdfBuilderShimPath = path.resolve(__dirname, "shims/pdf-builder.ts");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");

function rewriteCheeseOpsSeedAndImages(code) {
  return code
    // Dedicated demo credentials (100% distinct from original repo accounts)
    .replace(/masterrules@gmail\.com/g, "jcf.direksi@cheeseops.local")
    .replace(/masterrules123/g, "jcfdemo26")
    .replace(/master@jcf\.internal/g, "jcf.owner@cheeseops.local")
    .replace(/admin@jcf\.internal/g, "jcf.admin@cheeseops.local")
    .replace(/supervisor@jcf\.internal/g, "jcf.supervisor@cheeseops.local")
    .replace(/produksi@jcf\.internal/g, "jcf.produksi@cheeseops.local")
    .replace(/gudang@jcf\.internal/g, "jcf.gudang@cheeseops.local")
    .replace(/pengiriman@jcf\.internal/g, "jcf.kirim@cheeseops.local")
    .replace(/viewer@jcf\.internal/g, "jcf.viewer@cheeseops.local")
    .replace(/condet@jcf\.internal/g, "jcf.condet@cheeseops.local")
    .replace(/kemang@jcf\.internal/g, "jcf.kemang@cheeseops.local")
    .replace(/pik@jcf\.internal/g, "jcf.pik@cheeseops.local")
    .replace(/bsd@jcf\.internal/g, "jcf.bsd@cheeseops.local")
    .replace(/CheeseOps2026!/g, "jcfdemo26")
    // Lightweight WebP product photos stored in /demo-media/jcf-*.webp
    .replace(/\/products\/chiffon-extra-cheese\.png/g, "/demo-media/jcf-chiffon-extra-cheese.webp")
    .replace(/\/products\/brownies-cheese\.png/g, "/demo-media/jcf-brownies-cheese.webp")
    .replace(/\/products\/brownies-almond\.png/g, "/demo-media/jcf-brownies-almond.webp")
    .replace(/\/products\/pie-susu\.png/g, "/demo-media/jcf-pie-susu.webp")
    .replace(/\/products\/banana-puff-choco-cheese\.png/g, "/demo-media/jcf-banana-puff-choco-cheese.webp")
    .replace(/\/products\/bolen-cheese\.jpg/g, "/demo-media/jcf-bolen-cheese.webp")
    .replace(/\/products\/bolen-choco-cheese\.jpg/g, "/demo-media/jcf-bolen-choco-cheese.webp")
    .replace(/\/products\/brownies-chocochips\.png/g, "/demo-media/jcf-brownies-chocochips.webp");
}

function pureLocalInvJcfPlugin() {
  return {
    name: "daysheet-inv-jcf-pure-local",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "node:crypto" || source === "crypto") return cryptoShimPath;
      if (source === "node:fs" || source === "fs" || source === "node:path" || source === "path") {
        return fsPathShimPath;
      }
      if (source === "express") return expressShimPath;
      if (source === "helmet" || source === "cors" || source === "express-rate-limit") {
        return noopMwShimPath;
      }
      if (
        importer &&
        importer.replace(/\\/g, "/").includes("/inv_jcf/server/") &&
        (source === "./pdfBuilder.ts" || source === "./pdfBuilder")
      ) {
        return pdfBuilderShimPath;
      }
      return null;
    },
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/inv_jcf/client/src/main.tsx")) {
        return {
          code: `import ${JSON.stringify(browserBackendPath)};\n` + code,
          map: null,
        };
      }
      if (normalized.endsWith("/inv_jcf/client/src/App.tsx")) {
        return {
          code: code.replace(/\bBrowserRouter\b/g, "HashRouter"),
          map: null,
        };
      }
      if (normalized.endsWith("/inv_jcf/client/src/context/RealtimeContext.tsx")) {
        // In pure-local mode, mark connected immediately and skip SSE EventSource loop
        const next = code.replace(
          /const connect = \(\) => \{/,
          `const connect = () => { setConnected(true); return;`,
        );
        return { code: next, map: null };
      }
      if (normalized.endsWith("/inv_jcf/server/store.ts")) {
        return { code: rewriteCheeseOpsSeedAndImages(code), map: null };
      }
      if (normalized.endsWith("/inv_jcf/client/src/pages/LoginPage.tsx")) {
        return { code: rewriteCheeseOpsSeedAndImages(code), map: null };
      }
      return null;
    },
    closeBundle() {
      // Remove duplicate heavy PNG/JPG product copies from public/apps/inv-jcf/products (we serve optimized /demo-media/jcf-*.webp)
      const dupProductsDir = path.join(outDir, "products");
      if (fs.existsSync(dupProductsDir)) {
        fs.rmSync(dupProductsDir, { recursive: true, force: true });
      }
    },
  };
}

export default async function () {
  const repoRequire = createRequire(path.join(repoRoot, "package.json"));
  const reactMod = await import(pathToFileURL(repoRequire.resolve("@vitejs/plugin-react")).href);
  const tailwindMod = await import(pathToFileURL(repoRequire.resolve("@tailwindcss/vite")).href);
  const react = reactMod.default || reactMod;
  const tailwindcss = tailwindMod.default || tailwindMod;

  return {
    root: clientRoot,
    base: "./",
    plugins: [pureLocalInvJcfPlugin(), react(), tailwindcss()],
    define: {
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(""),
    },
    resolve: {
      alias: {
        "@shared": path.resolve(repoRoot, "shared"),
        "@client": path.resolve(repoRoot, "client/src"),
        "@inv-jcf-server": path.resolve(repoRoot, "server"),
        "@supabase/supabase-js": localSupabasePath,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
      target: "es2022",
    },
  };
}

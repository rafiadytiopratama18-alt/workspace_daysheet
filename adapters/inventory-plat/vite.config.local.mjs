import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/inventory_plat");
const outDir = path.resolve(rootWorkspace, "public/apps/inventory-plat");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const browserBackendPath = path.resolve(rootWorkspace, "adapters/inventory-plat/browser-backend.ts");

function pureLocalInventoryPlugin() {
  return {
    name: "daysheet-inventory-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      // 1. Inject in-browser Hono backend bridge at app startup
      if (normalized.endsWith("/inventory_plat/src/client/main.ts")) {
        return {
          code: `import ${JSON.stringify(browserBackendPath)};\n` + code,
          map: null,
        };
      }
      // 2. Switch Vue Router from createWebHistory -> createWebHashHistory so subpaths work anywhere
      if (normalized.endsWith("/inventory_plat/src/client/router/index.ts")) {
        const next = code.replace(/\bcreateWebHistory\b/g, "createWebHashHistory");
        return { code: next, map: null };
      }
      // 3. Keep session-expired redirect inside HashRouter (#/login) instead of leaving /apps/inventory-plat/
      if (normalized.endsWith("/inventory_plat/src/client/composables/useAuth.ts")) {
        const next = code.replace(
          /if\s*\(\s*typeof window !== 'undefined' && window\.location\.pathname !== '\/login'\s*\)\s*\{[\s\S]*?window\.location\.replace\(`\/login\?redirect=\$\{redirect\}`\)\s*\}/,
          `if (typeof window !== 'undefined' && !window.location.hash.startsWith('#/login')) { window.location.hash = '#/login' }`,
        );
        return { code: next, map: null };
      }
      // 4. Mirror auth cookie over non-forbidden custom headers so browser Fetch API Request/Response never strips Cookie/Set-Cookie
      if (normalized.endsWith("/inventory_plat/src/server/index.ts")) {
        let next = code.replace(
          /getCookie\(\s*c\s*,\s*AUTH_COOKIE_NAME\s*\)/g,
          `(getCookie(c, AUTH_COOKIE_NAME) || c.req.header('X-Daysheet-Local-Cookie') || undefined)`,
        );
        next = next.replace(
          /setCookie\(\s*c\s*,\s*AUTH_COOKIE_NAME\s*,\s*token\s*,/g,
          `c.header('X-Daysheet-Set-Cookie', token); setCookie(c, AUTH_COOKIE_NAME, token,`,
        );
        next = next.replace(
          /deleteCookie\(\s*c\s*,\s*AUTH_COOKIE_NAME\s*,/g,
          `c.header('X-Daysheet-Clear-Cookie', '1'); deleteCookie(c, AUTH_COOKIE_NAME,`,
        );
        return { code: next, map: null };
      }
      // 5. Replace default login accounts with dedicated portfolio demo credentials
      if (
        normalized.endsWith("/inventory_plat/src/server/store.ts") ||
        normalized.endsWith("/inventory_plat/src/client/views/LoginView.vue")
      ) {
        let next = code
          .replace(/master@stokruang\.id/g, "demo.owner@ruangstok.local")
          .replace(/admin@stokruang\.id/g, "demo.gudang@ruangstok.local")
          .replace(/'master123'/g, "'stokdemo26'")
          .replace(/"master123"/g, '"stokdemo26"')
          .replace(/'admin123'/g, "'gudangdemo26'")
          .replace(/"admin123"/g, '"gudangdemo26"');
        return { code: next, map: null };
      }
      return null;
    },
  };
}

export default async function () {
  const repoRequire = createRequire(path.join(repoRoot, "package.json"));
  const vuePluginPath = repoRequire.resolve("@vitejs/plugin-vue");
  const vueMod = await import(pathToFileURL(vuePluginPath).href);
  const vue = vueMod.default || vueMod;

  return {
    root: repoRoot,
    base: "./",
    plugins: [pureLocalInventoryPlugin(), vue()],
    resolve: {
      alias: {
        "@": path.resolve(repoRoot, "src/client"),
        "@shared": path.resolve(repoRoot, "src/shared"),
        "@inventory-server": path.resolve(repoRoot, "src/server"),
        "@supabase/supabase-js": localSupabasePath,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      target: "es2022",
      cssCodeSplit: true,
      sourcemap: false,
    },
  };
}

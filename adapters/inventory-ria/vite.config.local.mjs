import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/inventory_ria");
const webRoot = path.resolve(repoRoot, "apps/web");
const outDir = path.resolve(rootWorkspace, "public/apps/inventory-ria");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const browserBackendPath = path.resolve(rootWorkspace, "adapters/inventory-ria/browser-backend.ts");

function pureLocalInventoryRiaPlugin() {
  return {
    name: "daysheet-inventory-ria-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/inventory_ria/apps/web/src/main.ts")) {
        return {
          code: `import ${JSON.stringify(browserBackendPath)};\n` + code,
          map: null,
        };
      }
      if (normalized.endsWith("/inventory_ria/apps/web/src/router/index.ts")) {
        return {
          code: code.replace(/\bcreateWebHistory\b/g, "createWebHashHistory"),
          map: null,
        };
      }
      if (normalized.endsWith("/inventory_ria/apps/web/src/lib/api.ts")) {
        let next = code.replace(
          /const DEFAULT_PROD_API_URL\s*=\s*['"][^'"]+['"]/,
          `const DEFAULT_PROD_API_URL = ''`,
        );
        next = next.replace(
          /export const attachmentUrl = \(key\?: string \| null\) =>\s*key \? `\$\{baseUrl\}\/api\/uploads\/\$\{encodeURIComponent\(key\)\.replace\(\/%2F\/g, '\/'\)\}` : ''/,
          `export const attachmentUrl = (key?: string | null) => !key ? '' : (/^(https?:|data:|\\/demo-media\\/)/i.test(key) ? key : \`\${baseUrl}/api/uploads/\${encodeURIComponent(key).replace(/%2F/g, '/')}\`)`,
        );
        return { code: next, map: null };
      }
      return null;
    },
  };
}

export default async function () {
  const webRequire = createRequire(path.join(webRoot, "package.json"));
  const vuePluginPath = webRequire.resolve("@vitejs/plugin-vue");
  const vueMod = await import(pathToFileURL(vuePluginPath).href);
  const vue = vueMod.default || vueMod;

  return {
    root: webRoot,
    base: "./",
    plugins: [pureLocalInventoryRiaPlugin(), vue()],
    define: {
      "import.meta.env.VITE_API_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(""),
    },
    resolve: {
      alias: {
        "@": path.resolve(webRoot, "src"),
        "@inventaris/contracts": path.resolve(repoRoot, "packages/contracts/src/index.ts"),
        "@inventory-ria-api": path.resolve(repoRoot, "apps/api/src"),
        "@supabase/supabase-js": localSupabasePath,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      target: "es2022",
      sourcemap: false,
    },
  };
}

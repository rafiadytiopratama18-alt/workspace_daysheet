import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/azura_mua");
const webRoot = path.resolve(repoRoot, "apps/web");
const outDir = path.resolve(rootWorkspace, "public/apps/azura-mua");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const bootstrapPath = path.resolve(rootWorkspace, "adapters/azura-mua/bootstrap.ts");

function pureLocalAzuraPlugin() {
  return {
    name: "daysheet-azura-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/azura_mua/apps/web/src/main.ts")) {
        return {
          code: `import ${JSON.stringify(bootstrapPath)};\n` + code,
          map: null,
        };
      }
      if (normalized.endsWith("/azura_mua/apps/web/src/router.ts")) {
        return {
          code: code.replace(/\bcreateWebHistory\b/g, "createWebHashHistory"),
          map: null,
        };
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
    plugins: [pureLocalAzuraPlugin(), vue()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(""),
      "import.meta.env.VITE_API_URL": JSON.stringify(""),
    },
    resolve: {
      alias: {
        "@azura/contracts": path.resolve(repoRoot, "packages/contracts/src/index.ts"),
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

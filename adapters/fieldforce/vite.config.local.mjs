import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/FieldForceHub");
const outDir = path.resolve(rootWorkspace, "public/apps/fieldforce-hub");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const bootstrapPath = path.resolve(rootWorkspace, "adapters/fieldforce/bootstrap.ts");

function pureLocalFieldForcePlugin() {
  return {
    name: "daysheet-fieldforce-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/FieldForceHub/src/main.tsx")) {
        let next = `import ${JSON.stringify(bootstrapPath)};\n` + code;
        next = next.replace(/\bBrowserRouter\b/g, "HashRouter");
        return { code: next, map: null };
      }
      return null;
    },
  };
}

export default async function () {
  const repoRequire = createRequire(path.join(repoRoot, "package.json"));
  const reactPluginPath = repoRequire.resolve("@vitejs/plugin-react");
  const reactMod = await import(pathToFileURL(reactPluginPath).href);
  const react = reactMod.default || reactMod;

  return {
    root: repoRoot,
    base: "./",
    plugins: [pureLocalFieldForcePlugin(), react()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://local.daysheet.invalid/fieldforce-hub"),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("daysheet-pure-local-anon-key"),
    },
    resolve: {
      alias: {
        "@supabase/supabase-js": localSupabasePath,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
    },
  };
}

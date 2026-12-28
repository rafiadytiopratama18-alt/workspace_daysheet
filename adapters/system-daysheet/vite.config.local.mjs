import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/System_Daysheet");
const outDir = path.resolve(rootWorkspace, "public/apps/system-daysheet");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/system-daysheet/local-supabase-client.ts");
const bootstrapPath = path.resolve(rootWorkspace, "adapters/system-daysheet/bootstrap.ts");

function pureLocalSystemDaysheetPlugin() {
  return {
    name: "daysheet-system-daysheet-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/System_Daysheet/src/main.tsx")) {
        let next = `import ${JSON.stringify(bootstrapPath)};\n` + code;
        next = next.replace(/registerPushServiceWorker\(\);?/g, "// local mode: SW disabled");
        return { code: next, map: null };
      }
      if (normalized.endsWith("/System_Daysheet/src/App.tsx")) {
        return {
          code: code.replace(/\bBrowserRouter\b/g, "HashRouter"),
          map: null,
        };
      }
      return null;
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
    root: repoRoot,
    base: "./",
    plugins: [pureLocalSystemDaysheetPlugin(), react(), tailwindcss()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://local.daysheet.invalid/system-daysheet"),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify("daysheet-local-anon-key"),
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

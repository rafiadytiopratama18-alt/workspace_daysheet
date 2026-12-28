import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/Putri-sayur");
const outDir = path.resolve(rootWorkspace, "public/apps/putri-sayur");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const browserBackendPath = path.resolve(rootWorkspace, "adapters/putri-sayur/browser-backend.ts");

function pureLocalPutriSayurPlugin() {
  return {
    name: "daysheet-putri-sayur-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/Putri-sayur/src/main.tsx")) {
        return {
          code: `import ${JSON.stringify(browserBackendPath)};\n` + code,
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
    plugins: [pureLocalPutriSayurPlugin(), react(), tailwindcss()],
    define: {
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(""),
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
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("recharts") || id.includes("d3-") || id.includes("chart.js")) return "vendor-charts";
            if (id.includes("xlsx") || id.includes("jspdf") || id.includes("html2canvas")) return "vendor-export";
            if (id.includes("lucide-react")) return "vendor-icons";
            return undefined;
          },
        },
      },
    },
  };
}

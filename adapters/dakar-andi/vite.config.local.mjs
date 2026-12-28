import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/dakar-andi");
const outDir = path.resolve(rootWorkspace, "public/apps/dakar-andi");
const localSupabaseClientPath = path.resolve(rootWorkspace, "adapters/dakar-andi/local-supabase-client.ts");
const browserBackendPath = path.resolve(rootWorkspace, "adapters/dakar-andi/browser-backend.ts");

const BROWSER_CRYPTO_SHIM = `
function simpleLocalHash(plain, salt) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const str = String(salt) + ':' + String(plain);
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
export function hashPassword(plain) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const salt = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return 'local$' + salt + '$' + simpleLocalHash(plain, salt);
}
export function verifyPassword(plain, stored) {
  if (!stored) return false;
  if (stored.startsWith('local$')) {
    const parts = stored.split('$');
    return parts.length === 3 && simpleLocalHash(plain, parts[1]) === parts[2];
  }
  return String(plain) === String(stored);
}
export function generateSessionToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
`;

function pureLocalDakarPlugin() {
  return {
    name: "daysheet-dakar-andi-pure-local",
    enforce: "pre",
    resolveId(source, importer) {
      if (
        importer &&
        importer.replace(/\\/g, "/").includes("/dakar-andi/cloudflare/") &&
        (source === "./supabase-client.js" || source === "./supabase-client")
      ) {
        return localSupabaseClientPath;
      }
      return null;
    },
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/dakar-andi/src/main.tsx")) {
        return {
          code: `import ${JSON.stringify(browserBackendPath)};\n` + code,
          map: null,
        };
      }
      if (normalized.endsWith("/dakar-andi/cloudflare/domain.js")) {
        let next = code
          .replace(/import\s+crypto\s+from\s+['"]node:crypto['"];?\s*/g, "")
          .replace(/import\s*\{\s*Buffer\s*\}\s*from\s+['"]node:buffer['"];?\s*/g, "")
          .replace(
            /export function hashPassword[\s\S]*?export function generateSessionToken[\s\S]*?\r?\n\}/,
            () => BROWSER_CRYPTO_SHIM,
          );
        return { code: next, map: null };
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
    plugins: [pureLocalDakarPlugin(), react(), tailwindcss()],
    define: {
      "import.meta.env.VITE_API_URL": JSON.stringify("/api"),
    },
    resolve: {
      alias: {
        "@dakar-cf": path.resolve(repoRoot, "cloudflare"),
      },
    },
    optimizeDeps: {
      exclude: ["maplibre-gl"],
    },
    build: {
      outDir,
      emptyOutDir: true,
      target: "esnext",
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("maplibre-gl")) return "vendor-map";
            if (id.includes("recharts") || id.includes("d3-")) return "vendor-charts";
            if (id.includes("xlsx") || id.includes("jspdf") || id.includes("html2canvas")) return "vendor-export";
            if (id.includes("lucide-react")) return "vendor-icons";
            return undefined;
          },
        },
      },
    },
  };
}

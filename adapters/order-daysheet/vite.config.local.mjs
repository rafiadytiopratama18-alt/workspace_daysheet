import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/order_daysheet");
const outDir = path.resolve(rootWorkspace, "public/apps/order-daysheet");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const browserBackendPath = path.resolve(rootWorkspace, "adapters/order-daysheet/browser-backend.ts");

function pureLocalOrderDaysheetPlugin() {
  const VIRTUAL_CF_SOCKETS = "\0daysheet-cf-sockets-stub";
  return {
    name: "daysheet-order-daysheet-pure-local",
    enforce: "pre",
    resolveId(source) {
      if (source === "cloudflare:sockets") return VIRTUAL_CF_SOCKETS;
      return null;
    },
    load(id) {
      if (id === VIRTUAL_CF_SOCKETS) {
        return `export function connect() { throw new Error("SMTP tidak aktif pada mode lokal."); }`;
      }
      return null;
    },
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (normalized.endsWith("/order_daysheet/src/main.tsx")) {
        return {
          code: `import ${JSON.stringify(browserBackendPath)};\n` + code,
          map: null,
        };
      }
      // Switch pathname routing to hash routing (#/ and #/admin) so subpaths work seamlessly
      if (normalized.endsWith("/order_daysheet/src/App.tsx")) {
        const next = code.replace(
          /export default function App\(\) \{[\s\S]*?\n\}/,
          `export default function App() {
  const [hashPath, setHashPath] = useState(() => (window.location.hash.replace(/^#/, '') || '/'));
  useEffect(() => {
    const onHash = () => setHashPath(window.location.hash.replace(/^#/, '') || '/');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const clean = hashPath.replace(/\\/+$/, '') || '/';
  const isAdminRoute = clean === '/admin' || clean.startsWith('/admin/');
  if (isAdminRoute) {
    return <AdminApp />;
  }
  const pageSlug = clean === '/' ? undefined : clean.replace(/^\\/+/, '');
  return <StorefrontApp pageSlug={pageSlug} />;
}`,
        );
        return { code: next, map: null };
      }
      // Mirror auth session cookie over non-forbidden custom headers in browser Fetch API
      if (
        normalized.endsWith("/order_daysheet/worker/index.ts") ||
        normalized.endsWith("/order_daysheet/worker/routes/auth.ts")
      ) {
        let next = code.replace(
          /parseCookie\(c\.req\.header\('cookie'\),\s*SESSION_COOKIE_NAME\)/g,
          `(parseCookie(c.req.header('cookie'), SESSION_COOKIE_NAME) || c.req.header('X-Daysheet-Order-Cookie') || undefined)`,
        );
        next = next.replace(
          /c\.header\('Set-Cookie',\s*buildSessionCookieHeader\(token,\s*isHttpsRequest\(c\.req\.raw\)\)\);/g,
          `c.header('X-Daysheet-Order-Set-Cookie', token); c.header('Set-Cookie', buildSessionCookieHeader(token, isHttpsRequest(c.req.raw)));`,
        );
        next = next.replace(
          /c\.header\('Set-Cookie',\s*buildLogoutCookieHeader\(isHttpsRequest\(c\.req\.raw\)\)\);/g,
          `c.header('X-Daysheet-Order-Clear-Cookie', '1'); c.header('Set-Cookie', buildLogoutCookieHeader(isHttpsRequest(c.req.raw)));`,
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
    plugins: [pureLocalOrderDaysheetPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        "@order-worker": path.resolve(repoRoot, "worker"),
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

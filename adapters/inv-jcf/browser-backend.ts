/**
 * CheeseOps (inv_jcf) — Pure-Local In-Browser Express/Store Bridge
 * Menjalankan seluruh CheeseOps API (`server/app.ts` + `server/store.ts`) 100% lokal di browser
 * tanpa backend eksternal dan tanpa Supabase.
 */

import { installBrowserNodeGlobals } from "./shims/buffer-poly";
installBrowserNodeGlobals();

import { createApp } from "@inv-jcf-server/app.ts";

const SEED_FLAG = "daysheet_localdb__inv_jcf____seeded_v1";

function clearLegacyCheeseOpsSession() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (!window.localStorage.getItem(SEED_FLAG)) {
      window.sessionStorage.removeItem("cheeseops_session_token");
      window.localStorage.removeItem("cheeseops_last_identifier");
      window.localStorage.setItem(SEED_FLAG, "done");
    }
  } catch {
    // ignore
  }
}

clearLegacyCheeseOpsSession();

const { app } = createApp();

function installCheeseOpsLocalBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    if (parsedUrl.origin !== window.location.origin || !parsedUrl.pathname.startsWith("/api/")) {
      return originalFetch(input, init);
    }

    try {
      const method = (
        init?.method ||
        (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
      ).toUpperCase();
      const headers = new Headers(
        init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
      );
      const reqInit: RequestInit = { method, headers };
      if (method !== "GET" && method !== "HEAD" && init?.body !== undefined) {
        reqInit.body = init.body;
      }
      const req = new Request(parsedUrl.toString(), reqInit);
      return await (app as any).handleFetch(req);
    } catch (err) {
      console.error("[CheeseOps Local Bridge]", err);
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Kesalahan internal mode lokal." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

installCheeseOpsLocalBridge();

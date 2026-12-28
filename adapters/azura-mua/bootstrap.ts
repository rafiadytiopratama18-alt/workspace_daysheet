/**
 * Azura MUA — Pure-Local Bootstrap Adapter
 * Memastikan upload gambar langsung menggunakan fallback lokal (Data URL terkompresi)
 * tanpa melakukan request jaringan ke worker eksternal.
 */

if (typeof window !== "undefined" && typeof window.fetch === "function") {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let pathname = "";
    try {
      pathname = new URL(rawUrl, window.location.origin).pathname;
    } catch {
      pathname = rawUrl;
    }
    if (pathname === "/api/files" || pathname.startsWith("/api/files/")) {
      return new Response(JSON.stringify({ ok: false, mode: "local" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }
    return originalFetch(input, init);
  };
}

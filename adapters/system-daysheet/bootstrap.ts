/**
 * System_Daysheet — Pure-Local Bootstrap Adapter
 * Menangani endpoint Fimo Ads & Fimo Pro secara lokal (localStorage) agar semua halaman
 * di DayWorkspace berjalan 100% tanpa Cloudflare Worker eksternal atau Supabase.
 */

const FIMO_ADS_KEY = "daysheet_localdb__system_daysheet__fimo_ads";
const FIMO_CONFIG_KEY = "daysheet_localdb__system_daysheet__fimo_pro_config";
const FIMO_LICENSES_KEY = "daysheet_localdb__system_daysheet__fimo_pro_licenses";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore
  }
  return fallback;
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => reject(r.error || new Error("Gagal membaca gambar"));
    r.readAsDataURL(blob);
  });
}

if (typeof window !== "undefined" && typeof window.fetch === "function") {
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let parsed: URL;
    try {
      parsed = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    if (parsed.origin !== window.location.origin || !parsed.pathname.startsWith("/api/admin/fimo/")) {
      return originalFetch(input, init);
    }

    const path = parsed.pathname;
    const method = (init?.method || "GET").toUpperCase();
    const parseBody = () => {
      if (typeof init?.body === "string") {
        try {
          return JSON.parse(init.body);
        } catch {
          return {};
        }
      }
      return {};
    };

    // Fimo Ads
    if (path === "/api/admin/fimo/ads" && method === "GET") {
      return jsonResp({ data: readJson(FIMO_ADS_KEY, []) });
    }
    if (path === "/api/admin/fimo/ads" && method === "POST") {
      const list = readJson<any[]>(FIMO_ADS_KEY, []);
      const item = { id: crypto.randomUUID(), ...parseBody(), created_at: new Date().toISOString() };
      list.unshift(item);
      writeJson(FIMO_ADS_KEY, list);
      return jsonResp({ data: item }, 201);
    }
    const adMatch = path.match(/^\/api\/admin\/fimo\/ads\/([^/]+)$/);
    if (adMatch) {
      const id = decodeURIComponent(adMatch[1]);
      const list = readJson<any[]>(FIMO_ADS_KEY, []);
      if (method === "PATCH") {
        const patch = parseBody();
        const next = list.map((a) => (a.id === id ? { ...a, ...patch } : a));
        writeJson(FIMO_ADS_KEY, next);
        return jsonResp({ data: next.find((a) => a.id === id) || null });
      }
      if (method === "DELETE") {
        writeJson(FIMO_ADS_KEY, list.filter((a) => a.id !== id));
        return jsonResp({ deleted: true });
      }
    }
    if (path === "/api/admin/fimo/upload-banner" && method === "POST") {
      if (init?.body instanceof FormData) {
        const file = init.body.get("file");
        if (file instanceof Blob) {
          const url = await blobToDataUrl(file);
          return jsonResp({ key: `local-banner-${Date.now()}`, url });
        }
      }
      return jsonResp({ error: "File tidak ditemukan" }, 400);
    }

    // Fimo Pro Config
    if (path === "/api/admin/fimo/pro-config") {
      const defCfg = {
        enabled: true,
        currency: "IDR",
        price_idr: 99000,
        discounted_price_idr: 49000,
        flash_sale_enabled: false,
        flash_sale_start_at: null,
        flash_sale_end_at: null,
        flash_sale_label: "Flash Sale",
        promo_badge: "Hemat 50%",
        promo_note: "Mode lokal",
        checkout_url: "",
        support_url: "",
      };
      if (method === "GET") {
        return jsonResp({
          data: readJson(FIMO_CONFIG_KEY, defCfg),
          secrets: { lynk_webhook_configured: false, smtp_configured: false },
        });
      }
      if (method === "PATCH") {
        const next = { ...readJson(FIMO_CONFIG_KEY, defCfg), ...parseBody() };
        writeJson(FIMO_CONFIG_KEY, next);
        return jsonResp({ data: next });
      }
    }

    // Fimo Pro Licenses
    if (path === "/api/admin/fimo/pro-licenses" && method === "GET") {
      return jsonResp({ data: readJson(FIMO_LICENSES_KEY, []) });
    }
    if (path === "/api/admin/fimo/pro-licenses" && method === "POST") {
      const body = parseBody();
      const list = readJson<any[]>(FIMO_LICENSES_KEY, []);
      const code = body.license_code || `FIMO-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      const item = {
        id: crypto.randomUUID(),
        license_code: code,
        email: body.email || null,
        paid_amount: Number(body.paid_amount || 0),
        max_devices: Number(body.max_devices || 1),
        status: "active",
        notes: body.notes || null,
        created_at: new Date().toISOString(),
      };
      list.unshift(item);
      writeJson(FIMO_LICENSES_KEY, list);
      return jsonResp({ data: item, email_sent: false, email_error: null }, 201);
    }
    if (path.startsWith("/api/admin/fimo/pro-licenses/")) {
      const id = decodeURIComponent(path.split("/")[5] || "");
      const list = readJson<any[]>(FIMO_LICENSES_KEY, []);
      if (method === "DELETE") {
        writeJson(FIMO_LICENSES_KEY, list.filter((l) => l.id !== id));
        return jsonResp({ deleted: true });
      }
      const next = list.map((l) => (l.id === id ? { ...l, ...parseBody() } : l));
      writeJson(FIMO_LICENSES_KEY, next);
      return jsonResp({ data: next.find((l) => l.id === id) || null });
    }

    // Fimo Devices Analytics
    if (path.startsWith("/api/admin/fimo/devices")) {
      return jsonResp({ data: [], summary: { total: 0, android: 0, ios: 0, active_7d: 0 } });
    }

    return jsonResp({ data: [] });
  };
}

/**
 * StokRuang (inventory_plat) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono API (`src/server/index.ts`) langsung di browser tanpa server eksternal
 * dan tanpa Supabase (semua data disimpan di localStorage via LocalSupabaseEngine).
 */

import app from "@inventory-server/index";

const DB_PREFIX = "daysheet_localdb__inventory_plat__";
const SEED_FLAG = "daysheet_localdb__inventory_plat____seeded_v1";
const TOKEN_STORAGE_KEY = "daysheet_inv_session_jwt";

const LOCAL_ENV: any = {
  SUPABASE_URL: "https://local.daysheet.invalid/inventory-plat",
  SUPABASE_SERVICE_ROLE_KEY: "daysheet-pure-local-service-role-key",
  SUPABASE_ANON_KEY: "",
  JWT_SECRET: "daysheet-portofolio-pure-local-jwt-secret-2026-stokruang",
};

function getStoredToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function setStoredToken(value: string) {
  try {
    if (value) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, value);
    else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function syncTokenFromResponse(res: Response) {
  const clearFlag = res.headers.get("x-daysheet-clear-cookie");
  if (clearFlag === "1") {
    setStoredToken("");
    return;
  }

  const customToken = res.headers.get("x-daysheet-set-cookie");
  if (customToken) {
    setStoredToken(customToken);
    return;
  }

  const setCookieHeader = res.headers.get("set-cookie");
  if (!setCookieHeader) return;

  if (/stokruang_session=;\s*/i.test(setCookieHeader) || /Max-Age=0/i.test(setCookieHeader)) {
    setStoredToken("");
    return;
  }

  const match = setCookieHeader.match(/stokruang_session=([^;]+)/);
  if (match && match[1]) {
    setStoredToken(match[1]);
  }
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

function seedInventoryLocalDb() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (localStorage.getItem(SEED_FLAG)) return;

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const settingsKey = `${DB_PREFIX}app_settings`;
  if (!localStorage.getItem(settingsKey)) {
    localStorage.setItem(
      settingsKey,
      JSON.stringify([
        {
          id: 1,
          store_name: "StokRuang — Daysheet",
          store_tagline: "Inventori & Pesanan (Pure-Local)",
          store_logo: "/daysheet-logo.png",
          store_address: "Jl. Gudang Utama No. 12, Surabaya",
          store_phone: "0812-3456-7890",
          low_stock_threshold: 10,
          latitude: -7.2575,
          longitude: 112.7521,
          size_options: ["S", "M", "L", "XL", "3.5mm", "4.5mm", "Standard"],
          unit_options: ["pcs", "box", "set", "pack", "unit"],
          item_name_options: [],
          item_name_photos: {
            __store_logo__: "/daysheet-logo.png",
            __store_tagline__: "Inventori & Pesanan (Pure-Local)",
          },
          updated_at: now,
        },
      ]),
    );
  }

  const itemsKey = `${DB_PREFIX}items`;
  if (!localStorage.getItem(itemsKey)) {
    const demoItems = [
      {
        id: "33333333-3333-4333-8333-333333333301",
        kode: "PLT-LCP-01",
        code_jr_care: "JRC-001",
        nama: "Locking Compression Plate Narrow",
        spesifikasi: "Titanium Grade 5, 6 Hole",
        ukuran: "4.5mm",
        satuan: "pcs",
        harga: 1450000,
        foto: "",
        stok_awal: 35,
        stok: 35,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "33333333-3333-4333-8333-333333333302",
        kode: "PLT-LCP-02",
        code_jr_care: "JRC-002",
        nama: "Locking Compression Plate Broad",
        spesifikasi: "Titanium Grade 5, 8 Hole",
        ukuran: "4.5mm",
        satuan: "pcs",
        harga: 1850000,
        foto: "",
        stok_awal: 22,
        stok: 22,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "33333333-3333-4333-8333-333333333303",
        kode: "SCR-CRT-35",
        code_jr_care: "JRC-003",
        nama: "Cortical Screw Self-Tapping",
        spesifikasi: "Stainless Steel 316L, 28mm",
        ukuran: "3.5mm",
        satuan: "pcs",
        harga: 185000,
        foto: "",
        stok_awal: 120,
        stok: 120,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "33333333-3333-4333-8333-333333333304",
        kode: "SCR-LCK-35",
        code_jr_care: "JRC-004",
        nama: "Locking Head Screw",
        spesifikasi: "Titanium Alloy, 32mm",
        ukuran: "3.5mm",
        satuan: "pcs",
        harga: 240000,
        foto: "",
        stok_awal: 8,
        stok: 8,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "33333333-3333-4333-8333-333333333305",
        kode: "KIT-INS-01",
        code_jr_care: "JRC-005",
        nama: "Basic Orthopedic Instrument Set",
        spesifikasi: "Full Sterilizable Tray Set",
        ukuran: "Standard",
        satuan: "set",
        harga: 6500000,
        foto: "",
        stok_awal: 6,
        stok: 6,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ];
    localStorage.setItem(itemsKey, JSON.stringify(demoItems));

    const stockInKey = `${DB_PREFIX}stock_in`;
    if (!localStorage.getItem(stockInKey)) {
      localStorage.setItem(
        stockInKey,
        JSON.stringify([
          {
            id: "44444444-4444-4444-8444-444444444401",
            batch_code: "IN-DEMO-001",
            tanggal: today,
            item_id: demoItems[0].id,
            kode_barang: demoItems[0].kode,
            nama_barang: demoItems[0].nama,
            ukuran: demoItems[0].ukuran,
            satuan: demoItems[0].satuan,
            jumlah: 35,
            catatan: "Stok awal demo lokal Daysheet Portofolio",
            created_at: now,
          },
          {
            id: "44444444-4444-4444-8444-444444444402",
            batch_code: "IN-DEMO-001",
            tanggal: today,
            item_id: demoItems[2].id,
            kode_barang: demoItems[2].kode,
            nama_barang: demoItems[2].nama,
            ukuran: demoItems[2].ukuran,
            satuan: demoItems[2].satuan,
            jumlah: 120,
            catatan: "Stok awal demo lokal Daysheet Portofolio",
            created_at: now,
          },
        ]),
      );
    }
  }

  localStorage.setItem(SEED_FLAG, "done");
}

function installInBrowserHonoBridge() {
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

    // Only intercept same-origin /api/* requests
    if (parsedUrl.origin !== window.location.origin || !parsedUrl.pathname.startsWith("/api/")) {
      return originalFetch(input, init);
    }

    const method = (
      init?.method ||
      (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
    ).toUpperCase();

    // Handle /api/media/upload directly by converting to persistent Data URL so <img> tags work 100% locally
    if (parsedUrl.pathname === "/api/media/upload" && method === "POST") {
      try {
        const token = getStoredToken();
        if (!token) {
          return new Response(JSON.stringify({ error: "Sesi login tidak ditemukan." }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        const body = init?.body;
        if (body instanceof FormData) {
          const file = body.get("file");
          if (file instanceof Blob) {
            const dataUrl = await fileToDataUrl(file);
            const key = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            return new Response(
              JSON.stringify({ url: dataUrl, key, storage: "pure-local-dataurl" }),
              {
                status: 201,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
        }
        return new Response(JSON.stringify({ error: "File tidak ditemukan." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({ error: err instanceof Error ? err.message : "Gagal memproses file lokal." }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    try {
      const headers = new Headers(
        init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
      );
      const storedToken = getStoredToken();
      if (storedToken && !headers.has("X-Daysheet-Local-Cookie")) {
        headers.set("X-Daysheet-Local-Cookie", storedToken);
      }

      const requestInit: RequestInit = {
        method,
        headers,
      };
      if (method !== "GET" && method !== "HEAD" && init?.body !== undefined) {
        requestInit.body = init.body;
      }

      const req = new Request(parsedUrl.toString(), requestInit);
      const res = await app.fetch(req, LOCAL_ENV);
      syncTokenFromResponse(res);
      return res;
    } catch (err) {
      console.error("[Daysheet Pure-Local Hono Bridge]", err);
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Kesalahan internal mode lokal." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

seedInventoryLocalDb();
installInBrowserHonoBridge();

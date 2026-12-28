/**
 * Order Daysheet (order_daysheet) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono Worker (`worker/index.ts`) langsung di browser menggunakan
 * virtual R2Bucket berbasis localStorage (0% Supabase, 0% server eksternal).
 */

import app from "@order-worker/index";

const R2_PREFIX = "daysheet_localdb__order_daysheet__r2__";
const SEED_FLAG = "daysheet_localdb__order_daysheet____seeded_v2";
const COOKIE_KEY = "daysheet_order_session_token";

interface StoredR2Entry {
  kind: "text" | "base64";
  data: string;
  contentType: string;
  etag: string;
}

const memoryR2 = new Map<string, StoredR2Entry>();

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function readValueToBytes(value: any): Promise<{ kind: "text" | "base64"; data: string }> {
  if (typeof value === "string") return { kind: "text", data: value };
  if (value instanceof ArrayBuffer) return { kind: "base64", data: uint8ToBase64(new Uint8Array(value)) };
  if (ArrayBuffer.isView(value)) {
    return {
      kind: "base64",
      data: uint8ToBase64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)),
    };
  }
  if (value && typeof value.getReader === "function") {
    const reader = value.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      if (chunk) {
        const u8 = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
        chunks.push(u8);
        total += u8.length;
      }
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return { kind: "base64", data: uint8ToBase64(merged) };
  }
  return { kind: "text", data: JSON.stringify(value ?? "") };
}

function readR2Entry(key: string): StoredR2Entry | null {
  try {
    const raw = window.localStorage.getItem(`${R2_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredR2Entry;
      memoryR2.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore
  }
  return memoryR2.get(key) ?? null;
}

function writeR2Entry(key: string, entry: StoredR2Entry): void {
  memoryR2.set(key, entry);
  try {
    window.localStorage.setItem(`${R2_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // memory fallback
  }
}

function createLocalR2Bucket() {
  return {
    async get(key: string, options?: { range?: { offset?: number; length?: number } }) {
      const entry = readR2Entry(key);
      if (!entry) return null;
      const fullBytes =
        entry.kind === "base64"
          ? base64ToUint8(entry.data)
          : new TextEncoder().encode(entry.data);
      const start = options?.range?.offset ?? 0;
      const end =
        options?.range?.length !== undefined
          ? Math.min(fullBytes.byteLength, start + options.range.length)
          : fullBytes.byteLength;
      const sliced = fullBytes.subarray(start, end);
      const textStr = entry.kind === "text" ? entry.data : new TextDecoder().decode(sliced);

      return {
        key,
        size: fullBytes.byteLength,
        httpEtag: entry.etag,
        etag: entry.etag,
        httpMetadata: { contentType: entry.contentType },
        writeHttpMetadata(headers: Headers) {
          headers.set("Content-Type", entry.contentType);
        },
        body: new Blob([sliced as BlobPart], { type: entry.contentType }).stream(),
        async text() {
          return textStr;
        },
        async json() {
          return JSON.parse(textStr);
        },
        async arrayBuffer() {
          return sliced.buffer.slice(sliced.byteOffset, sliced.byteOffset + sliced.byteLength);
        },
      };
    },
    async put(key: string, value: any, options?: { httpMetadata?: { contentType?: string } }) {
      const encoded = await readValueToBytes(value);
      const contentType =
        options?.httpMetadata?.contentType ||
        (encoded.kind === "text" ? "application/json" : "application/octet-stream");
      const entry: StoredR2Entry = {
        kind: encoded.kind,
        data: encoded.data,
        contentType,
        etag: `"local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}"`,
      };
      writeR2Entry(key, entry);
      return { key, etag: entry.etag };
    },
    async delete(key: string | string[]) {
      const keys = Array.isArray(key) ? key : [key];
      for (const k of keys) {
        memoryR2.delete(k);
        try {
          window.localStorage.removeItem(`${R2_PREFIX}${k}`);
        } catch {
          // ignore
        }
      }
    },
    async list(options?: { prefix?: string }) {
      const prefix = options?.prefix || "";
      const objects: Array<{ key: string }> = [];
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (!k || !k.startsWith(R2_PREFIX)) continue;
          const realKey = k.slice(R2_PREFIX.length);
          if (!prefix || realKey.startsWith(prefix)) objects.push({ key: realKey });
        }
      } catch {
        // ignore
      }
      return { objects, truncated: false };
    },
  };
}

async function hashPbkdf2(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `pbkdf2_sha256:100000:${toHex(salt)}:${toHex(new Uint8Array(derived))}`;
}

const localBucket = createLocalR2Bucket();
const LOCAL_ENV: any = {
  MEDIA_BUCKET: localBucket,
  ADMIN_SESSION_SECRET: "daysheet-order-local-session-secret-2026",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
};

function getStoredCookie(): string {
  try {
    return window.sessionStorage.getItem(COOKIE_KEY) || "";
  } catch {
    return "";
  }
}

function setStoredCookie(val: string) {
  try {
    if (val) window.sessionStorage.setItem(COOKIE_KEY, val);
    else window.sessionStorage.removeItem(COOKIE_KEY);
  } catch {
    // ignore
  }
}

function syncCookieFromResponse(res: Response) {
  if (res.headers.get("x-daysheet-order-clear-cookie") === "1") {
    setStoredCookie("");
    return;
  }
  const setTok = res.headers.get("x-daysheet-order-set-cookie");
  if (setTok) {
    setStoredCookie(setTok);
  }
}

function wibDateOffset(offsetDays: number): string {
  const wibMs = Date.now() + 7 * 3600 * 1000 + offsetDays * 86_400_000;
  return new Date(wibMs).toISOString().slice(0, 10);
}

function buildDemoOrders() {
  const mkOrder = (
    idx: number,
    daysAgo: number,
    buyerName: string,
    buyerEmail: string,
    buyerPhone: string,
    productTitle: string,
    blockId: string,
    productId: string,
    unitPrice: number,
    paymentMethod: string,
    status: "PAID" | "PENDING" | "EXPIRED",
  ) => {
    const dateStr = wibDateOffset(-daysAgo);
    const createdAt = `${dateStr}T${String(9 + (idx % 10)).padStart(2, "0")}:${String((idx * 13) % 59).padStart(2, "0")}:00+07:00`;
    const paidAt = status === "PAID" ? `${dateStr}T${String(9 + (idx % 10)).padStart(2, "0")}:${String(((idx * 13) + 4) % 59).padStart(2, "0")}:00+07:00` : null;
    const fee = paymentMethod === "QRIS" ? 1500 : 4000;
    return {
      id: `00000000-0000-4000-8000-0000000090${String(idx).padStart(2, "0")}`,
      order_code: `DS-${dateStr.replace(/-/g, "")}-${String(100 + idx)}`,
      lynk_order_id: null,
      lynk_checkout_id: null,
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
      items: [
        {
          product_id: productId,
          block_id: blockId,
          title: productTitle,
          quantity: 1,
          unit_price: unitPrice,
          platform_type: "google_sheets",
          platform_url: "https://docs.google.com/spreadsheets/d/demo-template",
          platform_file_key: "",
          custom_message: "Terima kasih atas pesanan Anda! Klik tautan untuk menyalin template ke Google Drive.",
          addons: [],
          payment_method_name: paymentMethod,
          payment_flow: paymentMethod === "QRIS" ? "qr" : "va_number",
        },
      ],
      custom_answers: [],
      subtotal: unitPrice,
      discount: 0,
      fee,
      grand_total: unitPrice + fee,
      currency: "IDR",
      payment_method: paymentMethod,
      status,
      va_number: paymentMethod.includes("VA") ? `880812340000${String(idx).padStart(2, "0")}` : null,
      qr_string: null,
      payment_url: null,
      expires_at: null,
      paid_at: paidAt,
      delivered_at: paidAt,
      created_at: createdAt,
      updated_at: paidAt || createdAt,
    };
  };

  const invBlock = "00000000-0000-4000-8000-000000000106";
  const finBlock = "00000000-0000-4000-8000-000000000107";
  const invProd = "00000000-0000-4000-8000-000000000206";
  const finProd = "00000000-0000-4000-8000-000000000207";

  return [
    mkOrder(1, 0, "Raka Pradipta", "raka.pradipta@gmail.com", "081234118901", "Template Inventory & Stok Gudang PRO", invBlock, invProd, 129000, "QRIS", "PAID"),
    mkOrder(2, 0, "Sinta Wulandari", "sinta.wulan@gmail.com", "085788234102", "Financial Tracker & Arus Kas UMKM", finBlock, finProd, 99000, "QRIS", "PAID"),
    mkOrder(3, 1, "Budi Santoso", "budi.santoso.biz@gmail.com", "081344551203", "Template Inventory & Stok Gudang PRO", invBlock, invProd, 129000, "BCA VA", "PENDING"),
    mkOrder(4, 1, "Nadya Azzahra", "nadya.azzahra@gmail.com", "082199012304", "Financial Tracker & Arus Kas UMKM", finBlock, finProd, 99000, "QRIS", "PAID"),
    mkOrder(5, 2, "Dimas Mahendra", "dimas.mahendra@outlook.com", "081122334405", "Template Inventory & Stok Gudang PRO", invBlock, invProd, 129000, "Mandiri VA", "PAID"),
    mkOrder(6, 3, "Putri Amelia", "putri.amelia98@gmail.com", "081987654306", "Financial Tracker & Arus Kas UMKM", finBlock, finProd, 99000, "QRIS", "PAID"),
    mkOrder(7, 4, "Faisal Hakim", "faisal.hakim@gmail.com", "085211009907", "Template Inventory & Stok Gudang PRO", invBlock, invProd, 129000, "QRIS", "PAID"),
    mkOrder(8, 5, "Clarissa Tan", "clarissa.tan@gmail.com", "081299887708", "Financial Tracker & Arus Kas UMKM", finBlock, finProd, 99000, "BCA VA", "EXPIRED"),
    mkOrder(9, 6, "Hendrawan Putra", "hendrawan.putra@gmail.com", "081377665509", "Template Inventory & Stok Gudang PRO", invBlock, invProd, 129000, "QRIS", "PAID"),
    mkOrder(10, 8, "Ayu Puspita", "ayu.puspita@gmail.com", "082233445510", "Financial Tracker & Arus Kas UMKM", finBlock, finProd, 99000, "QRIS", "PAID"),
    mkOrder(11, 10, "Bagas Kurniawan", "bagas.kurnia@gmail.com", "081266554411", "Template Inventory & Stok Gudang PRO", invBlock, invProd, 129000, "Mandiri VA", "PAID"),
    mkOrder(12, 12, "Dewi Sartika", "dewi.sartika.id@gmail.com", "085712349812", "Financial Tracker & Arus Kas UMKM", finBlock, finProd, 99000, "QRIS", "PAID"),
  ];
}

function buildDemoAnalytics() {
  const days: Record<string, any> = {};
  let totalViews = 0;
  let totalClicks = 0;
  const viewPattern = [118, 142, 136, 165, 189, 214, 178, 152, 169, 198, 224, 241, 207, 184];
  const clickPattern = [34, 42, 39, 51, 58, 67, 54, 46, 52, 63, 74, 81, 69, 61];

  for (let i = 13; i >= 0; i--) {
    const key = wibDateOffset(-i);
    const idx = 13 - i;
    const views = viewPattern[idx];
    const clicks = clickPattern[idx];
    totalViews += views;
    totalClicks += clicks;
    days[key] = {
      date: key,
      views,
      clicks,
      block_clicks: {
        "00000000-0000-4000-8000-000000000101": Math.round(clicks * 0.25),
        "00000000-0000-4000-8000-000000000106": Math.round(clicks * 0.42),
        "00000000-0000-4000-8000-000000000107": Math.round(clicks * 0.33),
      },
      social_clicks: {
        whatsapp: Math.round(clicks * 0.18),
        instagram: Math.round(clicks * 0.14),
        tiktok: Math.round(clicks * 0.11),
      },
      product_views: {
        "00000000-0000-4000-8000-000000000106": Math.round(views * 0.46),
        "00000000-0000-4000-8000-000000000107": Math.round(views * 0.38),
      },
    };
  }

  return {
    days,
    total_views: totalViews,
    total_clicks: totalClicks,
    updated_at: new Date().toISOString(),
  };
}

let seedPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const existing = readR2Entry("_local_db/admin_users.json");
  if (!existing) {
    const now = new Date().toISOString();
    const adminHash = await hashPbkdf2("admin123");
    const users = [
      {
        id: "00000000-0000-4000-8000-000000000098",
        username: "admin",
        display_name: "Admin Daysheet",
        role: "owner",
        avatar_url: "",
        password_hash: adminHash,
        is_active: true,
        last_login_at: null,
        created_at: now,
        updated_at: now,
      },
    ];
    await localBucket.put("_local_db/admin_users.json", JSON.stringify(users), {
      httpMetadata: { contentType: "application/json" },
    });
  }

  // Seed realistic customer orders & 14-day analytics for Admin Dashboard
  await localBucket.put("_local_db/orders.json", JSON.stringify(buildDemoOrders()), {
    httpMetadata: { contentType: "application/json" },
  });
  await localBucket.put("_local_db/orderan_analytics.json", JSON.stringify(buildDemoAnalytics()), {
    httpMetadata: { contentType: "application/json" },
  });

  window.localStorage.setItem(SEED_FLAG, "done");
}

function mountModeSwitchPill() {
  if (typeof document === "undefined") return;
  const render = () => {
    if (document.getElementById("ds-order-mode-pill")) return;
    const pill = document.createElement("div");
    pill.id = "ds-order-mode-pill";
    Object.assign(pill.style, {
      position: "fixed",
      right: "14px",
      bottom: "14px",
      zIndex: "9999",
      display: "inline-flex",
      gap: "4px",
      padding: "4px",
      borderRadius: "999px",
      background: "rgba(15, 23, 42, 0.9)",
      backdropFilter: "blur(8px)",
      boxShadow: "0 8px 24px rgba(15, 23, 42, 0.28)",
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      fontWeight: "600",
    });

    const mkBtn = (label: string, targetHash: string) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      Object.assign(btn.style, {
        border: "none",
        borderRadius: "999px",
        padding: "5px 11px",
        cursor: "pointer",
        transition: "all 0.15s ease",
      });
      btn.onclick = () => {
        window.location.hash = targetHash;
      };
      return btn;
    };

    const storeBtn = mkBtn("Etalase", "#/");
    const adminBtn = mkBtn("Admin", "#/admin");
    pill.append(storeBtn, adminBtn);

    const updateActive = () => {
      const isAdmin = window.location.hash.startsWith("#/admin");
      storeBtn.style.background = isAdmin ? "transparent" : "#ffffff";
      storeBtn.style.color = isAdmin ? "#cbd5e1" : "#0f172a";
      adminBtn.style.background = isAdmin ? "#ffffff" : "transparent";
      adminBtn.style.color = isAdmin ? "#0f172a" : "#cbd5e1";
    };
    updateActive();
    window.addEventListener("hashchange", updateActive);
    document.body.appendChild(pill);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
}

function installOrderHonoBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);
  seedPromise = ensureSeeded();
  mountModeSwitchPill();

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

    await seedPromise;

    try {
      const method = (
        init?.method ||
        (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
      ).toUpperCase();
      const headers = new Headers(
        init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
      );
      const token = getStoredCookie();
      if (token && !headers.has("X-Daysheet-Order-Cookie")) {
        headers.set("X-Daysheet-Order-Cookie", token);
      }
      const reqInit: RequestInit = { method, headers };
      if (method !== "GET" && method !== "HEAD" && init?.body !== undefined) {
        reqInit.body = init.body;
      }
      const req = new Request(parsedUrl.toString(), reqInit);
      const res = await app.fetch(req, LOCAL_ENV);
      syncCookieFromResponse(res);
      return res;
    } catch (err) {
      console.error("[Order Daysheet Local Bridge]", err);
      return new Response(
        JSON.stringify({ status: "error", message: err instanceof Error ? err.message : "Kesalahan internal lokal" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

installOrderHonoBridge();

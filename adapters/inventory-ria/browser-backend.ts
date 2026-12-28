/**
 * Inventaris APD & Aset (inventory_ria) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono API (`apps/api/src/index.ts`) langsung di browser menggunakan
 * virtual R2Bucket berbasis localStorage + LocalInventoryService (0% Supabase).
 */

import app from "@inventory-ria-api/index";

const R2_PREFIX = "daysheet_localdb__inventory_ria__r2__";
const SEED_FLAG = "daysheet_localdb__inventory_ria____seeded_v1";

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
  if (typeof value === "string") {
    return { kind: "text", data: value };
  }
  if (value instanceof ArrayBuffer) {
    return { kind: "base64", data: uint8ToBase64(new Uint8Array(value)) };
  }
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
    // keep in memory fallback if quota exceeded
  }
}

function createLocalR2Bucket() {
  return {
    async get(key: string) {
      const entry = readR2Entry(key);
      if (!entry) return null;
      const bytes =
        entry.kind === "base64"
          ? base64ToUint8(entry.data)
          : new TextEncoder().encode(entry.data);
      const textStr =
        entry.kind === "text" ? entry.data : new TextDecoder().decode(bytes);
      return {
        key,
        size: bytes.byteLength,
        httpEtag: entry.etag,
        etag: entry.etag,
        httpMetadata: { contentType: entry.contentType },
        writeHttpMetadata(headers: Headers) {
          headers.set("Content-Type", entry.contentType);
        },
        body: new Blob([bytes as BlobPart], { type: entry.contentType }).stream(),
        async text() {
          return textStr;
        },
        async json() {
          return JSON.parse(textStr);
        },
        async arrayBuffer() {
          return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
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
          if (!prefix || realKey.startsWith(prefix)) {
            objects.push({ key: realKey });
          }
        }
      } catch {
        // ignore
      }
      return { objects, truncated: false };
    },
  };
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const localBucket = createLocalR2Bucket();
const LOCAL_ENV: any = {
  ATTACHMENTS: localBucket,
  ALLOWED_ORIGIN: "*",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  SUPABASE_SECRET_KEY: "",
};

let seedReadyPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const existingAuth = readR2Entry("_auth/users.json");
  if (!existingAuth) {
    const now = new Date().toISOString();
    const adminSalt = "daysheet_admin_salt_v1";
    const staffSalt = "daysheet_staff_salt_v1";
    const [adminHash, staffHash] = await Promise.all([
      sha256Hex(`${adminSalt}:admin123`),
      sha256Hex(`${staffSalt}:staff123`),
    ]);

    const authStore = {
      users: [
        {
          id: "77777777-7777-4777-8777-777777777701",
          email: "admin@inventaris.id",
          full_name: "Master Inventaris",
          role: "admin",
          avatar_url: null,
          password_salt: adminSalt,
          password_hash: adminHash,
          active: true,
          approval_status: "approved",
          can_view_inventory: true,
          can_view_assets: true,
          approved_at: now,
          created_at: now,
          updated_at: now,
        },
        {
          id: "77777777-7777-4777-8777-777777777702",
          email: "staff@inventaris.id",
          full_name: "Petugas Gudang APD",
          role: "officer",
          avatar_url: null,
          password_salt: staffSalt,
          password_hash: staffHash,
          active: true,
          approval_status: "approved",
          can_view_inventory: true,
          can_view_assets: true,
          approved_at: now,
          created_at: now,
          updated_at: now,
        },
      ],
      sessions: {},
    };

    await localBucket.put("_auth/users.json", JSON.stringify(authStore), {
      httpMetadata: { contentType: "application/json" },
    });
  }

  window.localStorage.setItem(SEED_FLAG, "done");
}

function installInBrowserHonoBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);
  seedReadyPromise = ensureSeeded();

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    const isLocalApi =
      parsedUrl.origin === window.location.origin &&
      (parsedUrl.pathname.startsWith("/api/") || parsedUrl.pathname === "/health");

    if (!isLocalApi) {
      return originalFetch(input, init);
    }

    await seedReadyPromise;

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
      return await app.fetch(req, LOCAL_ENV);
    } catch (err) {
      console.error("[Inventaris APD Local Bridge]", err);
      return new Response(
        JSON.stringify({ message: err instanceof Error ? err.message : "Kesalahan internal lokal." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

installInBrowserHonoBridge();

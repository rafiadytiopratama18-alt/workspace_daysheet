export interface R2PutOptions {
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

export interface R2ObjectBody {
  body: ReadableStream | null;
  httpEtag?: string;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

export interface R2BucketBinding {
  get(key: string): Promise<R2ObjectBody | null>;
  put(key: string, value: ArrayBuffer | ArrayBufferView | ReadableStream | string | Blob, options?: R2PutOptions): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export interface PagesEnv {
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_ROLE_KEY?: string;
  ADMIN_PASSWORD?: string;
  VITE_ADMIN_PASSWORD?: string;
  PORTFOLIO_R2?: R2BucketBinding;
  R2_BUCKET?: R2BucketBinding;
  COVERS_BUCKET?: R2BucketBinding;
  R2_PUBLIC_URL?: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  configured: boolean;
  canWrite: boolean;
}

export function getR2Bucket(env: PagesEnv): R2BucketBinding | null {
  return env.PORTFOLIO_R2 || env.R2_BUCKET || env.COVERS_BUCKET || null;
}

export function getR2PublicBaseUrl(env: PagesEnv): string {
  return (env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
}

export function getSupabaseConfig(env: PagesEnv): SupabaseConfig {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anonKey = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || "").trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ROLE_KEY || "").trim();

  return {
    url,
    anonKey,
    serviceRoleKey,
    configured: Boolean(url && (anonKey || serviceRoleKey)),
    canWrite: Boolean(url && serviceRoleKey),
  };
}

export function getAdminPassword(env: PagesEnv): string {
  return (env.ADMIN_PASSWORD || env.VITE_ADMIN_PASSWORD || "admin123").trim();
}

export function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(extraHeaders || {}),
    },
  });
}

function getSigningSecret(env: PagesEnv): string {
  const pass = getAdminPassword(env);
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ROLE_KEY || "daysheet-local-salt").trim();
  return `${pass}::${key}::daysheet-admin-v1`;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createAdminToken(env: PagesEnv): Promise<string> {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = `admin.${exp}`;
  const sig = await hmacHex(getSigningSecret(env), payload);
  return `${payload}.${sig}`;
}

export async function verifyAdminRequest(request: Request, env: PagesEnv): Promise<boolean> {
  const expectedPass = getAdminPassword(env);
  const directPass = request.headers.get("X-Admin-Password")?.trim();
  if (directPass && constantTimeEqual(directPass, expectedPass)) {
    return true;
  }

  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "admin") return false;

  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const expectedSig = await hmacHex(getSigningSecret(env), `admin.${parts[1]}`);
  return constantTimeEqual(parts[2], expectedSig);
}

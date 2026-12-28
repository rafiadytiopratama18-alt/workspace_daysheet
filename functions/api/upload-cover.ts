import {
  getSupabaseConfig,
  jsonResponse,
  verifyAdminRequest,
  type PagesEnv,
} from "./_shared";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

function decodeBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function onRequestPost(context: { request: Request; env: PagesEnv }): Promise<Response> {
  const authorized = await verifyAdminRequest(context.request, context.env);
  if (!authorized) {
    return jsonResponse({ ok: false, error: "Sesi admin tidak valid." }, 401);
  }

  const sb = getSupabaseConfig(context.env);
  if (!sb.canWrite) {
    return jsonResponse({ ok: false, error: "Supabase Storage belum dikonfigurasi." }, 503);
  }

  let body: { dataUrl?: string; prefix?: string };
  try {
    body = (await context.request.json()) as { dataUrl?: string; prefix?: string };
  } catch {
    return jsonResponse({ ok: false, error: "Body JSON tidak valid." }, 400);
  }

  const dataUrl = String(body.dataUrl || "");
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return jsonResponse({ ok: false, error: "Format dataUrl gambar tidak valid." }, 400);
  }

  const mime = match[1].toLowerCase();
  const ext = ALLOWED_MIME[mime];
  if (!ext) {
    return jsonResponse({ ok: false, error: "Format gambar harus JPG, PNG, WebP, atau SVG." }, 400);
  }

  const bytes = decodeBase64ToBytes(match[2]);
  if (bytes.byteLength > 5 * 1024 * 1024) {
    return jsonResponse({ ok: false, error: "Ukuran gambar maksimal 5 MB." }, 400);
  }

  const safePrefix = String(body.prefix || "cover")
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "")
    .slice(0, 32) || "cover";
  const rand = Math.random().toString(36).slice(2, 8);
  const objectPath = `${safePrefix}-${Date.now()}-${rand}.${ext}`;

  try {
    const uploadRes = await fetch(`${sb.url}/storage/v1/object/portfolio-covers/${objectPath}`, {
      method: "POST",
      headers: {
        apikey: sb.serviceRoleKey,
        Authorization: `Bearer ${sb.serviceRoleKey}`,
        "Content-Type": mime,
        "x-upsert": "true",
      },
      body: bytes,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => "");
      return jsonResponse(
        {
          ok: false,
          error: `Upload ke Storage gagal (${uploadRes.status}): ${errText.slice(0, 180)}`,
        },
        502,
      );
    }

    const publicUrl = `${sb.url}/storage/v1/object/public/portfolio-covers/${objectPath}`;
    return jsonResponse({ ok: true, url: publicUrl });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal upload ke Supabase Storage.",
      },
      502,
    );
  }
}

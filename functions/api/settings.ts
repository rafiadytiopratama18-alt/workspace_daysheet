import {
  getR2Bucket,
  getSupabaseConfig,
  jsonResponse,
  verifyAdminRequest,
  type PagesEnv,
} from "./_shared";

export async function onRequestGet(context: { request: Request; env: PagesEnv }): Promise<Response> {
  const sb = getSupabaseConfig(context.env);
  const r2Ready = Boolean(getR2Bucket(context.env));
  if (!sb.configured) {
    return jsonResponse({
      configured: false,
      canWrite: false,
      r2Ready,
      settings: null,
    });
  }

  const readKey = sb.anonKey || sb.serviceRoleKey;
  try {
    const res = await fetch(
      `${sb.url}/rest/v1/portfolio_settings?id=eq.main&select=settings,updated_at`,
      {
        headers: {
          apikey: readKey,
          Authorization: `Bearer ${readKey}`,
          Accept: "application/json",
        },
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return jsonResponse(
        {
          configured: true,
          canWrite: sb.canWrite,
          r2Ready,
          settings: null,
          error: `Gagal membaca pengaturan (${res.status}): ${errText.slice(0, 180)}`,
        },
        200,
      );
    }

    const rows = (await res.json()) as Array<{ settings?: unknown; updated_at?: string }>;
    const row = Array.isArray(rows) ? rows[0] : null;
    const rawSettings =
      row && row.settings && typeof row.settings === "object" && Object.keys(row.settings).length > 0
        ? row.settings
        : null;

    return jsonResponse({
      configured: true,
      canWrite: sb.canWrite,
      r2Ready,
      settings: rawSettings,
      updatedAt: row?.updated_at || null,
    });
  } catch (err) {
    return jsonResponse(
      {
        configured: true,
        canWrite: sb.canWrite,
        r2Ready,
        settings: null,
        error: err instanceof Error ? err.message : "Koneksi ke database gagal.",
      },
      200,
    );
  }
}

export async function onRequestPut(context: { request: Request; env: PagesEnv }): Promise<Response> {
  const authorized = await verifyAdminRequest(context.request, context.env);
  if (!authorized) {
    return jsonResponse({ ok: false, error: "Sesi admin tidak valid. Silakan login ulang." }, 401);
  }

  const sb = getSupabaseConfig(context.env);
  if (!sb.canWrite) {
    return jsonResponse(
      {
        ok: false,
        error:
          "Environment SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diatur di Cloudflare Pages.",
      },
      503,
    );
  }

  let body: { settings?: unknown };
  try {
    body = (await context.request.json()) as { settings?: unknown };
  } catch {
    return jsonResponse({ ok: false, error: "Body JSON tidak valid." }, 400);
  }

  if (!body || !body.settings || typeof body.settings !== "object") {
    return jsonResponse({ ok: false, error: "Objek settings wajib diisi." }, 400);
  }

  try {
    const res = await fetch(`${sb.url}/rest/v1/portfolio_settings?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: sb.serviceRoleKey,
        Authorization: `Bearer ${sb.serviceRoleKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify([
        {
          id: "main",
          settings: body.settings,
          updated_at: new Date().toISOString(),
        },
      ]),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return jsonResponse(
        {
          ok: false,
          error: `Gagal menyimpan ke Supabase (${res.status}): ${errText.slice(0, 220)}`,
        },
        502,
      );
    }

    const saved = (await res.json()) as Array<{ settings?: unknown; updated_at?: string }>;
    return jsonResponse({
      ok: true,
      settings: saved[0]?.settings ?? body.settings,
      updatedAt: saved[0]?.updated_at ?? new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal menghubungi server Supabase.",
      },
      502,
    );
  }
}

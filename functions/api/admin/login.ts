import {
  createAdminToken,
  getAdminPassword,
  getSupabaseConfig,
  jsonResponse,
  type PagesEnv,
} from "../_shared";

export async function onRequestPost(context: { request: Request; env: PagesEnv }): Promise<Response> {
  try {
    const body = (await context.request.json().catch(() => ({}))) as { password?: string };
    const provided = String(body.password || "").trim();
    const expected = getAdminPassword(context.env);

    if (!provided || provided !== expected) {
      return jsonResponse({ ok: false, error: "Kata sandi salah." }, 401);
    }

    const token = await createAdminToken(context.env);
    const sb = getSupabaseConfig(context.env);

    return jsonResponse({
      ok: true,
      token,
      onlineStorage: sb.canWrite,
    });
  } catch {
    return jsonResponse({ ok: false, error: "Permintaan tidak valid." }, 400);
  }
}

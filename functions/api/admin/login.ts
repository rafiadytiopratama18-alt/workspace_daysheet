import {
  createAdminToken,
  getAdminPassword,
  getR2Bucket,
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
    const r2Ready = Boolean(getR2Bucket(context.env));

    return jsonResponse({
      ok: true,
      token,
      onlineStorage: sb.canWrite,
      r2Ready,
    });
  } catch {
    return jsonResponse({ ok: false, error: "Permintaan tidak valid." }, 400);
  }
}

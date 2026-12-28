import { getR2Bucket, type PagesEnv } from "../_shared";

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export async function onRequestGet(context: {
  request: Request;
  env: PagesEnv;
  params: { key?: string | string[] };
}): Promise<Response> {
  const r2 = getR2Bucket(context.env);
  if (!r2) {
    return new Response("R2 binding not configured", { status: 404 });
  }

  const rawParam = context.params?.key;
  const objectKey = Array.isArray(rawParam) ? rawParam.join("/") : String(rawParam || "");
  if (!objectKey || objectKey.includes("..")) {
    return new Response("Invalid media key", { status: 400 });
  }

  const obj = await r2.get(objectKey);
  if (!obj || !obj.body) {
    return new Response("Not found", { status: 404 });
  }

  const ext = objectKey.split(".").pop()?.toLowerCase() || "";
  const contentType =
    obj.httpMetadata?.contentType || CONTENT_TYPE_BY_EXT[ext] || "application/octet-stream";

  const headers = new Headers();
  headers.set("Content-Type", contentType);
  headers.set(
    "Cache-Control",
    obj.httpMetadata?.cacheControl || "public, max-age=31536000, immutable",
  );
  if (obj.httpEtag) {
    headers.set("ETag", obj.httpEtag);
  }

  return new Response(obj.body, { status: 200, headers });
}

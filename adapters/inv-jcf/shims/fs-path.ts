import { BrowserBuffer } from "./buffer-poly";

const virtualFiles = new Map<string, BrowserBuffer>();

export function mkdirSync(_p: string, _opts?: any) {
  return undefined;
}

export function existsSync(p: string): boolean {
  return virtualFiles.has(String(p));
}

export function writeFileSync(p: string, data: any) {
  virtualFiles.set(String(p), BrowserBuffer.from(data));
}

export function readFileSync(p: string, enc?: string): any {
  const buf = virtualFiles.get(String(p)) || new BrowserBuffer(0);
  return enc ? buf.toString(enc) : buf;
}

export function join(...parts: string[]): string {
  return parts
    .filter(Boolean)
    .join("/")
    .replace(/\/+/g, "/");
}

export function resolve(...parts: string[]): string {
  return join("/", ...parts);
}

export function basename(p: string): string {
  const clean = String(p || "").replace(/\\/g, "/");
  const idx = clean.lastIndexOf("/");
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

export function extname(p: string): string {
  const b = basename(p);
  const idx = b.lastIndexOf(".");
  return idx > 0 ? b.slice(idx) : "";
}

export default {
  mkdirSync,
  existsSync,
  writeFileSync,
  readFileSync,
  join,
  resolve,
  basename,
  extname,
};

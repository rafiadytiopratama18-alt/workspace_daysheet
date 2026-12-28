/**
 * Minimal browser polyfill for Node's Buffer & process.env
 * used by CheeseOps in-browser backend (auth.ts, store.ts, exportBuilder.ts).
 */

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/-/g, "+").replace(/_/g, "/");
  const pad = clean.length % 4 ? "=".repeat(4 - (clean.length % 4)) : "";
  const binary = atob(clean + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 ? "0" + hex : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export class BrowserBuffer extends Uint8Array {
  static override from(input: any, encoding?: any): any {
    if (input instanceof Uint8Array) {
      return new BrowserBuffer(input);
    }
    if (ArrayBuffer.isView(input)) {
      return new BrowserBuffer(new Uint8Array(input.buffer, input.byteOffset, input.byteLength));
    }
    if (input instanceof ArrayBuffer) {
      return new BrowserBuffer(new Uint8Array(input));
    }
    if (Array.isArray(input)) {
      return new BrowserBuffer(input);
    }
    const str = String(input ?? "");
    const enc = typeof encoding === "string" ? encoding.toLowerCase() : "utf8";
    if (enc === "base64" || enc === "base64url") {
      return new BrowserBuffer(base64ToBytes(str));
    }
    if (enc === "hex") {
      return new BrowserBuffer(hexToBytes(str));
    }
    return new BrowserBuffer(new TextEncoder().encode(str));
  }

  static alloc(size: number, fill = 0): BrowserBuffer {
    const buf = new BrowserBuffer(size);
    if (fill) buf.fill(fill);
    return buf;
  }

  static isBuffer(val: any): val is BrowserBuffer {
    return val instanceof BrowserBuffer || val instanceof Uint8Array;
  }

  static concat(list: Uint8Array[]): BrowserBuffer {
    const total = list.reduce((sum, b) => sum + b.length, 0);
    const out = new BrowserBuffer(total);
    let offset = 0;
    for (const b of list) {
      out.set(b, offset);
      offset += b.length;
    }
    return out;
  }

  static byteLength(input: any, encoding = "utf8"): number {
    return BrowserBuffer.from(input, encoding).byteLength;
  }

  toString(encoding = "utf8"): string {
    const enc = String(encoding || "utf8").toLowerCase();
    if (enc === "hex") return bytesToHex(this);
    if (enc === "base64") return bytesToBase64(this);
    if (enc === "base64url") {
      return bytesToBase64(this).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
    return new TextDecoder().decode(this);
  }
}

export function installBrowserNodeGlobals() {
  const g = globalThis as any;
  if (!g.Buffer) {
    g.Buffer = BrowserBuffer;
  }
  if (!g.process) {
    g.process = {
      env: {
        NODE_ENV: "development",
        STORAGE_MODE: "local",
        SEED_DEMO_DATA: "true",
        SESSION_SECRET: "daysheet-pure-local-cheeseops-session-secret-2026",
      },
      cwd: () => "/",
    };
  }
}

installBrowserNodeGlobals();

import { BrowserBuffer, installBrowserNodeGlobals } from "./buffer-poly";

installBrowserNodeGlobals();

function fnvMix(data: Uint8Array, seed1: number, seed2: number): Uint8Array {
  const out = new Uint8Array(32);
  let h1 = seed1 >>> 0;
  let h2 = seed2 >>> 0;
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < data.length; i++) {
      const b = data[i];
      h1 = Math.imul(h1 ^ b ^ (round * 31 + i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ((b + i + round * 17) & 0xff), 0x85ebca6b) >>> 0;
      h1 = ((h1 << 13) | (h1 >>> 19)) >>> 0;
      h2 = ((h2 << 7) | (h2 >>> 25)) >>> 0;
    }
    const base = round * 8;
    out[base + 0] = h1 & 0xff;
    out[base + 1] = (h1 >>> 8) & 0xff;
    out[base + 2] = (h1 >>> 16) & 0xff;
    out[base + 3] = (h1 >>> 24) & 0xff;
    out[base + 4] = h2 & 0xff;
    out[base + 5] = (h2 >>> 8) & 0xff;
    out[base + 6] = (h2 >>> 16) & 0xff;
    out[base + 7] = (h2 >>> 24) & 0xff;
  }
  return out;
}

export function randomUUID(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function randomBytes(size: number): BrowserBuffer {
  const arr = new BrowserBuffer(size);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < size; i++) arr[i] = (Math.random() * 256) | 0;
  }
  return arr;
}

export function createHash(_alg: string) {
  const chunks: Uint8Array[] = [];
  return {
    update(data: string | Uint8Array) {
      chunks.push(BrowserBuffer.from(data));
      return this;
    },
    digest(encoding?: string) {
      const merged = BrowserBuffer.concat(chunks);
      const raw = new BrowserBuffer(fnvMix(merged, 0x811c9dc5, 0x9e3779b9));
      return encoding ? raw.toString(encoding) : raw;
    },
  };
}

export function createHmac(_alg: string, key: string | Uint8Array) {
  const keyBytes = BrowserBuffer.from(key);
  const chunks: Uint8Array[] = [keyBytes];
  return {
    update(data: string | Uint8Array) {
      chunks.push(BrowserBuffer.from(data));
      return this;
    },
    digest(encoding?: string) {
      const merged = BrowserBuffer.concat(chunks);
      const raw = new BrowserBuffer(fnvMix(merged, 0x6a09e667, 0xbb67ae85));
      return encoding ? raw.toString(encoding) : raw;
    },
  };
}

export function scryptSync(password: string | Uint8Array, salt: string | Uint8Array, keylen = 32): BrowserBuffer {
  const input = BrowserBuffer.concat([
    BrowserBuffer.from("scrypt:"),
    BrowserBuffer.from(salt),
    BrowserBuffer.from(":"),
    BrowserBuffer.from(password),
  ]);
  const out = new BrowserBuffer(keylen);
  let state = fnvMix(input, 0x243f6a88, 0x85a308d3);
  for (let i = 0; i < keylen; i++) {
    out[i] = state[i % state.length];
    if ((i + 1) % 32 === 0 && i + 1 < keylen) {
      state = fnvMix(state, 0x13198a2e + i, 0x03707344 + i);
    }
  }
  return out;
}

export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export default {
  randomUUID,
  randomBytes,
  createHash,
  createHmac,
  scryptSync,
  timingSafeEqual,
};

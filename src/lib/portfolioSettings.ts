import type {
  HeroMonitorSlot,
  PortfolioProject,
  PortfolioSettings,
  PortfolioThemeSettings,
  ResolvedHeroMonitor,
} from "../types";

export const PORTFOLIO_SETTINGS_KEY = "daysheet_portfolio_settings_v1";
export const ADMIN_SESSION_KEY = "daysheet_admin_unlocked_v1";
export const ADMIN_TOKEN_KEY = "daysheet_admin_token_v1";

export function normalizePortfolioSettings(raw: unknown): PortfolioSettings {
  if (!raw || typeof raw !== "object") return createDefaultSettings();
  const parsed = raw as Partial<PortfolioSettings>;
  const heroMonitors =
    Array.isArray(parsed.heroMonitors) && parsed.heroMonitors.length === 3
      ? (parsed.heroMonitors as [HeroMonitorSlot, HeroMonitorSlot, HeroMonitorSlot])
      : undefined;
  return {
    theme: {
      ...DEFAULT_THEME,
      ...(parsed.theme || {}),
    },
    cards: parsed.cards && typeof parsed.cards === "object" ? parsed.cards : {},
    heroMonitors,
  };
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export interface RemoteSettingsResponse {
  configured: boolean;
  canWrite: boolean;
  r2Ready: boolean;
  settings: PortfolioSettings | null;
  error?: string;
}

export async function fetchRemotePortfolioSettings(): Promise<RemoteSettingsResponse> {
  try {
    const res = await fetch("/api/settings", {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { configured: false, canWrite: false, r2Ready: false, settings: null };
    }
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return { configured: false, canWrite: false, r2Ready: false, settings: null };
    }
    const data = (await res.json()) as {
      configured?: boolean;
      canWrite?: boolean;
      r2Ready?: boolean;
      settings?: unknown;
      error?: string;
    };
    const normalized = data.settings ? normalizePortfolioSettings(data.settings) : null;
    if (normalized) {
      try {
        savePortfolioSettings(normalized);
      } catch {
        // ignore local quota error
      }
    }
    return {
      configured: Boolean(data.configured),
      canWrite: Boolean(data.canWrite),
      r2Ready: Boolean(data.r2Ready),
      settings: normalized,
      error: data.error,
    };
  } catch {
    return { configured: false, canWrite: false, r2Ready: false, settings: null };
  }
}

export async function loginAdminRemote(password: string): Promise<{
  ok: boolean;
  token?: string;
  onlineStorage?: boolean;
  r2Ready?: boolean;
  fallbackLocal?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      return { ok: false, fallbackLocal: true };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      token?: string;
      onlineStorage?: boolean;
      r2Ready?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || "Kata sandi salah." };
    }
    if (data.token) setAdminToken(data.token);
    return {
      ok: true,
      token: data.token,
      onlineStorage: Boolean(data.onlineStorage),
      r2Ready: Boolean(data.r2Ready),
    };
  } catch {
    return { ok: false, fallbackLocal: true };
  }
}

export async function saveRemotePortfolioSettings(
  settings: PortfolioSettings,
): Promise<{ ok: boolean; online: boolean; error?: string; unauthorized?: boolean }> {
  // Always keep local cache synced
  savePortfolioSettings(settings);

  const token = getAdminToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers,
      body: JSON.stringify({ settings }),
    });
    const contentType = res.headers.get("content-type") || "";
    if (res.status === 404 || !contentType.includes("application/json")) {
      return { ok: true, online: false };
    }
    if (res.status === 401) {
      return {
        ok: false,
        online: false,
        unauthorized: true,
        error: "Sesi admin kedaluwarsa. Silakan login ulang.",
      };
    }
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        online: false,
        error: data.error || "Gagal menyimpan ke database online.",
      };
    }
    return { ok: true, online: true };
  } catch {
    return { ok: true, online: false };
  }
}

export async function uploadCoverRemote(dataUrl: string, prefix: string): Promise<string> {
  const token = getAdminToken();
  if (!token) return dataUrl;

  try {
    const res = await fetch("/api/upload-cover", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dataUrl, prefix }),
    });
    if (!res.ok) return dataUrl;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) return dataUrl;
    const data = (await res.json()) as { ok?: boolean; url?: string };
    return data.ok && data.url ? data.url : dataUrl;
  } catch {
    return dataUrl;
  }
}

export const DEFAULT_THEME: PortfolioThemeSettings = {
  pageBg: "#ffffff",
  heroBg: "#f8fafc",
  cardBg: "#ffffff",
  textColor: "#0f172a",
};

export interface ThemePreset {
  id: string;
  label: string;
  theme: PortfolioThemeSettings;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "clean-white",
    label: "Putih Bersih",
    theme: {
      pageBg: "#ffffff",
      heroBg: "#f8fafc",
      cardBg: "#ffffff",
      textColor: "#0f172a",
    },
  },
  {
    id: "soft-gray",
    label: "Abu Lembut",
    theme: {
      pageBg: "#f1f5f9",
      heroBg: "#f8fafc",
      cardBg: "#ffffff",
      textColor: "#0f172a",
    },
  },
  {
    id: "warm-cream",
    label: "Krem Hangat",
    theme: {
      pageBg: "#faf8f5",
      heroBg: "#fffbeb",
      cardBg: "#ffffff",
      textColor: "#1c1917",
    },
  },
  {
    id: "soft-blue",
    label: "Biru Tipis",
    theme: {
      pageBg: "#eff6ff",
      heroBg: "#f8fbff",
      cardBg: "#ffffff",
      textColor: "#0f172a",
    },
  },
  {
    id: "dark-slate",
    label: "Gelap Slate",
    theme: {
      pageBg: "#0f172a",
      heroBg: "#111c33",
      cardBg: "#1e293b",
      textColor: "#f8fafc",
    },
  },
];

export function createDefaultSettings(): PortfolioSettings {
  return {
    theme: { ...DEFAULT_THEME },
    cards: {},
  };
}

export function loadPortfolioSettings(): PortfolioSettings {
  if (typeof window === "undefined") return createDefaultSettings();
  try {
    const raw = window.localStorage.getItem(PORTFOLIO_SETTINGS_KEY);
    if (!raw) return createDefaultSettings();
    return normalizePortfolioSettings(JSON.parse(raw));
  } catch {
    return createDefaultSettings();
  }
}

export function getDefaultHeroMonitorSlots(
  projects: PortfolioProject[],
): [HeroMonitorSlot, HeroMonitorSlot, HeroMonitorSlot] {
  const center = projects[0]?.id || "";
  const left = projects[1]?.id || center;
  const right = projects[2]?.id || left || center;
  return [{ projectId: left }, { projectId: center }, { projectId: right }];
}

export function resolveHeroMonitors(
  projects: PortfolioProject[],
  settings: PortfolioSettings,
): [ResolvedHeroMonitor, ResolvedHeroMonitor, ResolvedHeroMonitor] {
  const defaults = getDefaultHeroMonitorSlots(projects);
  const rawSlots =
    settings.heroMonitors && settings.heroMonitors.length === 3
      ? settings.heroMonitors
      : defaults;

  const fallbackProj = projects[0];
  const resolved = rawSlots.map((slot, idx) => {
    const target =
      projects.find((p) => p.id === slot?.projectId) ||
      projects.find((p) => p.id === defaults[idx]?.projectId) ||
      fallbackProj;

    const hasCustomCover = Boolean(slot?.customCover?.trim());
    return {
      projectId: target?.id || "",
      name: target?.name || `Layar ${idx + 1}`,
      accent: target?.accent || "#2563eb",
      cover: hasCustomCover ? slot!.customCover!.trim() : target?.cover || "",
      coverPosX:
        typeof slot?.coverPosX === "number"
          ? slot.coverPosX
          : (target?.coverPosX ?? 50),
      coverPosY:
        typeof slot?.coverPosY === "number"
          ? slot.coverPosY
          : (target?.coverPosY ?? 50),
      coverZoom:
        typeof slot?.coverZoom === "number"
          ? slot.coverZoom
          : (target?.coverZoom ?? 100),
    };
  });

  return [resolved[0], resolved[1], resolved[2]];
}

export function savePortfolioSettings(settings: PortfolioSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PORTFOLIO_SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? "Penyimpanan browser penuh. Gunakan gambar sampul dengan ukuran lebih kecil."
        : "Gagal menyimpan pengaturan.",
    );
  }
}

export function applyProjectOverrides(
  baseProjects: PortfolioProject[],
  settings: PortfolioSettings,
): PortfolioProject[] {
  return baseProjects.map((project) => {
    const ov = settings.cards[project.id];
    if (!ov) {
      return {
        ...project,
        coverPosX: project.coverPosX ?? 50,
        coverPosY: project.coverPosY ?? 50,
        coverZoom: project.coverZoom ?? 100,
      };
    }
    return {
      ...project,
      name: ov.name?.trim() ? ov.name : project.name,
      description: ov.description !== undefined ? ov.description : project.description,
      cover: ov.cover?.trim() ? ov.cover : project.cover,
      coverPosX: typeof ov.coverPosX === "number" ? ov.coverPosX : (project.coverPosX ?? 50),
      coverPosY: typeof ov.coverPosY === "number" ? ov.coverPosY : (project.coverPosY ?? 50),
      coverZoom: typeof ov.coverZoom === "number" ? ov.coverZoom : (project.coverZoom ?? 100),
      accent: ov.accent?.trim() ? ov.accent : project.accent,
      hidden: Boolean(ov.hidden),
    };
  });
}

export function isHexDark(hex: string): boolean {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export function compressCoverImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("File harus berupa gambar (JPG, PNG, WebP, atau SVG)."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error("Ukuran gambar maksimal 5 MB."));
      return;
    }
    if (file.type === "image/svg+xml") {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Gagal membaca file SVG."));
      reader.readAsDataURL(file);
      return;
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1440;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objUrl);
          reject(new Error("Gagal memproses gambar."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        URL.revokeObjectURL(objUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err instanceof Error ? err : new Error("Gagal mengonversi gambar."));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error("File gambar tidak dapat dibaca."));
    };
    img.src = objUrl;
  });
}

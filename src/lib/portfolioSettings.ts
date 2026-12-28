import type {
  PortfolioProject,
  PortfolioSettings,
  PortfolioThemeSettings,
} from "../types";

export const PORTFOLIO_SETTINGS_KEY = "daysheet_portfolio_settings_v1";
export const ADMIN_SESSION_KEY = "daysheet_admin_unlocked_v1";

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
    const parsed = JSON.parse(raw) as Partial<PortfolioSettings>;
    return {
      theme: {
        ...DEFAULT_THEME,
        ...(parsed.theme || {}),
      },
      cards: parsed.cards && typeof parsed.cards === "object" ? parsed.cards : {},
    };
  } catch {
    return createDefaultSettings();
  }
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

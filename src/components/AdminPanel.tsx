import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  LogOut,
  Monitor,
  Move,
  Palette,
  RotateCcw,
  Save,
  Upload,
} from "lucide-react";
import type {
  HeroMonitorSlot,
  PortfolioProject,
  PortfolioSettings,
  PortfolioThemeSettings,
} from "../types";
import {
  ADMIN_SESSION_KEY,
  applyProjectOverrides,
  compressCoverImage,
  createDefaultSettings,
  DEFAULT_THEME,
  fetchRemotePortfolioSettings,
  getDefaultHeroMonitorSlots,
  loginAdminRemote,
  resolveHeroMonitors,
  saveRemotePortfolioSettings,
  setAdminToken,
  THEME_PRESETS,
  uploadCoverRemote,
} from "../lib/portfolioSettings";

const ADMIN_PASSCODE = (import.meta.env.VITE_ADMIN_PASSWORD || "admin123").trim();

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

interface AdminPanelProps {
  baseProjects: PortfolioProject[];
  settings: PortfolioSettings;
  onSaveSettings: (next: PortfolioSettings) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type AdminTab = "cards" | "monitors" | "theme";

const MONITOR_SLOT_LABELS = [
  { index: 0 as const, label: "Monitor Kiri", sub: "Layar 1 - Scroll Tour 01" },
  { index: 1 as const, label: "Monitor Tengah", sub: "Layar 2 - Layar Utama & Tour 02" },
  { index: 2 as const, label: "Monitor Kanan", sub: "Layar 3 - Scroll Tour 03" },
];

export function AdminPanel({
  baseProjects,
  settings,
  onSaveSettings,
  onClose,
  onNotify,
}: AdminPanelProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState<AdminTab>("cards");
  const [draft, setDraft] = useState<PortfolioSettings>(() =>
    JSON.parse(JSON.stringify(settings)) as PortfolioSettings,
  );
  const [selectedCardId, setSelectedCardId] = useState<string>(baseProjects[0]?.id || "");
  const [selectedMonitorIdx, setSelectedMonitorIdx] = useState<0 | 1 | 2>(1);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [onlineReady, setOnlineReady] = useState<boolean | null>(null);
  const [r2Ready, setR2Ready] = useState(false);
  const [coverMeta, setCoverMeta] = useState<{ width: number; height: number } | null>(null);
  const [monitorCoverMeta, setMonitorCoverMeta] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [isDraggingMonitor, setIsDraggingMonitor] = useState(false);

  const previewFrameRef = useRef<HTMLDivElement | null>(null);
  const monitorPreviewRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const monitorDragRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const draftProjects = applyProjectOverrides(baseProjects, draft);
  const resolvedMonitors = resolveHeroMonitors(draftProjects, draft);
  const defaultMonitorSlots = getDefaultHeroMonitorSlots(draftProjects);
  const activeMonitorSlots: [HeroMonitorSlot, HeroMonitorSlot, HeroMonitorSlot] =
    draft.heroMonitors && draft.heroMonitors.length === 3
      ? draft.heroMonitors
      : defaultMonitorSlots;
  const activeMonitorSlot = activeMonitorSlots[selectedMonitorIdx];
  const activeResolvedMonitor = resolvedMonitors[selectedMonitorIdx];
  const activeMonitorHasCustomCover = Boolean(activeMonitorSlot?.customCover?.trim());

  const selectedBase = baseProjects.find((p) => p.id === selectedCardId) || baseProjects[0];
  const selectedOverride = selectedBase ? draft.cards[selectedBase.id] || {} : {};
  const currentName = selectedOverride.name ?? selectedBase?.name ?? "";
  const currentDesc = selectedOverride.description ?? selectedBase?.description ?? "";
  const currentCover = selectedOverride.cover ?? selectedBase?.cover ?? "";
  const currentPosX = typeof selectedOverride.coverPosX === "number" ? selectedOverride.coverPosX : 50;
  const currentPosY = typeof selectedOverride.coverPosY === "number" ? selectedOverride.coverPosY : 50;
  const currentZoom = typeof selectedOverride.coverZoom === "number" ? selectedOverride.coverZoom : 100;
  const currentAccent = selectedOverride.accent ?? selectedBase?.accent ?? "#2563eb";
  const currentHidden = Boolean(selectedOverride.hidden);

  useEffect(() => {
    setCoverMeta(null);
  }, [currentCover, selectedCardId]);

  useEffect(() => {
    setMonitorCoverMeta(null);
  }, [activeResolvedMonitor.cover, selectedMonitorIdx]);

  useEffect(() => {
    let active = true;
    fetchRemotePortfolioSettings().then((res) => {
      if (!active) return;
      setOnlineReady(res.canWrite);
      setR2Ready(res.r2Ready);
      if (res.settings) {
        setDraft(JSON.parse(JSON.stringify(res.settings)) as PortfolioSettings);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = password.trim();
    if (!entered) return;
    setLoggingIn(true);
    setAuthError("");

    const remote = await loginAdminRemote(entered);
    setLoggingIn(false);

    if (remote.ok) {
      setUnlocked(true);
      if (typeof remote.onlineStorage === "boolean") {
        setOnlineReady(remote.onlineStorage);
      }
      if (typeof remote.r2Ready === "boolean") {
        setR2Ready(remote.r2Ready);
      }
      onNotify(
        remote.onlineStorage
          ? remote.r2Ready
            ? "Masuk ke Panel Admin (Database Online + R2 Aktif)"
            : "Masuk ke Panel Admin (Database Online Aktif)"
          : "Masuk ke Panel Admin (Mode Lokal)",
      );
      return;
    }

    if (remote.fallbackLocal) {
      if (entered !== ADMIN_PASSCODE) {
        setAuthError("Kata sandi salah.");
        return;
      }
      setUnlocked(true);
      setOnlineReady(false);
      try {
        window.sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      } catch {
        // ignore
      }
      onNotify("Masuk ke Panel Admin (Mode Lokal)");
      return;
    }

    setAuthError(remote.error || "Kata sandi salah.");
  };

  const handleLogout = () => {
    setUnlocked(false);
    setPassword("");
    setAdminToken(null);
    onClose();
  };

  const persistDraft = async (next: PortfolioSettings, message = "Perubahan berhasil disimpan") => {
    setSaving(true);
    try {
      const res = await saveRemotePortfolioSettings(next);
      if (res.unauthorized) {
        setUnlocked(false);
        setAdminToken(null);
        onNotify(res.error || "Sesi admin habis, silakan login ulang");
        return;
      }
      onSaveSettings(next);
      setDraft(next);
      if (res.ok && res.online) {
        setOnlineReady(true);
        onNotify(`${message} (Tersimpan Online)`);
      } else if (!res.ok && res.error) {
        onNotify(`Tersimpan lokal saja: ${res.error}`);
      } else {
        onNotify(message);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Gagal menyimpan perubahan");
    } finally {
      setSaving(false);
    }
  };

  const updateSelectedCard = (patch: Partial<PortfolioSettings["cards"][string]>) => {
    if (!selectedBase) return;
    setDraft((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [selectedBase.id]: {
          ...(prev.cards[selectedBase.id] || {}),
          ...patch,
        },
      },
    }));
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedBase) return;
    setUploading(true);
    try {
      const compressed = await compressCoverImage(file);
      const finalUrl = await uploadCoverRemote(compressed, `card-${selectedBase.id}`);
      updateSelectedCard({ cover: finalUrl, coverPosX: 50, coverPosY: 50, coverZoom: 100 });
      onNotify(
        finalUrl.startsWith("http") || finalUrl.startsWith("/api/media/")
          ? "Foto sampul terunggah ke Storage, siap diatur posisinya"
          : "Foto sampul siap diatur posisinya",
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Gagal memuat gambar");
    } finally {
      setUploading(false);
    }
  };

  const handleCoverPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCover(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: currentPosX,
      startY: currentPosY,
    };
  };

  const handleCoverPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCover || !dragOriginRef.current || !previewFrameRef.current) return;
    const rect = previewFrameRef.current.getBoundingClientRect();
    const dx = e.clientX - dragOriginRef.current.clientX;
    const dy = e.clientY - dragOriginRef.current.clientY;
    const sensitivity = 100 / Math.max(120, Math.min(rect.width, rect.height));
    const nextX = Math.round(clamp(dragOriginRef.current.startX - dx * sensitivity, 0, 100));
    const nextY = Math.round(clamp(dragOriginRef.current.startY - dy * sensitivity, 0, 100));
    updateSelectedCard({ coverPosX: nextX, coverPosY: nextY });
  };

  const handleCoverPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingCover) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setIsDraggingCover(false);
    dragOriginRef.current = null;
  };

  const handleResetCoverPosition = () => {
    updateSelectedCard({ coverPosX: 50, coverPosY: 50, coverZoom: 100 });
  };

  const handleResetSelectedCard = () => {
    if (!selectedBase) return;
    const nextCards = { ...draft.cards };
    delete nextCards[selectedBase.id];
    const next = { ...draft, cards: nextCards };
    persistDraft(next, `Card ${selectedBase.name} dikembalikan ke bawaan`);
  };

  const updateMonitorSlot = (slotIdx: 0 | 1 | 2, patch: Partial<HeroMonitorSlot>) => {
    setDraft((prev) => {
      const currentProjects = applyProjectOverrides(baseProjects, prev);
      const baseSlots =
        prev.heroMonitors && prev.heroMonitors.length === 3
          ? prev.heroMonitors
          : getDefaultHeroMonitorSlots(currentProjects);
      const nextSlots: [HeroMonitorSlot, HeroMonitorSlot, HeroMonitorSlot] = [
        { ...baseSlots[0] },
        { ...baseSlots[1] },
        { ...baseSlots[2] },
      ];
      nextSlots[slotIdx] = {
        ...nextSlots[slotIdx],
        ...patch,
      };
      return {
        ...prev,
        heroMonitors: nextSlots,
      };
    });
  };

  const handleMonitorCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressCoverImage(file);
      const finalUrl = await uploadCoverRemote(compressed, `monitor-${selectedMonitorIdx + 1}`);
      updateMonitorSlot(selectedMonitorIdx, {
        customCover: finalUrl,
        coverPosX: 50,
        coverPosY: 50,
        coverZoom: 100,
      });
      onNotify(
        finalUrl.startsWith("http") || finalUrl.startsWith("/api/media/")
          ? "Sampul layar PC terunggah ke Storage, siap diatur posisinya"
          : "Sampul layar PC siap diatur posisinya",
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Gagal memuat gambar");
    } finally {
      setUploading(false);
    }
  };

  const handleMonitorPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingMonitor(true);
    monitorDragRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: activeResolvedMonitor.coverPosX,
      startY: activeResolvedMonitor.coverPosY,
    };
  };

  const handleMonitorPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingMonitor || !monitorDragRef.current || !monitorPreviewRef.current) return;
    const rect = monitorPreviewRef.current.getBoundingClientRect();
    const dx = e.clientX - monitorDragRef.current.clientX;
    const dy = e.clientY - monitorDragRef.current.clientY;
    const sensitivity = 100 / Math.max(120, Math.min(rect.width, rect.height));
    const nextX = Math.round(clamp(monitorDragRef.current.startX - dx * sensitivity, 0, 100));
    const nextY = Math.round(clamp(monitorDragRef.current.startY - dy * sensitivity, 0, 100));
    updateMonitorSlot(selectedMonitorIdx, { coverPosX: nextX, coverPosY: nextY });
  };

  const handleMonitorPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingMonitor) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setIsDraggingMonitor(false);
    monitorDragRef.current = null;
  };

  const handleResetMonitors = () => {
    const next = { ...draft };
    delete next.heroMonitors;
    persistDraft(next, "Top 3 layar PC dikembalikan ke bawaan");
  };

  const updateThemeField = (key: keyof PortfolioThemeSettings, value: string) => {
    setDraft((prev) => ({
      ...prev,
      theme: {
        ...prev.theme,
        [key]: value,
      },
    }));
  };

  const applyPreset = (presetTheme: PortfolioThemeSettings) => {
    setDraft((prev) => ({
      ...prev,
      theme: { ...presetTheme },
    }));
  };

  const handleResetAll = () => {
    const clean = createDefaultSettings();
    persistDraft(clean, "Semua pengaturan dikembalikan ke bawaan");
  };

  if (!unlocked) {
    return (
      <div className="admin-auth-page">
        <div className="admin-auth-card">
          <div className="admin-auth-head">
            <div className="admin-lock-icon">
              <Lock size={18} />
            </div>
            <h1>Panel Admin</h1>
            <p>Masukkan kata sandi untuk mengelola card portofolio dan warna web.</p>
          </div>

          <form onSubmit={handleLogin} className="admin-auth-form">
            <label htmlFor="admin-pass-input">Kata Sandi</label>
            <div className="admin-pass-wrap">
              <input
                id="admin-pass-input"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setAuthError("");
                }}
                placeholder="Masukkan kata sandi admin"
                autoFocus
                required
              />
              <button
                type="button"
                className="pass-eye-btn"
                onClick={() => setShowPass((v) => !v)}
                aria-label="Tampilkan atau sembunyikan sandi"
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {authError && <p className="admin-auth-error">{authError}</p>}

            <button type="submit" className="admin-btn-primary full" disabled={loggingIn}>
              {loggingIn ? "Memeriksa..." : "Masuk Panel Admin"}
            </button>
            <button type="button" className="admin-btn-ghost full" onClick={onClose}>
              <ArrowLeft size={15} />
              <span>Kembali ke Portofolio</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-topbar">
        <div className="admin-topbar-left">
          <button type="button" className="admin-back-btn" onClick={onClose}>
            <ArrowLeft size={16} />
            <span>Kembali</span>
          </button>
          <div className="admin-divider" />
          <div className="admin-title-group">
            <strong>Panel Admin</strong>
            <span>Daysheet Portofolio</span>
          </div>
        </div>

        <div className="admin-topbar-right">
          {onlineReady !== null && (
            <span
              className={`admin-sync-pill ${onlineReady ? "is-online" : "is-local"}`}
              title={
                onlineReady
                  ? r2Ready
                    ? "Pengaturan disimpan ke Supabase dan gambar diunggah ke Cloudflare R2"
                    : "Pengaturan disimpan online ke database"
                  : "Database online belum diatur di environment, simpan hanya di browser ini"
              }
            >
              <span className="admin-sync-dot" />
              <span className="hide-sm">
                {onlineReady ? (r2Ready ? "Database Online + R2" : "Database Online") : "Mode Lokal"}
              </span>
            </span>
          )}
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={handleResetAll}
            disabled={saving}
            title="Kembalikan semua card dan warna ke bawaan"
          >
            <RotateCcw size={14} />
            <span className="hide-sm">Reset Semua</span>
          </button>
          <button
            type="button"
            className="admin-btn-primary"
            disabled={saving}
            onClick={() => persistDraft(draft)}
          >
            <Save size={14} />
            <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
          </button>
          <button type="button" className="admin-icon-btn" onClick={handleLogout} title="Keluar">
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <div className="admin-shell">
        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cards"}
            className={`admin-tab ${activeTab === "cards" ? "active" : ""}`}
            onClick={() => setActiveTab("cards")}
          >
            <LayoutGrid size={15} />
            <span>Atur Card Portofolio</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "monitors"}
            className={`admin-tab ${activeTab === "monitors" ? "active" : ""}`}
            onClick={() => setActiveTab("monitors")}
          >
            <Monitor size={15} />
            <span>Top 3 Layar PC</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "theme"}
            className={`admin-tab ${activeTab === "theme" ? "active" : ""}`}
            onClick={() => setActiveTab("theme")}
          >
            <Palette size={15} />
            <span>Warna & Background Web</span>
          </button>
        </div>

        {activeTab === "cards" && selectedBase && (
          <div className="admin-cards-layout">
            <aside className="admin-card-list">
              <div className="admin-list-label">Daftar Project ({baseProjects.length})</div>
              {baseProjects.map((proj) => {
                const ov = draft.cards[proj.id];
                const displayName = ov?.name?.trim() || proj.name;
                const displayCover = ov?.cover?.trim() || proj.cover;
                const posX = typeof ov?.coverPosX === "number" ? ov.coverPosX : 50;
                const posY = typeof ov?.coverPosY === "number" ? ov.coverPosY : 50;
                const isHidden = Boolean(ov?.hidden);
                return (
                  <button
                    key={proj.id}
                    type="button"
                    className={`admin-card-item ${proj.id === selectedBase.id ? "active" : ""} ${
                      isHidden ? "is-hidden" : ""
                    }`}
                    onClick={() => setSelectedCardId(proj.id)}
                  >
                    <img
                      src={displayCover}
                      alt=""
                      className="admin-item-thumb"
                      style={{ objectPosition: `${posX}% ${posY}%` }}
                    />
                    <div className="admin-item-meta">
                      <strong>{displayName}</strong>
                      <span>{isHidden ? "Disembunyikan" : "Tampil di portofolio"}</span>
                    </div>
                  </button>
                );
              })}
            </aside>

            <section className="admin-editor-panel">
              <div className="admin-editor-head">
                <div>
                  <h2>Edit Card - {currentName}</h2>
                  <p>Ubah foto sampul, posisi gambar, judul, deskripsi, atau warna tombol.</p>
                </div>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={handleResetSelectedCard}
                >
                  <RotateCcw size={14} />
                  <span>Reset Card Ini</span>
                </button>
              </div>

              <div className="admin-editor-grid">
                <div className="admin-form-col">
                  <div className="admin-field">
                    <label htmlFor="card-title-input">Judul Card</label>
                    <input
                      id="card-title-input"
                      type="text"
                      value={currentName}
                      onChange={(e) => updateSelectedCard({ name: e.target.value })}
                      placeholder="Judul project"
                    />
                  </div>

                  <div className="admin-field">
                    <label htmlFor="card-desc-input">Deskripsi</label>
                    <textarea
                      id="card-desc-input"
                      rows={4}
                      value={currentDesc}
                      onChange={(e) => updateSelectedCard({ description: e.target.value })}
                      placeholder="Deskripsi singkat project"
                    />
                  </div>

                  <div className="admin-field">
                    <label>Foto Sampul</label>
                    <div className="cover-size-info">
                      <span>Ukuran ideal: <strong>1280 x 720 px</strong> (atau 960 x 540 px, rasio 16:9)</span>
                      {coverMeta && (
                        <span className="cover-natural-badge">
                          Ukuran asli gambar: <strong>{coverMeta.width} x {coverMeta.height} px</strong>
                        </span>
                      )}
                    </div>
                    <div className="cover-upload-row">
                      <label className="admin-upload-btn">
                        <Upload size={14} />
                        <span>{uploading ? "Memproses..." : "Upload Gambar"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleCoverUpload}
                          disabled={uploading}
                          hidden
                        />
                      </label>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() =>
                          updateSelectedCard({
                            cover: selectedBase.cover,
                            coverPosX: 50,
                            coverPosY: 50,
                            coverZoom: 100,
                          })
                        }
                      >
                        <ImageIcon size={14} />
                        <span>Sampul Bawaan</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={currentCover.startsWith("data:") ? "" : currentCover}
                      onChange={(e) => updateSelectedCard({ cover: e.target.value })}
                      placeholder="Atau tempel URL gambar sampul (https://...)"
                    />
                  </div>

                  {/* Position & Zoom Controls */}
                  <div className="cover-position-box">
                    <div className="cover-position-head">
                      <span>Atur Posisi & Zoom Sampul</span>
                      <button
                        type="button"
                        className="btn-link-reset"
                        onClick={handleResetCoverPosition}
                      >
                        Tengah (Reset)
                      </button>
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <span>Geser Kiri - Kanan</span>
                        <strong>{currentPosX}%</strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={currentPosX}
                        onChange={(e) => updateSelectedCard({ coverPosX: Number(e.target.value) })}
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <span>Geser Atas - Bawah</span>
                        <strong>{currentPosY}%</strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={currentPosY}
                        onChange={(e) => updateSelectedCard({ coverPosY: Number(e.target.value) })}
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <span>Perbesar (Zoom)</span>
                        <strong>{currentZoom}%</strong>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={200}
                        value={currentZoom}
                        onChange={(e) => updateSelectedCard({ coverZoom: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="admin-field-row">
                    <div className="admin-field">
                      <label htmlFor="card-accent-input">Warna Tombol</label>
                      <div className="color-input-pair">
                        <input
                          id="card-accent-input"
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(currentAccent) ? currentAccent : "#2563eb"}
                          onChange={(e) => updateSelectedCard({ accent: e.target.value })}
                        />
                        <input
                          type="text"
                          value={currentAccent}
                          onChange={(e) => updateSelectedCard({ accent: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-field">
                      <label>Visibilitas</label>
                      <button
                        type="button"
                        className={`visibility-toggle ${currentHidden ? "off" : "on"}`}
                        onClick={() => updateSelectedCard({ hidden: !currentHidden })}
                      >
                        {currentHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                        <span>{currentHidden ? "Tersembunyi" : "Ditampilkan"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Interactive Card Preview */}
                <div className="admin-preview-col">
                  <div className="preview-head-row">
                    <span className="preview-label">Preview Card (Rasio 16:9)</span>
                    <span className="preview-drag-hint">
                      <Move size={12} />
                      <span>Tarik foto untuk geser</span>
                    </span>
                  </div>
                  <div
                    className="preview-card-box"
                    style={{
                      background: draft.theme.cardBg,
                      color: draft.theme.textColor,
                    }}
                  >
                    <div
                      ref={previewFrameRef}
                      className={`preview-cover-wrap draggable ${isDraggingCover ? "dragging" : ""}`}
                      onPointerDown={handleCoverPointerDown}
                      onPointerMove={handleCoverPointerMove}
                      onPointerUp={handleCoverPointerUp}
                      onPointerCancel={handleCoverPointerUp}
                    >
                      <img
                        src={currentCover}
                        alt={currentName}
                        draggable={false}
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          if (img.naturalWidth && img.naturalHeight) {
                            setCoverMeta({
                              width: img.naturalWidth,
                              height: img.naturalHeight,
                            });
                          }
                        }}
                        style={{
                          objectPosition: `${currentPosX}% ${currentPosY}%`,
                          transform: currentZoom !== 100 ? `scale(${currentZoom / 100})` : undefined,
                          transformOrigin: `${currentPosX}% ${currentPosY}%`,
                        }}
                      />
                    </div>
                    <div className="preview-card-body">
                      <h3>{currentName || "Judul Project"}</h3>
                      <p>{currentDesc || "Deskripsi singkat project..."}</p>
                      <span className="preview-btn" style={{ background: currentAccent }}>
                        Jalankan Workspace
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === "monitors" && (
          <div className="admin-monitors-layout">
            <section className="admin-editor-panel">
              <div className="admin-editor-head">
                <div>
                  <h2>Top 3 Layar PC Halaman Depan</h2>
                  <p>
                    Pilih 3 project yang tampil di monitor 3D halaman utama, lalu ganti sampul
                    atau atur posisi gambar langsung di masing-masing layar.
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={handleResetMonitors}
                >
                  <RotateCcw size={14} />
                  <span>Reset Top 3</span>
                </button>
              </div>

              {/* Interactive 3-Monitor Selector Bar */}
              <div className="admin-monitor-trio">
                {MONITOR_SLOT_LABELS.map((slotInfo) => {
                  const mon = resolvedMonitors[slotInfo.index];
                  const isSelected = selectedMonitorIdx === slotInfo.index;
                  const isCustom = Boolean(activeMonitorSlots[slotInfo.index]?.customCover?.trim());
                  return (
                    <button
                      key={slotInfo.index}
                      type="button"
                      className={`admin-monitor-tile ${isSelected ? "active" : ""} ${
                        slotInfo.index === 1 ? "is-center" : ""
                      }`}
                      onClick={() => setSelectedMonitorIdx(slotInfo.index)}
                    >
                      <div className="admin-monitor-bezel">
                        <div className="admin-monitor-screen">
                          <img
                            src={mon.cover}
                            alt={mon.name}
                            style={{
                              objectPosition: `${mon.coverPosX}% ${mon.coverPosY}%`,
                              transform:
                                mon.coverZoom !== 100 ? `scale(${mon.coverZoom / 100})` : undefined,
                              transformOrigin: `${mon.coverPosX}% ${mon.coverPosY}%`,
                            }}
                          />
                        </div>
                        <div className="admin-monitor-stand" />
                      </div>
                      <div className="admin-monitor-caption">
                        <strong>{slotInfo.label}</strong>
                        <span>
                          {mon.name}
                          {isCustom ? " (Sampul Khusus)" : ""}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="admin-editor-grid">
                <div className="admin-form-col">
                  <div className="admin-field">
                    <label htmlFor="monitor-project-select">
                      Project untuk {MONITOR_SLOT_LABELS[selectedMonitorIdx].label}
                    </label>
                    <select
                      id="monitor-project-select"
                      className="admin-select"
                      value={activeResolvedMonitor.projectId}
                      onChange={(e) =>
                        updateMonitorSlot(selectedMonitorIdx, {
                          projectId: e.target.value,
                        })
                      }
                    >
                      {draftProjects.map((proj) => (
                        <option key={proj.id} value={proj.id}>
                          {proj.name}
                          {proj.hidden ? " (Tersembunyi di Grid)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="admin-field">
                    <label>Sampul di Dalam Layar PC</label>
                    <div className="cover-size-info">
                      <span>
                        Ukuran ideal layar PC: <strong>1280 x 720 px</strong> (rasio 16:9)
                      </span>
                      {monitorCoverMeta && (
                        <span className="cover-natural-badge">
                          Ukuran asli gambar:{" "}
                          <strong>
                            {monitorCoverMeta.width} x {monitorCoverMeta.height} px
                          </strong>
                        </span>
                      )}
                    </div>
                    <div className="cover-upload-row">
                      <label className="admin-upload-btn">
                        <Upload size={14} />
                        <span>{uploading ? "Memproses..." : "Upload Foto Layar"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleMonitorCoverUpload}
                          disabled={uploading}
                          hidden
                        />
                      </label>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() =>
                          updateMonitorSlot(selectedMonitorIdx, {
                            customCover: undefined,
                            coverPosX: undefined,
                            coverPosY: undefined,
                            coverZoom: undefined,
                          })
                        }
                      >
                        <ImageIcon size={14} />
                        <span>Ikuti Sampul Card</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={
                        activeMonitorHasCustomCover &&
                        !activeMonitorSlot.customCover!.startsWith("data:")
                          ? activeMonitorSlot.customCover!
                          : ""
                      }
                      onChange={(e) =>
                        updateMonitorSlot(selectedMonitorIdx, {
                          customCover: e.target.value.trim() || undefined,
                        })
                      }
                      placeholder="Atau tempel URL foto khusus untuk layar PC ini (https://...)"
                    />
                  </div>

                  <div className="cover-position-box">
                    <div className="cover-position-head">
                      <span>Atur Posisi & Zoom Layar PC</span>
                      <button
                        type="button"
                        className="btn-link-reset"
                        onClick={() =>
                          updateMonitorSlot(selectedMonitorIdx, {
                            coverPosX: 50,
                            coverPosY: 50,
                            coverZoom: 100,
                          })
                        }
                      >
                        Tengah (Reset)
                      </button>
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <span>Geser Kiri - Kanan</span>
                        <strong>{activeResolvedMonitor.coverPosX}%</strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={activeResolvedMonitor.coverPosX}
                        onChange={(e) =>
                          updateMonitorSlot(selectedMonitorIdx, {
                            coverPosX: Number(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <span>Geser Atas - Bawah</span>
                        <strong>{activeResolvedMonitor.coverPosY}%</strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={activeResolvedMonitor.coverPosY}
                        onChange={(e) =>
                          updateMonitorSlot(selectedMonitorIdx, {
                            coverPosY: Number(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-label">
                        <span>Perbesar (Zoom)</span>
                        <strong>{activeResolvedMonitor.coverZoom}%</strong>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={200}
                        value={activeResolvedMonitor.coverZoom}
                        onChange={(e) =>
                          updateMonitorSlot(selectedMonitorIdx, {
                            coverZoom: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Live Interactive Monitor Screen Preview */}
                <div className="admin-preview-col">
                  <div className="preview-head-row">
                    <span className="preview-label">
                      Preview {MONITOR_SLOT_LABELS[selectedMonitorIdx].label}
                    </span>
                    <span className="preview-drag-hint">
                      <Move size={12} />
                      <span>Tarik foto untuk geser</span>
                    </span>
                  </div>
                  <div className="admin-monitor-live-frame">
                    <div className="admin-monitor-topbar">
                      <span className="dot-r" />
                      <span className="dot-y" />
                      <span className="dot-g" />
                      <span className="admin-monitor-topbar-title">
                        {activeResolvedMonitor.name}
                      </span>
                    </div>
                    <div
                      ref={monitorPreviewRef}
                      className={`preview-cover-wrap draggable ${isDraggingMonitor ? "dragging" : ""}`}
                      onPointerDown={handleMonitorPointerDown}
                      onPointerMove={handleMonitorPointerMove}
                      onPointerUp={handleMonitorPointerUp}
                      onPointerCancel={handleMonitorPointerUp}
                    >
                      <img
                        src={activeResolvedMonitor.cover}
                        alt={activeResolvedMonitor.name}
                        draggable={false}
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          if (img.naturalWidth && img.naturalHeight) {
                            setMonitorCoverMeta({
                              width: img.naturalWidth,
                              height: img.naturalHeight,
                            });
                          }
                        }}
                        style={{
                          objectPosition: `${activeResolvedMonitor.coverPosX}% ${activeResolvedMonitor.coverPosY}%`,
                          transform:
                            activeResolvedMonitor.coverZoom !== 100
                              ? `scale(${activeResolvedMonitor.coverZoom / 100})`
                              : undefined,
                          transformOrigin: `${activeResolvedMonitor.coverPosX}% ${activeResolvedMonitor.coverPosY}%`,
                        }}
                      />
                    </div>
                    <div className="admin-monitor-live-foot">
                      <span>{MONITOR_SLOT_LABELS[selectedMonitorIdx].sub}</span>
                      <span>
                        {activeMonitorHasCustomCover ? "Sampul khusus layar" : "Mengikuti sampul card"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === "theme" && (
          <div className="admin-theme-layout">
            <section className="admin-editor-panel">
              <div className="admin-editor-head">
                <div>
                  <h2>Warna & Background Web</h2>
                  <p>Pilih preset cepat atau atur warna background utama, hero, card, dan teks.</p>
                </div>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => applyPreset(DEFAULT_THEME)}
                >
                  <RotateCcw size={14} />
                  <span>Reset Warna</span>
                </button>
              </div>

              <div className="preset-grid">
                {THEME_PRESETS.map((preset) => {
                  const isActive =
                    draft.theme.pageBg.toLowerCase() === preset.theme.pageBg.toLowerCase() &&
                    draft.theme.cardBg.toLowerCase() === preset.theme.cardBg.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`preset-card ${isActive ? "active" : ""}`}
                      onClick={() => applyPreset(preset.theme)}
                    >
                      <div className="preset-swatches">
                        <span style={{ background: preset.theme.pageBg }} />
                        <span style={{ background: preset.theme.heroBg }} />
                        <span style={{ background: preset.theme.cardBg }} />
                        <span style={{ background: preset.theme.textColor }} />
                      </div>
                      <div className="preset-name">
                        <span>{preset.label}</span>
                        {isActive && <Check size={14} />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="theme-pickers-grid">
                <div className="admin-field">
                  <label htmlFor="theme-page-bg">Background Utama Web</label>
                  <div className="color-input-pair">
                    <input
                      id="theme-page-bg"
                      type="color"
                      value={draft.theme.pageBg}
                      onChange={(e) => updateThemeField("pageBg", e.target.value)}
                    />
                    <input
                      type="text"
                      value={draft.theme.pageBg}
                      onChange={(e) => updateThemeField("pageBg", e.target.value)}
                    />
                  </div>
                </div>

                <div className="admin-field">
                  <label htmlFor="theme-hero-bg">Background Bagian Home</label>
                  <div className="color-input-pair">
                    <input
                      id="theme-hero-bg"
                      type="color"
                      value={draft.theme.heroBg}
                      onChange={(e) => updateThemeField("heroBg", e.target.value)}
                    />
                    <input
                      type="text"
                      value={draft.theme.heroBg}
                      onChange={(e) => updateThemeField("heroBg", e.target.value)}
                    />
                  </div>
                </div>

                <div className="admin-field">
                  <label htmlFor="theme-card-bg">Background Card</label>
                  <div className="color-input-pair">
                    <input
                      id="theme-card-bg"
                      type="color"
                      value={draft.theme.cardBg}
                      onChange={(e) => updateThemeField("cardBg", e.target.value)}
                    />
                    <input
                      type="text"
                      value={draft.theme.cardBg}
                      onChange={(e) => updateThemeField("cardBg", e.target.value)}
                    />
                  </div>
                </div>

                <div className="admin-field">
                  <label htmlFor="theme-text-color">Warna Teks Utama</label>
                  <div className="color-input-pair">
                    <input
                      id="theme-text-color"
                      type="color"
                      value={draft.theme.textColor}
                      onChange={(e) => updateThemeField("textColor", e.target.value)}
                    />
                    <input
                      type="text"
                      value={draft.theme.textColor}
                      onChange={(e) => updateThemeField("textColor", e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div
                className="theme-preview-box"
                style={{ background: draft.theme.pageBg, color: draft.theme.textColor }}
              >
                <div className="theme-preview-hero" style={{ background: draft.theme.heroBg }}>
                  <strong>Daysheet Portofolio</strong>
                  <span>Preview kombinasi warna background dan teks utama web.</span>
                </div>
                <div className="theme-preview-cards">
                  <div className="theme-preview-card" style={{ background: draft.theme.cardBg }}>
                    <strong>Contoh Card 1</strong>
                    <span>Tampilan warna permukaan card portofolio.</span>
                  </div>
                  <div className="theme-preview-card" style={{ background: draft.theme.cardBg }}>
                    <strong>Contoh Card 2</strong>
                    <span>Perubahan langsung diterapkan setelah disimpan.</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

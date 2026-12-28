import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import type { PortfolioProject } from "../types";
import { warmAppEntry } from "../lib/appPreloader";

interface WorkspaceViewProps {
  projects: PortfolioProject[];
  activeProject: PortfolioProject;
  onSelectProject: (project: PortfolioProject) => void;
  onResetData: (project: PortfolioProject) => Promise<void>;
  onNotify: (msg: string) => void;
}

type ViewportMode = "desktop" | "tablet" | "mobile";

const MAX_KEEP_ALIVE = 4;

export function WorkspaceView({
  projects,
  activeProject,
  onSelectProject,
  onResetData,
  onNotify,
}: WorkspaceViewProps) {
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [showAccounts, setShowAccounts] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Keep-alive pool of recently opened projects for instant 0ms switching back
  const [mountedIds, setMountedIds] = useState<string[]>([activeProject.id]);
  const [reloadSeeds, setReloadSeeds] = useState<Record<string, number>>({});
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});

  // Searchable dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());

  // Fast same-origin readiness detector: hides the loading overlay the millisecond the
  // embedded app paints DOM content instead of waiting seconds for slow Google Fonts window.load!
  useEffect(() => {
    const id = activeProject.id;
    if (loadedMap[id]) return;

    let stopped = false;
    const startedAt = performance.now();

    const markReady = () => {
      if (stopped) return;
      stopped = true;
      setLoadedMap((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    };

    const probe = () => {
      if (stopped) return;
      if (performance.now() - startedAt > 2400) {
        markReady();
        return;
      }
      const iframe = iframeRefs.current.get(id);
      if (iframe) {
        try {
          const doc = iframe.contentDocument;
          if (doc && doc.readyState !== "loading" && doc.body) {
            const mountEl =
              doc.getElementById("root") ||
              doc.getElementById("app") ||
              doc.querySelector("main") ||
              doc.body;
            if (mountEl && mountEl.children.length > 0 && (doc.body.innerText || "").trim().length > 0) {
              markReady();
              return;
            }
          }
        } catch {
          // ignore cross-origin access errors
        }
      }
      window.setTimeout(probe, 65);
    };

    const timer = window.setTimeout(probe, 80);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [activeProject.id, reloadSeeds[activeProject.id], loadedMap]);

  // Register active project in LRU keep-alive pool
  useEffect(() => {
    setMountedIds((prev) => {
      const next = [activeProject.id, ...prev.filter((id) => id !== activeProject.id)];
      return next.slice(0, MAX_KEEP_ALIVE);
    });
  }, [activeProject.id]);

  // Sync browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut to toggle searchable dropdown
  useEffect(() => {
    const onGlobalKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        setDropdownOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }, [projects, searchQuery]);

  const mountedProjects = useMemo(() => {
    const byId = new Map(projects.map((p) => [p.id, p]));
    return mountedIds
      .map((id) => byId.get(id))
      .filter((p): p is PortfolioProject => Boolean(p));
  }, [projects, mountedIds]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [searchQuery, dropdownOpen]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleClickOutside = (ev: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(ev.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  const handleChooseProject = useCallback(
    (proj: PortfolioProject) => {
      onSelectProject(proj);
      setDropdownOpen(false);
      setSearchQuery("");
    },
    [onSelectProject],
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((i) => (filteredProjects.length ? (i + 1) % filteredProjects.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) =>
        filteredProjects.length ? (i - 1 + filteredProjects.length) % filteredProjects.length : 0,
      );
    } else if (e.key === "Enter" && filteredProjects[highlightIndex]) {
      e.preventDefault();
      handleChooseProject(filteredProjects[highlightIndex]);
    }
  };

  const handleReloadActive = useCallback(() => {
    const id = activeProject.id;
    setLoadedMap((prev) => ({ ...prev, [id]: false }));
    setReloadSeeds((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  }, [activeProject.id]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await rootRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if unsupported
    }
  };

  const handleCopy = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(`${label} disalin`);
      setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      onNotify(`Salin manual: ${text}`);
    }
  };

  const handleReset = async () => {
    await onResetData(activeProject);
    handleReloadActive();
  };

  const isActiveLoaded = Boolean(loadedMap[activeProject.id]);

  return (
    <div className="workspace-page" ref={rootRef}>
      <header className="workspace-bar">
        <div className="workspace-bar-left">
          <a href="/" className="workspace-back" title="Kembali ke Daysheet Portofolio">
            <ArrowLeft size={16} />
            <img src="/daysheet-logo.png" alt="Daysheet" className="workspace-logo" />
            <span className="hide-sm">Daysheet Portofolio</span>
          </a>

          <div className="workspace-divider" />

          {/* Searchable Project Dropdown */}
          <div className="ws-dropdown" ref={dropdownRef}>
            <button
              type="button"
              className={`ws-dropdown-trigger ${dropdownOpen ? "open" : ""}`}
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              onClick={() => setDropdownOpen((v) => !v)}
              title="Pindah aplikasi (Ctrl+K)"
            >
              <span className="ws-dot" style={{ background: activeProject.accent }} />
              <span className="ws-trigger-label">{activeProject.name}</span>
              <kbd className="ws-kbd hide-md">Ctrl K</kbd>
              <ChevronDown size={15} className={`ws-chevron ${dropdownOpen ? "rotated" : ""}`} />
            </button>

            {dropdownOpen && (
              <div className="ws-dropdown-menu" role="dialog" aria-label="Pilih project">
                <div className="ws-search-box">
                  <Search size={14} className="ws-search-icon" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={`Cari dari ${projects.length} aplikasi...`}
                    aria-label="Cari aplikasi"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="ws-search-clear"
                      onClick={() => setSearchQuery("")}
                      aria-label="Hapus pencarian"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="ws-dropdown-list" role="listbox">
                  {filteredProjects.map((proj, idx) => {
                    const isSelected = proj.id === activeProject.id;
                    const isHighlighted = idx === highlightIndex;
                    const isWarm = mountedIds.includes(proj.id) && loadedMap[proj.id];
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`ws-dropdown-item ${isSelected ? "selected" : ""} ${
                          isHighlighted ? "highlighted" : ""
                        }`}
                        onMouseEnter={() => {
                          setHighlightIndex(idx);
                          warmAppEntry(proj.id, proj.appPath);
                        }}
                        onFocus={() => warmAppEntry(proj.id, proj.appPath)}
                        onPointerDown={() => warmAppEntry(proj.id, proj.appPath)}
                        onClick={() => handleChooseProject(proj)}
                      >
                        <img
                          src={proj.cover}
                          alt=""
                          className="ws-item-thumb"
                          style={{
                            objectPosition: `${proj.coverPosX ?? 50}% ${proj.coverPosY ?? 50}%`,
                          }}
                        />
                        <div className="ws-item-copy">
                          <div className="ws-item-title-row">
                            <span className="ws-dot" style={{ background: proj.accent }} />
                            <strong>{proj.name}</strong>
                            {isWarm && !isSelected && <span className="ws-warm-pill">Aktif</span>}
                          </div>
                          <span className="ws-item-desc">{proj.description}</span>
                        </div>
                        {isSelected && <Check size={15} className="ws-item-check" />}
                      </button>
                    );
                  })}

                  {filteredProjects.length === 0 && (
                    <div className="ws-dropdown-empty">Aplikasi tidak ditemukan.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="workspace-bar-right">
          <div className="viewport-group" role="group" aria-label="Ukuran layar">
            <button
              type="button"
              className={viewport === "desktop" ? "active" : ""}
              onClick={() => setViewport("desktop")}
              title="Desktop"
            >
              <Monitor size={15} />
            </button>
            <button
              type="button"
              className={viewport === "tablet" ? "active" : ""}
              onClick={() => setViewport("tablet")}
              title="Tablet"
            >
              <Tablet size={15} />
            </button>
            <button
              type="button"
              className={viewport === "mobile" ? "active" : ""}
              onClick={() => setViewport("mobile")}
              title="Mobile"
            >
              <Smartphone size={15} />
            </button>
          </div>

          <button
            type="button"
            className={`ws-btn ${showAccounts ? "active" : ""}`}
            onClick={() => setShowAccounts((v) => !v)}
          >
            <KeyRound size={14} />
            <span className="hide-sm">Akun Demo</span>
            {activeProject.demoAccounts.length > 0 && (
              <span className="ws-count-badge">{activeProject.demoAccounts.length}</span>
            )}
          </button>

          <button
            type="button"
            className="ws-btn-icon"
            onClick={handleReloadActive}
            title="Muat ulang aplikasi"
          >
            <RefreshCw size={14} className={!isActiveLoaded ? "spin" : ""} />
          </button>

          <button
            type="button"
            className="ws-btn-icon hide-sm"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </header>

      <div className="workspace-content">
        <div className={`workspace-stage stage-${viewport}`}>
          <div className="workspace-frame-shell">
            {/* Instant clean loading overlay until active iframe finishes loading */}
            {!isActiveLoaded && (
              <div className="workspace-loader" role="status" aria-live="polite">
                <div
                  className="workspace-spinner"
                  style={{ borderTopColor: activeProject.accent }}
                />
                <strong>Memuat {activeProject.name}...</strong>
                <span>Menyiapkan ruang kerja</span>
              </div>
            )}

            {/* Keep-alive iframe pool: switching back to recently opened apps is 0ms */}
            {mountedProjects.map((proj) => {
              const isCurrent = proj.id === activeProject.id;
              const seed = reloadSeeds[proj.id] || 0;
              return (
                <iframe
                  key={`${proj.id}-${seed}`}
                  ref={(el) => {
                    if (el) iframeRefs.current.set(proj.id, el);
                    else iframeRefs.current.delete(proj.id);
                  }}
                  src={proj.appPath}
                  title={proj.name}
                  className={`workspace-frame ${isCurrent ? "is-active" : "is-cached"}`}
                  onLoad={() => {
                    setLoadedMap((prev) =>
                      prev[proj.id] ? prev : { ...prev, [proj.id]: true },
                    );
                  }}
                />
              );
            })}
          </div>
        </div>

        {showAccounts && (
          <aside className="workspace-panel">
            <div className="panel-head">
              <div>
                <h3>Akun Demo</h3>
                <p>{activeProject.name}</p>
              </div>
              <button
                type="button"
                className="panel-close"
                onClick={() => setShowAccounts(false)}
                aria-label="Tutup panel"
              >
                <X size={15} />
              </button>
            </div>

            <div className="panel-list">
              {activeProject.demoAccounts.length > 0 ? (
                activeProject.demoAccounts.map((acc) => (
                  <div key={acc.username} className="account-item">
                    <div className="account-role">{acc.role}</div>
                    <div className="account-fields">
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.username, `${acc.username}-u`, "Username")}
                      >
                        <span>{acc.username}</span>
                        {copiedKey === `${acc.username}-u` ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.password, `${acc.username}-p`, "Password")}
                      >
                        <span>{acc.password}</span>
                        {copiedKey === `${acc.username}-p` ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="account-item">
                  <div className="account-role">Akses Langsung</div>
                  <p className="account-note">
                    Aplikasi ini langsung terbuka tanpa perlu login. Anda dapat langsung mencoba
                    seluruh fiturnya.
                  </p>
                </div>
              )}
            </div>

            <div className="panel-footer">
              <button type="button" className="btn-reset" onClick={handleReset}>
                <RotateCcw size={14} />
                <span>Reset Data Demo</span>
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

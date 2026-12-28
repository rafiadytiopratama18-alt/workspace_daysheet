import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Monitor,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import type { PortfolioProject } from "../types";

interface WorkspaceViewProps {
  projects: PortfolioProject[];
  activeProject: PortfolioProject;
  onSelectProject: (project: PortfolioProject) => void;
  onResetData: (project: PortfolioProject) => Promise<void>;
  onNotify: (msg: string) => void;
}

type ViewportMode = "desktop" | "tablet" | "mobile";

export function WorkspaceView({
  projects,
  activeProject,
  onSelectProject,
  onResetData,
  onNotify,
}: WorkspaceViewProps) {
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [showAccounts, setShowAccounts] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Searchable dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }, [projects, searchQuery]);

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

  const handleChooseProject = (proj: PortfolioProject) => {
    onSelectProject(proj);
    setDropdownOpen(false);
    setSearchQuery("");
  };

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
    setIframeKey((k) => k + 1);
  };

  return (
    <div className="workspace-page">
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
            >
              <span className="ws-dot" style={{ background: activeProject.accent }} />
              <span className="ws-trigger-label">{activeProject.name}</span>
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
                    placeholder="Cari aplikasi..."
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
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`ws-dropdown-item ${isSelected ? "selected" : ""} ${
                          isHighlighted ? "highlighted" : ""
                        }`}
                        onMouseEnter={() => setHighlightIndex(idx)}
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
                          </div>
                          <span className="ws-item-desc">{proj.description}</span>
                        </div>
                        {isSelected && <Check size={15} className="ws-item-check" />}
                      </button>
                    );
                  })}

                  {filteredProjects.length === 0 && (
                    <div className="ws-dropdown-empty">Project tidak ditemukan.</div>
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
            <span>Akun Demo</span>
          </button>

          <button
            type="button"
            className="ws-btn-icon"
            onClick={() => setIframeKey((k) => k + 1)}
            title="Muat ulang"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </header>

      <div className="workspace-content">
        <div className={`workspace-stage stage-${viewport}`}>
          <iframe
            key={`${activeProject.id}-${iframeKey}`}
            src={activeProject.appPath}
            title={activeProject.name}
            className="workspace-frame"
          />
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

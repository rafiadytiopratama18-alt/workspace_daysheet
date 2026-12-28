import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Play, X } from "lucide-react";
import { PORTFOLIO_PROJECTS } from "./data/portfolioProjects";
import { resetProjectLocalData } from "./lib/localStorageTools";
import {
  applyProjectOverrides,
  isHexDark,
  loadPortfolioSettings,
  PORTFOLIO_SETTINGS_KEY,
  savePortfolioSettings,
} from "./lib/portfolioSettings";
import { WorkspaceView } from "./components/WorkspaceView";
import { AdminPanel } from "./components/AdminPanel";
import type { PortfolioProject, PortfolioSettings } from "./types";

const prefetchedCards = new Set<string>();

function warmAppEntry(url: string) {
  if (typeof document === "undefined" || !url || prefetchedCards.has(url)) return;
  prefetchedCards.add(url);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.as = "document";
  link.href = url;
  document.head.appendChild(link);
}

function getUrlMode(): { workspaceId: string | null; isAdmin: boolean } {
  if (typeof window === "undefined") return { workspaceId: null, isAdmin: false };
  const params = new URLSearchParams(window.location.search);
  const wsId = params.get("workspace");
  const normalizedPath = window.location.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const hashPath = window.location.hash.replace(/^#/, "").replace(/\/+$/, "").toLowerCase();
  const isAdmin =
    normalizedPath === "/admin" ||
    normalizedPath === "/admin/index.html" ||
    hashPath === "/admin" ||
    params.get("admin") === "1";
  return { workspaceId: wsId, isAdmin };
}

export default function App() {
  const [settings, setSettings] = useState<PortfolioSettings>(() => loadPortfolioSettings());
  const [urlState, setUrlState] = useState(() => getUrlMode());
  const [toast, setToast] = useState<string | null>(null);

  const allProjects = useMemo(
    () => applyProjectOverrides(PORTFOLIO_PROJECTS, settings),
    [settings],
  );

  const visibleProjects = useMemo(
    () => allProjects.filter((p) => !p.hidden),
    [allProjects],
  );

  const workspaceProject = useMemo(() => {
    if (!urlState.workspaceId) return null;
    return allProjects.find((p) => p.id === urlState.workspaceId) || null;
  }, [allProjects, urlState.workspaceId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PORTFOLIO_SETTINGS_KEY) {
        setSettings(loadPortfolioSettings());
      }
    };
    const onPopState = () => {
      setUrlState(getUrlMode());
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onPopState);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onPopState);
    };
  }, []);

  useEffect(() => {
    if (urlState.isAdmin) {
      document.title = "Panel Admin - Daysheet Portofolio";
    } else if (workspaceProject) {
      document.title = `${workspaceProject.name} - Daysheet Portofolio`;
    } else {
      document.title = "Daysheet Portofolio";
    }
  }, [urlState.isAdmin, workspaceProject]);

  const handleSaveSettings = (next: PortfolioSettings) => {
    savePortfolioSettings(next);
    setSettings(next);
  };

  const handleSelectWorkspaceProject = (project: PortfolioProject) => {
    const nextUrl = `/?workspace=${encodeURIComponent(project.id)}`;
    window.history.replaceState(null, "", nextUrl);
    setUrlState({ workspaceId: project.id, isAdmin: false });
  };

  const handleCloseAdmin = () => {
    window.history.pushState(null, "", "/");
    setUrlState({ workspaceId: null, isAdmin: false });
  };

  const handleResetData = async (project: PortfolioProject) => {
    await resetProjectLocalData(project);
    showToast(`Data demo ${project.name} berhasil direset`);
  };

  const themeVars = useMemo(() => {
    const pageDark = isHexDark(settings.theme.pageBg);
    const cardDark = isHexDark(settings.theme.cardBg);
    return {
      "--bg": settings.theme.pageBg,
      "--hero-bg": settings.theme.heroBg,
      "--surface": settings.theme.cardBg,
      "--ink": settings.theme.textColor,
      "--ink-secondary": pageDark ? "#cbd5e1" : "#475569",
      "--ink-muted": pageDark ? "#94a3b8" : "#64748b",
      "--card-ink-secondary": cardDark ? "#cbd5e1" : "#475569",
      "--border": pageDark ? "rgba(148, 163, 184, 0.22)" : "#e2e8f0",
      "--border-hover": pageDark ? "rgba(148, 163, 184, 0.4)" : "#cbd5e1",
      "--nav-bg": pageDark ? "rgba(15, 23, 42, 0.88)" : "rgba(255, 255, 255, 0.9)",
      "--cta-bg": pageDark ? "#f8fafc" : "#0f172a",
      "--cta-text": pageDark ? "#0f172a" : "#ffffff",
    } as React.CSSProperties;
  }, [settings.theme]);

  if (urlState.isAdmin) {
    return (
      <>
        <AdminPanel
          baseProjects={PORTFOLIO_PROJECTS}
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onClose={handleCloseAdmin}
          onNotify={showToast}
        />
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 size={15} />
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} aria-label="Tutup">
              <X size={14} />
            </button>
          </div>
        )}
      </>
    );
  }

  if (workspaceProject) {
    return (
      <>
        <WorkspaceView
          projects={visibleProjects.length > 0 ? visibleProjects : allProjects}
          activeProject={workspaceProject}
          onSelectProject={handleSelectWorkspaceProject}
          onResetData={handleResetData}
          onNotify={showToast}
        />
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 size={15} />
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} aria-label="Tutup">
              <X size={14} />
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="site" style={themeVars}>
      <header className="navbar">
        <div className="container navbar-inner">
          <a href="#home" className="brand">
            <img src="/daysheet-logo.png" alt="Daysheet" className="brand-icon" />
            <span className="brand-name">Daysheet Portofolio</span>
          </a>

          <nav className="nav-menu" aria-label="Menu utama">
            <a href="#home">Home</a>
            <a href="#portofolio">Portofolio</a>
          </nav>
        </div>
      </header>

      <main>
        <section id="home" className="hero">
          <div className="container hero-content">
            <h1>Daysheet Portofolio</h1>
            <p className="hero-text">
              Kumpulan aplikasi web operasional buatan Daysheet untuk membantu pengelolaan tim
              lapangan, inventori gudang, studio acara, distribusi, dan alur kerja bisnis
              sehari-hari.
            </p>
            <div className="hero-actions">
              <a href="#portofolio" className="btn-primary">
                <span>Lihat Portofolio</span>
                <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>

        <section id="portofolio" className="portfolio-section">
          <div className="container">
            <div className="section-head">
              <h2>Portofolio</h2>
              <p>Pilih project di bawah untuk membuka dan mencoba langsung di workspace.</p>
            </div>

            <div className="cards-grid">
              {visibleProjects.map((project) => {
                const posX = project.coverPosX ?? 50;
                const posY = project.coverPosY ?? 50;
                const zoom = project.coverZoom ?? 100;
                return (
                  <article key={project.id} className="card">
                    <div className="card-cover-wrap">
                      <img
                        src={project.cover}
                        alt={project.name}
                        className="card-cover"
                        loading="lazy"
                        style={{
                          objectPosition: `${posX}% ${posY}%`,
                          transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
                          transformOrigin: `${posX}% ${posY}%`,
                        }}
                      />
                    </div>

                    <div className="card-body">
                      <h3>{project.name}</h3>
                      <p>{project.description}</p>

                      <div className="card-footer">
                        <a
                          href={`/?workspace=${encodeURIComponent(project.id)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-workspace"
                          style={{ "--btn-accent": project.accent } as React.CSSProperties}
                          onMouseEnter={() => warmAppEntry(project.appPath)}
                          onFocus={() => warmAppEntry(project.appPath)}
                        >
                          <Play size={15} fill="currentColor" />
                          <span>Jalankan Workspace</span>
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>Daysheet Portofolio</span>
        </div>
      </footer>

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Tutup">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Play, X } from "lucide-react";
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
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const heroRef = useRef<HTMLElement | null>(null);
  const cardNodesRef = useRef<Map<string, HTMLElement>>(new Map());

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

  useEffect(() => {
    if (urlState.isAdmin || workspaceProject) return;
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      const all: Record<string, boolean> = {};
      for (const p of visibleProjects) all[p.id] = true;
      setRevealedCards(all);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: string[] = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-card-id");
            if (id) newlyVisible.push(id);
            observer.unobserve(entry.target);
          }
        }
        if (newlyVisible.length > 0) {
          setRevealedCards((prev) => {
            const next = { ...prev };
            for (const id of newlyVisible) next[id] = true;
            return next;
          });
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -36px 0px" },
    );

    cardNodesRef.current.forEach((node) => {
      observer.observe(node);
    });

    return () => observer.disconnect();
  }, [urlState.isAdmin, workspaceProject, visibleProjects]);

  const handleHeroMouseMove = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--mx", `${x.toFixed(1)}%`);
    el.style.setProperty("--my", `${y.toFixed(1)}%`);
  }, []);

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
        <section id="home" className="hero" ref={heroRef} onMouseMove={handleHeroMouseMove}>
          <div className="hero-backdrop" aria-hidden="true">
            <div className="hero-grid" />
            <div className="hero-aurora hero-aurora-1" />
            <div className="hero-aurora hero-aurora-2" />
            <div className="hero-aurora hero-aurora-3" />
            <div className="hero-beam hero-beam-1" />
            <div className="hero-beam hero-beam-2" />
            <div className="hero-spotlight" />
          </div>

          <div className="container hero-stage">
            <div className="hero-content">
              <div className="hero-pill">
                <span className="hero-pill-dot" />
                <span>{visibleProjects.length} Workspace Interaktif Siap Dicoba</span>
              </div>
              <h1>
                Daysheet <span className="hero-title-accent">Portofolio</span>
              </h1>
              <p className="hero-text">
                Kumpulan aplikasi web operasional buatan Daysheet untuk membantu pengelolaan tim
                lapangan, inventori gudang, studio acara, distribusi, dan alur kerja bisnis
                sehari-hari.
              </p>
              <div className="hero-actions">
                <a href="#portofolio" className="btn-primary">
                  <span>Lihat Portofolio</span>
                  <ArrowRight size={16} className="btn-arrow" />
                </a>
              </div>
            </div>

            {visibleProjects.length >= 3 && (
              <div className="hero-showcase" aria-hidden="true">
                {[visibleProjects[1], visibleProjects[0], visibleProjects[2]].map((item, idx) => (
                  <div
                    key={item.id}
                    className={`hero-glass-card hero-glass-card-${idx}`}
                    style={{ "--glass-accent": item.accent } as React.CSSProperties}
                  >
                    <div className="hero-glass-thumb">
                      <img src={item.cover} alt="" loading="eager" />
                    </div>
                    <div className="hero-glass-meta">
                      <span className="hero-glass-dot" />
                      <span className="hero-glass-title">{item.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <a href="#portofolio" className="hero-scroll-cue" aria-label="Gulir ke daftar portofolio">
              <span>Jelajahi Portofolio</span>
              <ChevronDown size={16} className="hero-scroll-chevron" />
            </a>
          </div>
        </section>

        <section id="portofolio" className="portfolio-section">
          <div className="portfolio-ambient" aria-hidden="true" />
          <div className="container portfolio-container">
            <div className="section-head">
              <h2>Portofolio</h2>
              <p>Pilih project di bawah untuk membuka dan mencoba langsung di workspace.</p>
            </div>

            <div className="cards-grid">
              {visibleProjects.map((project, index) => {
                const posX = project.coverPosX ?? 50;
                const posY = project.coverPosY ?? 50;
                const zoom = project.coverZoom ?? 100;
                const fromDirection = index % 2 === 0 ? "from-left" : "from-right";
                const isRevealed = Boolean(revealedCards[project.id]);
                const staggerMs = (index % 2) * 110;
                return (
                  <article
                    key={project.id}
                    data-card-id={project.id}
                    ref={(el) => {
                      if (el) cardNodesRef.current.set(project.id, el);
                      else cardNodesRef.current.delete(project.id);
                    }}
                    className={`card card-reveal ${fromDirection}${isRevealed ? " is-visible" : ""}`}
                    style={
                      {
                        "--card-accent": project.accent,
                        "--reveal-delay": `${staggerMs}ms`,
                      } as React.CSSProperties
                    }
                  >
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

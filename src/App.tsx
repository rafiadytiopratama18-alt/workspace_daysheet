import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Play, X } from "lucide-react";
import { PORTFOLIO_PROJECTS } from "./data/portfolioProjects";
import { resetProjectLocalData } from "./lib/localStorageTools";
import { WorkspaceView } from "./components/WorkspaceView";
import type { PortfolioProject } from "./types";

function getInitialWorkspaceProject(): PortfolioProject | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const wsId = params.get("workspace");
  if (!wsId) return null;
  return PORTFOLIO_PROJECTS.find((p) => p.id === wsId) || null;
}

export default function App() {
  const [workspaceProject, setWorkspaceProject] = useState<PortfolioProject | null>(() =>
    getInitialWorkspaceProject(),
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onPopState = () => {
      setWorkspaceProject(getInitialWorkspaceProject());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    document.title = workspaceProject
      ? `${workspaceProject.name} - Daysheet Portofolio`
      : "Daysheet Portofolio";
  }, [workspaceProject]);

  const handleSelectWorkspaceProject = (project: PortfolioProject) => {
    setWorkspaceProject(project);
    const nextUrl = `/?workspace=${encodeURIComponent(project.id)}`;
    window.history.replaceState(null, "", nextUrl);
  };

  const handleResetData = async (project: PortfolioProject) => {
    await resetProjectLocalData(project);
    showToast(`Data demo ${project.name} berhasil direset`);
  };

  if (workspaceProject) {
    return (
      <>
        <WorkspaceView
          projects={PORTFOLIO_PROJECTS}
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
    <div className="site">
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
              lapangan, inventori gudang, dan alur kerja bisnis sehari-hari.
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
              {PORTFOLIO_PROJECTS.map((project) => (
                <article key={project.id} className="card">
                  <div className="card-cover-wrap">
                    <img
                      src={project.cover}
                      alt={project.name}
                      className="card-cover"
                      loading="lazy"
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
                      >
                        <Play size={15} fill="currentColor" />
                        <span>Jalankan Workspace</span>
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>Daysheet Portofolio</span>
        </div>
      </footer>
    </div>
  );
}

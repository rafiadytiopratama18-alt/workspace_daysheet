import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Monitor,
  RefreshCw,
  RotateCcw,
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

          <div className="workspace-switcher" role="tablist" aria-label="Pilih aplikasi">
            {projects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                role="tab"
                aria-selected={proj.id === activeProject.id}
                className={`ws-tab ${proj.id === activeProject.id ? "active" : ""}`}
                onClick={() => onSelectProject(proj)}
              >
                <span className="ws-dot" style={{ background: proj.accent }} />
                <span>{proj.name}</span>
              </button>
            ))}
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

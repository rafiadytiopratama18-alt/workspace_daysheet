export interface AppPreloadEntry {
  scripts: string[];
  styles: string[];
}

declare global {
  interface Window {
    __DAYSHEET_PRELOAD__?: Record<string, AppPreloadEntry>;
  }
}

const warmedUrls = new Set<string>();

function addPrefetchLink(href: string, asType: "document" | "script" | "style", crossOrigin = false) {
  if (typeof document === "undefined" || !href || warmedUrls.has(href)) return;
  warmedUrls.add(href);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.as = asType;
  if (crossOrigin) link.crossOrigin = "anonymous";
  link.href = href;
  document.head.appendChild(link);
}

/**
 * Prefetches the embedded workspace HTML plus its exact entry JS/CSS bundles
 * so clicking "Jalankan Workspace" or switching apps boots from warm browser cache.
 */
export function warmAppEntry(projectId: string, appPath: string): void {
  if (typeof window === "undefined") return;
  addPrefetchLink(appPath, "document");

  const entry = window.__DAYSHEET_PRELOAD__?.[projectId];
  if (!entry) return;

  for (const cssUrl of entry.styles) {
    addPrefetchLink(cssUrl, "style");
  }
  for (const jsUrl of entry.scripts) {
    addPrefetchLink(jsUrl, "script", true);
  }
}

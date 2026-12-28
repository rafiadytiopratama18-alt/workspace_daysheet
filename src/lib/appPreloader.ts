const warmedUrls = new Set<string>();

/**
 * Gently prefetches the target workspace HTML document on hover/focus
 * without blocking or competing with active page/iframe module fetches.
 */
export function warmAppEntry(_projectId: string, appPath: string): void {
  if (typeof document === "undefined" || !appPath || warmedUrls.has(appPath)) return;
  warmedUrls.add(appPath);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.as = "document";
  link.href = appPath;
  document.head.appendChild(link);
}

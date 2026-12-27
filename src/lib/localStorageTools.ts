import type { PortfolioProject } from "../types";

export async function resetProjectLocalData(project: PortfolioProject): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith(project.storagePrefix) ||
        project.extraStoragePrefixes.some((p) => k.startsWith(p))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }

    const sessionKeys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith(project.storagePrefix) ||
        project.extraStoragePrefixes.some((p) => k.startsWith(p))
      ) {
        sessionKeys.push(k);
      }
    }
    for (const k of sessionKeys) {
      sessionStorage.removeItem(k);
    }
  } catch {
    // ignore
  }

  if (typeof indexedDB !== "undefined") {
    for (const dbName of project.indexedDbNames) {
      try {
        indexedDB.deleteDatabase(dbName);
      } catch {
        // ignore
      }
    }
  }
}

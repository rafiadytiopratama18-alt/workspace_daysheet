export interface DemoAccountInfo {
  role: string;
  username: string;
  password: string;
}

export interface PortfolioProject {
  id: string;
  name: string;
  description: string;
  cover: string;
  coverPosX?: number;
  coverPosY?: number;
  coverZoom?: number;
  appPath: string;
  accent: string;
  storagePrefix: string;
  extraStoragePrefixes: string[];
  indexedDbNames: string[];
  demoAccounts: DemoAccountInfo[];
  hidden?: boolean;
}

export interface ProjectCardOverride {
  name?: string;
  description?: string;
  cover?: string;
  coverPosX?: number;
  coverPosY?: number;
  coverZoom?: number;
  accent?: string;
  hidden?: boolean;
}

export interface PortfolioThemeSettings {
  pageBg: string;
  heroBg: string;
  cardBg: string;
  textColor: string;
}

export interface HeroMonitorSlot {
  projectId: string;
  customCover?: string;
  coverPosX?: number;
  coverPosY?: number;
  coverZoom?: number;
}

export interface ResolvedHeroMonitor {
  projectId: string;
  name: string;
  accent: string;
  cover: string;
  coverPosX: number;
  coverPosY: number;
  coverZoom: number;
}

export interface PortfolioSettings {
  theme: PortfolioThemeSettings;
  cards: Record<string, ProjectCardOverride>;
  heroMonitors?: [HeroMonitorSlot, HeroMonitorSlot, HeroMonitorSlot];
}

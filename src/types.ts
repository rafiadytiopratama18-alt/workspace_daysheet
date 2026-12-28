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
  accent?: string;
  hidden?: boolean;
}

export interface PortfolioThemeSettings {
  pageBg: string;
  heroBg: string;
  cardBg: string;
  textColor: string;
}

export interface PortfolioSettings {
  theme: PortfolioThemeSettings;
  cards: Record<string, ProjectCardOverride>;
}

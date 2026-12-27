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
}

export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    androidScheme?: string;
    cleartext?: boolean;
  };
}

const config: CapacitorConfig = {
  appId: 'world.kbisnes.app',
  appName: 'K.BISNES WORLD',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;

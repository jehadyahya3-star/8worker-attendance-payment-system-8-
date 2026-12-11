import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.masar.payroll',
  appName: 'مسار',
  webDir: 'dist',
  android: {
    backgroundColor: '#0d2b24',
    allowMixedContent: false,
  },
  server: { androidScheme: 'https' },
};

export default config;

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.darderdor.batagorslayer',
  appName: 'Batagor Slayer',
  webDir: 'dist/android-web',
  android: {
    backgroundColor: '#1C120D',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#1C120D',
    },
  },
};

export default config;

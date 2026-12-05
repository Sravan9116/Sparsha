import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sparsha.wellness',
  appName: 'Sparsha',
  webDir: 'dist',
  server: {
    // Serve WebView from http://localhost (still a W3C secure context for mic) during local LAN HTTP testing.
    // For HTTPS production releases, set androidScheme: 'https' and cleartext: false.
    androidScheme: 'http',
    cleartext: true,
  },
};

export default config;

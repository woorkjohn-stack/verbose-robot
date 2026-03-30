import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.egyptianredcrescent.app',
  appName: 'الهلال الأحمر المصري',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;

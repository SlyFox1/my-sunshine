import type { CapacitorConfig } from '@capacitor/cli';
import { TITLE } from './src/title.ts';

const config: CapacitorConfig = {
  // Stores never let this id change after the first release.
  appId: 'com.slyfox1.chlorophyll',
  appName: TITLE.name,
  webDir: 'dist',
  backgroundColor: '#2b1b3d',
};
export default config;

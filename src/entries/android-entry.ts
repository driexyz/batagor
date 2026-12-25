import androidConfigJson from '../../android.config.json';
import tiktokConfigJson from '../../tiktok.config.json';
import { startBatagorGame } from '../game/app';
import {
  AndroidPlatformAdapter,
  type AndroidAppConfig,
} from '../platform/androidAdapter';
import type { TikTokConfig } from '../types/contracts';

const androidConfig = androidConfigJson as AndroidAppConfig;
const fallbackConfig = tiktokConfigJson as TikTokConfig;

const adapter = new AndroidPlatformAdapter('game-canvas', androidConfig);
const app = startBatagorGame(adapter, fallbackConfig, {
  brandName: androidConfig.appName,
  titleDisplay: androidConfig.appName.toUpperCase(),
  disableRevisit: true,
});

adapter.setBackButtonHandler(() => app.handleBackButton());

window.addEventListener('beforeunload', () => {
  app.destroy();
  adapter.dispose();
});

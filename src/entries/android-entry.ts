/// <reference types="vite/client" />
import androidConfigJson from '../../android.config.json';
import tiktokConfigJson from '../../tiktok.config.json';
import { startBatagorGame } from '../game/app';
import {
  AndroidPlatformAdapter,
  type AndroidAppConfig,
} from '../platform/androidAdapter';
import type { BowlId, PlateId, TikTokConfig, TopperId } from '../types/contracts';

const androidConfig = androidConfigJson as AndroidAppConfig;
const fallbackConfig = tiktokConfigJson as TikTokConfig;

const adapter = new AndroidPlatformAdapter('game-canvas', androidConfig);
const app = startBatagorGame(adapter, fallbackConfig, {
  brandName: androidConfig.appName,
  titleDisplay: androidConfig.appName.toUpperCase(),
  disableRevisit: true,
});

adapter.setBackButtonHandler(() => app.handleBackButton());

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__previewPlating = (
    count: number,
    bomb = false,
    comedyCount = 0,
  ) => app.previewPlatingForDev(count, bomb, comedyCount);
  (window as unknown as Record<string, unknown>).__previewComedyLive = () =>
    app.previewComedyLiveForDev();
  (window as unknown as Record<string, unknown>).__getFps = () => app.getFps();
  (window as unknown as Record<string, unknown>).__batagorPreview = {
    v140Live: () => app.previewV140LiveForDev(),
    comedyLive: () => app.previewComedyLiveForDev(),
    plating: (count: number, bomb = false, comedy = 0) =>
      app.previewPlatingForDev(count, bomb, comedy),
    sagaMap: (unlockedUpTo = 8) => app.previewSagaMapForDev(unlockedUpTo),
    dailyMissions: () => app.previewDailyMissionsForDev(),
    sagaStage: (stageId = 8) => app.startSagaStageForDev(stageId),
    sagaVictory: (stageId = 5, stars: 1 | 2 | 3 = 3) =>
      app.previewSagaVictoryForDev(stageId, stars),
    dailyCheckIn: () => app.previewDailyCheckInForDev(),
    recipeBook: (selectEntityId?: string) => app.previewRecipeBookForDev(selectEntityId),
    jbrMap: (mode: 'unlocked' | 'tasting' | 'locked' = 'unlocked') =>
      app.previewJbrMapForDev(mode),
    jbrLive: () => app.previewJbrLiveForDev(),
    titleWithShopDot: () => app.previewTitleWithShopDotForDev(),
    gameOverNearMission: () => app.previewGameOverNearMissionForDev(),
    shopSajian: (section: 'plates' | 'bowls' | 'toppers' = 'plates') =>
      app.previewShopSajianForDev(section),
    shiftLive: () => app.previewShiftMalamLiveForDev(),
    challengeModal: () => app.previewChallengeModalForDev(),
    jtgMap: () => app.previewJtgMapForDev(),
    jtmMap: () => app.previewJtmMapForDev(),
    ligaJuragan: (trophyPage = 0) => app.previewLigaJuraganForDev(trophyPage),
    customPlating: (plate: PlateId, bowl: BowlId, topper: TopperId, count = 48) =>
      app.previewCustomPlatingForDev(plate, bowl, topper, count),
  };

  const params = new URLSearchParams(window.location.search);
  const previewRaw = params.get('previewPlating');
  const comedyLive = params.get('previewComedyLive') === '1';
  if (params.get('previewSaga') === '1') {
    window.setTimeout(() => app.previewSagaMapForDev(8), 180);
  } else if (params.get('previewDaily') === '1') {
    window.setTimeout(() => app.previewDailyMissionsForDev(), 180);
  } else if (previewRaw !== null || comedyLive) {
    if (comedyLive) {
      window.setTimeout(() => {
        app.previewComedyLiveForDev();
      }, 220);
    } else {
      const count = Math.max(0, Math.min(2000, Number(previewRaw) || 0));
      const bomb = params.get('previewBomb') === '1';
      const comedyCount = Math.max(0, Number(params.get('previewComedy')) || 0);
      window.setTimeout(() => {
        app.previewPlatingForDev(count, bomb, comedyCount);
      }, 150);
    }

    const fpsEl = document.createElement('div');
    fpsEl.id = 'dev-fps-badge';
    fpsEl.style.cssText =
      'position:fixed;top:6px;left:6px;z-index:9999;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,0.65);color:#7CFF9B;font:700 11px monospace;pointer-events:none;';
    fpsEl.textContent = 'FPS --';
    document.body.appendChild(fpsEl);
    const fpsTimer = window.setInterval(() => {
      fpsEl.textContent = `FPS ${app.getFps()}`;
    }, 250);
    window.addEventListener('beforeunload', () => window.clearInterval(fpsTimer));
  }
}

window.addEventListener('beforeunload', () => {
  app.destroy();
  adapter.dispose();
});

import tiktokConfigJson from '../../tiktok.config.json';
import { startBatagorGame } from '../game/app';
import { WebMockPlatformAdapter } from '../platform/webMockAdapter';
import type { RevisitRewardScene, TikTokConfig } from '../types/contracts';

const config = tiktokConfigJson as TikTokConfig;
const adapter = new WebMockPlatformAdapter('game-canvas', config);
const app = startBatagorGame(adapter, config);

const sidebarBtn = document.getElementById('qa-revisit-sidebar') as HTMLButtonElement | null;
const desktopBtn = document.getElementById('qa-revisit-desktop') as HTMLButtonElement | null;
const resetBtn = document.getElementById('qa-reset-save') as HTMLButtonElement | null;
const fpsEl = document.getElementById('qa-fps');
const reportsEl = document.getElementById('qa-reports');
const statusEl = document.getElementById('qa-status');

function setStatus(text: string): void {
  if (statusEl) {
    statusEl.textContent = text;
  }
}

function updateReports(): void {
  if (reportsEl) {
    reportsEl.textContent = String(adapter.getRevisitReportsCount());
  }
}

async function triggerMockRevisit(scene: RevisitRewardScene, label: string): Promise<void> {
  const before = adapter.getRevisitReportsCount();
  adapter.enqueueMockRevisit(scene);
  await app.triggerRevisitRewardCheck();
  const after = adapter.getRevisitReportsCount();
  updateReports();
  setStatus(
    after > before
      ? `${label}: granted & reported (+${config.revisitReward.coinsGranted})`
      : `${label}: already claimed / not reported`,
  );
}

sidebarBtn?.addEventListener('click', () => {
  void triggerMockRevisit('REVISIT_EDUCATION', 'Sidebar');
});

desktopBtn?.addEventListener('click', () => {
  void triggerMockRevisit('ADD_TO_DESKTOP', 'Home Screen');
});

resetBtn?.addEventListener('click', () => {
  app.resetSave();
  adapter.clearMockRevisitQueue();
  updateReports();
  setStatus('Save reset');
});

const fpsTimer = window.setInterval(() => {
  if (fpsEl) {
    fpsEl.textContent = app.getFps().toFixed(0);
  }
  updateReports();
}, 500);

window.addEventListener('beforeunload', () => {
  window.clearInterval(fpsTimer);
  app.destroy();
  adapter.dispose();
});

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__batagorPreview = {
    v140Live: () => app.previewV140LiveForDev(),
    comedyLive: () => app.previewComedyLiveForDev(),
    plating: (count: number, bomb = false, comedy = 0) =>
      app.previewPlatingForDev(count, bomb, comedy),
  };
}

updateReports();

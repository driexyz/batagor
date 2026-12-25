import { describe, expect, it, vi } from 'vitest';
import { startBatagorGame } from '../src/game/app';
import type {
  AudioId,
  PlatformAdapter,
  PlatformCanvas,
  PlatformImage,
  RewardedAdPlacement,
  SharePayload,
  SystemMetrics,
  TikTokConfig,
  TouchPoint,
} from '../src/types/contracts';

const TEST_CONFIG: TikTokConfig = {
  projectName: 'batagor-slayer-test',
  clientKey: 'test',
  rewardedAdUnitId: 'test',
  orientation: 'portrait',
  minSdkVersion: '0.32',
  minTikTokVersion: '46.0.0',
  revisitReward: {
    rewardName: 'Koin Kacang',
    rewardAmount: '250',
    coinsGranted: 250,
    iconLocalPath: 'assets/icons/revisit-reward-koin-180.png',
    iconUrlPlaceholder: 'https://example.com/icon.png',
  },
};

function createFakeContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy(
    {
      canvas: { width: 540, height: 960 },
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      globalAlpha: 1,
      font: '16px sans-serif',
      textAlign: 'center',
      textBaseline: 'middle',
      lineCap: 'round',
      lineJoin: 'round',
      measureText: (txt: string) => ({ width: txt.length * 8 }),
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
    } as Record<string, unknown>,
    {
      get(target, prop) {
        if (prop in target) return target[prop as string];
        return noop;
      },
      set(target, prop, value) {
        target[prop as string] = value;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
}

function createFakeAdapter() {
  const storage = new Map<string, string>();
  const ctx = createFakeContext();
  const touchStart: Array<(pt: TouchPoint) => void> = [];
  const touchMove: Array<(pt: TouchPoint) => void> = [];
  const touchEnd: Array<(pt: TouchPoint) => void> = [];
  const touchCancel: Array<(pt: TouchPoint) => void> = [];
  const showListeners: Array<() => void> = [];
  const hideListeners: Array<() => void> = [];

  const shareCalls: SharePayload[] = [];
  const checkRevisitSpy = vi.fn(async () => ({ canReceiveReward: false }));

  const canvas: PlatformCanvas = {
    width: 540,
    height: 960,
    getContext: () => ctx,
  };

  const metrics: SystemMetrics = {
    windowWidth: 540,
    windowHeight: 960,
    pixelRatio: 1,
    safeArea: { top: 0, bottom: 0, left: 0, right: 0 },
    capsuleClearanceRight: 0,
    capsuleClearanceBottom: 0,
    localeHint: 'en',
    platformName: 'android',
  };

  const adapter: PlatformAdapter = {
    kind: 'android',
    canvas,
    getSystemMetrics: () => metrics,
    createImage: (): PlatformImage => ({
      src: '',
      width: 0,
      height: 0,
      onload: null,
      onerror: null,
    }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    now: () => 0,
    onTouchStart: (cb) => touchStart.push(cb),
    onTouchMove: (cb) => touchMove.push(cb),
    onTouchEnd: (cb) => touchEnd.push(cb),
    onTouchCancel: (cb) => touchCancel.push(cb),
    onShow: (cb) => showListeners.push(cb),
    onHide: (cb) => hideListeners.push(cb),
    getStorage: (k) => storage.get(k) ?? null,
    setStorage: (k, v) => {
      storage.set(k, v);
    },
    preloadAudio: (_id: AudioId, _src: string, _loop?: boolean) => {},
    playAudio: () => {},
    stopAudio: () => {},
    setMuted: () => {},
    pauseAllAudio: () => {},
    resumeBgm: () => {},
    vibrate: () => {},
    showRewardedAd: async (placement: RewardedAdPlacement) => ({
      status: 'unavailable',
      placement,
    }),
    checkRevisitMissionReward: checkRevisitSpy,
    reportMissionRewardGranted: () => {},
    shareScore: async (payload) => {
      shareCalls.push(payload);
      return { ok: true };
    },
    reportReady: () => {},
  };

  const tap = (x: number, y: number) => {
    const pt: TouchPoint = { id: 1, x, y };
    touchStart.forEach((cb) => cb(pt));
    touchEnd.forEach((cb) => cb(pt));
  };

  const triggerShow = () => showListeners.forEach((cb) => cb());

  return { adapter, tap, triggerShow, checkRevisitSpy, shareCalls };
}

describe('Android Batagor Slayer app options & back button', () => {
  it('skips revisit mission checks on launch and onShow when disableRevisit is true', () => {
    const { adapter, triggerShow, checkRevisitSpy } = createFakeAdapter();
    const app = startBatagorGame(adapter, TEST_CONFIG, {
      brandName: 'Batagor Slayer',
      titleDisplay: 'BATAGOR SLAYER',
      disableRevisit: true,
    });

    triggerShow();
    expect(checkRevisitSpy).not.toHaveBeenCalled();

    app.destroy();
  });

  it('handles hardware back button across TITLE, PLAYING, PAUSED, and SHOP', () => {
    const { adapter, tap } = createFakeAdapter();
    const app = startBatagorGame(adapter, TEST_CONFIG, {
      brandName: 'Batagor Slayer',
      titleDisplay: 'BATAGOR SLAYER',
      disableRevisit: true,
    });

    // On TITLE, back button returns false so Android exits cleanly
    expect(app.handleBackButton()).toBe(false);

    // Open Shop (left utility button: x=68..264, y=658..718)
    tap(166, 688);
    // Back closes SHOP -> returns to TITLE
    expect(app.handleBackButton()).toBe(true);
    expect(app.handleBackButton()).toBe(false);

    // Open Daily Missions (right utility button: x=276..472, y=658..718)
    tap(374, 688);
    expect(app.handleBackButton()).toBe(true);
    expect(app.handleBackButton()).toBe(false);

    // Open Tur Bandung Saga Map (Hero CTA: x=68..472, y=462..552)
    tap(270, 507);
    expect(app.handleBackButton()).toBe(true);
    expect(app.handleBackButton()).toBe(false);

    // Start Classic (left mode button: x=68..264, y=566..644) -> enters STAGE_INTRO
    tap(166, 605);
    // Back during STAGE_INTRO returns to TITLE
    expect(app.handleBackButton()).toBe(true);
    expect(app.handleBackButton()).toBe(false);

    // Start Classic again -> skip STAGE_INTRO by tapping anywhere -> PLAYING
    tap(166, 605);
    tap(270, 510);
    // First back pauses PLAYING
    expect(app.handleBackButton()).toBe(true);
    // Second back resumes PAUSED
    expect(app.handleBackButton()).toBe(true);
    // Third back pauses again
    expect(app.handleBackButton()).toBe(true);

    app.destroy();
  });
});

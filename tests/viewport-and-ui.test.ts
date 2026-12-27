import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawButton } from '../src/game/drawUtils';
import { GameEngine } from '../src/game/engine';
import { createDefaultSave } from '../src/game/saveStore';
import { TikTokPlatformAdapter } from '../src/platform/tiktokAdapter';
import type { TTGameAPI, TTSystemInfo, TTTouchEvent } from '../src/platform/ttminis';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, type TikTokConfig } from '../src/types/contracts';

const TEST_CONFIG: TikTokConfig = {
  projectName: 'batagor-viewport-test',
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

function createFakeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const fontCalls: string[] = [];
  const ctx = new Proxy(
    {
      canvas: { width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      globalAlpha: 1,
      _font: '16px sans-serif',
      textAlign: 'center',
      textBaseline: 'middle',
      lineCap: 'round',
      lineJoin: 'round',
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: (txt: string) => {
        const m = /(\d+(?:\.\d+)?)px/.exec(String(ctx.font));
        const px = m ? Number(m[1]) : 16;
        return { width: txt.length * px * 0.62 };
      },
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
    } as Record<string, unknown>,
    {
      get(target, prop) {
        if (prop === 'font') return target._font;
        if (prop in target) return target[prop as string];
        return noop;
      },
      set(target, prop, value) {
        if (prop === 'font') {
          target._font = value;
          fontCalls.push(String(value));
          return true;
        }
        target[prop as string] = value;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, fontCalls };
}

function createMockTTApi(
  initialInfo: TTSystemInfo,
  menuRect?: { left: number; right: number; top: number; bottom: number; width: number; height: number },
) {
  let sysInfo = { ...initialInfo };
  let resizeCb: ((res?: { windowWidth?: number; windowHeight?: number }) => void) | undefined;
  let touchStartCb: ((e: TTTouchEvent) => void) | undefined;

  const canvas = {
    width: initialInfo.windowWidth ?? LOGICAL_WIDTH,
    height: initialInfo.windowHeight ?? LOGICAL_HEIGHT,
    getContext: () => createFakeCtx().ctx,
  };

  const api: TTGameAPI = {
    createCanvas: () => canvas,
    getSystemInfoSync: () => sysInfo,
    getMenuButtonBoundingClientRect: menuRect ? () => menuRect : undefined,
    onWindowResize: (cb) => {
      resizeCb = cb;
    },
    offWindowResize: () => {
      resizeCb = undefined;
    },
    onTouchStart: (cb) => {
      touchStartCb = cb;
    },
    offTouchStart: () => {
      touchStartCb = undefined;
    },
    onTouchMove: () => {},
    offTouchMove: () => {},
    onTouchEnd: () => {},
    offTouchEnd: () => {},
    onTouchCancel: () => {},
    offTouchCancel: () => {},
    onShow: () => {},
    offShow: () => {},
    onHide: () => {},
    offHide: () => {},
    createImage: () => ({ src: '', width: 0, height: 0, onload: null, onerror: null }),
    getStorageSync: () => '',
    setStorageSync: () => {},
    createInnerAudioContext: () => ({
      src: '',
      loop: false,
      volume: 1,
      play: () => {},
      pause: () => {},
      stop: () => {},
      seek: () => {},
      destroy: () => {},
    }),
    createRewardedVideoAd: () => ({
      load: async () => {},
      show: async () => {},
      onClose: () => {},
      offClose: () => {},
      onError: () => {},
      offError: () => {},
      destroy: () => {},
    }),
    getRevisitMissionReward: () => {},
    reportMissionRewardGranted: () => {},
    shareAppMessage: () => {},
    vibrateShort: () => {},
    vibrateLong: () => {},
    canIUse: () => false,
    getLaunchOptionsSync: () => ({}),
    loadFont: () => 'BatagorDisplay',
    reportScene: () => {},
  };

  return {
    api,
    setSystemInfo: (next: TTSystemInfo) => {
      sysInfo = { ...next };
    },
    triggerResize: (w: number, h: number) => {
      sysInfo = { ...sysInfo, windowWidth: w, windowHeight: h };
      resizeCb?.({ windowWidth: w, windowHeight: h });
    },
    triggerTouchStart: (clientX: number, clientY: number) => {
      touchStartCb?.({ changedTouches: [{ identifier: 1, clientX, clientY }] });
    },
  };
}

describe('Multi-resolution viewport & UI polish', () => {
  const originalTT = (globalThis as { tt?: TTGameAPI }).tt;

  afterEach(() => {
    if (originalTT === undefined) {
      delete (globalThis as { tt?: TTGameAPI }).tt;
    } else {
      (globalThis as { tt?: TTGameAPI }).tt = originalTT;
    }
  });

  it('guards safeArea=0 bug by falling back to statusBarHeight and rawBottom=0', () => {
    const mock = createMockTTApi({
      windowWidth: 412,
      windowHeight: 915,
      pixelRatio: 2.6,
      statusBarHeight: 44,
      safeArea: { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 },
    });
    const adapter = new TikTokPlatformAdapter(TEST_CONFIG, mock.api);
    const metrics = adapter.getSystemMetrics();

    expect(metrics.pixelRatio).toBe(2.0);
    expect(metrics.screenSafeInset?.top).toBeGreaterThan(0);
    expect(metrics.screenSafeInset?.bottom).toBe(0);
    expect(metrics.safeArea.bottom).toBe(0);
    adapter.dispose();
  });

  it('tracks dynamic menu button rect and refreshes metrics/bleed on window resize', () => {
    const mock = createMockTTApi(
      {
        windowWidth: 390,
        windowHeight: 844,
        pixelRatio: 2,
        statusBarHeight: 47,
        safeArea: { top: 47, bottom: 810, left: 0, right: 390 },
      },
      { left: 280, right: 378, top: 52, bottom: 86, width: 98, height: 34 },
    );
    const adapter = new TikTokPlatformAdapter(TEST_CONFIG, mock.api);
    const m1 = adapter.getSystemMetrics();
    const scale = 390 / LOGICAL_WIDTH;
    const offsetY = (844 - LOGICAL_HEIGHT * scale) * 0.5;
    const expectedBottom = Math.ceil((86 - offsetY) / scale + 8);

    expect(m1.capsuleClearanceRight).toBeGreaterThan(100);
    expect(m1.capsuleClearanceBottom).toBe(expectedBottom);
    expect(m1.capsuleClearanceBottom).toBeGreaterThan(
      (m1.bleed?.top ?? 0) + (m1.screenSafeInset?.top ?? 0),
    );

    mock.triggerResize(768, 1024);
    const m2 = adapter.getSystemMetrics();
    expect(m2.windowWidth).toBe(768);
    expect(m2.windowHeight).toBe(1024);
    expect(m2.bleed?.left).toBeLessThan(0);
    expect(m2.bleed?.right).toBeGreaterThan(LOGICAL_WIDTH);
    adapter.dispose();
  });

  it('maps 20:9 bleed touches into negative y < 0 and y > 960 without clamping to 0..960', () => {
    const mock = createMockTTApi({
      windowWidth: 412,
      windowHeight: 915,
      pixelRatio: 2,
      safeArea: { top: 36, bottom: 891, left: 0, right: 412 },
    });
    const adapter = new TikTokPlatformAdapter(TEST_CONFIG, mock.api);
    const received: Array<{ x: number; y: number }> = [];
    adapter.onTouchStart((pt) => received.push({ x: pt.x, y: pt.y }));

    mock.triggerTouchStart(206, 20);
    mock.triggerTouchStart(206, 900);

    expect(received).toHaveLength(2);
    expect(received[0].y).toBeLessThan(0);
    expect(received[1].y).toBeGreaterThan(LOGICAL_HEIGHT);
    adapter.dispose();
  });

  it('preserves return screen across unified Daily Hub tab switches from TITLE and SAGA_MAP', () => {
    const engine = new GameEngine(createDefaultSave('id'));

    // From TITLE
    engine.openDailyMissions('TITLE');
    expect(engine.screen).toBe('DAILY_MISSIONS');
    engine.switchDailyHubTab('challenge');
    expect(engine.screen).toBe('DAILY_CHALLENGE');
    engine.closeDailyChallenge();
    expect(engine.screen).toBe('TITLE');

    // From SAGA_MAP
    engine.openSagaMap();
    expect(engine.screen).toBe('SAGA_MAP');
    engine.openDailyChallenge('SAGA_MAP');
    expect(engine.screen).toBe('DAILY_CHALLENGE');
    engine.switchDailyHubTab('missions');
    expect(engine.screen).toBe('DAILY_MISSIONS');
    engine.closeDailyMissions();
    expect(engine.screen).toBe('SAGA_MAP');
  });

  it('auto-fits overly long button labels without throwing on mock canvas context', () => {
    const { ctx, fontCalls } = createFakeCtx();
    const fillTextSpy = vi.spyOn(ctx, 'fillText');

    expect(() =>
      drawButton(
        ctx,
        { x: 20, y: 20, w: 140, h: 48 },
        'A VERY LONG INDONESIAN BUTTON LABEL THAT WOULD OVERFLOW',
        {
          theme: 'gold',
          fontSize: 22,
          leftInset: 24,
          badgeText: '10/10',
        },
      ),
    ).not.toThrow();

    expect(fillTextSpy).toHaveBeenCalled();
    // Should shrink font below base 22px to fit inside remaining button width
    expect(fontCalls.some((f) => f.includes('10px') || f.includes('11px') || f.includes('12px'))).toBe(true);
  });
});

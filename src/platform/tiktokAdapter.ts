import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type AudioId,
  type Locale,
  type PlatformAdapter,
  type PlatformCanvas,
  type PlatformImage,
  type RewardedAdPlacement,
  type RewardedAdResult,
  type RevisitRewardInfo,
  type SharePayload,
  type ShareResult,
  type SubpackageId,
  type SystemMetrics,
  type TikTokConfig,
  type TouchPoint,
} from '../types/contracts';
import { resolvePlatformAssetUrl } from '../game/assetManifest';
import { setGameFontFamily } from '../game/typography';
import { normalizeRevisitScene } from './revisitRewards';
import type {
  TTGameAPI,
  TTInnerAudioContext,
  TTRewardedVideoAdCloseRes,
  TTRewardedVideoAdError,
  TTTouch,
  TTTouchEvent,
} from './ttminis';

const MAX_DPR = 2.0;
const SFX_POOL_SIZE = 3;
const REVISIT_TIMEOUT_MS = 6000;
const SHARE_TIMEOUT_MS = 8000;
const CAPSULE_CLEARANCE_RIGHT = 118;
const MIN_CAPSULE_BOTTOM = 76;
const CAPSULE_TOP_PADDING = 56;
const READY_SCENE_ID = 9999;

interface AudioEntry {
  src: string;
  loop: boolean;
}

interface ViewportTransform {
  windowWidth: number;
  windowHeight: number;
  dpr: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function detectLocaleFromTag(rawLanguage: string | undefined): Locale {
  if (!rawLanguage) return 'en';
  const lower = rawLanguage.toLowerCase();
  if (
    lower.startsWith('id') ||
    lower.startsWith('in') ||
    lower.startsWith('ms') ||
    lower.startsWith('su')
  ) {
    return 'id';
  }
  return 'en';
}

function resolveRuntimeApi(): TTGameAPI {
  const api = globalThis.TTMinis?.game ?? globalThis.tt;
  if (!api) {
    throw new Error('TikTok Native Mini Game runtime API not found (TTMinis.game / tt).');
  }
  return api;
}

export class TikTokPlatformAdapter implements PlatformAdapter {
  readonly kind = 'tiktok' as const;
  readonly canvas: PlatformCanvas;

  private readonly api: TTGameAPI;
  private readonly config: TikTokConfig;
  private viewport: ViewportTransform = {
    windowWidth: LOGICAL_WIDTH,
    windowHeight: LOGICAL_HEIGHT,
    dpr: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };
  private metrics: SystemMetrics = {
    windowWidth: LOGICAL_WIDTH,
    windowHeight: LOGICAL_HEIGHT,
    pixelRatio: 1,
    safeArea: { top: 0, bottom: 0, left: 0, right: 0 },
    screenSafeInset: { top: 0, bottom: 0, left: 0, right: 0 },
    bleed: {
      left: 0,
      top: 0,
      right: LOGICAL_WIDTH,
      bottom: LOGICAL_HEIGHT,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
    },
    capsuleClearanceRight: CAPSULE_CLEARANCE_RIGHT,
    capsuleClearanceBottom: MIN_CAPSULE_BOTTOM,
    localeHint: 'en',
    platformName: 'tiktok',
  };

  private readonly touchStartListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchMoveListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchEndListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchCancelListeners = new Set<(pt: TouchPoint) => void>();

  private readonly showListeners = new Set<() => void>();
  private readonly hideListeners = new Set<() => void>();

  private readonly audioEntries = new Map<AudioId, AudioEntry>();
  private readonly sfxPool: TTInnerAudioContext[] = [];
  private readonly sfxVoiceIds: Array<AudioId | null> = [];
  private sfxCursor = 0;
  private bgmCtx: TTInnerAudioContext | null = null;
  private bgmId: AudioId | null = null;
  private bgmDesired = false;
  private bgmVolume = 0.45;
  private bgmDuckTimer: ReturnType<typeof setTimeout> | null = null;
  private muted = false;

  private readyReported = false;
  private adInProgress = false;
  private disposed = false;

  private readonly handleNativeTouchStart = (event: TTTouchEvent): void => {
    this.dispatchTouches(event, this.touchStartListeners);
  };
  private readonly handleNativeTouchMove = (event: TTTouchEvent): void => {
    this.dispatchTouches(event, this.touchMoveListeners);
  };
  private readonly handleNativeTouchEnd = (event: TTTouchEvent): void => {
    this.dispatchTouches(event, this.touchEndListeners);
  };
  private readonly handleNativeTouchCancel = (event: TTTouchEvent): void => {
    this.dispatchTouches(event, this.touchCancelListeners);
  };
  private readonly handleNativeResize = (res?: { windowWidth?: number; windowHeight?: number }): void => {
    if (this.disposed) return;
    this.updateViewportMetrics(res?.windowWidth, res?.windowHeight);
  };
  private readonly handleNativeShow = (): void => {
    if (this.disposed) return;
    this.updateViewportMetrics();
    if (!this.adInProgress) {
      this.resumeBgm();
    }
    this.showListeners.forEach((cb) => cb());
  };
  private readonly handleNativeHide = (): void => {
    if (this.disposed) return;
    this.pauseAllAudio();
    this.hideListeners.forEach((cb) => cb());
  };

  constructor(config: TikTokConfig, injectedApi?: TTGameAPI) {
    this.api = injectedApi ?? resolveRuntimeApi();
    this.config = config;

    this.canvas = this.api.createCanvas();
    this.updateViewportMetrics();

    if (typeof this.api.loadFont === 'function') {
      try {
        const family = this.api.loadFont('assets/fonts/Fredoka-Bold.ttf');
        if (typeof family === 'string' && family.trim().length > 0) {
          setGameFontFamily(family);
        }
      } catch {
        // Ignore font loading errors on older clients
      }
    }

    // Single native input & lifecycle subscriptions
    this.api.onTouchStart(this.handleNativeTouchStart);
    this.api.onTouchMove(this.handleNativeTouchMove);
    this.api.onTouchEnd(this.handleNativeTouchEnd);
    this.api.onTouchCancel(this.handleNativeTouchCancel);
    this.api.onShow(this.handleNativeShow);
    this.api.onHide(this.handleNativeHide);
    this.api.onWindowResize?.(this.handleNativeResize);
  }

  private updateViewportMetrics(overrideWidth?: number, overrideHeight?: number): void {
    const sys = this.safeGetSystemInfo();
    const windowWidth = Math.max(
      1,
      (overrideWidth && overrideWidth > 0 ? overrideWidth : sys.windowWidth) || LOGICAL_WIDTH,
    );
    const windowHeight = Math.max(
      1,
      (overrideHeight && overrideHeight > 0 ? overrideHeight : sys.windowHeight) || LOGICAL_HEIGHT,
    );
    const dpr = clamp(sys.pixelRatio || 1, 1, MAX_DPR);

    const scale = Math.min(windowWidth / LOGICAL_WIDTH, windowHeight / LOGICAL_HEIGHT) || 1;
    const offsetX = (windowWidth - LOGICAL_WIDTH * scale) * 0.5;
    const offsetY = (windowHeight - LOGICAL_HEIGHT * scale) * 0.5;

    this.viewport = { windowWidth, windowHeight, dpr, scale, offsetX, offsetY };

    const targetW = Math.round(windowWidth * dpr);
    const targetH = Math.round(windowHeight * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const bleedLeft = -offsetX / scale;
    const bleedTop = -offsetY / scale;
    const bleedWidth = windowWidth / scale;
    const bleedHeight = windowHeight / scale;

    // Guard safeArea=0 bug on certain TikTok clients where uninitialized safeArea returns all zeros
    const sa = sys.safeArea;
    const statusBarTop = sys.statusBarHeight && sys.statusBarHeight > 0 ? sys.statusBarHeight : 0;
    const saTop = sa?.top && sa.top > 0 ? sa.top : 0;
    const rawTop = Math.max(saTop, statusBarTop);

    const saBottomValid =
      sa?.bottom !== undefined && sa.bottom > rawTop && sa.bottom <= windowHeight;
    const rawBottomEdge = saBottomValid ? sa!.bottom! : windowHeight;
    const rawBottom = Math.max(0, windowHeight - rawBottomEdge);

    const saLeftValid = sa?.left !== undefined && sa.left > 0 && sa.left < windowWidth;
    const rawLeft = saLeftValid ? sa!.left! : 0;

    const saRightValid =
      sa?.right !== undefined && sa.right > rawLeft && sa.right <= windowWidth;
    const rawRightEdge = saRightValid ? sa!.right! : windowWidth;
    const rawRight = Math.max(0, windowWidth - rawRightEdge);

    const safeTop = Math.max(0, Math.round((rawTop - offsetY) / scale));
    const safeBottom = Math.max(
      0,
      Math.round(LOGICAL_HEIGHT - (rawBottomEdge - offsetY) / scale),
    );
    const safeLeft = Math.max(0, Math.round((rawLeft - offsetX) / scale));
    const safeRight = Math.max(
      0,
      Math.round(LOGICAL_WIDTH - (rawRightEdge - offsetX) / scale),
    );

    const screenSafeInset = {
      top: Math.max(0, Math.round(rawTop / scale)),
      bottom: Math.max(0, Math.round(rawBottom / scale)),
      left: Math.max(0, Math.round(rawLeft / scale)),
      right: Math.max(0, Math.round(rawRight / scale)),
    };

    // Dynamic TikTok capsule clearance via getMenuButtonBoundingClientRect()
    let capsuleClearanceRight = CAPSULE_CLEARANCE_RIGHT;
    let capsuleClearanceBottom = Math.max(
      bleedTop + screenSafeInset.top + CAPSULE_TOP_PADDING,
      safeTop + CAPSULE_TOP_PADDING,
      MIN_CAPSULE_BOTTOM,
    );
    if (typeof this.api.getMenuButtonBoundingClientRect === 'function') {
      try {
        const rect = this.api.getMenuButtonBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0) {
          capsuleClearanceRight = clamp(
            Math.ceil(LOGICAL_WIDTH - (rect.left - offsetX) / scale + 10),
            96,
            200,
          );
          capsuleClearanceBottom = Math.max(
            bleedTop + screenSafeInset.top + 44,
            Math.ceil((rect.bottom - offsetY) / scale + 8),
          );
        }
      } catch {
        // Fallback constants remain active
      }
    }

    this.metrics = {
      windowWidth,
      windowHeight,
      pixelRatio: dpr,
      safeArea: {
        top: safeTop,
        bottom: safeBottom,
        left: safeLeft,
        right: safeRight,
      },
      screenSafeInset,
      bleed: {
        left: bleedLeft,
        top: bleedTop,
        right: bleedLeft + bleedWidth,
        bottom: bleedTop + bleedHeight,
        width: bleedWidth,
        height: bleedHeight,
      },
      capsuleClearanceRight,
      capsuleClearanceBottom,
      localeHint: detectLocaleFromTag(sys.language),
      platformName: 'tiktok',
    };
  }

  private safeGetSystemInfo() {
    try {
      return this.api.getSystemInfoSync();
    } catch {
      return {
        windowWidth: LOGICAL_WIDTH,
        windowHeight: LOGICAL_HEIGHT,
        pixelRatio: 1,
        language: 'en',
      };
    }
  }

  private canIUse(schema: string): boolean {
    if (typeof this.api.canIUse === 'function') {
      try {
        return Boolean(this.api.canIUse(schema));
      } catch {
        return false;
      }
    }
    const root = schema.split('.')[0];
    return typeof (this.api as unknown as Record<string, unknown>)[root] === 'function';
  }

  toGamePoint(windowX: number, windowY: number): { x: number; y: number } {
    const x = (windowX - this.viewport.offsetX) / this.viewport.scale;
    const y = (windowY - this.viewport.offsetY) / this.viewport.scale;
    const bleed = this.metrics.bleed;
    const minX = bleed ? bleed.left : 0;
    const maxX = bleed ? bleed.right : LOGICAL_WIDTH;
    const minY = bleed ? bleed.top : 0;
    const maxY = bleed ? bleed.bottom : LOGICAL_HEIGHT;
    return {
      x: clamp(x, minX, maxX),
      y: clamp(y, minY, maxY),
    };
  }

  getViewportTransform(): ViewportTransform {
    return { ...this.viewport };
  }

  private dispatchTouches(
    event: TTTouchEvent,
    listeners: Set<(pt: TouchPoint) => void>,
  ): void {
    if (this.disposed || listeners.size === 0) return;
    const list: TTTouch[] = event.changedTouches ?? event.touches ?? [];
    for (let i = 0; i < list.length; i += 1) {
      const touch = list[i];
      const rawX = touch.clientX ?? touch.x ?? touch.pageX ?? 0;
      const rawY = touch.clientY ?? touch.y ?? touch.pageY ?? 0;
      const pt = this.toGamePoint(rawX, rawY);
      const payload: TouchPoint = {
        id: touch.identifier ?? i,
        x: pt.x,
        y: pt.y,
      };
      listeners.forEach((cb) => cb(payload));
    }
  }

  getSystemMetrics(): SystemMetrics {
    return this.metrics;
  }

  createImage(): PlatformImage {
    return this.api.createImage();
  }

  createOffscreenCanvas(width: number, height: number): PlatformCanvas | null {
    try {
      const c = this.api.createCanvas();
      c.width = Math.max(1, Math.round(width));
      c.height = Math.max(1, Math.round(height));
      return c;
    } catch {
      return null;
    }
  }

  requestAnimationFrame(cb: (ts: number) => void): number {
    if (typeof globalThis.requestAnimationFrame === 'function') {
      return globalThis.requestAnimationFrame(cb);
    }
    return globalThis.setTimeout(() => cb(this.now()), 16) as unknown as number;
  }

  cancelAnimationFrame(handle: number): void {
    if (typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(handle);
      return;
    }
    globalThis.clearTimeout(handle);
  }

  now(): number {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  onTouchStart(cb: (pt: TouchPoint) => void): void {
    this.touchStartListeners.add(cb);
  }

  onTouchMove(cb: (pt: TouchPoint) => void): void {
    this.touchMoveListeners.add(cb);
  }

  onTouchEnd(cb: (pt: TouchPoint) => void): void {
    this.touchEndListeners.add(cb);
  }

  onTouchCancel(cb: (pt: TouchPoint) => void): void {
    this.touchCancelListeners.add(cb);
  }

  onShow(cb: () => void): void {
    this.showListeners.add(cb);
  }

  onHide(cb: () => void): void {
    this.hideListeners.add(cb);
  }

  getStorage(key: string): string | null {
    try {
      const value = this.api.getStorageSync(key);
      if (value === undefined || value === null || value === '') {
        return null;
      }
      if (typeof value === 'string') {
        return value;
      }
      return JSON.stringify(value);
    } catch {
      return null;
    }
  }

  setStorage(key: string, value: string): void {
    try {
      this.api.setStorageSync(key, value);
    } catch {
      // Ignore quota/sandbox storage errors cleanly
    }
  }

  private ensureAudioPool(): void {
    if (this.sfxPool.length > 0) return;
    if (typeof this.api.createInnerAudioContext !== 'function') return;
    for (let i = 0; i < SFX_POOL_SIZE; i += 1) {
      try {
        const ctx = this.api.createInnerAudioContext();
        ctx.loop = false;
        this.sfxPool.push(ctx);
        this.sfxVoiceIds.push(null);
      } catch {
        break;
      }
    }
  }

  private ensureBgmCtx(): TTInnerAudioContext | null {
    if (this.bgmCtx) return this.bgmCtx;
    if (typeof this.api.createInnerAudioContext !== 'function') return null;
    try {
      const ctx = this.api.createInnerAudioContext();
      ctx.loop = true;
      this.bgmCtx = ctx;
      return ctx;
    } catch {
      return null;
    }
  }

  preloadAudio(id: AudioId, src: string, loop = false): void {
    this.audioEntries.set(id, { src, loop });
    if (loop) {
      const bgm = this.ensureBgmCtx();
      if (bgm && !this.bgmId) {
        this.bgmId = id;
        try {
          bgm.src = src;
          bgm.loop = true;
        } catch {
          // Ignore runtime preload warning
        }
      }
    } else {
      this.ensureAudioPool();
    }
  }

  playAudio(id: AudioId, volume = 1): void {
    const entry = this.audioEntries.get(id);
    if (!entry) return;

    const clampedVolume = clamp(volume, 0, 1);

    if (entry.loop) {
      this.bgmId = id;
      this.bgmVolume = clampedVolume;
      this.bgmDesired = true;
      if (this.muted) return;

      const bgm = this.ensureBgmCtx();
      if (!bgm) return;
      try {
        if (bgm.src !== entry.src) {
          bgm.src = entry.src;
        }
        bgm.loop = true;
        bgm.volume = clampedVolume;
        bgm.play();
      } catch {
        // Ignore audio playback errors on suspended runtime
      }
      return;
    }

    if (this.muted) return;
    this.ensureAudioPool();
    if (this.sfxPool.length === 0) return;

    const voiceIdx = this.sfxCursor;
    this.sfxCursor = (this.sfxCursor + 1) % this.sfxPool.length;
    const voice = this.sfxPool[voiceIdx];
    this.sfxVoiceIds[voiceIdx] = id;

    try {
      voice.stop();
      voice.src = entry.src;
      voice.loop = false;
      voice.volume = clampedVolume;
      voice.play();
    } catch {
      // Ignore rapid audio voice recycle errors
    }
  }

  stopAudio(id: AudioId): void {
    if (id === this.bgmId) {
      this.bgmDesired = false;
      try {
        this.bgmCtx?.stop();
      } catch {
        // noop
      }
    }
    for (let i = 0; i < this.sfxPool.length; i += 1) {
      if (this.sfxVoiceIds[i] === id) {
        this.sfxVoiceIds[i] = null;
        try {
          this.sfxPool[i].stop();
        } catch {
          // noop
        }
      }
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.pauseAudioContextsOnly();
    } else if (this.bgmDesired) {
      this.resumeBgm();
    }
  }

  private pauseAudioContextsOnly(): void {
    if (this.bgmDuckTimer !== null) {
      clearTimeout(this.bgmDuckTimer);
      this.bgmDuckTimer = null;
    }
    try {
      this.bgmCtx?.pause();
    } catch {
      // noop
    }
    for (let i = 0; i < this.sfxPool.length; i += 1) {
      try {
        this.sfxPool[i].stop();
      } catch {
        // noop
      }
    }
  }

  pauseAllAudio(): void {
    this.pauseAudioContextsOnly();
  }

  resumeBgm(): void {
    if (this.muted || !this.bgmDesired || !this.bgmCtx || !this.bgmId) return;
    const entry = this.audioEntries.get(this.bgmId);
    if (!entry) return;
    try {
      if (this.bgmCtx.src !== entry.src) {
        this.bgmCtx.src = entry.src;
      }
      this.bgmCtx.loop = true;
      this.bgmCtx.volume = this.bgmVolume;
      this.bgmCtx.play();
    } catch {
      // noop
    }
  }

  duckBgm(factor = 0.35, durationMs = 1100): void {
    if (this.muted || !this.bgmCtx || !this.bgmDesired) return;
    const safeFactor = clamp(factor, 0.1, 1);
    const safeMs = Math.max(200, Math.min(4000, durationMs));
    try {
      this.bgmCtx.volume = clamp(this.bgmVolume * safeFactor, 0, 1);
    } catch {
      // noop
    }
    if (this.bgmDuckTimer !== null) {
      clearTimeout(this.bgmDuckTimer);
    }
    this.bgmDuckTimer = setTimeout(() => {
      this.bgmDuckTimer = null;
      if (!this.muted && this.bgmCtx && this.bgmDesired && !this.adInProgress) {
        try {
          this.bgmCtx.volume = this.bgmVolume;
        } catch {
          // noop
        }
      }
    }, safeMs);
  }

  vibrate(kind: 'light' | 'medium' | 'heavy'): void {
    try {
      if (kind === 'heavy') {
        if (this.canIUse('vibrateLong') && typeof this.api.vibrateLong === 'function') {
          this.api.vibrateLong();
        }
        return;
      }
      if (this.canIUse('vibrateShort') && typeof this.api.vibrateShort === 'function') {
        this.api.vibrateShort({ type: kind });
      }
    } catch {
      // Ignore haptics failures on devices without actuator
    }
  }

  showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    const adUnitId = this.config.rewardedAdUnitId;
    if (!adUnitId || adUnitId.startsWith('REPLACE_WITH_')) {
      return Promise.resolve({
        status: 'unavailable',
        placement,
        message: 'Rewarded ad unit ID is not configured.',
      });
    }

    if (
      !this.canIUse('createRewardedVideoAd') ||
      typeof this.api.createRewardedVideoAd !== 'function'
    ) {
      return Promise.resolve({
        status: 'unavailable',
        placement,
        message: 'Rewarded video ads are not supported in this client.',
      });
    }

    if (this.adInProgress) {
      return Promise.resolve({
        status: 'error',
        placement,
        message: 'Another rewarded ad is already active.',
      });
    }

    this.adInProgress = true;
    this.pauseAudioContextsOnly();

    let ad: ReturnType<TTGameAPI['createRewardedVideoAd']>;
    try {
      ad = this.api.createRewardedVideoAd({ adUnitId });
    } catch (err) {
      this.adInProgress = false;
      this.resumeBgm();
      return Promise.resolve({
        status: 'error',
        placement,
        message: err instanceof Error ? err.message : 'Failed to create rewarded ad.',
      });
    }

    const canPreload =
      this.canIUse('createRewardedVideoAd.return.load') && typeof ad.load === 'function';

    return new Promise<RewardedAdResult>((resolve) => {
      let settled = false;

      const onClose = (res?: TTRewardedVideoAdCloseRes): void => {
        if (res?.isEnded === true) {
          settle({ status: 'completed', placement });
        } else {
          settle({ status: 'closed_early', placement });
        }
      };

      const onError = (err?: TTRewardedVideoAdError): void => {
        settle({
          status: 'error',
          placement,
          message: err?.errMsg ?? 'Rewarded ad playback error.',
        });
      };

      const settle = (result: RewardedAdResult): void => {
        if (settled) return;
        settled = true;
        this.adInProgress = false;

        try {
          ad.offClose(onClose);
        } catch {
          // noop
        }
        try {
          ad.offError(onError);
        } catch {
          // noop
        }
        try {
          ad.destroy?.();
        } catch {
          // noop
        }

        this.resumeBgm();
        resolve(result);
      };

      try {
        ad.onClose(onClose);
        ad.onError(onError);
      } catch (err) {
        settle({
          status: 'error',
          placement,
          message: err instanceof Error ? err.message : 'Failed to register ad listeners.',
        });
        return;
      }

      let flow: Promise<void>;
      try {
        const startShow = (): Promise<void> => Promise.resolve(ad.show());
        flow = canPreload
          ? Promise.resolve(ad.load()).then(startShow)
          : startShow();
      } catch (err) {
        const message =
          err && typeof err === 'object' && 'errMsg' in err
            ? String((err as { errMsg?: unknown }).errMsg)
            : 'Rewarded ad failed to start.';
        settle({
          status: 'error',
          placement,
          message,
        });
        return;
      }

      flow.catch((err: unknown) => {
        const message =
          err && typeof err === 'object' && 'errMsg' in err
            ? String((err as { errMsg?: unknown }).errMsg)
            : 'Rewarded ad failed to display.';
        settle({
          status: 'error',
          placement,
          message,
        });
      });
    });
  }

  checkRevisitMissionReward(): Promise<RevisitRewardInfo> {
    if (
      !this.canIUse('getRevisitMissionReward') ||
      typeof this.api.getRevisitMissionReward !== 'function'
    ) {
      return Promise.resolve({ canReceiveReward: false });
    }

    return new Promise<RevisitRewardInfo>((resolve) => {
      let settled = false;
      const timer = globalThis.setTimeout(() => {
        finish({ canReceiveReward: false });
      }, REVISIT_TIMEOUT_MS);

      const finish = (info: RevisitRewardInfo): void => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        resolve(info);
      };

      try {
        this.api.getRevisitMissionReward({
          success: (res) => {
            const rewardScene = normalizeRevisitScene(res?.rewardScene);
            finish({
              canReceiveReward: Boolean(res?.canReceiveReward) && Boolean(rewardScene),
              rewardScene,
              scene: typeof res?.scene === 'string' ? res.scene : undefined,
            });
          },
          fail: () => {
            finish({ canReceiveReward: false });
          },
        });
      } catch {
        finish({ canReceiveReward: false });
      }
    });
  }

  reportMissionRewardGranted(): void {
    if (
      !this.canIUse('reportMissionRewardGranted') ||
      typeof this.api.reportMissionRewardGranted !== 'function'
    ) {
      return;
    }
    try {
      this.api.reportMissionRewardGranted();
    } catch {
      // Ignore transient telemetry failure
    }
  }

  shareScore(payload: SharePayload): Promise<ShareResult> {
    if (
      !this.canIUse('shareAppMessage') ||
      typeof this.api.shareAppMessage !== 'function'
    ) {
      return Promise.resolve({
        ok: false,
        message: 'Sharing is not supported in this client.',
      });
    }

    return new Promise<ShareResult>((resolve) => {
      let settled = false;
      const timer = globalThis.setTimeout(() => {
        finish({ ok: true, message: 'Share sheet opened.' });
      }, SHARE_TIMEOUT_MS);

      const finish = (result: ShareResult): void => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        resolve(result);
      };

      try {
        this.api.shareAppMessage({
          title: payload.title,
          query: payload.query,
          success: () => finish({ ok: true }),
          fail: (err) =>
            finish({
              ok: false,
              message:
                err && typeof err === 'object' && 'errMsg' in err
                  ? String((err as { errMsg?: unknown }).errMsg)
                  : 'Share cancelled.',
            }),
        });
      } catch (err) {
        finish({
          ok: false,
          message: err instanceof Error ? err.message : 'Share failed.',
        });
      }
    });
  }

  shareImage(canvas: PlatformCanvas, payload: SharePayload): Promise<ShareResult> {
    const nativeCanvas = canvas as {
      toTempFilePath?: (opts: {
        fileType?: string;
        quality?: number;
        success?: (res: { tempFilePath?: string }) => void;
        fail?: () => void;
      }) => void;
    };
    if (
      typeof nativeCanvas.toTempFilePath !== 'function' ||
      !this.canIUse('shareAppMessage') ||
      typeof this.api.shareAppMessage !== 'function'
    ) {
      return this.shareScore(payload);
    }

    return new Promise<ShareResult>((resolve) => {
      let settled = false;
      const finish = (result: ShareResult): void => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      try {
        nativeCanvas.toTempFilePath?.({
          fileType: 'png',
          quality: 0.9,
          success: (res) => {
            const imageUrl = res?.tempFilePath;
            if (!imageUrl) {
              void this.shareScore(payload).then(finish);
              return;
            }
            try {
              const shareParams = {
                title: payload.title,
                query: payload.query,
                imageUrl,
                success: () => finish({ ok: true }),
                fail: () => finish({ ok: false, message: 'Share cancelled.' }),
              };
              this.api.shareAppMessage(shareParams as Parameters<typeof this.api.shareAppMessage>[0]);
            } catch {
              void this.shareScore(payload).then(finish);
            }
          },
          fail: () => {
            void this.shareScore(payload).then(finish);
          },
        });
      } catch {
        void this.shareScore(payload).then(finish);
      }
    });
  }

  reportReady(): void {
    if (this.readyReported) return;
    if (!this.canIUse('reportScene') || typeof this.api.reportScene !== 'function') {
      return;
    }
    this.readyReported = true;
    try {
      this.api.reportScene({ sceneId: READY_SCENE_ID });
    } catch {
      // Ignore telemetry failure
    }
  }

  resolveAssetUrl(path: string): string {
    return resolvePlatformAssetUrl(path, 'tiktok');
  }

  loadSubpackage(name: SubpackageId, onProgress?: (progress: number) => void): Promise<boolean> {
    const loadSub = this.api.loadSubpackage;
    if (typeof loadSub !== 'function') {
      onProgress?.(1);
      return Promise.resolve(true);
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean): void => {
        if (settled) return;
        settled = true;
        if (ok) onProgress?.(1);
        resolve(ok);
      };

      try {
        const task = loadSub({
          name,
          success: () => finish(true),
          fail: () => finish(false),
        });
        if (task && typeof task.onProgressUpdate === 'function') {
          task.onProgressUpdate((res) => {
            const pct = Number(res?.progress ?? 0);
            if (Number.isFinite(pct)) {
              onProgress?.(Math.max(0, Math.min(1, pct > 1 ? pct / 100 : pct)));
            }
          });
        }
      } catch {
        finish(false);
      }
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pauseAudioContextsOnly();

    this.api.offTouchStart?.(this.handleNativeTouchStart);
    this.api.offTouchMove?.(this.handleNativeTouchMove);
    this.api.offTouchEnd?.(this.handleNativeTouchEnd);
    this.api.offTouchCancel?.(this.handleNativeTouchCancel);
    this.api.offShow?.(this.handleNativeShow);
    this.api.offHide?.(this.handleNativeHide);
    this.api.offWindowResize?.(this.handleNativeResize);

    try {
      this.bgmCtx?.destroy?.();
    } catch {
      // noop
    }
    for (let i = 0; i < this.sfxPool.length; i += 1) {
      try {
        this.sfxPool[i].destroy?.();
      } catch {
        // noop
      }
    }
    this.sfxPool.length = 0;
    this.bgmCtx = null;
  }
}

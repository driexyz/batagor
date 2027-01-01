import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar } from '@capacitor/status-bar';
import {
  AdMob,
  RewardAdPluginEvents,
  type AdMobError,
} from '@capacitor-community/admob';
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type AchievementId,
  type AudioId,
  type GpgsStatus,
  type LeaderboardId,
  type Locale,
  type PlatformAdapter,
  type PlatformCanvas,
  type PlatformImage,
  type RewardedAdPlacement,
  type RewardedAdResult,
  type RevisitRewardInfo,
  type SharePayload,
  type ShareResult,
  type SystemMetrics,
  type TouchPoint,
} from '../types/contracts';

interface GpgsNativePlugin {
  getStatus(): Promise<{ supported: boolean; configured: boolean; signedIn: boolean; playerName?: string }>;
  signIn(): Promise<{ signedIn: boolean; playerName?: string }>;
  submitScore(opts: { leaderboardId: string; score: number }): Promise<{ ok: boolean }>;
  unlockAchievement(opts: { achievementId: string }): Promise<{ ok: boolean }>;
  showLeaderboards(): Promise<{ ok: boolean }>;
  showAchievements(): Promise<{ ok: boolean }>;
}

interface DisplayInsetsResult {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface DisplayInsetsNativePlugin {
  getInsets(): Promise<DisplayInsetsResult>;
  addListener(
    eventName: 'insetsChanged',
    listenerFunc: (insets: DisplayInsetsResult) => void,
  ): Promise<PluginListenerHandle>;
}

const GpgsNative = registerPlugin<GpgsNativePlugin>('Gpgs');
const DisplayInsetsNative = registerPlugin<DisplayInsetsNativePlugin>('DisplayInsets');

export interface AndroidAppConfig {
  appId: string;
  appName: string;
  developerName: string;
  versionName: string;
  versionCode: number;
  playStoreUrl: string;
  admob: {
    testing: boolean;
    androidAppId: string;
    rewardedAdUnitId: string;
  };
  gpgs?: {
    enabled: boolean;
    appId: string;
    leaderboards: Record<LeaderboardId, string>;
    achievements: Record<AchievementId, string>;
  };
}

const MAX_DPR = 2.0;
const MOCK_AD_DURATION_MS = 1500;
const AD_LOAD_TIMEOUT_MS = 8000;

interface AudioEntry {
  src: string;
  loop: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function detectAndroidLocale(): Locale {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get('lang')?.toLowerCase();
    if (forced === 'id' || forced === 'en') {
      return forced;
    }
  }
  const lang = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase();
  if (
    lang.startsWith('id') ||
    lang.startsWith('in') ||
    lang.startsWith('ms') ||
    lang.startsWith('su')
  ) {
    return 'id';
  }
  return 'en';
}

function formatPlacementLabel(placement: RewardedAdPlacement, locale: Locale): string {
  if (locale === 'id') {
    switch (placement) {
      case 'classic_revive':
        return 'Lanjut Main (Revive)';
      case 'double_coins':
        return 'Koin 2× Lipat';
      case 'shop_free_coins':
        return 'Koin Gratis Toko';
      case 'saga_continue':
        return 'Lanjut Stage (+15d)';
      case 'mercy_boost':
        return 'Boost Semangat (+10d)';
      case 'streak_rescue':
        return 'Selamatkan Streak';
      case 'shift_continue':
        return 'Lanjut Shift (+12d)';
    }
  }
  switch (placement) {
    case 'classic_revive':
      return 'Classic Revive';
    case 'double_coins':
      return '2× Run Coins';
    case 'shop_free_coins':
      return 'Free Shop Coins';
    case 'saga_continue':
      return 'Continue Stage (+15s)';
    case 'mercy_boost':
      return 'Mercy Boost (+10s)';
    case 'streak_rescue':
      return 'Streak Rescue';
    case 'shift_continue':
      return 'Continue Shift (+12s)';
  }
}

export class AndroidPlatformAdapter implements PlatformAdapter {
  readonly kind = 'android' as const;
  readonly canvas: PlatformCanvas;

  private readonly canvasEl: HTMLCanvasElement;
  private readonly config: AndroidAppConfig;
  private readonly isNative: boolean;
  private readonly localeHint: Locale;

  private readonly touchStartListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchMoveListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchEndListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchCancelListeners = new Set<(pt: TouchPoint) => void>();

  private readonly showListeners = new Set<() => void>();
  private readonly hideListeners = new Set<() => void>();

  private readonly activePointers = new Set<number>();
  private readonly audioEntries = new Map<AudioId, AudioEntry>();
  private readonly audioBuffers = new Map<AudioId, AudioBuffer>();
  private readonly bufferLoads = new Set<AudioId>();
  private readonly fallbackSfxPool: HTMLAudioElement[] = [];
  private sfxCursor = 0;

  private audioCtx: AudioContext | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFallbackAudio: HTMLAudioElement | null = null;
  private bgmId: AudioId | null = null;
  private bgmDesired = false;
  private bgmVolume = 0.34;
  private bgmDuckTimer: ReturnType<typeof setTimeout> | null = null;
  private muted = false;
  private audioUnlocked = false;
  private appActive = true;
  private gpgsStatus: GpgsStatus = { supported: false, configured: false, signedIn: false };

  private cssWidth = LOGICAL_WIDTH;
  private cssHeight = LOGICAL_HEIGHT;
  private rectLeft = 0;
  private rectTop = 0;
  private dpr = 1;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private cachedMetrics: SystemMetrics;
  private nativeSafeAreaPx = { top: 0, bottom: 0, left: 0, right: 0 };
  private safeAreaSettleTimer: number | null = null;

  private adMobReady = false;
  private adPrepared = false;
  private adPreparing: Promise<boolean> | null = null;
  private adInProgress = false;
  private disposed = false;

  private backButtonHandler: (() => boolean) | null = null;
  private nativeListeners: PluginListenerHandle[] = [];
  private resizeObserver: ResizeObserver | null = null;

  private readonly handlePointerDown = (e: PointerEvent): void => {
    this.unlockAudio();
    this.activePointers.add(e.pointerId);
    try {
      this.canvasEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without capture
    }
    const pt = this.clientToGamePoint(e.clientX, e.clientY, e.pointerId);
    this.touchStartListeners.forEach((cb) => cb(pt));
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (!this.activePointers.has(e.pointerId)) return;
    const pt = this.clientToGamePoint(e.clientX, e.clientY, e.pointerId);
    this.touchMoveListeners.forEach((cb) => cb(pt));
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.delete(e.pointerId);
    try {
      if (this.canvasEl.hasPointerCapture(e.pointerId)) {
        this.canvasEl.releasePointerCapture(e.pointerId);
      }
    } catch {
      // noop
    }
    const pt = this.clientToGamePoint(e.clientX, e.clientY, e.pointerId);
    this.touchEndListeners.forEach((cb) => cb(pt));
  };

  private readonly handlePointerCancel = (e: PointerEvent): void => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.delete(e.pointerId);
    const pt = this.clientToGamePoint(e.clientX, e.clientY, e.pointerId);
    this.touchCancelListeners.forEach((cb) => cb(pt));
  };

  private readonly handleTouchStartFallback = (e: TouchEvent): void => {
    e.preventDefault();
    this.unlockAudio();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      const pt = this.clientToGamePoint(t.clientX, t.clientY, t.identifier);
      this.touchStartListeners.forEach((cb) => cb(pt));
    }
  };

  private readonly handleTouchMoveFallback = (e: TouchEvent): void => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      const pt = this.clientToGamePoint(t.clientX, t.clientY, t.identifier);
      this.touchMoveListeners.forEach((cb) => cb(pt));
    }
  };

  private readonly handleTouchEndFallback = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      const pt = this.clientToGamePoint(t.clientX, t.clientY, t.identifier);
      this.touchEndListeners.forEach((cb) => cb(pt));
    }
  };

  private readonly handleTouchCancelFallback = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      const pt = this.clientToGamePoint(t.clientX, t.clientY, t.identifier);
      this.touchCancelListeners.forEach((cb) => cb(pt));
    }
  };

  private readonly handleVisibilityChange = (): void => {
    this.setAppActive(!document.hidden);
  };

  private readonly handleWindowResize = (): void => {
    this.updateCanvasSize();
  };

  constructor(canvasId: string, config: AndroidAppConfig) {
    const cleanId = canvasId.startsWith('#') ? canvasId.slice(1) : canvasId;
    const el = document.getElementById(cleanId);
    if (!(el instanceof HTMLCanvasElement)) {
      throw new Error(`Canvas element #${cleanId} not found.`);
    }

    this.canvasEl = el;
    this.canvas = el;
    this.config = config;
    this.isNative = Capacitor.isNativePlatform();
    this.localeHint = detectAndroidLocale();

    this.cachedMetrics = {
      windowWidth: this.cssWidth,
      windowHeight: this.cssHeight,
      pixelRatio: this.dpr,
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
      capsuleClearanceRight: 0,
      capsuleClearanceBottom: 0,
      localeHint: this.localeHint,
      platformName: 'android',
    };

    this.initAudioContext();
    this.updateCanvasSize();
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.load('700 24px "BatagorDisplay"').catch(() => {
        // Fallback font stack stays active
      });
    }
    this.safeAreaSettleTimer = window.setTimeout(() => {
      this.safeAreaSettleTimer = null;
      if (!this.disposed) this.updateCanvasSize();
    }, 250);

    if (typeof window.PointerEvent === 'function') {
      el.addEventListener('pointerdown', this.handlePointerDown);
      el.addEventListener('pointermove', this.handlePointerMove);
      el.addEventListener('pointerup', this.handlePointerUp);
      el.addEventListener('pointercancel', this.handlePointerCancel);
    } else {
      el.addEventListener('touchstart', this.handleTouchStartFallback, { passive: false });
      el.addEventListener('touchmove', this.handleTouchMoveFallback, { passive: false });
      el.addEventListener('touchend', this.handleTouchEndFallback);
      el.addEventListener('touchcancel', this.handleTouchCancelFallback);
    }

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('resize', this.handleWindowResize);
    window.visualViewport?.addEventListener('resize', this.handleWindowResize);
    screen.orientation?.addEventListener?.('change', this.handleWindowResize);
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(el);
    }

    if (this.isNative) {
      void this.initNativePlugins();
    }
  }

  setBackButtonHandler(handler: () => boolean): void {
    this.backButtonHandler = handler;
  }

  private setAppActive(active: boolean): void {
    if (this.disposed || this.appActive === active) return;
    this.appActive = active;
    if (!active) {
      this.pauseAllAudio();
      this.hideListeners.forEach((cb) => cb());
    } else {
      if (!this.adInProgress) {
        this.resumeBgm();
      }
      this.showListeners.forEach((cb) => cb());
    }
  }

  private applyNativeInsets(insets?: Partial<DisplayInsetsResult> | null): void {
    if (!insets || this.disposed) return;
    const pos = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
    this.nativeSafeAreaPx = {
      top: pos(insets.top),
      bottom: pos(insets.bottom),
      left: pos(insets.left),
      right: pos(insets.right),
    };
    this.updateCanvasSize();
  }

  private async initNativePlugins(): Promise<void> {
    try {
      await StatusBar.hide();
    } catch {
      // Ignore on unsupported devices
    }

    try {
      const initial = await DisplayInsetsNative.getInsets();
      this.applyNativeInsets(initial);
      const insetHandle = await DisplayInsetsNative.addListener('insetsChanged', (insets) => {
        this.applyNativeInsets(insets);
      });
      this.nativeListeners.push(insetHandle);
    } catch {
      // Fallback to CSS env(safe-area-inset-*) probe cleanly
    }

    try {
      const stateHandle = await App.addListener('appStateChange', ({ isActive }) => {
        this.setAppActive(isActive);
      });
      this.nativeListeners.push(stateHandle);
    } catch {
      // Ignore listener error
    }

    try {
      const backHandle = await App.addListener('backButton', () => {
        const handled = this.backButtonHandler ? this.backButtonHandler() : false;
        if (!handled) {
          void App.exitApp();
        }
      });
      this.nativeListeners.push(backHandle);
    } catch {
      // Ignore listener error
    }

    try {
      await AdMob.initialize({
        initializeForTesting: this.config.admob.testing,
      });
      this.adMobReady = true;
      void this.prepareNextRewardedAd();
    } catch {
      this.adMobReady = false;
    }
  }

  private async prepareNextRewardedAd(): Promise<boolean> {
    if (!this.isNative || !this.adMobReady || this.disposed) return false;
    if (this.adPrepared) return true;
    if (this.adPreparing) return this.adPreparing;

    const adId = this.config.admob.rewardedAdUnitId;
    if (!adId) return false;

    const promise = AdMob.prepareRewardVideoAd({
      adId,
      isTesting: this.config.admob.testing,
      immersiveMode: true,
    })
      .then(() => {
        this.adPrepared = true;
        return true;
      })
      .catch(() => {
        this.adPrepared = false;
        return false;
      })
      .finally(() => {
        this.adPreparing = null;
      });

    this.adPreparing = promise;
    return promise;
  }

  private initAudioContext(): void {
    const AudioCtx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (typeof AudioCtx === 'function') {
      try {
        this.audioCtx = new AudioCtx();
      } catch {
        this.audioCtx = null;
      }
    }
    if (this.fallbackSfxPool.length === 0) {
      for (let i = 0; i < 4; i += 1) {
        const a = new Audio();
        a.preload = 'auto';
        this.fallbackSfxPool.push(a);
      }
    }
  }

  private unlockAudio(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {
        // noop
      });
    }
    if (this.bgmDesired && !this.muted && !this.adInProgress) {
      this.resumeBgm();
    }
  }

  private loadAudioBuffer(id: AudioId, src: string): void {
    if (!this.audioCtx || this.bufferLoads.has(id) || this.audioBuffers.has(id)) return;
    this.bufferLoads.add(id);
    void fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((raw) => {
        if (!this.audioCtx || this.disposed) return null;
        return this.audioCtx.decodeAudioData(raw.slice(0));
      })
      .then((decoded) => {
        if (decoded && !this.disposed) {
          this.audioBuffers.set(id, decoded);
          if (id === this.bgmId && this.bgmDesired && !this.muted && !this.adInProgress) {
            this.startBgmBuffer(id);
          }
        }
      })
      .catch(() => {
        // HTMLAudioElement fallback handles playback if Web Audio decode fails
      });
  }

  private startBgmBuffer(id: AudioId): void {
    if (!this.audioCtx || this.muted || this.adInProgress || this.disposed) return;
    const buffer = this.audioBuffers.get(id);
    if (!buffer) return;
    if (this.bgmSource) return;

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {
        // noop
      });
    }

    try {
      const source = this.audioCtx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = this.audioCtx.createGain();
      gain.gain.value = this.bgmVolume;
      source.connect(gain);
      gain.connect(this.audioCtx.destination);
      source.start(0);
      this.bgmSource = source;
      this.bgmGain = gain;
    } catch {
      this.bgmSource = null;
      this.bgmGain = null;
    }
  }

  private stopBgmBuffer(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // noop
      }
      try {
        this.bgmSource.disconnect();
      } catch {
        // noop
      }
      this.bgmSource = null;
    }
    if (this.bgmGain) {
      try {
        this.bgmGain.disconnect();
      } catch {
        // noop
      }
      this.bgmGain = null;
    }
  }

  private readSafeAreaPx(): { top: number; bottom: number; left: number; right: number } {
    const probe = document.getElementById('safe-area-probe');
    const parse = (val: string) => {
      const n = Number.parseFloat(val);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const css = probe
      ? (() => {
          const cs = window.getComputedStyle(probe);
          return {
            top: parse(cs.top),
            bottom: parse(cs.bottom),
            left: parse(cs.left),
            right: parse(cs.right),
          };
        })()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    return {
      top: Math.max(css.top, this.nativeSafeAreaPx.top),
      bottom: Math.max(css.bottom, this.nativeSafeAreaPx.bottom),
      left: Math.max(css.left, this.nativeSafeAreaPx.left),
      right: Math.max(css.right, this.nativeSafeAreaPx.right),
    };
  }

  private updateCanvasSize(): void {
    const rect = this.canvasEl.getBoundingClientRect();
    this.rectLeft = rect.left;
    this.rectTop = rect.top;
    const cssWidth = Math.max(1, Math.round(rect.width || window.innerWidth || LOGICAL_WIDTH));
    const cssHeight = Math.max(1, Math.round(rect.height || window.innerHeight || LOGICAL_HEIGHT));
    const dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;
    this.dpr = dpr;
    this.scale = Math.min(cssWidth / LOGICAL_WIDTH, cssHeight / LOGICAL_HEIGHT) || 1;
    this.offsetX = (cssWidth - LOGICAL_WIDTH * this.scale) * 0.5;
    this.offsetY = (cssHeight - LOGICAL_HEIGHT * this.scale) * 0.5;

    const targetW = Math.round(cssWidth * dpr);
    const targetH = Math.round(cssHeight * dpr);
    if (this.canvasEl.width !== targetW || this.canvasEl.height !== targetH) {
      this.canvasEl.width = targetW;
      this.canvasEl.height = targetH;
    }

    const rawSafe = this.readSafeAreaPx();
    const safeScale = Math.max(0.01, this.scale);
    const bleedLeft = -this.offsetX / safeScale;
    const bleedTop = -this.offsetY / safeScale;
    const bleedWidth = this.cssWidth / safeScale;
    const bleedHeight = this.cssHeight / safeScale;

    this.cachedMetrics = {
      windowWidth: this.cssWidth,
      windowHeight: this.cssHeight,
      pixelRatio: this.dpr,
      safeArea: {
        top: Math.max(0, Math.round((rawSafe.top - this.offsetY) / safeScale)),
        bottom: Math.max(
          0,
          Math.round((rawSafe.bottom - (this.cssHeight - this.offsetY - LOGICAL_HEIGHT * this.scale)) / safeScale),
        ),
        left: Math.max(0, Math.round((rawSafe.left - this.offsetX) / safeScale)),
        right: Math.max(
          0,
          Math.round((rawSafe.right - (this.cssWidth - this.offsetX - LOGICAL_WIDTH * this.scale)) / safeScale),
        ),
      },
      screenSafeInset: {
        top: Math.max(0, Math.round(rawSafe.top / safeScale)),
        bottom: Math.max(0, Math.round(rawSafe.bottom / safeScale)),
        left: Math.max(0, Math.round(rawSafe.left / safeScale)),
        right: Math.max(0, Math.round(rawSafe.right / safeScale)),
      },
      bleed: {
        left: bleedLeft,
        top: bleedTop,
        right: bleedLeft + bleedWidth,
        bottom: bleedTop + bleedHeight,
        width: bleedWidth,
        height: bleedHeight,
      },
      capsuleClearanceRight: 0,
      capsuleClearanceBottom: 0,
      localeHint: this.localeHint,
      platformName: 'android',
    };
  }

  private clientToGamePoint(clientX: number, clientY: number, id: number): TouchPoint {
    const localX = clientX - this.rectLeft;
    const localY = clientY - this.rectTop;
    const gameX = (localX - this.offsetX) / this.scale;
    const gameY = (localY - this.offsetY) / this.scale;
    const bleed = this.cachedMetrics.bleed;
    const minX = bleed ? bleed.left : 0;
    const maxX = bleed ? bleed.right : LOGICAL_WIDTH;
    const minY = bleed ? bleed.top : 0;
    const maxY = bleed ? bleed.bottom : LOGICAL_HEIGHT;
    return {
      id,
      x: clamp(gameX, minX, maxX),
      y: clamp(gameY, minY, maxY),
    };
  }

  getSystemMetrics(): SystemMetrics {
    return this.cachedMetrics;
  }

  createImage(): PlatformImage {
    return new Image() as unknown as PlatformImage;
  }

  createOffscreenCanvas(width: number, height: number): PlatformCanvas | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(width));
    c.height = Math.max(1, Math.round(height));
    return c as unknown as PlatformCanvas;
  }

  requestAnimationFrame(cb: (ts: number) => void): number {
    return window.requestAnimationFrame(cb);
  }

  cancelAnimationFrame(handle: number): void {
    window.cancelAnimationFrame(handle);
  }

  now(): number {
    return performance.now();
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
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setStorage(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota errors
    }
  }

  preloadAudio(id: AudioId, src: string, loop = false): void {
    this.audioEntries.set(id, { src, loop });
    if (loop) {
      this.bgmId = id;
      if (!this.bgmFallbackAudio) {
        const audio = new Audio(src);
        audio.loop = true;
        audio.preload = 'auto';
        this.bgmFallbackAudio = audio;
      }
    }
    this.loadAudioBuffer(id, src);
  }

  playAudio(id: AudioId, volume = 1): void {
    const entry = this.audioEntries.get(id);
    if (!entry) return;
    const clampedVol = clamp(volume, 0, 1);

    if (entry.loop) {
      this.bgmId = id;
      this.bgmVolume = clampedVol;
      this.bgmDesired = true;
      if (this.muted || this.adInProgress) return;
      if (this.audioCtx && this.audioBuffers.has(id)) {
        if (this.bgmGain) {
          this.bgmGain.gain.value = clampedVol;
        } else {
          this.startBgmBuffer(id);
        }
        return;
      }
      if (this.bgmFallbackAudio) {
        this.bgmFallbackAudio.volume = clampedVol;
        void this.bgmFallbackAudio.play().catch(() => {
          // Wait for gesture
        });
      }
      return;
    }

    if (this.muted || this.adInProgress) return;

    const buffer = this.audioBuffers.get(id);
    if (this.audioCtx && buffer) {
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {
          // noop
        });
      }
      try {
        const source = this.audioCtx.createBufferSource();
        source.buffer = buffer;
        const gain = this.audioCtx.createGain();
        gain.gain.value = clampedVol;
        source.connect(gain);
        gain.connect(this.audioCtx.destination);
        source.start(0);
        return;
      } catch {
        // Fall through to HTMLAudioElement pool
      }
    }

    if (this.fallbackSfxPool.length > 0) {
      const voice = this.fallbackSfxPool[this.sfxCursor];
      this.sfxCursor = (this.sfxCursor + 1) % this.fallbackSfxPool.length;
      try {
        voice.pause();
        voice.currentTime = 0;
        if (!voice.src.endsWith(entry.src)) {
          voice.src = entry.src;
        }
        voice.volume = clampedVol;
        void voice.play().catch(() => {
          // noop
        });
      } catch {
        // noop
      }
    }
  }

  stopAudio(id: AudioId): void {
    if (id === this.bgmId) {
      this.bgmDesired = false;
      if (this.bgmDuckTimer !== null) {
        clearTimeout(this.bgmDuckTimer);
        this.bgmDuckTimer = null;
      }
      this.stopBgmBuffer();
      try {
        this.bgmFallbackAudio?.pause();
        if (this.bgmFallbackAudio) this.bgmFallbackAudio.currentTime = 0;
      } catch {
        // noop
      }
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      if (this.bgmDuckTimer !== null) {
        clearTimeout(this.bgmDuckTimer);
        this.bgmDuckTimer = null;
      }
      this.stopBgmBuffer();
      try {
        this.bgmFallbackAudio?.pause();
      } catch {
        // noop
      }
    } else if (this.bgmDesired && !this.adInProgress) {
      this.resumeBgm();
    }
  }

  pauseAllAudio(): void {
    if (this.bgmDuckTimer !== null) {
      clearTimeout(this.bgmDuckTimer);
      this.bgmDuckTimer = null;
    }
    this.stopBgmBuffer();
    try {
      this.bgmFallbackAudio?.pause();
    } catch {
      // noop
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      void this.audioCtx.suspend().catch(() => {
        // noop
      });
    }
  }

  resumeBgm(): void {
    if (this.muted || !this.bgmDesired || this.adInProgress || !this.bgmId) return;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {
        // noop
      });
    }
    if (this.audioCtx && this.audioBuffers.has(this.bgmId)) {
      this.startBgmBuffer(this.bgmId);
      return;
    }
    if (this.bgmFallbackAudio) {
      this.bgmFallbackAudio.volume = this.bgmVolume;
      void this.bgmFallbackAudio.play().catch(() => {
        // noop
      });
    }
  }

  duckBgm(factor = 0.35, durationMs = 1100): void {
    if (this.muted || !this.bgmDesired || this.adInProgress) return;
    const safeFactor = clamp(factor, 0.1, 1);
    const safeMs = Math.max(200, Math.min(4000, durationMs));
    const target = clamp(this.bgmVolume * safeFactor, 0, 1);

    if (this.audioCtx && this.bgmGain) {
      try {
        const now = this.audioCtx.currentTime;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
        this.bgmGain.gain.linearRampToValueAtTime(target, now + 0.07);
        this.bgmGain.gain.setValueAtTime(target, now + safeMs / 1000);
        this.bgmGain.gain.linearRampToValueAtTime(this.bgmVolume, now + safeMs / 1000 + 0.22);
      } catch {
        this.bgmGain.gain.value = target;
      }
    }
    if (this.bgmFallbackAudio) {
      this.bgmFallbackAudio.volume = target;
    }
    if (this.bgmDuckTimer !== null) {
      clearTimeout(this.bgmDuckTimer);
    }
    this.bgmDuckTimer = setTimeout(() => {
      this.bgmDuckTimer = null;
      if (!this.muted && this.bgmDesired && !this.adInProgress) {
        if (this.bgmFallbackAudio) {
          this.bgmFallbackAudio.volume = this.bgmVolume;
        }
        if (this.bgmGain && !this.audioCtx) {
          this.bgmGain.gain.value = this.bgmVolume;
        }
      }
    }, safeMs + 260);
  }

  vibrate(kind: 'light' | 'medium' | 'heavy'): void {
    if (this.isNative) {
      const style =
        kind === 'heavy'
          ? ImpactStyle.Heavy
          : kind === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Light;
      void Haptics.impact({ style }).catch(() => {
        // noop
      });
      return;
    }
    try {
      const ms = kind === 'heavy' ? 40 : kind === 'medium' ? 20 : 10;
      navigator.vibrate?.(ms);
    } catch {
      // noop
    }
  }

  showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    if (this.adInProgress) {
      return Promise.resolve({
        status: 'error',
        placement,
        message: 'Ad already showing.',
      });
    }

    if (!this.isNative) {
      return this.showBrowserMockAd(placement);
    }

    if (!this.adMobReady) {
      return Promise.resolve({
        status: 'unavailable',
        placement,
        message: 'AdMob SDK is not ready yet.',
      });
    }

    this.adInProgress = true;
    this.pauseAllAudio();

    return new Promise<RewardedAdResult>((resolve) => {
      let settled = false;
      let earnedReward = false;
      const handles: PluginListenerHandle[] = [];

      const cleanup = () => {
        while (handles.length > 0) {
          const h = handles.pop();
          void h?.remove().catch(() => {
            // noop
          });
        }
      };

      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        this.adInProgress = false;
        this.adPrepared = false;
        cleanup();
        this.resumeBgm();
        void this.prepareNextRewardedAd();
        resolve(result);
      };

      const startFlow = async () => {
        const timeout = new Promise<boolean>((res) =>
          window.setTimeout(() => res(false), AD_LOAD_TIMEOUT_MS),
        );
        const ready = this.adPrepared
          ? true
          : await Promise.race([this.prepareNextRewardedAd(), timeout]);

        if (!ready) {
          finish({
            status: 'unavailable',
            placement,
            message: 'No rewarded ad available right now.',
          });
          return;
        }

        const rewardedHandle = await AdMob.addListener(
          RewardAdPluginEvents.Rewarded,
          () => {
            earnedReward = true;
          },
        );
        const dismissedHandle = await AdMob.addListener(
          RewardAdPluginEvents.Dismissed,
          () => {
            finish({
              status: earnedReward ? 'completed' : 'closed_early',
              placement,
            });
          },
        );
        const failedShowHandle = await AdMob.addListener(
          RewardAdPluginEvents.FailedToShow,
          (err: AdMobError) => {
            finish({
              status: 'error',
              placement,
              message: err?.message ?? 'Failed to show ad.',
            });
          },
        );
        handles.push(rewardedHandle, dismissedHandle, failedShowHandle);

        try {
          await AdMob.showRewardVideoAd({
            adId: this.config.admob.rewardedAdUnitId,
          });
        } catch (err) {
          finish({
            status: 'error',
            placement,
            message: err instanceof Error ? err.message : 'Ad display failed.',
          });
        }
      };

      void startFlow().catch(() => {
        finish({
          status: 'error',
          placement,
          message: 'Ad flow error.',
        });
      });
    });
  }

  private showBrowserMockAd(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    this.adInProgress = true;
    this.pauseAllAudio();
    const isId = this.localeHint === 'id';
    const label = formatPlacementLabel(placement, this.localeHint);

    return new Promise<RewardedAdResult>((resolve) => {
      const overlay = document.createElement('div');
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(16,10,6,0.86);font-family:system-ui,sans-serif;padding:20px;';

      const card = document.createElement('div');
      card.style.cssText =
        'width:min(320px,92vw);border-radius:20px;padding:22px;background:#2C180E;border:2px solid #F6B93B;color:#FFF5E3;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.6);';

      const heading = document.createElement('div');
      heading.textContent = isId ? 'PRATINJAU IKLAN ADMOB' : 'ADMOB REWARDED PREVIEW';
      heading.style.cssText = 'font-size:11px;font-weight:800;letter-spacing:0.1em;color:#FFD166;margin-bottom:8px;';

      const title = document.createElement('div');
      title.textContent = label;
      title.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:14px;';

      const status = document.createElement('div');
      status.style.cssText = 'font-size:13px;color:#FDE68A;margin-bottom:16px;';

      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.textContent = isId ? 'Tutup Cepat (Tanpa Hadiah)' : 'Skip Early (No Reward)';
      skipBtn.style.cssText =
        'padding:10px 14px;border-radius:12px;border:1px solid #EF4444;background:rgba(239,68,68,0.18);color:#FECACA;font-weight:700;cursor:pointer;';

      card.append(heading, title, status, skipBtn);
      overlay.append(card);
      document.body.append(overlay);

      let settled = false;
      const done = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        window.clearInterval(interval);
        overlay.remove();
        this.adInProgress = false;
        this.resumeBgm();
        resolve(result);
      };

      const startMs = Date.now();
      const updateText = () => {
        const rem = Math.max(0, Math.ceil((MOCK_AD_DURATION_MS - (Date.now() - startMs)) / 1000));
        status.textContent = isId ? `Selesai dalam ${rem}d...` : `Reward unlocks in ${rem}s...`;
        if (Date.now() - startMs >= MOCK_AD_DURATION_MS) {
          done({ status: 'completed', placement });
        }
      };
      updateText();
      const interval = window.setInterval(updateText, 200);
      skipBtn.addEventListener('click', () => done({ status: 'closed_early', placement }));
    });
  }

  checkRevisitMissionReward(): Promise<RevisitRewardInfo> {
    return Promise.resolve({ canReceiveReward: false });
  }

  reportMissionRewardGranted(): void {
    // Not applicable on Android Play Store
  }

  async shareScore(payload: SharePayload): Promise<ShareResult> {
    if (this.isNative) {
      try {
        await Share.share({
          title: this.config.appName,
          text: payload.title,
          url: this.config.playStoreUrl,
          dialogTitle: this.config.appName,
        });
        return { ok: true };
      } catch {
        return { ok: false, message: 'Share cancelled.' };
      }
    }

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: this.config.appName,
          text: payload.title,
          url: this.config.playStoreUrl,
        });
        return { ok: true };
      } catch {
        return { ok: false, message: 'Share cancelled.' };
      }
    }

    return { ok: true, simulated: true, message: 'Share preview sent.' };
  }

  async shareImage(canvas: PlatformCanvas, payload: SharePayload): Promise<ShareResult> {
    try {
      const htmlCanvas = canvas as unknown as HTMLCanvasElement;
      if (
        typeof htmlCanvas?.toBlob === 'function' &&
        typeof File !== 'undefined' &&
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        typeof navigator.share === 'function'
      ) {
        const blob = await new Promise<Blob | null>((resolve) =>
          htmlCanvas.toBlob((b) => resolve(b), 'image/png'),
        );
        if (blob) {
          const file = new File([blob], 'batagor-slayer-card.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: this.config.appName,
              text: payload.title,
            });
            return { ok: true };
          }
        }
      }
    } catch {
      // Fallback to text/URL share below
    }
    return this.shareScore(payload);
  }

  async submitLeaderboardScore(leaderboardId: LeaderboardId, score: number): Promise<void> {
    if (!this.isNative || !this.config.gpgs?.enabled) return;
    const nativeId = this.config.gpgs.leaderboards[leaderboardId];
    if (!nativeId || nativeId.startsWith('REPLACE_')) return;
    try {
      await GpgsNative.submitScore({ leaderboardId: nativeId, score: Math.max(0, Math.floor(score)) });
    } catch {
      // Ignore silently when offline or unconfigured
    }
  }

  async unlockAchievement(achievementId: AchievementId): Promise<void> {
    if (!this.isNative || !this.config.gpgs?.enabled) return;
    const nativeId = this.config.gpgs.achievements[achievementId];
    if (!nativeId || nativeId.startsWith('REPLACE_')) return;
    try {
      await GpgsNative.unlockAchievement({ achievementId: nativeId });
    } catch {
      // Ignore silently when offline or unconfigured
    }
  }

  async showLeaderboards(): Promise<boolean> {
    if (!this.isNative || !this.config.gpgs?.enabled) return false;
    try {
      const res = await GpgsNative.showLeaderboards();
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }

  async showAchievements(): Promise<boolean> {
    if (!this.isNative || !this.config.gpgs?.enabled) return false;
    try {
      const res = await GpgsNative.showAchievements();
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }

  getGpgsStatus(): GpgsStatus {
    return {
      supported: this.isNative,
      configured: Boolean(
        this.config.gpgs?.enabled &&
          this.config.gpgs.appId &&
          !this.config.gpgs.appId.startsWith('0000'),
      ),
      signedIn: this.gpgsStatus.signedIn,
      playerName: this.gpgsStatus.playerName,
    };
  }

  reportReady(): void {
    // Not applicable on Android Play Store
  }

  loadSubpackage(): Promise<boolean> {
    return Promise.resolve(true);
  }

  resolveAssetUrl(path: string): string {
    return path;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.safeAreaSettleTimer !== null) {
      window.clearTimeout(this.safeAreaSettleTimer);
      this.safeAreaSettleTimer = null;
    }
    this.pauseAllAudio();

    this.canvasEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvasEl.removeEventListener('pointermove', this.handlePointerMove);
    this.canvasEl.removeEventListener('pointerup', this.handlePointerUp);
    this.canvasEl.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvasEl.removeEventListener('touchstart', this.handleTouchStartFallback);
    this.canvasEl.removeEventListener('touchmove', this.handleTouchMoveFallback);
    this.canvasEl.removeEventListener('touchend', this.handleTouchEndFallback);
    this.canvasEl.removeEventListener('touchcancel', this.handleTouchCancelFallback);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('resize', this.handleWindowResize);
    window.visualViewport?.removeEventListener('resize', this.handleWindowResize);
    screen.orientation?.removeEventListener?.('change', this.handleWindowResize);
    this.resizeObserver?.disconnect();

    while (this.nativeListeners.length > 0) {
      const h = this.nativeListeners.pop();
      void h?.remove().catch(() => {
        // noop
      });
    }

    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {
        // noop
      });
      this.audioCtx = null;
    }
  }
}

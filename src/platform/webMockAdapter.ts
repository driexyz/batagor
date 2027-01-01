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
  type RevisitRewardScene,
  type SharePayload,
  type ShareResult,
  type SystemMetrics,
  type TikTokConfig,
  type TouchPoint,
} from '../types/contracts';

const MAX_DPR = 2.0;
const CAPSULE_CLEARANCE_RIGHT = 118;
const CAPSULE_CLEARANCE_BOTTOM = 76;
const MOCK_AD_DURATION_MS = 2000;
const READY_SCENE_ID = 9999;

export interface BatagorQADebug {
  ready: boolean;
  lastSceneId: number | null;
  revisitReportsCount: number;
  lastShare: SharePayload | null;
}

declare global {
  interface Window {
    __BATAGOR_QA__?: BatagorQADebug;
  }
}

interface AudioEntry {
  src: string;
  loop: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function detectWebLocale(): Locale {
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
        return 'Koin 2x Lipat';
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
      return '2x Run Coins';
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

export class WebMockPlatformAdapter implements PlatformAdapter {
  readonly kind = 'web' as const;
  readonly canvas: PlatformCanvas;

  private readonly canvasEl: HTMLCanvasElement;
  private readonly localeHint: Locale;
  private readonly revisitQueue: RevisitRewardInfo[] = [];

  private readonly touchStartListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchMoveListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchEndListeners = new Set<(pt: TouchPoint) => void>();
  private readonly touchCancelListeners = new Set<(pt: TouchPoint) => void>();

  private readonly showListeners = new Set<() => void>();
  private readonly hideListeners = new Set<() => void>();

  private readonly activePointers = new Set<number>();
  private readonly audioEntries = new Map<AudioId, AudioEntry>();
  private readonly sfxPool: HTMLAudioElement[] = [];
  private sfxCursor = 0;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmId: AudioId | null = null;
  private bgmDesired = false;
  private bgmVolume = 0.4;
  private bgmDuckTimer: ReturnType<typeof setTimeout> | null = null;
  private muted = false;
  private audioUnlocked = false;

  private cssWidth = LOGICAL_WIDTH;
  private cssHeight = LOGICAL_HEIGHT;
  private rectLeft = 0;
  private rectTop = 0;
  private dpr = 1;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private cachedMetrics: SystemMetrics;

  private readyReported = false;
  private adModalOpen = false;
  private toastTimer: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly qaState: BatagorQADebug;

  private readonly handlePointerDown = (e: PointerEvent): void => {
    this.unlockAudio();
    this.activePointers.add(e.pointerId);
    try {
      this.canvasEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without capture support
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

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.pauseAllAudio();
      this.hideListeners.forEach((cb) => cb());
    } else {
      if (!this.adModalOpen) {
        this.resumeBgm();
      }
      this.showListeners.forEach((cb) => cb());
    }
  };

  private readonly handleWindowResize = (): void => {
    this.updateCanvasSize();
  };

  private readonly handleMouseDown = (e: MouseEvent): void => {
    this.unlockAudio();
    this.activePointers.add(1);
    const pt = this.clientToGamePoint(e.clientX, e.clientY, 1);
    this.touchStartListeners.forEach((cb) => cb(pt));
  };

  private readonly handleMouseMove = (e: MouseEvent): void => {
    if (!this.activePointers.has(1)) return;
    const pt = this.clientToGamePoint(e.clientX, e.clientY, 1);
    this.touchMoveListeners.forEach((cb) => cb(pt));
  };

  private readonly handleMouseUp = (e: MouseEvent): void => {
    if (!this.activePointers.has(1)) return;
    this.activePointers.delete(1);
    const pt = this.clientToGamePoint(e.clientX, e.clientY, 1);
    this.touchEndListeners.forEach((cb) => cb(pt));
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

  constructor(canvasId = 'game-canvas', _config?: TikTokConfig) {
    const cleanId = canvasId.startsWith('#') ? canvasId.slice(1) : canvasId;
    const el = document.getElementById(cleanId);
    if (!(el instanceof HTMLCanvasElement)) {
      throw new Error(`Canvas element #${cleanId} not found.`);
    }

    this.canvasEl = el;
    this.canvas = el;
    this.localeHint = detectWebLocale();

    this.qaState = {
      ready: false,
      lastSceneId: null,
      revisitReportsCount: 0,
      lastShare: null,
    };
    window.__BATAGOR_QA__ = this.qaState;

    this.cachedMetrics = {
      windowWidth: this.cssWidth,
      windowHeight: this.cssHeight,
      pixelRatio: this.dpr,
      safeArea: { top: 0, bottom: 0, left: 0, right: 0 },
      capsuleClearanceRight: CAPSULE_CLEARANCE_RIGHT,
      capsuleClearanceBottom: CAPSULE_CLEARANCE_BOTTOM,
      localeHint: this.localeHint,
      platformName: 'web',
    };

    this.updateCanvasSize();
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.load('700 24px "BatagorDisplay"').catch(() => {
        // Fallback font stack stays active
      });
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(this.canvasEl);
    }
    window.addEventListener('resize', this.handleWindowResize);

    if (typeof window.PointerEvent !== 'undefined') {
      this.canvasEl.addEventListener('pointerdown', this.handlePointerDown);
      window.addEventListener('pointermove', this.handlePointerMove);
      window.addEventListener('pointerup', this.handlePointerUp);
      window.addEventListener('pointercancel', this.handlePointerCancel);
    } else {
      this.canvasEl.addEventListener('mousedown', this.handleMouseDown);
      window.addEventListener('mousemove', this.handleMouseMove);
      window.addEventListener('mouseup', this.handleMouseUp);
      this.canvasEl.addEventListener('touchstart', this.handleTouchStartFallback, { passive: false });
      this.canvasEl.addEventListener('touchmove', this.handleTouchMoveFallback, { passive: false });
      this.canvasEl.addEventListener('touchend', this.handleTouchEndFallback);
      this.canvasEl.addEventListener('touchcancel', this.handleTouchCancelFallback);
    }

    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    for (let i = 0; i < 4; i += 1) {
      const audio = new Audio();
      audio.preload = 'auto';
      this.sfxPool.push(audio);
    }
  }

  private updateCanvasSize(): void {
    const rect = this.canvasEl.getBoundingClientRect();
    this.rectLeft = rect.left;
    this.rectTop = rect.top;
    this.cssWidth = Math.max(1, rect.width || LOGICAL_WIDTH);
    this.cssHeight = Math.max(1, rect.height || LOGICAL_HEIGHT);
    this.dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    const targetW = Math.round(this.cssWidth * this.dpr);
    const targetH = Math.round(this.cssHeight * this.dpr);
    if (this.canvasEl.width !== targetW || this.canvasEl.height !== targetH) {
      this.canvasEl.width = targetW;
      this.canvasEl.height = targetH;
    }

    this.scale = Math.min(this.cssWidth / LOGICAL_WIDTH, this.cssHeight / LOGICAL_HEIGHT) || 1;
    this.offsetX = (this.cssWidth - LOGICAL_WIDTH * this.scale) / 2;
    this.offsetY = (this.cssHeight - LOGICAL_HEIGHT * this.scale) / 2;

    const bleedLeft = -this.offsetX / this.scale;
    const bleedTop = -this.offsetY / this.scale;
    const bleedWidth = this.cssWidth / this.scale;
    const bleedHeight = this.cssHeight / this.scale;

    this.cachedMetrics = {
      windowWidth: this.cssWidth,
      windowHeight: this.cssHeight,
      pixelRatio: this.dpr,
      safeArea: { top: 0, bottom: 0, left: 0, right: 0 },
      screenSafeInset: { top: 0, bottom: 0, left: 0, right: 0 },
      bleed: {
        left: bleedLeft,
        top: bleedTop,
        right: bleedLeft + bleedWidth,
        bottom: bleedTop + bleedHeight,
        width: bleedWidth,
        height: bleedHeight,
      },
      capsuleClearanceRight: CAPSULE_CLEARANCE_RIGHT,
      capsuleClearanceBottom: CAPSULE_CLEARANCE_BOTTOM,
      localeHint: this.localeHint,
      platformName: 'web',
    };
  }

  private clientToGamePoint(clientX: number, clientY: number, id: number): TouchPoint {
    const localX = clientX - this.rectLeft;
    const localY = clientY - this.rectTop;
    const bleed = this.cachedMetrics.bleed;
    const minX = bleed ? bleed.left : 0;
    const maxX = bleed ? bleed.right : LOGICAL_WIDTH;
    const minY = bleed ? bleed.top : 0;
    const maxY = bleed ? bleed.bottom : LOGICAL_HEIGHT;
    return {
      id,
      x: clamp((localX - this.offsetX) / this.scale, minX, maxX),
      y: clamp((localY - this.offsetY) / this.scale, minY, maxY),
    };
  }

  private unlockAudio(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    if (this.bgmDesired && !this.muted && this.bgmAudio) {
      void this.bgmAudio.play().catch(() => {
        // Ignore browser autoplay rejection or missing media file in early dev
      });
    }
  }

  enqueueMockRevisit(scene: RevisitRewardScene): void {
    this.revisitQueue.push({
      canReceiveReward: true,
      rewardScene: scene,
      scene: scene === 'REVISIT_EDUCATION' ? 'sidebar' : 'desktop',
    });
  }

  clearMockRevisitQueue(): void {
    this.revisitQueue.length = 0;
  }

  getRevisitReportsCount(): number {
    return this.qaState.revisitReportsCount;
  }

  getSystemMetrics(): SystemMetrics {
    return this.cachedMetrics;
  }

  createImage(): PlatformImage {
    // Must return the real HTMLImageElement so CanvasRenderingContext2D.drawImage() accepts it natively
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
      // Ignore storage quota or private browsing errors
    }
  }

  preloadAudio(id: AudioId, src: string, loop = false): void {
    this.audioEntries.set(id, { src, loop });
    if (loop) {
      if (!this.bgmAudio) {
        this.bgmAudio = new Audio();
        this.bgmAudio.loop = true;
        this.bgmAudio.preload = 'auto';
      }
      if (!this.bgmId) {
        this.bgmId = id;
        this.bgmAudio.src = src;
      }
    }
  }

  playAudio(id: AudioId, volume = 1): void {
    const entry = this.audioEntries.get(id);
    if (!entry) return;
    const clampedVol = clamp(volume, 0, 1);

    if (entry.loop) {
      this.bgmId = id;
      this.bgmVolume = clampedVol;
      this.bgmDesired = true;
      if (this.muted) return;
      if (!this.bgmAudio) {
        this.bgmAudio = new Audio();
        this.bgmAudio.loop = true;
      }
      if (this.bgmAudio.getAttribute('data-src') !== entry.src) {
        this.bgmAudio.src = entry.src;
        this.bgmAudio.setAttribute('data-src', entry.src);
      }
      this.bgmAudio.volume = clampedVol;
      if (this.audioUnlocked) {
        void this.bgmAudio.play().catch(() => {
          // Ignore autoplay block or missing asset
        });
      }
      return;
    }

    if (this.muted || !this.audioUnlocked) return;
    const voice = this.sfxPool[this.sfxCursor];
    this.sfxCursor = (this.sfxCursor + 1) % this.sfxPool.length;
    try {
      voice.pause();
      if (voice.getAttribute('data-src') !== entry.src) {
        voice.src = entry.src;
        voice.setAttribute('data-src', entry.src);
      }
      voice.currentTime = 0;
      voice.volume = clampedVol;
      void voice.play().catch(() => {
        // Ignore missing/unplayable asset in preview
      });
    } catch {
      // noop
    }
  }

  stopAudio(id: AudioId): void {
    if (id === this.bgmId && this.bgmAudio) {
      this.bgmDesired = false;
      this.bgmAudio.pause();
      try {
        this.bgmAudio.currentTime = 0;
      } catch {
        // noop
      }
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.pauseAllAudio();
    } else if (this.bgmDesired) {
      this.resumeBgm();
    }
  }

  pauseAllAudio(): void {
    if (this.bgmDuckTimer !== null) {
      clearTimeout(this.bgmDuckTimer);
      this.bgmDuckTimer = null;
    }
    this.bgmAudio?.pause();
    for (let i = 0; i < this.sfxPool.length; i += 1) {
      this.sfxPool[i].pause();
    }
  }

  resumeBgm(): void {
    if (this.muted || !this.bgmDesired || !this.bgmAudio || !this.audioUnlocked) return;
    this.bgmAudio.volume = this.bgmVolume;
    void this.bgmAudio.play().catch(() => {
      // noop
    });
  }

  duckBgm(factor = 0.35, durationMs = 1100): void {
    if (this.muted || !this.bgmAudio || !this.bgmDesired || !this.audioUnlocked) return;
    const safeFactor = clamp(factor, 0.1, 1);
    const safeMs = Math.max(200, Math.min(4000, durationMs));
    this.bgmAudio.volume = clamp(this.bgmVolume * safeFactor, 0, 1);
    if (this.bgmDuckTimer !== null) {
      clearTimeout(this.bgmDuckTimer);
    }
    this.bgmDuckTimer = setTimeout(() => {
      this.bgmDuckTimer = null;
      if (!this.muted && this.bgmAudio && this.bgmDesired && !this.adModalOpen) {
        this.bgmAudio.volume = this.bgmVolume;
      }
    }, safeMs);
  }

  vibrate(kind: 'light' | 'medium' | 'heavy'): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ms = kind === 'heavy' ? 40 : kind === 'medium' ? 20 : 10;
      try {
        navigator.vibrate(ms);
      } catch {
        // noop
      }
    }
  }

  showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    if (this.adModalOpen) {
      return Promise.resolve({
        status: 'error',
        placement,
        message: 'Simulated ad already open.',
      });
    }

    this.adModalOpen = true;
    this.pauseAllAudio();

    return new Promise<RewardedAdResult>((resolve) => {
      let settled = false;
      const startTime = Date.now();
      const overlay = document.createElement('div');
      overlay.id = 'batagor-mock-ad-overlay';
      overlay.setAttribute(
        'style',
        [
          'position:fixed',
          'inset:0',
          'z-index:9999',
          'display:flex',
          'align-items:center',
          'justify-content:center',
          'background:rgba(12,9,11,0.82)',
          'backdrop-filter:blur(6px)',
          'font-family:system-ui,-apple-system,sans-serif',
          'color:#fff7e8',
        ].join(';'),
      );

      const card = document.createElement('div');
      card.setAttribute(
        'style',
        [
          'width:min(320px,88vw)',
          'background:linear-gradient(160deg,#2d1d14 0%,#1a1312 100%)',
          'border:1px solid rgba(255,196,92,0.4)',
          'border-radius:18px',
          'padding:20px',
          'box-shadow:0 20px 50px rgba(0,0,0,0.55)',
          'text-align:center',
        ].join(';'),
      );

      const badge = document.createElement('div');
      badge.textContent =
        this.localeHint === 'id' ? 'SIMULASI IKLAN REWARD TIKTOK' : 'MOCK TIKTOK REWARDED AD';
      badge.setAttribute(
        'style',
        'font-size:11px;letter-spacing:0.12em;font-weight:700;color:#ffc857;margin-bottom:8px;',
      );

      const title = document.createElement('div');
      title.textContent = formatPlacementLabel(placement, this.localeHint);
      title.setAttribute('style', 'font-size:19px;font-weight:800;margin-bottom:14px;');

      const track = document.createElement('div');
      track.setAttribute(
        'style',
        'width:100%;height:10px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;margin-bottom:10px;',
      );

      const bar = document.createElement('div');
      bar.setAttribute(
        'style',
        'width:0%;height:100%;border-radius:999px;background:linear-gradient(90deg,#f59e0b,#ffd166);transition:width 0.05s linear;',
      );
      track.appendChild(bar);

      const timerLabel = document.createElement('div');
      timerLabel.textContent = '2.0s';
      timerLabel.setAttribute('style', 'font-size:13px;color:#e5d3b3;margin-bottom:16px;');

      const actions = document.createElement('div');
      actions.setAttribute('style', 'display:flex;gap:10px;justify-content:center;');

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = this.localeHint === 'id' ? 'Tutup Awal' : 'Close Early';
      closeBtn.setAttribute(
        'style',
        'flex:1;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:#332826;color:#f4e8d8;font-weight:600;cursor:pointer;',
      );

      const claimBtn = document.createElement('button');
      claimBtn.type = 'button';
      claimBtn.disabled = true;
      claimBtn.textContent = this.localeHint === 'id' ? 'Ambil Hadiah' : 'Claim Reward';
      claimBtn.setAttribute(
        'style',
        'flex:1;padding:10px 12px;border-radius:10px;border:none;background:#594a3c;color:#b8a790;font-weight:800;cursor:not-allowed;',
      );

      actions.appendChild(closeBtn);
      actions.appendChild(claimBtn);
      card.appendChild(badge);
      card.appendChild(title);
      card.appendChild(track);
      card.appendChild(timerLabel);
      card.appendChild(actions);
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      const intervalId = window.setInterval(() => {
        const elapsed = Date.now() - startTime;
        const pct = clamp(elapsed / MOCK_AD_DURATION_MS, 0, 1);
        const remaining = Math.max(0, (MOCK_AD_DURATION_MS - elapsed) / 1000);
        bar.style.width = `${Math.round(pct * 100)}%`;
        timerLabel.textContent =
          pct >= 1
            ? this.localeHint === 'id'
              ? 'Selesai! Siap klaim.'
              : 'Ready to claim!'
            : `${remaining.toFixed(1)}s`;
        if (pct >= 1) {
          window.clearInterval(intervalId);
          claimBtn.disabled = false;
          claimBtn.style.background = 'linear-gradient(180deg,#ffc857,#f59e0b)';
          claimBtn.style.color = '#241409';
          claimBtn.style.cursor = 'pointer';
        }
      }, 50);

      const finish = (result: RewardedAdResult): void => {
        if (settled) return;
        settled = true;
        window.clearInterval(intervalId);
        overlay.remove();
        this.adModalOpen = false;
        this.resumeBgm();
        resolve(result);
      };

      closeBtn.addEventListener('click', () => {
        finish({ status: 'closed_early', placement });
      });

      claimBtn.addEventListener('click', () => {
        if (claimBtn.disabled) return;
        finish({ status: 'completed', placement });
      });
    });
  }

  checkRevisitMissionReward(): Promise<RevisitRewardInfo> {
    const next = this.revisitQueue.shift();
    if (!next) {
      return Promise.resolve({ canReceiveReward: false });
    }
    return Promise.resolve(next);
  }

  reportMissionRewardGranted(): void {
    this.qaState.revisitReportsCount += 1;
    console.info('[WebMock] reportMissionRewardGranted', {
      revisitReportsCount: this.qaState.revisitReportsCount,
    });
  }

  async shareScore(payload: SharePayload): Promise<ShareResult> {
    this.qaState.lastShare = payload;
    const shareText = `${payload.title} (${payload.mode.toUpperCase()}: ${payload.score})`;
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    const message = copied
      ? this.localeHint === 'id'
        ? 'Skor disalin ke clipboard!'
        : 'Score copied to clipboard!'
      : this.localeHint === 'id'
        ? 'Simulasi bagikan berhasil!'
        : 'Share simulated!';

    this.showToast(message);
    console.info('[WebMock] shareScore', payload);
    return { ok: true, simulated: true, message };
  }

  async shareImage(canvas: PlatformCanvas, payload: SharePayload): Promise<ShareResult> {
    this.qaState.lastShare = payload;
    try {
      const htmlCanvas = canvas as unknown as HTMLCanvasElement;
      if (typeof htmlCanvas?.toBlob === 'function') {
        const blob = await new Promise<Blob | null>((resolve) =>
          htmlCanvas.toBlob((b) => resolve(b), 'image/png'),
        );
        if (blob) {
          if (
            typeof File !== 'undefined' &&
            typeof navigator !== 'undefined' &&
            typeof navigator.canShare === 'function' &&
            typeof navigator.share === 'function'
          ) {
            const file = new File([blob], 'batagor-share-card.png', { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                files: [file],
                title: payload.title,
                text: payload.title,
              });
              return { ok: true };
            }
          }
          // Desktop / non-file-share fallback: download PNG + toast
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'batagor-share-card.png';
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              await navigator.clipboard.writeText(payload.title);
            }
          } catch {
            // Clipboard optional
          }
          const msg =
            this.localeHint === 'id'
              ? 'Kartu pamer disimpan (PNG)!'
              : 'Share card saved (PNG)!';
          this.showToast(msg);
          return { ok: true, simulated: true, message: msg };
        }
      }
    } catch {
      // Fallback below
    }
    return this.shareScore(payload);
  }

  reportReady(): void {
    if (this.readyReported) return;
    this.readyReported = true;
    this.qaState.ready = true;
    this.qaState.lastSceneId = READY_SCENE_ID;
    console.info('[WebMock] reportScene', { sceneId: READY_SCENE_ID });
  }

  loadSubpackage(): Promise<boolean> {
    return Promise.resolve(true);
  }

  resolveAssetUrl(path: string): string {
    return path;
  }

  private showToast(message: string): void {
    const existing = document.getElementById('batagor-mock-toast');
    existing?.remove();
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }

    const toast = document.createElement('div');
    toast.id = 'batagor-mock-toast';
    toast.textContent = message;
    toast.setAttribute(
      'style',
      [
        'position:fixed',
        'bottom:22px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:9998',
        'background:rgba(32,22,16,0.94)',
        'border:1px solid rgba(255,200,87,0.55)',
        'color:#fff4dc',
        'padding:10px 16px',
        'border-radius:999px',
        'font:600 13px/1.2 system-ui,-apple-system,sans-serif',
        'box-shadow:0 10px 26px rgba(0,0,0,0.4)',
        'pointer-events:none',
      ].join(';'),
    );
    document.body.appendChild(toast);

    this.toastTimer = window.setTimeout(() => {
      toast.remove();
      this.toastTimer = null;
    }, 2200);
  }

  getViewportTransform(): { scale: number; offsetX: number; offsetY: number; dpr: number } {
    return {
      scale: this.scale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
      dpr: this.dpr,
    };
  }

  dispose(): void {
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleWindowResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.pauseAllAudio();
  }
}

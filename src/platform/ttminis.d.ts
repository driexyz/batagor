export interface TTCanvas {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D | null;
}

export interface TTImage {
  src: string;
  width: number;
  height: number;
  onload: (() => void) | null;
  onerror: ((err?: unknown) => void) | null;
}

export interface TTInnerAudioContext {
  src: string;
  loop: boolean;
  volume: number;
  autoplay?: boolean;
  paused?: boolean;
  currentTime?: number;
  duration?: number;
  play(): void;
  pause(): void;
  stop(): void;
  seek?(position: number): void;
  destroy?(): void;
  onError?(cb: (err?: { errMsg?: string; errCode?: number }) => void): void;
  offError?(cb: (err?: { errMsg?: string; errCode?: number }) => void): void;
}

export interface TTSafeArea {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  width?: number;
  height?: number;
}

export interface TTSystemInfo {
  windowWidth: number;
  windowHeight: number;
  pixelRatio?: number;
  statusBarHeight?: number;
  safeArea?: TTSafeArea;
  language?: string;
  platform?: string;
  SDKVersion?: string;
  version?: string;
}

export interface TTTouch {
  identifier?: number;
  clientX?: number;
  clientY?: number;
  pageX?: number;
  pageY?: number;
  x?: number;
  y?: number;
}

export interface TTTouchEvent {
  touches?: TTTouch[];
  changedTouches?: TTTouch[];
  timeStamp?: number;
}

export interface TTRewardedVideoAdCloseRes {
  isEnded?: boolean;
}

export interface TTRewardedVideoAdError {
  errMsg?: string;
  errCode?: number;
}

export interface TTRewardedVideoAd {
  load(): Promise<void>;
  show(): Promise<void>;
  onClose(cb: (res?: TTRewardedVideoAdCloseRes) => void): void;
  offClose(cb: (res?: TTRewardedVideoAdCloseRes) => void): void;
  onError(cb: (err?: TTRewardedVideoAdError) => void): void;
  offError(cb: (err?: TTRewardedVideoAdError) => void): void;
  destroy?(): void;
}

export interface TTRevisitMissionRewardRes {
  canReceiveReward?: boolean;
  rewardScene?: string;
  scene?: string;
  errMsg?: string;
}

export interface TTRevisitMissionRewardOptions {
  success?: (res: TTRevisitMissionRewardRes) => void;
  fail?: (err?: unknown) => void;
  complete?: () => void;
}

export interface TTReportMissionRewardOptions {
  success?: (res?: unknown) => void;
  fail?: (err?: unknown) => void;
  complete?: () => void;
}

export interface TTShareAppMessageOptions {
  title?: string;
  query?: string;
  imageUrl?: string;
  success?: (res?: unknown) => void;
  fail?: (err?: unknown) => void;
  complete?: () => void;
}

export interface TTVibrateShortOptions {
  type?: 'light' | 'medium' | 'heavy';
  success?: () => void;
  fail?: () => void;
  complete?: () => void;
}

export interface TTVibrateLongOptions {
  success?: () => void;
  fail?: () => void;
  complete?: () => void;
}

export interface TTReportSceneOptions {
  sceneId: number;
  costTime?: number;
  dimension?: Record<string, string>;
  metric?: Record<string, string>;
  success?: () => void;
  fail?: (err?: unknown) => void;
  complete?: () => void;
}

export interface TTMenuButtonRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

export interface TTLaunchOptions {
  scene?: number | string;
  query?: Record<string, string>;
  referrerInfo?: Record<string, unknown>;
}

export interface TTLoadSubpackageTask {
  onProgressUpdate?(cb: (res: { progress: number; totalBytesWritten?: number; totalBytesExpectedToWrite?: number }) => void): void;
}

export interface TTLoadSubpackageOptions {
  name: string;
  success?: () => void;
  fail?: (err?: unknown) => void;
  complete?: () => void;
}

export interface TTGameAPI {
  createCanvas(): TTCanvas;
  createImage(): TTImage;
  createInnerAudioContext(): TTInnerAudioContext;
  getSystemInfoSync(): TTSystemInfo;
  getMenuButtonBoundingClientRect?(): TTMenuButtonRect;
  onWindowResize?(cb: (res?: { windowWidth?: number; windowHeight?: number }) => void): void;
  offWindowResize?(cb: (res?: { windowWidth?: number; windowHeight?: number }) => void): void;
  loadFont?(path: string): string | null;
  loadSubpackage?(opts: TTLoadSubpackageOptions): TTLoadSubpackageTask | void;

  onTouchStart(cb: (event: TTTouchEvent) => void): void;
  onTouchMove(cb: (event: TTTouchEvent) => void): void;
  onTouchEnd(cb: (event: TTTouchEvent) => void): void;
  onTouchCancel(cb: (event: TTTouchEvent) => void): void;
  offTouchStart?(cb: (event: TTTouchEvent) => void): void;
  offTouchMove?(cb: (event: TTTouchEvent) => void): void;
  offTouchEnd?(cb: (event: TTTouchEvent) => void): void;
  offTouchCancel?(cb: (event: TTTouchEvent) => void): void;

  onShow(cb: (res?: TTLaunchOptions) => void): void;
  onHide(cb: () => void): void;
  offShow?(cb: (res?: TTLaunchOptions) => void): void;
  offHide?(cb: () => void): void;

  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;

  createRewardedVideoAd(options: { adUnitId: string }): TTRewardedVideoAd;

  getRevisitMissionReward(options: TTRevisitMissionRewardOptions): void;
  reportMissionRewardGranted(options?: TTReportMissionRewardOptions): void;

  shareAppMessage(options: TTShareAppMessageOptions): void;
  vibrateShort(options?: TTVibrateShortOptions): void;
  vibrateLong(options?: TTVibrateLongOptions): void;
  reportScene(options: TTReportSceneOptions): void;
  canIUse(schema: string): boolean;
  getLaunchOptionsSync(): TTLaunchOptions;
}

export interface TTMinisNamespace {
  game?: TTGameAPI;
}

declare global {
  var TTMinis: TTMinisNamespace | undefined;
  var tt: TTGameAPI | undefined;
}

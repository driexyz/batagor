export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 960;

export type GameMode = 'classic' | 'arcade' | 'saga' | 'shift';

export type GameScreen =
  | 'TITLE'
  | 'SAGA_MAP'
  | 'DAILY_CHECKIN'
  | 'DAILY_MISSIONS'
  | 'DAILY_CHALLENGE'
  | 'LIGA_JURAGAN'
  | 'STAGE_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'REVIVE_PROMPT'
  | 'PLATING_OUTRO'
  | 'GAME_OVER'
  | 'SHOP';

export type Locale = 'en' | 'id';

export type RegionId = 'bandung' | 'jabar' | 'jateng' | 'jatim';

export type SagaProvinceTabId = 'bdg' | 'jbr' | 'jtg' | 'jtm' | 'nsr';

export type SagaDifficulty = 'normal' | 'pedas';

export type SubpackageId = 'jbr' | 'jtg' | 'jtm';

export type AchievementId =
  | 'master_cibadak'
  | 'sultan_gedung_sate'
  | 'anti_tutung'
  | 'juragan_tur_bandung'
  | 'raja_pedas'
  | 'gunung_everest'
  | 'kelana_jateng'
  | 'kelana_jatim'
  | 'shift_pemula'
  | 'shift_master'
  | 'penantang_sejati'
  | 'kolektor_meja_saji';

export type TitleBadgeId =
  | 'juragan_tur'
  | 'golden_crown'
  | 'sultan_pedas'
  | 'stempel_emas'
  | 'kolektor_resep'
  | 'kelana_jabar'
  | 'kelana_jateng'
  | 'kelana_jatim'
  | 'juragan_malam';

export type LeaderboardId =
  | 'classic_high_score'
  | 'arcade_high_score'
  | 'shift_malam_orders';

export type SlapstickAnimalId = 'cicak' | 'kecoa';

export type SlicedComedyEntityId =
  | 'pesawat_kertas'
  | 'garpu_somay'
  | 'telor_mentah'
  | 'sendal_jepit';

export type ComedyEntityId = SlapstickAnimalId | SlicedComedyEntityId;

export type EntityId =
  | 'batagor_tahu'
  | 'siomay_goreng'
  | 'pangsit_goreng'
  | 'telur_batagor'
  | 'kentang_goreng'
  | 'jeruk_limau'
  | 'batagor_emas'
  | 'cireng'
  | 'gehu_jeletot'
  | 'odading'
  | 'bala_bala'
  | 'cimol_meletus'
  | 'batagor_kuah'
  | 'nanas_madu'
  | 'udang_pesisir'
  | 'kerupuk_seblak'
  | 'kupat_tahu'
  | 'lumpia_semarang'
  | 'bakpia_pathok'
  | 'tempe_mendoan'
  | 'sosis_solo'
  | 'ote_ote'
  | 'sempol_malang'
  | 'tahu_walik'
  | 'brem_madiun'
  | 'cabai_bomb'
  | 'batagor_gosong'
  | 'pare_pahit'
  | ComedyEntityId;

export type SliceableEntityId =
  | 'batagor_tahu'
  | 'siomay_goreng'
  | 'pangsit_goreng'
  | 'telur_batagor'
  | 'kentang_goreng'
  | 'jeruk_limau'
  | 'batagor_emas'
  | 'cireng'
  | 'gehu_jeletot'
  | 'odading'
  | 'bala_bala'
  | 'cimol_meletus'
  | 'batagor_kuah'
  | 'nanas_madu'
  | 'udang_pesisir'
  | 'kerupuk_seblak'
  | 'kupat_tahu'
  | 'lumpia_semarang'
  | 'bakpia_pathok'
  | 'tempe_mendoan'
  | 'sosis_solo'
  | 'ote_ote'
  | 'sempol_malang'
  | 'tahu_walik'
  | 'brem_madiun';

export type HalvedEntityId = SliceableEntityId | SlicedComedyEntityId;

export type PlatableEntityId = SliceableEntityId | ComedyEntityId;

export type BladeId =
  | 'pisau_dapur'
  | 'golok_sunda'
  | 'sodet_wajan'
  | 'sumpit_emas'
  | 'gunting_gerobak'
  | 'pisau_nanas'
  | 'kujang_sunda'
  | 'sumpit_wayang'
  | 'sodet_suroboyo';

export type BoardId =
  | 'gerobak_klasik'
  | 'braga_night'
  | 'alunalun_festival'
  | 'gedung_sate'
  | 'sudirman_cibadak'
  | 'pasupati'
  | 'lembang'
  | 'subang_kebun'
  | 'cirebon_pelabuhan'
  | 'garut_kawah'
  | 'tasik_payung'
  | 'semarang_lawang'
  | 'jogja_tugu'
  | 'purwokerto_slamet'
  | 'solo_keraton'
  | 'surabaya_suramadu'
  | 'malang_jodipan'
  | 'banyuwangi_ijen'
  | 'madiun_alunalun';

export type PlateId =
  | 'piring_ayam_jago'
  | 'piring_anyaman_bambu'
  | 'piring_keramik_cirebon'
  | 'piring_batik_jogja'
  | 'piring_sultan_emas';

export type BowlId =
  | 'mangkok_kacang'
  | 'cobek_batu_sambal'
  | 'mangkok_cuko_palembang'
  | 'mangkok_kuah_emas';

export type TopperId =
  | 'none'
  | 'kerupuk_putih'
  | 'tusuk_gedung_sate'
  | 'mahkota_juragan';

export type AudioId =
  | 'swipe_1'
  | 'swipe_2'
  | 'slice_crunch'
  | 'combo_angklung'
  | 'fever_start'
  | 'golden_hit'
  | 'gosong_cough'
  | 'cabai_boom'
  | 'miss_drop'
  | 'ui_tap'
  | 'ui_unlock'
  | 'game_over'
  | 'stage_intro'
  | 'plate_drop'
  | 'sauce_pour'
  | 'comedy_boing'
  | 'comedy_splat'
  | 'comedy_clang'
  | 'comedy_paper'
  | 'kuah_splash'
  | 'cimol_pop'
  | 'pare_bitter'
  | 'gunting_snip'
  | 'seblak_crunch'
  | 'shield_save'
  | 'voice_gaskeun'
  | 'voice_raos_pisan'
  | 'voice_mantap'
  | 'voice_kade_lada'
  | 'voice_aduh_tutung'
  | 'voice_wilujeng_tuang'
  | 'voice_hatur_nuhun'
  | 'bgm_gerobak';

export type RevisitRewardScene = 'REVISIT_EDUCATION' | 'ADD_TO_DESKTOP';

export type RevisitClaimState = {
  REVISIT_EDUCATION?: number; // timestamp (ms) of last granted claim
  ADD_TO_DESKTOP?: number; // timestamp (ms) of once-ever claim
};

export interface SagaRegionProgress {
  highestUnlocked: number;
  stars: Record<string, number>;
  claimedVaults: number[];
  claimedBossChests: number[];
  stageFailStreaks: Record<string, number>;
}

export interface SagaSaveState {
  activeRegion: RegionId;
  regions: Record<RegionId, SagaRegionProgress>;
}

export interface CheckInState {
  daysClaimed: number; // 0..7 in current cycle (cumulative, never resets on missed day!)
  cycle: number; // 0 = first cycle (awards stempel_emas on Day 7)
  lastClaimDate: string | null;
  trialBladeId: BladeId | null;
  trialExpiresAt: number; // epoch ms
}

export interface DailyChallengeState {
  lastClearedDate: string | null;
  streak: number;
  bestStreak: number;
  todayDateKey: string;
  todayCleared: boolean;
  todayBestScore: number;
  todayStars: number;
  claimedStreak3Cycle: number;
  claimedStreak7Cycle: number;
  streakShields: number;
  pendingStreakRescue: number;
  lastShareBonusDate: string | null;
}

export type DailyMissionKind =
  | 'slice_any'
  | 'slice_snack'
  | 'combos'
  | 'play_saga'
  | 'plate_mountain'
  | 'slice_golden'
  | 'clean_run'
  | 'earn_coins';

export interface DailyMissionItem {
  id: string;
  kind: DailyMissionKind;
  targetEntity?: SliceableEntityId;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface DailyMissionsState {
  dateKey: string;
  missions: DailyMissionItem[];
  allBonusClaimed: boolean;
}

export interface SaveData {
  version: number;
  coins: number;
  bestClassic: number;
  bestArcade: number;
  unlockedBlades: BladeId[];
  equippedBlade: BladeId;
  unlockedBoards: BoardId[];
  equippedBoard: BoardId;
  locale: Locale;
  muted: boolean;
  voiceEnabled: boolean;
  revisitClaims: RevisitClaimState;
  totalSliced: number;
  saga: SagaSaveState;
  dailyMissions: DailyMissionsState;
  dailyChallenge: DailyChallengeState;
  unlockedAchievements: AchievementId[];
  checkIn: CheckInState;
  snackCounts: Partial<Record<EntityId, number>>;
  snackMasteryClaimed: Partial<Record<EntityId, number>>;
  unlockedTitleBadges: TitleBadgeId[];
  jbrTastingTicketUsed: boolean;
  jtgTastingTicketUsed: boolean;
  jtmTastingTicketUsed: boolean;
  unlockedPlates: PlateId[];
  equippedPlate: PlateId;
  unlockedBowls: BowlId[];
  equippedBowl: BowlId;
  unlockedToppers: TopperId[];
  equippedTopper: TopperId;
  bestShiftMalamOrders: number;
  friendChallengesBeaten: number;
}

export interface RevisitRewardInfo {
  canReceiveReward: boolean;
  rewardScene?: RevisitRewardScene;
  scene?: string;
}

export type RevisitGrantStatus =
  | 'GRANTED_NOW'
  | 'ALREADY_GRANTED'
  | 'NOT_ELIGIBLE'
  | 'UNAVAILABLE';

export interface RevisitRewardResult {
  status: RevisitGrantStatus;
  rewardScene?: RevisitRewardScene;
  coinsGranted: number;
}

export type RewardedAdPlacement =
  | 'classic_revive'
  | 'double_coins'
  | 'shop_free_coins'
  | 'saga_continue'
  | 'mercy_boost'
  | 'streak_rescue'
  | 'shift_continue';

export type RewardedAdStatus = 'completed' | 'closed_early' | 'unavailable' | 'error';

export interface RewardedAdResult {
  status: RewardedAdStatus;
  placement: RewardedAdPlacement;
  message?: string;
}

export interface TouchPoint {
  id: number;
  x: number; // logical 0..540
  y: number; // logical 0..960
}

export interface SafeArea {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface LogicalViewportBounds {
  left: number; // <= 0
  top: number; // <= 0
  right: number; // >= LOGICAL_WIDTH
  bottom: number; // >= LOGICAL_HEIGHT
  width: number; // right - left
  height: number; // bottom - top
}

export interface SystemMetrics {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  safeArea: SafeArea; // in logical coordinates (540x960)
  capsuleClearanceRight: number; // right-side clearance in logical coords for TikTok ... menu
  capsuleClearanceBottom: number; // bottom of top capsule zone in logical coords
  localeHint: Locale;
  platformName: 'tiktok' | 'web' | 'android';
  bleed?: LogicalViewportBounds; // full physical screen bounds in logical coords
  screenSafeInset?: SafeArea; // raw device cutout/bar insets in logical units (never clamped by offsetY)
}

export interface PlatformImage {
  src: string;
  width: number;
  height: number;
  onload: (() => void) | null;
  onerror: ((err?: unknown) => void) | null;
}

export interface PlatformCanvas {
  width: number;
  height: number;
  getContext(
    type: '2d',
    attrs?: { alpha?: boolean; desynchronized?: boolean },
  ): CanvasRenderingContext2D | null;
}

export interface SharePayload {
  title: string;
  query: string;
  score: number;
  mode: GameMode;
  stageLabel?: string;
  stars?: number;
  challengeCode?: string;
  shiftOrders?: number;
}

export interface ShareResult {
  ok: boolean;
  simulated?: boolean;
  message?: string;
}

export interface GpgsStatus {
  supported: boolean;
  configured: boolean;
  signedIn: boolean;
  playerName?: string;
}

export interface PlatformAdapter {
  readonly kind: 'tiktok' | 'web' | 'android';
  readonly canvas: PlatformCanvas;
  getSystemMetrics(): SystemMetrics;
  createImage(): PlatformImage;
  createOffscreenCanvas?(width: number, height: number): PlatformCanvas | null;
  requestAnimationFrame(cb: (ts: number) => void): number;
  cancelAnimationFrame(handle: number): void;
  now(): number;

  // Input listeners (positions already converted to logical 540x960 coordinates)
  onTouchStart(cb: (pt: TouchPoint) => void): void;
  onTouchMove(cb: (pt: TouchPoint) => void): void;
  onTouchEnd(cb: (pt: TouchPoint) => void): void;
  onTouchCancel(cb: (pt: TouchPoint) => void): void;

  // Lifecycle (register once; adapter guarantees single platform listener)
  onShow(cb: () => void): void;
  onHide(cb: () => void): void;

  // Storage
  getStorage(key: string): string | null;
  setStorage(key: string, value: string): void;

  // Audio
  preloadAudio(id: AudioId, src: string, loop?: boolean): void;
  playAudio(id: AudioId, volume?: number): void;
  stopAudio(id: AudioId): void;
  setMuted(muted: boolean): void;
  pauseAllAudio(): void;
  resumeBgm(): void;
  duckBgm?(factor: number, durationMs: number): void;

  // Haptics
  vibrate(kind: 'light' | 'medium' | 'heavy'): void;

  // Platform social / ads / services
  showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdResult>;
  checkRevisitMissionReward(): Promise<RevisitRewardInfo>;
  reportMissionRewardGranted(): void;
  shareScore(payload: SharePayload): Promise<ShareResult>;
  shareImage?(canvas: PlatformCanvas, payload: SharePayload): Promise<ShareResult>;
  submitLeaderboardScore?(leaderboardId: LeaderboardId, score: number): Promise<void>;
  unlockAchievement?(achievementId: AchievementId): Promise<void>;
  showLeaderboards?(): Promise<boolean>;
  showAchievements?(): Promise<boolean>;
  getGpgsStatus?(): GpgsStatus;
  loadSubpackage?(
    name: SubpackageId,
    onProgress?: (progress: number) => void,
  ): Promise<boolean>;
  resolveAssetUrl?(path: string): string;
  reportReady(): void; // calls reportScene({ sceneId: 9999 }) once
}

export interface AssetManifest {
  sprites: Record<EntityId, string>;
  halves: Record<HalvedEntityId, { left: string; right: string }>;
  boards: Record<BoardId, string>;
  landmarks: Record<BoardId, string>;
  plates: Record<PlateId, string>;
  bowls: Record<BowlId, string>;
  props: {
    plate: string;
    sauceBowl: string;
    limeSlice: string;
    cicakBody: string;
    cicakTail: string;
  };
  icons: {
    koin: string;
    revisitReward180: string;
    logo: string;
    uiAtlas: string;
    toppersAtlas: string;
  };
  audio: Record<AudioId, string>;
}

export interface TikTokConfig {
  projectName: string;
  clientKey: string;
  rewardedAdUnitId: string;
  orientation: 'portrait' | 'landscape';
  minSdkVersion: string;
  minTikTokVersion: string;
  revisitReward: {
    rewardName: string;
    rewardAmount: string;
    coinsGranted: number;
    iconLocalPath: string;
    iconUrlPlaceholder: string;
  };
}

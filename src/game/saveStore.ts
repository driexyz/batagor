import type {
  AchievementId,
  BladeId,
  BoardId,
  BowlId,
  EntityId,
  Locale,
  PlateId,
  RegionId,
  RevisitClaimState,
  SagaRegionProgress,
  SagaSaveState,
  SaveData,
  TitleBadgeId,
  TopperId,
} from '../types/contracts';
import { ACHIEVEMENT_LIST } from './achievements';
import { BLADE_DEFS, BOARD_DEFS, ENTITY_DEFS } from './catalog';
import { BOWL_DEFS, PLATE_DEFS, TOPPER_DEFS } from './platingShop';
import {
  createDefaultDailyChallenge,
  sanitizeDailyChallenge,
} from './dailyChallenge';
import {
  generateDailyMissions,
  getLocalDateKey,
  sanitizeDailyMissions,
} from './dailyMissions';
import {
  createDefaultCheckIn,
  isBladeTrialActive,
  sanitizeCheckIn,
} from './retention';

export const SAVE_STORAGE_KEY = 'batagor_master_save_v1';
export const SAVE_VERSION = 5;
const MAX_BANDUNG_STAGES = 70;
const MAX_JABAR_STAGES = 40;
const MAX_JATENG_STAGES = 40;
const MAX_JATIM_STAGES = 40;

const VALID_BLADE_IDS = Object.keys(BLADE_DEFS) as BladeId[];
const VALID_BOARD_IDS = Object.keys(BOARD_DEFS) as BoardId[];
const VALID_PLATE_IDS = Object.keys(PLATE_DEFS) as PlateId[];
const VALID_BOWL_IDS = Object.keys(BOWL_DEFS) as BowlId[];
const VALID_TOPPER_IDS = Object.keys(TOPPER_DEFS) as TopperId[];
const VALID_BANDUNG_VAULTS = new Set<number>([15, 35, 60, 85, 105, 125, 145, 165, 185, 210]);
const VALID_BANDUNG_BOSSES = new Set<number>([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70]);
const VALID_REGIONAL_VAULTS = new Set<number>([15, 35, 60, 90, 120]);
const VALID_REGIONAL_BOSSES = new Set<number>([5, 10, 15, 20, 25, 30, 35, 40]);
const VALID_ACHIEVEMENTS = new Set<AchievementId>(ACHIEVEMENT_LIST);
const VALID_TITLE_BADGES = new Set<TitleBadgeId>([
  'juragan_tur',
  'golden_crown',
  'sultan_pedas',
  'stempel_emas',
  'kolektor_resep',
  'kelana_jabar',
  'kelana_jateng',
  'kelana_jatim',
  'juragan_malam',
]);

function isBladeId(value: unknown): value is BladeId {
  return typeof value === 'string' && (VALID_BLADE_IDS as string[]).includes(value);
}

function isBoardId(value: unknown): value is BoardId {
  return typeof value === 'string' && (VALID_BOARD_IDS as string[]).includes(value);
}

function isPlateId(value: unknown): value is PlateId {
  return typeof value === 'string' && (VALID_PLATE_IDS as string[]).includes(value);
}

function isBowlId(value: unknown): value is BowlId {
  return typeof value === 'string' && (VALID_BOWL_IDS as string[]).includes(value);
}

function isTopperId(value: unknown): value is TopperId {
  return typeof value === 'string' && (VALID_TOPPER_IDS as string[]).includes(value);
}

function safeNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.floor(value);
}

function sanitizeClaims(raw: unknown): RevisitClaimState {
  const claims: RevisitClaimState = {};
  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    if (
      typeof record.REVISIT_EDUCATION === 'number' &&
      Number.isFinite(record.REVISIT_EDUCATION) &&
      record.REVISIT_EDUCATION > 0
    ) {
      claims.REVISIT_EDUCATION = record.REVISIT_EDUCATION;
    }
    if (
      typeof record.ADD_TO_DESKTOP === 'number' &&
      Number.isFinite(record.ADD_TO_DESKTOP) &&
      record.ADD_TO_DESKTOP > 0
    ) {
      claims.ADD_TO_DESKTOP = record.ADD_TO_DESKTOP;
    }
  }
  return claims;
}

export function createDefaultSagaRegionProgress(): SagaRegionProgress {
  return {
    highestUnlocked: 1,
    stars: {},
    claimedVaults: [],
    claimedBossChests: [],
    stageFailStreaks: {},
  };
}

export function createDefaultSagaState(): SagaSaveState {
  return {
    activeRegion: 'bandung',
    regions: {
      bandung: createDefaultSagaRegionProgress(),
      jabar: createDefaultSagaRegionProgress(),
      jateng: createDefaultSagaRegionProgress(),
      jatim: createDefaultSagaRegionProgress(),
    },
  };
}

function sanitizeSagaRegionProgress(
  raw: unknown,
  maxStages: number,
  validVaults: Set<number>,
  validBosses: Set<number>,
): SagaRegionProgress {
  if (!raw || typeof raw !== 'object') {
    return createDefaultSagaRegionProgress();
  }
  const obj = raw as Record<string, unknown>;
  const highestRaw = safeNonNegativeInt(obj.highestUnlocked, 1);
  const highestUnlocked = Math.max(1, Math.min(maxStages, highestRaw));

  const stars: Record<string, number> = {};
  if (obj.stars && typeof obj.stars === 'object') {
    const starRecord = obj.stars as Record<string, unknown>;
    for (const key of Object.keys(starRecord)) {
      const stageId = Number(key);
      const val = starRecord[key];
      if (
        Number.isInteger(stageId) &&
        stageId >= 1 &&
        stageId <= maxStages &&
        typeof val === 'number' &&
        Number.isFinite(val) &&
        val >= 1
      ) {
        stars[String(stageId)] = Math.min(3, Math.floor(val));
      }
    }
  }

  const vaultSet = new Set<number>();
  if (Array.isArray(obj.claimedVaults)) {
    for (const v of obj.claimedVaults) {
      if (typeof v === 'number' && validVaults.has(v)) {
        vaultSet.add(v);
      }
    }
  }

  const bossSet = new Set<number>();
  if (Array.isArray(obj.claimedBossChests)) {
    for (const b of obj.claimedBossChests) {
      if (typeof b === 'number' && validBosses.has(b)) {
        bossSet.add(b);
      }
    }
  }

  const stageFailStreaks: Record<string, number> = {};
  if (obj.stageFailStreaks && typeof obj.stageFailStreaks === 'object') {
    const sr = obj.stageFailStreaks as Record<string, unknown>;
    for (const key of Object.keys(sr)) {
      const stageId = Number(key);
      const val = sr[key];
      if (
        Number.isInteger(stageId) &&
        stageId >= 1 &&
        stageId <= maxStages &&
        typeof val === 'number' &&
        Number.isFinite(val) &&
        val >= 1
      ) {
        stageFailStreaks[String(stageId)] = Math.min(99, Math.floor(val));
      }
    }
  }

  return {
    highestUnlocked,
    stars,
    claimedVaults: Array.from(vaultSet).sort((a, b) => a - b),
    claimedBossChests: Array.from(bossSet).sort((a, b) => a - b),
    stageFailStreaks,
  };
}

function sanitizeSagaState(raw: unknown): SagaSaveState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultSagaState();
  }
  const obj = raw as Record<string, unknown>;
  const regionsRaw =
    obj.regions && typeof obj.regions === 'object'
      ? (obj.regions as Record<string, unknown>)
      : {};
  const activeRegion: RegionId =
    obj.activeRegion === 'jabar' ||
    obj.activeRegion === 'jateng' ||
    obj.activeRegion === 'jatim'
      ? obj.activeRegion
      : 'bandung';
  return {
    activeRegion,
    regions: {
      bandung: sanitizeSagaRegionProgress(
        regionsRaw.bandung,
        MAX_BANDUNG_STAGES,
        VALID_BANDUNG_VAULTS,
        VALID_BANDUNG_BOSSES,
      ),
      jabar: sanitizeSagaRegionProgress(
        regionsRaw.jabar,
        MAX_JABAR_STAGES,
        VALID_REGIONAL_VAULTS,
        VALID_REGIONAL_BOSSES,
      ),
      jateng: sanitizeSagaRegionProgress(
        regionsRaw.jateng,
        MAX_JATENG_STAGES,
        VALID_REGIONAL_VAULTS,
        VALID_REGIONAL_BOSSES,
      ),
      jatim: sanitizeSagaRegionProgress(
        regionsRaw.jatim,
        MAX_JATIM_STAGES,
        VALID_REGIONAL_VAULTS,
        VALID_REGIONAL_BOSSES,
      ),
    },
  };
}

function sanitizeAchievements(raw: unknown): AchievementId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<AchievementId>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_ACHIEVEMENTS.has(item as AchievementId)) {
      seen.add(item as AchievementId);
    }
  }
  return Array.from(seen);
}

function sanitizeEntityCountMap(raw: unknown, maxVal = 9999999): Partial<Record<EntityId, number>> {
  const out: Partial<Record<EntityId, number>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key in ENTITY_DEFS) {
      const val = safeNonNegativeInt(obj[key], 0);
      if (val > 0) {
        out[key as EntityId] = Math.min(maxVal, val);
      }
    }
  }
  return out;
}

function sanitizeTitleBadges(raw: unknown): TitleBadgeId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<TitleBadgeId>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_TITLE_BADGES.has(item as TitleBadgeId)) {
      seen.add(item as TitleBadgeId);
    }
  }
  return Array.from(seen);
}

export function createDefaultSave(
  locale: Locale = 'en',
  dateKey: string = getLocalDateKey(),
): SaveData {
  return {
    version: SAVE_VERSION,
    coins: 0,
    bestClassic: 0,
    bestArcade: 0,
    unlockedBlades: ['pisau_dapur'],
    equippedBlade: 'pisau_dapur',
    unlockedBoards: ['gerobak_klasik'],
    equippedBoard: 'gerobak_klasik',
    locale,
    muted: false,
    voiceEnabled: true,
    revisitClaims: {},
    totalSliced: 0,
    saga: createDefaultSagaState(),
    dailyMissions: generateDailyMissions(dateKey),
    dailyChallenge: createDefaultDailyChallenge(dateKey),
    unlockedAchievements: [],
    checkIn: createDefaultCheckIn(),
    snackCounts: {},
    snackMasteryClaimed: {},
    unlockedTitleBadges: [],
    jbrTastingTicketUsed: false,
    jtgTastingTicketUsed: false,
    jtmTastingTicketUsed: false,
    unlockedPlates: ['piring_ayam_jago'],
    equippedPlate: 'piring_ayam_jago',
    unlockedBowls: ['mangkok_kacang'],
    equippedBowl: 'mangkok_kacang',
    unlockedToppers: ['none'],
    equippedTopper: 'none',
    bestShiftMalamOrders: 0,
    friendChallengesBeaten: 0,
  };
}

export function loadSave(
  getStorage: (key: string) => string | null,
  defaultLocale: Locale,
  dateKey: string = getLocalDateKey(),
): SaveData {
  let rawText: string | null = null;
  try {
    rawText = getStorage(SAVE_STORAGE_KEY);
  } catch {
    return createDefaultSave(defaultLocale, dateKey);
  }
  if (!rawText || typeof rawText !== 'string') {
    return createDefaultSave(defaultLocale, dateKey);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return createDefaultSave(defaultLocale, dateKey);
  }

  if (!parsed || typeof parsed !== 'object') {
    return createDefaultSave(defaultLocale, dateKey);
  }

  const obj = parsed as Record<string, unknown>;

  const unlockedBladesSet = new Set<BladeId>(['pisau_dapur']);
  if (Array.isArray(obj.unlockedBlades)) {
    for (const entry of obj.unlockedBlades) {
      if (isBladeId(entry)) {
        unlockedBladesSet.add(entry);
      }
    }
  }
  const checkIn = sanitizeCheckIn(obj.checkIn);
  const unlockedBlades = Array.from(unlockedBladesSet);
  const equippedBlade =
    isBladeId(obj.equippedBlade) &&
    (unlockedBladesSet.has(obj.equippedBlade) || isBladeTrialActive(checkIn, obj.equippedBlade))
      ? obj.equippedBlade
      : 'pisau_dapur';

  const unlockedBoardsSet = new Set<BoardId>(['gerobak_klasik']);
  if (Array.isArray(obj.unlockedBoards)) {
    for (const entry of obj.unlockedBoards) {
      if (isBoardId(entry)) {
        unlockedBoardsSet.add(entry);
      }
    }
  }
  const unlockedBoards = Array.from(unlockedBoardsSet);
  const equippedBoard =
    isBoardId(obj.equippedBoard) && unlockedBoardsSet.has(obj.equippedBoard)
      ? obj.equippedBoard
      : 'gerobak_klasik';

  const unlockedPlatesSet = new Set<PlateId>(['piring_ayam_jago']);
  if (Array.isArray(obj.unlockedPlates)) {
    for (const entry of obj.unlockedPlates) {
      if (isPlateId(entry)) unlockedPlatesSet.add(entry);
    }
  }
  const unlockedPlates = Array.from(unlockedPlatesSet);
  const equippedPlate =
    isPlateId(obj.equippedPlate) && unlockedPlatesSet.has(obj.equippedPlate)
      ? obj.equippedPlate
      : 'piring_ayam_jago';

  const unlockedBowlsSet = new Set<BowlId>(['mangkok_kacang']);
  if (Array.isArray(obj.unlockedBowls)) {
    for (const entry of obj.unlockedBowls) {
      if (isBowlId(entry)) unlockedBowlsSet.add(entry);
    }
  }
  const unlockedBowls = Array.from(unlockedBowlsSet);
  const equippedBowl =
    isBowlId(obj.equippedBowl) && unlockedBowlsSet.has(obj.equippedBowl)
      ? obj.equippedBowl
      : 'mangkok_kacang';

  const unlockedToppersSet = new Set<TopperId>(['none']);
  if (Array.isArray(obj.unlockedToppers)) {
    for (const entry of obj.unlockedToppers) {
      if (isTopperId(entry)) unlockedToppersSet.add(entry);
    }
  }

  const locale: Locale =
    obj.locale === 'en' || obj.locale === 'id' ? obj.locale : defaultLocale;

  const saga = sanitizeSagaState(obj.saga);
  const unlockedTitleBadges = sanitizeTitleBadges(obj.unlockedTitleBadges);
  // Losslessly backfill Bandung Star Vault badges & mahkota_juragan topper for migrated saves
  const bdgStars = Object.values(saga.regions.bandung.stars).reduce(
    (acc, v) => acc + Math.min(3, Math.max(0, v)),
    0,
  );
  if (bdgStars >= 60 && !unlockedTitleBadges.includes('juragan_tur')) {
    unlockedTitleBadges.push('juragan_tur');
  }
  if (bdgStars >= 105 && !unlockedTitleBadges.includes('golden_crown')) {
    unlockedTitleBadges.push('golden_crown');
  }
  if (bdgStars >= 210) {
    if (!unlockedTitleBadges.includes('sultan_pedas')) {
      unlockedTitleBadges.push('sultan_pedas');
    }
    unlockedToppersSet.add('mahkota_juragan');
  }
  const unlockedToppers = Array.from(unlockedToppersSet);
  const equippedTopper =
    isTopperId(obj.equippedTopper) && unlockedToppersSet.has(obj.equippedTopper)
      ? obj.equippedTopper
      : 'none';

  return {
    version: SAVE_VERSION,
    coins: safeNonNegativeInt(obj.coins, 0),
    bestClassic: safeNonNegativeInt(obj.bestClassic, 0),
    bestArcade: safeNonNegativeInt(obj.bestArcade, 0),
    unlockedBlades,
    equippedBlade,
    unlockedBoards,
    equippedBoard,
    locale,
    muted: Boolean(obj.muted),
    voiceEnabled: typeof obj.voiceEnabled === 'boolean' ? obj.voiceEnabled : true,
    revisitClaims: sanitizeClaims(obj.revisitClaims),
    totalSliced: safeNonNegativeInt(obj.totalSliced, 0),
    saga,
    dailyMissions: sanitizeDailyMissions(obj.dailyMissions, dateKey),
    dailyChallenge: sanitizeDailyChallenge(obj.dailyChallenge, dateKey),
    unlockedAchievements: sanitizeAchievements(obj.unlockedAchievements),
    checkIn,
    snackCounts: sanitizeEntityCountMap(obj.snackCounts),
    snackMasteryClaimed: sanitizeEntityCountMap(obj.snackMasteryClaimed, 4),
    unlockedTitleBadges,
    jbrTastingTicketUsed: Boolean(obj.jbrTastingTicketUsed),
    jtgTastingTicketUsed: Boolean(obj.jtgTastingTicketUsed),
    jtmTastingTicketUsed: Boolean(obj.jtmTastingTicketUsed),
    unlockedPlates,
    equippedPlate,
    unlockedBowls,
    equippedBowl,
    unlockedToppers,
    equippedTopper,
    bestShiftMalamOrders: safeNonNegativeInt(obj.bestShiftMalamOrders, 0),
    friendChallengesBeaten: safeNonNegativeInt(obj.friendChallengesBeaten, 0),
  };
}

export function persistSave(
  setStorage: (key: string, value: string) => void,
  save: SaveData,
): void {
  try {
    setStorage(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota/availability errors inside native sandbox
  }
}

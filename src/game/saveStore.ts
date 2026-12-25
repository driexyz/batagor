import type {
  AchievementId,
  BladeId,
  BoardId,
  Locale,
  RevisitClaimState,
  SagaRegionProgress,
  SagaSaveState,
  SaveData,
} from '../types/contracts';
import { ACHIEVEMENT_LIST } from './achievements';
import { BLADE_DEFS, BOARD_DEFS } from './catalog';
import {
  createDefaultDailyChallenge,
  sanitizeDailyChallenge,
} from './dailyChallenge';
import {
  generateDailyMissions,
  getLocalDateKey,
  sanitizeDailyMissions,
} from './dailyMissions';

export const SAVE_STORAGE_KEY = 'batagor_master_save_v1';
export const SAVE_VERSION = 3;
const MAX_BANDUNG_STAGES = 70;

const VALID_BLADE_IDS = Object.keys(BLADE_DEFS) as BladeId[];
const VALID_BOARD_IDS = Object.keys(BOARD_DEFS) as BoardId[];
const VALID_VAULT_STARS = new Set<number>([15, 35, 60, 85, 105, 125, 145, 165, 185, 210]);
const VALID_BOSS_STAGES = new Set<number>([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70]);
const VALID_ACHIEVEMENTS = new Set<AchievementId>(ACHIEVEMENT_LIST);

function isBladeId(value: unknown): value is BladeId {
  return typeof value === 'string' && (VALID_BLADE_IDS as string[]).includes(value);
}

function isBoardId(value: unknown): value is BoardId {
  return typeof value === 'string' && (VALID_BOARD_IDS as string[]).includes(value);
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
    },
  };
}

function sanitizeSagaRegionProgress(raw: unknown): SagaRegionProgress {
  if (!raw || typeof raw !== 'object') {
    return createDefaultSagaRegionProgress();
  }
  const obj = raw as Record<string, unknown>;
  const highestRaw = safeNonNegativeInt(obj.highestUnlocked, 1);
  const highestUnlocked = Math.max(1, Math.min(MAX_BANDUNG_STAGES, highestRaw));

  const stars: Record<string, number> = {};
  if (obj.stars && typeof obj.stars === 'object') {
    const starRecord = obj.stars as Record<string, unknown>;
    for (const key of Object.keys(starRecord)) {
      const stageId = Number(key);
      const val = starRecord[key];
      if (
        Number.isInteger(stageId) &&
        stageId >= 1 &&
        stageId <= MAX_BANDUNG_STAGES &&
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
      if (typeof v === 'number' && VALID_VAULT_STARS.has(v)) {
        vaultSet.add(v);
      }
    }
  }

  const bossSet = new Set<number>();
  if (Array.isArray(obj.claimedBossChests)) {
    for (const b of obj.claimedBossChests) {
      if (typeof b === 'number' && VALID_BOSS_STAGES.has(b)) {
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
        stageId <= MAX_BANDUNG_STAGES &&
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
  return {
    activeRegion: 'bandung',
    regions: {
      bandung: sanitizeSagaRegionProgress(regionsRaw.bandung),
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
  const unlockedBlades = Array.from(unlockedBladesSet);
  const equippedBlade =
    isBladeId(obj.equippedBlade) && unlockedBladesSet.has(obj.equippedBlade)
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

  const locale: Locale =
    obj.locale === 'en' || obj.locale === 'id' ? obj.locale : defaultLocale;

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
    saga: sanitizeSagaState(obj.saga),
    dailyMissions: sanitizeDailyMissions(obj.dailyMissions, dateKey),
    dailyChallenge: sanitizeDailyChallenge(obj.dailyChallenge, dateKey),
    unlockedAchievements: sanitizeAchievements(obj.unlockedAchievements),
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

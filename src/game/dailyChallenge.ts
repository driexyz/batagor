import type {
  DailyChallengeState,
  SaveData,
  SliceableEntityId,
} from '../types/contracts';
import { getLocalDateKey } from './dailyMissions';
import {
  BANDUNG_CHAPTERS,
  type SagaArchetype,
  type SagaStageDef,
} from './sagaCatalog';

export const DAILY_CHALLENGE_STAGE_ID = 9001;
export const DAILY_FIRST_CLEAR_COINS = 100;
export const DAILY_REPLAY_COINS = 25;
export const STREAK_CHEST_3_COINS = 200;
export const STREAK_CHEST_7_COINS = 500;

const DAILY_ARCHETYPES: readonly SagaArchetype[] = [
  'score_rush',
  'order_target',
  'combo_feast',
  'plate_mountain',
  'clean_plate',
];

const DAILY_SNACK_POOL: readonly SliceableEntityId[] = [
  'batagor_tahu',
  'siomay_goreng',
  'pangsit_goreng',
  'telur_batagor',
  'kentang_goreng',
  'cireng',
  'gehu_jeletot',
  'odading',
  'bala_bala',
  'cimol_meletus',
];

const DAILY_JBR_SNACKS: readonly SliceableEntityId[] = [
  'nanas_madu',
  'udang_pesisir',
  'kerupuk_seblak',
  'kupat_tahu',
];

function formatUtcDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic PRNG (FNV-1a seed -> Mulberry32) so every player gets the same daily challenge. */
export function createSeededRng(seedStr: string): () => number {
  let state = hashString(seedStr) || 0x12345678;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseDateKeyUtcMs(dateKey: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  return Date.UTC(year, month, day);
}

function dayDiff(fromDateKey: string | null, toDateKey: string): number | null {
  if (!fromDateKey) return null;
  const a = parseDateKeyUtcMs(fromDateKey);
  const b = parseDateKeyUtcMs(toDateKey);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86400000);
}

function safeNonNegInt(val: unknown, fallback = 0, max = 999999): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(max, Math.floor(val)));
}

export function createDefaultDailyChallenge(
  dateKey: string = getLocalDateKey(),
): DailyChallengeState {
  return {
    lastClearedDate: null,
    streak: 0,
    bestStreak: 0,
    todayDateKey: dateKey,
    todayCleared: false,
    todayBestScore: 0,
    todayStars: 0,
    claimedStreak3Cycle: 0,
    claimedStreak7Cycle: 0,
    streakShields: 0,
    pendingStreakRescue: 0,
    lastShareBonusDate: null,
  };
}

export function sanitizeDailyChallenge(
  raw: unknown,
  fallbackDateKey: string = getLocalDateKey(),
): DailyChallengeState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultDailyChallenge(fallbackDateKey);
  }
  const obj = raw as Record<string, unknown>;
  const lastClearedDate =
    typeof obj.lastClearedDate === 'string' && parseDateKeyUtcMs(obj.lastClearedDate) !== null
      ? obj.lastClearedDate
      : null;
  const todayDateKey =
    typeof obj.todayDateKey === 'string' && parseDateKeyUtcMs(obj.todayDateKey) !== null
      ? obj.todayDateKey
      : fallbackDateKey;
  const lastShareBonusDate =
    typeof obj.lastShareBonusDate === 'string' && parseDateKeyUtcMs(obj.lastShareBonusDate) !== null
      ? obj.lastShareBonusDate
      : null;
  const streak = safeNonNegInt(obj.streak, 0, 9999);
  const bestStreak = Math.max(streak, safeNonNegInt(obj.bestStreak, 0, 9999));
  const state: DailyChallengeState = {
    lastClearedDate,
    streak,
    bestStreak,
    todayDateKey,
    todayCleared: Boolean(obj.todayCleared),
    todayBestScore: safeNonNegInt(obj.todayBestScore, 0, 999999),
    todayStars: Math.min(3, safeNonNegInt(obj.todayStars, 0, 3)),
    claimedStreak3Cycle: safeNonNegInt(obj.claimedStreak3Cycle, 0, 9999),
    claimedStreak7Cycle: safeNonNegInt(obj.claimedStreak7Cycle, 0, 9999),
    streakShields: safeNonNegInt(obj.streakShields, 0, 3),
    pendingStreakRescue: safeNonNegInt(obj.pendingStreakRescue, 0, 9999),
    lastShareBonusDate,
  };
  syncDailyChallengeDate(state, fallbackDateKey);
  return state;
}

function syncDailyChallengeDate(
  state: DailyChallengeState,
  dateKey: string,
): { changed: boolean; shieldAutoUsed: boolean } {
  let changed = false;
  let shieldAutoUsed = false;
  if (state.todayDateKey !== dateKey) {
    state.todayDateKey = dateKey;
    state.todayCleared = state.lastClearedDate === dateKey;
    state.todayBestScore = 0;
    state.todayStars = 0;
    changed = true;
  }

  const gap = dayDiff(state.lastClearedDate, dateKey);
  if (gap !== null && gap === 2 && state.streak > 0) {
    if (state.streakShields > 0) {
      // Auto-consume 1 Kupon Cuti shield to bridge a 1-day miss cleanly!
      state.streakShields -= 1;
      const todayMs = parseDateKeyUtcMs(dateKey);
      if (todayMs !== null) {
        state.lastClearedDate = formatUtcDateKey(todayMs - 86400000);
      }
      shieldAutoUsed = true;
      changed = true;
    } else {
      // Offer 1x optional Streak Rescue ad before hard-losing the streak
      state.pendingStreakRescue = state.streak;
      state.streak = 0;
      state.claimedStreak3Cycle = 0;
      state.claimedStreak7Cycle = 0;
      changed = true;
    }
  } else if (gap !== null && gap >= 3) {
    if (state.streak > 0 || state.pendingStreakRescue > 0) {
      state.streak = 0;
      state.pendingStreakRescue = 0;
      state.claimedStreak3Cycle = 0;
      state.claimedStreak7Cycle = 0;
      changed = true;
    }
  } else if (gap !== null && gap > 2 && state.pendingStreakRescue > 0) {
    state.pendingStreakRescue = 0;
    changed = true;
  }
  return { changed, shieldAutoUsed };
}

export function ensureDailyChallengeFresh(
  save: SaveData,
  dateKey: string = getLocalDateKey(),
): boolean {
  if (!save.dailyChallenge) {
    save.dailyChallenge = createDefaultDailyChallenge(dateKey);
    return true;
  }
  return syncDailyChallengeDate(save.dailyChallenge, dateKey).changed;
}

export function syncDailyChallengeWithShieldStatus(
  save: SaveData,
  dateKey: string = getLocalDateKey(),
): { changed: boolean; shieldAutoUsed: boolean } {
  if (!save.dailyChallenge) {
    save.dailyChallenge = createDefaultDailyChallenge(dateKey);
    return { changed: true, shieldAutoUsed: false };
  }
  return syncDailyChallengeDate(save.dailyChallenge, dateKey);
}

/** Restores a 1-day-missed streak via optional rewarded ad (`streak_rescue`). */
export function rescueDailyStreak(
  state: DailyChallengeState,
  dateKey: string = getLocalDateKey(),
): number {
  if (state.pendingStreakRescue <= 0) return 0;
  const restored = state.pendingStreakRescue;
  state.streak = restored;
  state.pendingStreakRescue = 0;
  if (state.streak > state.bestStreak) state.bestStreak = state.streak;
  state.claimedStreak3Cycle = Math.floor(restored / 3);
  state.claimedStreak7Cycle = Math.floor(restored / 7);
  const todayMs = parseDateKeyUtcMs(dateKey);
  if (todayMs !== null) {
    state.lastClearedDate = formatUtcDateKey(todayMs - 86400000);
  }
  return restored;
}

/** Deterministic daily seeded challenge stage shared across all players on the same date. */
export function getDailyChallengeStage(
  dateKey: string = getLocalDateKey(),
  includeJabar = false,
): SagaStageDef {
  const rng = createSeededRng(`batagor-daily-stage-${dateKey}`);
  const chapterIndex = Math.floor(rng() * BANDUNG_CHAPTERS.length);
  const chapter = BANDUNG_CHAPTERS[chapterIndex];
  const archetype = DAILY_ARCHETYPES[Math.floor(rng() * DAILY_ARCHETYPES.length)];
  const snackPool: readonly SliceableEntityId[] = includeJabar
    ? [...DAILY_SNACK_POOL, ...DAILY_JBR_SNACKS]
    : DAILY_SNACK_POOL;

  const pickTwoSnacks = (): [SliceableEntityId, SliceableEntityId] => {
    const aIdx = Math.floor(rng() * snackPool.length);
    let bIdx = Math.floor(rng() * snackPool.length);
    if (bIdx === aIdx) bIdx = (bIdx + 1) % snackPool.length;
    return [snackPool[aIdx], snackPool[bIdx]];
  };

  const [snackA, snackB] = pickTwoSnacks();
  const base: SagaStageDef = {
    id: DAILY_CHALLENGE_STAGE_ID,
    difficulty: 'normal',
    regionId: 'bandung',
    chapterIndex,
    nodeIndex: 0,
    code: 'HARI',
    boardId: chapter.boardId,
    archetype,
    isBoss: false,
    titleId: `Tantangan ${chapter.nameId}`,
    titleEn: `${chapter.nameEn} Daily`,
    timeLimitSec: 45,
    starThresholds: [40, 62, 85],
    starMetric: 'score',
    allowedSnacks: snackPool,
    allowedSpecials: ['jeruk_limau', 'batagor_emas', 'batagor_kuah'],
    allowedHazards: ['batagor_gosong', 'cabai_bomb', 'pare_pahit'],
    allowedComedy: ['cicak', 'kecoa', 'pesawat_kertas', 'garpu_somay', 'telor_mentah', 'sendal_jepit'],
    hazardChance: 0.28,
    maxHazardsPerWave: 2,
    comedyChance: 0.16,
    specialChance: 0.18,
    minSnacks: 2,
    maxSnacks: 4,
    speedMultiplier: 1.08,
    sideCannonChance: 0.22,
    firstClearCoins: DAILY_FIRST_CLEAR_COINS,
    replayCoins: DAILY_REPLAY_COINS,
  };

  if (archetype === 'order_target') {
    base.orderTargets = [
      { entityId: snackA, count: 7 + Math.floor(rng() * 4) },
      { entityId: snackB, count: 6 + Math.floor(rng() * 4) },
    ];
    base.starThresholds = [4, 12, 20];
    base.starMetric = 'time_left';
  } else if (archetype === 'combo_feast') {
    base.comboTarget = 5 + Math.floor(rng() * 3);
    base.starThresholds = [3, 10, 18];
    base.starMetric = 'time_left';
  } else if (archetype === 'plate_mountain') {
    base.plateTarget = 32 + Math.floor(rng() * 11);
    base.starThresholds = [3, 10, 18];
    base.starMetric = 'time_left';
  } else if (archetype === 'clean_plate') {
    base.scoreTarget = 42 + Math.floor(rng() * 14);
    base.maxComedyAllowed = 1;
    base.comedyChance = 0.26;
    base.starThresholds = [base.scoreTarget, base.scoreTarget + 18, base.scoreTarget + 36];
    base.starMetric = 'score';
  } else {
    base.scoreTarget = 46 + Math.floor(rng() * 16);
    base.starThresholds = [base.scoreTarget, base.scoreTarget + 20, base.scoreTarget + 40];
    base.starMetric = 'score';
  }

  return base;
}

export function recordDailyChallengeResult(
  state: DailyChallengeState,
  dateKey: string,
  won: boolean,
  score: number,
  stars: number,
): { firstClearToday: boolean; coinsAwarded: number; newStreak: number } {
  syncDailyChallengeDate(state, dateKey);
  const safeScore = Math.max(0, Math.floor(score));
  const safeStars = Math.max(0, Math.min(3, Math.floor(stars)));
  if (safeScore > state.todayBestScore) state.todayBestScore = safeScore;
  if (safeStars > state.todayStars) state.todayStars = safeStars;

  if (!won) {
    return { firstClearToday: false, coinsAwarded: 0, newStreak: state.streak };
  }

  const firstClearToday = !state.todayCleared;
  if (firstClearToday) {
    const gap = dayDiff(state.lastClearedDate, dateKey);
    if (gap === 1) {
      state.streak += 1;
    } else if (gap === 0) {
      // Already counted for this calendar day
    } else {
      state.streak = 1;
      state.claimedStreak3Cycle = 0;
      state.claimedStreak7Cycle = 0;
    }
    state.lastClearedDate = dateKey;
    state.todayCleared = true;
    if (state.streak > state.bestStreak) {
      state.bestStreak = state.streak;
    }
  }

  return {
    firstClearToday,
    coinsAwarded: firstClearToday ? DAILY_FIRST_CLEAR_COINS : DAILY_REPLAY_COINS,
    newStreak: state.streak,
  };
}

export function getStreakCycle(streak: number, milestone: 3 | 7): number {
  return Math.floor(Math.max(0, streak) / milestone);
}

export function canClaimStreakChest(
  state: DailyChallengeState,
  milestone: 3 | 7,
): boolean {
  const cycle = getStreakCycle(state.streak, milestone);
  if (cycle < 1) return false;
  return milestone === 3
    ? cycle > state.claimedStreak3Cycle
    : cycle > state.claimedStreak7Cycle;
}

export function claimStreakChest(
  state: DailyChallengeState,
  milestone: 3 | 7,
): number {
  if (!canClaimStreakChest(state, milestone)) return 0;
  const cycle = getStreakCycle(state.streak, milestone);
  if (milestone === 3) {
    state.claimedStreak3Cycle = cycle;
    return STREAK_CHEST_3_COINS;
  }
  state.claimedStreak7Cycle = cycle;
  return STREAK_CHEST_7_COINS;
}

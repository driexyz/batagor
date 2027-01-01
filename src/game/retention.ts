import type {
  BladeId,
  CheckInState,
  DailyMissionItem,
  DailyMissionsState,
  EntityId,
  SaveData,
  TitleBadgeId,
} from '../types/contracts';
import {
  BLADE_DEFS,
  BOARD_DEFS,
  COMEDY_ENTITY_IDS,
  CORE_SNACK_IDS,
  JBR_SNACK_IDS,
  JTG_SNACK_IDS,
  JTM_SNACK_IDS,
} from './catalog';
import { BOWL_DEFS, PLATE_DEFS, TOPPER_DEFS } from './platingShop';
import { getLocalDateKey } from './dailyMissions';

export const MAX_STREAK_SHIELDS = 3;
export const STREAK_SHIELD_PRICE = 150;
export const DAILY_SHARE_BONUS_COINS = 25;
export const BLADE_TRIAL_DURATION_MS = 24 * 60 * 60 * 1000;
export const KOLEKTOR_RESEP_THRESHOLD = 10;

export type CheckInRewardKind = 'coins' | 'shield' | 'trial_blade' | 'day7_bundle';

export interface CheckInDayReward {
  day: number; // 1..7
  kind: CheckInRewardKind;
  coins: number;
  shields?: number;
  badge?: TitleBadgeId;
}

export const CHECKIN_REWARDS: readonly CheckInDayReward[] = [
  { day: 1, kind: 'coins', coins: 50 },
  { day: 2, kind: 'coins', coins: 100 },
  { day: 3, kind: 'shield', coins: 0, shields: 1 },
  { day: 4, kind: 'coins', coins: 150 },
  { day: 5, kind: 'trial_blade', coins: 200 }, // 24h trial if unowned blade exists, else +200 coins
  { day: 6, kind: 'coins', coins: 250 },
  { day: 7, kind: 'day7_bundle', coins: 400, badge: 'stempel_emas' }, // Cycle >= 1 grants 500 coins
];

export function createDefaultCheckIn(): CheckInState {
  return {
    daysClaimed: 0,
    cycle: 0,
    lastClaimDate: null,
    trialBladeId: null,
    trialExpiresAt: 0,
  };
}

function safeInt(val: unknown, fallback = 0, min = 0, max = 9999999): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function sanitizeCheckIn(raw: unknown): CheckInState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultCheckIn();
  }
  const obj = raw as Record<string, unknown>;
  const validDate =
    typeof obj.lastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastClaimDate)
      ? obj.lastClaimDate
      : null;
  const trialBladeId =
    typeof obj.trialBladeId === 'string' && obj.trialBladeId in BLADE_DEFS
      ? (obj.trialBladeId as BladeId)
      : null;
  return {
    daysClaimed: safeInt(obj.daysClaimed, 0, 0, 7),
    cycle: safeInt(obj.cycle, 0, 0, 9999),
    lastClaimDate: validDate,
    trialBladeId,
    trialExpiresAt:
      typeof obj.trialExpiresAt === 'number' && Number.isFinite(obj.trialExpiresAt)
        ? Math.max(0, obj.trialExpiresAt)
        : 0,
  };
}

export function canClaimDailyCheckIn(
  checkIn: CheckInState,
  dateKey: string = getLocalDateKey(),
): boolean {
  return checkIn.lastClaimDate !== dateKey;
}

export function getNextCheckInDay(checkIn: CheckInState): number {
  return checkIn.daysClaimed >= 7 ? 1 : checkIn.daysClaimed + 1;
}

export interface ClaimCheckInResult {
  claimed: boolean;
  day: number;
  coinsGranted: number;
  shieldsGranted: number;
  trialBladeId: BladeId | null;
  badgeUnlocked: TitleBadgeId | null;
}

/**
 * Cumulative 7-day check-in ("Absen Warung"):
 * missing a calendar day NEVER resets daysClaimed!
 */
export function claimDailyCheckIn(
  save: SaveData,
  dateKey: string = getLocalDateKey(),
  nowMs: number = Date.now(),
): ClaimCheckInResult {
  if (!save.checkIn) {
    save.checkIn = createDefaultCheckIn();
  }
  const ci = save.checkIn;
  if (!canClaimDailyCheckIn(ci, dateKey)) {
    return {
      claimed: false,
      day: ci.daysClaimed,
      coinsGranted: 0,
      shieldsGranted: 0,
      trialBladeId: null,
      badgeUnlocked: null,
    };
  }

  // Wrap cleanly after completing a 7-day cycle
  if (ci.daysClaimed >= 7) {
    ci.daysClaimed = 0;
    ci.cycle += 1;
  }

  const nextDay = ci.daysClaimed + 1;
  const def = CHECKIN_REWARDS[nextDay - 1];
  ci.daysClaimed = nextDay;
  ci.lastClaimDate = dateKey;

  let coinsGranted = 0;
  let shieldsGranted = 0;
  let trialBladeId: BladeId | null = null;
  let badgeUnlocked: TitleBadgeId | null = null;

  if (def.kind === 'coins') {
    coinsGranted = def.coins;
    save.coins += coinsGranted;
  } else if (def.kind === 'shield') {
    const prev = save.dailyChallenge.streakShields;
    const next = Math.min(MAX_STREAK_SHIELDS, prev + (def.shields ?? 1));
    shieldsGranted = next - prev;
    save.dailyChallenge.streakShields = next;
    // If already capped at 3 shields, compensate gracefully with coins
    if (shieldsGranted === 0) {
      coinsGranted = STREAK_SHIELD_PRICE;
      save.coins += coinsGranted;
    }
  } else if (def.kind === 'trial_blade') {
    const allBlades = Object.keys(BLADE_DEFS) as BladeId[];
    const unowned = allBlades.find((id) => !save.unlockedBlades.includes(id));
    if (unowned) {
      ci.trialBladeId = unowned;
      ci.trialExpiresAt = nowMs + BLADE_TRIAL_DURATION_MS;
      trialBladeId = unowned;
    } else {
      coinsGranted = def.coins;
      save.coins += coinsGranted;
    }
  } else if (def.kind === 'day7_bundle') {
    coinsGranted = ci.cycle === 0 ? def.coins : 500;
    save.coins += coinsGranted;
    if (ci.cycle === 0 && def.badge && !save.unlockedTitleBadges.includes(def.badge)) {
      save.unlockedTitleBadges.push(def.badge);
      badgeUnlocked = def.badge;
    }
  }

  return {
    claimed: true,
    day: nextDay,
    coinsGranted,
    shieldsGranted,
    trialBladeId,
    badgeUnlocked,
  };
}

export function isBladeTrialActive(
  checkIn: CheckInState | undefined,
  bladeId: BladeId,
  nowMs: number = Date.now(),
): boolean {
  if (!checkIn || !checkIn.trialBladeId) return false;
  return checkIn.trialBladeId === bladeId && checkIn.trialExpiresAt > nowMs;
}

export function getActiveTrialBlade(
  save: SaveData,
  nowMs: number = Date.now(),
): BladeId | null {
  const trial = save.checkIn?.trialBladeId;
  if (!trial) return null;
  if (save.unlockedBlades.includes(trial)) return null;
  return save.checkIn.trialExpiresAt > nowMs ? trial : null;
}

export function buyStreakShield(save: SaveData): 'bought' | 'max' | 'insufficient' {
  if (save.dailyChallenge.streakShields >= MAX_STREAK_SHIELDS) return 'max';
  if (save.coins < STREAK_SHIELD_PRICE) return 'insufficient';
  save.coins -= STREAK_SHIELD_PRICE;
  save.dailyChallenge.streakShields += 1;
  return 'bought';
}

// === Buku Resep Mang (31-Entity Culinary Compendium & 4-Tier Mastery) ===

export type RecipeCategory = 'bandung' | 'jabar' | 'jateng' | 'jatim' | 'special' | 'comedy';

export interface RecipeBookEntry {
  id: EntityId;
  category: RecipeCategory;
  originCode:
    | 'BDG'
    | 'SBG'
    | 'CRB'
    | 'GRT'
    | 'TSK'
    | 'SMG'
    | 'JOG'
    | 'PWT'
    | 'SLO'
    | 'SBY'
    | 'MLG'
    | 'BWI'
    | 'MDN'
    | 'SPC'
    | 'LOL';
}

export const RECIPE_MASTERY_TIERS = [
  { tier: 1, threshold: 15, rewardCoins: 25 },
  { tier: 2, threshold: 75, rewardCoins: 50 },
  { tier: 3, threshold: 200, rewardCoins: 100 },
  { tier: 4, threshold: 500, rewardCoins: 150 },
] as const;

export const RECIPE_BOOK_ENTRIES: readonly RecipeBookEntry[] = [
  ...CORE_SNACK_IDS.map((id) => ({
    id,
    category: 'bandung' as const,
    originCode: 'BDG' as const,
  })),
  ...JBR_SNACK_IDS.map((id) => ({
    id,
    category: 'jabar' as const,
    originCode:
      id === 'nanas_madu'
        ? ('SBG' as const)
        : id === 'udang_pesisir'
          ? ('CRB' as const)
          : id === 'kerupuk_seblak'
            ? ('GRT' as const)
            : ('TSK' as const),
  })),
  ...JTG_SNACK_IDS.map((id) => ({
    id,
    category: 'jateng' as const,
    originCode:
      id === 'lumpia_semarang'
        ? ('SMG' as const)
        : id === 'bakpia_pathok'
          ? ('JOG' as const)
          : id === 'tempe_mendoan'
            ? ('PWT' as const)
            : ('SLO' as const),
  })),
  ...JTM_SNACK_IDS.map((id) => ({
    id,
    category: 'jatim' as const,
    originCode:
      id === 'ote_ote'
        ? ('SBY' as const)
        : id === 'sempol_malang'
          ? ('MLG' as const)
          : id === 'tahu_walik'
            ? ('BWI' as const)
            : ('MDN' as const),
  })),
  { id: 'jeruk_limau', category: 'special', originCode: 'SPC' },
  { id: 'batagor_emas', category: 'special', originCode: 'SPC' },
  { id: 'batagor_kuah', category: 'special', originCode: 'SPC' },
  ...COMEDY_ENTITY_IDS.map((id) => ({
    id,
    category: 'comedy' as const,
    originCode: 'LOL' as const,
  })),
];

export const RECIPE_BOOK_PAGE_SIZE = 9; // 3x3 grid

export function getRecipeBookPageCount(): number {
  return Math.max(1, Math.ceil(RECIPE_BOOK_ENTRIES.length / RECIPE_BOOK_PAGE_SIZE));
}

export function getRecipeTier(count: number): number {
  let tier = 0;
  for (let i = 0; i < RECIPE_MASTERY_TIERS.length; i += 1) {
    if (count >= RECIPE_MASTERY_TIERS[i].threshold) {
      tier = RECIPE_MASTERY_TIERS[i].tier;
    }
  }
  return tier;
}

export function getNextRecipeThreshold(count: number): number {
  for (let i = 0; i < RECIPE_MASTERY_TIERS.length; i += 1) {
    if (count < RECIPE_MASTERY_TIERS[i].threshold) {
      return RECIPE_MASTERY_TIERS[i].threshold;
    }
  }
  return RECIPE_MASTERY_TIERS[RECIPE_MASTERY_TIERS.length - 1].threshold;
}

export function getClaimableRecipeRewardCoins(save: SaveData, entityId: EntityId): number {
  const count = save.snackCounts[entityId] ?? 0;
  const reached = getRecipeTier(count);
  const claimed = save.snackMasteryClaimed[entityId] ?? 0;
  if (reached <= claimed) return 0;
  let coins = 0;
  for (let i = 0; i < RECIPE_MASTERY_TIERS.length; i += 1) {
    const t = RECIPE_MASTERY_TIERS[i];
    if (t.tier > claimed && t.tier <= reached) {
      coins += t.rewardCoins;
    }
  }
  return coins;
}

export function countClaimableRecipeRewards(save: SaveData): number {
  let total = 0;
  for (let i = 0; i < RECIPE_BOOK_ENTRIES.length; i += 1) {
    if (getClaimableRecipeRewardCoins(save, RECIPE_BOOK_ENTRIES[i].id) > 0) {
      total += 1;
    }
  }
  return total;
}

export function claimRecipeMastery(
  save: SaveData,
  entityId: EntityId,
): { coinsGranted: number; newTier: number; badgeUnlocked: TitleBadgeId | null } {
  const count = save.snackCounts[entityId] ?? 0;
  const reached = getRecipeTier(count);
  const claimed = save.snackMasteryClaimed[entityId] ?? 0;
  if (reached <= claimed) {
    return { coinsGranted: 0, newTier: claimed, badgeUnlocked: null };
  }
  const coinsGranted = getClaimableRecipeRewardCoins(save, entityId);
  save.snackMasteryClaimed[entityId] = reached;
  save.coins += coinsGranted;

  let badgeUnlocked: TitleBadgeId | null = null;
  const tier2Count = RECIPE_BOOK_ENTRIES.filter(
    (entry) => getRecipeTier(save.snackCounts[entry.id] ?? 0) >= 2,
  ).length;
  if (
    tier2Count >= KOLEKTOR_RESEP_THRESHOLD &&
    !save.unlockedTitleBadges.includes('kolektor_resep')
  ) {
    save.unlockedTitleBadges.push('kolektor_resep');
    badgeUnlocked = 'kolektor_resep';
  }

  return { coinsGranted, newTier: reached, badgeUnlocked };
}

export function unlockTitleBadge(save: SaveData, badge: TitleBadgeId): boolean {
  if (save.unlockedTitleBadges.includes(badge)) return false;
  save.unlockedTitleBadges.push(badge);
  return true;
}

const BADGE_PRIORITY: readonly TitleBadgeId[] = [
  'sultan_pedas',
  'kelana_jatim',
  'kelana_jateng',
  'kelana_jabar',
  'juragan_malam',
  'golden_crown',
  'kolektor_resep',
  'stempel_emas',
  'juragan_tur',
];

export function getHighestTitleBadge(save: SaveData): TitleBadgeId | null {
  for (let i = 0; i < BADGE_PRIORITY.length; i += 1) {
    const id = BADGE_PRIORITY[i];
    if (save.unlockedTitleBadges.includes(id)) return id;
  }
  // Backwards compatibility with Star Vault stars even before badges were written
  const bdg = save.saga.regions.bandung;
  if (bdg) {
    let stars = 0;
    for (const k of Object.keys(bdg.stars)) stars += Math.min(3, Math.max(0, bdg.stars[k] ?? 0));
    if (stars >= 210) return 'sultan_pedas';
    if (stars >= 105) return 'golden_crown';
    if (stars >= 60) return 'juragan_tur';
  }
  return null;
}

export function canAffordAnyShopItem(save: SaveData): boolean {
  const coins = save.coins;
  for (const id of Object.keys(BLADE_DEFS) as Array<keyof typeof BLADE_DEFS>) {
    if (!save.unlockedBlades.includes(id) && coins >= BLADE_DEFS[id].price) {
      return true;
    }
  }
  for (const id of Object.keys(BOARD_DEFS) as Array<keyof typeof BOARD_DEFS>) {
    if (!save.unlockedBoards.includes(id) && coins >= BOARD_DEFS[id].price) {
      return true;
    }
  }
  for (const id of Object.keys(PLATE_DEFS) as Array<keyof typeof PLATE_DEFS>) {
    if (!save.unlockedPlates.includes(id) && coins >= PLATE_DEFS[id].price) {
      return true;
    }
  }
  for (const id of Object.keys(BOWL_DEFS) as Array<keyof typeof BOWL_DEFS>) {
    if (!save.unlockedBowls.includes(id) && coins >= BOWL_DEFS[id].price) {
      return true;
    }
  }
  for (const id of Object.keys(TOPPER_DEFS) as Array<keyof typeof TOPPER_DEFS>) {
    const def = TOPPER_DEFS[id];
    if (!def.freeAtBandungStars && !save.unlockedToppers.includes(id) && coins >= def.price) {
      return true;
    }
  }
  return false;
}

export function findNearCompleteDailyMission(
  dm: DailyMissionsState,
): DailyMissionItem | null {
  let best: DailyMissionItem | null = null;
  let bestRatio = 0;
  for (let i = 0; i < dm.missions.length; i += 1) {
    const m = dm.missions[i];
    if (m.claimed || m.progress >= m.target) continue;
    const ratio = m.progress / Math.max(1, m.target);
    if (ratio >= 0.7 && ratio > bestRatio) {
      best = m;
      bestRatio = ratio;
    }
  }
  return best;
}

export function countAllDailyHubBadges(save: SaveData, dateKey: string = getLocalDateKey()): number {
  const dm = save.dailyMissions;
  const missionsClaimable =
    dm.missions.filter((m) => !m.claimed && m.progress >= m.target).length +
    (!dm.allBonusClaimed && dm.missions.every((m) => m.progress >= m.target) ? 1 : 0);
  const dc = save.dailyChallenge;
  const checkInReady = canClaimDailyCheckIn(save.checkIn, dateKey) ? 1 : 0;
  const challengeReady =
    (!dc.todayCleared ? 1 : 0) +
    (dc.pendingStreakRescue > 0 ? 1 : 0) +
    (Math.floor(Math.max(0, dc.streak) / 3) > dc.claimedStreak3Cycle ? 1 : 0) +
    (Math.floor(Math.max(0, dc.streak) / 7) > dc.claimedStreak7Cycle ? 1 : 0);
  return checkInReady + missionsClaimable + challengeReady;
}

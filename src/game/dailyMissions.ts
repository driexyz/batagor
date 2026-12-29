import type {
  DailyMissionItem,
  DailyMissionKind,
  DailyMissionsState,
  GameMode,
  SaveData,
  SliceableEntityId,
} from '../types/contracts';
import { CORE_SNACK_IDS, SLICEABLE_ENTITY_IDS } from './catalog';

export const DAILY_ALL_BONUS_COINS = 75;

const VALID_KINDS: readonly DailyMissionKind[] = [
  'slice_any',
  'slice_snack',
  'combos',
  'play_saga',
  'plate_mountain',
  'slice_golden',
  'clean_run',
  'earn_coins',
];

const DAILY_SNACK_POOL: readonly SliceableEntityId[] = [
  'batagor_tahu',
  'siomay_goreng',
  'pangsit_goreng',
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

export interface DailyRunSummary {
  mode: GameMode;
  totalSliced: number;
  entityCounts: Partial<Record<SliceableEntityId, number>>;
  combosLanded: number;
  goldenHits: number;
  hazardHits: number;
  coinsEarned: number;
  sagaWon: boolean;
}

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFrom<T>(arr: readonly T[], seed: number): T {
  const idx = seed % arr.length;
  return arr[idx < 0 ? 0 : idx];
}

export function generateDailyMissions(
  dateKey: string,
  includeJabar = false,
): DailyMissionsState {
  const baseHash = hashString(`batagor-daily-${dateKey}`);
  const slot1UseSnack = (baseHash & 1) === 1;
  const snackPool = includeJabar
    ? [...DAILY_SNACK_POOL, ...DAILY_JBR_SNACKS]
    : DAILY_SNACK_POOL;
  const snackEntity = pickFrom(snackPool, baseHash >>> 2);

  // Slot 1: Core slicing volume or specific Bandung snack
  const m1: DailyMissionItem = slot1UseSnack
    ? {
        id: 'daily_1',
        kind: 'slice_snack',
        targetEntity: snackEntity,
        target: 10 + ((baseHash >>> 5) % 3) * 5,
        progress: 0,
        rewardCoins: 45,
        claimed: false,
      }
    : {
        id: 'daily_1',
        kind: 'slice_any',
        target: 45 + ((baseHash >>> 5) % 3) * 15,
        progress: 0,
        rewardCoins: 40,
        claimed: false,
      };

  // Slot 2: Skill (combos, golden hits, clean run, or plate mountain)
  const slot2Kinds: readonly DailyMissionKind[] = [
    'combos',
    'slice_golden',
    'plate_mountain',
    'clean_run',
  ];
  const slot2Kind = pickFrom(slot2Kinds, baseHash >>> 9);
  let m2: DailyMissionItem;
  switch (slot2Kind) {
    case 'combos':
      m2 = {
        id: 'daily_2',
        kind: 'combos',
        target: 4 + ((baseHash >>> 12) % 3),
        progress: 0,
        rewardCoins: 50,
        claimed: false,
      };
      break;
    case 'slice_golden':
      m2 = {
        id: 'daily_2',
        kind: 'slice_golden',
        target: 6 + ((baseHash >>> 12) % 3) * 2,
        progress: 0,
        rewardCoins: 55,
        claimed: false,
      };
      break;
    case 'plate_mountain':
      m2 = {
        id: 'daily_2',
        kind: 'plate_mountain',
        target: 25 + ((baseHash >>> 12) % 3) * 10,
        progress: 0,
        rewardCoins: 50,
        claimed: false,
      };
      break;
    default:
      m2 = {
        id: 'daily_2',
        kind: 'clean_run',
        target: 1,
        progress: 0,
        rewardCoins: 55,
        claimed: false,
      };
      break;
  }

  // Slot 3: Mode engagement (Tur Bandung stages or earning Koin)
  const slot3Saga = ((baseHash >>> 16) % 3) !== 0;
  const m3: DailyMissionItem = slot3Saga
    ? {
        id: 'daily_3',
        kind: 'play_saga',
        target: 2,
        progress: 0,
        rewardCoins: 65,
        claimed: false,
      }
    : {
        id: 'daily_3',
        kind: 'earn_coins',
        target: 60 + ((baseHash >>> 19) % 3) * 20,
        progress: 0,
        rewardCoins: 60,
        claimed: false,
      };

  return {
    dateKey,
    missions: [m1, m2, m3],
    allBonusClaimed: false,
  };
}

function isSliceableId(val: unknown): val is SliceableEntityId {
  return typeof val === 'string' && (SLICEABLE_ENTITY_IDS as readonly string[]).includes(val);
}

function isValidMissionKind(val: unknown): val is DailyMissionKind {
  return typeof val === 'string' && (VALID_KINDS as readonly string[]).includes(val);
}

function safeInt(val: unknown, fallback = 0, min = 0, max = 100000): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function sanitizeDailyMissions(
  raw: unknown,
  fallbackDateKey: string = getLocalDateKey(),
): DailyMissionsState {
  if (!raw || typeof raw !== 'object') {
    return generateDailyMissions(fallbackDateKey);
  }
  const obj = raw as Record<string, unknown>;
  const dateKey =
    typeof obj.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey)
      ? obj.dateKey
      : fallbackDateKey;

  if (!Array.isArray(obj.missions) || obj.missions.length !== 3) {
    return generateDailyMissions(dateKey);
  }

  const missions: DailyMissionItem[] = [];
  for (let i = 0; i < obj.missions.length; i += 1) {
    const entry = obj.missions[i];
    if (!entry || typeof entry !== 'object') {
      return generateDailyMissions(dateKey);
    }
    const m = entry as Record<string, unknown>;
    if (!isValidMissionKind(m.kind)) {
      return generateDailyMissions(dateKey);
    }
    const target = safeInt(m.target, 1, 1, 999);
    const progress = safeInt(m.progress, 0, 0, target);
    const targetEntity = isSliceableId(m.targetEntity)
      ? m.targetEntity
      : m.kind === 'slice_snack'
        ? CORE_SNACK_IDS[0]
        : undefined;
    missions.push({
      id: typeof m.id === 'string' && m.id.length > 0 ? m.id : `daily_${i + 1}`,
      kind: m.kind,
      ...(targetEntity ? { targetEntity } : {}),
      target,
      progress,
      rewardCoins: safeInt(m.rewardCoins, 40, 10, 500),
      claimed: Boolean(m.claimed),
    });
  }

  return {
    dateKey,
    missions,
    allBonusClaimed: Boolean(obj.allBonusClaimed),
  };
}

export function ensureDailyMissionsFresh(
  save: SaveData,
  dateKey: string = getLocalDateKey(),
): boolean {
  if (!save.dailyMissions || save.dailyMissions.dateKey !== dateKey) {
    const bdg = save.saga?.regions?.bandung;
    const includeJabar = Boolean(
      bdg && (bdg.highestUnlocked >= 36 || (bdg.stars['35'] ?? 0) >= 1),
    );
    save.dailyMissions = generateDailyMissions(dateKey, includeJabar);
    return true;
  }
  return false;
}

export function applyRunToDailyMissions(
  state: DailyMissionsState,
  summary: DailyRunSummary,
): number {
  let newlyCompleted = 0;
  for (let i = 0; i < state.missions.length; i += 1) {
    const m = state.missions[i];
    const wasDone = m.progress >= m.target;
    let delta = 0;
    switch (m.kind) {
      case 'slice_any':
        delta = Math.max(0, summary.totalSliced);
        break;
      case 'slice_snack':
        delta = m.targetEntity ? Math.max(0, summary.entityCounts[m.targetEntity] ?? 0) : 0;
        break;
      case 'combos':
        delta = Math.max(0, summary.combosLanded);
        break;
      case 'play_saga':
        delta = summary.mode === 'saga' ? 1 : 0;
        break;
      case 'plate_mountain':
        if (summary.totalSliced >= m.target) {
          m.progress = m.target;
        } else {
          m.progress = Math.max(m.progress, summary.totalSliced);
        }
        break;
      case 'slice_golden':
        delta = Math.max(0, summary.goldenHits);
        break;
      case 'clean_run':
        if (summary.totalSliced >= 12 && summary.hazardHits === 0) {
          delta = 1;
        }
        break;
      case 'earn_coins':
        delta = Math.max(0, summary.coinsEarned);
        break;
    }

    if (delta > 0) {
      m.progress = Math.min(m.target, m.progress + delta);
    }
    if (!wasDone && m.progress >= m.target) {
      newlyCompleted += 1;
    }
  }
  return newlyCompleted;
}

export function claimDailyMission(
  state: DailyMissionsState,
  missionId: string,
): number {
  for (let i = 0; i < state.missions.length; i += 1) {
    const m = state.missions[i];
    if (m.id === missionId && m.progress >= m.target && !m.claimed) {
      m.claimed = true;
      return m.rewardCoins;
    }
  }
  return 0;
}

export function areAllDailyMissionsComplete(state: DailyMissionsState): boolean {
  return (
    state.missions.length === 3 &&
    state.missions.every((m) => m.progress >= m.target)
  );
}

export function claimDailyAllBonus(state: DailyMissionsState): number {
  if (state.allBonusClaimed || !areAllDailyMissionsComplete(state)) {
    return 0;
  }
  state.allBonusClaimed = true;
  return DAILY_ALL_BONUS_COINS;
}

export function countClaimableDailyRewards(state: DailyMissionsState): number {
  let count = 0;
  for (let i = 0; i < state.missions.length; i += 1) {
    const m = state.missions[i];
    if (m.progress >= m.target && !m.claimed) {
      count += 1;
    }
  }
  if (areAllDailyMissionsComplete(state) && !state.allBonusClaimed) {
    count += 1;
  }
  return count;
}

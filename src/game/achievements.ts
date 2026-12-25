import type { AchievementId, SaveData } from '../types/contracts';

export const ACHIEVEMENT_REWARD_COINS = 50;

export const ACHIEVEMENT_LIST: readonly AchievementId[] = [
  'master_cibadak',
  'sultan_gedung_sate',
  'anti_tutung',
  'juragan_tur_bandung',
  'raja_pedas',
  'gunung_everest',
];

export interface AchievementDef {
  id: AchievementId;
  rewardCoins: number;
  icon: 'cart' | 'sate' | 'shield' | 'crown' | 'flame' | 'mountain';
}

export const ACHIEVEMENT_DEFS: Record<AchievementId, AchievementDef> = {
  master_cibadak: {
    id: 'master_cibadak',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'cart',
  },
  sultan_gedung_sate: {
    id: 'sultan_gedung_sate',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'sate',
  },
  anti_tutung: {
    id: 'anti_tutung',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'shield',
  },
  juragan_tur_bandung: {
    id: 'juragan_tur_bandung',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'crown',
  },
  raja_pedas: {
    id: 'raja_pedas',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'flame',
  },
  gunung_everest: {
    id: 'gunung_everest',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'mountain',
  },
};

export interface AchievementRunContext {
  totalSlicedInRun?: number;
  hazardHitsInRun?: number;
  completedRun?: boolean;
}

/**
 * Evaluates all 6 Liga Juragan achievements against current SaveData and optional run context.
 * Mutates save.unlockedAchievements & grants +50 Koin Kacang per newly unlocked achievement.
 */
export function evaluateAchievements(
  save: SaveData,
  ctx?: AchievementRunContext,
): AchievementId[] {
  const progress = save.saga.regions.bandung;
  const unlockedSet = new Set<AchievementId>(save.unlockedAchievements);
  const newlyUnlocked: AchievementId[] = [];

  const grant = (id: AchievementId, condition: boolean) => {
    if (!condition || unlockedSet.has(id)) return;
    unlockedSet.add(id);
    save.unlockedAchievements.push(id);
    save.coins += ACHIEVEMENT_DEFS[id].rewardCoins;
    newlyUnlocked.push(id);
  };

  // 1. Clear Chapter 1 Boss (Stage 5)
  grant('master_cibadak', (progress.stars['5'] ?? 0) >= 1);

  // 2. Clear Chapter 4 Gedung Sate Boss (Stage 20) OR own Gedung Sate board
  grant(
    'sultan_gedung_sate',
    (progress.stars['20'] ?? 0) >= 1 || save.unlockedBoards.includes('gedung_sate'),
  );

  // 3. Complete any run with 25+ slices and 0 hazard hits
  grant(
    'anti_tutung',
    Boolean(
      ctx?.completedRun &&
        (ctx.totalSlicedInRun ?? 0) >= 25 &&
        (ctx.hazardHitsInRun ?? 0) === 0,
    ),
  );

  // 4. Complete Bandung Normal Tour (Stage 35)
  grant('juragan_tur_bandung', (progress.stars['35'] ?? 0) >= 1);

  // 5. Complete Bandung Mode Pedas (Stage 70)
  grant('raja_pedas', (progress.stars['70'] ?? 0) >= 1);

  // 6. Stack 200+ slices in a single run (Gunung Batagor / Batagor Everest!)
  grant('gunung_everest', (ctx?.totalSlicedInRun ?? 0) >= 200);

  return newlyUnlocked;
}

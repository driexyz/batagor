import type { AchievementId, SaveData } from '../types/contracts';
import { countOwnedNonDefaultMejaSaji } from './platingShop';

export const ACHIEVEMENT_REWARD_COINS = 50;

export const ACHIEVEMENT_LIST: readonly AchievementId[] = [
  'master_cibadak',
  'sultan_gedung_sate',
  'anti_tutung',
  'juragan_tur_bandung',
  'raja_pedas',
  'gunung_everest',
  'kelana_jateng',
  'kelana_jatim',
  'shift_pemula',
  'shift_master',
  'penantang_sejati',
  'kolektor_meja_saji',
];

export interface AchievementDef {
  id: AchievementId;
  rewardCoins: number;
  icon: 'cart' | 'sate' | 'shield' | 'crown' | 'flame' | 'mountain' | 'wayang' | 'suramadu' | 'clock' | 'star' | 'swords' | 'plate';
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
  kelana_jateng: {
    id: 'kelana_jateng',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'wayang',
  },
  kelana_jatim: {
    id: 'kelana_jatim',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'suramadu',
  },
  shift_pemula: {
    id: 'shift_pemula',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'clock',
  },
  shift_master: {
    id: 'shift_master',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'star',
  },
  penantang_sejati: {
    id: 'penantang_sejati',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'swords',
  },
  kolektor_meja_saji: {
    id: 'kolektor_meja_saji',
    rewardCoins: ACHIEVEMENT_REWARD_COINS,
    icon: 'plate',
  },
};

export interface AchievementRunContext {
  totalSlicedInRun?: number;
  hazardHitsInRun?: number;
  completedRun?: boolean;
  shiftOrdersInRun?: number;
}

/**
 * Evaluates all 12 Liga Juragan achievements against current SaveData and optional run context.
 * Mutates save.unlockedAchievements & grants +50 Koin Kacang per newly unlocked achievement.
 */
export function evaluateAchievements(
  save: SaveData,
  ctx?: AchievementRunContext,
): AchievementId[] {
  const bdg = save.saga.regions.bandung;
  const jtg = save.saga.regions.jateng;
  const jtm = save.saga.regions.jatim;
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
  grant('master_cibadak', (bdg.stars['5'] ?? 0) >= 1);

  // 2. Clear Chapter 4 Gedung Sate Boss (Stage 20) OR own Gedung Sate board
  grant(
    'sultan_gedung_sate',
    (bdg.stars['20'] ?? 0) >= 1 || save.unlockedBoards.includes('gedung_sate'),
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
  grant('juragan_tur_bandung', (bdg.stars['35'] ?? 0) >= 1);

  // 5. Complete Bandung Mode Pedas (Stage 70)
  grant('raja_pedas', (bdg.stars['70'] ?? 0) >= 1);

  // 6. Stack 200+ slices in a single run (Gunung Batagor / Batagor Everest!)
  grant('gunung_everest', (ctx?.totalSlicedInRun ?? 0) >= 200);

  // 7. Complete Central Java Normal Tour (Stage 20)
  grant('kelana_jateng', Boolean(jtg && (jtg.stars['20'] ?? 0) >= 1));

  // 8. Complete East Java Normal Tour (Stage 20)
  grant('kelana_jatim', Boolean(jtm && (jtm.stars['20'] ?? 0) >= 1));

  // 9. Complete 5 orders in Shift Malam
  const bestOrders = Math.max(save.bestShiftMalamOrders ?? 0, ctx?.shiftOrdersInRun ?? 0);
  grant('shift_pemula', bestOrders >= 5);

  // 10. Complete 15 orders in Shift Malam
  grant('shift_master', bestOrders >= 15);

  // 11. Beat 1 Friend Challenge Code
  grant('penantang_sejati', (save.friendChallengesBeaten ?? 0) >= 1);

  // 12. Own >= 3 non-default Meja Saji items (plates/bowls/toppers)
  grant('kolektor_meja_saji', countOwnedNonDefaultMejaSaji(save) >= 3);

  return newlyUnlocked;
}

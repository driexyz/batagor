import { describe, expect, it } from 'vitest';
import {
  DAILY_ALL_BONUS_COINS,
  applyRunToDailyMissions,
  claimDailyAllBonus,
  claimDailyMission,
  countClaimableDailyRewards,
  ensureDailyMissionsFresh,
  generateDailyMissions,
} from '../src/game/dailyMissions';
import { createDefaultSave } from '../src/game/saveStore';

describe('Daily Missions', () => {
  it('generates deterministic 3 missions per local dateKey and rotates on new day', () => {
    const a1 = generateDailyMissions('2026-12-25');
    const a2 = generateDailyMissions('2026-12-25');
    expect(a1).toEqual(a2);
    expect(a1.missions).toHaveLength(3);

    const save = createDefaultSave('id', '2026-12-25');
    save.dailyMissions.missions[0].progress = 5;
    expect(ensureDailyMissionsFresh(save, '2026-12-25')).toBe(false);
    expect(save.dailyMissions.missions[0].progress).toBe(5);

    expect(ensureDailyMissionsFresh(save, '2026-12-26')).toBe(true);
    expect(save.dailyMissions.dateKey).toBe('2026-12-26');
    expect(save.dailyMissions.missions[0].progress).toBe(0);
  });

  it('accrues progress across runs, enforces claim idempotency, and grants 3/3 bonus', () => {
    const state = {
      dateKey: '2026-12-25',
      allBonusClaimed: false,
      missions: [
        { id: 'd1', kind: 'slice_any' as const, target: 20, progress: 0, rewardCoins: 40, claimed: false },
        { id: 'd2', kind: 'combos' as const, target: 2, progress: 0, rewardCoins: 50, claimed: false },
        { id: 'd3', kind: 'play_saga' as const, target: 1, progress: 0, rewardCoins: 60, claimed: false },
      ],
    };

    const doneNow = applyRunToDailyMissions(state, {
      mode: 'saga',
      totalSliced: 25,
      entityCounts: { batagor_tahu: 10 },
      combosLanded: 3,
      goldenHits: 0,
      hazardHits: 0,
      coinsEarned: 45,
      sagaWon: true,
    });
    expect(doneNow).toBe(3);
    expect(countClaimableDailyRewards(state)).toBe(4); // 3 missions + 1 bonus

    expect(claimDailyMission(state, 'd1')).toBe(40);
    expect(claimDailyMission(state, 'd1')).toBe(0);
    expect(claimDailyMission(state, 'd2')).toBe(50);
    expect(claimDailyMission(state, 'd3')).toBe(60);
    expect(claimDailyAllBonus(state)).toBe(DAILY_ALL_BONUS_COINS);
    expect(claimDailyAllBonus(state)).toBe(0);
    expect(countClaimableDailyRewards(state)).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENT_LIST,
  ACHIEVEMENT_REWARD_COINS,
  evaluateAchievements,
} from '../src/game/achievements';
import { ASSET_MANIFEST } from '../src/game/assetManifest';
import {
  DAILY_FIRST_CLEAR_COINS,
  DAILY_REPLAY_COINS,
  STREAK_CHEST_3_COINS,
  STREAK_CHEST_7_COINS,
  canClaimStreakChest,
  claimStreakChest,
  createDefaultDailyChallenge,
  getDailyChallengeStage,
  recordDailyChallengeResult,
} from '../src/game/dailyChallenge';
import { GameEngine } from '../src/game/engine';
import {
  BANDUNG_NORMAL_STAGES,
  BANDUNG_PEDAS_STAGES,
  SAGA_PEDAS_STAR_VAULTS,
  isPedasUnlocked,
} from '../src/game/sagaCatalog';
import { SAVE_VERSION, createDefaultSave, loadSave } from '../src/game/saveStore';

describe('v1.6.0 Mode Pedas (Stages 36-70)', () => {
  it('stays locked until Stage 35 has >= 1 star, then unlocks harder remix stages and Spicy Star Vaults', () => {
    const save = createDefaultSave('id');
    const engine = new GameEngine(save, () => 0.5);

    expect(isPedasUnlocked(engine.getSagaProgress())).toBe(false);
    expect(engine.setSagaDifficulty('pedas')).toBe(false);
    expect(engine.sagaDifficulty).toBe('normal');

    engine.getSagaProgress().stars['35'] = 1;
    engine.getSagaProgress().highestUnlocked = 36;
    expect(isPedasUnlocked(engine.getSagaProgress())).toBe(true);
    expect(engine.setSagaDifficulty('pedas')).toBe(true);
    expect(engine.sagaDifficulty).toBe('pedas');

    expect(BANDUNG_PEDAS_STAGES).toHaveLength(35);
    expect(BANDUNG_PEDAS_STAGES[0].id).toBe(36);
    expect(BANDUNG_PEDAS_STAGES[0].code).toBe('P1-1');
    expect(BANDUNG_PEDAS_STAGES[34].id).toBe(70);
    expect(BANDUNG_PEDAS_STAGES[34].code).toBe('P7-5');

    // Spicy remix stages are faster than their normal counterparts
    for (let i = 0; i < 35; i += 1) {
      expect(BANDUNG_PEDAS_STAGES[i].difficulty).toBe('pedas');
      expect(BANDUNG_PEDAS_STAGES[i].speedMultiplier ?? 1).toBeGreaterThan(
        BANDUNG_NORMAL_STAGES[i].speedMultiplier ?? 1,
      );
    }

    // Spicy Star Vault claims (125..210) grant once each
    const progress = engine.getSagaProgress();
    for (let id = 1; id <= 42; id += 1) progress.stars[String(id)] = 3; // 126 stars
    const firstVault = SAGA_PEDAS_STAR_VAULTS[0];
    expect(firstVault.starsRequired).toBe(125);
    const coinsBefore = engine.save.coins;
    expect(engine.claimSagaVault(125)).toBe(firstVault.coins);
    expect(engine.save.coins).toBe(coinsBefore + firstVault.coins);
    expect(engine.claimSagaVault(125)).toBe(0);
  });
});

describe('v1.6.0 Daily Seeded Stage & Streak Chests', () => {
  it('generates deterministic seeded stages per date and handles UTC consecutive streaks and 3/7-day chests', () => {
    const day1A = getDailyChallengeStage('2026-12-25');
    const day1B = getDailyChallengeStage('2026-12-25');
    expect(day1A).toEqual(day1B);
    expect(day1A.code).toBe('HARI');

    const dc = createDefaultDailyChallenge('2026-12-25');
    const r1 = recordDailyChallengeResult(dc, '2026-12-25', true, 60, 2);
    expect(r1.firstClearToday).toBe(true);
    expect(r1.coinsAwarded).toBe(DAILY_FIRST_CLEAR_COINS);
    expect(r1.newStreak).toBe(1);

    // Same-day replay grants replay coins without double-incrementing streak
    const r1Replay = recordDailyChallengeResult(dc, '2026-12-25', true, 80, 3);
    expect(r1Replay.firstClearToday).toBe(false);
    expect(r1Replay.coinsAwarded).toBe(DAILY_REPLAY_COINS);
    expect(dc.streak).toBe(1);
    expect(dc.todayBestScore).toBe(80);
    expect(dc.todayStars).toBe(3);

    // Consecutive days -> unlock 3-day chest (+200)
    recordDailyChallengeResult(dc, '2026-12-26', true, 55, 2);
    recordDailyChallengeResult(dc, '2026-12-27', true, 55, 2);
    expect(dc.streak).toBe(3);
    expect(canClaimStreakChest(dc, 3)).toBe(true);
    expect(claimStreakChest(dc, 3)).toBe(STREAK_CHEST_3_COINS);
    expect(canClaimStreakChest(dc, 3)).toBe(false);
    expect(claimStreakChest(dc, 3)).toBe(0);

    // Reach 7-day streak -> unlock 7-day chest (+500)
    recordDailyChallengeResult(dc, '2026-12-28', true, 55, 2);
    recordDailyChallengeResult(dc, '2026-12-29', true, 55, 2);
    recordDailyChallengeResult(dc, '2026-12-30', true, 55, 2);
    recordDailyChallengeResult(dc, '2026-12-31', true, 55, 2);
    expect(dc.streak).toBe(7);
    expect(dc.bestStreak).toBe(7);
    expect(canClaimStreakChest(dc, 7)).toBe(true);
    expect(claimStreakChest(dc, 7)).toBe(STREAK_CHEST_7_COINS);
    expect(claimStreakChest(dc, 7)).toBe(0);

    // Missing a calendar day resets streak & chest cycles while preserving bestStreak
    recordDailyChallengeResult(dc, '2027-01-03', true, 50, 1);
    expect(dc.streak).toBe(1);
    expect(dc.bestStreak).toBe(7);
    expect(dc.claimedStreak3Cycle).toBe(0);
    expect(dc.claimedStreak7Cycle).toBe(0);
  });

  it('runs a daily challenge inside GameEngine and awards first-clear then replay coins', () => {
    const save = createDefaultSave('id');
    const engine = new GameEngine(save, () => 0.5);
    engine.startDailyChallenge({ skipIntro: true }, '2026-12-25');
    expect(engine.isDailyChallengeRun).toBe(true);
    expect(engine.mode).toBe('saga');

    // Force clear via preview helper or win state
    const stage = engine.activeSagaStage!;
    engine.score = 120;
    if (stage.archetype === 'order_target' && stage.orderTargets) {
      for (const ot of stage.orderTargets) {
        for (let i = 0; i < ot.count; i += 1) {
          engine.sagaDirector!.onSnackSliced(ot.entityId);
        }
      }
    } else if (stage.archetype === 'combo_feast') {
      for (let i = 0; i < (stage.comboTarget ?? 5); i += 1) {
        engine.sagaDirector!.onCombo(3);
      }
    } else if (stage.archetype === 'plate_mountain') {
      for (let i = 0; i < (stage.plateTarget ?? 40); i += 1) {
        engine.sagaDirector!.onSnackSliced('batagor_tahu');
      }
    } else {
      engine.score = (stage.scoreTarget ?? 50) + 20;
    }
    engine.timeRemaining = 0.01;
    engine.step(0.05);

    expect(engine.lastDailyChallengeResult?.won).toBe(true);
    expect(engine.lastDailyChallengeResult?.firstClearToday).toBe(true);
    expect(engine.lastDailyChallengeResult?.coinsAwarded).toBe(DAILY_FIRST_CLEAR_COINS);
    expect(engine.save.dailyChallenge.todayCleared).toBe(true);
    expect(engine.save.dailyChallenge.streak).toBe(1);

    // Go home clears daily flag cleanly
    engine.goHome();
    expect(engine.isDailyChallengeRun).toBe(false);
    expect(engine.activeMercyBoost).toBe(false);
  });
});

describe('v1.6.0 Pre-Stage Mercy Boost', () => {
  it('tracks stageFailStreaks, applies +10s and +1 allowance with mercyBoost, and resets on win', () => {
    const save = createDefaultSave('id');
    const engine = new GameEngine(save, () => 0.5);

    // Fail Stage 2 (score_rush) 3 times
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      engine.startSagaStage(2, { skipIntro: true });
      engine.score = 1;
      engine.timeRemaining = 0.01;
      engine.step(0.05);
      expect(engine.sagaResult?.won).toBe(false);
      expect(engine.getStageFailStreak(2)).toBe(attempt);
    }

    // Start with mercyBoost -> +10s time limit
    const baseTime = engine.activeSagaStage!.timeLimitSec;
    engine.startSagaStage(2, { skipIntro: true, mercyBoost: true });
    expect(engine.activeMercyBoost).toBe(true);
    expect(engine.timeRemaining).toBe(baseTime + 10);

    // Win clears fail streak (score_rush finishes when timer expires)
    engine.score = (engine.activeSagaStage!.scoreTarget ?? 36) + 10;
    engine.timeRemaining = 0.01;
    engine.step(0.05);
    expect(engine.sagaResult?.won).toBe(true);
    expect(engine.getStageFailStreak(2)).toBe(0);

    // zero_hazard Stage 8 gets +1 hazard allowance under mercyBoost
    engine.startSagaStage(8, { skipIntro: true, mercyBoost: true });
    expect(engine.sagaDirector!.extraHazardAllowance).toBe(1);
    engine.sagaDirector!.onHazardHit();
    expect(engine.sagaDirector!.step(0.1, 10, 10).status).toBe('ongoing');

    // clean_plate Stage 22 gets +1 comedy allowance under mercyBoost
    engine.startSagaStage(22, { skipIntro: true, mercyBoost: true });
    expect(engine.sagaDirector!.extraComedyAllowance).toBe(1);
    engine.sagaDirector!.onComedyHit();
    expect(engine.sagaDirector!.step(0.1, 10, 10).status).toBe('ongoing');
  });
});

describe('v1.6.0 Liga Juragan Achievements & Voice SFX', () => {
  it('unlocks all 6 achievements once each with +50 Koin reward and emits events via openLigaJuragan', () => {
    const save = createDefaultSave('id');
    const progress = save.saga.regions.bandung;
    progress.stars['5'] = 1;
    progress.stars['20'] = 2;
    progress.stars['35'] = 3;
    progress.stars['70'] = 1;

    const first = evaluateAchievements(save, {
      completedRun: true,
      totalSlicedInRun: 210,
      hazardHitsInRun: 0,
    });
    expect(first).toHaveLength(ACHIEVEMENT_LIST.length);
    expect(save.coins).toBe(ACHIEVEMENT_LIST.length * ACHIEVEMENT_REWARD_COINS);

    // Re-evaluating never duplicates rewards
    const second = evaluateAchievements(save, {
      completedRun: true,
      totalSlicedInRun: 250,
      hazardHitsInRun: 0,
    });
    expect(second).toEqual([]);
    expect(save.coins).toBe(ACHIEVEMENT_LIST.length * ACHIEVEMENT_REWARD_COINS);

    // Owning gedung_sate triggers sultan_gedung_sate upon opening Liga Juragan
    const save2 = createDefaultSave('id');
    save2.unlockedBoards.push('gedung_sate');
    const engine2 = new GameEngine(save2, () => 0.5);
    engine2.openLigaJuragan('TITLE');
    const evs = engine2.drainEvents();
    expect(evs.some((e) => e.type === 'achievement_unlocked' && e.achievementId === 'sultan_gedung_sate')).toBe(true);
    expect(engine2.save.coins).toBe(ACHIEVEMENT_REWARD_COINS);
  });

  it('migrates v2 saves losslessly to v3 with voiceEnabled=true and registers all 7 voice MP3s', () => {
    const migrated = loadSave(
      () =>
        JSON.stringify({
          version: 2,
          coins: 550,
          bestClassic: 88,
          bestArcade: 112,
          unlockedBlades: ['pisau_dapur'],
          equippedBlade: 'pisau_dapur',
          unlockedBoards: ['gerobak_klasik'],
          equippedBoard: 'gerobak_klasik',
          locale: 'id',
          muted: false,
          revisitClaims: {},
          totalSliced: 300,
          saga: {
            activeRegion: 'bandung',
            regions: {
              bandung: {
                highestUnlocked: 12,
                stars: { '1': 3, '5': 2 },
                claimedVaults: [15],
                claimedBossChests: [5],
              },
            },
          },
        }),
      'en',
      '2026-12-25',
    );
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.version).toBe(3);
    expect(migrated.voiceEnabled).toBe(true);
    expect(migrated.saga.regions.bandung.highestUnlocked).toBe(12);
    expect(migrated.saga.regions.bandung.stageFailStreaks).toEqual({});
    expect(migrated.unlockedAchievements).toEqual([]);

    const engine = new GameEngine(migrated);
    expect(engine.toggleVoice()).toBe(false);
    expect(engine.save.voiceEnabled).toBe(false);
    expect(engine.toggleVoice()).toBe(true);

    const voiceKeys = [
      'voice_gaskeun',
      'voice_raos_pisan',
      'voice_mantap',
      'voice_kade_lada',
      'voice_aduh_tutung',
      'voice_wilujeng_tuang',
      'voice_hatur_nuhun',
    ] as const;
    for (const k of voiceKeys) {
      expect(ASSET_MANIFEST.audio[k]).toMatch(/\.mp3$/);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  getDailyChallengeStage,
  rescueDailyStreak,
  syncDailyChallengeWithShieldStatus,
} from '../src/game/dailyChallenge';
import { GameEngine, getComboTier } from '../src/game/engine';
import {
  BLADE_TRIAL_DURATION_MS,
  DAILY_SHARE_BONUS_COINS,
  KOLEKTOR_RESEP_THRESHOLD,
  MAX_STREAK_SHIELDS,
  RECIPE_BOOK_ENTRIES,
  RECIPE_BOOK_PAGE_SIZE,
  STREAK_SHIELD_PRICE,
  buyStreakShield,
  canAffordAnyShopItem,
  claimDailyCheckIn,
  claimRecipeMastery,
  findNearCompleteDailyMission,
  getActiveTrialBlade,
  getHighestTitleBadge,
  getRecipeBookPageCount,
  getRecipeTier,
} from '../src/game/retention';
import {
  SAGA_REGIONS,
  getNormalStageCount,
  getSagaMapLayout,
  hasJbrTastingTicket,
  isRegionUnlocked,
} from '../src/game/sagaCatalog';
import { SAVE_VERSION, createDefaultSave, loadSave } from '../src/game/saveStore';
import { LOGICAL_HEIGHT } from '../src/types/contracts';

describe('v1.8.0 Absen Warung (Cumulative 7-day check-in)', () => {
  it('never resets across missed days, grants Day 3 shield, Day 5 24h trial, and Day 7 Stempel Emas / cycle 1 500 coins', () => {
    const save = createDefaultSave('id');
    const baseMs = Date.now() - 7 * 86400000;

    // Day 1 -> +50 coins
    const d1 = claimDailyCheckIn(save, '2026-12-01', baseMs);
    expect(d1).toMatchObject({ claimed: true, day: 1, coinsGranted: 50, shieldsGranted: 0 });

    // Same-day duplicate rejected
    const dup = claimDailyCheckIn(save, '2026-12-01', baseMs + 1000);
    expect(dup.claimed).toBe(false);

    // Skip 4 days -> cumulative day 2 still grants +100 coins (never resets!)
    const d2 = claimDailyCheckIn(save, '2026-12-05', baseMs + 4 * 86400000);
    expect(d2).toMatchObject({ claimed: true, day: 2, coinsGranted: 100 });

    // Day 3 -> +1 Kupon Cuti shield
    const d3 = claimDailyCheckIn(save, '2026-12-06', baseMs + 5 * 86400000);
    expect(d3).toMatchObject({ claimed: true, day: 3, shieldsGranted: 1 });
    expect(save.dailyChallenge.streakShields).toBe(1);

    // Day 4 -> +150 coins
    const d4 = claimDailyCheckIn(save, '2026-12-07', baseMs + 6 * 86400000);
    expect(d4).toMatchObject({ claimed: true, day: 4, coinsGranted: 150 });

    // Day 5 -> 24h unowned blade trial (no permanent ownership grant)
    const d5Ms = baseMs + 7 * 86400000;
    const d5 = claimDailyCheckIn(save, '2026-12-08', d5Ms);
    expect(d5.claimed).toBe(true);
    expect(d5.day).toBe(5);
    expect(d5.trialBladeId).not.toBeNull();
    expect(save.unlockedBlades).not.toContain(d5.trialBladeId);
    expect(getActiveTrialBlade(save, d5Ms + 1000)).toBe(d5.trialBladeId);
    expect(getActiveTrialBlade(save, d5Ms + BLADE_TRIAL_DURATION_MS + 10)).toBeNull();

    // Active trial can be equipped in engine and reverts cleanly after expiry
    const engine = new GameEngine(save);
    expect(engine.buyOrEquipBlade(d5.trialBladeId!).action).toBe('equipped');
    expect(engine.getActiveBladeId()).toBe(d5.trialBladeId);
    save.checkIn.trialExpiresAt = Date.now() - 5000;
    expect(engine.getActiveBladeId()).toBe('pisau_dapur');

    // Day 6 -> +250 coins
    const d6 = claimDailyCheckIn(save, '2026-12-09', baseMs + 8 * 86400000);
    expect(d6).toMatchObject({ claimed: true, day: 6, coinsGranted: 250 });

    // Day 7 (cycle 0) -> +400 coins + stempel_emas badge
    const d7 = claimDailyCheckIn(save, '2026-12-10', baseMs + 9 * 86400000);
    expect(d7).toMatchObject({
      claimed: true,
      day: 7,
      coinsGranted: 400,
      badgeUnlocked: 'stempel_emas',
    });
    expect(save.unlockedTitleBadges).toContain('stempel_emas');
    expect(getHighestTitleBadge(save)).toBe('stempel_emas');

    // Cycle 1 wraps to Day 1..6 and grants 500 coins on Day 7
    for (let i = 0; i < 6; i += 1) {
      const dateStr = `2026-12-${String(11 + i).padStart(2, '0')}`;
      expect(claimDailyCheckIn(save, dateStr, baseMs + (10 + i) * 86400000).claimed).toBe(true);
    }
    expect(save.checkIn.cycle).toBe(1);
    const c1d7 = claimDailyCheckIn(save, '2026-12-17', baseMs + 16 * 86400000);
    expect(c1d7).toMatchObject({ claimed: true, day: 7, coinsGranted: 500, badgeUnlocked: null });
  });
});

describe('v1.8.0 Kupon Cuti Streak Shields & Streak Rescue', () => {
  it('enforces max 3 shields, auto-protects gap===2, offers rescue when 0 shields, and hard resets on gap>=3', () => {
    const save = createDefaultSave('id');
    save.coins = 1000;
    for (let i = 0; i < MAX_STREAK_SHIELDS; i += 1) {
      expect(buyStreakShield(save)).toBe('bought');
    }
    expect(save.dailyChallenge.streakShields).toBe(3);
    expect(save.coins).toBe(1000 - MAX_STREAK_SHIELDS * STREAK_SHIELD_PRICE);
    expect(buyStreakShield(save)).toBe('max');

    // Auto-protect gap === 2
    save.dailyChallenge.lastClearedDate = '2026-12-10';
    save.dailyChallenge.todayDateKey = '2026-12-10';
    save.dailyChallenge.streak = 5;
    const autoRes = syncDailyChallengeWithShieldStatus(save, '2026-12-12');
    expect(autoRes.shieldAutoUsed).toBe(true);
    expect(save.dailyChallenge.streak).toBe(5);
    expect(save.dailyChallenge.streakShields).toBe(2);
    expect(save.dailyChallenge.lastClearedDate).toBe('2026-12-11');

    // Gap === 2 with 0 shields -> sets pendingStreakRescue and allows ad rescue
    save.dailyChallenge.streakShields = 0;
    save.dailyChallenge.lastClearedDate = '2026-12-10';
    save.dailyChallenge.todayDateKey = '2026-12-10';
    save.dailyChallenge.streak = 6;
    const rescuePrep = syncDailyChallengeWithShieldStatus(save, '2026-12-12');
    expect(rescuePrep.shieldAutoUsed).toBe(false);
    expect(save.dailyChallenge.streak).toBe(0);
    expect(save.dailyChallenge.pendingStreakRescue).toBe(6);

    const restored = rescueDailyStreak(save.dailyChallenge, '2026-12-12');
    expect(restored).toBe(6);
    expect(save.dailyChallenge.streak).toBe(6);
    expect(save.dailyChallenge.pendingStreakRescue).toBe(0);
    expect(save.dailyChallenge.lastClearedDate).toBe('2026-12-11');

    // Gap >= 3 hard-resets both streak and pending rescue
    save.dailyChallenge.lastClearedDate = '2026-12-10';
    save.dailyChallenge.pendingStreakRescue = 4;
    syncDailyChallengeWithShieldStatus(save, '2026-12-14');
    expect(save.dailyChallenge.streak).toBe(0);
    expect(save.dailyChallenge.pendingStreakRescue).toBe(0);
  });
});

describe('v1.8.0 Buku Resep Mang (23 entries, 4 tiers, Kolektor Resep)', () => {
  it('contains all 23 unique entries across 3 pages and unlocks kolektor_resep at 10 Tier-2+ claims', () => {
    expect(RECIPE_BOOK_ENTRIES).toHaveLength(23);
    expect(RECIPE_BOOK_PAGE_SIZE).toBe(9);
    expect(getRecipeBookPageCount()).toBe(3);

    const uniqueIds = new Set(RECIPE_BOOK_ENTRIES.map((e) => e.id));
    expect(uniqueIds.size).toBe(23);

    expect(getRecipeTier(0)).toBe(0);
    expect(getRecipeTier(15)).toBe(1);
    expect(getRecipeTier(75)).toBe(2);
    expect(getRecipeTier(200)).toBe(3);
    expect(getRecipeTier(500)).toBe(4);

    const save = createDefaultSave('id');
    let lastBadge: string | null = null;
    for (let i = 0; i < KOLEKTOR_RESEP_THRESHOLD; i += 1) {
      const id = RECIPE_BOOK_ENTRIES[i].id;
      save.snackCounts[id] = 75; // Tier 2 (25 + 50 = 75 coins)
      const res = claimRecipeMastery(save, id);
      expect(res.coinsGranted).toBe(75);
      expect(res.newTier).toBe(2);
      if (res.badgeUnlocked) lastBadge = res.badgeUnlocked;
    }
    expect(lastBadge).toBe('kolektor_resep');
    expect(save.unlockedTitleBadges).toContain('kolektor_resep');
    expect(save.coins).toBe(KOLEKTOR_RESEP_THRESHOLD * 75);
  });
});

describe('v1.8.0 Tur Jawa Barat (40 stages, tasting ticket, 4 JBR snacks)', () => {
  it('defines 20 Normal + 20 Pedas JBR stages (120 stars) with cached layouts', () => {
    expect(getNormalStageCount('jabar')).toBe(20);
    expect(SAGA_REGIONS.jabar.stages).toHaveLength(40);
    expect(SAGA_REGIONS.jabar.maxStars).toBe(120);

    const normalLayout = getSagaMapLayout('jabar', 'normal');
    const pedasLayout = getSagaMapLayout('jabar', 'pedas');
    expect(normalLayout.nodes).toHaveLength(20);
    expect(pedasLayout.nodes).toHaveLength(20);
    expect(getSagaMapLayout('jabar', 'normal')).toBe(normalLayout);
  });

  it('supports 1x tasting ticket on locked JBR, then unlocks permanently after Bandung Stage 35', () => {
    const save = createDefaultSave('id');
    expect(isRegionUnlocked(save, 'jabar')).toBe(false);
    expect(hasJbrTastingTicket(save)).toBe(false);

    // Clearing Bandung Stage 15 grants 1x Subang 1-1 tasting ticket
    save.saga.regions.bandung.stars['15'] = 1;
    expect(hasJbrTastingTicket(save)).toBe(true);

    const engine = new GameEngine(save, () => 0.5);
    engine.openSagaMap(1, 'jabar');
    expect(engine.selectSagaStage(2)).toBe(false);
    expect(engine.selectSagaStage(1)).toBe(true);
    engine.startSagaStage(1, { skipIntro: true });
    expect(engine.isJbrTastingRun).toBe(true);

    // Win JBR Stage 1 (order_target: 8 nanas_madu + 6 batagor_tahu)
    for (let i = 0; i < 8; i += 1) {
      engine.entities = [];
      engine.spawnEntityForTest({ entityId: 'nanas_madu', x: 270, y: 320, vx: 0, vy: 0 });
      engine.sliceSegment(180, 320, 360, 320);
    }
    for (let i = 0; i < 6; i += 1) {
      engine.entities = [];
      engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 270, y: 320, vx: 0, vy: 0 });
      engine.sliceSegment(180, 320, 360, 320);
    }
    engine.step(0.02);
    expect(save.jbrTastingTicketUsed).toBe(true);
    expect(hasJbrTastingTicket(save)).toBe(false);
    expect(save.saga.regions.jabar?.highestUnlocked).toBe(1);

    // Unlock permanently after Bandung Stage 35 clear
    save.saga.regions.bandung.stars['35'] = 1;
    expect(isRegionUnlocked(save, 'jabar')).toBe(true);

    // Daily Challenge accepts includeJabar (14 snacks vs 10 Bandung-only snacks)
    const bdgDaily = getDailyChallengeStage('2026-12-29', false);
    const jbrDaily = getDailyChallengeStage('2026-12-29', true);
    expect(bdgDaily.allowedSnacks).toHaveLength(10);
    expect(jbrDaily.allowedSnacks).toHaveLength(14);
    expect(jbrDaily.allowedSnacks).toContain('nanas_madu');
  });

  it('executes mechanics for nanas_madu, kerupuk_seblak, kupat_tahu, and udang_pesisir', () => {
    const engine = new GameEngine(createDefaultSave('id'), () => 0.5);
    engine.startRun('arcade', { skipIntro: true });
    engine.drainEvents();

    // kupat_tahu spawns 1 non-recursive bonus tofu piece
    engine.spawnEntityForTest({ entityId: 'kupat_tahu', x: 200, y: 300 });
    engine.sliceSegment(100, 300, 300, 300);
    const kupatEvents = engine.drainEvents();
    expect(kupatEvents.some((e) => e.type === 'kupat_split')).toBe(true);
    const bonusPiece = engine.entities.find((e) => e.isKupatBonus);
    expect(bonusPiece).toBeDefined();

    // Slicing bonus piece must NOT spawn another bonus piece
    engine.sliceSegment(bonusPiece!.x - 60, bonusPiece!.y, bonusPiece!.x + 60, bonusPiece!.y);
    expect(engine.entities.filter((e) => e.isKupatBonus)).toHaveLength(0);

    // kerupuk_seblak extends comboWindowTimer
    engine.entities = [];
    engine.spawnEntityForTest({ entityId: 'kerupuk_seblak', x: 250, y: 320 });
    engine.sliceSegment(150, 320, 350, 320);
    const seblakEvents = engine.drainEvents();
    expect(seblakEvents.some((e) => e.type === 'seblak_crunch')).toBe(true);
    expect(engine.comboWindowTimer).toBeGreaterThan(0.22);

    // nanas_madu pulls nearby snack within 220px
    engine.entities = [];
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 350, y: 320, vx: 0, vy: 0 });
    engine.spawnEntityForTest({ entityId: 'nanas_madu', x: 250, y: 320, vx: 0, vy: 0 });
    engine.sliceSegment(210, 320, 290, 320);
    const nanasEvents = engine.drainEvents();
    expect(nanasEvents.some((e) => e.type === 'nanas_magnet')).toBe(true);
    const pulledTahu = engine.entities.find((e) => e.entityId === 'batagor_tahu');
    expect(pulledTahu!.vx).toBeLessThan(0);

    // udang_pesisir grants 2 pts and 1 coin
    engine.entities = [];
    const scoreBefore = engine.score;
    const bonusBefore = engine.runBonusCoins;
    engine.spawnEntityForTest({ entityId: 'udang_pesisir', x: 250, y: 320 });
    engine.sliceSegment(180, 320, 320, 320);
    expect(engine.score).toBeGreaterThanOrEqual(scoreBefore + 2);
    expect(engine.runBonusCoins).toBeGreaterThanOrEqual(bonusBefore + 1);
  });
});

describe('v1.8.0 Retention micro-hooks, WAREUG PISAN!, share bonus & v3->v4 migration', () => {
  it('supports D1 smart entry tutorial run + Day-2 hook, near-complete mission pill, shop affordability check, and daily share bonus cap', () => {
    const save = createDefaultSave('id');
    save.coins = 200;
    expect(canAffordAnyShopItem(save)).toBe(true);
    save.coins = 0;
    expect(canAffordAnyShopItem(save)).toBe(false);

    const engine = new GameEngine(save, () => 0.5);
    engine.startFirstTutorialRun({ skipIntro: true });
    expect(engine.isFirstTutorialRun).toBe(true);
    expect(engine.showDay2HookOnGameOver).toBe(false);

    // Finish tutorial stage 1 (order_target: 6 batagor_tahu + 4 siomay_goreng)
    for (let i = 0; i < 6; i += 1) {
      engine.entities = [];
      engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 270, y: 320, vx: 0, vy: 0 });
      engine.sliceSegment(180, 320, 360, 320);
    }
    for (let i = 0; i < 4; i += 1) {
      engine.entities = [];
      engine.spawnEntityForTest({ entityId: 'siomay_goreng', x: 270, y: 320, vx: 0, vy: 0 });
      engine.sliceSegment(180, 320, 360, 320);
    }
    engine.step(0.02);
    if (engine.screen === 'PLATING_OUTRO') engine.skipPlatingOutro();
    expect(engine.showDay2HookOnGameOver).toBe(true);

    // Daily share bonus +25 once per day
    expect(engine.claimDailyShareBonus('2026-12-29')).toBe(DAILY_SHARE_BONUS_COINS);
    expect(engine.claimDailyShareBonus('2026-12-29')).toBe(0);
    expect(engine.claimDailyShareBonus('2026-12-30')).toBe(DAILY_SHARE_BONUS_COINS);

    // Near-complete mission detection (>=70%, unclaimed)
    save.dailyMissions.missions[0] = {
      ...save.dailyMissions.missions[0],
      target: 10,
      progress: 8,
      claimed: false,
    };
    expect(findNearCompleteDailyMission(save.dailyMissions)?.target).toBe(10);

    // WAREUG PISAN! tier rename
    expect(getComboTier(5)).toBe('wareug_pisan');
    expect(getComboTier(6)).toBe('wareug_pisan');

    // Classic miss check skips kupat bonus pieces
    engine.startRun('classic', { skipIntro: true });
    const livesBefore = engine.lives;
    engine.entities.push({
      uid: 9999,
      entityId: 'kupat_tahu',
      x: 270,
      y: LOGICAL_HEIGHT + 95,
      vx: 0,
      vy: 120,
      radius: 34,
      rotation: 0,
      spin: 0,
      sliced: false,
      missed: false,
      enteredPlay: true,
      hitCooldown: 0,
      hoverTimer: 0,
      hasHovered: false,
      goldenHits: 0,
      pulsePhase: 0,
      isSideCannon: false,
      isMini: true,
      isKupatBonus: true,
    });
    engine.step(0.016);
    expect(engine.lives).toBe(livesBefore);
  });

  it('migrates v3 save losslessly to v4 with checkIn, snackCounts, snackMasteryClaimed, badges, and jabar region', () => {
    const migrated = loadSave(
      () =>
        JSON.stringify({
          version: 3,
          coins: 555,
          bestClassic: 88,
          bestArcade: 112,
          unlockedBlades: ['pisau_dapur', 'golok_sunda'],
          equippedBlade: 'golok_sunda',
          unlockedBoards: ['gerobak_klasik'],
          equippedBoard: 'gerobak_klasik',
          locale: 'id',
          muted: false,
          voiceEnabled: true,
          revisitClaims: {},
          totalSliced: 420,
          unlockedAchievements: ['master_cibadak'],
          saga: {
            activeRegion: 'bandung',
            regions: {
              bandung: {
                highestUnlocked: 36,
                stars: { '35': 3 },
                claimedVaults: [15],
                claimedBossChests: [5],
                stageFailStreaks: {},
              },
            },
          },
          dailyChallenge: {
            lastClearedDate: '2026-12-28',
            streak: 4,
            bestStreak: 4,
            todayDateKey: '2026-12-28',
            todayCleared: true,
            todayBestScore: 70,
            todayStars: 2,
            claimedStreak3Cycle: 1,
            claimedStreak7Cycle: 0,
          },
        }),
      'en',
      '2026-12-29',
    );
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBe(4);
    expect(migrated.coins).toBe(555);
    expect(migrated.equippedBlade).toBe('golok_sunda');
    expect(migrated.checkIn.daysClaimed).toBe(0);
    expect(migrated.snackCounts).toEqual({});
    expect(migrated.snackMasteryClaimed).toEqual({});
    expect(migrated.unlockedTitleBadges).toEqual([]);
    expect(migrated.dailyChallenge.streakShields).toBe(0);
    expect(migrated.dailyChallenge.pendingStreakRescue).toBe(0);
    expect(migrated.dailyChallenge.lastShareBonusDate).toBeNull();
    expect(migrated.saga.regions.jabar?.highestUnlocked).toBe(1);
    expect(isRegionUnlocked(migrated, 'jabar')).toBe(true);
  });
});

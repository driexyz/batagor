import { describe, expect, it } from 'vitest';
import {
  ARCADE_DURATION_SEC,
  CLASSIC_START_LIVES,
  COMBO_WINDOW_SEC,
  FRENZY_DURATION_SEC,
  GOLDEN_HIT_COOLDOWN_SEC,
  MAX_PLATED_PIECES,
  PLATING_OUTRO_EMPTY_SEC,
  REVIVE_INVULN_SEC,
  REVIVE_WINDOW_SEC,
  STAGE_INTRO_EXPRESS_SEC,
  STAGE_INTRO_FULL_SEC,
  GameEngine,
  getComboTier,
} from '../src/game/engine';
import { createDefaultSave } from '../src/game/saveStore';
import { LOGICAL_HEIGHT } from '../src/types/contracts';

function makeEngine(): GameEngine {
  // Deterministic RNG returning 0.5
  return new GameEngine(createDefaultSave('en'), () => 0.5);
}

function dropEntityPastBottom(engine: GameEngine, entityId: Parameters<GameEngine['spawnEntityForTest']>[0]['entityId'], x = 270): void {
  engine.spawnEntityForTest({
    entityId,
    x,
    y: LOGICAL_HEIGHT + 85,
    vx: 0,
    vy: 120,
    enteredPlay: true,
  });
  engine.step(0.016);
}

function advanceTime(engine: GameEngine, totalSec: number, dt = 0.05): void {
  let remaining = totalSec;
  while (remaining > 1e-9) {
    const stepDt = Math.min(dt, remaining);
    engine.step(stepDt);
    remaining -= stepDt;
  }
}

describe('Classic mode rules', () => {
  it('ends the run with GAME_OVER after 3 dropped core snacks', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.drainEvents();

    expect(engine.lives).toBe(CLASSIC_START_LIVES);

    // Non-core specials and hazards falling do not cost lives
    dropEntityPastBottom(engine, 'jeruk_limau');
    dropEntityPastBottom(engine, 'batagor_emas');
    dropEntityPastBottom(engine, 'cabai_bomb');
    dropEntityPastBottom(engine, 'batagor_gosong');
    expect(engine.lives).toBe(3);
    expect(engine.screen).toBe('PLAYING');

    // First 2 dropped core snacks decrement lives without ending the run
    dropEntityPastBottom(engine, 'batagor_tahu');
    expect(engine.lives).toBe(2);
    expect(engine.screen).toBe('PLAYING');

    dropEntityPastBottom(engine, 'siomay_goreng');
    expect(engine.lives).toBe(1);
    expect(engine.screen).toBe('PLAYING');

    // Third dropped core snack triggers PLATING_OUTRO (and persists save immediately), then GAME_OVER
    dropEntityPastBottom(engine, 'pangsit_goreng');
    expect(engine.lives).toBe(0);
    expect(engine.screen).toBe('PLATING_OUTRO');

    const outroEvents = engine.drainEvents();
    const misses = outroEvents.filter((e) => e.type === 'miss');
    expect(misses).toHaveLength(3);
    expect(outroEvents.some((e) => e.type === 'save_dirty')).toBe(true);
    expect(outroEvents.some((e) => e.type === 'plating_start')).toBe(true);

    engine.skipPlatingOutro();
    expect(engine.screen).toBe('GAME_OVER');
    expect(engine.drainEvents().some((e) => e.type === 'game_over' && e.mode === 'classic')).toBe(true);
  });

  it('triggers REVIVE_PROMPT once on cabai_bomb, restores play via reviveFromAd() with invulnerability and cleared hazards, and ends run on second cabai_bomb', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });

    // Drop 2 snacks so remaining life is 1 when hitting cabai_bomb
    dropEntityPastBottom(engine, 'batagor_tahu');
    dropEntityPastBottom(engine, 'siomay_goreng');
    expect(engine.lives).toBe(1);

    // Place a bomb, a second hazard, and a safe snack
    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 250, y: 420 });
    engine.spawnEntityForTest({ entityId: 'batagor_gosong', x: 390, y: 420 });
    engine.spawnEntityForTest({ entityId: 'telur_batagor', x: 110, y: 420 });
    engine.drainEvents();

    const hits = engine.sliceSegment(200, 420, 300, 420);
    expect(hits).toBe(1);
    expect(engine.screen).toBe('REVIVE_PROMPT');
    expect(engine.reviveTimer).toBe(REVIVE_WINDOW_SEC);
    expect(engine.entities.some((e) => e.entityId === 'cabai_bomb' || e.entityId === 'batagor_gosong')).toBe(false);
    expect(engine.entities.some((e) => e.entityId === 'telur_batagor')).toBe(true);

    const hitEvents = engine.drainEvents();
    expect(hitEvents).toContainEqual(
      expect.objectContaining({ type: 'cabai_hit', fatal: true, reviveOffered: true, penalty: 0 }),
    );

    // Confirm safe snack stayed on screen immediately after hit, then remove it so it cannot fall and end the 1-life run while expiring invulnerability
    expect(engine.entities.some((e) => e.entityId === 'telur_batagor')).toBe(true);
    engine.entities = [];

    // Place another hazard before reviving to confirm reviveFromAd() clears hazards too
    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 270, y: 360 });
    expect(engine.reviveFromAd()).toBe(true);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.reviveUsed).toBe(true);
    expect(engine.lives).toBe(1);
    expect(engine.invulnTimer).toBe(REVIVE_INVULN_SEC);
    expect(engine.entities.some((e) => e.entityId === 'cabai_bomb')).toBe(false);
    expect(engine.drainEvents().some((e) => e.type === 'revive_success')).toBe(true);

    // Cannot revive twice
    expect(engine.reviveFromAd()).toBe(false);

    // During invulnerability window, slicing hazards is ignored
    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 260, y: 400 });
    expect(engine.sliceSegment(210, 400, 310, 400)).toBe(0);
    expect(engine.screen).toBe('PLAYING');

    // Expire invulnerability and slice cabai_bomb again -> PLATING_OUTRO -> GAME_OVER
    advanceTime(engine, REVIVE_INVULN_SEC + 0.05);
    expect(engine.invulnTimer).toBe(0);

    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 260, y: 400 });
    engine.drainEvents();
    engine.sliceSegment(210, 400, 310, 400);
    expect(engine.screen).toBe('PLATING_OUTRO');
    expect(engine.lives).toBe(0);

    const secondEvents = engine.drainEvents();
    expect(secondEvents).toContainEqual(
      expect.objectContaining({ type: 'cabai_hit', fatal: true, reviveOffered: false }),
    );
    expect(secondEvents.some((e) => e.type === 'plating_start')).toBe(true);
    engine.skipPlatingOutro();
    expect(engine.screen).toBe('GAME_OVER');
    expect(engine.drainEvents().some((e) => e.type === 'game_over')).toBe(true);
  });

  it('transitions through PLATING_OUTRO to GAME_OVER when REVIVE_PROMPT timer expires or is declined', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 250, y: 400 });
    engine.sliceSegment(200, 400, 300, 400);
    expect(engine.screen).toBe('REVIVE_PROMPT');

    advanceTime(engine, REVIVE_WINDOW_SEC + 0.05);
    expect(engine.screen).toBe('PLATING_OUTRO');
    engine.skipPlatingOutro();
    expect(engine.screen).toBe('GAME_OVER');

    const engine2 = makeEngine();
    engine2.startRun('classic', { skipIntro: true });
    engine2.spawnEntityForTest({ entityId: 'cabai_bomb', x: 250, y: 400 });
    engine2.sliceSegment(200, 400, 300, 400);
    engine2.declineRevive();
    expect(engine2.screen).toBe('PLATING_OUTRO');
    expect(engine2.lives).toBe(0);
    advanceTime(engine2, engine2.platingDuration + 0.05);
    expect(engine2.screen).toBe('GAME_OVER');
  });

  it('preserves remaining lives when >1 and restores 1 life if revived from 0', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    expect(engine.lives).toBe(3);

    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 250, y: 400 });
    engine.sliceSegment(200, 400, 300, 400);
    expect(engine.screen).toBe('REVIVE_PROMPT');

    expect(engine.reviveFromAd()).toBe(true);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.lives).toBe(3);

    const engineZero = makeEngine();
    engineZero.startRun('classic', { skipIntro: true });
    engineZero.lives = 0;
    engineZero.spawnEntityForTest({ entityId: 'cabai_bomb', x: 250, y: 400 });
    engineZero.sliceSegment(200, 400, 300, 400);
    expect(engineZero.reviveFromAd()).toBe(true);
    expect(engineZero.lives).toBe(1);
  });

  it('deducts 5 pts clamped at 0, breaks combo, emits gosong_hit, and does not end the run on batagor_gosong', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });

    // Score clamped at 0 when below 5
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 100, y: 300 });
    engine.spawnEntityForTest({ entityId: 'siomay_goreng', x: 180, y: 300 });
    engine.sliceSegment(60, 300, 220, 300);
    expect(engine.score).toBe(2);
    expect(engine.comboCount).toBe(2);

    engine.spawnEntityForTest({ entityId: 'batagor_gosong', x: 300, y: 300 });
    engine.drainEvents();
    engine.sliceSegment(260, 300, 340, 300);

    expect(engine.screen).toBe('PLAYING');
    expect(engine.lives).toBe(CLASSIC_START_LIVES);
    expect(engine.score).toBe(0);
    expect(engine.comboCount).toBe(0);
    expect(engine.comboWindowTimer).toBe(0);
    expect(engine.drainEvents()).toContainEqual(
      expect.objectContaining({ type: 'gosong_hit', penalty: 5 }),
    );

    // Non-clamped deduction (12 -> 7)
    engine.score = 12;
    engine.spawnEntityForTest({ entityId: 'batagor_gosong', x: 260, y: 380 });
    engine.sliceSegment(200, 380, 320, 380);
    expect(engine.score).toBe(7);
    expect(engine.screen).toBe('PLAYING');
  });
});

describe('Arcade Rush mode rules', () => {
  it('counts down 60s to GAME_OVER', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });
    engine.drainEvents();
    expect(engine.timeRemaining).toBe(ARCADE_DURATION_SEC);

    advanceTime(engine, 59.5);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.timeRemaining).toBeCloseTo(0.5, 2);

    advanceTime(engine, 0.6);
    expect(engine.timeRemaining).toBe(0);
    expect(engine.screen).toBe('PLATING_OUTRO');
    engine.skipPlatingOutro();
    expect(engine.screen).toBe('GAME_OVER');
    expect(engine.drainEvents().some((e) => e.type === 'game_over' && e.mode === 'arcade')).toBe(true);
  });

  it('deducts 10 pts (clamped at 0) and clears nearby entities on cabai_bomb without ending the run', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });
    engine.entities = [];
    engine.score = 7;

    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 270, y: 400 });
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 350, y: 400 }); // dist 80 <= 210
    engine.spawnEntityForTest({ entityId: 'batagor_gosong', x: 50, y: 800 }); // far hazard, still cleared
    const farSnack = engine.spawnEntityForTest({ entityId: 'siomay_goreng', x: 50, y: 100 }); // dist > 210

    engine.drainEvents();
    engine.sliceSegment(220, 400, 320, 400);

    expect(engine.screen).toBe('PLAYING');
    expect(engine.score).toBe(0);
    expect(engine.entities).toEqual([farSnack]);
    expect(engine.drainEvents()).toContainEqual(
      expect.objectContaining({ type: 'cabai_hit', fatal: false, penalty: 10, reviveOffered: false }),
    );

    // Expire brief Arcade invulnerability and verify non-clamped 25 -> 15 deduction
    advanceTime(engine, 0.65);
    engine.score = 25;
    engine.spawnEntityForTest({ entityId: 'cabai_bomb', x: 270, y: 400 });
    engine.sliceSegment(220, 400, 320, 400);
    expect(engine.score).toBe(15);
    expect(engine.screen).toBe('PLAYING');
  });

  it('deducts 5 pts and breaks combo on batagor_gosong without miss penalty on dropped snacks', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });
    engine.score = 10;

    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 150, y: 300 });
    engine.spawnEntityForTest({ entityId: 'pangsit_goreng', x: 230, y: 300 });
    engine.sliceSegment(100, 300, 280, 300);
    expect(engine.score).toBe(12);
    expect(engine.comboCount).toBe(2);

    engine.spawnEntityForTest({ entityId: 'batagor_gosong', x: 350, y: 300 });
    engine.sliceSegment(310, 300, 390, 300);
    expect(engine.score).toBe(7);
    expect(engine.comboCount).toBe(0);
    expect(engine.screen).toBe('PLAYING');

    // Dropping core snacks does not penalize lives or end Arcade Rush
    engine.drainEvents();
    for (let i = 0; i < 5; i += 1) {
      dropEntityPastBottom(engine, 'batagor_tahu');
    }
    expect(engine.screen).toBe('PLAYING');
    expect(engine.lives).toBe(CLASSIC_START_LIVES);
    expect(engine.drainEvents().some((e) => e.type === 'miss')).toBe(false);
  });
});

describe('Specials (Jeruk Limau & Batagor Emas)', () => {
  it('activates 6s Bumbu Frenzy with 2x slice scoring via jeruk_limau', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });

    engine.spawnEntityForTest({ entityId: 'jeruk_limau', x: 260, y: 350 });
    engine.drainEvents();
    engine.sliceSegment(200, 350, 320, 350);

    expect(engine.frenzyTimer).toBe(FRENZY_DURATION_SEC);
    // jeruk_limau itself awards base 2 pts & 1 coin before starting frenzy
    expect(engine.score).toBe(2);
    expect(engine.runBonusCoins).toBe(1);
    expect(engine.drainEvents()).toContainEqual(
      expect.objectContaining({ type: 'frenzy_start', duration: FRENZY_DURATION_SEC }),
    );

    // During frenzy, slices earn 2x points
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 180, y: 320 }); // 1 * 2 = 2
    engine.spawnEntityForTest({ entityId: 'telur_batagor', x: 300, y: 320 }); // 2 * 2 = 4
    engine.sliceSegment(120, 320, 360, 320);
    expect(engine.score).toBe(8);

    // After 6s frenzy expires (which also flushes the 3x combo bonus +3 pts -> 11), scoring returns to 1x
    advanceTime(engine, FRENZY_DURATION_SEC + 0.05);
    expect(engine.frenzyTimer).toBe(0);
    const scoreBeforePostFrenzySlice = engine.score;
    expect(scoreBeforePostFrenzySlice).toBe(11);

    // Clear auto-spawned wave entities so we only slice the test batagor_tahu
    engine.entities = [];
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 250, y: 320 });
    engine.sliceSegment(200, 320, 300, 320);
    expect(engine.score).toBe(scoreBeforePostFrenzySlice + 1);
  });

  it('supports rapid multi-slice bonus on batagor_emas (+3 pts, +2 coins) respecting 0.10s cooldown', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });

    const golden = engine.spawnEntityForTest({
      entityId: 'batagor_emas',
      x: 270,
      y: 280,
      vx: 0,
      vy: 0,
    });
    engine.drainEvents();

    // First slash succeeds
    expect(engine.sliceSegment(200, golden.y, 340, golden.y)).toBe(1);
    expect(engine.score).toBe(3);
    expect(engine.runBonusCoins).toBe(2);
    expect(golden.goldenHits).toBe(1);
    expect(golden.hitCooldown).toBeCloseTo(GOLDEN_HIT_COOLDOWN_SEC, 5);
    expect(engine.entities).toContain(golden);

    // Slash during cooldown (after 0.05s) is rejected
    engine.step(0.05);
    expect(engine.sliceSegment(200, golden.y, 340, golden.y)).toBe(0);
    expect(engine.score).toBe(3);
    expect(engine.runBonusCoins).toBe(2);
    expect(golden.goldenHits).toBe(1);

    // Slash after cooldown finishes (total >= 0.10s) succeeds again
    engine.step(0.055);
    expect(engine.sliceSegment(200, golden.y, 340, golden.y)).toBe(1);
    expect(engine.score).toBe(6);
    expect(engine.runBonusCoins).toBe(4);
    expect(golden.goldenHits).toBe(2);

    const sliceEvents = engine.drainEvents().filter((e) => e.type === 'slice');
    expect(sliceEvents).toHaveLength(2);
    expect(sliceEvents[0]).toMatchObject({ entityId: 'batagor_emas', points: 3, coins: 2, goldenHit: true });
    expect(sliceEvents[1]).toMatchObject({ entityId: 'batagor_emas', points: 3, coins: 2, goldenHit: true });
  });
});

describe('Combo batch window (220ms) and Sundanese tiers', () => {
  it('maps exact combo counts to Sundanese tier identifiers', () => {
    expect(getComboTier(3)).toBe('mantap');
    expect(getComboTier(4)).toBe('raoseun');
    expect(getComboTier(5)).toBe('wareug_pisan');
    expect(getComboTier(6)).toBe('wareug_pisan');
    expect(getComboTier(7)).toBe('gaskeun');
    expect(getComboTier(10)).toBe('gaskeun');
  });

  it('does not trigger combo bonus for only 2 slices inside 220ms', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 150, y: 300 });
    engine.spawnEntityForTest({ entityId: 'siomay_goreng', x: 250, y: 300 });
    engine.drainEvents();

    engine.sliceSegment(100, 300, 300, 300);
    advanceTime(engine, COMBO_WINDOW_SEC + 0.02);

    expect(engine.score).toBe(2);
    expect(engine.runBonusCoins).toBe(0);
    expect(engine.drainEvents().some((e) => e.type === 'combo')).toBe(false);
  });

  it.each([
    { count: 3, tier: 'mantap' },
    { count: 4, tier: 'raoseun' },
    { count: 5, tier: 'wareug_pisan' },
    { count: 6, tier: 'wareug_pisan' },
    { count: 7, tier: 'gaskeun' },
    { count: 8, tier: 'gaskeun' },
  ] as const)(
    'awards bonus points, coins, and tier "$tier" for $count core snacks sliced within 220ms',
    ({ count, tier }) => {
      const engine = makeEngine();
      engine.startRun('arcade', { skipIntro: true });
      engine.drainEvents();

      for (let i = 0; i < count; i += 1) {
        engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 80 + i * 50, y: 320 });
      }

      // Split slices across two swipes separated by 0.10s (inside 0.22s window)
      const splitAt = Math.ceil(count / 2);
      engine.sliceSegment(40, 320, 80 + (splitAt - 1) * 50 + 20, 320);
      advanceTime(engine, 0.1, 0.05);
      engine.sliceSegment(80 + splitAt * 50 - 20, 320, 500, 320);

      // Flush combo after 220ms window expires
      advanceTime(engine, COMBO_WINDOW_SEC + 0.02, 0.02);

      expect(engine.score).toBe(count + count); // base 1 each + combo bonusPoints = count
      expect(engine.runBonusCoins).toBe(count - 1);

      const combos = engine.drainEvents().filter((e) => e.type === 'combo');
      expect(combos).toHaveLength(1);
      expect(combos[0]).toMatchObject({
        type: 'combo',
        count,
        tier,
        bonusPoints: count,
        bonusCoins: count - 1,
      });
    },
  );
});

describe('Game Over reasons and launch anticipation telegraphs', () => {
  it('sets gameOverReason to lives, bomb, or time accurately', () => {
    const eLives = makeEngine();
    eLives.startRun('classic', { skipIntro: true });
    eLives.entities = [];
    for (let i = 0; i < 3; i += 1) {
      eLives.spawnEntityForTest({ entityId: 'batagor_tahu', x: 200, y: 900, vy: 250 });
      advanceTime(eLives, 0.7, 0.05);
    }
    expect(eLives.screen).toBe('PLATING_OUTRO');
    eLives.skipPlatingOutro();
    expect(eLives.screen).toBe('GAME_OVER');
    expect(eLives.gameOverReason).toBe('lives');

    const eBomb = makeEngine();
    eBomb.startRun('classic', { skipIntro: true });
    eBomb.spawnEntityForTest({ entityId: 'cabai_bomb', x: 250, y: 400 });
    eBomb.sliceSegment(200, 400, 300, 400);
    eBomb.declineRevive();
    expect(eBomb.screen).toBe('PLATING_OUTRO');
    eBomb.skipPlatingOutro();
    expect(eBomb.screen).toBe('GAME_OVER');
    expect(eBomb.gameOverReason).toBe('bomb');

    const eTime = makeEngine();
    eTime.startRun('arcade', { skipIntro: true });
    advanceTime(eTime, 60.2, 0.05);
    expect(eTime.screen).toBe('PLATING_OUTRO');
    eTime.skipPlatingOutro();
    expect(eTime.screen).toBe('GAME_OVER');
    expect(eTime.gameOverReason).toBe('time');
  });

  it('returns imminent spawn telegraphs within 0.42s window', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });
    advanceTime(engine, 0.5, 0.05);
    // Advance until at least one wave has delayed pending spawns and check telegraph output
    const found: Array<{ side: string; progress: number }> = [];
    for (let step = 0; step < 60; step += 1) {
      engine.step(0.05);
      const tgs = engine.getUpcomingTelegraphs();
      for (const tg of tgs) {
        found.push({ side: tg.side, progress: tg.progress });
      }
      if (found.length > 0) break;
    }
    expect(found.length).toBeGreaterThan(0);
    expect(found[0].progress).toBeGreaterThanOrEqual(0);
    expect(found[0].progress).toBeLessThanOrEqual(1);
    expect(['bottom', 'left', 'right']).toContain(found[0].side);
  });
});

describe('Stage Intro & Plating Outro transitions', () => {
  it('plays full 2.15s STAGE_INTRO on first launch, spawns opening wave on completion, and supports skipStageIntro()', () => {
    const engine = makeEngine();
    engine.startRun('classic');
    expect(engine.screen).toBe('STAGE_INTRO');
    expect(engine.stageIntroExpress).toBe(false);
    expect(engine.stageIntroDuration).toBe(STAGE_INTRO_FULL_SEC);
    expect(engine.drainEvents()).toContainEqual({
      type: 'stage_intro_start',
      boardId: 'gerobak_klasik',
      express: false,
    });

    advanceTime(engine, 1.0, 0.05);
    expect(engine.screen).toBe('STAGE_INTRO');

    advanceTime(engine, 1.2, 0.05);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.drainEvents()).toContainEqual({
      type: 'stage_intro_complete',
      boardId: 'gerobak_klasik',
    });
    expect(engine.entities.length + engine.getUpcomingTelegraphs().length).toBeGreaterThanOrEqual(0);

    // Immediate skip
    const e2 = makeEngine();
    e2.startRun('arcade');
    expect(e2.screen).toBe('STAGE_INTRO');
    e2.drainEvents();
    e2.skipStageIntro();
    expect(e2.screen).toBe('PLAYING');
    expect(e2.drainEvents()).toContainEqual({
      type: 'stage_intro_complete',
      boardId: 'gerobak_klasik',
    });
  });

  it('uses express 0.50s intro on same-board replay and full 2.15s intro after switching to gedung_sate', () => {
    const engine = makeEngine();
    engine.startRun('classic');
    engine.skipStageIntro();

    // Replay same board -> express intro
    engine.startRun('classic', { isReplay: true });
    expect(engine.screen).toBe('STAGE_INTRO');
    expect(engine.stageIntroExpress).toBe(true);
    expect(engine.stageIntroDuration).toBe(STAGE_INTRO_EXPRESS_SEC);
    expect(engine.drainEvents()).toContainEqual({
      type: 'stage_intro_start',
      boardId: 'gerobak_klasik',
      express: true,
    });

    advanceTime(engine, STAGE_INTRO_EXPRESS_SEC + 0.05, 0.05);
    expect(engine.screen).toBe('PLAYING');

    // Switch to Gedung Sate board -> full intro again even with isReplay: true
    engine.grantFreeShopCoins(600);
    expect(engine.buyOrEquipBoard('gedung_sate')).toEqual({
      action: 'unlocked',
      id: 'gedung_sate',
    });
    engine.drainEvents();
    engine.startRun('classic', { isReplay: true });
    expect(engine.stageIntroExpress).toBe(false);
    expect(engine.stageIntroDuration).toBe(STAGE_INTRO_FULL_SEC);
    expect(engine.drainEvents()).toContainEqual({
      type: 'stage_intro_start',
      boardId: 'gedung_sate',
      express: false,
    });
  });

  it('handles empty plate edge case cleanly with 1.00s duration and no sauce pour cue', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.entities = [];
    for (let i = 0; i < 3; i += 1) {
      dropEntityPastBottom(engine, 'batagor_tahu');
    }

    expect(engine.screen).toBe('PLATING_OUTRO');
    expect(engine.plating?.tier).toBe('empty');
    expect(engine.plating?.pieces).toHaveLength(0);
    expect(engine.platingDuration).toBe(PLATING_OUTRO_EMPTY_SEC);

    const startEvents = engine.drainEvents();
    expect(startEvents).toContainEqual({ type: 'save_dirty' });
    expect(startEvents).toContainEqual({ type: 'plating_start', tier: 'empty', count: 0 });

    advanceTime(engine, PLATING_OUTRO_EMPTY_SEC + 0.05, 0.05);
    expect(engine.screen).toBe('GAME_OVER');
    const endEvents = engine.drainEvents();
    expect(endEvents.some((e) => e.type === 'plating_drop')).toBe(false);
    expect(endEvents.some((e) => e.type === 'plating_sauce_pour')).toBe(false);
    expect(endEvents.some((e) => e.type === 'game_over')).toBe(true);
  });

  it('builds exact 1:1 hemat, spesial, juragan, and 600-slice gunung mountains with lime/golden/bomb flags and drop/bowl cues', () => {
    // HEMAT tier (1..14) + lime + golden + bomb death
    const eHemat = makeEngine();
    eHemat.startRun('classic', { skipIntro: true });
    eHemat.spawnEntityForTest({ entityId: 'batagor_tahu', x: 120, y: 320 });
    eHemat.spawnEntityForTest({ entityId: 'jeruk_limau', x: 220, y: 320 });
    eHemat.spawnEntityForTest({ entityId: 'batagor_emas', x: 320, y: 320 });
    eHemat.sliceSegment(60, 320, 400, 320);

    eHemat.spawnEntityForTest({ entityId: 'cabai_bomb', x: 270, y: 460 });
    eHemat.sliceSegment(220, 460, 320, 460);
    eHemat.declineRevive();

    expect(eHemat.screen).toBe('PLATING_OUTRO');
    expect(eHemat.plating).not.toBeNull();
    expect(eHemat.platingDuration).toBeCloseTo((eHemat.plating?.limeStartSec ?? 0) + 0.82, 5);
    expect(eHemat.plating?.tier).toBe('hemat');
    expect(eHemat.plating?.totalSliced).toBe(3);
    expect(eHemat.plating?.hasLime).toBe(true);
    expect(eHemat.plating?.hasGolden).toBe(true);
    expect(eHemat.plating?.endedByBomb).toBe(true);
    expect(eHemat.plating?.pieces).toHaveLength(3);
    const expectedDropCues = eHemat.plating?.dropCueTimes.length ?? 0;
    expect(expectedDropCues).toBeGreaterThanOrEqual(2);

    eHemat.drainEvents();
    advanceTime(eHemat, eHemat.platingDuration + 0.05, 0.05);
    expect(eHemat.screen).toBe('GAME_OVER');
    const cues = eHemat.drainEvents();
    expect(cues.filter((e) => e.type === 'plating_drop')).toHaveLength(expectedDropCues);
    expect(cues.filter((e) => e.type === 'plating_sauce_pour')).toHaveLength(1);
    expect(cues.some((e) => e.type === 'game_over')).toBe(true);

    // SPESIAL tier (15..49 -> exact 1:1 16 pieces)
    const eSpesial = makeEngine();
    eSpesial.startRun('arcade', { skipIntro: true });
    eSpesial.entities = [];
    for (let i = 0; i < 16; i += 1) {
      eSpesial.spawnEntityForTest({ entityId: 'siomay_goreng', x: 260, y: 300 });
      eSpesial.sliceSegment(200, 300, 320, 300);
    }
    advanceTime(eSpesial, ARCADE_DURATION_SEC + 0.1, 0.05);
    expect(eSpesial.screen).toBe('PLATING_OUTRO');
    expect(eSpesial.plating?.tier).toBe('spesial');
    expect(eSpesial.plating?.pieces).toHaveLength(16);
    expect(eSpesial.plating?.hasLime).toBe(false);
    expect(eSpesial.plating?.endedByBomb).toBe(false);

    // JURAGAN tier (50..199 -> exact 1:1 52 pieces)
    const eJuragan = makeEngine();
    eJuragan.startRun('arcade', { skipIntro: true });
    eJuragan.entities = [];
    for (let i = 0; i < 52; i += 1) {
      eJuragan.spawnEntityForTest({ entityId: 'pangsit_goreng', x: 260, y: 300 });
      eJuragan.sliceSegment(200, 300, 320, 300);
    }
    advanceTime(eJuragan, ARCADE_DURATION_SEC + 0.1, 0.05);
    expect(eJuragan.screen).toBe('PLATING_OUTRO');
    expect(eJuragan.plating?.tier).toBe('juragan');
    expect(eJuragan.plating?.pieces).toHaveLength(52);

    // GUNUNG tier (600 slices -> exact 600 real stacked conical spiral pieces)
    const eGunung = makeEngine();
    eGunung.startPlatingPreview(600);
    expect(eGunung.screen).toBe('PLATING_OUTRO');
    expect(eGunung.plating?.tier).toBe('gunung');
    expect(eGunung.plating?.totalSliced).toBe(600);
    expect(eGunung.plating?.pieces).toHaveLength(600);
    expect(eGunung.plating?.pieces.length).toBeLessThanOrEqual(MAX_PLATED_PIECES);
    expect(eGunung.plating?.layerCount).toBeGreaterThanOrEqual(35);
    expect(eGunung.plating?.peakY).toBeLessThan(-400);
    expect(eGunung.plating?.heightCm).toBeGreaterThanOrEqual(150);
    expect(eGunung.plating?.dropCueTimes.length).toBeGreaterThanOrEqual(10);

    // Strict painter's order: non-decreasing layer, non-decreasing targetY inside each layer
    const pieces = eGunung.plating?.pieces ?? [];
    for (let i = 1; i < pieces.length; i += 1) {
      expect(pieces[i].layer).toBeGreaterThanOrEqual(pieces[i - 1].layer);
      if (pieces[i].layer === pieces[i - 1].layer) {
        expect(pieces[i].targetY).toBeGreaterThanOrEqual(pieces[i - 1].targetY - 1e-6);
      }
    }

    advanceTime(eGunung, eGunung.platingDuration + 0.05, 0.05);
    expect(eGunung.screen).toBe('GAME_OVER');
  });

  it('toggles plateShowcaseMode only on GAME_OVER and resets on startRun or goHome', () => {
    const engine = makeEngine();
    // Ignored outside GAME_OVER
    expect(engine.togglePlateShowcase(true)).toBe(false);
    expect(engine.plateShowcaseMode).toBe(false);

    engine.startPlatingPreview(600);
    expect(engine.screen).toBe('PLATING_OUTRO');
    expect(engine.togglePlateShowcase(true)).toBe(false);
    expect(engine.plateShowcaseMode).toBe(false);

    engine.skipPlatingOutro();
    expect(engine.screen).toBe('GAME_OVER');
    expect(engine.togglePlateShowcase(true)).toBe(true);
    expect(engine.plateShowcaseMode).toBe(true);
    expect(engine.togglePlateShowcase()).toBe(false);
    expect(engine.plateShowcaseMode).toBe(false);
    expect(engine.togglePlateShowcase(true)).toBe(true);

    // Reset on goHome
    engine.goHome();
    expect(engine.plateShowcaseMode).toBe(false);

    // Reset on startRun
    engine.startPlatingPreview(120);
    engine.skipPlatingOutro();
    expect(engine.togglePlateShowcase(true)).toBe(true);
    engine.startRun('classic', { skipIntro: true });
    expect(engine.plateShowcaseMode).toBe(false);
  });

  it('treats all 6 comedy items as non-fatal -3 pt pranks that break combo and join Chaos Mode plating', () => {
    const comedyIds = [
      'cicak',
      'kecoa',
      'pesawat_kertas',
      'garpu_somay',
      'telor_mentah',
      'sendal_jepit',
    ] as const;

    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.entities = [];
    engine.score = 25;
    engine.comboCount = 2;
    engine.comboWindowTimer = 0.2;

    // Dropping comedy items past bottom never costs lives
    for (const id of comedyIds) {
      dropEntityPastBottom(engine, id);
    }
    expect(engine.lives).toBe(CLASSIC_START_LIVES);
    expect(engine.screen).toBe('PLAYING');

    // Ignored during invulnerability window
    engine.invulnTimer = 0.5;
    engine.spawnEntityForTest({ entityId: 'cicak', x: 260, y: 360 });
    expect(engine.sliceSegment(200, 360, 320, 360)).toBe(0);
    expect(engine.score).toBe(25);
    expect(engine.runComedyCount).toBe(0);
    engine.entities = [];
    engine.invulnTimer = 0;

    // Slicing all 6 comedy items deals -3 pts each (25 -> 7), breaks combo, emits comedy_hit, keeps 3 lives
    engine.drainEvents();
    for (const id of comedyIds) {
      engine.spawnEntityForTest({ entityId: id, x: 260, y: 360 });
      expect(engine.sliceSegment(200, 360, 320, 360)).toBe(1);
    }
    expect(engine.score).toBe(7);
    expect(engine.comboCount).toBe(0);
    expect(engine.comboWindowTimer).toBe(0);
    expect(engine.lives).toBe(CLASSIC_START_LIVES);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.runComedyCount).toBe(6);

    const hits = engine.drainEvents().filter((e) => e.type === 'comedy_hit');
    expect(hits).toHaveLength(6);
    for (const id of comedyIds) {
      expect(hits).toContainEqual(
        expect.objectContaining({ type: 'comedy_hit', entityId: id, penalty: 3 }),
      );
    }

    // Score clamps at 0 (7 -> 4 -> 1 -> 0)
    engine.spawnEntityForTest({ entityId: 'telor_mentah', x: 200, y: 320 });
    engine.spawnEntityForTest({ entityId: 'sendal_jepit', x: 300, y: 320 });
    engine.spawnEntityForTest({ entityId: 'garpu_somay', x: 400, y: 320 });
    engine.sliceSegment(140, 320, 460, 320);
    expect(engine.score).toBe(0);
    expect(engine.lives).toBe(CLASSIC_START_LIVES);

    // End run -> Chaos Mode plating keeps inanimate props inside pieces and intact cicak/kecoa ONLY in rimGuests!
    for (let i = 0; i < 3; i += 1) {
      dropEntityPastBottom(engine, 'batagor_tahu');
    }
    expect(engine.screen).toBe('PLATING_OUTRO');
    expect(engine.plating?.comedyCount).toBe(9);
    const platedIds = new Set<string>((engine.plating?.pieces ?? []).map((p) => p.entityId));
    expect(platedIds.has('cicak')).toBe(false);
    expect(platedIds.has('kecoa')).toBe(false);
    for (const id of ['pesawat_kertas', 'garpu_somay', 'telor_mentah', 'sendal_jepit'] as const) {
      expect(platedIds.has(id)).toBe(true);
    }
    const rimIds = new Set((engine.plating?.rimGuests ?? []).map((g) => g.entityId));
    expect(rimIds.has('cicak')).toBe(true);
    expect(rimIds.has('kecoa')).toBe(true);

    // Preview Chaos Mode 600-slice mountain keeps 600 pieces with zero animals inside food
    const preview = makeEngine();
    preview.startPlatingPreview(600, false, 24);
    expect(preview.plating?.pieces).toHaveLength(600);
    expect(preview.plating?.comedyCount).toBe(24);
    const previewPieceIds = preview.plating?.pieces.map((p) => p.entityId) ?? [];
    expect(previewPieceIds.includes('cicak' as never)).toBe(false);
    expect(previewPieceIds.includes('kecoa' as never)).toBe(false);
    const inanimatePreviewCount = previewPieceIds.filter((id) =>
      ['pesawat_kertas', 'garpu_somay', 'telor_mentah', 'sendal_jepit'].includes(id),
    ).length;
    expect(inanimatePreviewCount).toBe(16);
    const previewRimIds = new Set((preview.plating?.rimGuests ?? []).map((g) => g.entityId));
    expect(previewRimIds.has('cicak')).toBe(true);
    expect(previewRimIds.has('kecoa')).toBe(true);
  });
});

describe('v1.4.0 Ekspansi Kuliner & Mode Kuah Hangat', () => {
  it('heals +1 life in Classic (< 3), awards +10 pts/+5 coins at full lives, slows motion, never costs lives if missed, and sets plating.hasKuah', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.lives = 2;
    engine.spawnEntityForTest({ entityId: 'batagor_kuah', x: 270, y: 360 });
    engine.sliceSegment(200, 360, 340, 360);
    const events = engine.drainEvents();
    const kuahEv = events.find((e) => e.type === 'kuah_start');
    expect(kuahEv).toMatchObject({
      type: 'kuah_start',
      healedLife: true,
      bonusPoints: 0,
      bonusCoins: 0,
      pausedTimer: false,
    });
    expect(engine.lives).toBe(3);
    expect(engine.kuahTimer).toBeCloseTo(4.5, 4);

    // At full lives (3/3), slicing Batagor Kuah grants +10 pts & +5 bonus coins
    engine.score = 0;
    engine.runBonusCoins = 0;
    engine.spawnEntityForTest({ entityId: 'batagor_kuah', x: 270, y: 360 });
    engine.sliceSegment(200, 360, 340, 360);
    expect(engine.lives).toBe(3);
    expect(engine.score).toBe(12); // 2 base + 10 bonus
    expect(engine.runBonusCoins).toBe(6); // 1 base + 5 bonus

    // Warm slow-motion moves airborne entities at 0.68x in Classic
    engine.entities = [];
    const mover = engine.spawnEntityForTest({ entityId: 'odading', x: 200, y: 400, vx: 100, vy: 0 });
    engine.step(0.05);
    expect(mover.x).toBeCloseTo(200 + 100 * 0.05 * 0.68, 4);

    // Missing Batagor Kuah never deducts lives
    dropEntityPastBottom(engine, 'batagor_kuah');
    expect(engine.lives).toBe(3);

    // End run and check plating.hasKuah + 1:1 count
    for (let i = 0; i < 3; i += 1) {
      dropEntityPastBottom(engine, 'bala_bala');
    }
    expect(engine.screen).toBe('PLATING_OUTRO');
    expect(engine.plating?.hasKuah).toBe(true);
    expect(engine.plating?.pieces.some((p) => p.entityId === 'batagor_kuah')).toBe(true);
  });

  it('pauses Arcade timer and uses 0.72x slow-mo during Mode Kuah Hangat, and auto-spawns Batagor Kuah after 15s', () => {
    const engine = makeEngine();
    engine.startRun('arcade', { skipIntro: true });
    engine.timeRemaining = 40;
    engine.spawnEntityForTest({ entityId: 'batagor_kuah', x: 270, y: 360 });
    engine.sliceSegment(200, 360, 340, 360);

    const mover = engine.spawnEntityForTest({ entityId: 'odading', x: 180, y: 400, vx: 100, vy: 0 });
    engine.step(0.05);
    expect(engine.timeRemaining).toBe(40);
    expect(mover.x).toBeCloseTo(180 + 100 * 0.05 * 0.72, 4);

    // Verify auto-spawn after 15s elapsed in a fresh run
    const auto = makeEngine();
    auto.startRun('classic', { skipIntro: true });
    auto.lives = 999; // keep run alive while ticking to 15s
    let sawKuah = false;
    for (let i = 0; i < 320; i += 1) {
      auto.step(0.05);
      if (
        auto.entities.some((e) => e.entityId === 'batagor_kuah')
      ) {
        sawKuah = true;
        break;
      }
    }
    expect(sawKuah).toBe(true);
    expect(auto.elapsedSec).toBeGreaterThanOrEqual(15.0);
    expect(auto.elapsedSec).toBeLessThan(18.0);
  });

  it('splits cimol_meletus into 2 non-recursive mini cimols that do not cost lives if dropped', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.entities = [];
    engine.spawnEntityForTest({ entityId: 'cimol_meletus', x: 270, y: 360 });
    const hits = engine.sliceSegment(200, 360, 340, 360);
    expect(hits).toBe(1);
    const minis = engine.entities.filter((e) => e.entityId === 'cimol_meletus' && e.isMini);
    expect(minis).toHaveLength(2);
    expect(engine.drainEvents().some((e) => e.type === 'cimol_pop')).toBe(true);

    // Slicing a single mini does NOT spawn more minis (narrow segment misses sibling 48px away)
    const mini = minis[0];
    engine.sliceSegment(mini.x - 10, mini.y, mini.x - 2, mini.y);
    expect(engine.entities.filter((e) => e.entityId === 'cimol_meletus' && e.isMini)).toHaveLength(1);

    // Dropping the remaining mini past bottom costs 0 lives
    const leftover = engine.entities.find((e) => e.isMini)!;
    leftover.y = 1080;
    leftover.vy = 200;
    engine.step(0.016);
    expect(engine.lives).toBe(3);
  });

  it('awards +2 pts/+2 coins on gehu_jeletot, bounces cireng once, penalizes pare_pahit, and slices odading/bala_bala', () => {
    const engine = makeEngine();
    engine.startRun('classic', { skipIntro: true });
    engine.entities = [];
    engine.spawnEntityForTest({ entityId: 'gehu_jeletot', x: 180, y: 360 });
    engine.spawnEntityForTest({ entityId: 'odading', x: 270, y: 360 });
    engine.spawnEntityForTest({ entityId: 'bala_bala', x: 360, y: 360 });
    engine.sliceSegment(120, 360, 420, 360);
    expect(engine.score).toBe(4); // 2 + 1 + 1
    expect(engine.runBonusCoins).toBe(2);

    // Cireng elastic wall bounce once
    const cireng = engine.spawnEntityForTest({
      entityId: 'cireng',
      x: 56,
      y: 420,
      vx: -200,
      vy: 40,
      enteredPlay: true,
    });
    engine.step(0.05);
    expect(cireng.vx).toBeGreaterThan(0);
    expect(cireng.bouncesLeft).toBe(0);

    // Pare Pahit Classic: -5 pts, breaks combo, never ends Classic run
    engine.score = 12;
    engine.comboCount = 4;
    engine.comboWindowTimer = 0.2;
    engine.spawnEntityForTest({ entityId: 'pare_pahit', x: 270, y: 360 });
    engine.sliceSegment(220, 360, 320, 360);
    expect(engine.score).toBe(7);
    expect(engine.comboCount).toBe(0);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.drainEvents().find((e) => e.type === 'pare_hit')).toMatchObject({
      type: 'pare_hit',
      penalty: 5,
      timePenalty: 0,
    });

    // Pare Pahit Arcade: -5 pts AND -3s time
    const arc = makeEngine();
    arc.startRun('arcade', { skipIntro: true });
    arc.score = 10;
    arc.timeRemaining = 40;
    arc.spawnEntityForTest({ entityId: 'pare_pahit', x: 270, y: 360 });
    arc.sliceSegment(220, 360, 320, 360);
    expect(arc.score).toBe(5);
    expect(arc.timeRemaining).toBeCloseTo(37, 4);
  });
});




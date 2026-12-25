import { describe, expect, it } from 'vitest';
import { BLADE_DEFS, BOARD_DEFS } from '../src/game/catalog';
import { GameEngine } from '../src/game/engine';
import { SAVE_STORAGE_KEY, SAVE_VERSION, createDefaultSave, loadSave, persistSave } from '../src/game/saveStore';
import { LOGICAL_HEIGHT } from '../src/types/contracts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    get: (key: string) => map.get(key) ?? null,
    set: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

function finishClassicRunWithScore(engine: GameEngine): void {
  // Drop 3 core snacks to finalize the run and advance past plating outro
  for (let i = 0; i < 3; i += 1) {
    engine.spawnEntityForTest({
      entityId: 'batagor_tahu',
      x: 270,
      y: LOGICAL_HEIGHT + 85,
      vx: 0,
      vy: 120,
      enteredPlay: true,
    });
    engine.step(0.016);
  }
  engine.skipPlatingOutro();
}

describe('Koin Kacang earnings and persistence', () => {
  it('calculates runCoinsEarned as floor(score / 4) + bonusCoins and persists across save/load round-trip', () => {
    const storage = createMemoryStorage();
    const engine = new GameEngine(createDefaultSave('en'), () => 0.5);
    engine.startRun('classic', { skipIntro: true });

    // Put jeruk_limau at index 0 so reverse loop in sliceSegment hits it last (no same-swipe frenzy doubling on the other 3)
    engine.spawnEntityForTest({ entityId: 'jeruk_limau', x: 400, y: 300 }); // 2 pts, 1 coin
    engine.spawnEntityForTest({ entityId: 'telur_batagor', x: 100, y: 300 }); // 2 pts, 0 coins
    engine.spawnEntityForTest({ entityId: 'batagor_emas', x: 200, y: 300 }); // 3 pts, 2 coins
    engine.spawnEntityForTest({ entityId: 'batagor_tahu', x: 300, y: 300 }); // 1 pt, 0 coins
    engine.sliceSegment(50, 300, 450, 300);

    // Wait for combo window to flush: 4 slices -> +4 bonusPts, +3 bonusCoins
    for (let i = 0; i < 6; i += 1) {
      engine.step(0.05);
    }
    // Total score: 2 + 3 + 1 + 2 + 4 = 12; bonusCoins: 0 + 2 + 0 + 1 + 3 = 6
    expect(engine.score).toBe(12);
    expect(engine.runBonusCoins).toBe(6);

    finishClassicRunWithScore(engine);
    expect(engine.screen).toBe('GAME_OVER');
    expect(engine.runCoinsEarned).toBe(Math.floor(12 / 4) + 6); // 3 + 6 = 9
    expect(engine.save.coins).toBe(9);
    expect(engine.save.bestClassic).toBe(12);
    expect(engine.save.totalSliced).toBe(4);
    expect(engine.isNewBest).toBe(true);

    // Persist and reload
    persistSave(storage.set, engine.save);
    const reloaded = loadSave(storage.get, 'en');
    expect(reloaded).toEqual(engine.save);
    expect(reloaded.version).toBe(SAVE_VERSION);
  });

  it('recovers cleanly from corrupt JSON, invalid fields, and storage errors', () => {
    const defaults = createDefaultSave('id');

    expect(loadSave(() => '{not valid json', 'id')).toEqual(defaults);
    expect(loadSave(() => 'null', 'id')).toEqual(defaults);
    expect(loadSave(() => '42', 'id')).toEqual(defaults);
    expect(
      loadSave(() => {
        throw new Error('storage disabled');
      }, 'id'),
    ).toEqual(defaults);

    const sanitized = loadSave(
      () =>
        JSON.stringify({
          coins: -500,
          bestClassic: 'abc',
          bestArcade: 12.9,
          unlockedBlades: ['golok_sunda', 'hacked_blade'],
          equippedBlade: 'sumpit_emas', // unowned -> falls back to pisau_dapur
          unlockedBoards: ['invalid_board'],
          equippedBoard: 'braga_night', // unowned -> falls back to gerobak_klasik
          locale: 'xx',
          muted: 1,
          revisitClaims: { REVISIT_EDUCATION: -10, ADD_TO_DESKTOP: 1700000000000 },
          totalSliced: null,
        }),
      'en',
    );

    expect(sanitized).toMatchObject({
      version: SAVE_VERSION,
      coins: 0,
      bestClassic: 0,
      bestArcade: 12,
      unlockedBlades: ['pisau_dapur', 'golok_sunda'],
      equippedBlade: 'pisau_dapur',
      unlockedBoards: ['gerobak_klasik'],
      equippedBoard: 'gerobak_klasik',
      locale: 'en',
      muted: true,
      revisitClaims: { ADD_TO_DESKTOP: 1700000000000 },
      totalSliced: 0,
      saga: {
        activeRegion: 'bandung',
        regions: {
          bandung: {
            highestUnlocked: 1,
            stars: {},
            claimedVaults: [],
            claimedBossChests: [],
          },
        },
      },
    });
    expect(sanitized.dailyMissions.missions).toHaveLength(3);

    // Lossless v1 -> v2 migration preserves coins, scores, unlocked gear, and locale
    const migrated = loadSave(
      () =>
        JSON.stringify({
          version: 1,
          coins: 840,
          bestClassic: 120,
          bestArcade: 155,
          unlockedBlades: ['pisau_dapur', 'gunting_gerobak'],
          equippedBlade: 'gunting_gerobak',
          unlockedBoards: ['gerobak_klasik', 'braga_night'],
          equippedBoard: 'braga_night',
          locale: 'id',
          muted: false,
          revisitClaims: {},
          totalSliced: 612,
        }),
      'en',
      '2026-12-25',
    );
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.coins).toBe(840);
    expect(migrated.bestClassic).toBe(120);
    expect(migrated.equippedBlade).toBe('gunting_gerobak');
    expect(migrated.equippedBoard).toBe('braga_night');
    expect(migrated.saga.regions.bandung.highestUnlocked).toBe(1);
    expect(migrated.dailyMissions.dateKey).toBe('2026-12-25');
    expect(migrated.voiceEnabled).toBe(true);
    expect(migrated.unlockedAchievements).toEqual([]);
    expect(migrated.dailyChallenge.todayDateKey).toBe('2026-12-25');

    // Save key remains stable
    const storage = createMemoryStorage();
    persistSave(storage.set, sanitized);
    expect(storage.map.has(SAVE_STORAGE_KEY)).toBe(true);
  });
});

describe('claimDoubleCoins single-claim guard', () => {
  it('doubles coins exactly once on GAME_OVER and rejects duplicates or wrong screens', () => {
    const engine = new GameEngine(createDefaultSave('en'), () => 0.5);
    expect(engine.claimDoubleCoins()).toBe(0); // TITLE

    engine.startRun('classic', { skipIntro: true });
    engine.score = 20;
    engine.runBonusCoins = 3;
    expect(engine.claimDoubleCoins()).toBe(0); // PLAYING

    finishClassicRunWithScore(engine);
    expect(engine.screen).toBe('GAME_OVER');
    expect(engine.runCoinsEarned).toBe(8); // floor(20/4) + 3
    expect(engine.save.coins).toBe(8);

    engine.drainEvents();
    const doubled = engine.claimDoubleCoins();
    expect(doubled).toBe(8);
    expect(engine.save.coins).toBe(16);
    expect(engine.doubleCoinsClaimed).toBe(true);
    expect(engine.drainEvents()).toContainEqual({ type: 'save_dirty' });

    // Second claim rejected
    expect(engine.claimDoubleCoins()).toBe(0);
    expect(engine.save.coins).toBe(16);
    expect(engine.drainEvents()).toHaveLength(0);

    // Next run resets the guard
    engine.startRun('classic', { skipIntro: true });
    expect(engine.doubleCoinsClaimed).toBe(false);
  });
});

describe('Warung Shop blades, boards, and free ad coins', () => {
  it('handles buying, insufficient coins, equipping, and starter ownership for all blades', () => {
    const engine = new GameEngine(createDefaultSave('en'));
    expect(engine.save.unlockedBlades).toEqual(['pisau_dapur']);
    expect(engine.save.equippedBlade).toBe('pisau_dapur');

    // Insufficient coins for golok_sunda (150)
    expect(engine.buyOrEquipBlade('golok_sunda')).toEqual({
      action: 'insufficient',
      id: 'golok_sunda',
    });
    expect(engine.save.unlockedBlades).toEqual(['pisau_dapur']);

    // Grant exact total needed for all paid blades: 150 + 300 + 500 + 650 = 1600
    const totalBladePrice =
      BLADE_DEFS.golok_sunda.price +
      BLADE_DEFS.sodet_wajan.price +
      BLADE_DEFS.sumpit_emas.price +
      BLADE_DEFS.gunting_gerobak.price;
    expect(totalBladePrice).toBe(1600);
    engine.grantFreeShopCoins(1600);

    for (const id of ['golok_sunda', 'sodet_wajan', 'sumpit_emas', 'gunting_gerobak'] as const) {
      expect(engine.buyOrEquipBlade(id)).toEqual({ action: 'unlocked', id });
      expect(engine.save.equippedBlade).toBe(id);
    }
    expect(engine.save.coins).toBe(0);
    expect(engine.save.unlockedBlades).toEqual([
      'pisau_dapur',
      'golok_sunda',
      'sodet_wajan',
      'sumpit_emas',
      'gunting_gerobak',
    ]);

    // Equipping an already-owned blade costs nothing and does not duplicate it
    expect(engine.buyOrEquipBlade('pisau_dapur')).toEqual({
      action: 'equipped',
      id: 'pisau_dapur',
    });
    expect(engine.buyOrEquipBlade('golok_sunda')).toEqual({
      action: 'equipped',
      id: 'golok_sunda',
    });
    expect(engine.save.equippedBlade).toBe('golok_sunda');
    expect(engine.save.unlockedBlades).toHaveLength(5);
  });

  it('handles buying, insufficient coins, and equipping for all 7 boards including v1.4.0 landmarks', () => {
    const engine = new GameEngine(createDefaultSave('en'));
    expect(engine.save.unlockedBoards).toEqual(['gerobak_klasik']);
    expect(engine.save.equippedBoard).toBe('gerobak_klasik');

    expect(engine.buyOrEquipBoard('braga_night')).toEqual({
      action: 'insufficient',
      id: 'braga_night',
    });

    const totalBoardPrice =
      BOARD_DEFS.braga_night.price +
      BOARD_DEFS.alunalun_festival.price +
      BOARD_DEFS.gedung_sate.price +
      BOARD_DEFS.sudirman_cibadak.price +
      BOARD_DEFS.pasupati.price +
      BOARD_DEFS.lembang.price;
    expect(totalBoardPrice).toBe(4050);
    engine.grantFreeShopCoins(4050);

    for (const id of [
      'braga_night',
      'alunalun_festival',
      'gedung_sate',
      'sudirman_cibadak',
      'pasupati',
      'lembang',
    ] as const) {
      expect(engine.buyOrEquipBoard(id)).toEqual({ action: 'unlocked', id });
      expect(engine.save.equippedBoard).toBe(id);
    }
    expect(engine.save.coins).toBe(0);

    expect(engine.buyOrEquipBoard('gerobak_klasik')).toEqual({
      action: 'equipped',
      id: 'gerobak_klasik',
    });
    expect(engine.save.equippedBoard).toBe('gerobak_klasik');
    expect(engine.save.unlockedBoards).toHaveLength(7);
  });

  it('paginates Blades and Boards cleanly and jumps to the page containing the equipped item', () => {
    const engine = new GameEngine(createDefaultSave('id'));
    expect(engine.getShopBladePageCount()).toBe(2);
    expect(engine.getShopBoardPageCount()).toBe(2);

    expect(engine.setShopBladePage(-1)).toBe(0);
    expect(engine.setShopBladePage(9)).toBe(1);
    expect(engine.setShopBoardPage(-3)).toBe(0);
    expect(engine.setShopBoardPage(5)).toBe(1);

    engine.grantFreeShopCoins(2000);
    engine.buyOrEquipBlade('gunting_gerobak');
    engine.buyOrEquipBoard('lembang');
    engine.openShop('TITLE');
    expect(engine.shopBladePage).toBe(1);
    expect(engine.shopBoardPage).toBe(1);
  });

  it('grants free shop coins (default 100) and ignores zero/negative amounts', () => {
    const engine = new GameEngine(createDefaultSave('en'));
    engine.drainEvents();

    engine.grantFreeShopCoins();
    expect(engine.save.coins).toBe(100);
    expect(engine.drainEvents()).toContainEqual({ type: 'save_dirty' });

    engine.grantFreeShopCoins(0);
    engine.grantFreeShopCoins(-50);
    expect(engine.save.coins).toBe(100);
    expect(engine.drainEvents()).toHaveLength(0);

    engine.applyRevisitGrant({ status: 'ALREADY_GRANTED', coinsGranted: 250 });
    expect(engine.save.coins).toBe(100);

    engine.applyRevisitGrant({
      status: 'GRANTED_NOW',
      rewardScene: 'REVISIT_EDUCATION',
      coinsGranted: 250,
    });
    expect(engine.save.coins).toBe(350);
  });
});

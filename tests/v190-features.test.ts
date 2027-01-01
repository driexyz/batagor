import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_LIST, evaluateAchievements } from '../src/game/achievements';
import {
  ASSET_MANIFEST,
  REGION_SUBPACKAGES,
  SUBPACKAGE_ASSET_PATHS,
  getSubpackageForAsset,
  resolvePlatformAssetUrl,
} from '../src/game/assetManifest';
import {
  BLADE_LIST,
  BOARD_LIST,
  JTG_SNACK_IDS,
  JTM_SNACK_IDS,
} from '../src/game/catalog';
import {
  decodeChallengeCode,
  encodeChallengeCode,
  formatChallengeCode,
  normalizeChallengeInput,
} from '../src/game/challengeCode';
import { GameEngine } from '../src/game/engine';
import {
  BOWL_LIST,
  MEJA_SAJI_TOTAL_SINK,
  PLATE_LIST,
  TOPPER_LIST,
  countOwnedNonDefaultMejaSaji,
  isTopperMilestoneUnlocked,
} from '../src/game/platingShop';
import { RECIPE_BOOK_ENTRIES, getRecipeBookPageCount } from '../src/game/retention';
import {
  SAGA_REGIONS,
  getNormalStageCount,
  hasJtgTastingTicket,
  hasJtmTastingTicket,
  isRegionUnlocked,
} from '../src/game/sagaCatalog';
import { SAVE_VERSION, createDefaultSave, loadSave } from '../src/game/saveStore';
import {
  SHIFT_MALAM_CONSTANTS,
  applySliceToShiftOrder,
  buildShiftSnackPool,
  createShiftOrder,
  getShiftTipMultiplier,
  isShiftVipOrder,
} from '../src/game/shiftMalam';

describe('v1.9.0 Meja Saji (Plating Atelier)', () => {
  it('has 5 plates, 4 bowls, 4 toppers totaling 10,200 Koin paid sink', () => {
    expect(PLATE_LIST).toHaveLength(5);
    expect(BOWL_LIST).toHaveLength(4);
    expect(TOPPER_LIST).toHaveLength(4);
    expect(MEJA_SAJI_TOTAL_SINK).toBe(10200);
  });

  it('buys/equips plates, bowls, toppers and unlocks mahkota_juragan free at 210★ Bandung', () => {
    const engine = new GameEngine(createDefaultSave('id'));
    engine.grantFreeShopCoins(5000);

    // Locked crown milestone before 210★
    expect(isTopperMilestoneUnlocked(engine.save, 'mahkota_juragan')).toBe(false);
    expect(engine.buyOrEquipTopper('mahkota_juragan').action).toBe('insufficient');

    // Buy plate & bowl & topper
    expect(engine.buyOrEquipPlate('piring_anyaman_bambu').action).toBe('unlocked');
    expect(engine.save.equippedPlate).toBe('piring_anyaman_bambu');
    expect(engine.buyOrEquipBowl('cobek_batu_sambal').action).toBe('unlocked');
    expect(engine.save.equippedBowl).toBe('cobek_batu_sambal');
    expect(engine.buyOrEquipTopper('kerupuk_putih').action).toBe('unlocked');
    expect(engine.save.equippedTopper).toBe('kerupuk_putih');
    expect(countOwnedNonDefaultMejaSaji(engine.save)).toBe(3);

    // kolektor_meja_saji trophy triggers automatically at >= 3 non-default items
    expect(engine.save.unlockedAchievements).toContain('kolektor_meja_saji');
    const recheck = evaluateAchievements(engine.save, {
      completedRun: false,
      totalSlicedInRun: 0,
      hazardHitsInRun: 0,
    });
    expect(recheck).not.toContain('kolektor_meja_saji');

    // Reach 210★ Bandung (70 stages * 3★)
    for (let i = 1; i <= 70; i += 1) {
      engine.save.saga.regions.bandung.stars[String(i)] = 3;
    }
    expect(isTopperMilestoneUnlocked(engine.save, 'mahkota_juragan')).toBe(true);
    expect(engine.buyOrEquipTopper('mahkota_juragan').action).toBe('unlocked');
    expect(engine.save.equippedTopper).toBe('mahkota_juragan');
  });
});

describe('v1.9.0 Shift Malam (Antrean Pelanggan)', () => {
  it('follows timer, VIP cadence, and tip multiplier constants accurately', () => {
    expect(SHIFT_MALAM_CONSTANTS.startTimeSec).toBe(25);
    expect(SHIFT_MALAM_CONSTANTS.orderBonusSec).toBe(8);
    expect(SHIFT_MALAM_CONSTANTS.vipBonusSec).toBe(10);
    expect(SHIFT_MALAM_CONSTANTS.maxTimeSec).toBe(35);
    expect(SHIFT_MALAM_CONSTANTS.rescueBonusSec).toBe(12);

    expect(isShiftVipOrder(1)).toBe(false);
    expect(isShiftVipOrder(5)).toBe(true);
    expect(isShiftVipOrder(10)).toBe(true);

    expect(getShiftTipMultiplier(0)).toBe(1.0);
    expect(getShiftTipMultiplier(2)).toBe(1.2);
    expect(getShiftTipMultiplier(20)).toBe(3.0);
    expect(getShiftTipMultiplier(50)).toBe(3.0);

    const pool = buildShiftSnackPool({ includeJbr: true, includeJtg: true, includeJtm: true });
    expect(pool).toEqual(expect.arrayContaining([...JTG_SNACK_IDS, ...JTM_SNACK_IDS]));

    const vipOrder = createShiftOrder(5, pool, () => 0.1);
    expect(vipOrder.isVip).toBe(true);
    expect(vipOrder.timeBonusSec).toBe(10);
    for (const req of vipOrder.requirements) {
      for (let i = 0; i < req.needed; i += 1) {
        applySliceToShiftOrder(vipOrder, req.entityId);
      }
    }
    expect(applySliceToShiftOrder(vipOrder, vipOrder.requirements[0].entityId).completed).toBe(true);
  });

  it('caps time at 35s and supports 1x shift_continue (+12s) rescue', () => {
    const engine = new GameEngine(createDefaultSave('id'), () => 0.25);
    engine.startShiftMalam({ skipIntro: true });
    expect(engine.mode).toBe('shift');
    expect(engine.timeRemaining).toBe(25);
    expect(engine.shiftOrder).not.toBeNull();

    // Force time expiry with >= 1 completed order -> offers shift_continue revive
    engine.shiftOrdersCompleted = 2;
    engine.timeRemaining = 0.01;
    engine.step(0.05);
    expect(engine.screen).toBe('REVIVE_PROMPT');
    expect(engine.reviveReason).toBe('shift_continue');

    expect(engine.reviveFromAd()).toBe(true);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.timeRemaining).toBe(12);
  });
});

describe('v1.9.0 Friend Challenge Code (Crockford Base32)', () => {
  it('round-trips classic, arcade, and shift codes, normalizes O/I/L, and rejects bad checksum', () => {
    const modes = ['classic', 'arcade', 'shift'] as const;
    for (const mode of modes) {
      const code = encodeChallengeCode({ mode, target: mode === 'shift' ? 7 : 123, seed: 42 });
      expect(code).toMatch(/^[0-9A-HJ-NP-Z]{3}-[0-9A-HJ-NP-Z]{3}$/);
      const decoded = decodeChallengeCode(code);
      expect(decoded).toEqual({ mode, target: mode === 'shift' ? 7 : 123, seed: 42 });
    }

    expect(normalizeChallengeInput('o-i-l-2-3-4')).toBe('011234');
    expect(formatChallengeCode('abc123')).toBe('ABC-123');
    expect(decodeChallengeCode('000-000')).toBeNull();
    expect(decodeChallengeCode('AAA-AAA')).toBeNull();

    // Engine submitChallengeCode flow
    const engine = new GameEngine(createDefaultSave('id'));
    const valid = encodeChallengeCode({ mode: 'arcade', target: 50, seed: 7 });
    engine.openChallengeModal();
    for (const ch of valid.replace('-', '')) {
      engine.appendChallengeChar(ch);
    }
    expect(engine.submitChallengeCode()).toEqual({ mode: 'arcade', target: 50, seed: 7 });
    expect(engine.screen === 'STAGE_INTRO' || engine.screen === 'PLAYING').toBe(true);
    expect(engine.activeChallenge).toEqual({ mode: 'arcade', target: 50, seed: 7 });
  });
});

describe('v1.9.0 Regions 3 & 4 (JTG & JTM), 8 snacks, Save v5, Subpackages', () => {
  it('exposes 40 stages (120★) each for JTG and JTM with tasting tickets & unlock chain', () => {
    expect(getNormalStageCount('jateng')).toBe(20);
    expect(SAGA_REGIONS.jateng.stages).toHaveLength(40);
    expect(SAGA_REGIONS.jateng.maxStars).toBe(120);

    expect(getNormalStageCount('jatim')).toBe(20);
    expect(SAGA_REGIONS.jatim.stages).toHaveLength(40);
    expect(SAGA_REGIONS.jatim.maxStars).toBe(120);

    const save = createDefaultSave('id');
    expect(isRegionUnlocked(save, 'jateng')).toBe(false);
    expect(hasJtgTastingTicket(save)).toBe(false);
    // Clearing JBR 1-10 grants JTG tasting ticket
    expect(hasJtmTastingTicket(save)).toBe(false);
    save.saga.regions.jabar.stars['10'] = 1;
    expect(hasJtgTastingTicket(save)).toBe(true);
    expect(hasJtmTastingTicket(save)).toBe(false);
    // Clearing JBR 1-20 unlocks JTG and also grants the JTM tasting ticket
    save.saga.regions.jabar.stars['20'] = 2;
    expect(isRegionUnlocked(save, 'jateng')).toBe(true);
    expect(hasJtmTastingTicket(save)).toBe(true);
    save.saga.regions.jateng.stars['10'] = 1;
    expect(hasJtmTastingTicket(save)).toBe(true);
    save.saga.regions.jateng.stars['20'] = 2;
    expect(isRegionUnlocked(save, 'jatim')).toBe(true);
  });

  it('triggers Tahu Walik Apex Crit (+3), Brem Madiun chill (1.2s), and Ote-Ote twin bonus', () => {
    const engine = new GameEngine(createDefaultSave('id'), () => 0.5);
    engine.startRun('arcade', { skipIntro: true });

    // Brem Madiun chill
    engine.spawnEntityForTest({ entityId: 'brem_madiun', x: 260, y: 400, vx: 0, vy: 0, enteredPlay: true });
    engine.sliceSegment(200, 400, 320, 400);
    expect(engine.chillTimer).toBeGreaterThan(1.0);
    expect(engine.drainEvents().some((e) => e.type === 'brem_chill')).toBe(true);

    // Tahu Walik Apex Crit (|vy| <= 140)
    engine.score = 0;
    engine.spawnEntityForTest({ entityId: 'tahu_walik', x: 260, y: 300, vx: 0, vy: 40, enteredPlay: true });
    engine.sliceSegment(200, 300, 320, 300);
    const critEvs = engine.drainEvents();
    expect(critEvs.some((e) => e.type === 'tahu_walik_crit')).toBe(true);
    expect(engine.score).toBe(3); // base 1 + apex crit bonus 2 = 3 total

    // Ote-ote twin spawn
    const beforeCount = engine.entities.length;
    engine.spawnEntityForTest({ entityId: 'ote_ote', x: 260, y: 380, vx: 0, vy: 0, enteredPlay: true });
    engine.sliceSegment(200, 380, 320, 380);
    expect(engine.entities.length).toBeGreaterThan(beforeCount);
  });

  it('migrates v4 save to v5, maintains 12 trophies, 31 recipes (4 pages), 9 blades, 19 boards, and subpackages', () => {
    expect(ACHIEVEMENT_LIST).toHaveLength(12);
    expect(RECIPE_BOOK_ENTRIES).toHaveLength(31);
    expect(getRecipeBookPageCount()).toBe(4);
    expect(BLADE_LIST).toHaveLength(9);
    expect(BOARD_LIST).toHaveLength(19);
    expect(Object.keys(ASSET_MANIFEST.plates)).toHaveLength(5);
    expect(Object.keys(ASSET_MANIFEST.bowls)).toHaveLength(4);

    const v4 = {
      ...createDefaultSave('id'),
      version: 4,
    };
    const migrated = loadSave(() => JSON.stringify(v4), 'en', '2027-01-01');
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBe(5);
    expect(migrated.equippedPlate).toBe('piring_ayam_jago');
    expect(migrated.equippedBowl).toBe('mangkok_kacang');
    expect(migrated.equippedTopper).toBe('none');
    expect(migrated.saga.regions.jateng.highestUnlocked).toBe(1);
    expect(migrated.saga.regions.jatim.highestUnlocked).toBe(1);

    // Subpackages mapping & URL resolution
    expect(REGION_SUBPACKAGES.jabar).toBe('jbr');
    expect(REGION_SUBPACKAGES.jateng).toBe('jtg');
    expect(REGION_SUBPACKAGES.jatim).toBe('jtm');
    expect(SUBPACKAGE_ASSET_PATHS.jbr).toHaveLength(20);
    expect(SUBPACKAGE_ASSET_PATHS.jtg).toHaveLength(20);
    expect(SUBPACKAGE_ASSET_PATHS.jtm).toHaveLength(20);
    expect(getSubpackageForAsset('assets/sprites/lumpia_semarang.png')).toBe('jtg');
    expect(resolvePlatformAssetUrl('assets/sprites/lumpia_semarang.png', 'tiktok')).toBe(
      'subpackages/jtg/assets/sprites/lumpia_semarang.png',
    );
    expect(resolvePlatformAssetUrl('assets/sprites/lumpia_semarang.png', 'android')).toBe(
      'assets/sprites/lumpia_semarang.png',
    );
    expect(resolvePlatformAssetUrl('assets/sprites/batagor_tahu.png', 'tiktok')).toBe(
      'assets/sprites/batagor_tahu.png',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { BOARD_DEFS, ENTITY_DEFS } from '../src/game/catalog';
import { GameEngine } from '../src/game/engine';
import { generateWave } from '../src/game/physics';
import {
  BANDUNG_CHAPTERS,
  BANDUNG_NORMAL_STAGES,
  BANDUNG_PEDAS_STAGES,
  BANDUNG_STAGES,
  SAGA_ALL_STAR_VAULTS,
  SAGA_PAPER_LEFT,
  SAGA_PAPER_RIGHT,
  SAGA_PEDAS_STAR_VAULTS,
  SAGA_PROVINCE_TABS,
  SAGA_REGIONS,
  SAGA_STAR_VAULTS,
  getSagaMapLayout,
  getSagaStage,
  getTotalSagaStars,
} from '../src/game/sagaCatalog';
import { SagaDirector } from '../src/game/sagaDirector';
import { createDefaultSave } from '../src/game/saveStore';

describe('Tur Kuliner Bandung — Saga Catalog & Layout', () => {
  it('defines 70 valid stages (35 Normal + 35 Mode Pedas = 210★ max) and 10 Star Vaults', () => {
    expect(BANDUNG_CHAPTERS).toHaveLength(7);
    expect(BANDUNG_NORMAL_STAGES).toHaveLength(35);
    expect(BANDUNG_PEDAS_STAGES).toHaveLength(35);
    expect(BANDUNG_STAGES).toHaveLength(70);
    expect(SAGA_REGIONS.bandung.maxStars).toBe(210);
    expect(SAGA_STAR_VAULTS.map((v) => v.starsRequired)).toEqual([15, 35, 60, 85, 105]);
    expect(SAGA_PEDAS_STAR_VAULTS.map((v) => v.starsRequired)).toEqual([125, 145, 165, 185, 210]);
    expect(SAGA_ALL_STAR_VAULTS).toHaveLength(10);

    const seenIds = new Set<number>();
    const archetypes = new Set<string>();
    for (const st of BANDUNG_STAGES) {
      expect(seenIds.has(st.id)).toBe(false);
      seenIds.add(st.id);
      expect(BOARD_DEFS[st.boardId]).toBeDefined();
      expect(st.allowedSnacks.length).toBeGreaterThanOrEqual(5);
      for (const sId of st.allowedSnacks) expect(ENTITY_DEFS[sId]).toBeDefined();
      for (const hId of st.allowedHazards) expect(ENTITY_DEFS[hId]).toBeDefined();
      for (const cId of st.allowedComedy) expect(ENTITY_DEFS[cId]).toBeDefined();
      expect(st.starThresholds[0]).toBeLessThanOrEqual(st.starThresholds[1]);
      expect(st.starThresholds[1]).toBeLessThanOrEqual(st.starThresholds[2]);
      expect(st.isBoss).toBe(st.nodeIndex === 4);
      if (st.isBoss) {
        expect(st.bossPhases).toHaveLength(3);
        expect(st.bossChestCoins).toBeGreaterThan(0);
      }
      archetypes.add(st.archetype);
    }

    // All 8 objective archetypes present
    expect(archetypes.size).toBe(8);

    // Deterministic South -> North layout for both Normal & Mode Pedas
    for (const diff of ['normal', 'pedas'] as const) {
      const layout = getSagaMapLayout('bandung', diff);
      expect(layout.nodes).toHaveLength(35);
      expect(layout.postcards).toHaveLength(7);
      expect(layout.vaults).toHaveLength(5);
      expect(layout.nodes[0].worldY).toBeGreaterThan(layout.nodes[34].worldY);
      for (const node of layout.nodes) {
        expect(node.x).toBeGreaterThanOrEqual(SAGA_PAPER_LEFT + 36);
        expect(node.x).toBeLessThanOrEqual(SAGA_PAPER_RIGHT - 36);
      }
      for (const pc of layout.postcards) {
        expect(pc.x).toBeGreaterThanOrEqual(SAGA_PAPER_LEFT + 12);
        expect(pc.x + pc.w).toBeLessThanOrEqual(SAGA_PAPER_RIGHT - 12);
      }
      for (const vault of layout.vaults) {
        expect(vault.x - 36).toBeGreaterThanOrEqual(SAGA_PAPER_LEFT + 12);
        expect(vault.x + 36).toBeLessThanOrEqual(SAGA_PAPER_RIGHT - 12);
      }
    }
  });
});

describe('SagaDirector & WaveSpawnProfile', () => {
  it('auto-wins order_target early and awards stars from remaining time', () => {
    const stage = getSagaStage(1);
    const dir = new SagaDirector(stage);
    for (let i = 0; i < 6; i += 1) dir.onSnackSliced('batagor_tahu');
    for (let i = 0; i < 4; i += 1) dir.onSnackSliced('siomay_goreng');
    const step = dir.step(0.1, 10, 26);
    expect(step.status).toBe('won');
    expect(dir.computeStars(true, 10, 26)).toBe(3);
  });

  it('enforces zero_hazard strikes, clean_plate comedy limit, combo_feast, plate_mountain, golden_harvest, and score_rush', () => {
    const zero = new SagaDirector(getSagaStage(8)); // maxHazardsAllowed = 0
    zero.onHazardHit();
    expect(zero.step(0.1, 0, 0).status).toBe('failed');

    const clean = new SagaDirector(getSagaStage(22)); // maxComedyAllowed = 0
    clean.onComedyHit();
    expect(clean.step(0.1, 10, 20).status).toBe('failed');

    const combo = new SagaDirector(getSagaStage(3)); // comboTarget = 4
    for (let i = 0; i < 4; i += 1) combo.onCombo(3);
    expect(combo.step(0.1, 20, 25).status).toBe('won');

    const plate = new SagaDirector(getSagaStage(7)); // plateTarget = 32
    for (let i = 0; i < 32; i += 1) plate.onSnackSliced('cireng');
    expect(plate.step(0.1, 32, 15).status).toBe('won');

    const gold = new SagaDirector(getSagaStage(9)); // golden_harvest 0 hazards
    expect(gold.getActiveWaveProfile(false).allowedHazards).toEqual([]);
    expect(gold.step(0.1, 40, 0).status).toBe('won');

    const rush = new SagaDirector(getSagaStage(2)); // scoreTarget = 36
    expect(rush.step(0.1, 35, 0).status).toBe('failed');
  });

  it('progresses tour_boss through all 3 phases cleanly', () => {
    const bossStage = getSagaStage(5);
    const dir = new SagaDirector(bossStage);
    expect(dir.bossPhase).toBe(0);
    for (let i = 0; i < 6; i += 1) dir.onSnackSliced('batagor_tahu');
    for (let i = 0; i < 5; i += 1) dir.onSnackSliced('pangsit_goreng');
    expect(dir.step(0.1, 11, 45).phaseChanged).toBe(1);
    expect(dir.bossPhase).toBe(1);
    expect(dir.step(12.1, 20, 33).phaseChanged).toBe(2);
    expect(dir.bossPhase).toBe(2);
    expect(dir.step(0.1, 48, 25).status).toBe('won');
  });

  it('filters generateWave strictly by WaveSpawnProfile', () => {
    const stage1Profile = new SagaDirector(getSagaStage(1)).getActiveWaveProfile(false);
    let seed = 1337;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 40; i += 1) {
      const wave = generateWave('saga', 10, false, rng, false, stage1Profile);
      for (const item of wave) {
        expect(ENTITY_DEFS[item.entityId].isHazard).toBe(false);
        expect(ENTITY_DEFS[item.entityId].isComedy).toBe(false);
        if (!ENTITY_DEFS[item.entityId].isSpecial) {
          expect(stage1Profile.allowedSnacks).toContain(item.entityId);
        }
      }
    }
  });
});

describe('GameEngine Saga Integration', () => {
  it('supports Try-Before-You-Buy without mutating equippedBoard or unlockedBoards', () => {
    const engine = new GameEngine(createDefaultSave('id'), () => 0.5);
    expect(engine.save.equippedBoard).toBe('gerobak_klasik');
    expect(engine.save.unlockedBoards).toEqual(['gerobak_klasik']);
    engine.startSagaStage(6, { skipIntro: true }); // Jalan Braga
    expect(engine.getActiveBoardId()).toBe('braga_night');
    expect(engine.save.equippedBoard).toBe('gerobak_klasik');
    expect(engine.save.unlockedBoards).toEqual(['gerobak_klasik']);
  });

  it('gates near-miss saga_continue at >=65% progress and rescues only once', () => {
    const engine = new GameEngine(createDefaultSave('id'), () => 0.5);
    engine.startSagaStage(2, { skipIntro: true }); // scoreTarget = 36, 38s
    engine.score = 10; // ~28% -> no rescue
    engine.timeRemaining = 0.01;
    engine.step(0.05);
    expect(engine.screen).toBe('PLATING_OUTRO');

    engine.startSagaStage(2, { skipIntro: true });
    engine.score = 26; // ~72% >= 65% -> near-miss continue!
    engine.timeRemaining = 0.01;
    engine.step(0.05);
    expect(engine.screen).toBe('REVIVE_PROMPT');
    expect(engine.reviveReason).toBe('saga_continue');
    expect(engine.reviveFromAd()).toBe(true);
    expect(engine.screen).toBe('PLAYING');
    expect(engine.timeRemaining).toBeGreaterThanOrEqual(14.9);

    // Second expiry does NOT offer rescue again
    engine.timeRemaining = 0.01;
    engine.step(0.05);
    expect(engine.screen).toBe('PLATING_OUTRO');
  });

  it('unlocks next chapter with 1★ boss win, awards boss chest once, and pays Star Vaults', () => {
    const save = createDefaultSave('id');
    const engine = new GameEngine(save, () => 0.5);
    engine.startSagaStage(5, { skipIntro: true }); // Ch.1 Boss (100 coin chest)
    engine.sagaDirector!.bossPhase = 2;
    engine.sagaDirector!.bossPhaseScoreStart = 0;
    engine.score = 30;
    engine.timeRemaining = 5;
    engine.step(0.05);
    expect(engine.sagaResult?.won).toBe(true);
    expect(engine.sagaResult?.bossChestCoins).toBe(100);
    expect(engine.getSagaProgress().highestUnlocked).toBe(6);

    // Replay boss does not double-grant chest
    engine.startSagaStage(5, { skipIntro: true });
    engine.sagaDirector!.bossPhase = 2;
    engine.sagaDirector!.bossPhaseScoreStart = 0;
    engine.score = 30;
    engine.timeRemaining = 5;
    engine.step(0.05);
    expect(engine.sagaResult?.bossChestCoins).toBe(0);

    // Star Vault 15★ claim
    const progress = engine.getSagaProgress();
    for (let id = 1; id <= 5; id += 1) progress.stars[String(id)] = 3;
    expect(getTotalSagaStars(progress)).toBe(15);
    const coinsBefore = engine.save.coins;
    expect(engine.claimSagaVault(15)).toBe(150);
    expect(engine.save.coins).toBe(coinsBefore + 150);
    expect(engine.claimSagaVault(15)).toBe(0);
  });

  it('keeps Pure 4 layout strictly inside open notebook paper and handles province tab switching cleanly', () => {
    expect(SAGA_PROVINCE_TABS).toHaveLength(5);
    expect(SAGA_PROVINCE_TABS.filter((t) => t.available).map((t) => t.id)).toEqual(['bdg', 'jbr', 'jtg', 'jtm']);
    for (const tab of SAGA_PROVINCE_TABS) {
      if (!tab.available) {
        expect(tab.teasersId.length).toBeGreaterThan(0);
        expect(tab.teasersEn.length).toBe(tab.teasersId.length);
      }
    }

    const layout = getSagaMapLayout('bandung');
    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(SAGA_PAPER_LEFT + 36);
      expect(node.x).toBeLessThanOrEqual(SAGA_PAPER_RIGHT - 36);
    }
    for (const pc of layout.postcards) {
      expect(pc.x).toBeGreaterThanOrEqual(SAGA_PAPER_LEFT + 12);
      expect(pc.x + pc.w).toBeLessThanOrEqual(SAGA_PAPER_RIGHT - 12);
    }
    for (const vault of layout.vaults) {
      expect(vault.x - 36).toBeGreaterThanOrEqual(SAGA_PAPER_LEFT + 12);
      expect(vault.x + 36).toBeLessThanOrEqual(SAGA_PAPER_RIGHT - 12);
    }

    const engine = new GameEngine(createDefaultSave('id'), () => 0.5);
    engine.openSagaMap();
    expect(engine.sagaActiveTab).toBe('bdg');
    engine.selectSagaStage(1);
    expect(engine.sagaSelectedStageId).toBe(1);

    engine.setSagaProvinceTab('jbr');
    expect(engine.sagaActiveTab).toBe('jbr');
    expect(engine.sagaSelectedStageId).toBeNull();
    expect(engine.save.saga.activeRegion).toBe('jabar');

    engine.setSagaProvinceTab('jtg');
    expect(engine.sagaActiveTab).toBe('jtg');
    expect(engine.save.saga.activeRegion).toBe('jateng');

    engine.setSagaProvinceTab('nsr');
    expect(engine.sagaActiveTab).toBe('nsr');
    expect(engine.save.saga.activeRegion).toBe('jateng');

    engine.openSagaMap(undefined, 'bandung');
    expect(engine.sagaActiveTab).toBe('bdg');
  });
});

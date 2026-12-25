import { describe, expect, it } from 'vitest';
import { getEntityDef, isCoreSnack } from '../src/game/catalog';
import {
  APEX_MAX_Y,
  APEX_MIN_Y,
  GRAVITY,
  MIN_HAZARD_SEPARATION,
  PLAY_MAX_X,
  PLAY_MIN_X,
  SPAWN_BASE_Y,
  generateFrenzySideBurst,
  generateWave,
  segmentIntersectsCircle,
  solveLaunchVelocity,
} from '../src/game/physics';

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('segmentIntersectsCircle', () => {
  it('detects a clear miss far from the circle', () => {
    expect(segmentIntersectsCircle(0, 0, 100, 0, 50, 80, 30)).toBe(false);
    expect(segmentIntersectsCircle(200, 200, 300, 200, 100, 200, 40)).toBe(false);
  });

  it('detects a swipe passing directly through the center', () => {
    expect(segmentIntersectsCircle(0, 100, 200, 100, 100, 100, 25)).toBe(true);
  });

  it('handles exact tangent and just-outside-tangent cases', () => {
    // Circle at (100, 100), r = 40; horizontal line at y = 60 is exactly tangent
    expect(segmentIntersectsCircle(0, 60, 200, 60, 100, 100, 40)).toBe(true);
    expect(segmentIntersectsCircle(0, 59.99, 200, 59.99, 100, 100, 40)).toBe(false);
  });

  it('handles zero-length segments inside, on boundary, and outside', () => {
    expect(segmentIntersectsCircle(100, 100, 100, 100, 100, 100, 30)).toBe(true);
    expect(segmentIntersectsCircle(130, 100, 130, 100, 100, 100, 30)).toBe(true);
    expect(segmentIntersectsCircle(131, 100, 131, 100, 100, 100, 30)).toBe(false);
  });

  it('handles endpoints inside the circle while the other endpoint is outside', () => {
    expect(segmentIntersectsCircle(100, 100, 300, 100, 100, 100, 35)).toBe(true);
    expect(segmentIntersectsCircle(0, 100, 115, 100, 100, 100, 35)).toBe(true);
    expect(segmentIntersectsCircle(90, 90, 110, 110, 100, 100, 40)).toBe(true);
  });

  it('handles vertical, horizontal, and diagonal swipes in either direction', () => {
    // Vertical up and down
    expect(segmentIntersectsCircle(150, 500, 150, 100, 150, 300, 30)).toBe(true);
    expect(segmentIntersectsCircle(150, 100, 150, 500, 150, 300, 30)).toBe(true);
    expect(segmentIntersectsCircle(181, 100, 181, 500, 150, 300, 30)).toBe(false);

    // Horizontal left-to-right and right-to-left
    expect(segmentIntersectsCircle(40, 300, 460, 300, 270, 320, 25)).toBe(true);
    expect(segmentIntersectsCircle(460, 300, 40, 300, 270, 320, 25)).toBe(true);

    // Diagonal swipes
    expect(segmentIntersectsCircle(100, 400, 300, 200, 200, 300, 10)).toBe(true);
    expect(segmentIntersectsCircle(300, 200, 100, 400, 220, 300, 15)).toBe(true);
    expect(segmentIntersectsCircle(100, 400, 300, 200, 260, 340, 20)).toBe(false);
  });
});

describe('solveLaunchVelocity', () => {
  it('hits exact target apex inside portrait play bounds (540x960)', () => {
    const cases = [
      { startX: 120, startY: SPAWN_BASE_Y, apexX: 270, apexY: 220 },
      { startX: PLAY_MIN_X, startY: SPAWN_BASE_Y, apexX: PLAY_MAX_X, apexY: APEX_MIN_Y },
      { startX: PLAY_MAX_X, startY: SPAWN_BASE_Y, apexX: PLAY_MIN_X, apexY: APEX_MAX_Y },
      { startX: 270, startY: SPAWN_BASE_Y, apexX: 270, apexY: 300 },
    ];

    for (const c of cases) {
      const { vx, vy } = solveLaunchVelocity(c.startX, c.startY, c.apexX, c.apexY, GRAVITY);
      const tApex = -vy / GRAVITY;
      expect(tApex).toBeGreaterThan(0);

      const xAtApex = c.startX + vx * tApex;
      const yAtApex = c.startY + vy * tApex + 0.5 * GRAVITY * tApex * tApex;

      expect(xAtApex).toBeCloseTo(c.apexX, 5);
      expect(yAtApex).toBeCloseTo(c.apexY, 5);
      expect(yAtApex).toBeGreaterThanOrEqual(APEX_MIN_Y - 1e-6);
      expect(yAtApex).toBeLessThanOrEqual(APEX_MAX_Y + 1e-6);
      expect(xAtApex).toBeGreaterThanOrEqual(PLAY_MIN_X - 1e-6);
      expect(xAtApex).toBeLessThanOrEqual(PLAY_MAX_X + 1e-6);
    }
  });

  it('clamps out-of-range apex targets into [55, 485] x [170, 410]', () => {
    const lowOut = solveLaunchVelocity(270, SPAWN_BASE_Y, -100, 10, GRAVITY);
    const tLow = -lowOut.vy / GRAVITY;
    expect(270 + lowOut.vx * tLow).toBeCloseTo(PLAY_MIN_X, 5);
    expect(SPAWN_BASE_Y + lowOut.vy * tLow + 0.5 * GRAVITY * tLow * tLow).toBeCloseTo(APEX_MIN_Y, 5);

    const highOut = solveLaunchVelocity(270, SPAWN_BASE_Y, 999, 850, GRAVITY);
    const tHigh = -highOut.vy / GRAVITY;
    expect(270 + highOut.vx * tHigh).toBeCloseTo(PLAY_MAX_X, 5);
    expect(SPAWN_BASE_Y + highOut.vy * tHigh + 0.5 * GRAVITY * tHigh * tHigh).toBeCloseTo(
      APEX_MAX_Y,
      5,
    );
  });
});

describe('generateWave', () => {
  it('keeps apex within [170, 410] and horizontal coords within [55, 485]', () => {
    const modes = ['classic', 'arcade'] as const;
    const times = [0, 3, 6, 15, 35, 65];

    for (const mode of modes) {
      for (const elapsed of times) {
        for (const isFrenzy of [false, true]) {
          for (let seed = 1; seed <= 40; seed += 1) {
            const wave = generateWave(mode, elapsed, isFrenzy, createMulberry32(seed * 97 + elapsed));
            expect(wave.length).toBeGreaterThanOrEqual(1);
            for (const item of wave) {
              expect(item.startX).toBeGreaterThanOrEqual(PLAY_MIN_X);
              expect(item.startX).toBeLessThanOrEqual(PLAY_MAX_X);
              expect(item.apexX).toBeGreaterThanOrEqual(PLAY_MIN_X);
              expect(item.apexX).toBeLessThanOrEqual(PLAY_MAX_X);
              expect(item.apexY).toBeGreaterThanOrEqual(APEX_MIN_Y);
              expect(item.apexY).toBeLessThanOrEqual(APEX_MAX_Y);
              expect(item.vy).toBeLessThan(0);

              const tApex = -item.vy / GRAVITY;
              const solvedApexX = item.startX + item.vx * tApex;
              const solvedApexY = item.startY + item.vy * tApex + 0.5 * GRAVITY * tApex * tApex;
              expect(solvedApexX).toBeGreaterThanOrEqual(PLAY_MIN_X - 1e-4);
              expect(solvedApexX).toBeLessThanOrEqual(PLAY_MAX_X + 1e-4);
              expect(solvedApexY).toBeGreaterThanOrEqual(APEX_MIN_Y - 1e-4);
              expect(solvedApexY).toBeLessThanOrEqual(APEX_MAX_Y + 1e-4);
            }
          }
        }
      }
    }
  });

  it('enforces >= 78px separation between hazards and core snacks (and prior items)', () => {
    let checkedHazards = 0;

    for (const mode of ['classic', 'arcade'] as const) {
      for (const elapsed of [10, 30, 55, 80]) {
        for (let seed = 1; seed <= 200; seed += 1) {
          const wave = generateWave(mode, elapsed, false, createMulberry32(seed * 131 + elapsed * 17));
          for (let i = 0; i < wave.length; i += 1) {
            const candidate = wave[i];
            if (!getEntityDef(candidate.entityId).isHazard) continue;
            checkedHazards += 1;

            for (let j = 0; j < i; j += 1) {
              const other = wave[j];
              if (!isCoreSnack(other.entityId) && !getEntityDef(other.entityId).isHazard) {
                continue;
              }
              const startDist = Math.abs(candidate.startX - other.startX);
              const apexDist = Math.hypot(candidate.apexX - other.apexX, candidate.apexY - other.apexY);
              const midDist = Math.abs(
                (candidate.startX + candidate.apexX) * 0.5 - (other.startX + other.apexX) * 0.5,
              );

              expect(startDist).toBeGreaterThanOrEqual(MIN_HAZARD_SEPARATION - 1e-6);
              expect(apexDist).toBeGreaterThanOrEqual(MIN_HAZARD_SEPARATION - 1e-6);
              expect(midDist).toBeGreaterThanOrEqual(MIN_HAZARD_SEPARATION * 0.85 - 1e-6);
            }
          }
        }
      }
    }

    expect(checkedHazards).toBeGreaterThan(20);
  });

  it('never spawns hazards during frenzy or during opening seconds', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const frenzyWave = generateWave('arcade', 45, true, createMulberry32(seed));
      expect(frenzyWave.every((w) => !getEntityDef(w.entityId).isHazard)).toBe(true);
      expect(frenzyWave.every((w) => !getEntityDef(w.entityId).isSpecial)).toBe(true);

      const earlyClassic = generateWave('classic', 2, false, createMulberry32(seed));
      expect(earlyClassic.every((w) => !getEntityDef(w.entityId).isHazard)).toBe(true);
      expect(earlyClassic.every((w) => !getEntityDef(w.entityId).isSpecial)).toBe(true);

      const earlyArcade = generateWave('arcade', 2, false, createMulberry32(seed));
      expect(earlyArcade.every((w) => !getEntityDef(w.entityId).isHazard)).toBe(true);
      expect(earlyArcade.every((w) => !getEntityDef(w.entityId).isSpecial)).toBe(true);
      expect(earlyArcade.every((w) => !getEntityDef(w.entityId).isComedy)).toBe(true);
      expect(frenzyWave.every((w) => !getEntityDef(w.entityId).isComedy)).toBe(true);
      expect(earlyClassic.every((w) => !getEntityDef(w.entityId).isComedy)).toBe(true);
    }
  });

  it('spawns rare comedy items mid-game with valid arcs and hazard-safe separation', () => {
    let comedyCount = 0;
    for (let seed = 1; seed <= 250; seed += 1) {
      const wave = generateWave('arcade', 25, false, createMulberry32(seed * 73));
      for (let i = 0; i < wave.length; i += 1) {
        const item = wave[i];
        if (!getEntityDef(item.entityId).isComedy) continue;
        comedyCount += 1;
        expect(item.startX).toBeGreaterThanOrEqual(PLAY_MIN_X);
        expect(item.startX).toBeLessThanOrEqual(PLAY_MAX_X);
        expect(item.apexX).toBeGreaterThanOrEqual(PLAY_MIN_X);
        expect(item.apexX).toBeLessThanOrEqual(PLAY_MAX_X);
        expect(item.apexY).toBeGreaterThanOrEqual(APEX_MIN_Y);
        expect(item.apexY).toBeLessThanOrEqual(APEX_MAX_Y);
        for (let j = 0; j < i; j += 1) {
          const other = wave[j];
          expect(Math.abs(item.startX - other.startX)).toBeGreaterThanOrEqual(
            MIN_HAZARD_SEPARATION - 1e-6,
          );
        }
      }
    }
    expect(comedyCount).toBeGreaterThan(10);
  });

  it('suppresses hazards & comedy when suppressHazards is true and spawns pare_pahit with safe separation', () => {
    let pareCount = 0;
    for (let seed = 1; seed <= 800; seed += 1) {
      const calm = generateWave('classic', 30, false, createMulberry32(seed * 31), true);
      expect(calm.every((w) => !getEntityDef(w.entityId).isHazard)).toBe(true);
      expect(calm.every((w) => !getEntityDef(w.entityId).isComedy)).toBe(true);

      const wave = generateWave('arcade', 40, false, createMulberry32(seed * 53));
      for (let i = 0; i < wave.length; i += 1) {
        if (wave[i].entityId === 'pare_pahit') {
          pareCount += 1;
          for (let j = 0; j < i; j += 1) {
            expect(Math.abs(wave[i].startX - wave[j].startX)).toBeGreaterThanOrEqual(
              MIN_HAZARD_SEPARATION - 1e-6,
            );
          }
        }
      }
    }
    expect(pareCount).toBeGreaterThan(10);
  });
});

describe('generateFrenzySideBurst', () => {
  it('spawns 2-3 core snacks launched from off-screen sides marked isSideCannon', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const burst = generateFrenzySideBurst(createMulberry32(seed * 41));
      expect(burst.length).toBeGreaterThanOrEqual(2);
      expect(burst.length).toBeLessThanOrEqual(3);
      for (const item of burst) {
        expect(isCoreSnack(item.entityId)).toBe(true);
        expect(item.isSideCannon).toBe(true);
        expect(item.startX < 0 || item.startX > 540).toBe(true);
        expect(item.apexX).toBeGreaterThanOrEqual(PLAY_MIN_X);
        expect(item.apexX).toBeLessThanOrEqual(PLAY_MAX_X);
        expect(item.apexY).toBeGreaterThanOrEqual(APEX_MIN_Y);
        expect(item.apexY).toBeLessThanOrEqual(APEX_MAX_Y);
      }
    }
  });
});

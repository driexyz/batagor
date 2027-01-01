import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type ComedyEntityId,
  type EntityId,
  type GameMode,
  type SliceableEntityId,
} from '../types/contracts';
import { COMEDY_ENTITY_IDS, CORE_SNACK_IDS, getEntityDef } from './catalog';

export const GRAVITY = 980;
export const PLAY_MIN_X = 55;
export const PLAY_MAX_X = LOGICAL_WIDTH - 55; // 485
export const APEX_MIN_Y = 170;
export const APEX_MAX_Y = 410;
export const SPAWN_BASE_Y = LOGICAL_HEIGHT + 58;
export const MIN_HAZARD_SEPARATION = 78;

export interface WaveSpawnItem {
  entityId: EntityId;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  delay: number;
  spin: number;
  apexX: number;
  apexY: number;
  isSideCannon?: boolean;
  gravityScale?: number;
}

export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    const px = cx - x1;
    const py = cy - y1;
    return px * px + py * py <= r * r;
  }
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const nearX = x1 + t * dx;
  const nearY = y1 + t * dy;
  const distX = cx - nearX;
  const distY = cy - nearY;
  return distX * distX + distY * distY <= r * r;
}

export function solveLaunchVelocity(
  startX: number,
  startY: number,
  targetApexX: number,
  targetApexY: number,
  gravity: number = GRAVITY,
): { vx: number; vy: number } {
  const clampedApexX = Math.max(PLAY_MIN_X, Math.min(PLAY_MAX_X, targetApexX));
  const clampedApexY = Math.max(APEX_MIN_Y, Math.min(APEX_MAX_Y, targetApexY));
  const heightDelta = Math.max(40, startY - clampedApexY);
  const timeToApex = Math.sqrt((2 * heightDelta) / gravity);
  const vy = -gravity * timeToApex;
  const vx = (clampedApexX - startX) / timeToApex;
  return { vx, vy };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * items.length) % items.length;
  return items[idx < 0 ? 0 : idx];
}

function hazardTooClose(
  startX: number,
  apexX: number,
  apexY: number,
  placed: WaveSpawnItem[],
  minSep: number = MIN_HAZARD_SEPARATION,
): boolean {
  for (let i = 0; i < placed.length; i += 1) {
    const other = placed[i];
    const startDist = Math.abs(startX - other.startX);
    const apexDx = apexX - other.apexX;
    const apexDy = apexY - other.apexY;
    const apexDist = Math.sqrt(apexDx * apexDx + apexDy * apexDy);
    const midX = (startX + apexX) * 0.5;
    const otherMidX = (other.startX + other.apexX) * 0.5;
    const midDist = Math.abs(midX - otherMidX);
    if (startDist < minSep || apexDist < minSep || midDist < minSep * 0.85) {
      return true;
    }
  }
  return false;
}

function makeLaunchItem(
  entityId: EntityId,
  startX: number,
  apexX: number,
  apexY: number,
  delay: number,
  rng: () => number,
  startY: number = SPAWN_BASE_Y,
  isSideCannon = false,
): WaveSpawnItem {
  const safeStartX = clamp(startX, PLAY_MIN_X, PLAY_MAX_X);
  const safeApexX = clamp(apexX, PLAY_MIN_X + 16, PLAY_MAX_X - 16);
  const safeApexY = clamp(apexY, APEX_MIN_Y, APEX_MAX_Y);
  const gravityScale =
    entityId === 'tempe_mendoan'
      ? 0.78
      : entityId === 'sempol_malang'
        ? 1.12
        : 1.0;
  const vel = solveLaunchVelocity(safeStartX, startY, safeApexX, safeApexY, GRAVITY * gravityScale);
  const spinMag = 1.6 + rng() * 2.8;
  const spin = rng() < 0.5 ? -spinMag : spinMag;
  return {
    entityId,
    startX: safeStartX,
    startY,
    vx: vel.vx,
    vy: entityId === 'sempol_malang' ? vel.vy * 1.0 : vel.vy,
    delay,
    spin,
    apexX: safeApexX,
    apexY: safeApexY,
    isSideCannon,
    gravityScale,
  };
}

export interface WaveSpawnProfile {
  allowedSnacks: readonly SliceableEntityId[];
  targetWeights?: Partial<Record<SliceableEntityId, number>>;
  allowedSpecials: readonly ('jeruk_limau' | 'batagor_emas' | 'batagor_kuah')[];
  specialChance?: number;
  goldenChance?: number;
  allowedHazards: readonly ('cabai_bomb' | 'batagor_gosong' | 'pare_pahit')[];
  hazardChance?: number;
  maxHazards?: number;
  allowedComedy: readonly ComedyEntityId[];
  comedyChance?: number;
  tightClusterChance?: number;
  minSnacks?: number;
  maxSnacks?: number;
  speedMultiplier?: number;
  sideCannonChance?: number;
}

function pickWeightedSnack(
  pool: readonly SliceableEntityId[],
  rng: () => number,
  weights?: Partial<Record<SliceableEntityId, number>>,
): SliceableEntityId {
  const safePool = pool.length > 0 ? pool : CORE_SNACK_IDS;
  if (!weights) {
    return pickRandom(safePool, rng);
  }
  let targetTotal = 0;
  const targets: Array<{ id: SliceableEntityId; w: number }> = [];
  for (let i = 0; i < safePool.length; i += 1) {
    const id = safePool[i];
    const w = weights[id];
    if (typeof w === 'number' && w > 0) {
      targetTotal += w;
      targets.push({ id, w });
    }
  }
  if (targets.length === 0 || targetTotal <= 0) {
    return pickRandom(safePool, rng);
  }
  const capped = Math.min(0.75, targetTotal);
  if (rng() < capped) {
    let pick = rng() * targetTotal;
    for (let i = 0; i < targets.length; i += 1) {
      pick -= targets[i].w;
      if (pick <= 0) return targets[i].id;
    }
    return targets[targets.length - 1].id;
  }
  return pickRandom(safePool, rng);
}

export function generateWave(
  mode: GameMode,
  elapsedSec: number,
  isFrenzy: boolean,
  rng: () => number,
  suppressHazards: boolean = isFrenzy,
  profile?: WaveSpawnProfile,
): WaveSpawnItem[] {
  const items: WaveSpawnItem[] = [];
  const difficulty = clamp(elapsedSec / (mode === 'arcade' ? 50 : 75), 0, 1);

  // Determine how many core snacks in this wave
  let snackCount = 2;
  const countRoll = rng();
  if (profile && (profile.minSnacks !== undefined || profile.maxSnacks !== undefined)) {
    const lo = Math.max(1, profile.minSnacks ?? 2);
    const hi = Math.max(lo, profile.maxSnacks ?? 4);
    snackCount = isFrenzy
      ? hi
      : lo + Math.floor(countRoll * (hi - lo + 1));
    snackCount = Math.min(hi, Math.max(lo, snackCount));
  } else if (isFrenzy) {
    snackCount = countRoll < 0.45 ? 4 : 3;
  } else if (mode === 'arcade') {
    if (countRoll < 0.35 + difficulty * 0.35) snackCount = 4;
    else if (countRoll < 0.85) snackCount = 3;
    else snackCount = 2;
  } else {
    if (elapsedSec < 8) {
      snackCount = countRoll < 0.45 ? 1 : 2;
    } else if (countRoll < 0.2 + difficulty * 0.4) {
      snackCount = 4;
    } else if (countRoll < 0.65 + difficulty * 0.2) {
      snackCount = 3;
    } else {
      snackCount = 2;
    }
  }

  // Spread core snacks nicely across portrait width
  const laneWidth = (PLAY_MAX_X - PLAY_MIN_X) / Math.max(1, snackCount);
  const baseDelay = isFrenzy ? 0.06 : 0.11;
  const clusterChance = profile?.tightClusterChance ?? (isFrenzy ? 0.55 : 0.25);
  const tightCluster = rng() < clusterChance;
  const snackPool = profile ? profile.allowedSnacks : CORE_SNACK_IDS;

  for (let i = 0; i < snackCount; i += 1) {
    const laneCenter = PLAY_MIN_X + laneWidth * (i + 0.5);
    const startX = clamp(
      laneCenter + (rng() - 0.5) * Math.min(72, laneWidth * 0.55),
      PLAY_MIN_X + 18,
      PLAY_MAX_X - 18,
    );
    const apexTargetX = tightCluster
      ? clamp(
          LOGICAL_WIDTH * 0.5 + (i - (snackCount - 1) * 0.5) * 72 + (rng() - 0.5) * 20,
          PLAY_MIN_X + 26,
          PLAY_MAX_X - 26,
        )
      : clamp(
          startX + (LOGICAL_WIDTH * 0.5 - startX) * (0.28 + rng() * 0.34) + (rng() - 0.5) * 54,
          PLAY_MIN_X + 26,
          PLAY_MAX_X - 26,
        );
    const apexY = APEX_MIN_Y + 18 + rng() * (APEX_MAX_Y - APEX_MIN_Y - 38);
    const delay = tightCluster ? i * 0.05 : i * (baseDelay + rng() * 0.08);
    const entityId = profile
      ? pickWeightedSnack(snackPool, rng, profile.targetWeights)
      : pickRandom(CORE_SNACK_IDS, rng);
    items.push(makeLaunchItem(entityId, startX, apexTargetX, apexY, delay, rng));
  }

  // Special spawn chance (Jeruk Limau or Batagor Emas; Batagor Kuah handled by engine cooldown)
  const genericSpecialPool: Array<'jeruk_limau' | 'batagor_emas'> = profile
    ? profile.allowedSpecials.filter(
        (id): id is 'jeruk_limau' | 'batagor_emas' => id === 'jeruk_limau' || id === 'batagor_emas',
      )
    : ['jeruk_limau', 'batagor_emas'];
  const allowSpecials =
    genericSpecialPool.length > 0 &&
    elapsedSec > (profile && (profile.goldenChance ?? 0) >= 0.7 ? 1 : mode === 'arcade' ? 3 : 6);
  if (allowSpecials && !isFrenzy) {
    const specialRoll = rng();
    const chance = profile?.specialChance ?? (mode === 'arcade' ? 0.16 : 0.11);
    if (specialRoll < chance) {
      let specialId: EntityId;
      if (genericSpecialPool.length === 1) {
        specialId = genericSpecialPool[0];
      } else {
        const goldProb = profile?.goldenChance ?? 0.44;
        specialId = rng() < goldProb ? 'batagor_emas' : 'jeruk_limau';
      }
      const startX = 120 + rng() * (LOGICAL_WIDTH - 240);
      const apexX = 150 + rng() * (LOGICAL_WIDTH - 300);
      const apexY = specialId === 'batagor_emas' ? 235 + rng() * 75 : 210 + rng() * 115;
      items.push(
        makeLaunchItem(specialId, startX, apexX, apexY, 0.08 + rng() * 0.14, rng),
      );
    }
  }

  // Hazards: clean horizontal spacing, never right on top of a core snack
  const hazardPool = profile ? profile.allowedHazards : (['cabai_bomb', 'batagor_gosong', 'pare_pahit'] as const);
  const allowHazards =
    !suppressHazards &&
    hazardPool.length > 0 &&
    (profile?.hazardChance === undefined || profile.hazardChance > 0) &&
    elapsedSec > (mode === 'arcade' ? 4 : profile ? 2.5 : 5);
  if (allowHazards) {
    let maxHazards = 0;
    if (profile) {
      const cap = Math.max(0, profile.maxHazards ?? 1);
      const hc = profile.hazardChance ?? 0.35;
      if (cap >= 2 && rng() < hc * 0.45) maxHazards = 2;
      else if (cap >= 1 && rng() < hc) maxHazards = 1;
    } else {
      maxHazards =
        difficulty > 0.55 && rng() < 0.32 ? 2 : rng() < 0.42 + difficulty * 0.3 ? 1 : 0;
    }

    for (let h = 0; h < maxHazards; h += 1) {
      let hazardId: EntityId;
      if (profile) {
        hazardId = pickRandom(hazardPool, rng);
      } else {
        const hazardRoll = rng();
        hazardId =
          hazardRoll < 0.42
            ? 'cabai_bomb'
            : hazardRoll < 0.74
              ? 'batagor_gosong'
              : 'pare_pahit';
      }
      const hazardRadius = getEntityDef(hazardId).radius;
      const requiredSep = Math.max(MIN_HAZARD_SEPARATION, hazardRadius * 2 + 4);

      let chosen: WaveSpawnItem | null = null;
      for (let attempt = 0; attempt < 16; attempt += 1) {
        const startX = PLAY_MIN_X + 18 + rng() * (PLAY_MAX_X - PLAY_MIN_X - 36);
        const apexX = clamp(
          startX + (rng() - 0.5) * 90,
          PLAY_MIN_X + 20,
          PLAY_MAX_X - 20,
        );
        const apexY = APEX_MIN_Y + 35 + rng() * (APEX_MAX_Y - APEX_MIN_Y - 35);
        if (!hazardTooClose(startX, apexX, apexY, items, requiredSep)) {
          chosen = makeLaunchItem(
            hazardId,
            startX,
            apexX,
            apexY,
            0.05 + rng() * 0.2,
            rng,
          );
          break;
        }
      }
      if (chosen) {
        items.push(chosen);
      }
    }
  }

  // Rare comedy prank cameo (non-fatal -3 pt distractor, never during Frenzy / Kuah Hangat or opening seconds)
  const comedyPool = profile ? profile.allowedComedy : COMEDY_ENTITY_IDS;
  const comedyChance = profile ? (profile.comedyChance ?? 0) : (mode === 'arcade' ? 0.24 : 0.20);
  const allowComedy =
    !suppressHazards &&
    comedyPool.length > 0 &&
    comedyChance > 0 &&
    elapsedSec > (mode === 'arcade' ? 5 : profile ? 3 : 6);
  if (allowComedy && rng() < comedyChance) {
    const comedyId = pickRandom(comedyPool, rng);
    const requiredSep = MIN_HAZARD_SEPARATION;
    let chosen: WaveSpawnItem | null = null;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const startX = PLAY_MIN_X + 4 + rng() * (PLAY_MAX_X - PLAY_MIN_X - 8);
      const apexX = clamp(
        startX + (rng() - 0.5) * 110,
        PLAY_MIN_X + 18,
        PLAY_MAX_X - 18,
      );
      const apexY = APEX_MIN_Y + 24 + rng() * (APEX_MAX_Y - APEX_MIN_Y - 30);
      if (!hazardTooClose(startX, apexX, apexY, items, requiredSep)) {
        chosen = makeLaunchItem(
          comedyId,
          startX,
          apexX,
          apexY,
          0.16 + rng() * 0.24,
          rng,
        );
        break;
      }
    }
    if (!chosen) {
      // Deterministic edge/gap scan so comedy still fits cleanly when space exists
      const candidates = [PLAY_MIN_X + 2, PLAY_MAX_X - 2, 138, 224, 316, 402];
      for (let c = 0; c < candidates.length; c += 1) {
        const startX = candidates[c];
        const apexX = clamp(
          startX + (startX < LOGICAL_WIDTH * 0.5 ? 28 : -28),
          PLAY_MIN_X + 18,
          PLAY_MAX_X - 18,
        );
        const apexY = APEX_MIN_Y + 40 + (c % 3) * 70;
        if (!hazardTooClose(startX, apexX, apexY, items, requiredSep)) {
          chosen = makeLaunchItem(
            comedyId,
            startX,
            apexX,
            apexY,
            0.22 + rng() * 0.20,
            rng,
          );
          break;
        }
      }
    }
    if (chosen) {
      items.push(chosen);
    }
  }

  return items;
}

export function createBatagorKuahSpawn(rng: () => number): WaveSpawnItem {
  const startX = 140 + rng() * (LOGICAL_WIDTH - 280);
  const apexX = 175 + rng() * (LOGICAL_WIDTH - 350);
  const apexY = 235 + rng() * 75;
  return makeLaunchItem('batagor_kuah', startX, apexX, apexY, 0.05, rng);
}

export function generateFrenzySideBurst(
  rng: () => number,
  allowedSnacks?: readonly SliceableEntityId[],
): WaveSpawnItem[] {
  const fromLeft = rng() < 0.5;
  const startX = fromLeft ? -36 : LOGICAL_WIDTH + 36;
  const startY = 470 + rng() * 140;
  const targetApexX = fromLeft
    ? 220 + rng() * 165
    : 155 + rng() * 165;
  const targetApexY = 230 + rng() * 135;
  const heightDelta = Math.max(60, startY - targetApexY);
  const tApex = Math.sqrt((2 * heightDelta) / GRAVITY);
  const vy = -GRAVITY * tApex;
  const vx = (targetApexX - startX) / tApex;

  const snackPool =
    allowedSnacks && allowedSnacks.length > 0 ? allowedSnacks : CORE_SNACK_IDS;
  const count = rng() < 0.55 ? 2 : 3;
  const burst: WaveSpawnItem[] = [];
  for (let i = 0; i < count; i += 1) {
    const entityId = pickRandom(snackPool, rng);
    const spinMag = 2.2 + rng() * 2.5;
    burst.push({
      entityId,
      startX,
      startY: startY + i * 28,
      vx: vx * (0.94 + i * 0.06),
      vy: vy * (0.97 + rng() * 0.08),
      delay: i * 0.14,
      spin: fromLeft ? spinMag : -spinMag,
      apexX: targetApexX,
      apexY: targetApexY,
      isSideCannon: true,
    });
  }
  return burst;
}

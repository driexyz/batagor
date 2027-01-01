import {
  LOGICAL_WIDTH,
  type BladeId,
  type ComedyEntityId,
  type PlatableEntityId,
  type SliceableEntityId,
} from '../types/contracts';
import { getBladeDef, getEntityDef, isSlapstickAnimal } from './catalog';
import { GRAVITY } from './physics';

export type QualityTier = 'high' | 'medium' | 'low';

export interface SplatterDecal {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  angle: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  rotation: number;
  blobs: number;
  streakCount: number;
  seed: number;
}

export interface SlashFlash {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  length: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FlyingHalf {
  active: boolean;
  entityId: PlatableEntityId;
  side: 'left' | 'right';
  mode: 'half' | 'cicak_flee' | 'cicak_tail' | 'kecoa_bonk';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  radius: number;
  gravityScale: number;
  wigglePhase: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravityScale: number;
  shape: 'circle' | 'star' | 'diamond' | 'crumb';
  rotation: number;
  spin: number;
}

export interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface FloatingCallout {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  subText: string;
  color: string;
  strokeColor: string;
  fontSize: number;
  life: number;
  maxLife: number;
  isBanner: boolean;
}

export interface TrailPoint {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export interface ToastBanner {
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const MAX_SPLATTERS = 16;
const MAX_SLASH_FLASHES = 10;
const MAX_HALVES = 36;
const MAX_PARTICLES = 140;
const MAX_RINGS = 14;
const MAX_CALLOUTS = 24;
const MAX_TRAIL_POINTS = 26;
const TRAIL_MAX_AGE = 0.2;

const SPLATTER_CAP_BY_TIER: Record<QualityTier, number> = {
  high: 16,
  medium: 10,
  low: 6,
};

const PARTICLE_CAP_BY_TIER: Record<QualityTier, number> = {
  high: 140,
  medium: 90,
  low: 55,
};

export class VfxSystem {
  public readonly splatters: SplatterDecal[] = [];
  public readonly slashFlashes: SlashFlash[] = [];
  public readonly halves: FlyingHalf[] = [];
  public readonly particles: Particle[] = [];
  public readonly rings: ShockwaveRing[] = [];
  public readonly callouts: FloatingCallout[] = [];
  public trail: TrailPoint[] = [];
  public shopTrail: TrailPoint[] = [];

  public shakeTime = 0;
  public shakeMaxTime = 0.2;
  public shakeMagnitude = 0;
  public hitStopTimer = 0;
  public flashColor = '#FFFFFF';
  public flashAlpha = 0;
  public scorePopTimer = 0;
  public lifeLostTimer = 0;
  public toast: ToastBanner | null = null;
  public qualityTier: QualityTier = 'high';

  private ambienceAccum = 0;
  private rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    for (let i = 0; i < MAX_SPLATTERS; i += 1) {
      this.splatters.push({
        active: false,
        x: 0,
        y: 0,
        radius: 20,
        angle: 0,
        color: '#C8823B',
        secondaryColor: '#4D2612',
        life: 0,
        maxLife: 1,
        rotation: 0,
        blobs: 5,
        streakCount: 4,
        seed: i * 1.7,
      });
    }
    for (let i = 0; i < MAX_SLASH_FLASHES; i += 1) {
      this.slashFlashes.push({
        active: false,
        x: 0,
        y: 0,
        angle: 0,
        length: 145,
        color: '#FFD43B',
        life: 0,
        maxLife: 0.16,
      });
    }
    for (let i = 0; i < MAX_HALVES; i += 1) {
      this.halves.push({
        active: false,
        entityId: 'batagor_tahu',
        side: 'left',
        mode: 'half',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rotation: 0,
        spin: 0,
        radius: 42,
        gravityScale: 0.92,
        wigglePhase: 0,
        life: 0,
        maxLife: 1,
      });
    }
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 5,
        color: '#FFD43B',
        life: 0,
        maxLife: 0.5,
        gravityScale: 0.6,
        shape: 'circle',
        rotation: 0,
        spin: 0,
      });
    }
    for (let i = 0; i < MAX_RINGS; i += 1) {
      this.rings.push({
        active: false,
        x: 0,
        y: 0,
        radius: 10,
        maxRadius: 100,
        color: '#FFFFFF',
        lineWidth: 6,
        life: 0,
        maxLife: 0.35,
      });
    }
    for (let i = 0; i < MAX_CALLOUTS; i += 1) {
      this.callouts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -55,
        text: '',
        subText: '',
        color: '#FFFFFF',
        strokeColor: '#2B160B',
        fontSize: 28,
        life: 0,
        maxLife: 0.9,
        isBanner: false,
      });
    }
  }

  public setQualityTier(tier: QualityTier): void {
    this.qualityTier = tier;
    const maxSplat = SPLATTER_CAP_BY_TIER[tier];
    for (let i = maxSplat; i < this.splatters.length; i += 1) {
      this.splatters[i].active = false;
    }
    const maxPart = PARTICLE_CAP_BY_TIER[tier];
    for (let i = maxPart; i < this.particles.length; i += 1) {
      this.particles[i].active = false;
    }
  }

  public clearRound(): void {
    for (let i = 0; i < this.splatters.length; i += 1) this.splatters[i].active = false;
    for (let i = 0; i < this.slashFlashes.length; i += 1) this.slashFlashes[i].active = false;
    for (let i = 0; i < this.halves.length; i += 1) this.halves[i].active = false;
    for (let i = 0; i < this.particles.length; i += 1) this.particles[i].active = false;
    for (let i = 0; i < this.rings.length; i += 1) this.rings[i].active = false;
    for (let i = 0; i < this.callouts.length; i += 1) this.callouts[i].active = false;
    this.trail = [];
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this.hitStopTimer = 0;
    this.flashAlpha = 0;
    this.scorePopTimer = 0;
    this.lifeLostTimer = 0;
    this.ambienceAccum = 0;
  }

  public clearTrail(): void {
    this.trail = [];
  }

  public clearShopTrail(): void {
    this.shopTrail = [];
  }

  public triggerScorePop(): void {
    this.scorePopTimer = 0.24;
  }

  public triggerLifeLost(): void {
    this.lifeLostTimer = 0.45;
  }

  public addShopTrailPoint(x: number, y: number, _bladeId: BladeId): void {
    this.shopTrail.push({ x, y, age: 0, maxAge: 0.24 });
    if (this.shopTrail.length > MAX_TRAIL_POINTS) {
      this.shopTrail.shift();
    }
  }

  public addTrailPoint(x: number, y: number, bladeId: BladeId): void {
    this.trail.push({ x, y, age: 0, maxAge: TRAIL_MAX_AGE });
    if (this.trail.length > MAX_TRAIL_POINTS) {
      this.trail.shift();
    }
    // Emit subtle signature blade sparks while swiping
    if (this.trail.length >= 2) {
      const prev = this.trail[this.trail.length - 2];
      const dx = x - prev.x;
      const dy = y - prev.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 64) {
        const blade = getBladeDef(bladeId);
        const count =
          blade.trailStyle === 'dragon' ||
          blade.trailStyle === 'flame' ||
          blade.trailStyle === 'scissor' ||
          blade.trailStyle === 'wayang' ||
          blade.trailStyle === 'suroboyo'
            ? 2
            : 1;
        for (let i = 0; i < count; i += 1) {
          this.spawnParticle({
            x: x + (this.rng() - 0.5) * 10,
            y: y + (this.rng() - 0.5) * 10,
            vx: -dx * 1.4 + (this.rng() - 0.5) * 110,
            vy: -dy * 1.4 + (this.rng() - 0.5) * 110,
            size:
              blade.trailStyle === 'dragon' || blade.trailStyle === 'suroboyo'
                ? 5.5 + this.rng() * 3.5
                : blade.trailStyle === 'scissor' || blade.trailStyle === 'wayang'
                  ? 4.2 + this.rng() * 2.8
                  : 4 + this.rng() * 3,
            color: i === 0 ? blade.sparkColor : blade.glowColor,
            maxLife: 0.22 + this.rng() * 0.14,
            gravityScale:
              blade.trailStyle === 'flame'
                ? -0.35
                : blade.trailStyle === 'scissor'
                  ? 0.32
                  : 0.15,
            shape:
              blade.trailStyle === 'dragon' || blade.trailStyle === 'suroboyo'
                ? 'star'
                : blade.trailStyle === 'bamboo' || blade.trailStyle === 'wayang'
                  ? 'diamond'
                  : blade.trailStyle === 'scissor'
                    ? i === 0
                      ? 'crumb'
                      : 'star'
                    : 'circle',
          });
        }
      }
    }
  }

  public emitEntityAmbience(
    entities: ReadonlyArray<{ entityId: string; x: number; y: number; rotation: number; sliced: boolean }>,
    dt: number,
  ): void {
    this.ambienceAccum += dt;
    if (this.ambienceAccum < 0.045) return;
    this.ambienceAccum = 0;

    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      if (e.sliced) continue;
      if (e.entityId === 'cabai_bomb') {
        const fx = e.x + Math.cos(e.rotation - Math.PI * 0.5) * 28;
        const fy = e.y + Math.sin(e.rotation - Math.PI * 0.5) * 28;
        this.spawnParticle({
          x: fx + (this.rng() - 0.5) * 6,
          y: fy + (this.rng() - 0.5) * 6,
          vx: (this.rng() - 0.5) * 95,
          vy: -45 - this.rng() * 85,
          size: 3.5 + this.rng() * 3.5,
          color: this.rng() > 0.45 ? '#FFBE0B' : '#FF5A1F',
          maxLife: 0.24 + this.rng() * 0.14,
          gravityScale: 0.35,
          shape: this.rng() > 0.5 ? 'star' : 'circle',
        });
      } else if (e.entityId === 'batagor_gosong') {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 24,
          y: e.y - 16 + (this.rng() - 0.5) * 10,
          vx: (this.rng() - 0.5) * 32,
          vy: -36 - this.rng() * 44,
          size: 7 + this.rng() * 6,
          color: this.rng() > 0.45 ? '#5C5454' : '#3A3535',
          maxLife: 0.46 + this.rng() * 0.24,
          gravityScale: -0.22,
          shape: 'circle',
        });
      } else if (e.entityId === 'batagor_emas' && this.rng() > 0.35) {
        const a = this.rng() * Math.PI * 2;
        const d = 18 + this.rng() * 24;
        this.spawnParticle({
          x: e.x + Math.cos(a) * d,
          y: e.y + Math.sin(a) * d,
          vx: Math.cos(a) * 28,
          vy: Math.sin(a) * 28 - 22,
          size: 4 + this.rng() * 4,
          color: this.rng() > 0.5 ? '#FFF8B8' : '#FFD43B',
          maxLife: 0.3 + this.rng() * 0.2,
          gravityScale: -0.08,
          shape: 'star',
        });
      } else if (e.entityId === 'batagor_kuah' && this.rng() > 0.35) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 28,
          y: e.y - 22 + (this.rng() - 0.5) * 8,
          vx: (this.rng() - 0.5) * 22,
          vy: -42 - this.rng() * 36,
          size: this.rng() > 0.4 ? 6.5 + this.rng() * 4.5 : 4 + this.rng() * 2.5,
          color: this.rng() > 0.35 ? '#FFF8E1' : '#FDE047',
          maxLife: 0.42 + this.rng() * 0.24,
          gravityScale: -0.18,
          shape: this.rng() > 0.72 ? 'star' : 'circle',
        });
      } else if (e.entityId === 'pare_pahit' && this.rng() > 0.52) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 28,
          y: e.y + (this.rng() - 0.5) * 28,
          vx: (this.rng() - 0.5) * 28,
          vy: -24 - this.rng() * 24,
          size: 3.5 + this.rng() * 3,
          color: this.rng() > 0.5 ? '#84CC16' : '#4D7C0F',
          maxLife: 0.30 + this.rng() * 0.16,
          gravityScale: -0.12,
          shape: 'circle',
        });
      } else if (e.entityId === 'gehu_jeletot' && this.rng() > 0.58) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 26,
          y: e.y - 12 + (this.rng() - 0.5) * 14,
          vx: (this.rng() - 0.5) * 34,
          vy: -30 - this.rng() * 32,
          size: 3.2 + this.rng() * 2.8,
          color: this.rng() > 0.5 ? '#FF7B00' : '#EF4444',
          maxLife: 0.24 + this.rng() * 0.14,
          gravityScale: -0.16,
          shape: 'diamond',
        });
      } else if (e.entityId === 'cimol_meletus' && this.rng() > 0.65) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 30,
          y: e.y + (this.rng() - 0.5) * 26,
          vx: (this.rng() - 0.5) * 24,
          vy: -16 - this.rng() * 22,
          size: 3.2 + this.rng() * 2.6,
          color: '#FEF08A',
          maxLife: 0.22 + this.rng() * 0.12,
          gravityScale: -0.05,
          shape: 'star',
        });
      } else if (e.entityId === 'jeruk_limau' && this.rng() > 0.5) {
        const a = this.rng() * Math.PI * 2;
        const d = 16 + this.rng() * 22;
        this.spawnParticle({
          x: e.x + Math.cos(a) * d,
          y: e.y + Math.sin(a) * d,
          vx: Math.cos(a) * 24,
          vy: Math.sin(a) * 24 - 16,
          size: 3.5 + this.rng() * 3.5,
          color: this.rng() > 0.45 ? '#D9FF7A' : '#7FD83B',
          maxLife: 0.28 + this.rng() * 0.18,
          gravityScale: -0.06,
          shape: 'diamond',
        });
      } else if (e.entityId === 'kecoa' && this.rng() > 0.45) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 44,
          y: e.y + (this.rng() - 0.5) * 32,
          vx: (this.rng() - 0.5) * 80,
          vy: (this.rng() - 0.5) * 50,
          size: 3 + this.rng() * 2.5,
          color: this.rng() > 0.5 ? '#FDE047' : '#D97706',
          maxLife: 0.18 + this.rng() * 0.12,
          gravityScale: 0,
          shape: 'diamond',
        });
      } else if (e.entityId === 'garpu_somay' && this.rng() > 0.55) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 36,
          y: e.y + (this.rng() - 0.5) * 36,
          vx: (this.rng() - 0.5) * 22,
          vy: -18 - this.rng() * 18,
          size: 4 + this.rng() * 3.5,
          color: '#E0F2FE',
          maxLife: 0.26 + this.rng() * 0.14,
          gravityScale: -0.04,
          shape: 'star',
        });
      } else if (e.entityId === 'pesawat_kertas' && this.rng() > 0.4) {
        this.spawnParticle({
          x: e.x + (this.rng() - 0.5) * 18,
          y: e.y + (this.rng() - 0.5) * 18,
          vx: (this.rng() - 0.5) * 25,
          vy: 10 + this.rng() * 20,
          size: 3 + this.rng() * 2.5,
          color: '#F1F5F9',
          maxLife: 0.28 + this.rng() * 0.16,
          gravityScale: 0.05,
          shape: 'circle',
        });
      }
    }
  }

  public triggerShake(magnitude: number, duration = 0.2): void {
    if (magnitude >= this.shakeMagnitude || this.shakeTime <= 0) {
      this.shakeMagnitude = magnitude;
      this.shakeTime = duration;
      this.shakeMaxTime = duration;
    }
  }

  public triggerHitStop(duration = 0.042): void {
    if (duration > this.hitStopTimer) {
      this.hitStopTimer = duration;
    }
  }

  public triggerFlash(color: string, alpha = 0.45): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  public showToast(text: string, color = '#FFD43B', duration = 2.6): void {
    this.toast = { text, color, life: duration, maxLife: duration };
  }

  public consumeHitStop(rawDt: number): number {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      // Decay screen shake & trail slightly even during hitstop for crisp punch
      this.decayFlashAndShake(rawDt * 0.4);
      return 0;
    }
    return rawDt;
  }

  private decayFlashAndShake(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);
    }
  }

  public step(rawDt: number): void {
    const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(rawDt, 0.05)) : 0;
    this.decayFlashAndShake(dt);

    if (this.scorePopTimer > 0) {
      this.scorePopTimer = Math.max(0, this.scorePopTimer - dt);
    }
    if (this.lifeLostTimer > 0) {
      this.lifeLostTimer = Math.max(0, this.lifeLostTimer - dt);
    }

    if (this.toast) {
      this.toast.life -= dt;
      if (this.toast.life <= 0) {
        this.toast = null;
      }
    }

    for (let i = this.trail.length - 1; i >= 0; i -= 1) {
      this.trail[i].age += dt;
      if (this.trail[i].age >= this.trail[i].maxAge) {
        this.trail.splice(i, 1);
      }
    }

    for (let i = this.shopTrail.length - 1; i >= 0; i -= 1) {
      this.shopTrail[i].age += dt;
      if (this.shopTrail[i].age >= this.shopTrail[i].maxAge) {
        this.shopTrail.splice(i, 1);
      }
    }

    for (let i = 0; i < this.slashFlashes.length; i += 1) {
      const f = this.slashFlashes[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
    }

    for (let i = 0; i < this.splatters.length; i += 1) {
      const s = this.splatters[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }

    for (let i = 0; i < this.halves.length; i += 1) {
      const h = this.halves[i];
      if (!h.active) continue;
      h.life -= dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vy += GRAVITY * h.gravityScale * dt;
      if (h.mode === 'cicak_tail') {
        h.wigglePhase += dt * 26;
        h.rotation += h.spin * dt;
      } else if (h.mode === 'cicak_flee') {
        h.wigglePhase += dt * 22;
        h.vx *= 1 + 0.12 * dt; // scurries faster off-screen!
        h.rotation += h.spin * dt;
      } else {
        h.rotation += h.spin * dt;
      }
      if (h.life <= 0 || h.y > 1120 || h.x < -160 || h.x > LOGICAL_WIDTH + 160) {
        h.active = false;
      }
    }

    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += GRAVITY * p.gravityScale * dt;
      p.rotation += p.spin * dt;
      if (p.life <= 0) p.active = false;
    }

    for (let i = 0; i < this.rings.length; i += 1) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      const progress = 1 - Math.max(0, r.life / r.maxLife);
      r.radius = r.maxRadius * (0.2 + 0.8 * (1 - (1 - progress) * (1 - progress)));
      if (r.life <= 0) r.active = false;
    }

    for (let i = 0; i < this.callouts.length; i += 1) {
      const c = this.callouts[i];
      if (!c.active) continue;
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= 0.94;
      if (c.life <= 0) c.active = false;
    }
  }

  public getShakeOffset(): { ox: number; oy: number } {
    if (this.shakeTime <= 0 || this.shakeMagnitude <= 0.1) {
      return { ox: 0, oy: 0 };
    }
    const falloff = this.shakeTime / Math.max(0.001, this.shakeMaxTime);
    const amp = this.shakeMagnitude * falloff;
    return {
      ox: (this.rng() * 2 - 1) * amp,
      oy: (this.rng() * 2 - 1) * amp,
    };
  }

  public spawnSliceEffect(
    entityId: SliceableEntityId,
    x: number,
    y: number,
    angle: number,
    goldenHit: boolean,
  ): void {
    const def = getEntityDef(entityId);

    // Directional peanut/kecap/lime/gold splatter decal aligned to the swipe vector
    this.spawnSplatter(x, y, def.splashPrimary, def.splashSecondary, goldenHit ? 50 : 42, angle);

    // Sharp Fruit-Ninja severance slash flash streak
    this.spawnSlashFlash(x, y, angle, goldenHit ? 185 : 145, goldenHit ? '#FFE854' : def.splashSecondary);

    // Two rotating sliced halves launching perpendicular to slice angle
    if (!goldenHit) {
      const perpX = -Math.sin(angle);
      const perpY = Math.cos(angle);
      const speed = 165 + this.rng() * 90;
      this.spawnHalf(entityId, 'left', x, y, -perpX * speed, -Math.abs(perpY * speed) - 185, angle, -4.5 - this.rng() * 3.5, def.radius);
      this.spawnHalf(entityId, 'right', x, y, perpX * speed, -Math.abs(perpY * speed) - 170, angle, 4.5 + this.rng() * 3.5, def.radius);
      this.triggerHitStop(0.024);
    } else {
      // Batagor Emas piñata burst ring & extra stars
      this.spawnRing(x, y, 108, '#FFD43B', 7, 0.34);
      this.triggerShake(7, 0.14);
      this.triggerHitStop(0.04);
      this.triggerFlash('#FFE680', 0.16);
    }

    // Sauce droplets & crispy crumbs biased slightly along slice direction
    const dropletCount = goldenHit ? 18 : 13;
    for (let i = 0; i < dropletCount; i += 1) {
      const a = i < 6 ? angle + (this.rng() - 0.5) * 0.9 : this.rng() * Math.PI * 2;
      const spd = 135 + this.rng() * (goldenHit ? 310 : 255);
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 85,
        size: 4 + this.rng() * (goldenHit ? 7 : 6),
        color: i % 3 === 0 ? def.splashSecondary : def.splashPrimary,
        maxLife: 0.38 + this.rng() * 0.28,
        gravityScale: goldenHit ? 0.35 : 0.72,
        shape: goldenHit && i % 2 === 0 ? 'star' : i % 3 === 0 ? 'crumb' : 'circle',
      });
    }

    // Crisp slice flash ring
    this.spawnRing(x, y, goldenHit ? 82 : 66, goldenHit ? '#FFF5B8' : def.splashSecondary, 5, 0.25);
  }

  public spawnFrenzyBurst(x: number, y: number): void {
    this.spawnRing(x, y, 220, '#9EF01A', 10, 0.45);
    this.spawnRing(x, y, 160, '#FFD43B', 8, 0.38);
    this.triggerShake(10, 0.28);
    this.triggerHitStop(0.052);
    this.triggerFlash('#FFE55E', 0.34);
    for (let i = 0; i < 24; i += 1) {
      const a = (Math.PI * 2 * i) / 24 + (this.rng() - 0.5) * 0.15;
      const spd = 190 + this.rng() * 240;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 6 + this.rng() * 7,
        color: i % 2 === 0 ? '#7FD83B' : '#FFD43B',
        maxLife: 0.55 + this.rng() * 0.3,
        gravityScale: 0.25,
        shape: i % 2 === 0 ? 'star' : 'diamond',
      });
    }
  }

  public spawnCabaiExplosion(x: number, y: number): void {
    this.spawnSplatter(x, y, '#E63946', '#FF9F1C', 64, this.rng() * Math.PI * 2);
    this.spawnRing(x, y, 210, '#FF4D4D', 12, 0.42);
    this.spawnRing(x, y, 140, '#FFD166', 8, 0.32);
    this.triggerShake(18, 0.38);
    this.triggerHitStop(0.055);
    this.triggerFlash('#FF4040', 0.52);
    for (let i = 0; i < 28; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const spd = 160 + this.rng() * 340;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 6 + this.rng() * 10,
        color: i % 3 === 0 ? '#FFD166' : i % 2 === 0 ? '#E63946' : '#FF7B00',
        maxLife: 0.45 + this.rng() * 0.35,
        gravityScale: 0.45,
        shape: i % 3 === 0 ? 'diamond' : 'circle',
      });
    }
  }

  public spawnGosongPuff(x: number, y: number): void {
    this.spawnSplatter(x, y, '#3A3535', '#6B6363', 46, this.rng() * Math.PI * 2);
    this.spawnRing(x, y, 96, '#5C5454', 7, 0.34);
    this.triggerShake(9, 0.22);
    this.triggerHitStop(0.038);
    this.triggerFlash('#221E1E', 0.26);
    for (let i = 0; i < 18; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const spd = 70 + this.rng() * 165;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 8 + this.rng() * 11,
        color: i % 2 === 0 ? '#4A4343' : '#7D7474',
        maxLife: 0.48 + this.rng() * 0.32,
        gravityScale: -0.18,
        shape: 'circle',
      });
    }
  }

  public spawnKuahBurst(x: number, y: number): void {
    this.spawnSplatter(x, y, '#F59E0B', '#4ADE80', 58, this.rng() * Math.PI * 2);
    this.spawnRing(x, y, 210, '#FCD34D', 9, 0.46);
    this.spawnRing(x, y, 145, '#4ADE80', 7, 0.38);
    this.triggerShake(8, 0.24);
    this.triggerHitStop(0.044);
    this.triggerFlash('#FEF3C7', 0.28);
    for (let i = 0; i < 24; i += 1) {
      const a = (Math.PI * 2 * i) / 24 + (this.rng() - 0.5) * 0.2;
      const spd = 120 + this.rng() * 210;
      const isSteam = i % 3 === 0;
      const isHerb = i % 3 === 1;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd * (isSteam ? 0.6 : 1),
        vy: Math.sin(a) * spd - (isSteam ? 95 : 40),
        size: isSteam ? 9 + this.rng() * 7 : isHerb ? 5 + this.rng() * 4 : 5.5 + this.rng() * 5,
        color: isSteam ? '#FFF8E1' : isHerb ? '#4ADE80' : '#F59E0B',
        maxLife: isSteam ? 0.62 + this.rng() * 0.28 : 0.45 + this.rng() * 0.24,
        gravityScale: isSteam ? -0.24 : 0.38,
        shape: isHerb ? 'diamond' : isSteam ? 'circle' : 'star',
      });
    }
  }

  public spawnCimolPopBurst(x: number, y: number): void {
    this.spawnRing(x, y, 118, '#FEF08A', 6, 0.28);
    this.spawnRing(x, y, 74, '#F59E0B', 4, 0.20);
    this.triggerShake(5, 0.14);
    for (let i = 0; i < 14; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const spd = 110 + this.rng() * 195;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: 4.5 + this.rng() * 4.5,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#FEF3C7' : '#F59E0B',
        maxLife: 0.34 + this.rng() * 0.20,
        gravityScale: 0.46,
        shape: i % 2 === 0 ? 'crumb' : 'star',
      });
    }
  }

  public spawnPareBitterPuff(x: number, y: number): void {
    this.spawnSplatter(x, y, '#4D7C0F', '#A3E635', 50, this.rng() * Math.PI * 2);
    this.spawnRing(x, y, 108, '#84CC16', 7, 0.34);
    this.triggerShake(8, 0.22);
    this.triggerHitStop(0.032);
    this.triggerFlash('#365314', 0.22);
    for (let i = 0; i < 16; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const spd = 90 + this.rng() * 175;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 50,
        size: 6 + this.rng() * 7,
        color: i % 2 === 0 ? '#65A30D' : '#3F6212',
        maxLife: 0.44 + this.rng() * 0.26,
        gravityScale: 0.28,
        shape: i % 3 === 0 ? 'diamond' : 'circle',
      });
    }
  }

  public spawnComedyEffect(
    entityId: ComedyEntityId,
    x: number,
    y: number,
    angle: number,
  ): void {
    const def = getEntityDef(entityId);
    const dir = Math.cos(angle) >= 0 ? 1 : -1;

    // Everyone 3+ slapstick animals: NEVER slice in half! Zero gore, pure cartoon comedy.
    if (isSlapstickAnimal(entityId)) {
      if (entityId === 'cicak') {
        this.spawnHalf('cicak', 'left', x, y, dir * (310 + this.rng() * 90), -245 - this.rng() * 60, -0.18 * dir, dir * 1.4, def.radius, 'cicak_flee', 0.42, 1.25);
        this.spawnHalf('cicak', 'right', x - dir * 18, y + 18, -dir * (110 + this.rng() * 55), -175 - this.rng() * 45, 0.25, -dir * 2.2, def.radius * 0.92, 'cicak_tail', 0.72, 1.35);
      } else {
        // kecoa: bonked intact & spinning dizzily away with orbiting stars!
        this.spawnHalf('kecoa', 'left', x, y, dir * (260 + this.rng() * 95), -295 - this.rng() * 60, 0, dir * 13.5, def.radius, 'kecoa_bonk', 0.38, 1.35);
      }
      this.spawnRing(x, y, 112, '#FDE047', 6, 0.30);
      this.triggerShake(7, 0.20);
      this.triggerHitStop(0.026);
      for (let i = 0; i < 14; i += 1) {
        const a = this.rng() * Math.PI * 2;
        const spd = 100 + this.rng() * 215;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 70,
          size: 6 + this.rng() * 6,
          color: i % 3 === 0 ? def.splashPrimary : i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
          maxLife: 0.46 + this.rng() * 0.26,
          gravityScale: 0.16,
          shape: i % 2 === 0 ? 'star' : 'circle',
        });
      }
      return;
    }

    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const speed = 175 + this.rng() * 95;

    // Inanimate comedy props: launch stylized zero-gore sliced halves apart cleanly
    this.spawnHalf(entityId, 'left', x, y, -perpX * speed, -Math.abs(perpY * speed) - 180, angle, -5.2 - this.rng() * 3.0, def.radius);
    this.spawnHalf(entityId, 'right', x, y, perpX * speed, -Math.abs(perpY * speed) - 165, angle, 5.2 + this.rng() * 3.0, def.radius);
    this.spawnSlashFlash(x, y, angle, 150, def.splashSecondary);

    if (entityId === 'telor_mentah') {
      // Oversized runny golden egg-yolk splatter + glossy yolk droplets
      this.spawnSplatter(x, y, '#FACC15', '#FFFBEB', 62, angle);
      this.spawnRing(x, y, 108, '#FDE047', 6, 0.30);
      this.triggerShake(7, 0.18);
      this.triggerHitStop(0.026);
      for (let i = 0; i < 18; i += 1) {
        const a = this.rng() * Math.PI * 2;
        const spd = 120 + this.rng() * 240;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 65,
          size: 5 + this.rng() * 7,
          color: i % 3 === 0 ? '#FFFBEB' : i % 2 === 0 ? '#FACC15' : '#F59E0B',
          maxLife: 0.44 + this.rng() * 0.28,
          gravityScale: 0.65,
          shape: 'circle',
        });
      }
      return;
    }

    if (entityId === 'pesawat_kertas') {
      // Fluttering lined-paper confetti burst (no wet splatter)
      this.spawnRing(x, y, 88, '#93C5FD', 4, 0.24);
      this.triggerShake(4, 0.12);
      for (let i = 0; i < 16; i += 1) {
        const a = this.rng() * Math.PI * 2;
        const spd = 85 + this.rng() * 195;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 90,
          size: 5 + this.rng() * 6,
          color: i % 4 === 0 ? '#FCA5A5' : i % 2 === 0 ? '#F8FAFC' : '#BAE6FD',
          maxLife: 0.56 + this.rng() * 0.34,
          gravityScale: 0.18,
          shape: 'diamond',
        });
      }
      return;
    }

    if (entityId === 'garpu_somay') {
      // Sharp metallic TING sparks + tight flash ring
      this.spawnRing(x, y, 118, '#E0F2FE', 6, 0.26);
      this.triggerShake(7, 0.18);
      this.triggerHitStop(0.035);
      this.triggerFlash('#E0F2FE', 0.18);
      for (let i = 0; i < 16; i += 1) {
        const a = this.rng() * Math.PI * 2;
        const spd = 175 + this.rng() * 270;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          size: 5 + this.rng() * 6,
          color: i % 2 === 0 ? '#FFFFFF' : '#7DD3FC',
          maxLife: 0.30 + this.rng() * 0.20,
          gravityScale: 0.40,
          shape: 'star',
        });
      }
      return;
    }

    // sendal_jepit: cyan/white rubber bounce dust + cartoon slap ring
    this.spawnRing(x, y, 108, '#38BDF8', 7, 0.28);
    this.triggerShake(8, 0.20);
    this.triggerHitStop(0.028);
    for (let i = 0; i < 14; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const spd = 110 + this.rng() * 210;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: 5 + this.rng() * 6,
        color: i % 3 === 0 ? '#FDE047' : i % 2 === 0 ? '#38BDF8' : '#F8FAFC',
        maxLife: 0.42 + this.rng() * 0.22,
        gravityScale: 0.32,
        shape: i % 3 === 0 ? 'star' : 'circle',
      });
    }
  }

  public spawnCallout(opts: {
    x: number;
    y: number;
    text: string;
    subText?: string;
    color?: string;
    strokeColor?: string;
    fontSize?: number;
    duration?: number;
    isBanner?: boolean;
    vy?: number;
  }): void {
    let slot = this.callouts[0];
    for (let i = 0; i < this.callouts.length; i += 1) {
      if (!this.callouts[i].active) {
        slot = this.callouts[i];
        break;
      }
      if (this.callouts[i].life < slot.life) {
        slot = this.callouts[i];
      }
    }
    slot.active = true;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vy = opts.vy ?? (opts.isBanner ? -38 : -78);
    slot.text = opts.text;
    slot.subText = opts.subText ?? '';
    slot.color = opts.color ?? '#FFF6C2';
    slot.strokeColor = opts.strokeColor ?? '#2E1408';
    slot.fontSize = opts.fontSize ?? (opts.isBanner ? 44 : 28);
    slot.maxLife = opts.duration ?? (opts.isBanner ? 1.15 : 0.72);
    slot.life = slot.maxLife;
    slot.isBanner = Boolean(opts.isBanner);
  }

  private spawnSlashFlash(
    x: number,
    y: number,
    angle: number,
    length: number,
    color: string,
  ): void {
    let slot = this.slashFlashes[0];
    for (let i = 0; i < this.slashFlashes.length; i += 1) {
      if (!this.slashFlashes[i].active) {
        slot = this.slashFlashes[i];
        break;
      }
      if (this.slashFlashes[i].life < slot.life) {
        slot = this.slashFlashes[i];
      }
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.angle = angle;
    slot.length = length;
    slot.color = color;
    slot.maxLife = 0.16;
    slot.life = slot.maxLife;
  }

  private spawnSplatter(
    x: number,
    y: number,
    color: string,
    secondaryColor: string,
    radius: number,
    angle: number,
  ): void {
    const cap = Math.min(this.splatters.length, SPLATTER_CAP_BY_TIER[this.qualityTier]);
    let slot = this.splatters[0];
    for (let i = 0; i < cap; i += 1) {
      if (!this.splatters[i].active) {
        slot = this.splatters[i];
        break;
      }
      if (this.splatters[i].life < slot.life) {
        slot = this.splatters[i];
      }
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius + (this.rng() - 0.5) * 10;
    slot.angle = angle;
    slot.color = color;
    slot.secondaryColor = secondaryColor;
    slot.maxLife = 4.4 + this.rng() * 1.4;
    slot.life = slot.maxLife;
    slot.rotation = this.rng() * Math.PI * 2;
    slot.blobs = 5 + Math.floor(this.rng() * 3);
    slot.streakCount = 4 + Math.floor(this.rng() * 3);
    slot.seed = this.rng() * 100;
  }

  private spawnHalf(
    entityId: PlatableEntityId,
    side: 'left' | 'right',
    x: number,
    y: number,
    vx: number,
    vy: number,
    rotation: number,
    spin: number,
    radius: number,
    mode: FlyingHalf['mode'] = 'half',
    gravityScale = 0.92,
    maxLife = 1.35,
  ): void {
    let slot = this.halves[0];
    for (let i = 0; i < this.halves.length; i += 1) {
      if (!this.halves[i].active) {
        slot = this.halves[i];
        break;
      }
      if (this.halves[i].life < slot.life) {
        slot = this.halves[i];
      }
    }
    slot.active = true;
    slot.entityId = entityId;
    slot.side = side;
    slot.mode = mode;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.rotation = rotation;
    slot.spin = spin;
    slot.radius = radius;
    slot.gravityScale = gravityScale;
    slot.wigglePhase = this.rng() * Math.PI * 2;
    slot.maxLife = maxLife;
    slot.life = slot.maxLife;
  }

  private spawnParticle(opts: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    maxLife: number;
    gravityScale: number;
    shape: Particle['shape'];
  }): void {
    const cap = Math.min(this.particles.length, PARTICLE_CAP_BY_TIER[this.qualityTier]);
    let slot = this.particles[0];
    for (let i = 0; i < cap; i += 1) {
      if (!this.particles[i].active) {
        slot = this.particles[i];
        break;
      }
      if (this.particles[i].life < slot.life) {
        slot = this.particles[i];
      }
    }
    slot.active = true;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.size = opts.size;
    slot.color = opts.color;
    slot.maxLife = opts.maxLife;
    slot.life = opts.maxLife;
    slot.gravityScale = opts.gravityScale;
    slot.shape = opts.shape;
    slot.rotation = this.rng() * Math.PI * 2;
    slot.spin = (this.rng() - 0.5) * 9;
  }

  private spawnRing(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth: number,
    maxLife: number,
  ): void {
    let slot = this.rings[0];
    for (let i = 0; i < this.rings.length; i += 1) {
      if (!this.rings[i].active) {
        slot = this.rings[i];
        break;
      }
      if (this.rings[i].life < slot.life) {
        slot = this.rings[i];
      }
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = 12;
    slot.maxRadius = maxRadius;
    slot.color = color;
    slot.lineWidth = lineWidth;
    slot.maxLife = maxLife;
    slot.life = maxLife;
  }
}

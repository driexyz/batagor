import { describe, expect, it } from 'vitest';
import { VfxSystem } from '../src/game/vfx';

describe('VfxSystem slapstick Everyone 3+ comedy & quality tiers', () => {
  it('spawns intact fleeing gecko + wiggling tail for cicak (zero halved animal pieces)', () => {
    const vfx = new VfxSystem(() => 0.5);
    vfx.spawnComedyEffect('cicak', 240, 400, 0.1);

    const active = vfx.halves.filter((h) => h.active);
    expect(active).toHaveLength(2);
    expect(active.some((h) => h.mode === 'cicak_flee' && h.entityId === 'cicak')).toBe(true);
    expect(active.some((h) => h.mode === 'cicak_tail' && h.entityId === 'cicak')).toBe(true);
    expect(active.some((h) => h.mode === 'half')).toBe(false);
    expect(vfx.splatters.filter((s) => s.active)).toHaveLength(0);
  });

  it('spawns intact dizzy spinning roach for kecoa (zero halved animal pieces)', () => {
    const vfx = new VfxSystem(() => 0.5);
    vfx.spawnComedyEffect('kecoa', 280, 380, -0.2);

    const active = vfx.halves.filter((h) => h.active);
    expect(active).toHaveLength(1);
    expect(active[0].mode).toBe('kecoa_bonk');
    expect(active[0].entityId).toBe('kecoa');
    expect(vfx.splatters.filter((s) => s.active)).toHaveLength(0);
  });

  it('still spawns two clean halves for inanimate comedy props', () => {
    const props = ['pesawat_kertas', 'garpu_somay', 'telor_mentah', 'sendal_jepit'] as const;
    for (const prop of props) {
      const vfx = new VfxSystem(() => 0.5);
      vfx.spawnComedyEffect(prop, 260, 400, 0.2);
      const active = vfx.halves.filter((h) => h.active);
      expect(active).toHaveLength(2);
      expect(active.every((h) => h.mode === 'half' && h.entityId === prop)).toBe(true);
    }
  });

  it('enforces splatter and particle caps under low adaptive quality tier', () => {
    const vfx = new VfxSystem(() => 0.5);
    vfx.setQualityTier('low');
    for (let i = 0; i < 12; i += 1) {
      vfx.spawnSliceEffect('batagor_tahu', 200 + i * 5, 400, 0.1, false);
    }
    expect(vfx.splatters.filter((s) => s.active).length).toBeLessThanOrEqual(6);
    expect(vfx.particles.filter((p) => p.active).length).toBeLessThanOrEqual(55);
  });

  it('spawns crust/star sparks for gunting_gerobak trail and triggers Kuah/Cimol/Pare bursts', () => {
    const vfx = new VfxSystem(() => 0.5);
    vfx.addTrailPoint(100, 300, 'gunting_gerobak');
    vfx.addTrailPoint(130, 300, 'gunting_gerobak');
    const trailParticles = vfx.particles.filter((p) => p.active);
    expect(trailParticles.some((p) => p.shape === 'crumb')).toBe(true);
    expect(trailParticles.some((p) => p.shape === 'star')).toBe(true);

    vfx.clearRound();
    vfx.spawnKuahBurst(270, 360);
    expect(vfx.splatters.filter((s) => s.active)).toHaveLength(1);
    expect(vfx.rings.filter((r) => r.active)).toHaveLength(2);
    expect(vfx.particles.filter((p) => p.active).length).toBe(24);

    vfx.clearRound();
    vfx.spawnCimolPopBurst(240, 380);
    expect(vfx.rings.filter((r) => r.active)).toHaveLength(2);
    expect(vfx.particles.filter((p) => p.active).length).toBe(14);

    vfx.clearRound();
    vfx.spawnPareBitterPuff(280, 420);
    expect(vfx.splatters.filter((s) => s.active)).toHaveLength(1);
    expect(vfx.rings.filter((r) => r.active)).toHaveLength(1);
    expect(vfx.particles.filter((p) => p.active).length).toBe(16);
  });
});

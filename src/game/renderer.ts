import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type BladeId,
  type BoardId,
  type EntityId,
  type PlatformImage,
  type SliceableEntityId,
  type SystemMetrics,
} from '../types/contracts';
import {
  BLADE_LIST,
  BOARD_LIST,
  getBladeDef,
  getBoardDef,
  getEntityDef,
  type BladeDef,
  type RankId,
} from './catalog';
import {
  createHitRegistry,
  drawButton,
  drawHeartPath,
  drawOutlinedText,
  drawRoundedRect,
  drawStarPath,
  roundedRectPath,
  type HitRegion,
} from './drawUtils';
import {
  ARCADE_DURATION_SEC,
  CLASSIC_START_LIVES,
  FRENZY_DURATION_SEC,
  REVIVE_WINDOW_SEC,
  type GameEngine,
} from './engine';
import { getStrings, type TranslationBundle } from './i18n';
import type { TrailPoint, VfxSystem } from './vfx';

export interface LoadedAssets {
  sprites: Partial<Record<EntityId, PlatformImage>>;
  halves: Partial<Record<SliceableEntityId, { left?: PlatformImage; right?: PlatformImage }>>;
  boards: Partial<Record<BoardId, PlatformImage>>;
  icons: {
    koin?: PlatformImage;
    revisitReward180?: PlatformImage;
    logo?: PlatformImage;
  };
}

export interface RenderOptions {
  pressedId: string | null;
  metrics: SystemMetrics;
  adBusy: boolean;
}

const FONT_FAMILY = '"Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';

function isImageReady(img?: PlatformImage): img is PlatformImage {
  return Boolean(img && img.width > 0 && img.height > 0);
}

function getRankTitle(rank: RankId, s: TranslationBundle): string {
  switch (rank) {
    case 'master':
      return s.rankMaster;
    case 'juragan':
      return s.rankJuragan;
    case 'tukang':
      return s.rankTukang;
    default:
      return s.rankPemula;
  }
}

export class GameRenderer {
  public render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    vfx: VfxSystem,
    assets: LoadedAssets,
    options: RenderOptions,
  ): HitRegion[] {
    const registry = createHitRegistry();
    const strings = getStrings(engine.save.locale);
    const { pressedId, metrics } = options;
    const t = engine.getAnimClock();

    const safeTop = Math.max(12, metrics.safeArea.top);
    const safeBottom = Math.max(12, metrics.safeArea.bottom);
    const capsuleRight = LOGICAL_WIDTH - Math.max(96, metrics.capsuleClearanceRight);
    const capsuleBottom = Math.max(58, metrics.capsuleClearanceBottom);

    const shake = vfx.getShakeOffset();

    ctx.save();
    // Clip to logical portrait bounds
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.clip();

    // Background + shake
    ctx.save();
    ctx.translate(shake.ox, shake.oy);

    this.drawBoardBackground(ctx, engine.save.equippedBoard, assets, t);

    // Persistent peanut/kecap/chili splatters stuck to the cutting board
    this.drawSplatters(ctx, vfx);

    if (engine.screen === 'TITLE') {
      this.drawTitleFloaters(ctx, engine, assets);
    } else {
      // Shockwave rings
      this.drawRings(ctx, vfx);
      // Flying sliced halves behind active whole snacks
      this.drawFlyingHalves(ctx, vfx, assets);
      // Active entities in flight
      this.drawActiveEntities(ctx, engine, assets, strings, t);
      // Sparks, crumbs, smoke
      this.drawParticles(ctx, vfx);
      // Player blade trail
      this.drawBladeTrail(ctx, vfx.trail, engine.save.equippedBlade, t);
      // Floating score popups & Sundanese combo banners
      this.drawCallouts(ctx, vfx);
    }

    ctx.restore(); // end shake transform

    // Golden Bumbu Frenzy rim pulse
    if (engine.frenzyTimer > 0 && engine.screen === 'PLAYING') {
      this.drawFrenzyAura(ctx, engine.frenzyTimer, t);
    }

    // Screen flash overlay (bomb / frenzy / golden)
    if (vfx.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.65, vfx.flashAlpha);
      ctx.fillStyle = vfx.flashColor;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.restore();
    }

    // Screen UI layer
    switch (engine.screen) {
      case 'TITLE':
        this.drawTitleOverlay(ctx, engine, assets, strings, registry, pressedId, safeTop, safeBottom, capsuleRight, t);
        break;
      case 'PLAYING':
        this.drawPlayingHud(ctx, engine, assets, strings, registry, pressedId, safeTop, capsuleRight, capsuleBottom, t);
        break;
      case 'PAUSED':
        this.drawPlayingHud(ctx, engine, assets, strings, registry, null, safeTop, capsuleRight, capsuleBottom, t);
        this.drawPausedModal(ctx, engine, strings, registry, pressedId);
        break;
      case 'REVIVE_PROMPT':
        this.drawPlayingHud(ctx, engine, assets, strings, registry, null, safeTop, capsuleRight, capsuleBottom, t);
        this.drawReviveModal(ctx, engine, assets, strings, registry, pressedId, options.adBusy, t);
        break;
      case 'GAME_OVER':
        this.drawGameOverModal(ctx, engine, assets, strings, registry, pressedId, safeTop, safeBottom, options.adBusy, t);
        break;
      case 'SHOP':
        this.drawShopScreen(ctx, engine, assets, strings, registry, pressedId, safeTop, safeBottom, capsuleBottom, options.adBusy, t);
        break;
    }

    // Floating toast notification
    if (vfx.toast) {
      const toastY =
        engine.screen === 'SHOP'
          ? Math.max(safeTop + 56, capsuleBottom - 6)
          : Math.max(safeTop + 68, capsuleBottom + 14);
      this.drawToast(ctx, vfx.toast, toastY);
    }

    ctx.restore();
    return registry.regions;
  }

  private drawBoardBackground(
    ctx: CanvasRenderingContext2D,
    boardId: BoardId,
    assets: LoadedAssets,
    t: number,
  ): void {
    const def = getBoardDef(boardId);
    const img = assets.boards[boardId];

    if (isImageReady(img)) {
      // Aspect-fill cover draw
      const scale = Math.max(LOGICAL_WIDTH / img.width, LOGICAL_HEIGHT / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (LOGICAL_WIDTH - dw) * 0.5;
      const dy = (LOGICAL_HEIGHT - dh) * 0.5;
      ctx.drawImage(img as unknown as CanvasImageSource, dx, dy, dw, dh);
    } else {
      // Rich procedural wood/festival cutting board fallback
      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      grad.addColorStop(0, def.fallbackTop);
      grad.addColorStop(1, def.fallbackBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(-20, -20, LOGICAL_WIDTH + 40, LOGICAL_HEIGHT + 40);

      // Subtle vertical wooden planks
      ctx.strokeStyle = def.plankLineColor;
      ctx.lineWidth = 3;
      const plankW = 90;
      for (let x = plankW; x < LOGICAL_WIDTH; x += plankW) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
        ctx.stroke();
      }
      // Subtle diagonal decorative weave / glow
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = def.accentColor;
      for (let i = 0; i < 6; i += 1) {
        const y = ((i * 190 + t * 8) % (LOGICAL_HEIGHT + 160)) - 80;
        ctx.beginPath();
        ctx.arc(i % 2 === 0 ? 70 : LOGICAL_WIDTH - 70, y, 65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle warm readability vignette around edges
    ctx.fillStyle = def.overlayColor;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const vig = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.45,
      140,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      620,
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(18, 8, 4, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  private drawSplatters(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.splatters.length; i += 1) {
      const s = vfx.splatters[i];
      if (!s.active) continue;
      const alpha = Math.min(1, s.life / 1.1) * 0.72;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rotation);
      ctx.globalAlpha = alpha;

      // Main sauce puddle
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();

      for (let b = 0; b < s.blobs; b += 1) {
        const a = (Math.PI * 2 * b) / s.blobs + Math.sin(s.seed + b * 2.1) * 0.35;
        const dist = s.radius * (0.45 + 0.38 * Math.abs(Math.sin(s.seed * 1.3 + b)));
        const br = s.radius * (0.14 + 0.12 * Math.abs(Math.cos(s.seed + b * 3.2)));
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Secondary kecap manis / highlight flecks
      ctx.fillStyle = s.secondaryColor;
      ctx.globalAlpha = alpha * 0.85;
      for (let k = 0; k < 4; k += 1) {
        const a = s.seed + k * 1.75;
        const dist = s.radius * (0.18 + 0.25 * (k % 2));
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, s.radius * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.rings.length; i += 1) {
      const r = vfx.rings[i];
      if (!r.active) continue;
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawTitleFloaters(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
  ): void {
    for (let i = 0; i < engine.titleFloaters.length; i += 1) {
      const f = engine.titleFloaters[i];
      ctx.save();
      ctx.globalAlpha = 0.92;
      this.drawEntitySprite(ctx, f.entityId, f.x, f.y, f.radius * 0.88, f.rotation, assets, engine.getAnimClock());
      ctx.restore();
    }
  }

  private drawActiveEntities(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    strings: TranslationBundle,
    t: number,
  ): void {
    for (let i = 0; i < engine.entities.length; i += 1) {
      const e = engine.entities[i];
      if (e.sliced) continue;

      // Special aura behind specials & hazards for unmistakable readability
      if (e.entityId === 'batagor_emas') {
        const pulse = 1 + Math.sin(t * 10 + e.pulsePhase) * 0.14;
        ctx.save();
        ctx.translate(e.x, e.y);
        const aura = ctx.createRadialGradient(0, 0, e.radius * 0.3, 0, 0, e.radius * 1.65 * pulse);
        aura.addColorStop(0, 'rgba(255, 232, 92, 0.72)');
        aura.addColorStop(1, 'rgba(255, 212, 59, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.65 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Spinning sparkle rays
        ctx.strokeStyle = 'rgba(255, 245, 168, 0.75)';
        ctx.lineWidth = 3;
        ctx.rotate(t * 1.8);
        for (let r = 0; r < 6; r += 1) {
          const a = (Math.PI * 2 * r) / 6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (e.radius * 1.05), Math.sin(a) * (e.radius * 1.05));
          ctx.lineTo(Math.cos(a) * (e.radius * 1.38 * pulse), Math.sin(a) * (e.radius * 1.38 * pulse));
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.entityId === 'jeruk_limau') {
        const pulse = 1 + Math.sin(t * 8 + e.pulsePhase) * 0.12;
        ctx.save();
        const aura = ctx.createRadialGradient(e.x, e.y, e.radius * 0.25, e.x, e.y, e.radius * 1.48 * pulse);
        aura.addColorStop(0, 'rgba(158, 240, 26, 0.58)');
        aura.addColorStop(1, 'rgba(127, 216, 59, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * 1.48 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.entityId === 'cabai_bomb') {
        const pulse = 1 + Math.sin(t * 14 + e.pulsePhase) * 0.15;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 70, 70, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * 1.15 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw actual entity sprite or kawaii vector fallback
      this.drawEntitySprite(ctx, e.entityId, e.x, e.y, e.radius, e.rotation, assets, t);

      // Golden piñata prompt ribbon while hovering
      if (e.entityId === 'batagor_emas' && e.hoverTimer > 0) {
        const bob = Math.sin(t * 14) * 4;
        drawOutlinedText(
          ctx,
          strings.goldenHintLabel,
          e.x,
          e.y - e.radius - 20 + bob,
          `900 18px ${FONT_FAMILY}`,
          '#FFF5B0',
          '#5C2A00',
          5,
        );
      }
    }
  }

  private drawEntitySprite(
    ctx: CanvasRenderingContext2D,
    entityId: EntityId,
    x: number,
    y: number,
    radius: number,
    rotation: number,
    assets: LoadedAssets,
    t: number,
  ): void {
    const def = getEntityDef(entityId);
    const img = assets.sprites[entityId];

    ctx.save();
    ctx.translate(x, y);

    // Subtle soft drop shadow offset downward
    ctx.save();
    ctx.translate(6, 10);
    ctx.fillStyle = 'rgba(20, 8, 2, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.rotate(rotation);

    if (isImageReady(img)) {
      const size = radius * def.spriteScale;
      ctx.drawImage(img as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
    } else {
      this.drawFallbackEntityVector(ctx, entityId, radius, t);
    }

    ctx.restore();
  }

  private drawFallbackEntityVector(
    ctx: CanvasRenderingContext2D,
    entityId: EntityId,
    r: number,
    t: number,
  ): void {
    const def = getEntityDef(entityId);
    const stroke = '#2C1408';

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (entityId === 'pangsit_goreng') {
      // Crispy golden star/diamond wonton
      drawStarPath(ctx, 0, 0, 4, r * 1.18, r * 0.65);
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackAccent;
      ctx.fill();
      ctx.stroke();
    } else if (entityId === 'batagor_tahu' || entityId === 'batagor_emas' || entityId === 'batagor_gosong') {
      // Chunky triangular/rounded tofu batagor
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.98);
      ctx.quadraticCurveTo(r * 1.05, -r * 0.1, r * 0.85, r * 0.72);
      ctx.quadraticCurveTo(0, r * 1.05, -r * 0.85, r * 0.72);
      ctx.quadraticCurveTo(-r * 1.05, -r * 0.1, 0, -r * 0.98);
      ctx.closePath();
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = entityId === 'batagor_emas' ? '#7B4700' : stroke;
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Inner filling peek
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackAccent;
      ctx.fill();

      if (entityId === 'batagor_emas') {
        // Shiny mini crown on top
        ctx.fillStyle = '#FFF5A6';
        ctx.beginPath();
        ctx.moveTo(-14, -r * 0.85);
        ctx.lineTo(-10, -r * 1.16);
        ctx.lineTo(0, -r * 0.96);
        ctx.lineTo(10, -r * 1.16);
        ctx.lineTo(14, -r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (entityId === 'siomay_goreng') {
      // Ruffled cute dumpling
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.86, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.stroke();
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.arc(i * r * 0.25, -r * 0.48, r * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = def.fallbackAccent;
        ctx.fill();
        ctx.stroke();
      }
    } else if (entityId === 'telur_batagor') {
      // Egg silhouette
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.8, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackAccent;
      ctx.fill();
    } else if (entityId === 'kentang_goreng') {
      // Rounded potato wedge
      roundedRectPath(ctx, -r * 0.72, -r * 0.84, r * 1.44, r * 1.68, r * 0.48);
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = def.fallbackAccent;
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, -r * 0.22, r * 0.28, r * 0.52, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (entityId === 'jeruk_limau') {
      // Bright zesty lime with leaf
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = '#1C4D09';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackAccent;
      ctx.fill();
      // Leaf
      ctx.fillStyle = '#2B9348';
      ctx.beginPath();
      ctx.ellipse(r * 0.28, -r * 0.86, r * 0.34, r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (entityId === 'cabai_bomb') {
      // Fiery red chili bomb with spark fuse
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.86, 0, Math.PI * 2);
      ctx.fillStyle = def.fallbackFill;
      ctx.fill();
      ctx.strokeStyle = '#3A060B';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      // Fuse stem
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.2, -r * 1.15, r * 0.52, -r * 1.05);
      ctx.strokeStyle = '#3A6B22';
      ctx.lineWidth = 6;
      ctx.stroke();
      // Spark
      drawStarPath(ctx, r * 0.55, -r * 1.05, 5, 10 + Math.sin(t * 22) * 3, 5);
      ctx.fillStyle = '#FFD43B';
      ctx.fill();
    }

    // Kawaii face (eyes + rosy cheeks / angry brows / dizzy X eyes)
    const eyeY = r * 0.04;
    if (entityId === 'cabai_bomb') {
      ctx.strokeStyle = '#2B0404';
      ctx.lineWidth = 3.5;
      // Angry brows
      ctx.beginPath();
      ctx.moveTo(-16, eyeY - 12);
      ctx.lineTo(-4, eyeY - 6);
      ctx.moveTo(16, eyeY - 12);
      ctx.lineTo(4, eyeY - 6);
      ctx.stroke();
      ctx.fillStyle = '#2B0404';
      ctx.beginPath();
      ctx.arc(-10, eyeY, 4.5, 0, Math.PI * 2);
      ctx.arc(10, eyeY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFBE0B';
      ctx.beginPath();
      ctx.arc(0, eyeY + 13, 6, 0, Math.PI);
      ctx.fill();
    } else if (entityId === 'batagor_gosong') {
      ctx.strokeStyle = '#D9D2D2';
      ctx.lineWidth = 3;
      // Dizzy X eyes
      for (const ex of [-11, 11]) {
        ctx.beginPath();
        ctx.moveTo(ex - 4, eyeY - 4);
        ctx.lineTo(ex + 4, eyeY + 4);
        ctx.moveTo(ex + 4, eyeY - 4);
        ctx.lineTo(ex - 4, eyeY + 4);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, eyeY + 14, 5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2C1408';
      ctx.beginPath();
      ctx.arc(-10, eyeY, 4.4, 0, Math.PI * 2);
      ctx.arc(10, eyeY, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-11.5, eyeY - 1.5, 1.8, 0, Math.PI * 2);
      ctx.arc(8.5, eyeY - 1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Rosy cheeks
      ctx.fillStyle = 'rgba(255, 108, 120, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-18, eyeY + 6, 5.5, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(18, eyeY + 6, 5.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Happy smile
      ctx.strokeStyle = '#2C1408';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, eyeY + 4, 6.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawFlyingHalves(
    ctx: CanvasRenderingContext2D,
    vfx: VfxSystem,
    assets: LoadedAssets,
  ): void {
    for (let i = 0; i < vfx.halves.length; i += 1) {
      const h = vfx.halves[i];
      if (!h.active) continue;
      const alpha = Math.min(1, h.life / 0.45);
      const def = getEntityDef(h.entityId);
      const halfEntry = assets.halves[h.entityId];
      const img = halfEntry ? halfEntry[h.side] : undefined;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rotation);

      if (isImageReady(img)) {
        const size = h.radius * def.spriteScale;
        ctx.drawImage(img as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
      } else {
        // Clean clipped fallback half with bright exposed interior edge
        ctx.save();
        ctx.beginPath();
        if (h.side === 'left') {
          ctx.rect(-h.radius * 1.4, -h.radius * 1.4, h.radius * 1.4, h.radius * 2.8);
        } else {
          ctx.rect(0, -h.radius * 1.4, h.radius * 1.4, h.radius * 2.8);
        }
        ctx.clip();
        this.drawFallbackEntityVector(ctx, h.entityId, h.radius, 0);
        ctx.restore();

        // Crisp cut face line
        ctx.strokeStyle = '#FFF4D4';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -h.radius * 0.85);
        ctx.lineTo(0, h.radius * 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.particles.length; i += 1) {
      const p = vfx.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'star') {
        drawStarPath(ctx, 0, 0, 4, p.size * 1.35, p.size * 0.45);
        ctx.fill();
      } else if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.72, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.72, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'crumb') {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.8);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawBladeTrail(
    ctx: CanvasRenderingContext2D,
    points: TrailPoint[],
    bladeId: BladeId,
    t: number,
  ): void {
    if (points.length < 2) return;
    const blade = getBladeDef(bladeId);
    this.drawStyledRibbon(ctx, points, blade, t);
  }

  private drawStyledRibbon(
    ctx: CanvasRenderingContext2D,
    points: TrailPoint[],
    blade: BladeDef,
    t: number,
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const n = points.length;
    for (let i = 1; i < n; i += 1) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const lifeRatio = Math.max(0, 1 - p1.age / Math.max(0.01, p1.maxAge));
      const taper = i / (n - 1);
      const strength = lifeRatio * taper;
      if (strength <= 0.02) continue;

      const wobble =
        blade.trailStyle === 'flame'
          ? Math.sin(t * 40 + i * 1.4) * 3.2 * strength
          : blade.trailStyle === 'dragon'
            ? Math.sin(t * 32 + i * 0.9) * 2.4 * strength
            : 0;

      // Outer colored glow
      ctx.globalAlpha = strength * (blade.trailStyle === 'steel' ? 0.55 : 0.72);
      ctx.strokeStyle = blade.glowColor;
      ctx.lineWidth = blade.trailWidth * strength * 1.65;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x + wobble, p1.y - wobble * 0.4);
      ctx.stroke();

      // Secondary accent edge for bamboo / flame / dragon
      if (blade.trailStyle !== 'steel') {
        ctx.globalAlpha = strength * 0.65;
        ctx.strokeStyle = blade.accentColor;
        ctx.lineWidth = blade.trailWidth * strength * 0.95;
        ctx.beginPath();
        ctx.moveTo(p0.x + wobble * 0.6, p0.y + 1.5);
        ctx.lineTo(p1.x - wobble * 0.6, p1.y - 1.5);
        ctx.stroke();
      }

      // Bright razor core
      ctx.globalAlpha = Math.min(1, strength * 1.15);
      ctx.strokeStyle = blade.coreColor;
      ctx.lineWidth = Math.max(2, blade.trailWidth * strength * 0.52);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // Gleaming star glint at active swipe tip for Sumpit Emas
    if (blade.trailStyle === 'dragon' && n >= 2) {
      const tip = points[n - 1];
      const tipAlpha = Math.max(0, 1 - tip.age / tip.maxAge);
      ctx.globalAlpha = tipAlpha;
      ctx.fillStyle = '#FFFDF0';
      drawStarPath(ctx, tip.x, tip.y, 4, 15 * tipAlpha, 5 * tipAlpha);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.callouts.length; i += 1) {
      const c = vfx.callouts[i];
      if (!c.active) continue;
      const progress = 1 - c.life / c.maxLife;
      const alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;
      const pop = progress < 0.14 ? 0.55 + (progress / 0.14) * 0.6 : progress < 0.28 ? 1.15 - ((progress - 0.14) / 0.14) * 0.15 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.scale(pop, pop);

      if (c.isBanner) {
        drawOutlinedText(
          ctx,
          c.text,
          0,
          0,
          `900 ${c.fontSize}px ${FONT_FAMILY}`,
          c.color,
          c.strokeColor,
          9,
        );
        if (c.subText) {
          drawOutlinedText(
            ctx,
            c.subText,
            0,
            c.fontSize * 0.72,
            `900 ${Math.round(c.fontSize * 0.44)}px ${FONT_FAMILY}`,
            '#FFFFFF',
            c.strokeColor,
            5,
          );
        }
      } else {
        drawOutlinedText(
          ctx,
          c.text,
          0,
          0,
          `900 ${c.fontSize}px ${FONT_FAMILY}`,
          c.color,
          c.strokeColor,
          6,
        );
        if (c.subText) {
          drawOutlinedText(
            ctx,
            c.subText,
            0,
            22,
            `800 15px ${FONT_FAMILY}`,
            '#FFE875',
            c.strokeColor,
            4,
          );
        }
      }

      ctx.restore();
    }
  }

  private drawFrenzyAura(ctx: CanvasRenderingContext2D, frenzyTimer: number, t: number): void {
    const pulse = 0.55 + Math.sin(t * 10) * 0.25;
    const strength = Math.min(1, frenzyTimer / 0.8) * pulse;
    ctx.save();
    const borderGrad = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    borderGrad.addColorStop(0, `rgba(255, 224, 66, ${0.75 * strength})`);
    borderGrad.addColorStop(0.5, `rgba(127, 216, 59, ${0.65 * strength})`);
    borderGrad.addColorStop(1, `rgba(255, 162, 0, ${0.78 * strength})`);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, LOGICAL_WIDTH - 16, LOGICAL_HEIGHT - 16);
    ctx.restore();
  }

  private drawCoinIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    assets: LoadedAssets,
  ): void {
    const img = assets.icons.koin;
    if (isImageReady(img)) {
      const size = radius * 2.3;
      ctx.drawImage(img as unknown as CanvasImageSource, cx - size * 0.5, cy - size * 0.5, size, size);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD43B';
    ctx.fill();
    ctx.strokeStyle = '#7A4300';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.65, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFF3A8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  private drawCoinPill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    coins: number,
    assets: LoadedAssets,
  ): void {
    drawRoundedRect(ctx, x, y, w, h, h * 0.5, 'rgba(42, 22, 10, 0.86)', '#FFD43B', 2.5);
    this.drawCoinIcon(ctx, x + 21, y + h * 0.5, 11, assets);
    drawOutlinedText(
      ctx,
      String(coins),
      x + 40,
      y + h * 0.52,
      `900 18px ${FONT_FAMILY}`,
      '#FFF3A8',
      '#241004',
      3,
      'left',
    );
  }

  private drawSpeakerIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    muted: boolean,
    color: string,
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Speaker cone
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-4, -4);
    ctx.lineTo(2, -9);
    ctx.lineTo(2, 9);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-9, 4);
    ctx.closePath();
    ctx.fill();

    if (muted) {
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#FF8C8C';
      ctx.beginPath();
      ctx.moveTo(5, -4);
      ctx.lineTo(11, 4);
      ctx.moveTo(11, -4);
      ctx.lineTo(5, 4);
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(2.5, 0, 5.5, -Math.PI * 0.32, Math.PI * 0.32);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2.5, 0, 9.2, -Math.PI * 0.34, Math.PI * 0.34);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPauseIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    color: string,
  ): void {
    ctx.save();
    ctx.fillStyle = color;
    roundedRectPath(ctx, cx - 7, cy - 8, 5, 16, 2);
    ctx.fill();
    roundedRectPath(ctx, cx + 2, cy - 8, 5, 16, 2);
    ctx.fill();
    ctx.restore();
  }

  private drawTitleOverlay(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    safeTop: number,
    safeBottom: number,
    capsuleRight: number,
    t: number,
  ): void {
    // Top-left bar guaranteed completely clear of TikTok's top-right ... capsule!
    const topY = safeTop + 8;
    const coinW = Math.min(138, Math.max(106, capsuleRight - 148));
    this.drawCoinPill(ctx, 16, topY, coinW, 40, engine.save.coins, assets);

    const soundRect = { x: 16 + coinW + 8, y: topY, w: 50, h: 40 };
    drawButton(ctx, soundRect, '', {
      theme: engine.save.muted ? 'slate' : 'cream',
      fontSize: 18,
      radius: 14,
      pressed: pressedId === 'toggle_mute',
    });
    this.drawSpeakerIcon(
      ctx,
      soundRect.x + soundRect.w * 0.5,
      soundRect.y + (pressedId === 'toggle_mute' ? 22 : 18),
      engine.save.muted,
      engine.save.muted ? '#E6ECF5' : '#3A1E0A',
    );
    registry.add('toggle_mute', soundRect);

    const langRect = { x: soundRect.x + soundRect.w + 8, y: topY, w: 54, h: 40 };
    drawButton(ctx, langRect, s.toggleLangLabel, {
      theme: 'cream',
      fontSize: 15,
      radius: 14,
      pressed: pressedId === 'toggle_lang',
    });
    registry.add('toggle_lang', langRect);

    // Warm sunbeam halo behind logo
    ctx.save();
    ctx.translate(LOGICAL_WIDTH * 0.5, 222);
    ctx.rotate(t * 0.16);
    ctx.fillStyle = 'rgba(255, 221, 102, 0.16)';
    for (let i = 0; i < 10; i += 1) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -165);
      ctx.lineTo(22, -165);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Logo emblem floating gently
    const bob = Math.sin(t * 2.4) * 7;
    const logoImg = assets.icons.logo;
    if (isImageReady(logoImg)) {
      const logoSize = 186;
      ctx.drawImage(
        logoImg as unknown as CanvasImageSource,
        LOGICAL_WIDTH * 0.5 - logoSize * 0.5,
        122 + bob,
        logoSize,
        logoSize,
      );
    } else {
      // Illustrated vector emblem fallback
      ctx.save();
      ctx.translate(LOGICAL_WIDTH * 0.5, 212 + bob);
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE08A';
      ctx.fill();
      ctx.strokeStyle = '#3C1B06';
      ctx.lineWidth = 6;
      ctx.stroke();
      this.drawFallbackEntityVector(ctx, 'batagor_tahu', 52, t);
      ctx.restore();
    }

    // Stylized arcade Title Banner
    const titleGrad = ctx.createLinearGradient(0, 315, 0, 378);
    titleGrad.addColorStop(0, '#FFF8B8');
    titleGrad.addColorStop(0.55, '#FFD036');
    titleGrad.addColorStop(1, '#F27D16');

    drawOutlinedText(
      ctx,
      s.titleMain,
      LOGICAL_WIDTH * 0.5,
      344,
      `900 44px ${FONT_FAMILY}`,
      titleGrad,
      '#3A1604',
      11,
    );

    // Subtitle ribbon
    drawRoundedRect(ctx, 118, 378, 304, 34, 17, 'rgba(58, 25, 8, 0.88)', '#FFD43B', 2.5);
    drawOutlinedText(
      ctx,
      s.titleSub,
      LOGICAL_WIDTH * 0.5,
      395,
      `800 16px ${FONT_FAMILY}`,
      '#FFF3D1',
      '#240D02',
      3,
    );

    // Main menu CTA stack
    const btnX = 100;
    const btnW = 340;

    const classicRect = { x: btnX, y: 468, w: btnW, h: 86 };
    drawButton(ctx, classicRect, s.modeClassic, {
      theme: 'gold',
      subLabel: s.modeClassicDesc,
      badgeText: `${s.bestLabel} ${engine.save.bestClassic}`,
      fontSize: 28,
      pressed: pressedId === 'play_classic',
    });
    registry.add('play_classic', classicRect);

    const arcadeRect = { x: btnX, y: 578, w: btnW, h: 86 };
    drawButton(ctx, arcadeRect, s.modeArcade, {
      theme: 'emerald',
      subLabel: s.modeArcadeDesc,
      badgeText: `${s.bestLabel} ${engine.save.bestArcade}`,
      fontSize: 25,
      pressed: pressedId === 'play_arcade',
    });
    registry.add('play_arcade', arcadeRect);

    const shopRect = { x: btnX + 20, y: 690, w: btnW - 40, h: 66 };
    drawButton(ctx, shopRect, s.shopButton, {
      theme: 'wood',
      fontSize: 22,
      pressed: pressedId === 'open_shop',
    });
    registry.add('open_shop', shopRect);

    // Bottom hint pill
    const hintY = LOGICAL_HEIGHT - safeBottom - 44;
    drawRoundedRect(ctx, 72, hintY, 396, 36, 18, 'rgba(32, 16, 8, 0.72)', 'rgba(255, 212, 59, 0.45)', 1.5);
    drawOutlinedText(
      ctx,
      `${s.swipeHint}  •  ${s.watchHazardsHint}`,
      LOGICAL_WIDTH * 0.5,
      hintY + 18,
      `700 13px ${FONT_FAMILY}`,
      '#FFF3D1',
      '#1E0B03',
      2,
    );
  }

  private drawPlayingHud(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    _assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    safeTop: number,
    capsuleRight: number,
    capsuleBottom: number,
    t: number,
  ): void {
    const topY = safeTop + 8;

    // Left controls (safely clear of top-right TikTok capsule)
    const pauseRect = { x: 16, y: topY, w: 46, h: 46 };
    drawButton(ctx, pauseRect, '', {
      theme: 'wood',
      fontSize: 16,
      radius: 14,
      pressed: pressedId === 'pause_game',
    });
    this.drawPauseIcon(
      ctx,
      pauseRect.x + pauseRect.w * 0.5,
      pauseRect.y + (pressedId === 'pause_game' ? 25 : 21),
      '#FFF3DA',
    );
    registry.add('pause_game', pauseRect);

    const muteRect = { x: 68, y: topY, w: 42, h: 46 };
    drawButton(ctx, muteRect, '', {
      theme: engine.save.muted ? 'slate' : 'cream',
      fontSize: 17,
      radius: 14,
      pressed: pressedId === 'toggle_mute',
    });
    this.drawSpeakerIcon(
      ctx,
      muteRect.x + muteRect.w * 0.5,
      muteRect.y + (pressedId === 'toggle_mute' ? 25 : 21),
      engine.save.muted,
      engine.save.muted ? '#E6ECF5' : '#3A1E0A',
    );
    registry.add('toggle_mute', muteRect);

    // Score readout next to controls
    drawOutlinedText(
      ctx,
      String(engine.score),
      124,
      topY + 18,
      `900 38px ${FONT_FAMILY}`,
      engine.frenzyTimer > 0 ? '#FFE854' : '#FFF7D6',
      '#2B1203',
      7,
      'left',
    );
    drawOutlinedText(
      ctx,
      `${s.bestLabel} ${engine.getBestForMode()}`,
      126,
      topY + 46,
      `800 13px ${FONT_FAMILY}`,
      '#FFD98A',
      '#2B1203',
      3.5,
      'left',
    );

    // Mode status (Lives or 60s Timer):
    // Keep strictly OUT of TikTok capsule zone! If capsule leaves room (>= 388), place on top row.
    // Otherwise drop neatly below capsuleBottom on the right side!
    const statusFitsTop = capsuleRight >= 384;
    const statusY = statusFitsTop ? topY + 2 : Math.max(topY + 58, capsuleBottom + 8);
    const statusCenterX = statusFitsTop ? 314 : LOGICAL_WIDTH - 76;

    if (engine.mode === 'classic') {
      const heartW = 36;
      const totalW = CLASSIC_START_LIVES * heartW + 16;
      const pillX = statusCenterX - totalW * 0.5;
      drawRoundedRect(ctx, pillX, statusY, totalW, 40, 20, 'rgba(34, 16, 8, 0.72)', 'rgba(255, 212, 59, 0.55)', 2);
      for (let i = 0; i < CLASSIC_START_LIVES; i += 1) {
        const hx = pillX + 26 + i * heartW;
        const hy = statusY + 20;
        const alive = i < engine.lives;
        ctx.save();
        drawHeartPath(ctx, hx, hy, 22);
        if (alive) {
          const pulse = engine.lives === 1 ? 1 + Math.sin(t * 14) * 0.1 : 1;
          ctx.translate(hx, hy);
          ctx.scale(pulse, pulse);
          ctx.translate(-hx, -hy);
          drawHeartPath(ctx, hx, hy, 22);
          ctx.fillStyle = '#FF4D5A';
          ctx.fill();
          ctx.strokeStyle = '#3B080E';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(72, 48, 40, 0.75)';
          ctx.fill();
          ctx.strokeStyle = '#2B160C';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      const pillW = 112;
      const pillX = statusCenterX - pillW * 0.5;
      const sec = Math.max(0, Math.ceil(engine.timeRemaining));
      const urgent = sec <= 10;
      const borderCol = urgent ? '#FF4D5A' : '#FFD43B';
      drawRoundedRect(ctx, pillX, statusY, pillW, 44, 22, 'rgba(34, 16, 8, 0.84)', borderCol, 2.5);
      // Mini countdown arc indicator
      const frac = Math.max(0, Math.min(1, engine.timeRemaining / ARCADE_DURATION_SEC));
      ctx.save();
      ctx.strokeStyle = urgent ? '#FF6B6B' : '#4EE39F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pillX + 24, statusY + 22, 13, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();

      drawOutlinedText(
        ctx,
        `${sec}s`,
        pillX + 69,
        statusY + 23,
        `900 22px ${FONT_FAMILY}`,
        urgent ? '#FF8787' : '#FFF4B8',
        '#240E04',
        4,
      );
    }

    // Active Bumbu Frenzy meter bar
    if (engine.frenzyTimer > 0) {
      const barY = Math.max(topY + 62, statusY + 52);
      const barW = 468;
      const barX = (LOGICAL_WIDTH - barW) * 0.5;
      const barH = 26;
      const frac = Math.max(0, Math.min(1, engine.frenzyTimer / FRENZY_DURATION_SEC));

      drawRoundedRect(ctx, barX, barY, barW, barH, 13, 'rgba(38, 22, 6, 0.82)', '#FFE066', 2.5);
      if (frac > 0.02) {
        const fg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        fg.addColorStop(0, '#7FD83B');
        fg.addColorStop(0.5, '#FFD43B');
        fg.addColorStop(1, '#FF8E26');
        drawRoundedRect(ctx, barX + 3, barY + 3, Math.max(18, (barW - 6) * frac), barH - 6, 10, fg);
      }
      drawOutlinedText(
        ctx,
        `${s.frenzyBarLabel}  (${engine.frenzyTimer.toFixed(1)}s)`,
        LOGICAL_WIDTH * 0.5,
        barY + barH * 0.52,
        `900 13px ${FONT_FAMILY}`,
        '#FFFFFF',
        '#3D1D00',
        3.5,
      );
    }
  }

  private drawModalBackdrop(ctx: CanvasRenderingContext2D, tint = 'rgba(20, 10, 4, 0.68)'): void {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  private drawWoodPanel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    accent = '#FFD43B',
  ): void {
    drawRoundedRect(ctx, x, y + 8, w, h, 28, 'rgba(0, 0, 0, 0.35)');
    const wood = ctx.createLinearGradient(x, y, x, y + h);
    wood.addColorStop(0, '#7A4322');
    wood.addColorStop(1, '#4C2711');
    drawRoundedRect(ctx, x, y, w, h, 28, wood, '#261005', 4.5);
    drawRoundedRect(ctx, x + 12, y + 12, w - 24, h - 24, 20, '#FFF4DA', accent, 3);
  }

  private drawPausedModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
  ): void {
    this.drawModalBackdrop(ctx);
    const px = 70;
    const py = 230;
    const pw = 400;
    const ph = 470;
    this.drawWoodPanel(ctx, px, py, pw, ph);

    drawOutlinedText(ctx, s.pauseTitle, 270, py + 62, `900 38px ${FONT_FAMILY}`, '#F6A428', '#3A1804', 7);
    drawOutlinedText(ctx, s.pausedHint, 270, py + 98, `700 15px ${FONT_FAMILY}`, '#754721', '#FFF4DA', 0);

    const bx = px + 44;
    const bw = pw - 88;
    const resumeRect = { x: bx, y: py + 132, w: bw, h: 68 };
    drawButton(ctx, resumeRect, s.resumeButton, {
      theme: 'emerald',
      fontSize: 22,
      pressed: pressedId === 'resume_game',
    });
    registry.add('resume_game', resumeRect);

    const restartRect = { x: bx, y: py + 216, w: bw, h: 62 };
    drawButton(ctx, restartRect, s.restartButton, {
      theme: 'gold',
      fontSize: 20,
      pressed: pressedId === 'restart_game',
    });
    registry.add('restart_game', restartRect);

    const soundRect = { x: bx, y: py + 294, w: bw, h: 58 };
    drawButton(ctx, soundRect, engine.save.muted ? s.soundOff : s.soundOn, {
      theme: engine.save.muted ? 'slate' : 'cream',
      fontSize: 18,
      pressed: pressedId === 'toggle_mute',
    });
    registry.add('toggle_mute', soundRect);

    const homeRect = { x: bx, y: py + 368, w: bw, h: 58 };
    drawButton(ctx, homeRect, s.homeButton, {
      theme: 'wood',
      fontSize: 18,
      pressed: pressedId === 'go_home',
    });
    registry.add('go_home', homeRect);
  }

  private drawReviveModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    adBusy: boolean,
    t: number,
  ): void {
    this.drawModalBackdrop(ctx, 'rgba(54, 10, 8, 0.72)');
    const px = 56;
    const py = 200;
    const pw = 428;
    const ph = 520;
    this.drawWoodPanel(ctx, px, py, pw, ph, '#FF5C5C');

    drawOutlinedText(ctx, s.reviveTitle, 270, py + 62, `900 38px ${FONT_FAMILY}`, '#FF4D5A', '#3B080A', 7);
    drawOutlinedText(ctx, s.reviveSub, 270, py + 98, `700 16px ${FONT_FAMILY}`, '#5C2C14', '#FFF4DA', 0);

    // Animated 5-second countdown ring + chili icon
    const cx = 270;
    const cy = py + 206;
    const r = 68;
    const frac = Math.max(0, Math.min(1, engine.reviveTimer / REVIVE_WINDOW_SEC));

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#3B110E';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.strokeStyle = frac < 0.35 ? '#FF4D4D' : '#FFD43B';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.restore();

    this.drawEntitySprite(ctx, 'cabai_bomb', cx, cy - 4, 34, Math.sin(t * 9) * 0.2, assets, t);
    drawOutlinedText(
      ctx,
      String(Math.max(1, Math.ceil(engine.reviveTimer))),
      cx,
      cy + 58,
      `900 28px ${FONT_FAMILY}`,
      '#FFF3A8',
      '#2B0804',
      6,
    );

    const pulseScale = 1 + Math.sin(t * 6) * 0.015;
    const bx = px + 44;
    const bw = pw - 88;
    const reviveRect = { x: bx, y: py + 322, w: bw, h: 78 };
    ctx.save();
    ctx.translate(reviveRect.x + reviveRect.w * 0.5, reviveRect.y + reviveRect.h * 0.5);
    ctx.scale(pulseScale, pulseScale);
    ctx.translate(-(reviveRect.x + reviveRect.w * 0.5), -(reviveRect.y + reviveRect.h * 0.5));
    drawButton(ctx, reviveRect, adBusy ? '...' : s.reviveWatchAd, {
      theme: 'emerald',
      fontSize: 22,
      pressed: pressedId === 'revive_ad',
      disabled: adBusy,
    });
    ctx.restore();
    registry.add('revive_ad', reviveRect);

    const skipRect = { x: bx + 26, y: py + 422, w: bw - 52, h: 56 };
    drawButton(ctx, skipRect, s.reviveSkip, {
      theme: 'crimson',
      fontSize: 18,
      pressed: pressedId === 'revive_skip',
    });
    registry.add('revive_skip', skipRect);
  }

  private drawGameOverModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    safeTop: number,
    safeBottom: number,
    adBusy: boolean,
    t: number,
  ): void {
    this.drawModalBackdrop(ctx);
    const maxH = LOGICAL_HEIGHT - safeTop - safeBottom - 24;
    const ph = Math.min(716, maxH);
    const pw = 448;
    const px = (LOGICAL_WIDTH - pw) * 0.5;
    const py = safeTop + Math.max(12, (LOGICAL_HEIGHT - safeTop - safeBottom - ph) * 0.5);

    this.drawWoodPanel(ctx, px, py, pw, ph);

    // Header
    drawOutlinedText(ctx, s.gameOverTitle, 270, py + 54, `900 32px ${FONT_FAMILY}`, '#FFD036', '#3A1804', 7);

    // Mode pill
    const modeLabel = engine.mode === 'arcade' ? s.modeArcade : s.modeClassic;
    drawRoundedRect(ctx, 198, py + 82, 144, 28, 14, '#5B3117', '#FFD43B', 2);
    drawOutlinedText(ctx, modeLabel, 270, py + 97, `800 13px ${FONT_FAMILY}`, '#FFF3DA', '#260E03', 2);

    // Score card
    drawRoundedRect(ctx, px + 34, py + 124, pw - 68, 128, 20, '#F5E0B5', '#9C6B39', 3);
    drawOutlinedText(ctx, s.finalScoreLabel, 270, py + 150, `800 15px ${FONT_FAMILY}`, '#754721', '#FFF4DA', 0);
    drawOutlinedText(ctx, String(engine.score), 270, py + 202, `900 58px ${FONT_FAMILY}`, '#3A1804', '#FFFDF5', 4);

    if (engine.isNewBest) {
      const bob = Math.sin(t * 7) * 3;
      drawRoundedRect(ctx, px + pw - 158, py + 114 + bob, 134, 30, 15, '#E63946', '#FFD43B', 2.5);
      drawOutlinedText(ctx, s.newBestBadge, px + pw - 91, py + 130 + bob, `900 13px ${FONT_FAMILY}`, '#FFF5B0', '#4A070C', 2.5);
    }

    // Rank + Koin Earned row
    const halfW = (pw - 82) * 0.5;
    drawRoundedRect(ctx, px + 34, py + 266, halfW, 74, 16, '#EED3A1', '#8C582B', 2.5);
    drawOutlinedText(ctx, s.rankLabel, px + 34 + halfW * 0.5, py + 286, `800 12px ${FONT_FAMILY}`, '#7A471E', '#FFF', 0);
    drawOutlinedText(
      ctx,
      getRankTitle(engine.lastRank, s),
      px + 34 + halfW * 0.5,
      py + 314,
      `900 16px ${FONT_FAMILY}`,
      '#3A1804',
      '#FFF6E0',
      2,
    );

    const koinBoxX = px + 48 + halfW;
    drawRoundedRect(ctx, koinBoxX, py + 266, halfW, 74, 16, '#EED3A1', '#8C582B', 2.5);
    drawOutlinedText(ctx, s.coinsEarnedLabel, koinBoxX + halfW * 0.5, py + 286, `800 12px ${FONT_FAMILY}`, '#7A471E', '#FFF', 0);
    this.drawCoinIcon(ctx, koinBoxX + halfW * 0.5 - 30, py + 315, 13, assets);
    drawOutlinedText(
      ctx,
      `+${engine.runCoinsEarned}`,
      koinBoxX + halfW * 0.5 + 12,
      py + 315,
      `900 22px ${FONT_FAMILY}`,
      '#8F4500',
      '#FFF9DC',
      2,
    );

    // 2x Coins (Ad) + Share Row
    const bx = px + 34;
    const bw = pw - 68;
    const doubleY = py + 362;
    const doubleRect = { x: bx, y: doubleY, w: bw, h: 64 };
    const claimed = engine.doubleCoinsClaimed;
    drawButton(
      ctx,
      doubleRect,
      claimed ? `✓ ${s.doubleCoinsClaimed}` : adBusy ? '...' : s.doubleCoinsButton,
      {
        theme: claimed ? 'slate' : 'gold',
        fontSize: 20,
        disabled: claimed || adBusy || engine.runCoinsEarned <= 0,
        pressed: pressedId === 'double_coins',
      },
    );
    if (!claimed && engine.runCoinsEarned > 0) {
      registry.add('double_coins', doubleRect);
    }

    const playRect = { x: bx, y: doubleY + 80, w: bw, h: 68 };
    drawButton(ctx, playRect, s.playAgainButton, {
      theme: 'emerald',
      fontSize: 23,
      pressed: pressedId === 'restart_game',
    });
    registry.add('restart_game', playRect);

    const shareRect = { x: bx, y: doubleY + 162, w: bw, h: 56 };
    drawButton(ctx, shareRect, s.shareButton, {
      theme: 'cream',
      fontSize: 19,
      pressed: pressedId === 'share_score',
    });
    registry.add('share_score', shareRect);

    const smallGap = 14;
    const smallW = (bw - smallGap) * 0.5;
    const shopRect = { x: bx, y: doubleY + 232, w: smallW, h: 56 };
    drawButton(ctx, shopRect, s.shopButton, {
      theme: 'wood',
      fontSize: 15,
      pressed: pressedId === 'open_shop',
    });
    registry.add('open_shop', shopRect);

    const homeRect = { x: bx + smallW + smallGap, y: doubleY + 232, w: smallW, h: 56 };
    drawButton(ctx, homeRect, s.homeButton, {
      theme: 'wood',
      fontSize: 16,
      pressed: pressedId === 'go_home',
    });
    registry.add('go_home', homeRect);
  }

  private drawShopScreen(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    safeTop: number,
    safeBottom: number,
    capsuleBottom: number,
    adBusy: boolean,
    t: number,
  ): void {
    this.drawModalBackdrop(ctx, 'rgba(22, 12, 6, 0.72)');

    // Top row safely clear of TikTok top-right capsule
    const topY = safeTop + 8;
    const backRect = { x: 18, y: topY, w: 108, h: 42 };
    drawButton(ctx, backRect, `← ${s.shopBack}`, {
      theme: 'wood',
      fontSize: 15,
      radius: 15,
      pressed: pressedId === 'close_shop',
    });
    registry.add('close_shop', backRect);

    this.drawCoinPill(ctx, 138, topY + 1, 152, 40, engine.save.coins, assets);

    const panelTop = Math.max(topY + 62, capsuleBottom + 12);
    const panelBottom = LOGICAL_HEIGHT - safeBottom - 16;
    const panelH = Math.max(520, panelBottom - panelTop);
    const px = 24;
    const pw = LOGICAL_WIDTH - 48;

    this.drawWoodPanel(ctx, px, panelTop, pw, panelH);

    // Shop title
    drawOutlinedText(ctx, s.shopTitle, 270, panelTop + 46, `900 30px ${FONT_FAMILY}`, '#F6A428', '#3A1804', 6);

    // Tabs: Blades / Boards
    const tabY = panelTop + 76;
    const tabGap = 14;
    const tabW = (pw - 56 - tabGap) * 0.5;
    const bladeTabRect = { x: px + 28, y: tabY, w: tabW, h: 48 };
    const boardTabRect = { x: px + 28 + tabW + tabGap, y: tabY, w: tabW, h: 48 };

    drawButton(ctx, bladeTabRect, s.shopTabBlades, {
      theme: engine.shopTab === 'blades' ? 'gold' : 'cream',
      fontSize: 17,
      radius: 16,
      pressed: pressedId === 'tab_blades',
    });
    registry.add('tab_blades', bladeTabRect);

    drawButton(ctx, boardTabRect, s.shopTabBoards, {
      theme: engine.shopTab === 'boards' ? 'gold' : 'cream',
      fontSize: 17,
      radius: 16,
      pressed: pressedId === 'tab_boards',
    });
    registry.add('tab_boards', boardTabRect);

    const contentTop = tabY + 66;
    const freeBtnH = 62;
    const freeBtnY = panelTop + panelH - freeBtnH - 26;
    const contentH = freeBtnY - contentTop - 16;

    if (engine.shopTab === 'blades') {
      const gap = 14;
      const cardW = (pw - 56 - gap) * 0.5;
      const cardH = Math.min(206, (contentH - gap) * 0.5);

      for (let i = 0; i < BLADE_LIST.length; i += 1) {
        const blade = BLADE_LIST[i];
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cx = px + 28 + col * (cardW + gap);
        const cy = contentTop + row * (cardH + gap);

        const unlocked = engine.save.unlockedBlades.includes(blade.id);
        const equipped = engine.save.equippedBlade === blade.id;

        drawRoundedRect(
          ctx,
          cx,
          cy,
          cardW,
          cardH,
          18,
          equipped ? '#FFF1BA' : '#F3DFB8',
          equipped ? '#18A85C' : '#8C582B',
          equipped ? 4 : 2.5,
        );

        // Live animated blade trail preview frame
        drawRoundedRect(ctx, cx + 12, cy + 12, cardW - 24, 68, 12, '#2C180E', '#593319', 2);
        const previewPts: TrailPoint[] = [];
        for (let k = 0; k < 10; k += 1) {
          const frac = k / 9;
          previewPts.push({
            x: cx + 28 + frac * (cardW - 56),
            y: cy + 56 - Math.sin(frac * Math.PI) * 26 + Math.sin(t * 4 + k * 0.5 + i) * 3,
            age: (1 - frac) * 0.12,
            maxAge: 0.18,
          });
        }
        this.drawStyledRibbon(ctx, previewPts, blade, t);

        drawOutlinedText(
          ctx,
          s.bladeNames[blade.id],
          cx + cardW * 0.5,
          cy + 98,
          `900 16px ${FONT_FAMILY}`,
          '#3A1804',
          '#FFF',
          0,
        );
        drawOutlinedText(
          ctx,
          s.bladeTaglines[blade.id],
          cx + cardW * 0.5,
          cy + 118,
          `700 11px ${FONT_FAMILY}`,
          '#754721',
          '#FFF',
          0,
        );

        const actRect = { x: cx + 18, y: cy + cardH - 56, w: cardW - 36, h: 44 };
        const btnLabel = equipped
          ? `✓ ${s.shopEquipped}`
          : unlocked
            ? s.shopEquip
            : `${blade.price} ${s.coinUnit}`;
        drawButton(ctx, actRect, btnLabel, {
          theme: equipped ? 'emerald' : unlocked ? 'gold' : engine.save.coins >= blade.price ? 'wood' : 'slate',
          fontSize: 14,
          radius: 14,
          pressed: pressedId === `blade_${blade.id}`,
          disabled: !unlocked && engine.save.coins < blade.price,
        });
        registry.add(`blade_${blade.id}`, actRect);
      }
    } else {
      const gap = 14;
      const cardW = pw - 56;
      const cardH = Math.min(132, (contentH - gap * 2) / 3);

      for (let i = 0; i < BOARD_LIST.length; i += 1) {
        const board = BOARD_LIST[i];
        const cx = px + 28;
        const cy = contentTop + i * (cardH + gap);

        const unlocked = engine.save.unlockedBoards.includes(board.id);
        const equipped = engine.save.equippedBoard === board.id;

        drawRoundedRect(
          ctx,
          cx,
          cy,
          cardW,
          cardH,
          18,
          equipped ? '#FFF1BA' : '#F3DFB8',
          equipped ? '#18A85C' : '#8C582B',
          equipped ? 4 : 2.5,
        );

        // Board thumbnail
        const thumbX = cx + 12;
        const thumbY = cy + 12;
        const thumbW = 94;
        const thumbH = cardH - 24;
        ctx.save();
        roundedRectPath(ctx, thumbX, thumbY, thumbW, thumbH, 12);
        ctx.clip();
        const img = assets.boards[board.id];
        if (isImageReady(img)) {
          const sc = Math.max(thumbW / img.width, thumbH / img.height);
          ctx.drawImage(
            img as unknown as CanvasImageSource,
            thumbX + (thumbW - img.width * sc) * 0.5,
            thumbY + (thumbH - img.height * sc) * 0.5,
            img.width * sc,
            img.height * sc,
          );
        } else {
          const g = ctx.createLinearGradient(0, thumbY, 0, thumbY + thumbH);
          g.addColorStop(0, board.fallbackTop);
          g.addColorStop(1, board.fallbackBottom);
          ctx.fillStyle = g;
          ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
        }
        ctx.restore();
        drawRoundedRect(ctx, thumbX, thumbY, thumbW, thumbH, 12, undefined, '#3A1804', 2);

        // Labels
        drawOutlinedText(
          ctx,
          s.boardNames[board.id],
          thumbX + thumbW + 16,
          cy + cardH * 0.36,
          `900 18px ${FONT_FAMILY}`,
          '#3A1804',
          '#FFF',
          0,
          'left',
        );
        drawOutlinedText(
          ctx,
          s.boardTaglines[board.id],
          thumbX + thumbW + 16,
          cy + cardH * 0.62,
          `700 12px ${FONT_FAMILY}`,
          '#754721',
          '#FFF',
          0,
          'left',
        );

        const actRect = { x: cx + cardW - 134, y: cy + (cardH - 46) * 0.5, w: 120, h: 46 };
        const btnLabel = equipped
          ? `✓ ${s.shopEquipped}`
          : unlocked
            ? s.shopEquip
            : `${board.price} ${s.coinUnit}`;
        drawButton(ctx, actRect, btnLabel, {
          theme: equipped ? 'emerald' : unlocked ? 'gold' : engine.save.coins >= board.price ? 'wood' : 'slate',
          fontSize: 13,
          radius: 14,
          pressed: pressedId === `board_${board.id}`,
          disabled: !unlocked && engine.save.coins < board.price,
        });
        registry.add(`board_${board.id}`, actRect);
      }
    }

    // Bottom FREE +100 KOIN ad CTA
    const freeRect = { x: px + 28, y: freeBtnY, w: pw - 56, h: freeBtnH };
    drawButton(ctx, freeRect, adBusy ? '...' : s.shopFreeCoins, {
      theme: 'emerald',
      fontSize: 19,
      pressed: pressedId === 'shop_free_coins',
      disabled: adBusy,
    });
    registry.add('shop_free_coins', freeRect);
  }

  private drawToast(
    ctx: CanvasRenderingContext2D,
    toast: { text: string; color: string; life: number; maxLife: number },
    baseY: number,
  ): void {
    const progress = 1 - toast.life / Math.max(0.01, toast.maxLife);
    const alpha =
      progress < 0.12 ? progress / 0.12 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
    const offsetY = progress < 0.12 ? (1 - progress / 0.12) * -14 : 0;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const pillW = Math.min(460, Math.max(240, toast.text.length * 10.5 + 48));
    const pillX = (LOGICAL_WIDTH - pillW) * 0.5;
    const pillY = baseY + offsetY;
    drawRoundedRect(ctx, pillX, pillY, pillW, 44, 22, 'rgba(34, 16, 6, 0.94)', toast.color, 3);
    drawOutlinedText(
      ctx,
      toast.text,
      LOGICAL_WIDTH * 0.5,
      pillY + 23,
      `900 16px ${FONT_FAMILY}`,
      toast.color,
      '#1C0B02',
      3,
    );
    ctx.restore();
  }
}

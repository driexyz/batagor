import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type LogicalViewportBounds,
  type PlatformCanvas,
  type PlatformImage,
  type RegionId,
  type SagaDifficulty,
  type SagaProvinceTabId,
} from '../types/contracts';
import { getBladeDef } from './catalog';
import {
  createHitRegistry,
  drawAutoFitOutlinedText,
  drawButton,
  drawOutlinedText,
  drawRoundedRect,
  drawStarPath,
  drawWarungAwning,
  roundedRectPath,
} from './drawUtils';
import {
  SAGA_VIEWPORT_TOP,
  type GameEngine,
} from './engine';
import { formatTemplate, type TranslationBundle } from './i18n';
import type { LoadedAssets } from './renderer';
import { countAllDailyHubBadges } from './retention';
import { fontSpec, getFontFamily } from './typography';
import { drawAtlasIcon } from './uiAtlas';
import {
  SAGA_PAPER_CENTER,
  SAGA_PAPER_LEFT,
  SAGA_PAPER_RIGHT,
  SAGA_PROVINCE_TABS,
  SAGA_REGIONS,
  getChapterStars,
  getNextUnfinishedStageId,
  getNormalStageCount,
  getSagaChapter,
  getSagaMapLayout,
  getSagaProvinceTab,
  getSagaStage,
  getTotalSagaStars,
  hasJbrTastingTicket,
  hasJtgTastingTicket,
  hasJtmTastingTicket,
  isPedasUnlocked,
  isRegionUnlocked,
  type SagaChapterDef,
  type SagaMapLayout,
  type SagaNodeLayout,
  type SagaProvinceTabDef,
  type SagaStageDef,
  type SagaVaultLayout,
} from './sagaCatalog';

const PAPER_W = SAGA_PAPER_RIGHT - SAGA_PAPER_LEFT; // 464px
const TILE_HEIGHT = 512;
const TILE_SLOT_COUNT = 3;
const LINE_SPACING = 26;

interface MapTileSlot {
  tileIdx: number;
  canvas: PlatformCanvas;
  ctx: CanvasRenderingContext2D;
  lastUsed: number;
}

function isImgReady(img?: PlatformImage): img is PlatformImage {
  return Boolean(img && img.width > 0 && img.height > 0);
}

function sampleRoadPoints(layout: SagaMapLayout): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < layout.nodes.length; i += 1) {
    const a = layout.nodes[i];
    if (i === 0) {
      pts.push({ x: a.x, y: a.worldY });
      continue;
    }
    const prev = layout.nodes[i - 1];
    const steps = 6;
    for (let s = 1; s <= steps; s += 1) {
      const u = s / steps;
      const smooth = u * u * (3 - 2 * u);
      pts.push({
        x: prev.x + (a.x - prev.x) * smooth,
        y: prev.worldY + (a.worldY - prev.worldY) * u,
      });
    }
  }
  return pts;
}

/** Organic scalloped perimeter for wax seals and gold-foil boss culinary stamps. */
function traceScallopedPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseR: number,
  amp: number,
  lobes: number,
): void {
  const samples = lobes * 6;
  ctx.beginPath();
  for (let i = 0; i <= samples; i += 1) {
    const ang = (Math.PI * 2 * i) / samples;
    const r = baseR + Math.sin(ang * lobes) * amp;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Right-side rounded tab path with flat left edge anchored into the notebook page. */
function traceRightTabPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

/** Tiny crisp padlock icon (prefers painted UI atlas, falls back to vector). */
function drawMiniPadlock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  bodyColor = '#E7AE37',
  strokeColor = '#3E220D',
  uiAtlas?: PlatformImage,
): void {
  if (drawAtlasIcon(ctx, uiAtlas, 'padlock', cx, cy, 20 * scale)) {
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Shackle
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -3.5, 4.6, Math.PI, 0, false);
  ctx.stroke();
  // Lock body
  drawRoundedRect(ctx, -7, -2.5, 14, 11.5, 3, bodyColor, strokeColor, 1.8);
  // Keyhole
  ctx.fillStyle = strokeColor;
  ctx.beginPath();
  ctx.arc(0, 2.2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1, 2.6, 2, 3.6);
  ctx.restore();
}

/** Delicate sepia-ink culinary doodles baked into the lined notebook background. */
function drawSepiaDoodle(
  ctx: CanvasRenderingContext2D,
  kind: number,
  x: number,
  y: number,
  regionId: RegionId = 'bandung',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle =
    regionId === 'jateng'
      ? 'rgba(47, 100, 112, 0.30)'
      : regionId === 'jatim'
        ? 'rgba(62, 104, 54, 0.30)'
        : regionId === 'jabar'
          ? 'rgba(184, 82, 52, 0.30)'
          : 'rgba(116, 72, 40, 0.30)';
  ctx.fillStyle =
    regionId === 'jateng'
      ? 'rgba(79, 146, 159, 0.14)'
      : regionId === 'jatim'
        ? 'rgba(108, 155, 96, 0.14)'
        : regionId === 'jabar'
          ? 'rgba(201, 109, 80, 0.14)'
          : 'rgba(208, 174, 128, 0.14)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const variant = ((kind % 3) + 3) % 3;
  if (regionId === 'jateng') {
    if (variant === 0) {
      // Lumpia Semarang crispy roll
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.rect(-16, -6, 32, 12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -6); ctx.lineTo(-10, 6);
      ctx.moveTo(6, -6); ctx.lineTo(2, 6);
      ctx.stroke();
    } else if (variant === 1) {
      // Bakpia Pathok round pastry + sesame speckles
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-3, -2, 1.2, 0, Math.PI * 2);
      ctx.arc(4, 1, 1.2, 0, Math.PI * 2);
      ctx.arc(0, 4, 1.2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Wayang Gunungan silhouette
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.quadraticCurveTo(13, -6, 11, 14);
      ctx.lineTo(-11, 14);
      ctx.quadraticCurveTo(-13, -6, 0, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(0, 14);
      ctx.moveTo(-6, 4); ctx.lineTo(0, -2); ctx.lineTo(6, 4);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (regionId === 'jatim') {
    if (variant === 0) {
      // Ote-ote shrimp fritter with curled shrimp arc
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 2, 6, Math.PI * 0.2, Math.PI * 1.35, false);
      ctx.stroke();
    } else if (variant === 1) {
      // Brem Madiun stacked rectangular cakes
      ctx.beginPath();
      ctx.rect(-13, -3, 26, 9);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-11, -11, 22, 8);
      ctx.fill();
      ctx.stroke();
    } else {
      // Suramadu twin-pylon suspension bridge arch
      ctx.beginPath();
      ctx.moveTo(-20, 10); ctx.lineTo(20, 10);
      ctx.moveTo(-9, 10); ctx.lineTo(-9, -12);
      ctx.moveTo(9, 10); ctx.lineTo(9, -12);
      ctx.moveTo(-9, -10); ctx.quadraticCurveTo(0, 2, 9, -10);
      ctx.moveTo(-9, -10); ctx.lineTo(-18, 10);
      ctx.moveTo(9, -10); ctx.lineTo(18, 10);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (regionId === 'jabar') {
    if (variant === 0) {
      // Nanas madu doodle (oval + crosshatch + leafy crown)
      ctx.rotate(-0.14);
      ctx.beginPath();
      ctx.ellipse(0, 4, 11, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -1); ctx.lineTo(6, 9);
      ctx.moveTo(6, -1); ctx.lineTo(-6, 9);
      ctx.moveTo(-4, -9); ctx.lineTo(-8, -18); ctx.lineTo(0, -11); ctx.lineTo(0, -21); ctx.lineTo(4, -11); ctx.lineTo(8, -18); ctx.lineTo(4, -9);
      ctx.stroke();
    } else if (variant === 1) {
      // Udang pesisir curved shrimp silhouette
      ctx.rotate(0.2);
      ctx.beginPath();
      ctx.arc(0, 2, 12, Math.PI * 0.2, Math.PI * 1.45, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 2, 6, Math.PI * 0.35, Math.PI * 1.35, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -4); ctx.quadraticCurveTo(18, -10, 20, -2);
      ctx.moveTo(10, -2); ctx.quadraticCurveTo(16, 4, 21, 3);
      ctx.stroke();
    } else {
      // Ketupat woven diamond + ribbons
      ctx.rotate(0.08);
      ctx.beginPath();
      ctx.moveTo(0, -15); ctx.lineTo(14, 0); ctx.lineTo(0, 15); ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-7, -7); ctx.lineTo(7, 7);
      ctx.moveTo(7, -7); ctx.lineTo(-7, 7);
      ctx.moveTo(-4, 15); ctx.lineTo(-7, 23);
      ctx.moveTo(4, 15); ctx.lineTo(7, 23);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (variant === 0) {
    // Crispy batagor triangle + tiny crumb dots
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(17, 10);
    ctx.lineTo(-15, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(6, 4);
    ctx.moveTo(2, -7);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(116, 72, 40, 0.25)';
    ctx.beginPath();
    ctx.arc(21, 9, 1.8, 0, Math.PI * 2);
    ctx.arc(17, 16, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 1) {
    // Jeruk limau / lime wedge
    ctx.rotate(0.24);
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-7, 9.5);
    ctx.moveTo(0, 0); ctx.lineTo(0, 11);
    ctx.moveTo(0, 0); ctx.lineTo(7, 9.5);
    ctx.stroke();
  } else {
    // Cabai rawit + steam curl
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(-2, -10, 15, -4);
    ctx.quadraticCurveTo(2, 10, -14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Stem
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(19, -9, 21, -6);
    ctx.stroke();
    // Tiny steam wave
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.quadraticCurveTo(-3, -16, -6, -20);
    ctx.stroke();
  }

  ctx.restore();
}

/** Rustic dark gerobak wood plank background behind the open scrapbook (full-bleed). */
function drawWoodDesk(ctx: CanvasRenderingContext2D, bleed: LogicalViewportBounds): void {
  const grad = ctx.createLinearGradient(0, bleed.top, 0, bleed.bottom);
  grad.addColorStop(0, '#5B371F');
  grad.addColorStop(0.5, '#432512');
  grad.addColorStop(1, '#54311B');
  ctx.fillStyle = grad;
  ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);

  // Subtle horizontal plank seams covering full bleed height & width
  ctx.lineWidth = 2;
  const firstSeam = Math.floor(bleed.top / 154) * 154 + 92;
  for (let sy = firstSeam; sy < bleed.bottom; sy += 154) {
    ctx.strokeStyle = 'rgba(22, 10, 3, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bleed.left, sy);
    ctx.lineTo(bleed.right, sy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(176, 122, 76, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bleed.left, sy + 2);
    ctx.lineTo(bleed.right, sy + 2);
    ctx.stroke();
  }

  // Light wood grain streaks
  ctx.strokeStyle = 'rgba(228, 178, 122, 0.08)';
  ctx.lineWidth = 1.4;
  const firstGrain = Math.floor(bleed.top / 34) * 34 + 18;
  for (let gy = firstGrain; gy < bleed.bottom; gy += 34) {
    ctx.beginPath();
    ctx.moveTo(bleed.left, gy);
    ctx.bezierCurveTo(
      bleed.left + bleed.width * 0.3,
      gy + ((Math.round(gy) % 3) - 1) * 4,
      bleed.left + bleed.width * 0.7,
      gy - ((Math.round(gy) % 2) ? 3 : -2),
      bleed.right,
      gy + 1,
    );
    ctx.stroke();
  }
}

/** Decorative crimson double-line menu ornament matching the Sundanese recipe book header. */
function drawMenuDivider(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  halfW: number,
  withFlourish = true,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 42, 30, 0.72)';
  ctx.fillStyle = 'rgba(138, 42, 30, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(centerX - halfW, y);
  ctx.lineTo(centerX + halfW, y);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(centerX - halfW + 18, y + 3.5);
  ctx.lineTo(centerX + halfW - 18, y + 3.5);
  ctx.stroke();

  if (withFlourish) {
    ctx.beginPath();
    ctx.moveTo(centerX, y - 4);
    ctx.lineTo(centerX + 5, y);
    ctx.lineTo(centerX, y + 4);
    ctx.lineTo(centerX - 5, y);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(centerX - halfW, y, 2.2, 0, Math.PI * 2);
    ctx.arc(centerX + halfW, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export class SagaMapRenderer {
  private readonly createOffscreen?: (w: number, h: number) => PlatformCanvas | null;
  private tileSlots: MapTileSlot[] = [];
  private useCounter = 0;
  private roadPoints: Array<{ x: number; y: number }> | null = null;
  private cachedRegion: RegionId = 'bandung';
  private cachedDifficulty: SagaDifficulty = 'normal';

  constructor(createOffscreen?: (w: number, h: number) => PlatformCanvas | null) {
    this.createOffscreen = createOffscreen;
  }

  private ensureRegionAndDifficulty(regionId: RegionId, diff: SagaDifficulty): void {
    if (this.cachedRegion !== regionId || this.cachedDifficulty !== diff) {
      this.cachedRegion = regionId;
      this.cachedDifficulty = diff;
      this.tileSlots.forEach((s) => {
        s.tileIdx = -1;
      });
      this.roadPoints = null;
    }
  }

  private getRoadPoints(layout: SagaMapLayout): Array<{ x: number; y: number }> {
    if (!this.roadPoints) {
      this.roadPoints = sampleRoadPoints(layout);
    }
    return this.roadPoints;
  }

  /** Bakes aged ruled notebook paper, crimson/terracotta margins, sepia doodles & dotted travel ink trail. */
  private drawTerrainBand(
    ctx: CanvasRenderingContext2D,
    layout: SagaMapLayout,
    worldTopY: number,
    height: number,
  ): void {
    const isJabar = this.cachedRegion === 'jabar';
    const isJateng = this.cachedRegion === 'jateng';
    const isJatim = this.cachedRegion === 'jatim';
    // 1. Continuous warm cream handmade paper gradient (sambal warmth in Mode Pedas!)
    const grad = ctx.createLinearGradient(0, -worldTopY, 0, layout.totalHeight - worldTopY);
    if (this.cachedDifficulty === 'pedas') {
      grad.addColorStop(0, '#FBE2C6');
      grad.addColorStop(0.3, '#F9D8B5');
      grad.addColorStop(0.6, '#F5C99E');
      grad.addColorStop(1, '#F2BE8C');
    } else if (isJateng) {
      grad.addColorStop(0, '#EFF5F4');
      grad.addColorStop(0.35, '#F5F7ED');
      grad.addColorStop(0.7, '#EDF4F3');
      grad.addColorStop(1, '#E9F0EC');
    } else if (isJatim) {
      grad.addColorStop(0, '#F1F5E8');
      grad.addColorStop(0.35, '#F7F5E4');
      grad.addColorStop(0.7, '#EEF3E4');
      grad.addColorStop(1, '#E9EEDD');
    } else {
      grad.addColorStop(0, '#F7EED6');
      grad.addColorStop(0.28, '#FBF2DC');
      grad.addColorStop(0.55, '#F8ECD1');
      grad.addColorStop(0.82, '#FBF2DA');
      grad.addColorStop(1, '#F5E7C9');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PAPER_W, height);

    // Subtle soft aged paper vignette on far right/left edges
    const edgeShadeL = ctx.createLinearGradient(0, 0, 26, 0);
    edgeShadeL.addColorStop(0, 'rgba(130, 88, 48, 0.14)');
    edgeShadeL.addColorStop(1, 'rgba(130, 88, 48, 0)');
    ctx.fillStyle = edgeShadeL;
    ctx.fillRect(0, 0, 26, height);

    const edgeShadeR = ctx.createLinearGradient(PAPER_W - 22, 0, PAPER_W, 0);
    edgeShadeR.addColorStop(0, 'rgba(130, 88, 48, 0)');
    edgeShadeR.addColorStop(1, 'rgba(130, 88, 48, 0.12)');
    ctx.fillStyle = edgeShadeR;
    ctx.fillRect(PAPER_W - 22, 0, 22, height);

    // 2. Vintage ruled notebook horizontal lines
    ctx.strokeStyle = isJateng
      ? 'rgba(79, 146, 159, 0.16)'
      : isJatim
        ? 'rgba(92, 132, 82, 0.16)'
        : 'rgba(154, 118, 78, 0.16)';
    ctx.lineWidth = 1;
    const firstLineY = Math.floor(worldTopY / LINE_SPACING) * LINE_SPACING;
    for (let gy = firstLineY; gy <= worldTopY + height; gy += LINE_SPACING) {
      const ly = gy - worldTopY + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(PAPER_W, ly);
      ctx.stroke();
    }

    // Subtle vertical crimson (BDG), terracotta (JBR), teal (JTG), or emerald (JTM) margin line near left spine
    ctx.strokeStyle = isJateng
      ? 'rgba(47, 100, 112, 0.28)'
      : isJatim
        ? 'rgba(62, 104, 54, 0.26)'
        : isJabar
          ? 'rgba(184, 82, 52, 0.24)'
          : 'rgba(182, 78, 56, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(28.5, 0);
    ctx.lineTo(28.5, height);
    ctx.moveTo(32.5, 0);
    ctx.lineTo(32.5, height);
    ctx.stroke();

    // 3. Hand-drawn sepia-ink margin doodles
    const firstDoodleY = Math.floor(worldTopY / 190) * 190;
    for (let dy = firstDoodleY; dy <= worldTopY + height + 80; dy += 190) {
      const seed = Math.round(dy / 190);
      const onLeft = seed % 2 === 0;
      const dx = onLeft ? 58 + (seed % 3) * 8 : PAPER_W - 56 - (seed % 3) * 6;
      const ly = dy - worldTopY;
      drawSepiaDoodle(ctx, seed, dx, ly, this.cachedRegion);
    }

    // 4. Soft chapter divider dashed lines
    for (let c = 1; c < layout.chapterBounds.length; c += 1) {
      const dividerY = layout.chapterBounds[c].bottomY - 6;
      if (dividerY >= worldTopY - 24 && dividerY <= worldTopY + height + 24) {
        const ly = dividerY - worldTopY;
        ctx.save();
        ctx.strokeStyle = isJateng
          ? 'rgba(47, 100, 112, 0.36)'
          : isJatim
            ? 'rgba(62, 104, 54, 0.34)'
            : isJabar
              ? 'rgba(184, 82, 52, 0.34)'
              : 'rgba(138, 42, 30, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(38, ly);
        ctx.lineTo(PAPER_W - 20, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 5. Hand-drawn dotted travel route connecting all region nodes
    const pts = this.getRoadPoints(layout);
    ctx.save();
    ctx.translate(-SAGA_PAPER_LEFT, -worldTopY);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isJateng
      ? 'rgba(47, 100, 112, 0.72)'
      : isJatim
        ? 'rgba(62, 104, 54, 0.72)'
        : isJabar
          ? 'rgba(194, 81, 45, 0.72)'
          : 'rgba(116, 75, 42, 0.68)';
    ctx.lineWidth = 4.2;
    ctx.setLineDash([9, 9]);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private getOrBakeTile(layout: SagaMapLayout, tileIdx: number): MapTileSlot | null {
    for (let i = 0; i < this.tileSlots.length; i += 1) {
      if (this.tileSlots[i].tileIdx === tileIdx) {
        this.tileSlots[i].lastUsed = ++this.useCounter;
        return this.tileSlots[i];
      }
    }
    if (!this.createOffscreen) return null;

    let slot: MapTileSlot | null = null;
    if (this.tileSlots.length < TILE_SLOT_COUNT) {
      const canvas = this.createOffscreen(PAPER_W, TILE_HEIGHT);
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return null;
      slot = { tileIdx, canvas, ctx, lastUsed: ++this.useCounter };
      this.tileSlots.push(slot);
    } else {
      slot = this.tileSlots[0];
      for (let i = 1; i < this.tileSlots.length; i += 1) {
        if (this.tileSlots[i].lastUsed < slot.lastUsed) {
          slot = this.tileSlots[i];
        }
      }
      slot.tileIdx = tileIdx;
      slot.lastUsed = ++this.useCounter;
    }

    const worldTopY = tileIdx * TILE_HEIGHT;
    slot.ctx.clearRect(0, 0, PAPER_W, TILE_HEIGHT);
    this.drawTerrainBand(slot.ctx, layout, worldTopY, TILE_HEIGHT);
    return slot;
  }

  /** Draws one physical die-cut province divider tab protruding from the right edge of the book. */
  private drawProvinceTab(
    ctx: CanvasRenderingContext2D,
    tab: SagaProvinceTabDef,
    x: number,
    y: number,
    w: number,
    h: number,
    isActive: boolean,
    isPressed: boolean,
    uiAtlas?: PlatformImage,
    tabUnlocked = false,
    tabTasting = false,
  ): void {
    const pressOffset = isPressed ? 2 : 0;
    const tx = x + (isActive ? 0 : 2) + pressOffset;
    const tw = w - (isActive ? 0 : 2);
    ctx.save();

    // Soft drop shadow on wooden desk
    traceRightTabPath(ctx, tx + 2, y + 4, tw, h, 10);
    ctx.fillStyle = 'rgba(20, 8, 2, 0.34)';
    ctx.fill();

    // Bottom lip bevel
    traceRightTabPath(ctx, tx, y + 3, tw, h - 1, 10);
    ctx.fillStyle = tab.lipColor;
    ctx.fill();
    ctx.strokeStyle = '#311608';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Main tab face
    traceRightTabPath(ctx, tx, y, tw, h - 3, 10);
    ctx.fillStyle = tab.color;
    ctx.fill();
    ctx.strokeStyle = isActive ? '#FFF1C1' : '#311608';
    ctx.lineWidth = isActive ? 2.2 : 1.8;
    ctx.stroke();

    if (!isActive && !tab.available) {
      // Subtle muted glaze on inactive locked province tabs
      traceRightTabPath(ctx, tx + 1, y + 1, tw - 2, h - 5, 9);
      ctx.fillStyle = 'rgba(42, 24, 14, 0.14)';
      ctx.fill();
    }

    // Subtle stitched inner seam near right edge
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tx + tw - 8, y + 9);
    ctx.lineTo(tx + tw - 8, y + h - 11);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelCx = tx + tw * 0.5 + 1;
    const labelCy = y + h * 0.5 - 1;

    if (tab.id === 'bdg') {
      // Miniature steaming bowl icon above horizontal BDG label
      ctx.save();
      ctx.translate(labelCx, labelCy - 12);
      ctx.fillStyle = '#3A1804';
      ctx.beginPath();
      ctx.arc(0, 2, 9.5, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-6, 10, 12, 2.2);
      // Tiny steam curls
      ctx.strokeStyle = '#3A1804';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 4.2, -1);
        ctx.quadraticCurveTo(i * 4.2 + 2, -5, i * 4.2 - 1, -8);
        ctx.stroke();
      }
      ctx.restore();

      ctx.font = `900 12px ${getFontFamily()}`;
      ctx.fillStyle = tab.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tab.code, labelCx, labelCy + 13);
    } else if (tab.available) {
      ctx.save();
      ctx.translate(labelCx, labelCy - (tabUnlocked ? 0 : 7));
      ctx.rotate(Math.PI * 0.5);
      ctx.font = `900 13px ${getFontFamily()}`;
      ctx.fillStyle = tab.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tab.code, 0, 0);
      ctx.restore();
      if (!tabUnlocked) {
        if (tabTasting) {
          ctx.fillStyle = '#FFD43B';
          ctx.beginPath();
          ctx.arc(labelCx, labelCy + 20, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#3A1804';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          drawMiniPadlock(ctx, labelCx, labelCy + 20, 0.55, '#F8E3B5', '#3A1804', uiAtlas);
        }
      }
    } else {
      // Rotated bold province code + tiny padlock dot at bottom
      ctx.save();
      ctx.translate(labelCx, labelCy - 7);
      ctx.rotate(Math.PI * 0.5);
      ctx.font = `900 13px ${getFontFamily()}`;
      ctx.fillStyle = tab.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tab.code, 0, 0);
      ctx.restore();
      drawMiniPadlock(ctx, labelCx, labelCy + 20, 0.55, '#F8E3B5', '#3A1804', uiAtlas);
    }

    ctx.restore();
  }

  /** Vintage landmark postcard taped onto the notebook with batik washi tape & brass paperclip. */
  private drawPostcard(
    ctx: CanvasRenderingContext2D,
    pc: SagaMapLayout['postcards'][number],
    chapter: SagaChapterDef,
    assets: LoadedAssets,
    screenY: number,
    isUnlocked: boolean,
    s: TranslationBundle,
    kraftDim = false,
  ): void {
    ctx.save();
    const cx = pc.x + pc.w * 0.5;
    const cy = screenY + pc.h * 0.5;
    ctx.translate(cx, cy);
    ctx.rotate(pc.angleRad);

    // Paper drop shadow
    drawRoundedRect(ctx, -pc.w * 0.5 + 3, -pc.h * 0.5 + 5, pc.w, pc.h, 6, 'rgba(60, 32, 12, 0.22)');
    // Warm cream polaroid frame
    drawRoundedRect(ctx, -pc.w * 0.5, -pc.h * 0.5, pc.w, pc.h, 6, '#FFF9EB', '#8D633B', 2);

    // Photo crop
    const imgX = -pc.w * 0.5 + 7;
    const imgY = -pc.h * 0.5 + 7;
    const imgW = pc.w - 14;
    const imgH = pc.h - 30;
    ctx.save();
    roundedRectPath(ctx, imgX, imgY, imgW, imgH, 3);
    ctx.clip();
    const img = assets.landmarks[pc.boardId];
    if (isImgReady(img)) {
      const sc = Math.max(imgW / img.width, imgH / img.height);
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.drawImage(
        img as unknown as CanvasImageSource,
        imgX + (imgW - dw) * 0.5,
        imgY + (imgH - dh) * 0.5,
        dw,
        dh,
      );
    } else {
      ctx.fillStyle = chapter.accentColor;
      ctx.fillRect(imgX, imgY, imgW, imgH);
    }
    if (!isUnlocked) {
      ctx.fillStyle = kraftDim ? 'rgba(138, 98, 62, 0.52)' : 'rgba(72, 48, 28, 0.42)';
      ctx.fillRect(imgX, imgY, imgW, imgH);
    }
    ctx.restore();

    // Crisp inner hairline border around photo
    drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 3, undefined, 'rgba(92, 54, 24, 0.32)', 1);

    // Caption strip
    const cap = s.localeCode === 'ID' ? chapter.nameId : chapter.nameEn;
    ctx.font = `800 10px ${getFontFamily()}`;
    ctx.fillStyle =
      chapter.regionId === 'jateng'
        ? '#1F4E5A'
        : chapter.regionId === 'jatim'
          ? '#2D5428'
          : chapter.regionId === 'jabar'
            ? '#8A321B'
            : '#4E2A12';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cap.toUpperCase(), 0, pc.h * 0.5 - 11.5);

    // Patterned batik washi tape across top center (Mega Mendung / Parang / Kawung!)
    ctx.save();
    ctx.translate(0, -pc.h * 0.5 - 2);
    ctx.rotate(-0.04);
    const tapeW = 66;
    const tapeH = 18;
    // Slight notched ends
    ctx.beginPath();
    ctx.moveTo(-tapeW * 0.5, -tapeH * 0.5);
    ctx.lineTo(tapeW * 0.5, -tapeH * 0.5);
    ctx.lineTo(tapeW * 0.5 - 3, 0);
    ctx.lineTo(tapeW * 0.5, tapeH * 0.5);
    ctx.lineTo(-tapeW * 0.5, tapeH * 0.5);
    ctx.lineTo(-tapeW * 0.5 + 3, 0);
    ctx.closePath();
    ctx.fillStyle =
      chapter.regionId === 'jateng'
        ? 'rgba(59, 123, 138, 0.90)'
        : chapter.regionId === 'jatim'
          ? 'rgba(85, 134, 74, 0.90)'
          : chapter.regionId === 'jabar'
            ? 'rgba(201, 109, 80, 0.90)'
            : 'rgba(200, 92, 58, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 242, 214, 0.72)';
    ctx.lineWidth = 1.25;
    if (chapter.regionId === 'jateng') {
      // Diagonal Parang wave motif
      ctx.beginPath();
      for (let wx = -26; wx <= 22; wx += 10) {
        ctx.moveTo(wx - 4, 6);
        ctx.quadraticCurveTo(wx, 0, wx + 6, -6);
      }
      ctx.stroke();
    } else if (chapter.regionId === 'jatim') {
      // Quatrefoil Kawung motif
      for (let kx = -20; kx <= 20; kx += 13) {
        ctx.beginPath();
        ctx.ellipse(kx - 2.5, 0, 2.2, 4.2, 0.5, 0, Math.PI * 2);
        ctx.ellipse(kx + 2.5, 0, 2.2, 4.2, -0.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (chapter.regionId === 'jabar') {
      // Mega Mendung cloud-wave motif
      ctx.beginPath();
      for (let wx = -24; wx <= 16; wx += 16) {
        ctx.moveTo(wx, 3);
        ctx.arc(wx + 4, 2, 4.2, Math.PI, 0, false);
        ctx.arc(wx + 11, 1, 3.4, Math.PI, 0, false);
      }
      ctx.stroke();
    } else {
      // Tiny cream batik diamond pattern
      for (let dx = -22; dx <= 22; dx += 11) {
        ctx.beginPath();
        ctx.moveTo(dx, -5);
        ctx.lineTo(dx + 4, 0);
        ctx.lineTo(dx, 5);
        ctx.lineTo(dx - 4, 0);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Metallic brass paperclip on top corner (opposite postcard tilt)
    const clipRight = pc.angleRad > 0;
    ctx.save();
    ctx.translate(clipRight ? pc.w * 0.5 - 20 : -pc.w * 0.5 + 20, -pc.h * 0.5 + 4);
    ctx.rotate(clipRight ? 0.16 : -0.16);
    ctx.strokeStyle = '#6E4514';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const traceClip = () => {
      ctx.beginPath();
      ctx.moveTo(-4, 18);
      ctx.lineTo(-4, -8);
      ctx.arc(0, -8, 4.5, Math.PI, 0, false);
      ctx.lineTo(4.5, 16);
      ctx.arc(1.2, 16, 3.3, 0, Math.PI, false);
      ctx.lineTo(-2.1, -2);
    };
    traceClip();
    ctx.stroke();
    ctx.strokeStyle = '#F5CF76';
    ctx.lineWidth = 1.6;
    traceClip();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /** Draws one passport-stamp / wax-seal / gold-foil stage node. */
  private drawNode(
    ctx: CanvasRenderingContext2D,
    node: SagaNodeLayout,
    screenY: number,
    stage: SagaStageDef,
    stars: number,
    isActive: boolean,
    isLocked: boolean,
    shakeOffsetX: number,
    t: number,
    s: TranslationBundle,
    _chapter: SagaChapterDef,
    uiAtlas?: PlatformImage,
  ): void {
    const cx = node.x + shakeOffsetX;
    const cy = screenY;
    const baseR = node.isBoss ? 40 : isActive ? 34 : 31;

    ctx.save();

    // Active pulsing rings (zero-gradient alpha rings for locked 60 FPS)
    if (isActive) {
      const p1 = (t * 0.85) % 1;
      const p2 = (t * 0.85 + 0.5) % 1;
      ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - p1) * 0.65})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + 6 + p1 * 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 224, 102, ${(1 - p2) * 0.55})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + 4 + p2 * 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (node.isBoss) {
      // === GOLD-FOIL CULINARY BOSS SEAL (16-lobe scalloped medallion) ===
      ctx.save();
      traceScallopedPath(ctx, cx, cy + 5, baseR, 4, 16);
      ctx.fillStyle = 'rgba(58, 28, 8, 0.28)';
      ctx.fill();

      traceScallopedPath(ctx, cx, cy + 2, baseR, 4, 16);
      ctx.fillStyle = isLocked ? '#9C815C' : '#B57B13';
      ctx.fill();
      ctx.strokeStyle = isLocked ? '#5D472D' : '#573307';
      ctx.lineWidth = 2;
      ctx.stroke();

      traceScallopedPath(ctx, cx, cy, baseR, 4, 16);
      ctx.fillStyle = isLocked ? '#CCB083' : stars > 0 ? '#F7CE4E' : '#EAC045';
      ctx.fill();
      ctx.strokeStyle = isLocked ? '#745B3A' : '#8A560A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner dotted seal ring
      ctx.beginPath();
      ctx.arc(cx, cy, baseR - 9, 0, Math.PI * 2);
      ctx.strokeStyle = isLocked ? 'rgba(93,71,45,0.45)' : 'rgba(110, 62, 10, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small top label ("KULINER" / "CULINARY") + Stage number + bottom "BOSS"
      const textCol = isLocked ? '#5F492F' : '#4E2506';
      ctx.font = `900 7.5px ${getFontFamily()}`;
      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.sagaBossTopLabel, cx, cy - 17);

      ctx.font = `900 22px ${getFontFamily()}`;
      ctx.fillText(String(stage.id), cx, cy + 1);

      ctx.font = `900 8.5px ${getFontFamily()}`;
      ctx.fillText(s.sagaBossBadge, cx, cy + 18);

      if (isLocked) {
        drawMiniPadlock(ctx, cx + 26, cy + 22, 0.9, '#E6AD36', '#3A210D', uiAtlas);
      }
      ctx.restore();
    } else if (isActive) {
      // === GLOWING AMBER MOLTEN WAX SEAL (12-lobe organic edge) ===
      traceScallopedPath(ctx, cx, cy + 6, baseR, 3.6, 12);
      ctx.fillStyle = 'rgba(72, 28, 6, 0.30)';
      ctx.fill();

      traceScallopedPath(ctx, cx, cy + 2, baseR, 3.6, 12);
      ctx.fillStyle = '#B8540A';
      ctx.fill();
      ctx.strokeStyle = '#6A2A06';
      ctx.lineWidth = 2;
      ctx.stroke();

      traceScallopedPath(ctx, cx, cy, baseR, 3.6, 12);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#FFF3C4';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Inner pressed wax rim
      ctx.beginPath();
      ctx.arc(cx, cy, baseR - 9, 0, Math.PI * 2);
      ctx.fillStyle = '#E08209';
      ctx.fill();
      ctx.strokeStyle = '#FFD97A';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Crisp bright stage numeral
      drawOutlinedText(
        ctx,
        String(stage.id),
        cx,
        cy + 1,
        fontSpec(900, 22),
        '#FFFDF2',
        '#6A2A06',
        3,
      );

      // Cute bobbing miniature wooden Batagor Gerobak token above seal
      const bob = Math.sin(t * 4.2) * 3.5;
      const cartY = cy - baseR - 20 + bob;
      ctx.save();
      ctx.translate(cx, cartY);
      // Wheels
      ctx.fillStyle = '#3B1E0B';
      ctx.beginPath();
      ctx.arc(-10, 10, 4.5, 0, Math.PI * 2);
      ctx.arc(10, 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Wooden cart body
      drawRoundedRect(ctx, -14, -4, 28, 13, 3, '#A8622D', '#3B1E0B', 1.8);
      // Glass display window
      drawRoundedRect(ctx, -9, -11, 18, 7, 1.5, '#FBE9B8', '#3B1E0B', 1.4);
      // Sloped awning roof
      drawRoundedRect(ctx, -18, -16, 36, 6, 3, '#C84B31', '#3B1E0B', 1.6);
      ctx.restore();

      // Tilted crimson paper ribbon tag ("MAIN!" / "PLAY!") beside node
      const tagOnLeft = cx > SAGA_PAPER_CENTER;
      const tagX = tagOnLeft ? cx - baseR - 42 : cx + baseR + 42;
      const tagRot = tagOnLeft ? -0.14 : 0.14;
      ctx.save();
      ctx.translate(tagX, cy + 2);
      ctx.rotate(tagRot);
      // Paper tag drop shadow
      drawRoundedRect(ctx, -31, -12, 64, 26, 4, 'rgba(42, 16, 6, 0.25)');
      // Crimson tag with slight notch
      drawRoundedRect(ctx, -32, -14, 64, 26, 4, '#BF3426', '#4A120C', 2);
      // Brass eyelet dot on side pointing to wax seal
      const eyeletX = tagOnLeft ? 24 : -24;
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(eyeletX, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6A2A06';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.font = fontSpec(900, 10.5);
      ctx.fillStyle = '#FFF9EE';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.sagaActivePin, tagOnLeft ? -4 : 4, -0.5);
      ctx.restore();
    } else if (stars > 0) {
      // === COMPLETED CRIMSON & GOLD PASSPORT RUBBER STAMP ===
      ctx.beginPath();
      ctx.arc(cx, cy + 1, baseR + 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 236, 198, 0.92)';
      ctx.fill();

      // Subtle dashed outer ink ring
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.strokeStyle = stars >= 3 ? '#B83B28' : '#2C7A4B';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Inner concentric gold-tinted stamp ring
      ctx.beginPath();
      ctx.arc(cx, cy, baseR - 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = stars >= 3 ? '#D97706' : '#3C9960';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny stamp dots at sides
      ctx.fillStyle = stars >= 3 ? '#B83B28' : '#2C7A4B';
      ctx.beginPath();
      ctx.arc(cx - baseR + 12, cy, 1.8, 0, Math.PI * 2);
      ctx.arc(cx + baseR - 12, cy, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Stage number in bold stamp ink
      ctx.font = fontSpec(900, 21);
      ctx.fillStyle = stars >= 3 ? '#9E2A1E' : '#1F5C38';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(stage.id), cx, cy + 1);
    } else {
      // === LOCKED EMBOSSED KRAFT-PAPER WAX SEAL ===
      traceScallopedPath(ctx, cx, cy + 4, baseR - 1, 3, 10);
      ctx.fillStyle = 'rgba(78, 52, 28, 0.22)';
      ctx.fill();

      traceScallopedPath(ctx, cx, cy + 1, baseR - 1, 3, 10);
      ctx.fillStyle = '#A4845E';
      ctx.fill();
      ctx.strokeStyle = '#755736';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      traceScallopedPath(ctx, cx, cy, baseR - 1, 3, 10);
      ctx.fillStyle = '#CFAF87';
      ctx.fill();
      ctx.strokeStyle = '#8F6F49';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Embossed inner ring
      ctx.beginPath();
      ctx.arc(cx, cy, baseR - 9.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(116, 82, 46, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Gently embossed stage numeral
      ctx.font = fontSpec(900, 19);
      ctx.fillStyle = '#6B4E31';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(stage.id), cx, cy + 1);

      // Cute brass padlock on bottom-right rim
      drawMiniPadlock(ctx, cx + 22, cy + 20, 0.85, '#E6AD36', '#3A210D', uiAtlas);
    }

    // 3 golden stars under completed nodes (non-locked, stars > 0)
    if (!isLocked && stars > 0) {
      const syBase = node.isBoss ? cy + baseR + 12 : cy + baseR + 10;
      for (let i = 0; i < 3; i += 1) {
        const sx = cx + (i - 1) * 17;
        const sy = syBase + (i === 1 ? 3 : 0);
        const lit = i < stars;
        if (!drawAtlasIcon(ctx, uiAtlas, lit ? 'star_full' : 'star_empty', sx, sy, 18)) {
          drawStarPath(ctx, sx, sy, 5, 7.8, 3.6);
          ctx.fillStyle = lit ? '#FFD43B' : '#D5C3A2';
          ctx.fill();
          ctx.strokeStyle = '#573307';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  /** Hand-inked wooden Star Vault chest connected by dashed sepia arrows. */
  private drawVaultChest(
    ctx: CanvasRenderingContext2D,
    vault: SagaVaultLayout,
    screenY: number,
    anchorScreenY: number,
    totalStars: number,
    claimed: boolean,
    t: number,
    s: TranslationBundle,
    uiAtlas?: PlatformImage,
  ): void {
    const unlocked = totalStars >= vault.starsRequired;
    const ready = unlocked && !claimed;

    // Curved dashed sepia ink arrow between boss/anchor node and reward chest
    ctx.save();
    ctx.strokeStyle = ready ? '#C26C0A' : 'rgba(116, 75, 42, 0.62)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    const midX = (vault.anchorX + vault.x) * 0.5;
    const ctrlY = Math.min(anchorScreenY, screenY) - 18;
    ctx.beginPath();
    ctx.moveTo(vault.anchorX + (vault.x > vault.anchorX ? 40 : -40), anchorScreenY - 8);
    ctx.quadraticCurveTo(midX, ctrlY, vault.x + (vault.x > vault.anchorX ? -28 : 28), screenY - 6);
    ctx.stroke();
    ctx.setLineDash([]);

    const wiggle = ready ? Math.sin(t * 9) * 0.11 : 0;
    ctx.translate(vault.x, screenY);
    ctx.rotate(wiggle);

    // Shadow
    drawRoundedRect(ctx, -26, -18, 52, 40, 8, 'rgba(64, 34, 12, 0.24)');

    if (claimed) {
      ctx.globalAlpha = 0.58;
    }
    if (!drawAtlasIcon(ctx, uiAtlas, 'chest', 0, -2, 54)) {
      // Hand-inked wooden chest body + lid fallback
      const woodBody = claimed ? '#A89F92' : ready ? '#E5A332' : '#C68646';
      const woodLid = claimed ? '#8D8478' : ready ? '#F5BE42' : '#D99B58';
      drawRoundedRect(ctx, -25, -4, 50, 24, 5, woodBody, '#4D280E', 2.2);
      drawRoundedRect(ctx, -27, -20, 54, 19, 8, woodLid, '#4D280E', 2.2);
      ctx.fillStyle = claimed ? '#78716C' : '#F4C95D';
      ctx.fillRect(-16, -20, 5, 40);
      ctx.fillRect(11, -20, 5, 40);
      drawRoundedRect(ctx, -6, -9, 12, 14, 3, '#FEF08A', '#4D280E', 1.6);
      ctx.fillStyle = '#4D280E';
      ctx.beginPath();
      ctx.arc(0, -3.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1, -2.5, 2, 4);
    }
    ctx.globalAlpha = 1;

    // Pill label beneath chest
    ctx.rotate(-wiggle);
    const label = claimed
      ? `${vault.starsRequired}★`
      : ready
        ? formatTemplate(s.sagaVaultReady, { c: vault.coins })
        : `${vault.starsRequired}★`;
    drawRoundedRect(
      ctx,
      -35,
      23,
      70,
      19,
      9,
      claimed ? '#78716C' : ready ? '#16A34A' : '#4E2A12',
      '#F8DC81',
      1.6,
    );
    ctx.font = fontSpec(900, 10);
    ctx.fillStyle = '#FFF9DC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 33);
    ctx.restore();
  }

  /** Blank Coming Soon passport page shown when a locked Nusantara province tab is clicked. */
  private drawComingSoonPage(
    ctx: CanvasRenderingContext2D,
    tab: SagaProvinceTabDef,
    pageTop: number,
    pageBottom: number,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    t: number,
  ): void {
    const cx = SAGA_PAPER_CENTER;
    const regionName = s.localeCode === 'ID' ? tab.nameId : tab.nameEn;
    const subtitle = s.localeCode === 'ID' ? tab.subtitleId : tab.subtitleEn;
    const teasers = s.localeCode === 'ID' ? tab.teasersId : tab.teasersEn;

    ctx.save();
    ctx.beginPath();
    ctx.rect(SAGA_PAPER_LEFT + 2, pageTop, PAPER_W - 4, pageBottom - pageTop);
    ctx.clip();

    // Ruled handmade cream page background
    ctx.fillStyle = '#FBF2DC';
    ctx.fillRect(SAGA_PAPER_LEFT, pageTop, PAPER_W, pageBottom - pageTop);

    ctx.strokeStyle = 'rgba(154, 118, 78, 0.16)';
    ctx.lineWidth = 1;
    for (let gy = pageTop + 18; gy < pageBottom; gy += LINE_SPACING) {
      ctx.beginPath();
      ctx.moveTo(SAGA_PAPER_LEFT, gy + 0.5);
      ctx.lineTo(SAGA_PAPER_RIGHT, gy + 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(182, 78, 56, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(SAGA_PAPER_LEFT + 28.5, pageTop);
    ctx.lineTo(SAGA_PAPER_LEFT + 28.5, pageBottom);
    ctx.moveTo(SAGA_PAPER_LEFT + 32.5, pageTop);
    ctx.lineTo(SAGA_PAPER_LEFT + 32.5, pageBottom);
    ctx.stroke();

    // Subtle sepia corner doodles
    drawSepiaDoodle(ctx, 0, SAGA_PAPER_LEFT + 62, pageBottom - 70);
    drawSepiaDoodle(ctx, 1, SAGA_PAPER_RIGHT - 56, pageBottom - 68);
    drawSepiaDoodle(ctx, 2, SAGA_PAPER_RIGHT - 58, pageTop + 178);

    // 1. Dashed Empty Postcard Slot + Vector Compass Emblem
    const frameW = 300;
    const frameH = 166;
    const frameX = cx - frameW * 0.5;
    const frameY = pageTop + 56;
    ctx.save();
    drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 10, 'rgba(244, 232, 202, 0.55)');
    ctx.strokeStyle = 'rgba(116, 75, 42, 0.52)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    roundedRectPath(ctx, frameX, frameY, frameW, frameH, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Corner photo mount ticks
    ctx.fillStyle = tab.color;
    const mountR = 14;
    ctx.beginPath();
    ctx.moveTo(frameX + 2, frameY + 2);
    ctx.lineTo(frameX + mountR, frameY + 2);
    ctx.lineTo(frameX + 2, frameY + mountR);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(frameX + frameW - 2, frameY + 2);
    ctx.lineTo(frameX + frameW - mountR, frameY + 2);
    ctx.lineTo(frameX + frameW - 2, frameY + mountR);
    ctx.closePath();
    ctx.fill();

    // Crisp vector compass rose in center of empty slot
    const compY = frameY + 58;
    ctx.save();
    ctx.translate(cx, compY);
    ctx.rotate(Math.sin(t * 0.8) * 0.08);
    ctx.strokeStyle = '#8C5B34';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(140, 91, 52, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Compass needle (north crimson, south sepia)
    ctx.fillStyle = '#B83B28';
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(6, 0); ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7C5332';
    ctx.beginPath();
    ctx.moveTo(0, 20); ctx.lineTo(6, 0); ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FCD34D';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.font = `900 20px ${getFontFamily()}`;
    ctx.fillStyle = '#4E2510';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(regionName.toUpperCase(), cx, frameY + 112);

    ctx.font = `700 13px ${getFontFamily()}`;
    ctx.fillStyle = '#875731';
    ctx.fillText(subtitle, cx, frameY + 136);
    ctx.restore();

    // 2. Tilted Crimson Double-Border Rubber Stamp: "SEGERA HADIR!" / "COMING SOON!"
    ctx.save();
    ctx.translate(cx + 62, frameY - 4);
    ctx.rotate(-0.14);
    drawRoundedRect(ctx, -92, -20, 184, 40, 6, 'rgba(251, 242, 220, 0.88)', '#B83B28', 3);
    drawRoundedRect(ctx, -86, -14, 172, 28, 4, undefined, '#B83B28', 1.4);
    ctx.font = `900 16px ${getFontFamily()}`;
    ctx.fillStyle = '#B83B28';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.sagaComingSoonStamp, 0, 1);
    ctx.restore();

    // 3. Upcoming Signature Snacks Card
    const cardW = 368;
    const cardX = cx - cardW * 0.5;
    const cardY = frameY + frameH + 28;
    const rowH = 34;
    const cardH = 48 + teasers.length * rowH + 14;
    drawRoundedRect(ctx, cardX + 2, cardY + 4, cardW, cardH, 12, 'rgba(62, 34, 14, 0.14)');
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 12, '#FFF9EB', '#9C6B39', 2);

    ctx.font = `900 12px ${getFontFamily()}`;
    ctx.fillStyle = '#7E2318';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.sagaComingSoonMenuLabel, cx, cardY + 24);
    drawMenuDivider(ctx, cx, cardY + 38, cardW * 0.36, false);

    for (let i = 0; i < teasers.length; i += 1) {
      const ry = cardY + 58 + i * rowH;
      // Colored diamond bullet matching tab hue
      ctx.fillStyle = tab.color;
      ctx.beginPath();
      ctx.moveTo(cardX + 26, ry - 5);
      ctx.lineTo(cardX + 31, ry);
      ctx.lineTo(cardX + 26, ry + 5);
      ctx.lineTo(cardX + 21, ry);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5C3216';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `800 14px ${getFontFamily()}`;
      ctx.fillStyle = '#4A250E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(teasers[i], cardX + 42, ry);

      if (i < teasers.length - 1) {
        ctx.strokeStyle = 'rgba(154, 118, 78, 0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cardX + 22, ry + 17);
        ctx.lineTo(cardX + cardW - 22, ry + 17);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 4. Encouraging sepia hint line (wrapped safely if wide)
    const hintY = Math.min(pageBottom - 108, cardY + cardH + 34);
    ctx.font = `700 12.5px ${getFontFamily()}`;
    ctx.fillStyle = '#754926';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = s.sagaComingSoonHint.split(' ');
    const lines: string[] = [];
    let current = '';
    for (let i = 0; i < words.length; i += 1) {
      const test = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(test).width <= 360) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = words[i];
      }
    }
    if (current) lines.push(current);
    for (let i = 0; i < lines.length; i += 1) {
      ctx.fillText(lines[i], cx, hintY + i * 18);
    }

    // 5. Return to Bandung gold CTA button
    const btnW = 280;
    const btnH = 54;
    const btnRect = {
      x: cx - btnW * 0.5,
      y: Math.min(pageBottom - 76, hintY + lines.length * 18 + 20),
      w: btnW,
      h: btnH,
    };
    const btnPressed = pressedId === 'saga_tab_bdg_back';
    drawButton(ctx, btnRect, s.sagaComingSoonBackBtn, {
      theme: 'gold',
      fontSize: 15,
      radius: 14,
      pressed: btnPressed,
    });
    // Crisp left arrow icon on button
    ctx.save();
    ctx.strokeStyle = '#2B1203';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ax = btnRect.x + 26;
    const ay = btnRect.y + (btnPressed ? btnH * 0.5 + 1 : btnH * 0.5 - 1);
    ctx.beginPath();
    ctx.moveTo(ax + 7, ay); ctx.lineTo(ax - 5, ay);
    ctx.moveTo(ax, ay - 5); ctx.lineTo(ax - 5, ay); ctx.lineTo(ax, ay + 5);
    ctx.stroke();
    ctx.restore();
    registry.add('saga_tab_bdg_back', btnRect);

    ctx.restore();
  }

  private drawOrderSheet(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    stage: SagaStageDef,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    viewSafeBottom: number,
    bleed: LogicalViewportBounds,
  ): void {
    const p = engine.sagaSheetAnim;
    const easeOutBack = 1 + 2.1 * Math.pow(p - 1, 3) + 1.1 * Math.pow(p - 1, 2);
    const failStreak = engine.isDailyChallengeRun ? 0 : engine.getStageFailStreak(stage.id);
    const showMercy = failStreak >= 2;
    const sheetH = showMercy ? 476 : 420;
    const slideY = (1 - easeOutBack) * (sheetH + 10);
    const sheetY = viewSafeBottom - sheetH + slideY;
    const sheetX = 16;
    const sheetW = LOGICAL_WIDTH - 32;

    ctx.save();
    ctx.fillStyle = `rgba(18, 8, 3, ${Math.min(0.56, p * 0.56)})`;
    ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
    registry.add('saga_sheet_backdrop', {
      x: bleed.left,
      y: bleed.top,
      w: bleed.width,
      h: Math.max(0, sheetY - bleed.top),
    });
    registry.add('saga_sheet_panel', { x: sheetX, y: sheetY, w: sheetW, h: sheetH });

    // Cream recipe card body with warung awning
    drawRoundedRect(ctx, sheetX, sheetY + 18, sheetW, sheetH - 18, 22, '#FCF2DA', '#3C1B06', 4);
    drawWarungAwning(ctx, sheetX - 4, sheetY, sheetW + 8, 38, assets.icons.uiAtlas);

    // Chapter badge + Close button
    const ch = getSagaChapter(stage.chapterIndex, stage.regionId);
    const chName = s.localeCode === 'ID' ? ch.nameId : ch.nameEn;
    const stageTitle = s.localeCode === 'ID' ? stage.titleId : stage.titleEn;

    drawRoundedRect(ctx, sheetX + 18, sheetY + 46, 220, 24, 12, '#6E3B1B', '#FCD34D', 1.8);
    ctx.font = `800 11px ${getFontFamily()}`;
    ctx.fillStyle = '#FFF3D1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${s.sagaChapterPrefix} ${ch.index + 1} · ${chName.toUpperCase()}`,
      sheetX + 128,
      sheetY + 59,
    );

    const orderTasting =
      stage.id === 1 &&
      stage.regionId !== 'bandung' &&
      !isRegionUnlocked(engine.save, stage.regionId) &&
      ((stage.regionId === 'jabar' && hasJbrTastingTicket(engine.save)) ||
        (stage.regionId === 'jateng' && hasJtgTastingTicket(engine.save)) ||
        (stage.regionId === 'jatim' && hasJtmTastingTicket(engine.save)));
    if (orderTasting) {
      drawRoundedRect(ctx, sheetX + 246, sheetY + 46, 124, 24, 12, '#F59E0B', '#FFFBEB', 1.8);
      ctx.font = fontSpec(900, 10.5);
      ctx.fillStyle = '#3A1804';
      ctx.fillText(s.jbrTastingBadge, sheetX + 308, sheetY + 59);
    }

    const closeRect = { x: sheetX + sheetW - 50, y: sheetY + 42, w: 36, h: 32 };
    drawButton(ctx, closeRect, '✕', {
      theme: 'crimson',
      fontSize: 16,
      radius: 10,
      pressed: pressedId === 'saga_sheet_close',
    });
    registry.add('saga_sheet_close', closeRect);

    drawOutlinedText(
      ctx,
      `${formatTemplate(s.sagaStageLabel, { code: stage.code })}: ${stageTitle}`,
      LOGICAL_WIDTH * 0.5,
      sheetY + 94,
      `900 21px ${getFontFamily()}`,
      '#3A1804',
      '#FFFDF2',
      0,
    );

    // Earned stars & 3-star threshold track
    const prevStars = engine.getSagaProgress().stars[String(stage.id)] ?? 0;
    for (let i = 0; i < 3; i += 1) {
      const sx = LOGICAL_WIDTH * 0.5 + (i - 1) * 44;
      const sy = sheetY + 126;
      const lit = i < prevStars;
      drawStarPath(ctx, sx, sy, 5, 16, 7.5);
      ctx.fillStyle = lit ? '#FACC15' : '#DFCFAF';
      ctx.fill();
      ctx.strokeStyle = '#3C1B06';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const metricTxt =
        stage.starMetric === 'time_left'
          ? `${stage.starThresholds[i]}s`
          : String(stage.starThresholds[i]);
      ctx.font = `800 10px ${getFontFamily()}`;
      ctx.fillStyle = '#754721';
      ctx.textAlign = 'center';
      ctx.fillText(metricTxt, sx, sy + 22);
    }

    // Order slip parchment box
    const slipX = sheetX + 18;
    const slipY = sheetY + 162;
    const slipW = sheetW - 36;
    const slipH = 122;
    drawRoundedRect(ctx, slipX, slipY, slipW, slipH, 16, '#F4DFB4', '#9C6B39', 2.6);

    ctx.font = `900 12px ${getFontFamily()}`;
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText(s.sagaArchetypeNames[stage.archetype].toUpperCase(), LOGICAL_WIDTH * 0.5, slipY + 18);

    const activeOrders =
      stage.archetype === 'order_target'
        ? stage.orderTargets
        : stage.archetype === 'tour_boss'
          ? stage.bossPhases?.[0].targetOrder
          : undefined;

    if (activeOrders && activeOrders.length > 0) {
      const gap = 12;
      const itemW = Math.min(138, (slipW - 28 - gap * (activeOrders.length - 1)) / activeOrders.length);
      const startX =
        LOGICAL_WIDTH * 0.5 -
        (itemW * activeOrders.length + gap * (activeOrders.length - 1)) * 0.5;
      for (let i = 0; i < activeOrders.length; i += 1) {
        const entry = activeOrders[i];
        const ix = startX + i * (itemW + gap);
        const iy = slipY + 32;
        drawRoundedRect(ctx, ix, iy, itemW, 50, 12, '#FFF8E7', '#B4834D', 1.8);
        const sprite = assets.sprites[entry.entityId];
        if (isImgReady(sprite)) {
          ctx.drawImage(sprite as unknown as CanvasImageSource, ix + 8, iy + 7, 36, 36);
        }
        ctx.font = `900 15px ${getFontFamily()}`;
        ctx.fillStyle = '#3A1804';
        ctx.textAlign = 'left';
        ctx.fillText(`×${entry.count}`, ix + 48, iy + 22);
        ctx.font = `700 10px ${getFontFamily()}`;
        ctx.fillStyle = '#754721';
        ctx.fillText(s.snackNames[entry.entityId], ix + 48, iy + 36);
      }
    } else {
      let goalText = s.sagaGoalBoss;
      if (stage.archetype === 'score_rush') {
        goalText = formatTemplate(s.sagaGoalScore, { n: stage.scoreTarget ?? 0 });
      } else if (stage.archetype === 'zero_hazard') {
        goalText = formatTemplate(s.sagaGoalSnacks, {
          n: stage.snackTarget ?? 0,
          h: stage.maxHazardsAllowed ?? 0,
        });
      } else if (stage.archetype === 'combo_feast') {
        goalText = formatTemplate(s.sagaGoalCombos, { n: stage.comboTarget ?? 0 });
      } else if (stage.archetype === 'plate_mountain') {
        goalText = formatTemplate(s.sagaGoalPlate, { n: stage.plateTarget ?? 0 });
      } else if (stage.archetype === 'golden_harvest') {
        goalText = formatTemplate(s.sagaGoalGold, { n: stage.scoreTarget ?? 0 });
      } else if (stage.archetype === 'clean_plate') {
        goalText = formatTemplate(s.sagaGoalClean, {
          n: stage.scoreTarget ?? 0,
          c: stage.maxComedyAllowed ?? 0,
        });
      }
      drawOutlinedText(
        ctx,
        goalText,
        LOGICAL_WIDTH * 0.5,
        slipY + 58,
        `900 18px ${getFontFamily()}`,
        '#3A1804',
        '#FFFDF2',
        0,
      );
    }

    const timerTxt = stage.timeLimitSec > 0 ? `⏱ ${stage.timeLimitSec}s` : '∞';
    const hazardTxt =
      stage.allowedHazards.length === 0
        ? s.sagaSheetSafeHint
        : formatTemplate(s.sagaSheetHazardWarn, {
            items: stage.allowedHazards.map((h) => s.hazardNames[h]).join(', '),
          });
    ctx.font = `800 11px ${getFontFamily()}`;
    ctx.fillStyle = stage.allowedHazards.length === 0 ? '#15803D' : '#B91C1C';
    ctx.textAlign = 'center';
    ctx.fillText(`${timerTxt}   •   ${hazardTxt}`, LOGICAL_WIDTH * 0.5, slipY + 102);

    const activeBladeId = engine.getActiveBladeId();
    const bladeDef = getBladeDef(activeBladeId);
    const bladeRowY = slipY + slipH + 10;
    const bladeRect = { x: slipX, y: bladeRowY, w: slipW, h: 36 };
    drawRoundedRect(ctx, bladeRect.x, bladeRect.y, bladeRect.w, bladeRect.h, 12, '#EAD4AC', '#8C582B', 1.8);
    ctx.fillStyle = bladeDef.glowColor;
    ctx.beginPath();
    ctx.arc(bladeRect.x + 20, bladeRect.y + 18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 12px ${getFontFamily()}`;
    ctx.fillStyle = '#3A1804';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${s.sagaSheetBladeLabel} ${s.bladeNames[activeBladeId]}`,
      bladeRect.x + 36,
      bladeRect.y + 19,
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#B45309';
    ctx.fillText(s.sagaSheetChangeBlade, bladeRect.x + bladeRect.w - 12, bladeRect.y + 19);
    registry.add('open_shop', bladeRect);

    let startY = bladeRowY + 46;
    if (showMercy) {
      const isFree = failStreak >= 3;
      const mercyId = isFree ? 'saga_start_mercy_free' : 'saga_start_mercy_ad';
      const mercyRect = { x: slipX, y: startY, w: slipW, h: 48 };
      drawButton(
        ctx,
        mercyRect,
        isFree ? s.mercyBoostFreeBtn : s.mercyBoostAdBtn,
        {
          theme: 'gold',
          subLabel: s.mercyBoostSub,
          fontSize: 15,
          radius: 13,
          pressed: pressedId === mercyId,
        },
      );
      registry.add(mercyId, mercyRect);
      startY += 56;
    }

    const startRect = { x: slipX, y: startY, w: slipW, h: 66 };
    drawButton(ctx, startRect, `▶ ${s.sagaSheetStart}`, {
      theme: 'emerald',
      fontSize: 22,
      pressed: pressedId === 'saga_start_stage',
    });
    registry.add('saga_start_stage', startRect);

    ctx.restore();
  }

  public render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    safeTop: number,
    safeBottom: number,
    capsuleRight: number,
    capsuleBottom: number,
    t: number,
    hasCapsule: boolean,
    bleed: LogicalViewportBounds = {
      left: 0,
      top: 0,
      right: LOGICAL_WIDTH,
      bottom: LOGICAL_HEIGHT,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
    },
    viewSafeTop = bleed.top + safeTop,
    viewSafeBottom = bleed.bottom - safeBottom,
  ): void {
    const difficulty = engine.sagaDifficulty;
    const activeTabId: SagaProvinceTabId = engine.sagaActiveTab;
    const isPlayableTab =
      activeTabId === 'bdg' ||
      activeTabId === 'jbr' ||
      activeTabId === 'jtg' ||
      activeTabId === 'jtm';
    const regionId: RegionId = engine.save.saga.activeRegion;
    this.ensureRegionAndDifficulty(regionId, difficulty);
    const region = SAGA_REGIONS[regionId];
    const normalCount = getNormalStageCount(regionId);
    const stageOffset = difficulty === 'pedas' ? normalCount : 0;
    const layout = getSagaMapLayout(regionId, difficulty);
    const progress = engine.getSagaProgress();
    const regionUnlocked = isRegionUnlocked(engine.save, regionId);
    const isTabUnlocked = (tabId: SagaProvinceTabId): boolean => {
      if (tabId === 'bdg') return true;
      if (tabId === 'jbr') return isRegionUnlocked(engine.save, 'jabar');
      if (tabId === 'jtg') return isRegionUnlocked(engine.save, 'jateng');
      if (tabId === 'jtm') return isRegionUnlocked(engine.save, 'jatim');
      return false;
    };
    const isTabTasting = (tabId: SagaProvinceTabId): boolean => {
      if (tabId === 'jbr') return !isRegionUnlocked(engine.save, 'jabar') && hasJbrTastingTicket(engine.save);
      if (tabId === 'jtg') return !isRegionUnlocked(engine.save, 'jateng') && hasJtgTastingTicket(engine.save);
      if (tabId === 'jtm') return !isRegionUnlocked(engine.save, 'jatim') && hasJtmTastingTicket(engine.save);
      return false;
    };
    const tastingAvailable =
      regionId !== 'bandung' &&
      !regionUnlocked &&
      ((regionId === 'jabar' && hasJbrTastingTicket(engine.save)) ||
        (regionId === 'jateng' && hasJtgTastingTicket(engine.save)) ||
        (regionId === 'jatim' && hasJtmTastingTicket(engine.save)));
    const isRegionLocked = regionId !== 'bandung' && !regionUnlocked;
    const lockedBannerText =
      regionId === 'jateng'
        ? tastingAvailable
          ? s.jtgTastingBanner
          : s.jtgLockedBanner
        : regionId === 'jatim'
          ? tastingAvailable
            ? s.jtmTastingBanner
            : s.jtmLockedBanner
          : tastingAvailable
            ? s.jbrTastingBanner
            : s.jbrLockedBanner;
    const pedasOpen = isPedasUnlocked(progress, regionId);
    const totalStars = getTotalSagaStars(progress);
    const maxDisplayStars = pedasOpen ? region.maxStars : normalCount * 3;
    const activeTabDef = getSagaProvinceTab(activeTabId);
    const scrollY = engine.sagaScrollY;
    const uiAtlas = assets.icons.uiAtlas;

    const topY = viewSafeTop + 8;
    const pageTop = Math.max(topY + 46, hasCapsule ? capsuleBottom + 4 : topY + 46);
    const dockTop = viewSafeBottom - 74;
    const pageBottom = dockTop - 10;
    const headerFloorY = pageTop + 66;
    const ribbonY = headerFloorY + 2;
    const ribbonH = 32;
    const mapClipTop = isPlayableTab ? ribbonY + ribbonH + 4 : headerFloorY - 2;
    const mapOriginY = Math.round(
      SAGA_VIEWPORT_TOP + (mapClipTop + pageBottom - (168 + 864)) * 0.5,
    );

    // 1. Rustic Gerobak Wood Plank Desk behind the open scrapbook (full-bleed!)
    drawWoodDesk(ctx, bleed);

    // 2. Inactive Right-Edge Province Divider Tabs (tucked behind paper right edge)
    const tabW = 50;
    const tabH = 72;
    const tabGap = 8;
    const tabStartY = Math.max(pageTop + 28, hasCapsule ? capsuleBottom + 20 : pageTop + 28);
    const tabX = SAGA_PAPER_RIGHT - 4;
    for (let i = 0; i < SAGA_PROVINCE_TABS.length; i += 1) {
      const tab = SAGA_PROVINCE_TABS[i];
      if (tab.id === activeTabId) continue;
      const ty = tabStartY + i * (tabH + tabGap);
      this.drawProvinceTab(
        ctx,
        tab,
        tabX,
        ty,
        tabW,
        tabH,
        false,
        pressedId === `saga_tab_${tab.id}`,
        uiAtlas,
        isTabUnlocked(tab.id),
        isTabTasting(tab.id),
      );
    }

    // 3. Leather Book Cover Rim + Stacked Cream Page Edges (bled off-canvas on left)
    drawRoundedRect(ctx, -16, pageTop - 6, SAGA_PAPER_RIGHT + 26, pageBottom - pageTop + 14, 18, '#3B1E0D', '#211005', 2);
    // Subtle stacked lower/right page leaves
    drawRoundedRect(ctx, -16, pageTop + 2, SAGA_PAPER_RIGHT + 21, pageBottom - pageTop + 4, 15, '#D7C29E', '#8E6A45', 1.2);
    drawRoundedRect(ctx, -16, pageTop + 1, SAGA_PAPER_RIGHT + 18, pageBottom - pageTop + 2, 14, '#EDE0C2', '#A67C52', 1.2);
    // Main open cream notebook sheet
    const paperBaseColor =
      difficulty === 'pedas' && isPlayableTab
        ? '#FBE2C6'
        : regionId === 'jateng' && isPlayableTab
          ? '#F2F6F2'
          : regionId === 'jatim' && isPlayableTab
            ? '#F3F6E9'
            : '#FBF2DC';
    drawRoundedRect(
      ctx,
      -16,
      pageTop,
      SAGA_PAPER_RIGHT + 16,
      pageBottom - pageTop,
      14,
      paperBaseColor,
      '#9C7248',
      1.8,
    );

    // 4. Interior Content: Playable Scrapbook (Bandung / West / Central / East Java) OR Coming Soon Province Page
    if (isPlayableTab) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(SAGA_PAPER_LEFT + 2, mapClipTop, PAPER_W - 4, pageBottom - mapClipTop - 2);
      ctx.clip();

      // Continuous ruled horizontal lines & double margin so tall 20:9 screens never show blank gaps past tile ends
      ctx.strokeStyle =
        regionId === 'jateng'
          ? 'rgba(79, 146, 159, 0.16)'
          : regionId === 'jatim'
            ? 'rgba(92, 132, 82, 0.16)'
            : 'rgba(154, 118, 78, 0.16)';
      ctx.lineWidth = 1;
      const bgLineStart = Math.floor((mapClipTop - mapOriginY + scrollY) / LINE_SPACING) * LINE_SPACING;
      for (let wy = bgLineStart; wy <= pageBottom - mapOriginY + scrollY + LINE_SPACING; wy += LINE_SPACING) {
        const ly = mapOriginY + wy - scrollY + 0.5;
        if (ly >= mapClipTop - 2 && ly <= pageBottom + 2) {
          ctx.beginPath();
          ctx.moveTo(SAGA_PAPER_LEFT, ly);
          ctx.lineTo(SAGA_PAPER_RIGHT, ly);
          ctx.stroke();
        }
      }
      ctx.strokeStyle =
        regionId === 'jateng'
          ? 'rgba(47, 100, 112, 0.28)'
          : regionId === 'jatim'
            ? 'rgba(62, 104, 54, 0.26)'
            : regionId === 'jabar'
              ? 'rgba(184, 82, 52, 0.24)'
              : 'rgba(182, 78, 56, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(SAGA_PAPER_LEFT + 28.5, mapClipTop);
      ctx.lineTo(SAGA_PAPER_LEFT + 28.5, pageBottom);
      ctx.moveTo(SAGA_PAPER_LEFT + 32.5, mapClipTop);
      ctx.lineTo(SAGA_PAPER_LEFT + 32.5, pageBottom);
      ctx.stroke();

      // Cached aged ruled paper tiles (464 × 512 ring buffer)
      const firstTile = Math.max(0, Math.floor((scrollY + mapClipTop - mapOriginY) / TILE_HEIGHT));
      const lastTile = Math.min(
        Math.ceil(layout.totalHeight / TILE_HEIGHT),
        Math.floor((scrollY + pageBottom - mapOriginY) / TILE_HEIGHT),
      );
      for (let tileIdx = firstTile; tileIdx <= lastTile; tileIdx += 1) {
        const worldTopY = tileIdx * TILE_HEIGHT;
        const drawY = Math.round(mapOriginY + (worldTopY - scrollY));
        const slot = this.getOrBakeTile(layout, tileIdx);
        if (slot) {
          ctx.drawImage(slot.canvas as unknown as CanvasImageSource, SAGA_PAPER_LEFT, drawY);
        } else {
          ctx.save();
          ctx.translate(SAGA_PAPER_LEFT, drawY);
          this.drawTerrainBand(ctx, layout, worldTopY, TILE_HEIGHT);
          ctx.restore();
        }
      }

      // Route ink highlight along unlocked route segments
      const unlockedCount = isRegionLocked
        ? tastingAvailable
          ? 1
          : 0
        : Math.max(0, Math.min(layout.nodes.length, progress.highestUnlocked - stageOffset));
      if (unlockedCount > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle =
          difficulty === 'pedas'
            ? 'rgba(200, 40, 32, 0.34)'
            : regionId === 'jateng'
              ? 'rgba(47, 100, 112, 0.34)'
              : regionId === 'jatim'
                ? 'rgba(62, 104, 54, 0.34)'
                : regionId === 'jabar'
                  ? 'rgba(194, 81, 45, 0.34)'
                  : 'rgba(217, 119, 6, 0.34)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        for (let i = 0; i < unlockedCount; i += 1) {
          const a = layout.nodes[i];
          const ay = mapOriginY + (a.worldY - scrollY);
          if (i === 0) ctx.moveTo(a.x, ay);
          else {
            const prev = layout.nodes[i - 1];
            const py = mapOriginY + (prev.worldY - scrollY);
            const midY = (py + ay) * 0.5;
            ctx.bezierCurveTo(prev.x, midY, a.x, midY, a.x, ay);
          }
        }
        ctx.stroke();

        ctx.strokeStyle =
          difficulty === 'pedas'
            ? '#C82820'
            : regionId === 'jateng'
              ? '#2F6470'
              : regionId === 'jatim'
                ? '#3E6836'
                : regionId === 'jabar'
                  ? '#C2512D'
                  : '#C86D12';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Taped Vintage Landmark Postcards (batik washi tape + brass paperclip)
      for (let c = 0; c < layout.postcards.length; c += 1) {
        const pc = layout.postcards[c];
        const screenY = mapOriginY + (pc.worldY - scrollY);
        if (screenY > pageBottom + 44 || screenY + pc.h < mapClipTop - 44) continue;
        const chapter = region.chapters[pc.chapterIndex];
        const unlocked =
          regionUnlocked && progress.highestUnlocked >= chapter.stageIds[0] + stageOffset;
        const kraftDim = isRegionLocked && pc.chapterIndex >= 1;
        this.drawPostcard(ctx, pc, chapter, assets, screenY, unlocked, s, kraftDim);
      }

      // Hand-inked Wooden Star Vault Chests
      for (let v = 0; v < layout.vaults.length; v += 1) {
        const vault = layout.vaults[v];
        const screenY = mapOriginY + (vault.worldY - scrollY);
        if (screenY > pageBottom + 60 || screenY < mapClipTop - 60) continue;
        const anchorY = mapOriginY + (vault.anchorY - scrollY);
        const claimed = progress.claimedVaults.includes(vault.starsRequired);
        this.drawVaultChest(ctx, vault, screenY, anchorY, totalStars, claimed, t, s, uiAtlas);
        if (engine.sagaSelectedStageId === null) {
          registry.add(`saga_vault_${vault.starsRequired}`, {
            x: vault.x - 36,
            y: screenY - 32,
            w: 72,
            h: 72,
          });
        }
      }

      // Wax-Seal & Passport-Stamp Nodes
      const activeId = getNextUnfinishedStageId(progress, difficulty, regionId);
      for (let i = 0; i < layout.nodes.length; i += 1) {
        const node = layout.nodes[i];
        const screenY = mapOriginY + (node.worldY - scrollY);
        if (screenY > pageBottom + 90 || screenY < mapClipTop - 90) continue;
        const stage = getSagaStage(node.stageId, regionId);
        const chapter = getSagaChapter(stage.chapterIndex, stage.regionId);
        const stars = progress.stars[String(node.stageId)] ?? 0;
        const isTastingNode = tastingAvailable && node.stageId === 1;
        const isLocked = isRegionLocked ? !isTastingNode : node.stageId > progress.highestUnlocked;
        const isActive = isRegionLocked ? isTastingNode : node.stageId === activeId;
        const shakeX =
          engine.sagaLockedShakeStageId === node.stageId && engine.sagaLockedShakeTimer > 0
            ? Math.sin(engine.sagaLockedShakeTimer * 48) * 7
            : 0;

        this.drawNode(ctx, node, screenY, stage, stars, isActive, isLocked, shakeX, t, s, chapter, uiAtlas);

        if (isTastingNode) {
          ctx.save();
          const pillW = 94;
          const pillH = 20;
          const px = node.x + shakeX - pillW * 0.5;
          const py = screenY + 38;
          drawRoundedRect(ctx, px, py, pillW, pillH, 10, '#F59E0B', '#4A1D06', 1.8);
          ctx.font = fontSpec(900, 9.5);
          ctx.fillStyle = '#3A1804';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.jbrTastingBadge, node.x + shakeX, py + pillH * 0.5 + 0.5);
          ctx.restore();
        }

        if (engine.sagaSelectedStageId === null) {
          const hitHalf = node.isBoss ? 46 : 36;
          const clampedTop = Math.max(mapClipTop, screenY - hitHalf);
          const clampedBottom = Math.min(pageBottom, screenY + hitHalf);
          if (clampedBottom > clampedTop + 4) {
            registry.add(`saga_node_${node.stageId}`, {
              x: node.x - hitHalf,
              y: clampedTop,
              w: hitHalf * 2,
              h: clampedBottom - clampedTop,
            });
          }
        }
      }

      // Compact warm parchment status banner pinned inside top of locked regional map
      if (isRegionLocked) {
        const bx = SAGA_PAPER_LEFT + 12;
        const by = mapClipTop + 6;
        const bw = PAPER_W - 24;
        const bh = 30;
        drawRoundedRect(
          ctx,
          bx,
          by,
          bw,
          bh,
          10,
          tastingAvailable ? '#FFF2C6' : '#EFE2C8',
          tastingAvailable ? '#D97706' : '#8F6F49',
          1.8,
        );
        drawAutoFitOutlinedText(
          ctx,
          lockedBannerText,
          bx + bw * 0.5,
          by + bh * 0.5 + 0.5,
          bw - 18,
          11,
          9,
          900,
          tastingAvailable ? '#78350F' : '#5C3D24',
          '#FFFDF2',
          0,
        );
      }

      ctx.restore();
    } else {
      const contentTop = pageTop + 66;
      this.drawComingSoonPage(ctx, activeTabDef, contentTop - 2, pageBottom - 2, s, registry, pressedId, t);
    }

    // 5. Left Book Spine Binding Gutter Shadow & Stitched Binding Knots
    ctx.save();
    // Facing left page strip
    ctx.fillStyle = '#F2E5C6';
    ctx.fillRect(0, pageTop + 1, SAGA_PAPER_LEFT, pageBottom - pageTop - 2);
    // Faint ruled lines on narrow left facing page
    ctx.strokeStyle = 'rgba(154, 118, 78, 0.18)';
    ctx.lineWidth = 1;
    for (let gy = pageTop + 26; gy < pageBottom; gy += LINE_SPACING) {
      ctx.beginPath();
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(SAGA_PAPER_LEFT - 2, gy + 0.5);
      ctx.stroke();
    }
    // Book gutter crease shadow
    const gutter = ctx.createLinearGradient(SAGA_PAPER_LEFT - 8, 0, SAGA_PAPER_LEFT + 14, 0);
    gutter.addColorStop(0, 'rgba(62, 30, 12, 0.28)');
    gutter.addColorStop(0.38, 'rgba(62, 30, 12, 0.16)');
    gutter.addColorStop(1, 'rgba(62, 30, 12, 0)');
    ctx.fillStyle = gutter;
    ctx.fillRect(SAGA_PAPER_LEFT - 8, pageTop + 1, 22, pageBottom - pageTop - 2);

    // Dark brown vertical stitch seam line + 4 twine knots
    ctx.strokeStyle = '#6E4223';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(SAGA_PAPER_LEFT - 1, pageTop + 12);
    ctx.lineTo(SAGA_PAPER_LEFT - 1, pageBottom - 12);
    ctx.stroke();

    const knotCount = 4;
    for (let k = 0; k < knotCount; k += 1) {
      const ky = pageTop + 88 + ((pageBottom - pageTop - 176) * k) / Math.max(1, knotCount - 1);
      ctx.fillStyle = '#3B1D0A';
      ctx.beginPath();
      ctx.ellipse(SAGA_PAPER_LEFT - 1, ky, 4.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C69F6E';
      ctx.beginPath();
      ctx.ellipse(SAGA_PAPER_LEFT - 1, ky - 0.5, 3, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Active Right-Edge Province Tab (drawn OVER paper edge for physical divider overlap!)
    const activeTabIdx = SAGA_PROVINCE_TABS.findIndex((tb) => tb.id === activeTabId);
    if (activeTabIdx >= 0) {
      const ty = tabStartY + activeTabIdx * (tabH + tabGap);
      this.drawProvinceTab(
        ctx,
        activeTabDef,
        tabX,
        ty,
        tabW,
        tabH,
        true,
        pressedId === `saga_tab_${activeTabId}`,
        uiAtlas,
        isTabUnlocked(activeTabId),
        isTabTasting(activeTabId),
      );
    }
    // Register hit targets for all 5 right-edge province tabs
    if (engine.sagaSelectedStageId === null) {
      for (let i = 0; i < SAGA_PROVINCE_TABS.length; i += 1) {
        const tab = SAGA_PROVINCE_TABS[i];
        const ty = tabStartY + i * (tabH + tabGap);
        registry.add(`saga_tab_${tab.id}`, { x: tabX, y: ty, w: tabW + 8, h: tabH });
      }
    }

    // 7. In-Book Sundanese Restaurant Menu Chapter Header
    const headerH = headerFloorY - pageTop - 1;
    // Soft solid cream paper strip over top margin so scrolling nodes tuck underneath cleanly
    ctx.save();
    roundedRectPath(
      ctx,
      SAGA_PAPER_LEFT + 1,
      pageTop + 1,
      PAPER_W - 2,
      isPlayableTab ? headerH + ribbonH + 6 : headerH,
      12,
    );
    ctx.fillStyle = paperBaseColor;
    ctx.fill();
    // Decorative top & bottom crimson double menu dividers
    const chIdx = engine.getCurrentSagaChapterIndex();
    const curCh = getSagaChapter(chIdx, regionId);
    const chStars = getChapterStars(progress, chIdx, regionId, difficulty);

    drawMenuDivider(ctx, SAGA_PAPER_CENTER, pageTop + 8, 162, true);
    drawMenuDivider(ctx, SAGA_PAPER_CENTER, pageTop + headerH - 6, 174, true);

    if (isPlayableTab) {
      const prevRect = { x: SAGA_PAPER_LEFT + 12, y: pageTop + 17, w: 32, h: 30 };
      const prevDisabled = chIdx <= 0;
      const prevPressed = pressedId === 'saga_prev_chapter';
      drawButton(ctx, prevRect, '', {
        theme: 'wood',
        fontSize: 18,
        radius: 9,
        pressed: prevPressed,
        disabled: prevDisabled,
      });
      ctx.strokeStyle = prevDisabled ? 'rgba(230,236,245,0.55)' : '#FFF3DA';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(prevRect.x + 19, prevRect.y + (prevPressed ? 10 : 9));
      ctx.lineTo(prevRect.x + 12, prevRect.y + (prevPressed ? 16 : 14.5));
      ctx.lineTo(prevRect.x + 19, prevRect.y + (prevPressed ? 21 : 20));
      ctx.stroke();
      if (!prevDisabled) registry.add('saga_prev_chapter', prevRect);

      const nextRect = { x: SAGA_PAPER_RIGHT - 44, y: pageTop + 17, w: 32, h: 30 };
      const nextDisabled = chIdx >= region.chapters.length - 1;
      const nextPressed = pressedId === 'saga_next_chapter';
      drawButton(ctx, nextRect, '', {
        theme: 'wood',
        fontSize: 18,
        radius: 9,
        pressed: nextPressed,
        disabled: nextDisabled,
      });
      ctx.strokeStyle = nextDisabled ? 'rgba(230,236,245,0.55)' : '#FFF3DA';
      ctx.beginPath();
      ctx.moveTo(nextRect.x + 13, nextRect.y + (nextPressed ? 10 : 9));
      ctx.lineTo(nextRect.x + 20, nextRect.y + (nextPressed ? 16 : 14.5));
      ctx.lineTo(nextRect.x + 13, nextRect.y + (nextPressed ? 21 : 20));
      ctx.stroke();
      if (!nextDisabled) registry.add('saga_next_chapter', nextRect);

      const chTitle = s.localeCode === 'ID' ? curCh.nameId : curCh.nameEn;
      const pedasTag = difficulty === 'pedas' ? ` · ${s.sagaPedasHeaderTag}` : '';
      drawAutoFitOutlinedText(
        ctx,
        `${s.sagaChapterPrefix} ${chIdx + 1} · ${chTitle.toUpperCase()}${pedasTag}`,
        SAGA_PAPER_CENTER,
        pageTop + 26,
        PAPER_W - 104,
        15.5,
        11,
        900,
        difficulty === 'pedas'
          ? '#B91C1C'
          : regionId === 'jateng'
            ? '#1F4E5A'
            : regionId === 'jatim'
              ? '#2D5428'
              : regionId === 'jabar'
                ? '#8A321B'
                : '#7E2318',
        '#FFFDF2',
        0,
      );
      ctx.font = fontSpec(800, 10.5);
      ctx.fillStyle =
        difficulty === 'pedas'
          ? '#9A3412'
          : regionId === 'jateng'
            ? '#2F6470'
            : regionId === 'jatim'
              ? '#3E6836'
              : regionId === 'jabar'
                ? '#9A4A2E'
                : '#9C5E22';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `★ ${chStars}/15   •   ${s.localeCode === 'ID' ? curCh.subtitleId : curCh.subtitleEn}`,
        SAGA_PAPER_CENTER,
        pageTop + 43,
      );

      // Bookmark Ribbon Strip: [ NORMAL | PEDAS ] + [ HARIAN ] + [ SHIFT ]
      const segX = SAGA_PAPER_LEFT + 10;
      const segW = 192;
      drawRoundedRect(ctx, segX, ribbonY, segW, ribbonH, 10, '#E8D4AE', '#7C4F28', 1.8);

      const normalRect = { x: segX + 2, y: ribbonY + 2, w: 92, h: ribbonH - 4 };
      const pedasRect = { x: segX + 94, y: ribbonY + 2, w: 96, h: ribbonH - 4 };

      drawRoundedRect(
        ctx,
        normalRect.x,
        normalRect.y,
        normalRect.w,
        normalRect.h,
        8,
        difficulty === 'normal' ? '#6E3B1B' : 'rgba(0,0,0,0)',
      );
      ctx.font = fontSpec(900, 10.5);
      ctx.fillStyle = difficulty === 'normal' ? '#FFF4D8' : '#6B4625';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.sagaDiffNormal, normalRect.x + normalRect.w * 0.5, normalRect.y + normalRect.h * 0.5 + 0.5);

      drawRoundedRect(
        ctx,
        pedasRect.x,
        pedasRect.y,
        pedasRect.w,
        pedasRect.h,
        8,
        difficulty === 'pedas' ? '#C82820' : 'rgba(0,0,0,0)',
      );
      ctx.fillStyle =
        difficulty === 'pedas' ? '#FFF7E6' : pedasOpen ? '#991B1B' : '#7D6349';
      ctx.fillText(
        s.sagaDiffPedas,
        pedasRect.x + pedasRect.w * 0.5 - (pedasOpen ? 0 : 7),
        pedasRect.y + pedasRect.h * 0.5 + 0.5,
      );
      if (!pedasOpen) {
        drawMiniPadlock(
          ctx,
          pedasRect.x + pedasRect.w - 16,
          pedasRect.y + pedasRect.h * 0.5,
          0.56,
          '#E7AE37',
          '#4A2A11',
          uiAtlas,
        );
      }
      if (engine.sagaSelectedStageId === null) {
        registry.add('saga_diff_normal', normalRect);
        registry.add('saga_diff_pedas', pedasRect);
      }

      const dc = engine.save.dailyChallenge;
      const dcRect = { x: SAGA_PAPER_LEFT + 208, y: ribbonY, w: 136, h: ribbonH };
      drawButton(
        ctx,
        dcRect,
        dc.todayCleared ? `✓ ${s.dailyHubButton}` : s.dailyHubButton,
        {
          theme: dc.todayCleared ? 'emerald' : 'gold',
          fontSize: 10.5,
          radius: 10,
          pressed: pressedId === 'open_daily_challenge',
          rightInset: dc.streak > 0 ? 34 : 0,
        },
      );
      if (dc.streak > 0) {
        drawRoundedRect(
          ctx,
          dcRect.x + dcRect.w - 34,
          dcRect.y + 6,
          29,
          19,
          8,
          '#B91C1C',
          '#FDE68A',
          1.2,
        );
        ctx.font = fontSpec(900, 9);
        ctx.fillStyle = '#FFF9DC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`★${dc.streak}`, dcRect.x + dcRect.w - 19.5, dcRect.y + 16);
      }
      const shiftRect = { x: SAGA_PAPER_LEFT + 350, y: ribbonY, w: 104, h: ribbonH };
      drawButton(ctx, shiftRect, s.shiftMalamShort, {
        theme: 'crimson',
        fontSize: 10.5,
        radius: 10,
        pressed: pressedId === 'saga_shift_malam',
      });
      if (engine.sagaSelectedStageId === null) {
        registry.add('open_daily_challenge', dcRect);
        registry.add('saga_shift_malam', shiftRect);
      }
    } else {
      const regionName = s.localeCode === 'ID' ? activeTabDef.nameId : activeTabDef.nameEn;
      ctx.font = fontSpec(900, 16.5);
      ctx.fillStyle = '#7E2318';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${s.sagaPassportTitle} · ${regionName.toUpperCase()}`, SAGA_PAPER_CENTER, pageTop + 34);
    }
    ctx.restore();

    // 8. Rustic Wooden Top HUD Bar (strictly clear of TikTok capsule on right!)
    const backRect = { x: 14, y: topY, w: 46, h: 40 };
    const backPressed = pressedId === 'saga_close';
    drawButton(ctx, backRect, '', {
      theme: 'wood',
      fontSize: 20,
      radius: 12,
      pressed: backPressed,
    });
    ctx.save();
    ctx.strokeStyle = '#FFF3DA';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const bax = backRect.x + backRect.w * 0.5;
    const bay = backRect.y + (backPressed ? 20 : 18);
    ctx.beginPath();
    ctx.moveTo(bax + 8, bay);
    ctx.lineTo(bax - 7, bay);
    ctx.moveTo(bax - 1, bay - 6);
    ctx.lineTo(bax - 7, bay);
    ctx.lineTo(bax - 1, bay + 6);
    ctx.stroke();
    ctx.restore();
    registry.add('saga_close', backRect);

    const maxHeaderX = hasCapsule ? capsuleRight - 8 : LOGICAL_WIDTH - 14;
    const starPillX = 68;
    const starPillW = Math.min(122, Math.max(94, maxHeaderX - starPillX - 146));
    drawRoundedRect(ctx, starPillX, topY + 2, starPillW, 38, 12, 'rgba(30, 14, 5, 0.35)');
    drawRoundedRect(ctx, starPillX, topY, starPillW, 38, 12, '#734121', '#2B1306', 2.2);
    drawRoundedRect(ctx, starPillX + 2, topY + 2, starPillW - 4, 15, 9, 'rgba(255, 224, 178, 0.14)');
    if (!drawAtlasIcon(ctx, uiAtlas, 'star_full', starPillX + 18, topY + 19, 20)) {
      drawStarPath(ctx, starPillX + 18, topY + 19, 5, 8.5, 4);
      ctx.fillStyle = '#FCD34D';
      ctx.fill();
    }
    drawOutlinedText(
      ctx,
      `${totalStars}/${maxDisplayStars}`,
      starPillX + 33,
      topY + 20,
      fontSpec(900, 13.5),
      '#FFF5C0',
      '#1C0B02',
      2.4,
      'left',
    );

    const coinX = starPillX + starPillW + 6;
    const jumpW = isPlayableTab ? 40 : 0;
    const coinW = Math.max(82, maxHeaderX - coinX - (jumpW > 0 ? jumpW + 6 : 0));
    drawRoundedRect(ctx, coinX, topY + 2, coinW, 38, 12, 'rgba(30, 14, 5, 0.35)');
    drawRoundedRect(ctx, coinX, topY, coinW, 38, 12, '#734121', '#2B1306', 2.2);
    drawRoundedRect(ctx, coinX + 2, topY + 2, coinW - 4, 15, 9, 'rgba(255, 224, 178, 0.14)');
    if (isImgReady(assets.icons.koin)) {
      ctx.drawImage(assets.icons.koin as unknown as CanvasImageSource, coinX + 8, topY + 8, 22, 22);
    }
    drawOutlinedText(
      ctx,
      String(engine.save.coins),
      coinX + 35,
      topY + 20,
      fontSpec(900, 14),
      '#FFE98A',
      '#1C0B02',
      2.4,
      'left',
    );

    if (isPlayableTab) {
      const jumpRect = { x: coinX + coinW + 6, y: topY, w: jumpW, h: 38 };
      const jumpPressed = pressedId === 'saga_jump_active';
      drawButton(ctx, jumpRect, '', {
        theme: 'gold',
        fontSize: 18,
        radius: 12,
        pressed: jumpPressed,
      });
      ctx.save();
      const jx = jumpRect.x + jumpRect.w * 0.5;
      const jy = jumpRect.y + (jumpPressed ? 19 : 17);
      if (!drawAtlasIcon(ctx, uiAtlas, 'compass', jx, jy, 24)) {
        ctx.strokeStyle = '#3A1804';
        ctx.fillStyle = '#3A1804';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(jx, jy, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(jx, jy, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(jx, jy - 10); ctx.lineTo(jx, jy - 7);
        ctx.moveTo(jx, jy + 7); ctx.lineTo(jx, jy + 10);
        ctx.moveTo(jx - 10, jy); ctx.lineTo(jx - 7, jy);
        ctx.moveTo(jx + 7, jy); ctx.lineTo(jx + 10, jy);
        ctx.stroke();
      }
      ctx.restore();
      registry.add('saga_jump_active', jumpRect);
    }

    // 9. Rustic Bottom Wooden Dock (full-bleed horizontally & downward!)
    const activeId = getNextUnfinishedStageId(progress, difficulty, regionId);
    ctx.fillStyle = 'rgba(28, 12, 4, 0.88)';
    ctx.fillRect(bleed.left, dockTop - 6, bleed.width, bleed.bottom - dockTop + 6);
    ctx.fillStyle = '#8F5B32';
    ctx.fillRect(bleed.left, dockTop - 6, bleed.width, 2.5);

    const shopRect = { x: 16, y: dockTop + 4, w: 98, h: 54 };
    const shopPressed = pressedId === 'open_shop';
    drawButton(ctx, shopRect, '', {
      theme: 'wood',
      fontSize: 13,
      radius: 13,
      pressed: shopPressed,
    });
    // Painted warung atlas icon (vector fallback) + label
    ctx.save();
    const syOff = shopPressed ? 2 : 0;
    if (!drawAtlasIcon(ctx, uiAtlas, 'warung', shopRect.x + 21, shopRect.y + 25 + syOff, 24)) {
      ctx.fillStyle = '#FCD34D';
      ctx.fillRect(shopRect.x + 12, shopRect.y + 17 + syOff, 18, 6);
      ctx.fillStyle = '#FFF3DA';
      ctx.fillRect(shopRect.x + 14, shopRect.y + 23 + syOff, 14, 11);
      ctx.fillStyle = '#6E3B1B';
      ctx.fillRect(shopRect.x + 18, shopRect.y + 26 + syOff, 6, 8);
    }
    ctx.font = fontSpec(900, 12.5);
    ctx.fillStyle = '#FFF3DA';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.shopTitle.split(' ')[0], shopRect.x + 36, shopRect.y + 26 + syOff, 54);
    ctx.restore();
    registry.add('open_shop', shopRect);

    const dailyRect = { x: 122, y: dockTop + 4, w: 96, h: 54 };
    const dailyPressed = pressedId === 'open_daily_missions';
    drawButton(ctx, dailyRect, '', {
      theme: 'cream',
      fontSize: 13,
      radius: 13,
      pressed: dailyPressed,
    });
    // Painted daily clipboard atlas icon (vector fallback) + HARIAN/DAILY label
    ctx.save();
    const dyOff = dailyPressed ? 2 : 0;
    if (!drawAtlasIcon(ctx, uiAtlas, 'daily_clipboard', dailyRect.x + 21, dailyRect.y + 25 + dyOff, 24)) {
      drawRoundedRect(ctx, dailyRect.x + 12, dailyRect.y + 16 + dyOff, 16, 20, 3, '#FFF8E7', '#5C3216', 1.8);
      ctx.strokeStyle = '#9C5E22';
      ctx.lineWidth = 1.6;
      for (let li = 0; li < 3; li += 1) {
        const ly = dailyRect.y + 21 + li * 5 + dyOff;
        ctx.beginPath();
        ctx.moveTo(dailyRect.x + 15, ly);
        ctx.lineTo(dailyRect.x + 25, ly);
        ctx.stroke();
      }
    }
    const dailyLabel = s.dailyHubButton;
    ctx.font = fontSpec(900, dailyLabel.length >= 7 ? 11 : 12.5);
    ctx.fillStyle = '#3A1E0A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(dailyLabel, dailyRect.x + 35, dailyRect.y + 26 + dyOff, 54);
    ctx.restore();
    registry.add('open_daily_missions', dailyRect);

    const claimableDaily = countAllDailyHubBadges(engine.save);
    if (claimableDaily > 0) {
      ctx.save();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(dailyRect.x + dailyRect.w - 8, dailyRect.y + 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DC';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = fontSpec(900, 11);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(claimableDaily), dailyRect.x + dailyRect.w - 8, dailyRect.y + 8.5);
      ctx.restore();
    }

    const playLabel = isRegionLocked
      ? tastingAvailable
        ? s.jbrTastingPlayBtn
        : formatTemplate(s.sagaContinueStage, { n: 1 })
      : `${formatTemplate(s.sagaContinueStage, { n: activeId })} ▶`;
    const playTheme = isRegionLocked
      ? tastingAvailable
        ? 'gold'
        : 'slate'
      : difficulty === 'pedas'
        ? 'crimson'
        : 'emerald';
    const playRect = { x: 226, y: dockTop + 4, w: LOGICAL_WIDTH - 242, h: 54 };
    drawButton(ctx, playRect, playLabel, {
      theme: playTheme,
      fontSize: 16,
      radius: 14,
      pressed: pressedId === 'saga_quick_play',
    });
    registry.add('saga_quick_play', playRect);

    // 10. Pre-Level Bottom Sheet ("Kertas Pesanan") when a stage node is selected
    if (engine.sagaSelectedStageId !== null) {
      const stage = getSagaStage(engine.sagaSelectedStageId, regionId);
      this.drawOrderSheet(ctx, engine, assets, s, stage, registry, pressedId, viewSafeBottom, bleed);
    }

    // 11. Travel-Stamp Loader Overlay (TikTok subpackages loading)
    if (engine.subpackageLoading !== null) {
      const subId = engine.subpackageLoading;
      const subRegionName =
        subId === 'jtg' ? 'Jawa Tengah' : subId === 'jtm' ? 'Jawa Timur' : 'Jawa Barat';
      const stampCode = subId.toUpperCase();
      const stampCol = subId === 'jtg' ? '#2F6470' : subId === 'jtm' ? '#3E6836' : '#C2512D';
      ctx.save();
      ctx.fillStyle = 'rgba(20, 10, 4, 0.72)';
      ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
      const cw = 340;
      const ch = 176;
      const cx = (LOGICAL_WIDTH - cw) * 0.5;
      const cy = (LOGICAL_HEIGHT - ch) * 0.5;
      drawRoundedRect(ctx, cx, cy, cw, ch, 20, '#FCF2DA', stampCol, 3.5);
      // Tilted circular stamp
      ctx.save();
      ctx.translate(cx + 56, cy + 62);
      ctx.rotate(-0.18);
      ctx.strokeStyle = stampCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = fontSpec(900, 13);
      ctx.fillStyle = stampCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampCode, 0, 1);
      ctx.restore();
      drawAutoFitOutlinedText(ctx, s.travelLoaderTitle, cx + 196, cy + 54, 210, 18, 13, 900, '#3A1804', '#FFFDF2', 0);
      drawAutoFitOutlinedText(
        ctx,
        formatTemplate(s.travelLoaderSub, { region: subRegionName }),
        cx + 196,
        cy + 80,
        210,
        12,
        9.5,
        700,
        '#754721',
        '#FFFDF2',
        0,
      );
      const barX = cx + 28;
      const barY = cy + 124;
      const barW = cw - 56;
      const barH = 18;
      drawRoundedRect(ctx, barX, barY, barW, barH, 9, '#E2D0AD', '#8C582B', 2);
      const pFrac = Math.max(0.06, Math.min(1, engine.subpackageLoadProgress));
      drawRoundedRect(ctx, barX + 2, barY + 2, Math.max(12, (barW - 4) * pFrac), barH - 4, 7, stampCol);
      ctx.restore();
    }
  }
}

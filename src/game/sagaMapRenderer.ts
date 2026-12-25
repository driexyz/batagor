import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type PlatformCanvas,
  type PlatformImage,
} from '../types/contracts';
import { getBladeDef } from './catalog';
import { countClaimableDailyRewards } from './dailyMissions';
import {
  createHitRegistry,
  drawButton,
  drawOutlinedText,
  drawRoundedRect,
  drawStarPath,
  drawWarungAwning,
  roundedRectPath,
} from './drawUtils';
import {
  SAGA_VIEWPORT_BOTTOM,
  SAGA_VIEWPORT_TOP,
  type GameEngine,
} from './engine';
import { formatTemplate, type TranslationBundle } from './i18n';
import type { LoadedAssets } from './renderer';
import {
  SAGA_REGIONS,
  getChapterStars,
  getNextUnfinishedStageId,
  getSagaChapter,
  getSagaMapLayout,
  getSagaStage,
  getTotalSagaStars,
  type SagaChapterDef,
  type SagaMapLayout,
  type SagaNodeLayout,
  type SagaStageDef,
  type SagaVaultLayout,
} from './sagaCatalog';

const FONT_FAMILY = '"Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
const TILE_HEIGHT = 512;
const TILE_SLOT_COUNT = 3;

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
  // Nodes go South (index 0) -> North (index 34); return smooth interpolated polyline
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

export class SagaMapRenderer {
  private readonly createOffscreen?: (w: number, h: number) => PlatformCanvas | null;
  private tileSlots: MapTileSlot[] = [];
  private useCounter = 0;
  private roadPoints: Array<{ x: number; y: number }> | null = null;

  constructor(createOffscreen?: (w: number, h: number) => PlatformCanvas | null) {
    this.createOffscreen = createOffscreen;
  }

  private getRoadPoints(layout: SagaMapLayout): Array<{ x: number; y: number }> {
    if (!this.roadPoints) {
      this.roadPoints = sampleRoadPoints(layout);
    }
    return this.roadPoints;
  }

  private drawTerrainBand(
    ctx: CanvasRenderingContext2D,
    layout: SagaMapLayout,
    worldTopY: number,
    height: number,
  ): void {
    // 1. Continuous world-space parchment gradient (South → North) so 512px tile boundaries are seamless
    const chapters = SAGA_REGIONS.bandung.chapters;
    const grad = ctx.createLinearGradient(0, -worldTopY, 0, layout.totalHeight - worldTopY);
    grad.addColorStop(0, chapters[chapters.length - 1].themeBgTop);
    for (let i = layout.chapterBounds.length - 1; i >= 0; i -= 1) {
      const b = layout.chapterBounds[i];
      const ch = chapters[b.chapterIndex];
      const stop = Math.max(0.01, Math.min(0.99, b.midY / layout.totalHeight));
      grad.addColorStop(stop, ch.themeBgTop);
    }
    grad.addColorStop(1, chapters[0].themeBgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, height);

    // 2. Vintage map grid ticks & topographic contour arcs
    ctx.strokeStyle = 'rgba(133, 74, 36, 0.08)';
    ctx.lineWidth = 1.2;
    const firstGridY = Math.floor(worldTopY / 128) * 128;
    for (let gy = firstGridY; gy <= worldTopY + height; gy += 128) {
      const ly = gy - worldTopY;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(LOGICAL_WIDTH, ly);
      ctx.stroke();
    }
    for (let gx = 90; gx < LOGICAL_WIDTH; gx += 120) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }

    // Topographic highland hills near Lembang / Pasupati / organic map spots
    const firstContour = Math.floor(worldTopY / 210) * 210;
    for (let cy = firstContour; cy <= worldTopY + height + 120; cy += 210) {
      const seed = Math.round(cy / 210);
      const cx = seed % 2 === 0 ? 78 : 462;
      const ly = cy - worldTopY;
      ctx.strokeStyle =
        cy < 1200 ? 'rgba(42, 112, 76, 0.14)' : 'rgba(133, 74, 36, 0.09)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, ly, 92, 46, 0.15 * (seed % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, ly, 58, 28, 0.15 * (seed % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
      ctx.stroke();

      // Subtle Bandung roadside trees / foliage tufts
      const treeX = seed % 2 === 0 ? 488 : 52;
      const treeY = ly - 44;
      ctx.fillStyle = cy < 1300 ? 'rgba(54, 128, 84, 0.28)' : 'rgba(138, 128, 62, 0.22)';
      ctx.beginPath();
      ctx.arc(treeX, treeY, 16, 0, Math.PI * 2);
      ctx.arc(treeX - 11, treeY + 6, 11, 0, Math.PI * 2);
      ctx.arc(treeX + 12, treeY + 7, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Soft district divider ribbons between chapters
    for (let c = 1; c < layout.chapterBounds.length; c += 1) {
      const dividerY = layout.chapterBounds[c].bottomY - 6;
      if (dividerY >= worldTopY - 30 && dividerY <= worldTopY + height + 30) {
        const ly = dividerY - worldTopY;
        ctx.save();
        ctx.strokeStyle = 'rgba(133, 74, 36, 0.30)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(24, ly);
        ctx.lineTo(LOGICAL_WIDTH - 24, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 4. Static cobblestone S-curve road base (walnut casing + warm sand bed)
    const pts = this.getRoadPoints(layout);
    ctx.save();
    ctx.translate(0, -worldTopY);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Ground drop shadow
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y + 4);
      else ctx.lineTo(pts[i].x, pts[i].y + 4);
    }
    ctx.strokeStyle = 'rgba(56, 26, 8, 0.22)';
    ctx.lineWidth = 30;
    ctx.stroke();

    // Outer walnut casing
    ctx.strokeStyle = '#6E3B1B';
    ctx.lineWidth = 28;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    // Inner sand roadbed
    ctx.strokeStyle = '#F7E7C4';
    ctx.lineWidth = 20;
    ctx.stroke();

    // Subtle cobblestone dashed centerline
    ctx.strokeStyle = 'rgba(148, 92, 46, 0.42)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 12]);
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
      const canvas = this.createOffscreen(LOGICAL_WIDTH, TILE_HEIGHT);
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return null;
      slot = { tileIdx, canvas, ctx, lastUsed: ++this.useCounter };
      this.tileSlots.push(slot);
    } else {
      // Recycle least-recently-used slot in our 3-tile ring buffer (~3.3 MB RAM total!)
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
    slot.ctx.clearRect(0, 0, LOGICAL_WIDTH, TILE_HEIGHT);
    this.drawTerrainBand(slot.ctx, layout, worldTopY, TILE_HEIGHT);
    return slot;
  }

  private drawDistrictFinial(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    kind: SagaChapterDef['finialKind'],
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#FCD34D';
    ctx.strokeStyle = '#3B1806';
    ctx.lineWidth = 2;
    switch (kind) {
      case 'sate':
        // Iconic 6-skewer Gedung Sate spire silhouette
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(10, 0);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -18, 3.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'pine':
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(12, 1);
        ctx.lineTo(-12, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      case 'cable':
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(0, -16);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -16, 3.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      default:
        drawStarPath(ctx, 0, -9, 5, 10, 5);
        ctx.fill();
        ctx.stroke();
        break;
    }
    ctx.restore();
  }

  private drawPostcard(
    ctx: CanvasRenderingContext2D,
    pc: SagaMapLayout['postcards'][number],
    chapter: SagaChapterDef,
    assets: LoadedAssets,
    screenY: number,
    isUnlocked: boolean,
    s: TranslationBundle,
  ): void {
    ctx.save();
    const cx = pc.x + pc.w * 0.5;
    const cy = screenY + pc.h * 0.5;
    ctx.translate(cx, cy);
    ctx.rotate(pc.angleRad);

    // Paper drop shadow
    drawRoundedRect(ctx, -pc.w * 0.5 + 3, -pc.h * 0.5 + 5, pc.w, pc.h, 8, 'rgba(42, 18, 6, 0.24)');
    // Cream vintage polaroid border
    drawRoundedRect(ctx, -pc.w * 0.5, -pc.h * 0.5, pc.w, pc.h, 8, '#FFF8E7', '#7A4922', 2.4);

    // Landmark photo crop
    const imgX = -pc.w * 0.5 + 7;
    const imgY = -pc.h * 0.5 + 7;
    const imgW = pc.w - 14;
    const imgH = pc.h - 32;
    ctx.save();
    roundedRectPath(ctx, imgX, imgY, imgW, imgH, 5);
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
      ctx.fillStyle = 'rgba(48, 32, 20, 0.42)';
      ctx.fillRect(imgX, imgY, imgW, imgH);
    }
    ctx.restore();

    // Caption strip
    const cap = s.localeCode === 'ID' ? chapter.nameId : chapter.nameEn;
    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4A250E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cap.toUpperCase(), 0, pc.h * 0.5 - 12);

    // Brass thumbtack pin at top center
    ctx.fillStyle = '#3B1806';
    ctx.beginPath();
    ctx.arc(0, -pc.h * 0.5 + 2, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F6C445';
    ctx.beginPath();
    ctx.arc(-0.5, -pc.h * 0.5 + 1.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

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
    chapter: SagaChapterDef,
  ): void {
    const cx = node.x + shakeOffsetX;
    const cy = screenY;
    const rx = node.isBoss ? 41 : isActive ? 35 : 31;
    const ry = node.isBoss ? 36 : isActive ? 31 : 28;

    ctx.save();
    // Active pulsing rings (zero-gradient alpha rings for locked 60 FPS!)
    if (isActive) {
      const p1 = (t * 0.85) % 1;
      const p2 = (t * 0.85 + 0.5) % 1;
      ctx.strokeStyle = `rgba(246, 164, 40, ${(1 - p1) * 0.65})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 6 + p1 * 20, ry + 5 + p1 * 18, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 224, 102, ${(1 - p2) * 0.55})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 4 + p2 * 20, ry + 3 + p2 * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Drop shadow & 3D ceramic lip
    ctx.fillStyle = 'rgba(38, 16, 6, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    let faceFill = '#D7C3A3';
    let lipFill = '#8B7357';
    let rimStroke = '#4A3726';
    let numColor = '#6B5540';

    if (node.isBoss && !isLocked) {
      faceFill = stars > 0 ? '#E11D48' : '#BE123C';
      lipFill = '#701025';
      rimStroke = '#FCD34D';
      numColor = '#FFF8DC';
    } else if (isActive) {
      faceFill = '#F59E0B';
      lipFill = '#9A3412';
      rimStroke = '#3C1B06';
      numColor = '#FFFDF0';
    } else if (stars >= 3) {
      faceFill = '#FACC15';
      lipFill = '#A16207';
      rimStroke = '#422006';
      numColor = '#3A1804';
    } else if (stars > 0) {
      faceFill = '#16A34A';
      lipFill = '#14532D';
      rimStroke = '#0A2E1A';
      numColor = '#FFFFFF';
    }

    if (node.isBoss) {
      this.drawDistrictFinial(ctx, cx, cy - ry + 2, chapter.finialKind);
      // Octagonal boss seal
      const drawOct = (oy: number, fill: string, stroke?: string, lw = 0) => {
        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) {
          const ang = (Math.PI * 2 * i) / 8 + Math.PI / 8;
          const px = cx + Math.cos(ang) * rx;
          const py = cy + oy + Math.sin(ang) * ry;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke && lw > 0) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
      };
      drawOct(6, lipFill, '#3B110E', 2.5);
      drawOct(0, faceFill, rimStroke, 3.2);
    } else {
      ctx.fillStyle = lipFill;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rimStroke;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = faceFill;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rimStroke;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    // Crisp specular cel highlight
    ctx.fillStyle = isLocked ? 'rgba(255,255,255,0.16)' : 'rgba(255, 252, 232, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.25, cy - ry * 0.38, rx * 0.38, ry * 0.16, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Label or Padlock
    if (isLocked) {
      drawRoundedRect(ctx, cx - 8, cy - 2, 16, 13, 3, '#6B5540', '#3E2E20', 2);
      ctx.strokeStyle = '#3E2E20';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 5.5, Math.PI, 0, false);
      ctx.stroke();
    } else {
      drawOutlinedText(
        ctx,
        String(stage.id),
        cx,
        cy + 1,
        `900 ${node.isBoss ? 24 : 21}px ${FONT_FAMILY}`,
        numColor,
        stars >= 3 ? '#FFF7C2' : '#261004',
        stars >= 3 ? 0 : 3.2,
      );
    }

    // BOSS ribbon beneath boss emblem
    if (node.isBoss) {
      drawRoundedRect(ctx, cx - 26, cy + ry - 10, 52, 18, 9, '#FCD34D', '#3B1806', 2);
      ctx.font = `900 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#3B1806';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.sagaBossBadge, cx, cy + ry - 1);
    }

    // 3 arched stars beneath completed nodes
    if (!isLocked && stars > 0) {
      const syBase = node.isBoss ? cy + ry + 18 : cy + ry + 12;
      for (let i = 0; i < 3; i += 1) {
        const sx = cx + (i - 1) * 18;
        const sy = syBase + (i === 1 ? 3 : 0);
        const lit = i < stars;
        drawStarPath(ctx, sx, sy, 5, 8.2, 3.8);
        ctx.fillStyle = lit ? '#FFD43B' : '#574333';
        ctx.fill();
        ctx.strokeStyle = '#2B1406';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Mini Gerobak Pin floating on Current Active Node!
    if (isActive) {
      const bob = Math.sin(t * 4.5) * 4;
      const pinY = cy - ry - 26 + bob;
      // Cart roof awning + body
      drawRoundedRect(ctx, cx - 22, pinY - 12, 44, 18, 5, '#D94136', '#3A1403', 2);
      drawRoundedRect(ctx, cx - 26, pinY - 17, 52, 9, 4, '#FCD34D', '#3A1403', 2);
      // Pin tag
      ctx.font = `900 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.sagaActivePin, cx, pinY - 3);
      // Pointer triangle
      ctx.fillStyle = '#3A1403';
      ctx.beginPath();
      ctx.moveTo(cx - 6, pinY + 7);
      ctx.lineTo(cx + 6, pinY + 7);
      ctx.lineTo(cx, pinY + 14);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawVaultChest(
    ctx: CanvasRenderingContext2D,
    vault: SagaVaultLayout,
    screenY: number,
    anchorScreenY: number,
    totalStars: number,
    claimed: boolean,
    t: number,
    s: TranslationBundle,
  ): void {
    const unlocked = totalStars >= vault.starsRequired;
    const ready = unlocked && !claimed;

    // Dotted spur line from road node to chest
    ctx.save();
    ctx.strokeStyle = ready ? '#F59E0B' : 'rgba(120, 72, 34, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(vault.anchorX, anchorScreenY);
    ctx.lineTo(vault.x, screenY);
    ctx.stroke();
    ctx.setLineDash([]);

    const wiggle = ready ? Math.sin(t * 9) * 0.12 : 0;
    ctx.translate(vault.x, screenY);
    ctx.rotate(wiggle);

    // Wooden Rantang / Treasure Chest
    const bg = claimed ? '#78716C' : ready ? '#F59E0B' : '#92400E';
    drawRoundedRect(ctx, -26, -20, 52, 40, 10, bg, '#2C1204', 2.6);
    drawRoundedRect(ctx, -26, -6, 52, 10, 2, claimed ? '#57534E' : '#FCD34D', '#2C1204', 1.8);
    drawRoundedRect(ctx, -6, -9, 12, 15, 3, '#FEF08A', '#2C1204', 1.6);

    // Pill label
    ctx.rotate(-wiggle);
    const label = claimed
      ? `✓ ${vault.starsRequired}★`
      : ready
        ? formatTemplate(s.sagaVaultReady, { c: vault.coins })
        : `${vault.starsRequired}★`;
    drawRoundedRect(
      ctx,
      -38,
      22,
      76,
      19,
      9,
      claimed ? '#44403C' : ready ? '#16A34A' : '#3E1F0B',
      '#FCD34D',
      1.6,
    );
    ctx.font = `900 10px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFF9DC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 32);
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
    safeBottom: number,
  ): void {
    // Dim backdrop (clicking above closes sheet cleanly)
    const p = engine.sagaSheetAnim;
    const easeOutBack = 1 + 2.1 * Math.pow(p - 1, 3) + 1.1 * Math.pow(p - 1, 2);
    const slideY = (1 - easeOutBack) * 430;
    const sheetH = 420;
    const sheetY = LOGICAL_HEIGHT - safeBottom - sheetH + slideY;
    const sheetX = 16;
    const sheetW = LOGICAL_WIDTH - 32;

    ctx.save();
    ctx.fillStyle = `rgba(18, 8, 3, ${Math.min(0.56, p * 0.56)})`;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    registry.add('saga_sheet_backdrop', { x: 0, y: 0, w: LOGICAL_WIDTH, h: Math.max(0, sheetY) });
    registry.add('saga_sheet_panel', { x: sheetX, y: sheetY, w: sheetW, h: sheetH });

    // Wooden card body with warung awning
    drawRoundedRect(ctx, sheetX, sheetY + 18, sheetW, sheetH - 18, 22, '#FCF2DA', '#3C1B06', 4);
    drawWarungAwning(ctx, sheetX - 4, sheetY, sheetW + 8, 34);

    // Chapter badge + Close button
    const ch = getSagaChapter(stage.chapterIndex, stage.regionId);
    const chName = s.localeCode === 'ID' ? ch.nameId : ch.nameEn;
    const stageTitle = s.localeCode === 'ID' ? stage.titleId : stage.titleEn;

    drawRoundedRect(ctx, sheetX + 18, sheetY + 46, 210, 24, 12, '#6E3B1B', '#FCD34D', 1.8);
    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFF3D1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${s.sagaChapterPrefix} ${ch.index + 1} · ${chName.toUpperCase()}`,
      sheetX + 123,
      sheetY + 59,
    );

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
      `900 21px ${FONT_FAMILY}`,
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
      ctx.font = `800 10px ${FONT_FAMILY}`;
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

    ctx.font = `900 12px ${FONT_FAMILY}`;
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText(s.sagaArchetypeNames[stage.archetype].toUpperCase(), LOGICAL_WIDTH * 0.5, slipY + 18);

    // Objective summary with real snack sprites!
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
        ctx.font = `900 15px ${FONT_FAMILY}`;
        ctx.fillStyle = '#3A1804';
        ctx.textAlign = 'left';
        ctx.fillText(`×${entry.count}`, ix + 48, iy + 22);
        ctx.font = `700 10px ${FONT_FAMILY}`;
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
        `900 18px ${FONT_FAMILY}`,
        '#3A1804',
        '#FFFDF2',
        0,
      );
    }

    // Timer + Hazard Warning Footer inside Order Slip
    const timerTxt = stage.timeLimitSec > 0 ? `⏱ ${stage.timeLimitSec}s` : '∞';
    const hazardTxt =
      stage.allowedHazards.length === 0
        ? s.sagaSheetSafeHint
        : formatTemplate(s.sagaSheetHazardWarn, {
            items: stage.allowedHazards.map((h) => s.hazardNames[h]).join(', '),
          });
    ctx.font = `800 11px ${FONT_FAMILY}`;
    ctx.fillStyle = stage.allowedHazards.length === 0 ? '#15803D' : '#B91C1C';
    ctx.textAlign = 'center';
    ctx.fillText(`${timerTxt}   •   ${hazardTxt}`, LOGICAL_WIDTH * 0.5, slipY + 102);

    // Equipped blade quick-link row
    const bladeDef = getBladeDef(engine.save.equippedBlade);
    const bladeRowY = slipY + slipH + 10;
    const bladeRect = { x: slipX, y: bladeRowY, w: slipW, h: 36 };
    drawRoundedRect(ctx, bladeRect.x, bladeRect.y, bladeRect.w, bladeRect.h, 12, '#EAD4AC', '#8C582B', 1.8);
    ctx.fillStyle = bladeDef.glowColor;
    ctx.beginPath();
    ctx.arc(bladeRect.x + 20, bladeRect.y + 18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 12px ${FONT_FAMILY}`;
    ctx.fillStyle = '#3A1804';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${s.sagaSheetBladeLabel} ${s.bladeNames[engine.save.equippedBlade]}`,
      bladeRect.x + 36,
      bladeRect.y + 19,
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#B45309';
    ctx.fillText(s.sagaSheetChangeBlade, bladeRect.x + bladeRect.w - 12, bladeRect.y + 19);
    registry.add('open_shop', bladeRect);

    // Primary 68px Emerald Start CTA
    const startRect = { x: slipX, y: bladeRowY + 46, w: slipW, h: 66 };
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
  ): void {
    const layout = getSagaMapLayout(engine.save.saga.activeRegion);
    const progress = engine.getSagaProgress();
    const totalStars = getTotalSagaStars(progress);
    const scrollY = engine.sagaScrollY;
    const viewportTop = SAGA_VIEWPORT_TOP;
    const viewportBottom = SAGA_VIEWPORT_BOTTOM;
    const viewportH = viewportBottom - viewportTop;

    // 1. Scrollable Map Viewport (clipped cleanly between header & bottom dock)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewportTop - 16, LOGICAL_WIDTH, viewportH + 32);
    ctx.clip();

    const firstTile = Math.max(0, Math.floor(scrollY / TILE_HEIGHT));
    const lastTile = Math.min(
      Math.ceil(layout.totalHeight / TILE_HEIGHT),
      Math.floor((scrollY + viewportH) / TILE_HEIGHT),
    );
    for (let tileIdx = firstTile; tileIdx <= lastTile; tileIdx += 1) {
      const worldTopY = tileIdx * TILE_HEIGHT;
      const drawY = Math.round(viewportTop + (worldTopY - scrollY));
      const slot = this.getOrBakeTile(layout, tileIdx);
      if (slot) {
        ctx.drawImage(slot.canvas as unknown as CanvasImageSource, 0, drawY);
      } else {
        ctx.save();
        ctx.translate(0, drawY);
        this.drawTerrainBand(ctx, layout, worldTopY, TILE_HEIGHT);
        ctx.restore();
      }
    }

    // 2. Golden completed road overlay up to highest unlocked node
    const unlockedCount = Math.min(layout.nodes.length, progress.highestUnlocked);
    if (unlockedCount > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i < unlockedCount; i += 1) {
        const a = layout.nodes[i];
        const ay = viewportTop + (a.worldY - scrollY);
        if (i === 0) ctx.moveTo(a.x, ay);
        else {
          const prev = layout.nodes[i - 1];
          const py = viewportTop + (prev.worldY - scrollY);
          const midY = (py + ay) * 0.5;
          ctx.bezierCurveTo(prev.x, midY, a.x, midY, a.x, ay);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Vintage Landmark Postcards pinned beside each district
    for (let c = 0; c < layout.postcards.length; c += 1) {
      const pc = layout.postcards[c];
      const screenY = viewportTop + (pc.worldY - scrollY);
      if (screenY > viewportBottom + 40 || screenY + pc.h < viewportTop - 40) continue;
      const chapter = SAGA_REGIONS.bandung.chapters[pc.chapterIndex];
      const unlocked = progress.highestUnlocked >= chapter.stageIds[0];
      this.drawPostcard(ctx, pc, chapter, assets, screenY, unlocked, s);
    }

    // 4. Star Vault chests on dotted side spurs
    for (let v = 0; v < layout.vaults.length; v += 1) {
      const vault = layout.vaults[v];
      const screenY = viewportTop + (vault.worldY - scrollY);
      if (screenY > viewportBottom + 60 || screenY < viewportTop - 60) continue;
      const anchorY = viewportTop + (vault.anchorY - scrollY);
      const claimed = progress.claimedVaults.includes(vault.starsRequired);
      this.drawVaultChest(ctx, vault, screenY, anchorY, totalStars, claimed, t, s);
      if (engine.sagaSelectedStageId === null) {
        registry.add(`saga_vault_${vault.starsRequired}`, {
          x: vault.x - 36,
          y: screenY - 32,
          w: 72,
          h: 72,
        });
      }
    }

    // 5. All 35 stage nodes (touch targets >= 68-94px!)
    const activeId = getNextUnfinishedStageId(progress);
    for (let i = 0; i < layout.nodes.length; i += 1) {
      const node = layout.nodes[i];
      const screenY = viewportTop + (node.worldY - scrollY);
      if (screenY > viewportBottom + 90 || screenY < viewportTop - 90) continue;
      const stage = getSagaStage(node.stageId, engine.save.saga.activeRegion);
      const chapter = getSagaChapter(stage.chapterIndex, stage.regionId);
      const stars = progress.stars[String(node.stageId)] ?? 0;
      const isLocked = node.stageId > progress.highestUnlocked;
      const isActive = node.stageId === activeId;
      const shakeX =
        engine.sagaLockedShakeStageId === node.stageId && engine.sagaLockedShakeTimer > 0
          ? Math.sin(engine.sagaLockedShakeTimer * 48) * 7
          : 0;

      this.drawNode(ctx, node, screenY, stage, stars, isActive, isLocked, shakeX, t, s, chapter);

      if (engine.sagaSelectedStageId === null) {
        const hitHalf = node.isBoss ? 47 : 36;
        registry.add(`saga_node_${node.stageId}`, {
          x: node.x - hitHalf,
          y: screenY - hitHalf,
          w: hitHalf * 2,
          h: hitHalf * 2,
        });
      }
    }

    ctx.restore();

    // 6. Top Safe Header Row (strictly clear of TikTok capsule on right!)
    const topY = safeTop + 8;
    const headerBgH = Math.max(topY + 102, capsuleBottom + 54);
    drawRoundedRect(ctx, 0, 0, LOGICAL_WIDTH, headerBgH, 0, 'rgba(54, 28, 12, 0.94)');
    ctx.fillStyle = '#F2C14E';
    ctx.fillRect(0, headerBgH - 3, LOGICAL_WIDTH, 3);

    const backRect = { x: 14, y: topY, w: 46, h: 40 };
    const backPressed = pressedId === 'saga_close';
    drawButton(ctx, backRect, '', {
      theme: 'wood',
      fontSize: 20,
      radius: 12,
      pressed: backPressed,
    });
    // Crisp vector left arrow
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
    const starPillW = Math.min(118, Math.max(92, maxHeaderX - starPillX - 150));
    drawRoundedRect(ctx, starPillX, topY, starPillW, 40, 14, '#3A1D0D', '#FCD34D', 2);
    drawStarPath(ctx, starPillX + 18, topY + 20, 5, 9, 4.2);
    ctx.fillStyle = '#FCD34D';
    ctx.fill();
    drawOutlinedText(
      ctx,
      `${totalStars}/${SAGA_REGIONS.bandung.maxStars}`,
      starPillX + 34,
      topY + 21,
      `900 14px ${FONT_FAMILY}`,
      '#FFF5C0',
      '#1C0B02',
      2.5,
      'left',
    );

    const coinX = starPillX + starPillW + 6;
    const jumpW = 42;
    const coinW = Math.max(82, maxHeaderX - coinX - jumpW - 6);
    drawRoundedRect(ctx, coinX, topY, coinW, 40, 14, '#3A1D0D', '#F2C14E', 2);
    if (isImgReady(assets.icons.koin)) {
      ctx.drawImage(assets.icons.koin as unknown as CanvasImageSource, coinX + 8, topY + 9, 22, 22);
    }
    drawOutlinedText(
      ctx,
      String(engine.save.coins),
      coinX + 35,
      topY + 21,
      `900 14px ${FONT_FAMILY}`,
      '#FFE98A',
      '#1C0B02',
      2.5,
      'left',
    );

    const jumpRect = { x: coinX + coinW + 6, y: topY, w: jumpW, h: 40 };
    const jumpPressed = pressedId === 'saga_jump_active';
    drawButton(ctx, jumpRect, '', {
      theme: 'gold',
      fontSize: 18,
      radius: 12,
      pressed: jumpPressed,
    });
    // Crisp vector crosshair / jump-to-active icon
    ctx.save();
    const jx = jumpRect.x + jumpRect.w * 0.5;
    const jy = jumpRect.y + (jumpPressed ? 20 : 18);
    ctx.strokeStyle = '#3A1804';
    ctx.fillStyle = '#3A1804';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(jx, jy, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(jx, jy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(jx, jy - 11); ctx.lineTo(jx, jy - 7.5);
    ctx.moveTo(jx, jy + 7.5); ctx.lineTo(jx, jy + 11);
    ctx.moveTo(jx - 11, jy); ctx.lineTo(jx - 7.5, jy);
    ctx.moveTo(jx + 7.5, jy); ctx.lineTo(jx + 11, jy);
    ctx.stroke();
    ctx.restore();
    registry.add('saga_jump_active', jumpRect);

    // 7. Sticky Chapter Banner Row
    const chIdx = engine.getCurrentSagaChapterIndex();
    const curCh = getSagaChapter(chIdx, engine.save.saga.activeRegion);
    const chStars = getChapterStars(progress, chIdx, engine.save.saga.activeRegion);
    const bannerY = Math.max(topY + 48, capsuleBottom + 4);
    drawRoundedRect(ctx, 16, bannerY, LOGICAL_WIDTH - 32, 42, 14, '#FCF2DA', '#6E3B1B', 2.4);

    const prevRect = { x: 20, y: bannerY + 4, w: 36, h: 34 };
    const prevDisabled = chIdx <= 0;
    const prevPressed = pressedId === 'saga_prev_chapter';
    drawButton(ctx, prevRect, '', {
      theme: 'wood',
      fontSize: 20,
      radius: 10,
      pressed: prevPressed,
      disabled: prevDisabled,
    });
    ctx.save();
    ctx.strokeStyle = prevDisabled ? 'rgba(230, 236, 245, 0.55)' : '#FFF3DA';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pxC = prevRect.x + prevRect.w * 0.5;
    const pyC = prevRect.y + (prevPressed ? 17 : 15);
    ctx.beginPath();
    ctx.moveTo(pxC + 4, pyC - 6);
    ctx.lineTo(pxC - 4, pyC);
    ctx.lineTo(pxC + 4, pyC + 6);
    ctx.stroke();
    ctx.restore();
    if (!prevDisabled) registry.add('saga_prev_chapter', prevRect);

    const nextRect = { x: LOGICAL_WIDTH - 56, y: bannerY + 4, w: 36, h: 34 };
    const nextDisabled = chIdx >= SAGA_REGIONS.bandung.chapters.length - 1;
    const nextPressed = pressedId === 'saga_next_chapter';
    drawButton(ctx, nextRect, '', {
      theme: 'wood',
      fontSize: 20,
      radius: 10,
      pressed: nextPressed,
      disabled: nextDisabled,
    });
    ctx.save();
    ctx.strokeStyle = nextDisabled ? 'rgba(230, 236, 245, 0.55)' : '#FFF3DA';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const nxC = nextRect.x + nextRect.w * 0.5;
    const nyC = nextRect.y + (nextPressed ? 17 : 15);
    ctx.beginPath();
    ctx.moveTo(nxC - 4, nyC - 6);
    ctx.lineTo(nxC + 4, nyC);
    ctx.lineTo(nxC - 4, nyC + 6);
    ctx.stroke();
    ctx.restore();
    if (!nextDisabled) {
      registry.add('saga_next_chapter', nextRect);
    }

    const chTitle = s.localeCode === 'ID' ? curCh.nameId : curCh.nameEn;
    ctx.font = `900 14px ${FONT_FAMILY}`;
    ctx.fillStyle = '#3A1804';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${s.sagaChapterPrefix} ${chIdx + 1} · ${chTitle.toUpperCase()}   ★ ${chStars}/15`,
      LOGICAL_WIDTH * 0.5,
      bannerY + 22,
    );

    // 8. Floating Bottom Dock (1-tap Resume Stage + Shop + Daily Missions dot!)
    const dockTop = LOGICAL_HEIGHT - safeBottom - 74;
    drawRoundedRect(ctx, 0, dockTop - 8, LOGICAL_WIDTH, LOGICAL_HEIGHT - dockTop + 8, 0, 'rgba(42, 20, 8, 0.94)');
    ctx.fillStyle = '#F2C14E';
    ctx.fillRect(0, dockTop - 8, LOGICAL_WIDTH, 3);

    const shopRect = { x: 16, y: dockTop + 2, w: 94, h: 58 };
    drawButton(ctx, shopRect, s.shopTitle.split(' ')[0], {
      theme: 'wood',
      fontSize: 13,
      radius: 14,
      pressed: pressedId === 'open_shop',
    });
    registry.add('open_shop', shopRect);

    const dailyRect = { x: 118, y: dockTop + 2, w: 94, h: 58 };
    drawButton(ctx, dailyRect, s.dailyMissionsButton.split(' ')[0], {
      theme: 'cream',
      fontSize: 13,
      radius: 14,
      pressed: pressedId === 'open_daily_missions',
    });
    registry.add('open_daily_missions', dailyRect);
    const claimableDaily = countClaimableDailyRewards(engine.save.dailyMissions);
    if (claimableDaily > 0) {
      ctx.save();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(dailyRect.x + dailyRect.w - 8, dailyRect.y + 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DC';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `900 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(claimableDaily), dailyRect.x + dailyRect.w - 8, dailyRect.y + 8.5);
      ctx.restore();
    }

    const playRect = { x: 222, y: dockTop + 2, w: LOGICAL_WIDTH - 238, h: 58 };
    drawButton(
      ctx,
      playRect,
      `▶ ${formatTemplate(s.sagaContinueStage, { n: activeId })}`,
      {
        theme: 'emerald',
        fontSize: 17,
        radius: 16,
        pressed: pressedId === 'saga_quick_play',
      },
    );
    registry.add('saga_quick_play', playRect);

    // 9. Pre-Level Bottom Sheet ("Kertas Pesanan") when a stage node is selected
    if (engine.sagaSelectedStageId !== null) {
      const stage = getSagaStage(engine.sagaSelectedStageId, engine.save.saga.activeRegion);
      this.drawOrderSheet(ctx, engine, assets, s, stage, registry, pressedId, safeBottom);
    }
  }
}

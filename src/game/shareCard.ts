import type { PlatformCanvas } from '../types/contracts';
import { getBoardDef } from './catalog';
import {
  drawOutlinedText,
  drawRoundedRect,
  drawStampBadge,
  drawStarPath,
} from './drawUtils';
import type { GameEngine } from './engine';
import { formatTemplate, type TranslationBundle } from './i18n';
import type { LoadedAssets } from './renderer';
import { getTotalSagaStars } from './sagaCatalog';

const FONT_FAMILY = '"Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
export const SHARE_CARD_WIDTH = 540;
export const SHARE_CARD_HEIGHT = 720;

export function renderShareCard(
  createOffscreen: ((w: number, h: number) => PlatformCanvas | null) | undefined,
  engine: GameEngine,
  assets: LoadedAssets,
  s: TranslationBundle,
  brandTitle: string,
  drawPlate: (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    scale: number,
    t: number,
  ) => void,
): PlatformCanvas | null {
  if (!createOffscreen) return null;
  const card = createOffscreen(SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
  const ctx = card?.getContext('2d');
  if (!card || !ctx) return null;

  const board = getBoardDef(engine.getActiveBoardId());
  const bgGrad = ctx.createLinearGradient(0, 0, 0, SHARE_CARD_HEIGHT);
  bgGrad.addColorStop(0, board.fallbackTop);
  bgGrad.addColorStop(1, board.fallbackBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const boardImg = assets.boards[engine.getActiveBoardId()];
  if (boardImg && boardImg.width > 0 && boardImg.height > 0) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    const sc = Math.max(SHARE_CARD_WIDTH / boardImg.width, SHARE_CARD_HEIGHT / boardImg.height);
    const dw = boardImg.width * sc;
    const dh = boardImg.height * sc;
    ctx.drawImage(
      boardImg as unknown as CanvasImageSource,
      (SHARE_CARD_WIDTH - dw) * 0.5,
      (SHARE_CARD_HEIGHT - dh) * 0.5,
      dw,
      dh,
    );
    ctx.restore();
  }

  // Dark vignette wash for crisp contrast
  ctx.fillStyle = 'rgba(22, 10, 4, 0.52)';
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // Outer frame (Golden Crown Edition if player achieved 105★ in Tur Bandung!)
  const hasCrown = getTotalSagaStars(engine.getSagaProgress()) >= 105;
  drawRoundedRect(
    ctx,
    14,
    14,
    SHARE_CARD_WIDTH - 28,
    SHARE_CARD_HEIGHT - 28,
    24,
    undefined,
    hasCrown ? '#FFD43B' : '#E8B84B',
    hasCrown ? 7 : 4,
  );

  // Brand title header
  drawOutlinedText(
    ctx,
    brandTitle,
    SHARE_CARD_WIDTH * 0.5,
    58,
    `900 32px ${FONT_FAMILY}`,
    '#FFD84D',
    '#2E1103',
    7,
  );

  // Mode / Stage Badge
  const badgeText =
    engine.mode === 'saga' && engine.activeSagaStage
      ? `${s.modeSaga} • ${formatTemplate(s.sagaStageLabel, { code: engine.activeSagaStage.code })}`
      : engine.mode === 'arcade'
        ? s.modeArcade
        : s.modeClassic;
  drawRoundedRect(ctx, 110, 82, 320, 32, 16, '#4E230B', '#FFD43B', 2.2);
  drawOutlinedText(
    ctx,
    badgeText,
    SHARE_CARD_WIDTH * 0.5,
    99,
    `900 13px ${FONT_FAMILY}`,
    '#FFF5D1',
    '#1C0B02',
    2,
  );

  if (hasCrown) {
    drawRoundedRect(ctx, 150, 120, 240, 24, 12, '#B45309', '#FEF08A', 2);
    drawOutlinedText(
      ctx,
      `♛ ${s.shareCardCrownTag}`,
      SHARE_CARD_WIDTH * 0.5,
      133,
      `900 11px ${FONT_FAMILY}`,
      '#FFFDE0',
      '#3B1806',
      2,
    );
  }

  // Spotlight halo behind Gunung Batagor
  ctx.save();
  ctx.fillStyle = '#FFD068';
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(SHARE_CARD_WIDTH * 0.5, 340, 200, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Real plated Gunung Batagor + side sauce bowl + lime + rim guests
  const plating = engine.plating;
  const localBottom = 115;
  const localTop = plating && plating.tier !== 'empty' ? Math.min(-95, plating.peakY - 46) : -95;
  const boxH = 300;
  const fitScale =
    plating && plating.tier !== 'empty'
      ? Math.max(0.28, Math.min(0.86, 460 / 435, boxH / (localBottom - localTop)))
      : 0.78;
  const anchorY = 472 - 104 * fitScale;
  drawPlate(ctx, SHARE_CARD_WIDTH * 0.5, anchorY, fitScale, engine.getAnimClock());

  // Saga Stars row when sharing a Tour result
  if (engine.mode === 'saga' && engine.sagaResult) {
    const stars = engine.sagaResult.stars;
    for (let i = 0; i < 3; i += 1) {
      const sx = SHARE_CARD_WIDTH * 0.5 + (i - 1) * 44;
      const sy = 508;
      drawStarPath(ctx, sx, sy, 5, 17, 8);
      ctx.fillStyle = i < stars ? '#FFD43B' : '#4B3A2C';
      ctx.fill();
      ctx.strokeStyle = '#2B1406';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  // Score + Slices + Height stat card
  drawRoundedRect(ctx, 44, 536, SHARE_CARD_WIDTH - 88, 108, 18, '#FCF2DA', '#6E3B1B', 3);
  drawOutlinedText(
    ctx,
    s.finalScoreLabel,
    144,
    562,
    `800 13px ${FONT_FAMILY}`,
    '#754721',
    '#FFFDF2',
    0,
  );
  drawOutlinedText(
    ctx,
    String(engine.score),
    144,
    604,
    `900 48px ${FONT_FAMILY}`,
    '#3A1804',
    '#FFFDF5',
    3,
  );

  if (plating && plating.tier !== 'empty') {
    const heightStr =
      plating.heightCm >= 100
        ? formatTemplate(s.mountainHeightM, { m: (plating.heightCm / 100).toFixed(1) })
        : formatTemplate(s.mountainHeightCm, { cm: plating.heightCm });
    ctx.font = `800 13px ${FONT_FAMILY}`;
    ctx.fillStyle = '#5C2C14';
    ctx.textAlign = 'center';
    ctx.fillText(formatTemplate(s.platedCountLabel, { n: plating.totalSliced }), 370, 566);
    ctx.fillText(heightStr, 370, 586);
  }

  const rankLabel =
    engine.lastRank === 'master'
      ? s.rankMaster
      : engine.lastRank === 'juragan'
        ? s.rankJuragan
        : engine.lastRank === 'tukang'
          ? s.rankTukang
          : s.rankPemula;
  drawStampBadge(ctx, rankLabel.toUpperCase(), 370, 616, -0.08, '#B91C1C', 0.64);

  // Footer greeting
  drawOutlinedText(
    ctx,
    s.serveSubtitle,
    SHARE_CARD_WIDTH * 0.5,
    676,
    `900 18px ${FONT_FAMILY}`,
    '#FFE98A',
    '#240D02',
    4,
  );

  return card;
}

import type { PlatformCanvas } from '../types/contracts';
import { getBoardDef } from './catalog';
import {
  drawAutoFitOutlinedText,
  drawOutlinedText,
  drawRoundedRect,
  drawStampBadge,
  drawStarPath,
} from './drawUtils';
import type { GameEngine } from './engine';
import { formatTemplate, type TranslationBundle } from './i18n';
import type { LoadedAssets } from './renderer';
import { getHighestTitleBadge } from './retention';
import { fontSpec } from './typography';
import { drawAtlasIcon } from './uiAtlas';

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

  const activeBadge = getHighestTitleBadge(engine.save);
  const activeRegion = engine.activeSagaStage?.regionId ?? 'bandung';
  const isShift = engine.mode === 'shift';
  const regionCode = isShift
    ? 'SHIFT'
    : activeRegion === 'jateng'
      ? 'JTG'
      : activeRegion === 'jatim'
        ? 'JTM'
        : activeRegion === 'jabar'
          ? 'JBR'
          : 'BDG';
  const dc = engine.save.dailyChallenge;
  const hasHighTierFrame =
    activeBadge === 'golden_crown' ||
    activeBadge === 'sultan_pedas' ||
    activeBadge === 'kelana_jabar' ||
    activeBadge === 'kelana_jateng' ||
    activeBadge === 'kelana_jatim' ||
    activeBadge === 'juragan_malam';

  // Outer frame (Golden border when player holds high-tier title badge)
  drawRoundedRect(
    ctx,
    14,
    14,
    SHARE_CARD_WIDTH - 28,
    SHARE_CARD_HEIGHT - 28,
    24,
    undefined,
    hasHighTierFrame ? '#FFD43B' : '#E8B84B',
    hasHighTierFrame ? 7 : 4,
  );

  // Top-left Streak Flame capsule when streak > 0
  if (dc.streak > 0) {
    drawRoundedRect(ctx, 26, 26, 78, 30, 15, '#5C1E0B', '#FCD34D', 2);
    if (!drawAtlasIcon(ctx, assets.icons.uiAtlas, 'flame', 44, 41, 20)) {
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(44, 42, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawOutlinedText(
      ctx,
      `${dc.streak}d`,
      74,
      42,
      fontSpec(900, 13),
      '#FFF5C0',
      '#2B1002',
      2,
    );
  }

  // Top-right circular tilted Region / Mode Stamp (BDG / JBR / JTG / JTM / SHIFT)
  ctx.save();
  ctx.translate(SHARE_CARD_WIDTH - 56, 54);
  ctx.rotate(0.16);
  const stampColor = isShift
    ? '#7C3AED'
    : activeRegion === 'jateng'
      ? '#2F6470'
      : activeRegion === 'jatim'
        ? '#466C3C'
        : activeRegion === 'jabar'
          ? '#C2512D'
          : '#B45309';
  ctx.fillStyle = 'rgba(252, 242, 218, 0.90)';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = stampColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.font = fontSpec(900, isShift ? 10 : 12);
  ctx.fillStyle = stampColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(regionCode, 0, 1);
  ctx.restore();

  // Brand title header
  drawAutoFitOutlinedText(
    ctx,
    brandTitle,
    SHARE_CARD_WIDTH * 0.5,
    58,
    300,
    32,
    22,
    900,
    '#FFD84D',
    '#2E1103',
    7,
  );

  // Mode / Stage Badge
  const modeBase =
    activeRegion === 'jateng'
      ? s.modeSagaJtg
      : activeRegion === 'jatim'
        ? s.modeSagaJtm
        : activeRegion === 'jabar'
          ? s.modeSagaJbr
          : s.modeSaga;
  const badgeText = isShift
    ? s.shiftMalamTitle
    : engine.mode === 'saga' && engine.activeSagaStage
      ? `${modeBase} • ${formatTemplate(s.sagaStageLabel, { code: engine.activeSagaStage.code })}`
      : engine.mode === 'arcade'
        ? s.modeArcade
        : s.modeClassic;
  drawRoundedRect(ctx, 100, 82, 340, 32, 16, '#4E230B', '#FFD43B', 2.2);
  drawAutoFitOutlinedText(
    ctx,
    badgeText,
    SHARE_CARD_WIDTH * 0.5,
    99,
    316,
    13,
    10,
    900,
    '#FFF5D1',
    '#1C0B02',
    2,
  );

  // Single unified Active Title Badge pill under Mode Pill (no double stacked pills!)
  if (activeBadge) {
    const pillLabel = `♛ ${s.titleBadgeNames[activeBadge]}`;
    const pillW = Math.min(280, Math.max(180, pillLabel.length * 8.6 + 32));
    const pillBg =
      activeBadge === 'juragan_malam'
        ? '#5B21B6'
        : activeBadge === 'kelana_jateng'
          ? '#1F4E5A'
          : activeBadge === 'kelana_jatim'
            ? '#2D5428'
            : activeBadge === 'kelana_jabar'
              ? '#9A3412'
              : '#B45309';
    drawRoundedRect(
      ctx,
      SHARE_CARD_WIDTH * 0.5 - pillW * 0.5,
      120,
      pillW,
      24,
      12,
      pillBg,
      '#FEF08A',
      2,
    );
    drawAutoFitOutlinedText(
      ctx,
      pillLabel,
      SHARE_CARD_WIDTH * 0.5,
      133,
      pillW - 20,
      11,
      9,
      900,
      '#FFFDE0',
      '#3B1806',
      2,
    );
  }

  // Spotlight halo behind Gunung Batagor (kept clean & uncluttered!)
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

  // Score (or Shift Malam orders) + Slices + Height stat card
  drawRoundedRect(ctx, 44, 536, SHARE_CARD_WIDTH - 88, 108, 18, '#FCF2DA', '#6E3B1B', 3);
  drawAutoFitOutlinedText(
    ctx,
    isShift ? s.shiftMalamButton : s.finalScoreLabel,
    144,
    562,
    160,
    13,
    10,
    800,
    '#754721',
    '#FFFDF2',
    0,
  );
  drawOutlinedText(
    ctx,
    String(isShift ? engine.shiftOrdersCompleted : engine.score),
    144,
    604,
    fontSpec(900, 48),
    '#3A1804',
    '#FFFDF5',
    3,
  );

  if (isShift) {
    ctx.font = fontSpec(800, 12);
    ctx.fillStyle = '#5C2C14';
    ctx.textAlign = 'center';
    const meta =
      plating && plating.tier !== 'empty'
        ? `${s.finalScoreLabel} ${engine.score} · ${formatTemplate(s.platedCountLabel, { n: plating.totalSliced })}`
        : `${s.finalScoreLabel} ${engine.score}`;
    ctx.fillText(meta, 370, 566);
    if (plating && plating.tier !== 'empty') {
      const heightStr =
        plating.heightCm >= 100
          ? formatTemplate(s.mountainHeightM, { m: (plating.heightCm / 100).toFixed(1) })
          : formatTemplate(s.mountainHeightCm, { cm: plating.heightCm });
      ctx.fillText(heightStr, 370, 586);
    }
  } else if (plating && plating.tier !== 'empty') {
    const heightStr =
      plating.heightCm >= 100
        ? formatTemplate(s.mountainHeightM, { m: (plating.heightCm / 100).toFixed(1) })
        : formatTemplate(s.mountainHeightCm, { cm: plating.heightCm });
    ctx.font = fontSpec(800, 13);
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

  // Footer: daily ticket-stub pill, challenge code pill, plus greeting
  const footerStubText = engine.isDailyChallengeRun
    ? `#HARI-${dc.todayDateKey}`
    : engine.lastGeneratedChallengeCode
      ? formatTemplate(s.challengeCodeLabel, { code: engine.lastGeneratedChallengeCode })
      : '';
  if (footerStubText) {
    const stubW = Math.min(260, Math.max(196, footerStubText.length * 9 + 40));
    const stubX = SHARE_CARD_WIDTH * 0.5 - stubW * 0.5;
    const stubY = 650;
    ctx.save();
    drawRoundedRect(ctx, stubX, stubY, stubW, 24, 6, '#FFF7E4', '#92400E', 1.8);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.55)';
    ctx.beginPath();
    ctx.moveTo(stubX + 12, stubY + 4);
    ctx.lineTo(stubX + 12, stubY + 20);
    ctx.moveTo(stubX + stubW - 12, stubY + 4);
    ctx.lineTo(stubX + stubW - 12, stubY + 20);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawAutoFitOutlinedText(
      ctx,
      footerStubText,
      SHARE_CARD_WIDTH * 0.5,
      stubY + 12.5,
      stubW - 32,
      11,
      9,
      900,
      '#78350F',
      '#FFFDF2',
      0,
    );
    drawOutlinedText(
      ctx,
      s.serveSubtitle,
      SHARE_CARD_WIDTH * 0.5,
      688,
      fontSpec(900, 16),
      '#FFE98A',
      '#240D02',
      3.5,
    );
  } else {
    drawOutlinedText(
      ctx,
      s.serveSubtitle,
      SHARE_CARD_WIDTH * 0.5,
      676,
      fontSpec(900, 18),
      '#FFE98A',
      '#240D02',
      4,
    );
  }

  return card;
}

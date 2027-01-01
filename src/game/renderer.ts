import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type BladeId,
  type BoardId,
  type BowlId,
  type EntityId,
  type HalvedEntityId,
  type LogicalViewportBounds,
  type PlateId,
  type PlatformCanvas,
  type PlatformImage,
  type SystemMetrics,
  type TopperId,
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
import { CROCKFORD_ALPHABET } from './challengeCode';
import {
  createHitRegistry,
  drawAutoFitOutlinedText,
  drawButton,
  drawHeartPath,
  drawOutlinedText,
  drawRoundedRect,
  drawStampBadge,
  drawStarPath,
  drawThemedPanel,
  hitTestRect,
  roundedRectPath,
  type HitRegion,
} from './drawUtils';
import { ACHIEVEMENT_LIST } from './achievements';
import {
  STREAK_CHEST_3_COINS,
  STREAK_CHEST_7_COINS,
  canClaimStreakChest,
  getDailyChallengeStage,
} from './dailyChallenge';
import {
  areAllDailyMissionsComplete,
  countClaimableDailyRewards,
  DAILY_ALL_BONUS_COINS,
} from './dailyMissions';
import {
  ARCADE_DURATION_SEC,
  CLASSIC_START_LIVES,
  FRENZY_DURATION_SEC,
  KUAH_DURATION_SEC,
  REVIVE_WINDOW_SEC,
  SHOP_ITEMS_PER_PAGE,
  STAGE_INTRO_EXPRESS_SEC,
  STAGE_INTRO_FULL_SEC,
  type GameEngine,
  type PlatingRimGuest,
  type PlatingState,
} from './engine';
import { formatTemplate, getStrings, type TranslationBundle } from './i18n';
import {
  BOWL_LIST,
  PLATE_LIST,
  TOPPER_ATLAS_RECTS,
  TOPPER_LIST,
  isTopperMilestoneUnlocked,
} from './platingShop';
import {
  CHECKIN_REWARDS,
  MAX_STREAK_SHIELDS,
  RECIPE_BOOK_ENTRIES,
  RECIPE_BOOK_PAGE_SIZE,
  STREAK_SHIELD_PRICE,
  canAffordAnyShopItem,
  canClaimDailyCheckIn,
  countAllDailyHubBadges,
  countClaimableRecipeRewards,
  findNearCompleteDailyMission,
  getClaimableRecipeRewardCoins,
  getNextCheckInDay,
  getNextRecipeThreshold,
  getRecipeBookPageCount,
  getRecipeTier,
  isBladeTrialActive,
} from './retention';
import {
  SAGA_REGIONS,
  getNextUnfinishedStageId,
  getNormalStageCount,
  getSagaChapter,
  getSagaStage,
  getTotalSagaStars,
  isPedasUnlocked,
  isRegionUnlocked,
} from './sagaCatalog';
import { SagaMapRenderer } from './sagaMapRenderer';
import { SHIFT_MALAM_CONSTANTS } from './shiftMalam';
import { fontSpec, getFontFamily } from './typography';
import { drawAtlasIcon } from './uiAtlas';
import type { QualityTier, TrailPoint, VfxSystem } from './vfx';

export interface LoadedAssets {
  sprites: Partial<Record<EntityId, PlatformImage>>;
  halves: Partial<Record<HalvedEntityId, { left?: PlatformImage; right?: PlatformImage }>>;
  boards: Partial<Record<BoardId, PlatformImage>>;
  landmarks: Partial<Record<BoardId, PlatformImage>>;
  plates: Partial<Record<PlateId, PlatformImage>>;
  bowls: Partial<Record<BowlId, PlatformImage>>;
  props: {
    plate?: PlatformImage;
    sauceBowl?: PlatformImage;
    limeSlice?: PlatformImage;
    cicakBody?: PlatformImage;
    cicakTail?: PlatformImage;
  };
  icons: {
    koin?: PlatformImage;
    revisitReward180?: PlatformImage;
    logo?: PlatformImage;
    uiAtlas?: PlatformImage;
    toppersAtlas?: PlatformImage;
  };
}

export interface RenderOptions {
  pressedId: string | null;
  metrics: SystemMetrics;
  adBusy: boolean;
  titleOverride?: string;
  qualityTier?: QualityTier;
  bleed?: LogicalViewportBounds;
}

const MAX_TRAIL_BUF = 64;

interface BoardCache {
  key: string;
  canvas: PlatformCanvas;
  ctx: CanvasRenderingContext2D;
}

interface MountainCache {
  plating: PlatingState;
  canvas: PlatformCanvas;
  ctx: CanvasRenderingContext2D;
  minX: number;
  minY: number;
  logicalW: number;
  logicalH: number;
  bakeScale: number;
  bakedCount: number;
  readyHalvesCount: number;
}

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
  private lastScreen = '';
  private screenEnteredAt = 0;
  private readonly createOffscreen?: (w: number, h: number) => PlatformCanvas | null;
  private readonly sagaMapRenderer: SagaMapRenderer;
  private boardCache: BoardCache | null = null;
  private mountainCache: MountainCache | null = null;
  private readonly hitRegionsBuffer: HitRegion[] = [];
  private readonly hitRegistry: ReturnType<typeof createHitRegistry> = {
    regions: this.hitRegionsBuffer,
    add: (id, rect) => {
      this.hitRegionsBuffer.push({ id, rect });
    },
    find: (x, y) => {
      for (let i = this.hitRegionsBuffer.length - 1; i >= 0; i -= 1) {
        if (hitTestRect(x, y, this.hitRegionsBuffer[i].rect)) {
          return this.hitRegionsBuffer[i].id;
        }
      }
      return null;
    },
  };

  // Pre-allocated ribbon vertex buffers (zero GC churn while swiping!)
  private readonly trailOuterLX = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailOuterLY = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailOuterRX = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailOuterRY = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailEdgeLX = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailEdgeLY = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailEdgeRX = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailEdgeRY = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailInnerLX = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailInnerLY = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailInnerRX = new Float32Array(MAX_TRAIL_BUF);
  private readonly trailInnerRY = new Float32Array(MAX_TRAIL_BUF);

  constructor(createOffscreen?: (w: number, h: number) => PlatformCanvas | null) {
    this.createOffscreen = createOffscreen;
    this.sagaMapRenderer = new SagaMapRenderer(createOffscreen);
  }

  public drawPlatingForShareCard(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    centerX: number,
    centerY: number,
    scale: number,
    t: number,
  ): void {
    if (!engine.plating) return;
    this.drawPlatedBatagor(
      ctx,
      engine.plating,
      assets,
      engine.platingDuration,
      centerX,
      centerY,
      scale,
      t,
      {
        plate: engine.save.equippedPlate,
        bowl: engine.save.equippedBowl,
        topper: engine.save.equippedTopper,
      },
    );
  }

  public render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    vfx: VfxSystem,
    assets: LoadedAssets,
    options: RenderOptions,
  ): HitRegion[] {
    this.hitRegionsBuffer.length = 0;
    const registry = this.hitRegistry;
    const strings = getStrings(engine.save.locale);
    const { pressedId, metrics, titleOverride } = options;
    const t = engine.getAnimClock();

    if (engine.screen !== this.lastScreen) {
      this.lastScreen = engine.screen;
      this.screenEnteredAt = t;
    }
    const screenAge = Math.max(0, t - this.screenEnteredAt);

    const bleed: LogicalViewportBounds = options.bleed ?? metrics.bleed ?? {
      left: 0,
      top: 0,
      right: LOGICAL_WIDTH,
      bottom: LOGICAL_HEIGHT,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
    };
    const insetTop = metrics.screenSafeInset?.top ?? metrics.safeArea.top;
    const insetBottom = metrics.screenSafeInset?.bottom ?? metrics.safeArea.bottom;
    const viewSafeTop = bleed.top + Math.max(12, insetTop);
    const viewSafeBottom = bleed.bottom - Math.max(12, insetBottom);
    const safeTop = Math.max(12, metrics.safeArea.top);
    const safeBottom = Math.max(12, metrics.safeArea.bottom);
    const hasCapsule = metrics.capsuleClearanceRight > 0;
    const capsuleRight = hasCapsule
      ? LOGICAL_WIDTH - Math.max(96, metrics.capsuleClearanceRight)
      : LOGICAL_WIDTH - 16;
    const capsuleBottom = hasCapsule
      ? Math.max(viewSafeTop + 44, metrics.capsuleClearanceBottom)
      : viewSafeTop + 56;

    const shake = vfx.getShakeOffset();

    ctx.save();
    // Clip to full-bleed viewport bounds (no black/dark bars on 20:9 or 4:3!)
    ctx.beginPath();
    ctx.rect(bleed.left, bleed.top, bleed.width, bleed.height);
    ctx.clip();

    // Fast path: full-screen Tur Kuliner Bandung Saga Map owns its own cached offscreen tiles!
    if (engine.screen === 'SAGA_MAP') {
      this.sagaMapRenderer.render(
        ctx,
        engine,
        assets,
        strings,
        registry,
        pressedId,
        safeTop,
        safeBottom,
        capsuleRight,
        capsuleBottom,
        t,
        hasCapsule,
        bleed,
        viewSafeTop,
        viewSafeBottom,
      );
      if (vfx.toast) {
        this.drawToast(ctx, vfx.toast, Math.max(viewSafeTop + 162, capsuleBottom + 106));
      }
      ctx.restore();
      return registry.regions;
    }

    // Background + shake
    ctx.save();
    ctx.translate(shake.ox, shake.oy);

    const isCleanStage =
      engine.screen === 'STAGE_INTRO' ||
      engine.screen === 'PLATING_OUTRO' ||
      engine.screen === 'GAME_OVER' ||
      engine.screen === 'DAILY_MISSIONS' ||
      engine.screen === 'DAILY_CHALLENGE' ||
      engine.screen === 'LIGA_JURAGAN';

    const activeBoardId = engine.getActiveBoardId();
    if (engine.screen === 'STAGE_INTRO') {
      // Smooth camera dive settle on the underlying cutting board
      const diveZoom = engine.stageIntroExpress
        ? 1.08 - 0.08 * Math.min(1, engine.stageIntroTimer / Math.max(0.01, engine.stageIntroDuration))
        : 1.12 -
          0.12 *
            Math.max(
              0,
              Math.min(1, (engine.stageIntroTimer - 1.10) / 0.72),
            );
      ctx.save();
      ctx.translate(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.5);
      ctx.scale(diveZoom, diveZoom);
      ctx.translate(-LOGICAL_WIDTH * 0.5, -LOGICAL_HEIGHT * 0.5);
      this.drawBoardBackground(ctx, activeBoardId, assets, t, bleed);
      ctx.restore();
    } else {
      this.drawBoardBackground(ctx, activeBoardId, assets, t, bleed);
    }

    if (!isCleanStage) {
      // Directional bumbu kacang / kecap manis / lime / chili splatters stuck to board
      this.drawSplatters(ctx, vfx);

      if (engine.screen === 'TITLE') {
        this.drawTitleFloaters(ctx, engine, assets);
      } else {
        // Imminent launch anticipation telegraphs along bottom/side margins
        if (engine.screen === 'PLAYING') {
          this.drawTelegraphs(ctx, engine, t);
        }
        // Shockwave rings
        this.drawRings(ctx, vfx);
        // Flying sliced halves & slapstick intact critters behind active whole snacks
        this.drawFlyingHalves(ctx, vfx, assets, t);
        // Active entities in flight
        this.drawActiveEntities(ctx, engine, assets, strings, t);
        // Crisp severance flash streaks
        this.drawSlashFlashes(ctx, vfx);
        // Sparks, crumbs, smoke
        this.drawParticles(ctx, vfx);
        // Tapered crescent blade trail
        this.drawBladeTrail(ctx, vfx.trail, engine.getActiveBladeId(), t);
        // Floating score popups & Sundanese combo banners
        this.drawCallouts(ctx, vfx);
      }
    }

    ctx.restore(); // end shake transform

    // Golden Bumbu Frenzy rim pulse
    if (engine.frenzyTimer > 0 && engine.screen === 'PLAYING') {
      this.drawFrenzyAura(ctx, engine.frenzyTimer, t, bleed);
    }

    // Warm Mode Kuah Hangat broth/scallion rim pulse
    if (engine.kuahTimer > 0 && engine.screen === 'PLAYING') {
      this.drawKuahAura(ctx, engine.kuahTimer, t, bleed);
    }

    // Crisp icy-cyan chill rim tint when Brem Madiun slow-mo is active
    if (engine.chillTimer > 0 && engine.screen === 'PLAYING') {
      const chillAlpha = Math.min(1, engine.chillTimer / 0.35) * (0.20 + Math.sin(t * 7) * 0.05);
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${chillAlpha.toFixed(3)})`;
      ctx.lineWidth = 24;
      ctx.strokeRect(bleed.left + 8, bleed.top + 8, bleed.width - 16, bleed.height - 16);
      ctx.fillStyle = `rgba(125, 211, 252, ${(chillAlpha * 0.25).toFixed(3)})`;
      ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
      ctx.restore();
    }

    // Screen flash overlay (bomb / frenzy / golden)
    if (vfx.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.65, vfx.flashAlpha);
      ctx.fillStyle = vfx.flashColor;
      ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
      ctx.restore();
    }

    // Smooth elastic pop-in scale for modal overlays (0.91 -> 1.02 -> 1.0 over 0.22s)
    const modalP = Math.min(1, screenAge / 0.22);
    const modalScale =
      modalP < 0.7
        ? 0.91 + (modalP / 0.7) * 0.11
        : 1.02 - ((modalP - 0.7) / 0.3) * 0.02;

    // Screen UI layer
    switch (engine.screen) {
      case 'TITLE':
        this.drawTitleOverlay(ctx, engine, assets, strings, registry, pressedId, viewSafeTop, viewSafeBottom, capsuleRight, t, hasCapsule, titleOverride);
        // Live blade trail & sparks right on top of Title UI for Slice-to-Play feedback!
        this.drawSlashFlashes(ctx, vfx);
        this.drawParticles(ctx, vfx);
        this.drawBladeTrail(ctx, vfx.trail, engine.getActiveBladeId(), t);
        break;
      case 'DAILY_CHECKIN':
        this.drawDailyHubModal(ctx, engine, assets, strings, registry, pressedId, modalScale, 'checkin', bleed, options.adBusy, t);
        break;
      case 'DAILY_MISSIONS':
        this.drawDailyHubModal(ctx, engine, assets, strings, registry, pressedId, modalScale, 'missions', bleed, options.adBusy, t);
        break;
      case 'DAILY_CHALLENGE':
        this.drawDailyHubModal(ctx, engine, assets, strings, registry, pressedId, modalScale, 'challenge', bleed, options.adBusy, t);
        break;
      case 'LIGA_JURAGAN':
        this.drawLigaJuraganModal(ctx, engine, assets, strings, registry, pressedId, modalScale, options.metrics, bleed);
        break;
      case 'STAGE_INTRO':
        this.drawStageIntro(ctx, engine, assets, strings, viewSafeTop, viewSafeBottom, t, bleed);
        break;
      case 'PLAYING':
        this.drawPlayingHud(ctx, engine, vfx, assets, strings, registry, pressedId, viewSafeTop, capsuleRight, capsuleBottom, t, hasCapsule);
        break;
      case 'PAUSED':
        this.drawPlayingHud(ctx, engine, vfx, assets, strings, registry, null, viewSafeTop, capsuleRight, capsuleBottom, t, hasCapsule);
        this.drawPausedModal(ctx, engine, assets, strings, registry, pressedId, modalScale, bleed);
        break;
      case 'REVIVE_PROMPT':
        this.drawPlayingHud(ctx, engine, vfx, assets, strings, registry, null, viewSafeTop, capsuleRight, capsuleBottom, t, hasCapsule);
        this.drawReviveModal(ctx, engine, assets, strings, registry, pressedId, options.adBusy, t, modalScale, bleed);
        break;
      case 'PLATING_OUTRO':
        this.drawPlatingOutro(ctx, engine, assets, strings, viewSafeTop, viewSafeBottom, t, bleed);
        break;
      case 'GAME_OVER':
        this.drawGameOverModal(ctx, engine, assets, strings, registry, pressedId, viewSafeTop, viewSafeBottom, options.adBusy, t, screenAge, modalScale, capsuleBottom, hasCapsule, bleed);
        break;
      case 'SHOP':
        this.drawShopScreen(ctx, engine, vfx, assets, strings, registry, pressedId, viewSafeTop, viewSafeBottom, capsuleBottom, options.adBusy, t, bleed);
        break;
    }

    // Floating toast notification (positioned cleanly clear of header & tabs)
    if (vfx.toast) {
      const toastY =
        engine.screen === 'SHOP'
          ? Math.max(viewSafeTop + 56, capsuleBottom - 6)
          : Math.max(viewSafeTop + 66, capsuleBottom + 10);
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
    bleed: LogicalViewportBounds,
  ): void {
    const img = assets.boards[boardId];
    const hasImg = isImageReady(img);
    const cacheW = Math.max(LOGICAL_WIDTH, Math.ceil(bleed.width));
    const cacheH = Math.max(LOGICAL_HEIGHT, Math.ceil(bleed.height));
    const cacheKey = `${boardId}:${hasImg ? 'img' : 'fb'}:${cacheW}x${cacheH}`;

    if (this.createOffscreen) {
      if (!this.boardCache || this.boardCache.key !== cacheKey) {
        const off = this.createOffscreen(cacheW, cacheH);
        const offCtx = off?.getContext('2d', { alpha: false }) ?? off?.getContext('2d');
        if (off && offCtx) {
          this.renderBoardToContext(offCtx, boardId, assets, t, cacheW, cacheH);
          this.boardCache = { key: cacheKey, canvas: off, ctx: offCtx };
        }
      }
      if (this.boardCache) {
        ctx.drawImage(
          this.boardCache.canvas as unknown as CanvasImageSource,
          bleed.left,
          bleed.top,
          bleed.width,
          bleed.height,
        );
        return;
      }
    }

    ctx.save();
    ctx.translate(bleed.left, bleed.top);
    this.renderBoardToContext(ctx, boardId, assets, t, bleed.width, bleed.height);
    ctx.restore();
  }

  private renderBoardToContext(
    ctx: CanvasRenderingContext2D,
    boardId: BoardId,
    assets: LoadedAssets,
    t: number,
    w: number,
    h: number,
  ): void {
    const def = getBoardDef(boardId);
    const img = assets.boards[boardId];

    if (isImageReady(img)) {
      // Aspect-fill cover draw spanning full bleed dimensions
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (w - dw) * 0.5;
      const dy = (h - dh) * 0.5;
      ctx.drawImage(img as unknown as CanvasImageSource, dx, dy, dw, dh);
    } else {
      // Rich procedural wood/festival cutting board fallback
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, def.fallbackTop);
      grad.addColorStop(1, def.fallbackBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(-20, -20, w + 40, h + 40);

      // Subtle vertical wooden planks
      ctx.strokeStyle = def.plankLineColor;
      ctx.lineWidth = 3;
      const plankW = 90;
      for (let x = plankW; x < w; x += plankW) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      // Subtle diagonal decorative weave / glow
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = def.accentColor;
      for (let i = 0; i < 6; i += 1) {
        const y = ((i * 190 + t * 8) % (h + 160)) - 80;
        ctx.beginPath();
        ctx.arc(i % 2 === 0 ? 70 : w - 70, y, 65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle warm readability vignette around edges
    ctx.fillStyle = def.overlayColor;
    ctx.fillRect(0, 0, w, h);

    const vigOuter = Math.max(w, h) * 0.68;
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.24,
      w * 0.5,
      h * 0.5,
      vigOuter,
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(18, 8, 4, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  private drawSplatters(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.splatters.length; i += 1) {
      const s = vfx.splatters[i];
      if (!s.active) continue;
      const alpha = Math.min(1, s.life / 1.15) * 0.78;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = alpha;

      // Directional main splash + forward-flung streaks batched in a single path (zero nested save/restore!)
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, s.radius * 0.96, s.radius * 0.44, 0, 0, Math.PI * 2);
      for (let b = 0; b < s.streakCount; b += 1) {
        const frac = (b / Math.max(1, s.streakCount - 1)) - 0.5;
        const spread = frac * 0.85 + Math.sin(s.seed + b * 2.3) * 0.14;
        const dist = s.radius * (0.68 + 0.65 * Math.abs(Math.sin(s.seed + b * 1.9)));
        const sx = Math.cos(spread) * dist;
        const sy = Math.sin(spread) * dist * 0.68;
        const len = s.radius * (0.28 + 0.2 * Math.abs(Math.cos(s.seed + b)));
        ctx.moveTo(sx + Math.cos(spread) * len, sy + Math.sin(spread) * len);
        ctx.ellipse(sx, sy, len, len * 0.42, spread, 0, Math.PI * 2);
      }
      ctx.fill();

      // Crushed peanut / spice flecks batched in one fill
      ctx.fillStyle = s.secondaryColor;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      for (let k = 0; k < 5; k += 1) {
        const kx = Math.cos(s.seed + k * 1.7) * s.radius * 0.48;
        const ky = Math.sin(s.seed * 1.4 + k * 2.1) * s.radius * 0.24;
        const kr = s.radius * (0.065 + (k % 2) * 0.03);
        ctx.moveTo(kx + kr, ky);
        ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      }
      ctx.fill();

      // Glossy kecap manis curved drizzle across peanut splash
      ctx.strokeStyle = s.color === '#C8823B' ? 'rgba(66, 28, 10, 0.78)' : s.secondaryColor;
      ctx.lineWidth = Math.max(2.2, s.radius * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s.radius * 0.48, -s.radius * 0.08);
      ctx.quadraticCurveTo(0, s.radius * 0.16, s.radius * 0.56, -s.radius * 0.06);
      ctx.stroke();

      // Tiny wet specular sheen arc
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.34)';
      ctx.lineWidth = Math.max(1.8, s.radius * 0.06);
      ctx.beginPath();
      ctx.arc(-s.radius * 0.18, -s.radius * 0.1, s.radius * 0.24, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawTelegraphs(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    t: number,
  ): void {
    const telegraphs = engine.getUpcomingTelegraphs();
    for (let i = 0; i < telegraphs.length; i += 1) {
      const tg = telegraphs[i];
      const isBomb = tg.entityId === 'cabai_bomb';
      const isGosong = tg.entityId === 'batagor_gosong';
      const isSpecial = tg.entityId === 'jeruk_limau' || tg.entityId === 'batagor_emas';
      const color = isBomb
        ? '#FF4D4D'
        : isGosong
          ? '#9E9494'
          : isSpecial
            ? '#FFE04A'
            : '#FFD680';
      const pulse = 0.75 + Math.sin(t * 24 + i) * 0.25;
      const alpha = Math.max(0, Math.min(1, tg.progress * (isBomb ? 0.92 : isSpecial ? 0.78 : 0.42) * pulse));
      const r = (isBomb ? 38 : isSpecial ? 32 : 24) * (0.6 + tg.progress * 0.5);

      ctx.save();
      ctx.translate(tg.x, tg.y);
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha * 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.62;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      if (isBomb || isSpecial) {
        ctx.globalAlpha = alpha;
        // Directional chevron arrow pointing into playfield
        if (tg.side === 'left') ctx.rotate(Math.PI * 0.5);
        else if (tg.side === 'right') ctx.rotate(-Math.PI * 0.5);
        const bob = (1 - tg.progress) * 6;
        ctx.strokeStyle = isBomb ? '#FFF2D6' : '#FFFDE0';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-9, -4 - bob);
        ctx.lineTo(0, -13 - bob);
        ctx.lineTo(9, -4 - bob);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSlashFlashes(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.slashFlashes.length; i += 1) {
      const f = vfx.slashFlashes[i];
      if (!f.active) continue;
      const ratio = Math.max(0, f.life / f.maxLife);
      const halfLen = f.length * 0.5 * (0.72 + (1 - ratio) * 0.42);
      const thickness = 11 * ratio;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.globalAlpha = Math.min(1, ratio * 1.1);

      // Outer tinted severance flash diamond
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.moveTo(-halfLen, 0);
      ctx.quadraticCurveTo(0, -thickness * 1.4, halfLen, 0);
      ctx.quadraticCurveTo(0, thickness * 1.4, -halfLen, 0);
      ctx.closePath();
      ctx.fill();

      // Blazing razor white core
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.85, 0);
      ctx.quadraticCurveTo(0, -thickness * 0.62, halfLen * 0.85, 0);
      ctx.quadraticCurveTo(0, thickness * 0.62, -halfLen * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D, vfx: VfxSystem): void {
    for (let i = 0; i < vfx.rings.length; i += 1) {
      const r = vfx.rings[i];
      if (!r.active) continue;
      const alpha = Math.max(0, r.life / r.maxLife);
      const isSmokeRing =
        r.color === '#4A4545' || r.color === '#5C5454' || r.color === '#2B1E1A';
      ctx.save();
      if (!isSmokeRing) {
        ctx.globalCompositeOperation = 'lighter';
      }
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
      ctx.globalAlpha = 0.94;
      this.drawEntitySprite(ctx, f.entityId, f.x, f.y, f.radius * 0.84, f.rotation, assets, engine.getAnimClock());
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

      // Clean soft concentric backlighting only on specials (zero per-frame gradient allocations!)
      if (e.entityId === 'batagor_emas') {
        const pulse = 1 + Math.sin(t * 9 + e.pulsePhase) * 0.1;
        const r = e.radius * 1.55 * pulse;
        ctx.save();
        ctx.fillStyle = '#FFE85C';
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.entityId === 'jeruk_limau') {
        const pulse = 1 + Math.sin(t * 7 + e.pulsePhase) * 0.1;
        const r = e.radius * 1.42 * pulse;
        ctx.save();
        ctx.fillStyle = '#9EF01A';
        ctx.globalAlpha = 0.20;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.30;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.entityId === 'batagor_kuah') {
        const pulse = 1 + Math.sin(t * 6.5 + e.pulsePhase) * 0.1;
        const r = e.radius * 1.50 * pulse;
        ctx.save();
        ctx.fillStyle = '#FCD34D';
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#86EFAC';
        ctx.globalAlpha = 0.26;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r * 0.66, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.entityId === 'pare_pahit') {
        const pulse = 1 + Math.sin(t * 8 + e.pulsePhase) * 0.08;
        const r = e.radius * 1.32 * pulse;
        ctx.save();
        ctx.fillStyle = '#84CC16';
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw actual entity sprite or kawaii vector fallback
      let drawRot = e.rotation;
      let drawRadius = e.radius;
      if (e.entityId === 'kecoa') {
        drawRadius = e.radius * (1 + Math.sin(t * 40 + e.pulsePhase) * 0.05);
      } else if (e.entityId === 'cicak') {
        drawRot = e.rotation + Math.sin(t * 18 + e.pulsePhase) * 0.14;
      } else if (e.isMini) {
        drawRadius = e.radius * (1 + Math.sin(t * 22 + e.pulsePhase) * 0.06);
      }
      this.drawEntitySprite(ctx, e.entityId, e.x, e.y, drawRadius, drawRot, assets, t);

      // Golden piñata prompt ribbon while hovering
      if (e.entityId === 'batagor_emas' && e.hoverTimer > 0) {
        const bob = Math.sin(t * 14) * 4;
        drawOutlinedText(
          ctx,
          strings.goldenHintLabel,
          e.x,
          e.y - e.radius - 20 + bob,
          `900 18px ${getFontFamily()}`,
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

    // Subtle soft drop shadow offset downward (zero nested save/restore!)
    ctx.fillStyle = 'rgba(20, 8, 2, 0.28)';
    ctx.beginPath();
    ctx.arc(6, 10, radius * 0.92, 0, Math.PI * 2);
    ctx.fill();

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
    } else if (entityId === 'cicak') {
      // Cartoon gecko silhouette
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.1, r * 0.36, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.68, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.quadraticCurveTo(r * 0.35, r * 0.9, -r * 0.1, r * 1.05);
      ctx.stroke();
      ctx.restore();
      return;
    } else if (entityId === 'kecoa') {
      // Cartoon flying roach with spread wings
      ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-r * 0.52, 0, r * 0.48, r * 0.24, -0.45, 0, Math.PI * 2);
      ctx.ellipse(r * 0.52, 0, r * 0.48, r * 0.24, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.fallbackFill;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.34, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    } else if (entityId === 'pesawat_kertas') {
      // Crisp white notebook paper plane
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.96, -r * 0.55);
      ctx.lineTo(-r * 0.9, -r * 0.05);
      ctx.lineTo(-r * 0.1, r * 0.25);
      ctx.lineTo(0.15 * r, r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.9, -r * 0.52);
      ctx.lineTo(-r * 0.1, r * 0.25);
      ctx.stroke();
      ctx.restore();
      return;
    } else if (entityId === 'garpu_somay') {
      // Aluminum street-vendor fork
      ctx.rotate(-0.65);
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      roundedRectPath(ctx, -r * 0.14, -r * 0.1, r * 0.28, r * 1.0, r * 0.1);
      ctx.fill();
      ctx.stroke();
      roundedRectPath(ctx, -r * 0.32, -r * 0.42, r * 0.64, r * 0.38, r * 0.14);
      ctx.fill();
      ctx.stroke();
      for (const px of [-0.22, 0, 0.22]) {
        roundedRectPath(ctx, px * r - 4, -r * 0.95, 8, r * 0.58, 4);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    } else if (entityId === 'telor_mentah') {
      // Brown raw egg with crack + blue sweat drop
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.72, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#2C1408';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(-2, -6);
      ctx.lineTo(6, -15);
      ctx.lineTo(12, -5);
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(r * 0.78, -r * 0.45, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    } else if (entityId === 'sendal_jepit') {
      // Kid's cyan-strap flip-flop
      ctx.rotate(-0.35);
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#0C4A6E';
      ctx.lineWidth = 3.5;
      roundedRectPath(ctx, -r * 0.44, -r * 0.88, r * 0.88, r * 1.76, r * 0.42);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = def.fallbackAccent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(-r * 0.34, r * 0.14);
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.34, r * 0.14);
      ctx.stroke();
      ctx.restore();
      return;
    } else if (entityId === 'cireng') {
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.92, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.fallbackAccent;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.25, r * 0.62, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (entityId === 'gehu_jeletot') {
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      roundedRectPath(ctx, -r * 0.78, -r * 0.62, r * 1.56, r * 1.24, r * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.fallbackAccent;
      ctx.beginPath();
      ctx.ellipse(r * 0.2, -r * 0.68, r * 0.34, r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (entityId === 'odading') {
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.92, r * 0.68, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.fallbackAccent;
      for (const sx of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.ellipse(sx, -r * 0.35, 3, 2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (entityId === 'bala_bala') {
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      drawStarPath(ctx, 0, 0, 9, r * 0.95, r * 0.78);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.fallbackAccent;
      ctx.beginPath();
      ctx.arc(-10, -8, 5, 0, Math.PI * 2);
      ctx.arc(14, 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (entityId === 'cimol_meletus') {
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      for (const [ox, oy] of [[-r * 0.36, r * 0.22], [r * 0.36, r * 0.22], [0, -r * 0.34]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    } else if (entityId === 'batagor_kuah') {
      // Plump steamed ivory siomay dumpling fallback with carrot & scallion garnish
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#6B3A19';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.56);
      ctx.quadraticCurveTo(-r * 0.88, -r * 0.05, -r * 0.56, -r * 0.64);
      ctx.quadraticCurveTo(-r * 0.24, -r * 0.82, 0, -r * 0.62);
      ctx.quadraticCurveTo(r * 0.24, -r * 0.82, r * 0.56, -r * 0.64);
      ctx.quadraticCurveTo(r * 0.88, -r * 0.05, r * 0.62, r * 0.56);
      ctx.quadraticCurveTo(0, r * 0.82, -r * 0.62, r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft cream pleat crease lines
      ctx.strokeStyle = '#DFC69E';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 0.42);
      ctx.quadraticCurveTo(-r * 0.46, -r * 0.14, -r * 0.38, r * 0.04);
      ctx.moveTo(r * 0.34, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.46, -r * 0.14, r * 0.38, r * 0.04);
      ctx.stroke();

      // Grated carrot crown & scallion rings on top
      ctx.fillStyle = def.fallbackAccent;
      ctx.beginPath();
      ctx.arc(-r * 0.06, -r * 0.48, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(r * 0.16, -r * 0.44, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.04, -r * 0.34, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
    } else if (entityId === 'pare_pahit') {
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.56, r * 0.92, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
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
    t: number,
  ): void {
    for (let i = 0; i < vfx.halves.length; i += 1) {
      const h = vfx.halves[i];
      if (!h.active) continue;
      const alpha = Math.min(1, h.life / 0.45);
      const def = getEntityDef(h.entityId);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(h.x, h.y);

      if (h.mode === 'cicak_flee') {
        const bodyImg = assets.props.cicakBody ?? assets.sprites.cicak;
        const wiggle = Math.sin(t * 28 + h.wigglePhase) * 0.16;
        const facing = h.vx >= 0 ? 1 : -1;
        ctx.rotate(h.rotation + wiggle);
        ctx.scale(facing, 1);
        const size = h.radius * def.spriteScale;
        if (isImageReady(bodyImg)) {
          ctx.drawImage(bodyImg as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
        } else {
          this.drawFallbackEntityVector(ctx, h.entityId, h.radius, 0);
        }
        // Cute cartoon panic sweat drops & startled shock lines beside head
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(-size * 0.24, -size * 0.34, 4.5, 6.8, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.ellipse(-size * 0.36, -size * 0.20, 3.2, 4.6, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(size * 0.28, -size * 0.30);
        ctx.lineTo(size * 0.42, -size * 0.38);
        ctx.moveTo(size * 0.30, -size * 0.18);
        ctx.lineTo(size * 0.46, -size * 0.18);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (h.mode === 'cicak_tail') {
        const tailImg = assets.props.cicakTail;
        const wag = Math.sin(t * 32 + h.wigglePhase) * 0.48;
        ctx.rotate(h.rotation + wag);
        const size = h.radius * def.spriteScale * 0.72;
        if (isImageReady(tailImg)) {
          ctx.drawImage(tailImg as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
        } else {
          ctx.strokeStyle = '#A8C686';
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-size * 0.25, size * 0.25);
          ctx.quadraticCurveTo(0, -size * 0.2, size * 0.25, -size * 0.12);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (h.mode === 'kecoa_bonk') {
        const roachImg = assets.sprites.kecoa;
        ctx.save();
        ctx.rotate(h.rotation);
        const size = h.radius * def.spriteScale;
        if (isImageReady(roachImg)) {
          ctx.drawImage(roachImg as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
        } else {
          this.drawFallbackEntityVector(ctx, h.entityId, h.radius, 0);
        }
        ctx.restore();
        // 3 orbiting yellow dizzy cartoon stars
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.4;
        for (let sIdx = 0; sIdx < 3; sIdx += 1) {
          const ang = t * 9 + h.wigglePhase + (sIdx * Math.PI * 2) / 3;
          const sx = Math.cos(ang) * (h.radius * 0.98);
          const sy = Math.sin(ang) * (h.radius * 0.48) - h.radius * 0.55;
          drawStarPath(ctx, sx, sy, 4, 7.5, 2.8);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      // Standard L/R sliced halves (food & inanimate comedy props ONLY)
      const halfEntry = assets.halves[h.entityId as HalvedEntityId];
      const img = halfEntry ? halfEntry[h.side] : undefined;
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
    ctx.save();
    for (let i = 0; i < vfx.particles.length; i += 1) {
      const p = vfx.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'star') {
        ctx.globalCompositeOperation = 'lighter';
        drawStarPath(ctx, 0, 0, 4, p.size * 1.35, p.size * 0.45);
        ctx.fill();
      } else if (p.shape === 'diamond') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.72, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.72, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.8);
      }

      ctx.restore();
    }
    ctx.restore();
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
    const n = Math.min(points.length, MAX_TRAIL_BUF);
    if (n < 2) return;

    const maxHalfW = Math.max(10, blade.trailWidth * 0.88);
    let maxLifeRatio = 0;

    if (blade.trailStyle === 'scissor') {
      for (let i = 0; i < n; i += 1) {
        const p = points[i];
        const prev = points[i > 0 ? i - 1 : 0];
        const next = points[i < n - 1 ? i + 1 : n - 1];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        const u = i / (n - 1);
        // Converge cleanly at tail (0) and tip (1) like twin steel shears closing to a snip!
        const env = Math.pow(u, 0.8) * Math.pow(1 - u * 0.45, 0.68);
        const closeFactor = Math.sin(u * Math.PI);
        const lifeRatio = Math.max(0, 1 - p.age / Math.max(0.01, p.maxAge));
        if (lifeRatio > maxLifeRatio) maxLifeRatio = lifeRatio;

        const gap = Math.max(1.2, 6.8 * closeFactor * lifeRatio);
        const bladeW = Math.max(1.8, 7.6 * env * lifeRatio);
        const innerW = bladeW * 0.42;

        // Left blade outer/inner bounds
        this.trailOuterLX[i] = p.x + nx * (gap + bladeW);
        this.trailOuterLY[i] = p.y + ny * (gap + bladeW);
        this.trailEdgeLX[i] = p.x + nx * gap;
        this.trailEdgeLY[i] = p.y + ny * gap;
        this.trailInnerLX[i] = p.x + nx * (gap + innerW);
        this.trailInnerLY[i] = p.y + ny * (gap + innerW);

        // Right blade outer/inner bounds
        this.trailOuterRX[i] = p.x - nx * (gap + bladeW);
        this.trailOuterRY[i] = p.y - ny * (gap + bladeW);
        this.trailEdgeRX[i] = p.x - nx * gap;
        this.trailEdgeRY[i] = p.y - ny * gap;
        this.trailInnerRX[i] = p.x - nx * (gap + innerW);
        this.trailInnerRY[i] = p.y - ny * (gap + innerW);
      }

      const traceBand = (
        ax: Float32Array,
        ay: Float32Array,
        bx: Float32Array,
        by: Float32Array,
      ) => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < n; i += 1) {
          ctx.lineTo(ax[i], ay[i]);
        }
        ctx.lineTo(points[n - 1].x, points[n - 1].y);
        for (let i = n - 2; i >= 1; i -= 1) {
          ctx.lineTo(bx[i], by[i]);
        }
        ctx.closePath();
      };

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Dark-steel outer bevel edges for twin blades (source-over silhouette)
      ctx.globalAlpha = Math.min(0.65, maxLifeRatio * 0.62);
      ctx.fillStyle = '#475569';
      traceBand(this.trailOuterLX, this.trailOuterLY, this.trailEdgeLX, this.trailEdgeLY);
      ctx.fill();
      traceBand(this.trailEdgeRX, this.trailEdgeRY, this.trailOuterRX, this.trailOuterRY);
      ctx.fill();

      // Additive lighter pass for brushed metallic glow, razor-white core, and X-snip tip glint
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.75, maxLifeRatio * 0.58);
      ctx.fillStyle = blade.glowColor;
      traceBand(this.trailOuterLX, this.trailOuterLY, this.trailInnerLX, this.trailInnerLY);
      ctx.fill();
      traceBand(this.trailInnerRX, this.trailInnerRY, this.trailOuterRX, this.trailOuterRY);
      ctx.fill();

      ctx.globalAlpha = Math.min(0.95, maxLifeRatio * 0.88);
      ctx.fillStyle = blade.coreColor;
      traceBand(this.trailInnerLX, this.trailInnerLY, this.trailEdgeLX, this.trailEdgeLY);
      ctx.fill();
      traceBand(this.trailEdgeRX, this.trailEdgeRY, this.trailInnerRX, this.trailInnerRY);
      ctx.fill();

      // Metallic X-snip glint + golden crust spark at the scissor tip
      const tip = points[n - 1];
      const prevTip = points[n - 2];
      const tipAngle = Math.atan2(tip.y - prevTip.y, tip.x - prevTip.x);
      const tipAlpha = Math.max(0, 1 - tip.age / Math.max(0.01, tip.maxAge));
      if (tipAlpha > 0.12) {
        ctx.translate(tip.x, tip.y);
        ctx.rotate(tipAngle);
        ctx.globalAlpha = tipAlpha;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3 * tipAlpha;
        const arm = 15 * tipAlpha;
        ctx.beginPath();
        ctx.moveTo(-arm * 0.9, -arm * 0.45);
        ctx.lineTo(arm * 0.9, arm * 0.45);
        ctx.moveTo(-arm * 0.9, arm * 0.45);
        ctx.lineTo(arm * 0.9, -arm * 0.45);
        ctx.stroke();
        ctx.fillStyle = blade.sparkColor;
        drawStarPath(ctx, 0, 0, 4, 9 * tipAlpha, 3 * tipAlpha);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    for (let i = 0; i < n; i += 1) {
      const p = points[i];
      const prev = points[i > 0 ? i - 1 : 0];
      const next = points[i < n - 1 ? i + 1 : n - 1];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const u = i / (n - 1);
      // Taper cleanly to razor point at tail (0) and tip (1), swelling wide near head (~0.8)
      const env = Math.pow(u, 0.85) * Math.pow(1 - u * 0.42, 0.6);
      const lifeRatio = Math.max(0, 1 - p.age / Math.max(0.01, p.maxAge));
      if (lifeRatio > maxLifeRatio) maxLifeRatio = lifeRatio;

      const wobble =
        blade.trailStyle === 'flame'
          ? Math.sin(t * 42 + i * 1.45) * 3.8 * env * lifeRatio
          : blade.trailStyle === 'dragon'
            ? Math.sin(t * 30 + i * 0.95) * 2.6 * env * lifeRatio
            : blade.trailStyle === 'kujang'
              ? Math.sin(u * Math.PI * 1.35) * 5.2 * env * lifeRatio
              : blade.trailStyle === 'tropical'
                ? Math.sin(t * 28 + i * 1.1) * 2.2 * env * lifeRatio
                : 0;

      const wOuter = maxHalfW * env * lifeRatio;
      const wEdge = wOuter * 0.64;
      const wInner = Math.max(0.8, wOuter * 0.34);

      this.trailOuterLX[i] = p.x + nx * (wOuter + wobble);
      this.trailOuterLY[i] = p.y + ny * (wOuter + wobble);
      this.trailOuterRX[i] = p.x - nx * (wOuter - wobble * 0.4);
      this.trailOuterRY[i] = p.y - ny * (wOuter - wobble * 0.4);
      this.trailEdgeLX[i] = p.x + nx * wEdge;
      this.trailEdgeLY[i] = p.y + ny * wEdge;
      this.trailEdgeRX[i] = p.x - nx * wEdge;
      this.trailEdgeRY[i] = p.y - ny * wEdge;
      this.trailInnerLX[i] = p.x + nx * wInner;
      this.trailInnerLY[i] = p.y + ny * wInner;
      this.trailInnerRX[i] = p.x - nx * wInner;
      this.trailInnerRY[i] = p.y - ny * wInner;
    }

    const traceRibbon = (
      lx: Float32Array,
      ly: Float32Array,
      rx: Float32Array,
      ry: Float32Array,
    ) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < n; i += 1) {
        ctx.lineTo(lx[i], ly[i]);
      }
      ctx.lineTo(points[n - 1].x, points[n - 1].y);
      for (let i = n - 2; i >= 1; i -= 1) {
        ctx.lineTo(rx[i], ry[i]);
      }
      ctx.closePath();
    };

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Subtle grounded base silhouette in source-over so blades read over bright sunlit boards
    ctx.globalAlpha = Math.min(0.45, maxLifeRatio * 0.36);
    ctx.fillStyle = blade.glowColor;
    traceRibbon(this.trailOuterLX, this.trailOuterLY, this.trailOuterRX, this.trailOuterRY);
    ctx.fill();

    // Additive lighter glow pass for outer aura, accent edge, razor core & tip glint
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.68, maxLifeRatio * 0.56);
    ctx.fillStyle = blade.glowColor;
    traceRibbon(this.trailOuterLX, this.trailOuterLY, this.trailOuterRX, this.trailOuterRY);
    ctx.fill();

    // Secondary accent edge ribbon for themed Sundanese blades
    if (blade.trailStyle !== 'steel') {
      ctx.globalAlpha = Math.min(0.75, maxLifeRatio * 0.62);
      ctx.fillStyle = blade.accentColor;
      traceRibbon(this.trailEdgeLX, this.trailEdgeLY, this.trailEdgeRX, this.trailEdgeRY);
      ctx.fill();
    }

    // Razor bright core
    ctx.globalAlpha = Math.min(0.98, maxLifeRatio * 0.92);
    ctx.fillStyle = blade.coreColor;
    traceRibbon(this.trailInnerLX, this.trailInnerLY, this.trailInnerRX, this.trailInnerRY);
    ctx.fill();

    // Gleaming star glint at tip for Sumpit Emas / Golok Sunda
    const tip = points[n - 1];
    const tipAlpha = Math.max(0, 1 - tip.age / Math.max(0.01, tip.maxAge));
    if (tipAlpha > 0.12) {
      if (blade.trailStyle === 'dragon') {
        ctx.globalAlpha = tipAlpha;
        ctx.fillStyle = '#FFFDF0';
        drawStarPath(ctx, tip.x, tip.y, 4, 16 * tipAlpha, 5 * tipAlpha);
        ctx.fill();
      } else if (blade.trailStyle === 'bamboo') {
        ctx.globalAlpha = tipAlpha * 0.9;
        ctx.fillStyle = '#B8FFD2';
        drawStarPath(ctx, tip.x, tip.y, 4, 11 * tipAlpha, 3.5 * tipAlpha);
        ctx.fill();
      } else if (blade.trailStyle === 'tropical') {
        // Sunny pineapple star sparkles floating along the trailing citrus ribbon
        const step = Math.max(1, Math.floor((n - 1) / 3));
        for (let sIdx = step; sIdx < n; sIdx += step) {
          const sp = points[sIdx];
          const sa = Math.max(0, 1 - sp.age / Math.max(0.01, sp.maxAge));
          if (sa <= 0.1) continue;
          ctx.globalAlpha = sa * 0.85;
          ctx.fillStyle = sIdx % 2 === 0 ? '#FEF08A' : '#BEF264';
          drawStarPath(ctx, sp.x + Math.sin(t * 14 + sIdx) * 8, sp.y - 6, 4, 8.5 * sa, 3 * sa);
          ctx.fill();
        }
        ctx.globalAlpha = tipAlpha;
        ctx.fillStyle = '#FFFBEB';
        drawStarPath(ctx, tip.x, tip.y, 4, 13 * tipAlpha, 4.2 * tipAlpha);
        ctx.fill();
      } else if (blade.trailStyle === 'kujang') {
        // Crimson-amber Sundanese heritage crescent glint at blade tip
        const prevTip = points[n - 2];
        const ang = Math.atan2(tip.y - prevTip.y, tip.x - prevTip.x);
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(ang);
        ctx.globalAlpha = tipAlpha * 0.95;
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, 0, 12 * tipAlpha, -Math.PI * 0.65, Math.PI * 0.65, false);
        ctx.arc(-4.5 * tipAlpha, 0, 8.5 * tipAlpha, Math.PI * 0.55, -Math.PI * 0.55, true);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FCA5A5';
        drawStarPath(ctx, 4 * tipAlpha, 0, 4, 8.5 * tipAlpha, 2.8 * tipAlpha);
        ctx.fill();
        ctx.restore();
      } else if (blade.trailStyle === 'wayang') {
        // Teal-gold Javanese wayang diamond sparkles along the trailing arc
        const step = Math.max(1, Math.floor((n - 1) / 3));
        for (let sIdx = step; sIdx < n; sIdx += step) {
          const sp = points[sIdx];
          const sa = Math.max(0, 1 - sp.age / Math.max(0.01, sp.maxAge));
          if (sa <= 0.1) continue;
          ctx.globalAlpha = sa * 0.9;
          ctx.fillStyle = sIdx % 2 === 0 ? '#FCD34D' : '#5EEAD4';
          drawStarPath(ctx, sp.x, sp.y + Math.sin(t * 11 + sIdx) * 6, 4, 9 * sa, 2.4 * sa);
          ctx.fill();
        }
        ctx.globalAlpha = tipAlpha;
        ctx.fillStyle = '#FEF08A';
        drawStarPath(ctx, tip.x, tip.y, 4, 15 * tipAlpha, 3.8 * tipAlpha);
        ctx.fill();
      } else if (blade.trailStyle === 'suroboyo') {
        // Emerald-cyan wide coastal splash droplets + gleaming tip star
        const step = Math.max(1, Math.floor((n - 1) / 4));
        for (let sIdx = step; sIdx < n; sIdx += step) {
          const sp = points[sIdx];
          const sa = Math.max(0, 1 - sp.age / Math.max(0.01, sp.maxAge));
          if (sa <= 0.1) continue;
          ctx.globalAlpha = sa * 0.85;
          ctx.fillStyle = sIdx % 2 === 0 ? '#6EE7B7' : '#67E8F9';
          ctx.beginPath();
          ctx.arc(sp.x + Math.cos(t * 12 + sIdx) * 7, sp.y + Math.sin(t * 12 + sIdx) * 5, 4.2 * sa, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = tipAlpha;
        ctx.fillStyle = '#ECFEFF';
        drawStarPath(ctx, tip.x, tip.y, 4, 14 * tipAlpha, 4.4 * tipAlpha);
        ctx.fill();
      }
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
          `900 ${c.fontSize}px ${getFontFamily()}`,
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
            `900 ${Math.round(c.fontSize * 0.44)}px ${getFontFamily()}`,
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
          `900 ${c.fontSize}px ${getFontFamily()}`,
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
            `800 15px ${getFontFamily()}`,
            '#FFE875',
            c.strokeColor,
            4,
          );
        }
      }

      ctx.restore();
    }
  }

  private drawFrenzyAura(
    ctx: CanvasRenderingContext2D,
    frenzyTimer: number,
    t: number,
    bleed: LogicalViewportBounds,
  ): void {
    const pulse = 0.55 + Math.sin(t * 10) * 0.25;
    const strength = Math.min(1, frenzyTimer / 0.8) * pulse;
    ctx.save();
    const borderGrad = ctx.createLinearGradient(bleed.left, bleed.top, bleed.right, bleed.bottom);
    borderGrad.addColorStop(0, `rgba(255, 224, 66, ${0.75 * strength})`);
    borderGrad.addColorStop(0.5, `rgba(127, 216, 59, ${0.65 * strength})`);
    borderGrad.addColorStop(1, `rgba(255, 162, 0, ${0.78 * strength})`);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 16;
    ctx.strokeRect(bleed.left + 8, bleed.top + 8, bleed.width - 16, bleed.height - 16);
    ctx.restore();
  }

  private drawKuahAura(
    ctx: CanvasRenderingContext2D,
    kuahTimer: number,
    t: number,
    bleed: LogicalViewportBounds,
  ): void {
    const pulse = 0.58 + Math.sin(t * 7.5) * 0.22;
    const strength = Math.min(1, kuahTimer / 0.7) * pulse;
    ctx.save();
    ctx.strokeStyle = `rgba(252, 211, 77, ${0.62 * strength})`;
    ctx.lineWidth = 16;
    ctx.strokeRect(bleed.left + 8, bleed.top + 8, bleed.width - 16, bleed.height - 16);
    ctx.strokeStyle = `rgba(74, 222, 128, ${0.52 * strength})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(bleed.left + 18, bleed.top + 18, bleed.width - 36, bleed.height - 36);
    // Gentle warm rising edge haze at bottom & top
    ctx.fillStyle = `rgba(254, 243, 199, ${0.14 * strength})`;
    ctx.fillRect(bleed.left, bleed.top, bleed.width, 26);
    ctx.fillRect(bleed.left, bleed.bottom - 30, bleed.width, 30);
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
      fontSpec(900, 18),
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
    uiAtlas?: PlatformImage,
  ): void {
    if (drawAtlasIcon(ctx, uiAtlas, muted ? 'speaker_off' : 'speaker_on', cx, cy, 26)) {
      return;
    }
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
    uiAtlas?: PlatformImage,
  ): void {
    if (drawAtlasIcon(ctx, uiAtlas, 'pause', cx, cy, 24)) {
      return;
    }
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
    viewSafeTop: number,
    viewSafeBottom: number,
    capsuleRight: number,
    t: number,
    hasCapsule = true,
    titleOverride?: string,
  ): void {
    const uiAtlas = assets.icons.uiAtlas;
    const hasAtlas = isImageReady(uiAtlas);

    // Top bar: left-packed clear of TikTok capsule, or balanced left/right on fullscreen native Android
    const topY = viewSafeTop + 8;
    const coinW = hasCapsule ? Math.min(138, Math.max(106, capsuleRight - 148)) : 142;
    this.drawCoinPill(ctx, 16, topY, coinW, 40, engine.save.coins, assets);

    const langRect = hasCapsule
      ? { x: 16 + coinW + 8 + 50 + 8, y: topY, w: 54, h: 40 }
      : { x: LOGICAL_WIDTH - 16 - 54, y: topY, w: 54, h: 40 };
    const soundRect = hasCapsule
      ? { x: 16 + coinW + 8, y: topY, w: 50, h: 40 }
      : { x: langRect.x - 8 - 50, y: topY, w: 50, h: 40 };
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
      uiAtlas,
    );
    registry.add('toggle_mute', soundRect);

    drawButton(ctx, langRect, s.toggleLangLabel, {
      theme: 'cream',
      fontSize: 15,
      radius: 14,
      pressed: pressedId === 'toggle_lang',
    });
    registry.add('toggle_lang', langRect);

    // Warm rotating sunbeam halo behind logo
    ctx.save();
    ctx.translate(LOGICAL_WIDTH * 0.5, 214);
    ctx.rotate(t * 0.14);
    ctx.fillStyle = 'rgba(255, 221, 102, 0.14)';
    for (let i = 0; i < 10; i += 1) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -160);
      ctx.lineTo(22, -160);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Floating logo emblem (preserve native aspect ratio!)
    const bob = Math.sin(t * 2.4) * 6;
    const logoImg = assets.icons.logo;
    if (isImageReady(logoImg)) {
      const maxLogo = 192;
      const lScale = Math.min(maxLogo / logoImg.width, maxLogo / logoImg.height);
      const lw = logoImg.width * lScale;
      const lh = logoImg.height * lScale;
      ctx.drawImage(
        logoImg as unknown as CanvasImageSource,
        LOGICAL_WIDTH * 0.5 - lw * 0.5,
        211 + bob - lh * 0.5,
        lw,
        lh,
      );
    } else {
      ctx.save();
      ctx.translate(LOGICAL_WIDTH * 0.5, 210 + bob);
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

    // Hero stylized title banner with subtle dynamic tilt
    ctx.save();
    ctx.translate(LOGICAL_WIDTH * 0.5, 342);
    ctx.rotate(-0.02 + Math.sin(t * 1.4) * 0.008);
    const titleGrad = ctx.createLinearGradient(0, -28, 0, 26);
    titleGrad.addColorStop(0, '#FFF9C4');
    titleGrad.addColorStop(0.55, '#FFD036');
    titleGrad.addColorStop(1, '#F27D16');
    drawAutoFitOutlinedText(
      ctx,
      titleOverride ?? s.titleMain,
      0,
      0,
      468,
      44,
      26,
      900,
      titleGrad,
      '#3A1604',
      11,
    );
    ctx.restore();

    // Subtitle ribbon + playful Slice-to-Play cue
    drawRoundedRect(ctx, 118, 376, 304, 34, 17, 'rgba(58, 25, 8, 0.90)', '#FFD43B', 2.5);
    drawOutlinedText(ctx, s.titleSub, LOGICAL_WIDTH * 0.5, 393, fontSpec(800, 16), '#FFF3D1', '#240D02', 3);

    const cueAlpha = 0.8 + Math.sin(t * 4.2) * 0.2;
    ctx.save();
    ctx.globalAlpha = cueAlpha;
    drawRoundedRect(ctx, 152, 419, 236, 28, 14, 'rgba(34, 15, 6, 0.72)', 'rgba(255, 224, 102, 0.45)', 1.5);
    drawOutlinedText(ctx, `✦ ${s.sliceToPlayHint} ✦`, LOGICAL_WIDTH * 0.5, 434, fontSpec(800, 13), '#FFF199', '#1E0B02', 3.5);
    ctx.restore();

    // Main menu CTA stack (exact hitbox coordinates preserved for android-hooks.test.ts!)
    const btnX = 68;
    const btnW = 404;

    const activeRegion = engine.save.saga.activeRegion;
    const sagaProgress = engine.getSagaProgress();
    const pedasOpen = isPedasUnlocked(sagaProgress, activeRegion);
    const normalCount = getNormalStageCount(activeRegion);
    const activeDifficulty =
      pedasOpen && sagaProgress.highestUnlocked >= normalCount + 1 ? 'pedas' : 'normal';
    const activeStageId = getNextUnfinishedStageId(sagaProgress, activeDifficulty, activeRegion);
    const activeStage = getSagaStage(activeStageId, activeRegion);
    const activeChapter = getSagaChapter(activeStage.chapterIndex, activeStage.regionId);
    const chLabel = s.localeCode === 'ID' ? activeChapter.nameId : activeChapter.nameEn;
    const totalStars = getTotalSagaStars(sagaProgress);
    const heroMaxStars = pedasOpen ? SAGA_REGIONS[activeRegion].maxStars : normalCount * 3;
    const heroTitle = activeRegion === 'jabar' ? s.modeSagaJbr : s.modeSaga;

    const sagaRect = { x: btnX, y: 462, w: btnW, h: 90 };
    drawButton(ctx, sagaRect, heroTitle, {
      theme: 'gold',
      subLabel: `${s.sagaChapterPrefix} ${activeChapter.index + 1} · ${activeStage.code} ${chLabel}`,
      badgeText: `★ ${totalStars}/${heroMaxStars}`,
      fontSize: activeRegion === 'jabar' ? 22 : 25,
      leftInset: 58,
      pressed: pressedId === 'open_saga_map',
    });
    this.drawEntitySprite(
      ctx,
      'batagor_emas',
      sagaRect.x + 40,
      sagaRect.y + (pressedId === 'open_saga_map' ? 47 : 43),
      23,
      Math.sin(t * 2.2) * 0.14,
      assets,
      t,
    );
    registry.add('open_saga_map', sagaRect);

    const colGap = 12;
    const halfW = (btnW - colGap) * 0.5;

    const classicRect = { x: btnX, y: 566, w: halfW, h: 78 };
    drawButton(ctx, classicRect, s.modeClassic, {
      theme: 'cream',
      subLabel: `${s.bestLabel} ${engine.save.bestClassic}`,
      fontSize: 20,
      pressed: pressedId === 'play_classic',
    });
    registry.add('play_classic', classicRect);

    const arcadeRect = { x: btnX + halfW + colGap, y: 566, w: halfW, h: 78 };
    drawButton(ctx, arcadeRect, s.modeArcade, {
      theme: 'emerald',
      subLabel: `${s.bestLabel} ${engine.save.bestArcade}`,
      fontSize: 16,
      pressed: pressedId === 'play_arcade',
    });
    registry.add('play_arcade', arcadeRect);

    const shopRect = { x: btnX, y: 658, w: halfW, h: 60 };
    drawButton(ctx, shopRect, s.shopButton, {
      theme: 'wood',
      fontSize: 16,
      leftInset: hasAtlas ? 32 : 0,
      pressed: pressedId === 'open_shop',
    });
    drawAtlasIcon(
      ctx,
      uiAtlas,
      'warung',
      shopRect.x + 26,
      shopRect.y + (pressedId === 'open_shop' ? 32 : 28),
      26,
    );
    registry.add('open_shop', shopRect);

    // Quiet 6.5px hammered-gold dot when player can afford an unowned shop item (zero number clutter!)
    if (!engine.shopDotDismissedThisSession && canAffordAnyShopItem(engine.save)) {
      ctx.save();
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(shopRect.x + shopRect.w - 11, shopRect.y + 11, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3A1804';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    const dailyRect = { x: btnX + halfW + colGap, y: 658, w: halfW, h: 60 };
    drawButton(ctx, dailyRect, s.dailyHubButton, {
      theme: 'cream',
      fontSize: 15,
      leftInset: hasAtlas ? 32 : 0,
      pressed: pressedId === 'open_daily_missions',
    });
    drawAtlasIcon(
      ctx,
      uiAtlas,
      'daily_clipboard',
      dailyRect.x + 26,
      dailyRect.y + (pressedId === 'open_daily_missions' ? 32 : 28),
      26,
    );
    registry.add('open_daily_missions', dailyRect);

    const claimableDaily = countAllDailyHubBadges(engine.save);
    if (claimableDaily > 0) {
      const pulse = 1 + Math.sin(t * 7) * 0.1;
      ctx.save();
      ctx.translate(dailyRect.x + dailyRect.w - 10, dailyRect.y + 10);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DC';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.font = fontSpec(900, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(claimableDaily), 0, 1);
      ctx.restore();
    }

    const ligaRect = { x: 120, y: 730, w: 300, h: 48 };
    drawButton(ctx, ligaRect, s.ligaButton, {
      theme: 'gold',
      badgeText: `${engine.save.unlockedAchievements.length}/${ACHIEVEMENT_LIST.length}`,
      fontSize: 15,
      radius: 16,
      leftInset: hasAtlas ? 30 : 0,
      pressed: pressedId === 'open_liga_juragan',
    });
    drawAtlasIcon(
      ctx,
      uiAtlas,
      'trophy',
      ligaRect.x + 26,
      ligaRect.y + (pressedId === 'open_liga_juragan' ? 26 : 22),
      24,
    );
    registry.add('open_liga_juragan', ligaRect);
    if (countClaimableRecipeRewards(engine.save) > 0) {
      ctx.save();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(ligaRect.x + ligaRect.w - 9, ligaRect.y + 9, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DC';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // Bottom-left Equipped Gear Bar (leaves bottom-right peanut-sauce bowl & lime garnish unobstructed!)
    const activeBladeId = engine.getActiveBladeId();
    const blade = getBladeDef(activeBladeId);
    const gearY = viewSafeBottom - 54;
    const gearRect = { x: 16, y: gearY, w: 326, h: 42 };
    drawRoundedRect(
      ctx,
      gearRect.x,
      gearRect.y + (pressedId === 'open_shop_gear' ? 2 : 0),
      gearRect.w,
      gearRect.h,
      21,
      'rgba(32, 16, 8, 0.84)',
      'rgba(255, 212, 59, 0.58)',
      2,
    );
    // Mini blade swatch glow circle
    ctx.save();
    ctx.fillStyle = blade.glowColor;
    ctx.beginPath();
    ctx.arc(gearRect.x + 22, gearRect.y + 21, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blade.coreColor;
    ctx.beginPath();
    ctx.arc(gearRect.x + 22, gearRect.y + 21, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawOutlinedText(
      ctx,
      `${s.bladeNames[activeBladeId]}  •  ${s.boardNames[engine.save.equippedBoard]}`,
      gearRect.x + 40,
      gearRect.y + 22,
      fontSpec(800, 13),
      '#FFF3D1',
      '#1C0B02',
      2.5,
      'left',
    );
    drawOutlinedText(
      ctx,
      '›',
      gearRect.x + gearRect.w - 16,
      gearRect.y + 20,
      fontSpec(900, 22),
      '#FFD43B',
      '#1C0B02',
      2,
    );
    registry.add('open_shop_gear', gearRect);
  }

  private drawPlayingHud(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    vfx: VfxSystem,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    viewSafeTop: number,
    capsuleRight: number,
    capsuleBottom: number,
    t: number,
    hasCapsule = true,
  ): void {
    const uiAtlas = assets.icons.uiAtlas;
    const topY = viewSafeTop + 8;

    // Clean gameplay top-left: Pause ONLY (Mute moved out to Pause/Title to prevent accidental taps!)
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
      uiAtlas,
    );
    registry.add('pause_game', pauseRect);

    // Elastic-popping Score (or Shift Malam Orders Completed) readout
    const popFrac = Math.max(0, vfx.scorePopTimer / 0.24);
    const scoreScale = 1 + Math.sin(popFrac * Math.PI) * 0.34;
    const isShift = engine.mode === 'shift';
    ctx.save();
    ctx.translate(76, topY + 20);
    ctx.scale(scoreScale, scoreScale);
    drawOutlinedText(
      ctx,
      String(isShift ? engine.shiftOrdersCompleted : engine.score),
      0,
      0,
      fontSpec(900, 42),
      isShift ? '#E9D5FF' : engine.frenzyTimer > 0 ? '#FFE854' : '#FFF7D6',
      isShift ? '#2E1065' : '#2B1203',
      8,
      'left',
    );
    ctx.restore();

    drawOutlinedText(
      ctx,
      isShift
        ? `${s.bestLabel} ${engine.getBestForMode()} · ${engine.shiftTipMultiplier.toFixed(1)}×`
        : `${s.bestLabel} ${engine.getBestForMode()}`,
      78,
      topY + 48,
      fontSpec(800, 13),
      isShift ? '#DDD6FE' : '#FFD98A',
      '#2B1203',
      3.5,
      'left',
    );

    if (engine.frenzyTimer > 0) {
      drawRoundedRect(ctx, 152, topY + 38, 42, 20, 10, '#E67700', '#FFF3A8', 2);
      drawOutlinedText(ctx, '2×', 173, topY + 49, fontSpec(900, 12), '#FFFDE0', '#4A1E00', 2);
    }

    // Mode status (Lives or Timer), clear of TikTok capsule or right-aligned on Android
    const heartW = 36;
    const livesPillW = CLASSIC_START_LIVES * heartW + 16;
    const statusFitsTop = !hasCapsule || capsuleRight >= 384;
    const statusY = statusFitsTop ? topY + 2 : Math.max(topY + 58, capsuleBottom + 8);
    const statusCenterX = !hasCapsule
      ? LOGICAL_WIDTH - 16 - (engine.mode === 'classic' ? livesPillW * 0.5 : 57)
      : statusFitsTop
        ? 314
        : LOGICAL_WIDTH - 76;

    if (engine.mode === 'classic') {
      const totalW = livesPillW;
      const lostShake = vfx.lifeLostTimer > 0 ? Math.sin(t * 58) * 6 * (vfx.lifeLostTimer / 0.45) : 0;
      const pillX = statusCenterX - totalW * 0.5 + lostShake;
      const borderCol = vfx.lifeLostTimer > 0 ? '#FF4D5A' : 'rgba(255, 212, 59, 0.55)';
      drawRoundedRect(ctx, pillX, statusY, totalW, 40, 20, 'rgba(34, 16, 8, 0.78)', borderCol, 2.5);
      for (let i = 0; i < CLASSIC_START_LIVES; i += 1) {
        const hx = pillX + 26 + i * heartW;
        const hy = statusY + 20;
        const alive = i < engine.lives;
        ctx.save();
        if (alive) {
          const pulse = engine.lives === 1 ? 1 + Math.sin(t * 14) * 0.12 : 1;
          ctx.translate(hx, hy);
          ctx.scale(pulse, pulse);
          ctx.translate(-hx, -hy);
          if (!drawAtlasIcon(ctx, uiAtlas, 'heart_full', hx, hy, 26)) {
            drawHeartPath(ctx, hx, hy, 22);
            ctx.fillStyle = '#FF4D5A';
            ctx.fill();
            ctx.strokeStyle = '#3B080E';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        } else {
          if (!drawAtlasIcon(ctx, uiAtlas, 'heart_empty', hx, hy, 26)) {
            drawHeartPath(ctx, hx, hy, 22);
            ctx.fillStyle = vfx.lifeLostTimer > 0 && i === engine.lives ? '#FF8787' : 'rgba(72, 48, 40, 0.75)';
            ctx.fill();
            ctx.strokeStyle = '#2B160C';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    } else {
      const pillW = 114;
      const pillX = statusCenterX - pillW * 0.5;
      const sagaUntimed = engine.mode === 'saga' && (engine.activeSagaStage?.timeLimitSec ?? 0) <= 0;
      const sec = sagaUntimed ? 0 : Math.max(0, Math.ceil(engine.timeRemaining));
      const frozen = !sagaUntimed && engine.kuahTimer > 0;
      const urgent = !sagaUntimed && !frozen && sec <= 10;
      const urgentScale = urgent ? 1 + Math.sin(t * 12) * 0.05 : 1;
      const borderCol = frozen ? '#38BDF8' : urgent ? '#FF4D5A' : isShift ? '#A78BFA' : '#FFD43B';

      ctx.save();
      ctx.translate(pillX + pillW * 0.5, statusY + 22);
      ctx.scale(urgentScale, urgentScale);
      ctx.translate(-(pillX + pillW * 0.5), -(statusY + 22));

      drawRoundedRect(ctx, pillX, statusY, pillW, 44, 22, 'rgba(34, 16, 8, 0.86)', borderCol, 2.5);
      const totalDur = isShift
        ? SHIFT_MALAM_CONSTANTS.maxTimeSec
        : engine.mode === 'saga' && engine.activeSagaStage && engine.activeSagaStage.timeLimitSec > 0
          ? engine.activeSagaStage.timeLimitSec
          : ARCADE_DURATION_SEC;
      const frac = sagaUntimed ? 1 : Math.max(0, Math.min(1, engine.timeRemaining / totalDur));
      ctx.strokeStyle = frozen ? '#FCD34D' : urgent ? '#FF6B6B' : isShift ? '#C084FC' : '#4EE39F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pillX + 24, statusY + 22, 13, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.stroke();

      drawOutlinedText(
        ctx,
        sagaUntimed ? '∞' : `${sec}s`,
        pillX + 70,
        statusY + (frozen ? 18 : 23),
        fontSpec(900, frozen ? 19 : 22),
        frozen ? '#BAE6FD' : urgent ? '#FF8787' : '#FFF4B8',
        '#240E04',
        4,
      );
      if (frozen) {
        drawOutlinedText(
          ctx,
          s.kuahTimerFrozen,
          pillX + 70,
          statusY + 34,
          fontSpec(900, 10),
          '#FCD34D',
          '#1E0B02',
          2.5,
        );
      }
      ctx.restore();
    }

    // Compact live Saga Objective Pill OR Shift Malam Serrated Receipt Card
    let extraTopOffset = 0;
    const hudPillTopY = Math.max(topY + 62, statusY + 50);
    if (isShift && engine.shiftOrder) {
      const order = engine.shiftOrder;
      const pillW = 476;
      const pillX = (LOGICAL_WIDTH - pillW) * 0.5;
      const pillH = 46;
      extraTopOffset = 54;

      // Serrated bottom receipt paper
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pillX + 12, hudPillTopY);
      ctx.lineTo(pillX + pillW - 12, hudPillTopY);
      ctx.arcTo(pillX + pillW, hudPillTopY, pillX + pillW, hudPillTopY + 12, 12);
      ctx.lineTo(pillX + pillW, hudPillTopY + pillH - 4);
      const zigStep = 14;
      for (let zx = pillX + pillW; zx >= pillX; zx -= zigStep) {
        const midX = Math.max(pillX, zx - zigStep * 0.5);
        const endX = Math.max(pillX, zx - zigStep);
        ctx.lineTo(midX, hudPillTopY + pillH + 3);
        ctx.lineTo(endX, hudPillTopY + pillH - 4);
      }
      ctx.lineTo(pillX, hudPillTopY + 12);
      ctx.arcTo(pillX, hudPillTopY, pillX + 12, hudPillTopY, 12);
      ctx.closePath();
      ctx.fillStyle = order.isVip ? '#FEF3C7' : '#FFF7E4';
      ctx.fill();
      ctx.strokeStyle = order.isVip ? '#D97706' : '#C27428';
      ctx.lineWidth = order.isVip ? 2.6 : 2;
      ctx.stroke();
      ctx.restore();

      // Left order tag + VIP badge
      drawOutlinedText(
        ctx,
        formatTemplate(s.shiftMalamOrderLabel, { n: order.orderNumber }),
        pillX + 14,
        hudPillTopY + (order.isVip ? 15 : 22),
        fontSpec(900, 12),
        '#3A1804',
        '#FFFDF2',
        0,
        'left',
      );
      if (order.isVip) {
        drawRoundedRect(ctx, pillX + 14, hudPillTopY + 24, 42, 15, 7, '#B91C1C', '#FEF08A', 1.2);
        drawOutlinedText(ctx, s.shiftMalamVipTag, pillX + 35, hudPillTopY + 32, fontSpec(900, 8.5), '#FFFBEB', '#450A0A', 1);
      }

      // Center snack requirements
      const reqCount = order.requirements.length;
      const reqSlotW = reqCount >= 3 ? 86 : 112;
      const reqStartX = pillX + 248 - (reqCount * reqSlotW) * 0.5;
      for (let i = 0; i < reqCount; i += 1) {
        const req = order.requirements[i];
        const rx = reqStartX + i * reqSlotW;
        const done = req.done >= req.needed;
        const spImg = assets.sprites[req.entityId];
        if (isImageReady(spImg)) {
          ctx.drawImage(spImg as unknown as CanvasImageSource, rx + 4, hudPillTopY + 8, 28, 28);
        } else {
          ctx.fillStyle = getEntityDef(req.entityId).fallbackAccent;
          ctx.beginPath();
          ctx.arc(rx + 18, hudPillTopY + 22, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        drawOutlinedText(
          ctx,
          done ? '✓' : `${req.done}/${req.needed}`,
          rx + 36,
          hudPillTopY + 23,
          fontSpec(900, done ? 16 : 13),
          done ? '#15803D' : '#3A1804',
          '#FFFDF2',
          0,
          'left',
        );
      }

      // Right tip multiplier badge
      drawRoundedRect(ctx, pillX + pillW - 76, hudPillTopY + 10, 64, 24, 12, '#5B21B6', '#FDE68A', 1.6);
      drawOutlinedText(
        ctx,
        `${engine.shiftTipMultiplier.toFixed(1)}×`,
        pillX + pillW - 44,
        hudPillTopY + 22.5,
        fontSpec(900, 12),
        '#FFFBEB',
        '#2E1065',
        1.5,
      );
    } else if (engine.mode === 'saga' && engine.activeSagaStage && engine.sagaDirector) {
      const stage = engine.activeSagaStage;
      const dir = engine.sagaDirector;
      const pillY = hudPillTopY;
      const pillW = 476;
      const pillX = (LOGICAL_WIDTH - pillW) * 0.5;
      const pillH = 38;
      extraTopOffset = 44;

      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 14, 'rgba(34, 16, 8, 0.88)', '#F2C14E', 2);
      const prog = Math.max(0, Math.min(1, dir.getProgressFraction(engine.score)));
      if (prog > 0.02) {
        drawRoundedRect(
          ctx,
          pillX + 3,
          pillY + pillH - 7,
          Math.max(10, (pillW - 6) * prog),
          4,
          2,
          '#4EE39F',
        );
      }

      const stageHudTag = engine.isDailyChallengeRun
        ? s.dailyChallengeButton
        : formatTemplate(s.sagaStageLabel, { code: stage.code });
      let objLabel = `${stageHudTag} • `;
      if (stage.archetype === 'order_target' && stage.orderTargets) {
        objLabel += stage.orderTargets
          .map((o) => `${s.snackNames[o.entityId]} ${Math.min(o.count, dir.orderCounts[o.entityId] ?? 0)}/${o.count}`)
          .join('  •  ');
      } else if (stage.archetype === 'tour_boss') {
        const phase = dir.bossPhase;
        if (phase === 0 && stage.bossPhases?.[0].targetOrder) {
          objLabel = `${s.sagaBossPhase1} · ` + stage.bossPhases[0].targetOrder
            .map((o) => `${Math.min(o.count, dir.orderCounts[o.entityId] ?? 0)}/${o.count} ${s.snackNames[o.entityId]}`)
            .join(' ');
        } else if (phase === 1) {
          const left = Math.max(0, Math.ceil((stage.bossPhases?.[1].durationSec ?? 12) - dir.bossPhaseTimer));
          objLabel = `${s.sagaBossPhase2} (${left}s)`;
        } else {
          const got = Math.max(0, engine.score - dir.bossPhaseScoreStart);
          objLabel = `${s.sagaBossPhase3} ${got}/${stage.bossPhases?.[2].scoreTarget ?? 20}`;
        }
      } else if (stage.archetype === 'zero_hazard') {
        const rem = Math.max(0, dir.getEffectiveMaxHazards() + 1 - dir.hazardHits);
        objLabel += `${dir.snacksSliced}/${stage.snackTarget ?? 0}  •  ❤ ${rem}`;
      } else if (stage.archetype === 'combo_feast') {
        objLabel += `KOMBO ${dir.combosLanded}/${stage.comboTarget ?? 0}`;
      } else if (stage.archetype === 'plate_mountain') {
        objLabel += `${dir.platedPieces}/${stage.plateTarget ?? 0} ${s.platedCountLabel.replace('{n}', '').trim()}`;
      } else if (stage.archetype === 'clean_plate') {
        const rem = Math.max(0, dir.getEffectiveMaxComedy() + 1 - dir.comedyHits);
        objLabel += `${engine.score}/${stage.scoreTarget ?? 0}  •  ✦ ${rem}`;
      } else {
        objLabel += `${engine.score}/${stage.scoreTarget ?? 0}`;
      }

      drawAutoFitOutlinedText(
        ctx,
        objLabel,
        LOGICAL_WIDTH * 0.5,
        pillY + 17,
        pillW - 24,
        12,
        9.5,
        800,
        '#FFF6CE',
        '#1A0A02',
        2.5,
      );
    }

    // Friend Challenge live TARGET / WON capsule
    if (engine.activeChallenge) {
      const chalMetric = isShift ? engine.shiftOrdersCompleted : engine.score;
      const chalWon = chalMetric >= engine.activeChallenge.target;
      const chalY = hudPillTopY + extraTopOffset;
      const chalW = 166;
      const chalX = (LOGICAL_WIDTH - chalW) * 0.5;
      drawRoundedRect(
        ctx,
        chalX,
        chalY,
        chalW,
        24,
        12,
        chalWon ? '#15803D' : '#78350F',
        chalWon ? '#86EFAC' : '#FDE68A',
        1.8,
      );
      drawAutoFitOutlinedText(
        ctx,
        chalWon
          ? s.challengeWinPill
          : formatTemplate(s.challengeTargetPill, { n: engine.activeChallenge.target }),
        LOGICAL_WIDTH * 0.5,
        chalY + 12.5,
        chalW - 18,
        11,
        9,
        900,
        '#FFFBEB',
        '#1C0B02',
        1.6,
      );
      extraTopOffset += 30;
    }

    // Active Bumbu Frenzy meter bar
    const baseBarY = Math.max(topY + 62, statusY + 52) + extraTopOffset;
    if (engine.frenzyTimer > 0) {
      const barY = baseBarY;
      const barW = 468;
      const barX = (LOGICAL_WIDTH - barW) * 0.5;
      const barH = 26;
      const frac = Math.max(0, Math.min(1, engine.frenzyTimer / FRENZY_DURATION_SEC));

      drawRoundedRect(ctx, barX, barY, barW, barH, 13, 'rgba(38, 22, 6, 0.84)', '#FFE066', 2.5);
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
        fontSpec(900, 13),
        '#FFFFFF',
        '#3D1D00',
        3.5,
      );
    }

    // Active Mode Kuah Hangat countdown bar (stacks cleanly beneath Frenzy bar when both active)
    if (engine.kuahTimer > 0) {
      const barY = engine.frenzyTimer > 0 ? baseBarY + 32 : baseBarY;
      const barW = 468;
      const barX = (LOGICAL_WIDTH - barW) * 0.5;
      const barH = 26;
      const frac = Math.max(0, Math.min(1, engine.kuahTimer / KUAH_DURATION_SEC));

      drawRoundedRect(ctx, barX, barY, barW, barH, 13, 'rgba(26, 20, 8, 0.86)', '#4ADE80', 2.5);
      if (frac > 0.02) {
        const kg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        kg.addColorStop(0, '#F59E0B');
        kg.addColorStop(0.55, '#FDE047');
        kg.addColorStop(1, '#4ADE80');
        drawRoundedRect(ctx, barX + 3, barY + 3, Math.max(18, (barW - 6) * frac), barH - 6, 10, kg);
      }
      drawOutlinedText(
        ctx,
        `${s.kuahBarLabel}  (${engine.kuahTimer.toFixed(1)}s)`,
        LOGICAL_WIDTH * 0.5,
        barY + barH * 0.52,
        fontSpec(900, 13),
        '#FFFFFF',
        '#2C1404',
        3.5,
      );
    }
  }

  private drawModalBackdrop(
    ctx: CanvasRenderingContext2D,
    bleed: LogicalViewportBounds,
    tint = 'rgba(20, 10, 4, 0.68)',
  ): void {
    ctx.fillStyle = tint;
    ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
  }

  private drawPausedModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    modalScale: number,
    bleed: LogicalViewportBounds,
  ): void {
    this.drawModalBackdrop(ctx, bleed);
    const px = 70;
    const py = 228;
    const pw = 400;
    const ph = 468;

    ctx.save();
    ctx.translate(px + pw * 0.5, py + ph * 0.5);
    ctx.scale(modalScale, modalScale);
    ctx.translate(-(px + pw * 0.5), -(py + ph * 0.5));

    drawThemedPanel(ctx, px, py, pw, ph, 'chalkboard', '#E8B84B', assets.icons.uiAtlas);

    drawOutlinedText(ctx, s.pauseTitle, 270, py + 72, fontSpec(900, 36), '#FFE46B', '#14221A', 7);
    drawOutlinedText(ctx, s.pausedHint, 270, py + 106, fontSpec(700, 14), '#DCECE2', '#14221A', 0);

    const bx = px + 42;
    const bw = pw - 84;
    const resumeRect = { x: bx, y: py + 136, w: bw, h: 66 };
    drawButton(ctx, resumeRect, s.resumeButton, {
      theme: 'emerald',
      fontSize: 22,
      pressed: pressedId === 'resume_game',
    });
    registry.add('resume_game', resumeRect);

    const restartRect = { x: bx, y: py + 216, w: bw, h: 60 };
    drawButton(ctx, restartRect, s.restartButton, {
      theme: 'gold',
      fontSize: 20,
      pressed: pressedId === 'restart_game',
    });
    registry.add('restart_game', restartRect);

    const halfW = (bw - 10) * 0.5;
    const soundRect = { x: bx, y: py + 290, w: halfW, h: 56 };
    drawButton(ctx, soundRect, engine.save.muted ? s.soundOff : s.soundOn, {
      theme: engine.save.muted ? 'slate' : 'cream',
      fontSize: 15,
      pressed: pressedId === 'toggle_mute',
    });
    registry.add('toggle_mute', soundRect);

    const voiceRect = { x: bx + halfW + 10, y: py + 290, w: halfW, h: 56 };
    drawButton(ctx, voiceRect, engine.save.voiceEnabled ? s.voiceOn : s.voiceOff, {
      theme: !engine.save.voiceEnabled || engine.save.muted ? 'slate' : 'gold',
      fontSize: 14,
      pressed: pressedId === 'toggle_voice',
    });
    registry.add('toggle_voice', voiceRect);

    const homeRect = { x: bx, y: py + 360, w: bw, h: 56 };
    drawButton(ctx, homeRect, s.homeButton, {
      theme: 'wood',
      fontSize: 18,
      pressed: pressedId === 'go_home',
    });
    registry.add('go_home', homeRect);
    ctx.restore();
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
    modalScale: number,
    bleed: LogicalViewportBounds,
  ): void {
    this.drawModalBackdrop(ctx, bleed, 'rgba(54, 10, 8, 0.72)');
    const px = 56;
    const py = 200;
    const pw = 428;
    const ph = 516;

    ctx.save();
    ctx.translate(px + pw * 0.5, py + ph * 0.5);
    ctx.scale(modalScale, modalScale);
    ctx.translate(-(px + pw * 0.5), -(py + ph * 0.5));

    const isSagaContinue = engine.reviveReason === 'saga_continue';
    const isShiftContinue = engine.reviveReason === 'shift_continue';
    const isTimeContinue = isSagaContinue || isShiftContinue;
    drawThemedPanel(
      ctx,
      px,
      py,
      pw,
      ph,
      'chili_alert',
      isShiftContinue ? '#A78BFA' : isSagaContinue ? '#F59E0B' : '#EF4444',
      assets.icons.uiAtlas,
    );

    const titleText = isShiftContinue
      ? s.shiftMalamTitle
      : isSagaContinue
        ? s.sagaNearMissTitle
        : s.reviveTitle;
    const pct = engine.sagaDirector
      ? Math.round(engine.sagaDirector.getProgressFraction(engine.score) * 100)
      : 0;
    const subText = isShiftContinue
      ? s.shiftMalamContinueSub
      : isSagaContinue
        ? engine.sagaFailReasonPending === 'time'
          ? formatTemplate(s.sagaNearMissSubTime, { pct })
          : formatTemplate(s.sagaNearMissSubStrike, { pct })
        : s.reviveSub;

    drawOutlinedText(
      ctx,
      titleText,
      270,
      py + 72,
      fontSpec(900, isShiftContinue ? 28 : 34),
      isShiftContinue ? '#6D28D9' : isSagaContinue ? '#D97706' : '#FF4D5A',
      '#3B080A',
      7,
    );
    drawOutlinedText(ctx, subText, 270, py + 106, fontSpec(700, 15), '#5C2C14', '#FFF4DA', 0);

    const cx = 270;
    const cy = py + 210;
    const r = 68;
    const frac = Math.max(0, Math.min(1, engine.reviveTimer / REVIVE_WINDOW_SEC));

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = isShiftContinue ? '#2E1065' : isSagaContinue ? '#3A2108' : '#3B110E';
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

    this.drawEntitySprite(
      ctx,
      isTimeContinue ? 'batagor_emas' : 'cabai_bomb',
      cx,
      cy - 4,
      34,
      Math.sin(t * 9) * 0.2,
      assets,
      t,
    );
    drawOutlinedText(
      ctx,
      String(Math.max(1, Math.ceil(engine.reviveTimer))),
      cx,
      cy + 58,
      fontSpec(900, 28),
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
    drawButton(
      ctx,
      reviveRect,
      adBusy ? '...' : isShiftContinue ? s.shiftMalamContinueBtn : isSagaContinue ? s.sagaNearMissBtn : s.reviveWatchAd,
      {
        theme: 'emerald',
        fontSize: isTimeContinue ? 19 : 22,
        pressed: pressedId === 'revive_ad',
        disabled: adBusy,
      },
    );
    ctx.restore();
    registry.add('revive_ad', reviveRect);

    const skipRect = { x: bx + 26, y: py + 420, w: bw - 52, h: 56 };
    drawButton(ctx, skipRect, s.reviveSkip, {
      theme: 'crimson',
      fontSize: 18,
      pressed: pressedId === 'revive_skip',
    });
    registry.add('revive_skip', skipRect);
    ctx.restore();
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    startY: number,
    maxWidth: number,
    lineHeight: number,
    font: string,
    fill: string,
    stroke: string,
    strokeWidth: number,
  ): number {
    ctx.save();
    ctx.font = font;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (let i = 0; i < words.length; i += 1) {
      const candidate = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    if (current) lines.push(current);
    ctx.restore();

    for (let i = 0; i < lines.length; i += 1) {
      drawOutlinedText(ctx, lines[i], cx, startY + i * lineHeight, font, fill, stroke, strokeWidth);
    }
    return lines.length;
  }

  private drawStageIntro(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    viewSafeTop: number,
    viewSafeBottom: number,
    t: number,
    bleed: LogicalViewportBounds,
  ): void {
    const boardId = engine.getActiveBoardId();
    const elapsed = engine.stageIntroTimer;
    const dur = Math.max(0.01, engine.stageIntroExpress ? STAGE_INTRO_EXPRESS_SEC : STAGE_INTRO_FULL_SEC);

    if (!engine.stageIntroExpress) {
      // Phase 1 (0..1.15s): Postcard landmark + Ken Burns pan + vintage Bandung nameplate
      // Phase 2 (1.15..1.78s): Camera tilt-down dive upward reveal into cutting board
      const diveT = Math.max(0, Math.min(1, (elapsed - 1.12) / 0.66));
      const diveEase = diveT * diveT * (3 - 2 * diveT);
      const postcardAlpha = 1 - Math.max(0, Math.min(1, (diveT - 0.12) / 0.88));

      if (postcardAlpha > 0.01) {
        const kbFrac = Math.min(1, elapsed / 1.45);
        const kbScale = 1.04 + kbFrac * 0.09 + diveEase * 0.14;
        const kbPanX = Math.sin(kbFrac * Math.PI) * -10;
        const kbPanY = -diveEase * 320;
        const bleedCx = bleed.left + bleed.width * 0.5;
        const bleedCy = bleed.top + bleed.height * 0.5;

        ctx.save();
        ctx.globalAlpha = postcardAlpha;
        ctx.translate(bleedCx + kbPanX, bleedCy + kbPanY);
        ctx.scale(kbScale, kbScale);
        ctx.translate(-bleedCx, -bleedCy);

        const landmarkImg = assets.landmarks[boardId];
        if (isImageReady(landmarkImg)) {
          const sc = Math.max(bleed.width / landmarkImg.width, bleed.height / landmarkImg.height);
          const dw = landmarkImg.width * sc;
          const dh = landmarkImg.height * sc;
          ctx.drawImage(
            landmarkImg as unknown as CanvasImageSource,
            bleed.left + (bleed.width - dw) * 0.5,
            bleed.top + (bleed.height - dh) * 0.5,
            dw,
            dh,
          );
        } else {
          const def = getBoardDef(boardId);
          const grad = ctx.createLinearGradient(0, bleed.top, 0, bleed.bottom);
          grad.addColorStop(0, def.fallbackTop);
          grad.addColorStop(1, def.fallbackBottom);
          ctx.fillStyle = grad;
          ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
        }
        ctx.restore();

        // Layer 2: Faster-moving themed foreground parallax silhouettes for deeper camera dive
        this.drawStageIntroParallaxForeground(
          ctx,
          boardId,
          kbFrac,
          kbPanX,
          diveEase,
          postcardAlpha,
          t,
        );

        // Warm cinematic top/bottom vignette over postcard spanning full bleed
        ctx.save();
        ctx.globalAlpha = postcardAlpha;
        const topVig = ctx.createLinearGradient(0, bleed.top, 0, viewSafeTop + 190);
        topVig.addColorStop(0, 'rgba(20, 10, 4, 0.65)');
        topVig.addColorStop(1, 'rgba(20, 10, 4, 0)');
        ctx.fillStyle = topVig;
        ctx.fillRect(bleed.left, bleed.top, bleed.width, Math.max(210, viewSafeTop + 190 - bleed.top));

        const botStart = viewSafeBottom - 320;
        const botVig = ctx.createLinearGradient(0, botStart, 0, bleed.bottom);
        botVig.addColorStop(0, 'rgba(20, 10, 4, 0)');
        botVig.addColorStop(0.55, 'rgba(20, 10, 4, 0.72)');
        botVig.addColorStop(1, 'rgba(18, 9, 4, 0.90)');
        ctx.fillStyle = botVig;
        ctx.fillRect(bleed.left, botStart, bleed.width, bleed.bottom - botStart);

        // Top Bandung location ribbon
        const locW = 246;
        const locX = (LOGICAL_WIDTH - locW) * 0.5;
        const locY = viewSafeTop + 26 - diveEase * 48;
        drawRoundedRect(ctx, locX, locY, locW, 32, 16, 'rgba(34, 16, 6, 0.84)', '#F5C451', 2);
        drawOutlinedText(
          ctx,
          `✦  ${s.introLocationBadge}  ✦`,
          LOGICAL_WIDTH * 0.5,
          locY + 17,
          fontSpec(800, 12),
          '#FFE48A',
          '#1E0B02',
          2,
        );

        // Vintage Bandung wooden/gold nameplate sliding up cleanly
        const plateSlide = Math.min(1, elapsed / 0.34);
        const plateEase = 1 - Math.pow(1 - plateSlide, 3);
        const cardW = 456;
        const cardH = 128;
        const cardX = (LOGICAL_WIDTH - cardW) * 0.5;
        const cardY =
          viewSafeBottom - 208 + (1 - plateEase) * 80 + diveEase * 120;

        drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20, 'rgba(36, 18, 8, 0.92)', '#F6BD45', 3.5);
        // Inner decorative brass hairline
        drawRoundedRect(
          ctx,
          cardX + 7,
          cardY + 7,
          cardW - 14,
          cardH - 14,
          14,
          undefined,
          'rgba(246, 189, 69, 0.45)',
          1.5,
        );

        drawAutoFitOutlinedText(
          ctx,
          s.landmarkTitles[boardId],
          LOGICAL_WIDTH * 0.5,
          cardY + 42,
          cardW - 36,
          28,
          18,
          900,
          '#FFD65C',
          '#260E03',
          5,
        );
        this.drawWrappedText(
          ctx,
          s.landmarkFacts[boardId],
          LOGICAL_WIDTH * 0.5,
          cardY + 76,
          cardW - 48,
          20,
          fontSpec(700, 15),
          '#FFF3DA',
          '#1E0B02',
          2,
        );
        ctx.restore();
      }

      // Golden sunlight sweep right across the dive seam
      if (elapsed >= 1.08 && elapsed <= 1.78) {
        const sw = Math.sin(((elapsed - 1.08) / 0.70) * Math.PI);
        ctx.save();
        ctx.globalAlpha = sw * 0.28;
        ctx.fillStyle = '#FFE499';
        ctx.fillRect(bleed.left, bleed.top, bleed.width, bleed.height);
        ctx.restore();
      }
    }

    // Punchy READY? SLICE! / SIAP? GASKEUN! callout
    const calloutStart = engine.stageIntroExpress ? 0.02 : 1.66;
    if (elapsed >= calloutStart) {
      const p = Math.min(1, (elapsed - calloutStart) / Math.max(0.18, dur - calloutStart));
      const pop =
        p < 0.35
          ? 0.55 + (p / 0.35) * 0.60
          : p < 0.6
            ? 1.15 - ((p - 0.35) / 0.25) * 0.15
            : 1.0;
      const alpha = p > 0.85 ? (1 - p) / 0.15 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.48);

      // Soft warm golden radial burst
      const burstGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, 190 * pop);
      burstGrad.addColorStop(0, 'rgba(255, 218, 86, 0.52)');
      burstGrad.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = burstGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 190 * pop, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(pop, pop);
      drawOutlinedText(
        ctx,
        s.introReadyCallout,
        0,
        0,
        fontSpec(900, 46),
        '#FFE44D',
        '#3A1603',
        10,
      );
      ctx.restore();
    }

    // Subtle tap-to-skip hint pill
    if (!engine.stageIntroExpress && elapsed > 0.25) {
      const pulse = 0.62 + Math.sin(t * 5) * 0.18;
      ctx.save();
      ctx.globalAlpha = pulse;
      drawRoundedRect(ctx, 180, viewSafeBottom - 54, 180, 30, 15, 'rgba(20, 10, 4, 0.68)', 'rgba(255, 224, 138, 0.65)', 1.5);
      drawOutlinedText(
        ctx,
        s.tapToSkipHint,
        LOGICAL_WIDTH * 0.5,
        viewSafeBottom - 38,
        fontSpec(800, 11),
        '#FFF2CC',
        '#140802',
        2,
      );
      ctx.restore();
    }
  }

  private drawPorcelainPlateFallback(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    // Outer porcelain rim
    ctx.beginPath();
    ctx.ellipse(0, 4, w * 0.48, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#E6E0D6';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3B1E12';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.46, h * 0.41, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF6EF';
    ctx.fill();
    ctx.strokeStyle = '#9E2A2B';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner basin rim
    ctx.beginPath();
    ctx.ellipse(0, 3, w * 0.31, h * 0.25, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#EEEAE2';
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 42, 43, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private formatMountainHeight(heightCm: number, s: TranslationBundle): string {
    if (heightCm >= 100) {
      return formatTemplate(s.mountainHeightM, { m: (heightCm / 100).toFixed(1) });
    }
    return formatTemplate(s.mountainHeightCm, { cm: heightCm });
  }

  private countReadyHalves(assets: LoadedAssets): number {
    let count = 0;
    const keys = Object.keys(assets.halves) as HalvedEntityId[];
    for (let i = 0; i < keys.length; i += 1) {
      const pair = assets.halves[keys[i]];
      if (pair && isImageReady(pair.left) && isImageReady(pair.right)) {
        count += 1;
      }
    }
    return count;
  }

  private drawPlatedPiece(
    ctx: CanvasRenderingContext2D,
    p: PlatingState['pieces'][number],
    assets: LoadedAssets,
    cx: number,
    cy: number,
    scale: number,
    rotation: number,
    squashX = 1,
    squashY = 1,
  ): void {
    const pair = assets.halves[p.entityId];
    const halfImg = pair ? (p.side === 'left' ? pair.left : pair.right) : undefined;
    const drawSize = 78 * p.scale * scale;
    const halfSize = drawSize * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    if (squashX !== 1 || squashY !== 1) {
      ctx.scale(squashX, squashY);
    }
    if (isImageReady(halfImg)) {
      ctx.drawImage(halfImg as unknown as CanvasImageSource, -halfSize, -halfSize, drawSize, drawSize);
    } else {
      const def = getEntityDef(p.entityId);
      ctx.fillStyle = def.fallbackFill;
      ctx.strokeStyle = '#3B1A08';
      ctx.lineWidth = Math.max(1, 3 * scale);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        drawSize * 0.34,
        p.side === 'left' ? Math.PI * 0.5 : -Math.PI * 0.5,
        p.side === 'left' ? Math.PI * 1.5 : Math.PI * 0.5,
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlatingRimGuests(
    ctx: CanvasRenderingContext2D,
    guests: PlatingRimGuest[],
    assets: LoadedAssets,
    progressSec: number,
    plateX: number,
    plateY: number,
    plateScale: number,
    animClock: number,
  ): void {
    if (guests.length === 0) return;
    // Keep rim guests clearly legible even at compact GAME_OVER zoom-out scales
    const gScale = Math.min(plateScale * 1.55, Math.max(plateScale, 0.44));

    for (let i = 0; i < guests.length; i += 1) {
      const g = guests[i];
      if (progressSec < g.appearSec) continue;
      const p = Math.min(1, (progressSec - g.appearSec) / 0.30);
      const pop = 0.6 + 0.4 * (1 - Math.pow(1 - p, 3));
      const gx = plateX + g.anchorX * plateScale;
      const gy = plateY + g.anchorY * plateScale;

      if (g.entityId === 'cicak') {
        const bodyImg = assets.props.cicakBody ?? assets.sprites.cicak;
        const tailImg = assets.props.cicakTail;
        const size = 76 * g.scale * gScale * pop;
        const wiggle = Math.sin(animClock * 9 + g.phase) * 0.09;

        // Playful detached curly tail bobbing safely outside the outer porcelain rim!
        if (isImageReady(tailImg)) {
          ctx.save();
          const tailSide = g.anchorX < 0 ? -1 : 1;
          ctx.translate(gx + tailSide * 18 * gScale, gy + 38 * gScale);
          ctx.rotate(Math.sin(animClock * 18 + g.phase) * 0.36);
          const tSize = size * 0.56;
          ctx.drawImage(tailImg as unknown as CanvasImageSource, -tSize * 0.5, -tSize * 0.5, tSize, tSize);
          ctx.restore();
        }

        // Intact startled cicak clinging playfully to the outer plate rim (NEVER inside food!)
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(g.rotation + wiggle);
        if (isImageReady(bodyImg)) {
          ctx.drawImage(bodyImg as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
        }
        // Cute animated cyan sweat drop
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        const dropBob = Math.sin(animClock * 7 + g.phase) * 2.5 * gScale;
        ctx.ellipse(-size * 0.24, -size * 0.34 + dropBob, 3.2 * gScale, 4.8 * gScale, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Intact kecoa hovering/buzzing gently outside the mountain with orbiting dizzy stars!
        const roachImg = assets.sprites.kecoa;
        const size = 72 * g.scale * gScale * pop;
        const hoverX = Math.sin(animClock * 3.8 + g.phase) * 7 * gScale;
        const hoverY = Math.sin(animClock * 7.6 + g.phase) * 5 * gScale;
        ctx.save();
        ctx.translate(gx + hoverX, gy + hoverY);
        ctx.save();
        ctx.rotate(g.rotation + Math.sin(animClock * 14 + g.phase) * 0.14);
        if (isImageReady(roachImg)) {
          ctx.drawImage(roachImg as unknown as CanvasImageSource, -size * 0.5, -size * 0.5, size, size);
        }
        ctx.restore();
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = Math.max(0.8, 1.2 * gScale);
        for (let sIdx = 0; sIdx < 3; sIdx += 1) {
          const ang = animClock * 5.2 + g.phase + (sIdx * Math.PI * 2) / 3;
          const sx = Math.cos(ang) * (size * 0.44);
          const sy = Math.sin(ang) * (size * 0.20) - size * 0.38;
          drawStarPath(ctx, sx, sy, 4, 5.5 * gScale, 2.0 * gScale);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawStageIntroParallaxForeground(
    ctx: CanvasRenderingContext2D,
    boardId: BoardId,
    kbFrac: number,
    kbPanX: number,
    diveEase: number,
    postcardAlpha: number,
    t: number,
  ): void {
    const fgPanX = kbPanX * 1.55 + Math.sin(t * 1.4) * 5;
    const fgPanY = -diveEase * 440;
    const fgScale = 1.06 + kbFrac * 0.14 + diveEase * 0.22;

    ctx.save();
    ctx.globalAlpha = postcardAlpha * 0.92;
    ctx.translate(LOGICAL_WIDTH * 0.5 + fgPanX, LOGICAL_HEIGHT * 0.5 + fgPanY);
    ctx.scale(fgScale, fgScale);
    ctx.translate(-LOGICAL_WIDTH * 0.5, -LOGICAL_HEIGHT * 0.5);

    if (boardId === 'sudirman_cibadak' || boardId === 'braga_night') {
      // Dark silhouette overhead festoon cable + 4 glowing crimson-gold lanterns with gentle sway
      ctx.strokeStyle = 'rgba(24, 10, 8, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-20, 96);
      ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, 196, LOGICAL_WIDTH + 20, 88);
      ctx.stroke();
      const lanterns = [
        { x: 58, y: 126, r: 24, col: '#EF4444' },
        { x: 162, y: 160, r: 20, col: '#F59E0B' },
        { x: 378, y: 158, r: 20, col: '#F59E0B' },
        { x: 482, y: 120, r: 25, col: '#DC2626' },
      ];
      for (let i = 0; i < lanterns.length; i += 1) {
        const l = lanterns[i];
        const sway = Math.sin(t * 1.9 + i * 1.2) * 0.08;
        ctx.save();
        ctx.translate(l.x, l.y - l.r);
        ctx.rotate(sway);
        ctx.fillStyle = l.col;
        ctx.globalAlpha = postcardAlpha * 0.22;
        ctx.beginPath();
        ctx.arc(0, l.r, l.r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = postcardAlpha * 0.92;
        ctx.fillStyle = l.col;
        ctx.strokeStyle = '#3B0F0A';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, l.r, l.r * 0.86, l.r * 1.02, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FCD34D';
        ctx.fillRect(-l.r * 0.36, -2, l.r * 0.72, 6);
        ctx.fillRect(-l.r * 0.32, l.r * 1.92, l.r * 0.64, 5);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, l.r * 1.98);
        ctx.lineTo(0, l.r * 2.55);
        ctx.stroke();
        ctx.restore();
      }
    } else if (boardId === 'pasupati') {
      // Sweeping dark-navy diagonal cable-stay beams & glowing cyan-gold light flares
      ctx.strokeStyle = 'rgba(12, 24, 44, 0.86)';
      ctx.lineWidth = 7;
      for (let i = 0; i < 4; i += 1) {
        const yOff = i * 44;
        ctx.beginPath();
        ctx.moveTo(-25, 22 + yOff);
        ctx.lineTo(195 - i * 16, 200 + yOff * 0.28);
        ctx.moveTo(LOGICAL_WIDTH + 25, 22 + yOff);
        ctx.lineTo(LOGICAL_WIDTH - 195 + i * 16, 200 + yOff * 0.28);
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.58)' : 'rgba(252, 211, 77, 0.52)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }
      // Bottom silhouette handrail flares
      ctx.fillStyle = 'rgba(8, 16, 30, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-20, LOGICAL_HEIGHT);
      ctx.lineTo(-20, LOGICAL_HEIGHT - 130);
      ctx.quadraticCurveTo(130, LOGICAL_HEIGHT - 70, 210, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH + 20, LOGICAL_HEIGHT);
      ctx.lineTo(LOGICAL_WIDTH + 20, LOGICAL_HEIGHT - 130);
      ctx.quadraticCurveTo(LOGICAL_WIDTH - 130, LOGICAL_HEIGHT - 70, LOGICAL_WIDTH - 210, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    } else if (boardId === 'lembang') {
      // Swaying dark-emerald highland pine boughs framing corners + drifting mist ribbons
      const sway = Math.sin(t * 1.1) * 6;
      ctx.fillStyle = 'rgba(14, 42, 28, 0.88)';
      for (const side of [-1, 1] as const) {
        const bx = side === -1 ? -14 : LOGICAL_WIDTH + 14;
        for (let b = 0; b < 3; b += 1) {
          const by = 80 + b * 110;
          ctx.beginPath();
          ctx.moveTo(bx, by - 36);
          ctx.quadraticCurveTo(bx - side * (95 + b * 12) + sway * side, by - 8, bx - side * (128 - b * 14) + sway, by + 26);
          ctx.quadraticCurveTo(bx - side * 60, by + 40, bx, by + 54);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(220, 252, 231, 0.16)';
      const mistShift = Math.sin(t * 0.8) * 32;
      ctx.beginPath();
      ctx.ellipse(150 + mistShift, LOGICAL_HEIGHT - 280, 220, 42, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(390 - mistShift, LOGICAL_HEIGHT - 210, 210, 38, 0.04, 0, Math.PI * 2);
      ctx.fill();
    } else if (boardId === 'gedung_sate') {
      // Dark colonial arch corners + iconic tusuk-sate finial silhouette
      ctx.fillStyle = 'rgba(34, 18, 8, 0.88)';
      ctx.beginPath();
      ctx.moveTo(-20, -20);
      ctx.lineTo(185, -20);
      ctx.quadraticCurveTo(18, 22, -20, 210);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH + 20, -20);
      ctx.lineTo(LOGICAL_WIDTH - 185, -20);
      ctx.quadraticCurveTo(LOGICAL_WIDTH - 18, 22, LOGICAL_WIDTH + 20, 210);
      ctx.closePath();
      ctx.fill();
      // Subtle golden corner tusuk-sate motifs
      ctx.fillStyle = 'rgba(255, 209, 92, 0.72)';
      for (const fx of [42, LOGICAL_WIDTH - 42]) {
        ctx.fillRect(fx - 2, 16, 4, 72);
        for (let k = 0; k < 3; k += 1) {
          ctx.beginPath();
          ctx.arc(fx, 26 + k * 14, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Gerobak Klasik / Alun-Alun: warm dark-wood warung eaves & top lanterns
      ctx.fillStyle = 'rgba(32, 16, 8, 0.84)';
      ctx.beginPath();
      ctx.moveTo(-20, -20);
      ctx.lineTo(LOGICAL_WIDTH + 20, -20);
      ctx.lineTo(LOGICAL_WIDTH + 20, 62);
      for (let ex = LOGICAL_WIDTH; ex >= -20; ex -= 64) {
        ctx.quadraticCurveTo(ex - 32, 92, ex - 64, 62);
      }
      ctx.closePath();
      ctx.fill();
      const topLanterns = [76, 464];
      for (let i = 0; i < topLanterns.length; i += 1) {
        const lx = topLanterns[i];
        const sway = Math.sin(t * 2.0 + i * 1.5) * 0.08;
        ctx.save();
        ctx.translate(lx, 76);
        ctx.rotate(sway);
        ctx.fillStyle = '#F6A93B';
        ctx.globalAlpha = postcardAlpha * 0.20;
        ctx.beginPath();
        ctx.arc(0, 26, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = postcardAlpha * 0.90;
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#3A1804';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 26, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawPlatedBatagor(
    ctx: CanvasRenderingContext2D,
    plating: PlatingState,
    assets: LoadedAssets,
    progressSec: number,
    centerX: number,
    centerY: number,
    plateScale: number,
    animClock: number,
    mejaSaji?: { plate: PlateId; bowl: BowlId; topper: TopperId },
  ): void {
    const plateW = 356 * plateScale;
    const plateH = 250 * plateScale;
    // Offset plate slightly left when non-empty so Plate + Sauce Bowl + Lime balance around centerX
    const plateX = plating.tier === 'empty' ? centerX : centerX - 24 * plateScale;
    const plateY = centerY;
    const pieceCount = plating.pieces.length;
    const densePile = pieceCount > 60;
    const summitY = Math.min(-32, plating.peakY);

    // 1. Soft grounded concentric drop shadow under plate (zero per-frame gradient!)
    ctx.save();
    ctx.fillStyle = '#120802';
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.ellipse(plateX, plateY + 62 * plateScale, plateW * 0.48, 38 * plateScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.ellipse(plateX, plateY + 62 * plateScale, plateW * 0.33, 24 * plateScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Equipped Meja Saji plate (fallback to Piring Ayam Jago)
    const plateImg =
      (mejaSaji?.plate ? assets.plates[mejaSaji.plate] : undefined) ?? assets.props.plate;
    if (isImageReady(plateImg)) {
      ctx.drawImage(
        plateImg as unknown as CanvasImageSource,
        plateX - plateW * 0.5,
        plateY - plateH * 0.5,
        plateW,
        plateH,
      );
    } else {
      this.drawPorcelainPlateFallback(ctx, plateX, plateY, plateW, plateH);
    }

    // 3. Empty plate comedic puff edge case (+ intact rim guests if player bumped critters!)
    if (plating.tier === 'empty') {
      ctx.save();
      ctx.translate(plateX, plateY - 12 * plateScale);
      for (let i = 0; i < 3; i += 1) {
        const phase = (animClock * 0.7 + i * 0.33) % 1;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.35;
        ctx.fillStyle = '#EFE9DF';
        ctx.beginPath();
        ctx.arc(
          (i - 1) * 26 * plateScale + Math.sin(animClock * 2 + i) * 8 * plateScale,
          -phase * 44 * plateScale,
          (10 + phase * 14) * plateScale,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
      if (plating.rimGuests.length > 0) {
        this.drawPlatingRimGuests(ctx, plating.rimGuests, assets, progressSec, plateX, plateY, plateScale, animClock);
      }
      return;
    }

    // Single ambient-occlusion cone shadow behind dense mountains
    if (densePile && progressSec >= 0.14) {
      const aoAlpha = Math.min(0.24, (progressSec - 0.14) * 0.22);
      const aoRise = Math.max(
        0,
        Math.min(1, (progressSec - 0.10) / Math.max(0.25, plating.rainEndSec - 0.10)),
      );
      const aoTopY = 18 + (summitY - 18) * aoRise;
      ctx.save();
      ctx.globalAlpha = aoAlpha;
      ctx.fillStyle = '#2A1205';
      ctx.beginPath();
      ctx.moveTo(plateX - 110 * plateScale, plateY + 18 * plateScale);
      ctx.lineTo(plateX, plateY + aoTopY * plateScale);
      ctx.lineTo(plateX + 110 * plateScale, plateY + 18 * plateScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 4. Stacked crispy sliced batagor & inanimate comedy props (incremental offscreen bake -> 1 blit at 60 FPS!)
    let dynamicStartIdx = 0;
    if (this.createOffscreen && pieceCount > 0) {
      const readyHalvesCount = this.countReadyHalves(assets);
      const minX = -195;
      const logicalW = 390;
      const minY = Math.min(-140, plating.peakY - 68);
      const logicalH = 120 - minY;
      const bakeScale = Math.min(1.5, 960 / logicalW, 1440 / logicalH);

      if (
        !this.mountainCache ||
        this.mountainCache.plating !== plating ||
        this.mountainCache.readyHalvesCount !== readyHalvesCount
      ) {
        const offW = Math.max(1, Math.ceil(logicalW * bakeScale));
        const offH = Math.max(1, Math.ceil(logicalH * bakeScale));
        const off = this.createOffscreen(offW, offH);
        const offCtx = off?.getContext('2d');
        if (off && offCtx) {
          offCtx.clearRect(0, 0, offW, offH);
          this.mountainCache = {
            plating,
            canvas: off,
            ctx: offCtx,
            minX,
            minY,
            logicalW,
            logicalH,
            bakeScale,
            bakedCount: 0,
            readyHalvesCount,
          };
        } else {
          this.mountainCache = null;
        }
      }

      const cache = this.mountainCache;
      if (cache) {
        // Advance strict contiguous settled prefix to preserve exact painter's occlusion order!
        let nextBaked = cache.bakedCount;
        while (nextBaked < pieceCount) {
          const p = plating.pieces[nextBaked];
          if (progressSec < p.dropDelay + p.dropDuration + 0.16) {
            break;
          }
          this.drawPlatedPiece(
            cache.ctx,
            p,
            assets,
            (p.targetX - cache.minX) * cache.bakeScale,
            (p.targetY - cache.minY) * cache.bakeScale,
            cache.bakeScale,
            p.rotation,
          );
          nextBaked += 1;
        }
        cache.bakedCount = nextBaked;
        dynamicStartIdx = nextBaked;

        if (cache.bakedCount > 0) {
          ctx.drawImage(
            cache.canvas as unknown as CanvasImageSource,
            plateX + cache.minX * plateScale,
            plateY + cache.minY * plateScale,
            cache.logicalW * plateScale,
            cache.logicalH * plateScale,
          );
        }
      }
    }

    // Draw only still-falling / bouncing pieces (0 pieces once settled!)
    for (let i = dynamicStartIdx; i < pieceCount; i += 1) {
      const p = plating.pieces[i];
      const localT = progressSec - p.dropDelay;
      if (localT <= 0) continue;

      if (localT >= p.dropDuration + 0.16) {
        this.drawPlatedPiece(
          ctx,
          p,
          assets,
          plateX + p.targetX * plateScale,
          plateY + p.targetY * plateScale,
          plateScale,
          p.rotation,
        );
        continue;
      }

      const fallFrac = Math.min(1, localT / Math.max(0.01, p.dropDuration));
      const easedFall = fallFrac * fallFrac;
      const sinceLand = Math.max(0, localT - p.dropDuration);

      let squashX = 1;
      let squashY = 1;
      if (fallFrac >= 1) {
        const b = Math.sin((sinceLand / 0.16) * Math.PI);
        squashX = 1 + b * 0.16;
        squashY = 1 - b * 0.14;
      }

      const drawX =
        plateX + (p.targetX + p.startOffsetX * (1 - easedFall)) * plateScale;
      const drawY = plateY + (p.targetY - 200 * (1 - easedFall)) * plateScale;

      if (!densePile && fallFrac > 0.55) {
        const drawSize = 78 * p.scale * plateScale;
        ctx.save();
        ctx.globalAlpha = Math.min(0.32, (fallFrac - 0.55) * 0.72);
        ctx.fillStyle = '#2A1205';
        ctx.beginPath();
        ctx.ellipse(
          plateX + p.targetX * plateScale,
          plateY + (p.targetY + 14) * plateScale,
          drawSize * 0.34,
          drawSize * 0.12,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      }

      this.drawPlatedPiece(
        ctx,
        p,
        assets,
        drawX,
        drawY,
        plateScale,
        p.rotation + (1 - easedFall) * (p.side === 'left' ? -0.9 : 0.9),
        squashX,
        squashY,
      );
    }

    // 5. Golden shimmer stars crowning the actual summit when Batagor Emas / Juragan / Gunung achieved
    if (
      (plating.hasGolden || plating.tier === 'juragan' || plating.tier === 'gunung') &&
      progressSec >= Math.max(0.95, plating.rainEndSec - 0.25)
    ) {
      const starCount = plating.tier === 'gunung' ? 5 : 4;
      const starScale = Math.max(plateScale, 0.55);
      ctx.save();
      for (let i = 0; i < starCount; i += 1) {
        const spread = plating.tier === 'gunung' ? 42 : 52;
        const sx =
          plateX +
          ((i - (starCount - 1) * 0.5) * (spread * 0.9)) *
            Math.max(plateScale, 0.6);
        const sy =
          plateY +
          summitY * plateScale +
          (-18 - (i % 2) * 20) * starScale;
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(animClock * 4.2 + i * 1.4));
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.translate(sx, sy);
        ctx.rotate(animClock * 0.8 + i);
        ctx.fillStyle = '#FFE45C';
        ctx.strokeStyle = '#7A4300';
        ctx.lineWidth = 1.2 * starScale;
        drawStarPath(ctx, 0, 0, 4, 11 * starScale * pulse, 3.5 * starScale * pulse);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. Bomb-death garnish: smoking cabai_bomb plops onto the actual mountain peak
    const bombStartSec = Math.max(0.9, plating.limeStartSec - 0.14);
    if (plating.endedByBomb && progressSec >= bombStartSec) {
      const bp = Math.min(1, (progressSec - bombStartSec) / 0.22);
      const bx = plateX;
      const by = plateY + (summitY - 10) * plateScale - (1 - bp * bp) * 120 * Math.max(plateScale, 0.5);
      const cabaiImg = assets.sprites.cabai_bomb;
      const cs = 62 * Math.max(plateScale, 0.52);
      if (bp > 0.78) {
        ctx.save();
        ctx.fillStyle = '#DC2626';
        const spl = [
          [-24, 14, 6],
          [28, 12, 5],
          [4, 22, 5.5],
          [22, -4, 4],
        ];
        for (let i = 0; i < spl.length; i += 1) {
          ctx.beginPath();
          ctx.arc(bx + spl[i][0] * Math.max(plateScale, 0.5), by + spl[i][1] * Math.max(plateScale, 0.5), spl[i][2] * Math.max(plateScale, 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.24 + Math.sin(animClock * 7) * 0.05);
      if (isImageReady(cabaiImg)) {
        ctx.drawImage(cabaiImg as unknown as CanvasImageSource, -cs * 0.5, -cs * 0.5, cs, cs);
      }
      ctx.restore();

      ctx.save();
      const smokeScale = Math.max(plateScale, 0.5);
      for (let k = 0; k < 2; k += 1) {
        const sp = (animClock * 0.9 + k * 0.5) % 1;
        ctx.globalAlpha = (1 - sp) * 0.45;
        ctx.fillStyle = '#4B4343';
        ctx.beginPath();
        ctx.arc(bx + Math.sin(animClock * 3 + k) * 10 * smokeScale, by - 26 * smokeScale - sp * 34 * smokeScale, (6 + sp * 9) * smokeScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. Separate ceramic Mangkok Bumbu Kacang (or equipped Meja Saji bowl) + fresh Jeruk Nipis side presentation!
    this.drawSideSauceBowlAndLime(
      ctx,
      plating,
      assets,
      progressSec,
      centerX,
      centerY,
      plateScale,
      animClock,
      mejaSaji?.bowl,
    );

    // 7b. Equipped Meja Saji topper perched cleanly on the mountain summit!
    const topperId = mejaSaji?.topper;
    if (
      topperId &&
      topperId !== 'none' &&
      isImageReady(assets.icons.toppersAtlas) &&
      progressSec >= Math.max(0.7, plating.rainEndSec * 0.85)
    ) {
      const rect = TOPPER_ATLAS_RECTS[topperId];
      const topFade = Math.min(1, (progressSec - Math.max(0.7, plating.rainEndSec * 0.85)) / 0.35);
      const topScale = Math.max(plateScale, 0.48);
      const tSize = 68 * topScale;
      const bob = Math.sin(animClock * 3.0) * 2.5 * topScale;
      const tx = plateX;
      const ty = plateY + (summitY - 24) * plateScale + bob;
      ctx.save();
      ctx.globalAlpha = topFade;
      ctx.drawImage(
        assets.icons.toppersAtlas as unknown as CanvasImageSource,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        tx - tSize * 0.5,
        ty - tSize * 0.5,
        tSize,
        tSize,
      );
      ctx.restore();
    }

    // 8. Intact Everyone 3+ slapstick rim guests peeking safely around the outer plate edge!
    if (plating.rimGuests.length > 0) {
      this.drawPlatingRimGuests(ctx, plating.rimGuests, assets, progressSec, plateX, plateY, plateScale, animClock);
    }

    // 9. Warm rising steam curls crowning the mountain summit (extra warm golden curls with Batagor Kuah!)
    if (progressSec >= Math.max(0.85, plating.rainEndSec * 0.72)) {
      const steamFade = Math.min(1, (progressSec - Math.max(0.85, plating.rainEndSec * 0.72)) / 0.45);
      const stScale = Math.max(plateScale, 0.52);
      const curlCount = plating.hasKuah ? 5 : 3;
      const spreadX = plating.hasKuah ? 24 : 32;
      const riseH = plating.hasKuah ? 68 : 52;
      ctx.save();
      ctx.lineCap = 'round';
      for (let sIdx = 0; sIdx < curlCount; sIdx += 1) {
        const cycle = (animClock * 0.42 + sIdx / curlCount) % 1;
        const alpha = steamFade * Math.sin(cycle * Math.PI) * (plating.hasKuah ? 0.40 : 0.30);
        const baseX = plateX + (sIdx - (curlCount - 1) * 0.5) * spreadX * stScale;
        const baseY = plateY + summitY * plateScale - cycle * riseH * stScale;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = plating.hasKuah ? '#FFF4C4' : '#FFF8EE';
        ctx.lineWidth = ((plating.hasKuah ? 4.8 : 4.0) - cycle * 1.4) * stScale;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.bezierCurveTo(
          baseX - 9 * stScale,
          baseY - 12 * stScale,
          baseX + 9 * stScale,
          baseY - 26 * stScale,
          baseX + Math.sin(animClock * 2.2 + sIdx) * 7 * stScale,
          baseY - 36 * stScale,
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSideSauceBowlAndLime(
    ctx: CanvasRenderingContext2D,
    plating: PlatingState,
    assets: LoadedAssets,
    progressSec: number,
    centerX: number,
    centerY: number,
    plateScale: number,
    animClock: number,
    equippedBowl?: BowlId,
  ): void {
    const easeOutBack = (x: number): number => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const t = Math.max(0, Math.min(1, x));
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    const bowlStart = plating.bowlStartSec || 0.88;
    const limeStart = plating.limeStartSec || 1.26;
    // Keep side bowl & lime comfortably legible while staying proportional at compact GAME_OVER fitScale
    const propScale = Math.min(plateScale * 1.45, Math.max(plateScale, 0.42));

    // 1. Mangkok Bumbu Kacang dipping bowl slides in smoothly from right
    if (progressSec >= bowlStart) {
      const bowlP = Math.max(0, Math.min(1, (progressSec - bowlStart) / 0.42));
      const slide = easeOutBack(bowlP);
      const targetX = centerX + 132 * plateScale + (propScale - plateScale) * 58;
      const targetY = centerY + 36 * plateScale;
      const bowlX = targetX + (1 - slide) * 165 * propScale;
      const bowlY = targetY;
      const bowlSize = 124 * propScale;

      ctx.save();
      ctx.fillStyle = '#120802';
      ctx.globalAlpha = Math.min(1, bowlP * 1.4) * 0.24;
      ctx.beginPath();
      ctx.ellipse(bowlX, bowlY + 46 * propScale, bowlSize * 0.48, 20 * propScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, bowlP * 1.4) * 0.30;
      ctx.beginPath();
      ctx.ellipse(bowlX, bowlY + 46 * propScale, bowlSize * 0.32, 13 * propScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const bowlImg =
        (equippedBowl ? assets.bowls[equippedBowl] : undefined) ?? assets.props.sauceBowl;
      ctx.save();
      ctx.globalAlpha = Math.min(1, bowlP * 2.2);
      if (isImageReady(bowlImg)) {
        ctx.drawImage(
          bowlImg as unknown as CanvasImageSource,
          bowlX - bowlSize * 0.5,
          bowlY - bowlSize * 0.5,
          bowlSize,
          bowlSize,
        );
      } else {
        ctx.translate(bowlX, bowlY);
        ctx.fillStyle = '#F7F1E5';
        ctx.strokeStyle = '#3B1E12';
        ctx.lineWidth = 3 * propScale;
        ctx.beginPath();
        ctx.ellipse(0, 4 * propScale, bowlSize * 0.44, bowlSize * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B86420';
        ctx.beginPath();
        ctx.ellipse(0, -6 * propScale, bowlSize * 0.36, bowlSize * 0.23, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (bowlP >= 0.9) {
        const steamFade = Math.min(1, (progressSec - (bowlStart + 0.38)) / 0.35);
        ctx.save();
        ctx.lineCap = 'round';
        for (let k = 0; k < 2; k += 1) {
          const cycle = (animClock * 0.48 + k * 0.5) % 1;
          ctx.globalAlpha = steamFade * Math.sin(cycle * Math.PI) * 0.28;
          const sx = bowlX + (-14 + k * 28) * propScale;
          const sy = bowlY - 22 * propScale - cycle * 40 * propScale;
          ctx.strokeStyle = '#FFF8EE';
          ctx.lineWidth = (3.4 - cycle * 1.1) * propScale;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.bezierCurveTo(
            sx - 7 * propScale,
            sy - 10 * propScale,
            sx + 7 * propScale,
            sy - 20 * propScale,
            sx + Math.sin(animClock * 2.6 + k) * 5 * propScale,
            sy - 28 * propScale,
          );
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Fresh halved Jeruk Nipis drops/pops beside the bowl
    if (progressSec >= limeStart) {
      const limeP = Math.max(0, Math.min(1, (progressSec - limeStart) / 0.36));
      const pop = easeOutBack(limeP);
      const limeX = centerX + 66 * plateScale + (propScale - plateScale) * 26;
      const limeY = centerY + 76 * plateScale + (propScale - plateScale) * 14;
      const limeSize = 74 * propScale;

      ctx.save();
      ctx.fillStyle = '#120802';
      ctx.globalAlpha = Math.min(1, limeP * 1.8) * 0.22;
      ctx.beginPath();
      ctx.ellipse(limeX, limeY + 24 * propScale, limeSize * 0.42, 13 * propScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, limeP * 1.8) * 0.28;
      ctx.beginPath();
      ctx.ellipse(limeX, limeY + 24 * propScale, limeSize * 0.28, 8.5 * propScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const limeImg = assets.props.limeSlice ?? assets.halves.jeruk_limau?.left ?? assets.sprites.jeruk_limau;
      ctx.save();
      ctx.globalAlpha = Math.min(1, limeP * 2.2);
      ctx.translate(limeX, limeY);
      ctx.scale(pop, pop);
      ctx.rotate(-0.18 + (1 - limeP) * -0.5);
      if (isImageReady(limeImg)) {
        ctx.drawImage(
          limeImg as unknown as CanvasImageSource,
          -limeSize * 0.5,
          -limeSize * 0.5,
          limeSize,
          limeSize,
        );
      } else {
        ctx.fillStyle = '#6CCF2D';
        ctx.strokeStyle = '#2B5B10';
        ctx.lineWidth = 3 * propScale;
        ctx.beginPath();
        ctx.arc(0, 0, limeSize * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      const sparkEnd = limeStart + 0.60;
      const sparkFade =
        progressSec < sparkEnd
          ? 1 - Math.max(0, (progressSec - (limeStart + 0.22)) / 0.38)
          : plating.hasLime
            ? 0.55
            : 0;
      if (sparkFade > 0.05) {
        const count = plating.hasLime ? 5 : 3;
        ctx.save();
        ctx.fillStyle = '#BEF264';
        for (let i = 0; i < count; i += 1) {
          const ang = -Math.PI * 0.85 + (i / Math.max(1, count - 1)) * Math.PI * 1.1;
          const dist = (30 + Math.min(1, (progressSec - limeStart) / 0.35) * 14) * propScale;
          const px = limeX + Math.cos(ang) * dist;
          const py = limeY + Math.sin(ang) * dist;
          const twinkle = 0.5 + 0.5 * Math.sin(animClock * 6 + i * 1.7);
          ctx.globalAlpha = sparkFade * twinkle;
          ctx.beginPath();
          ctx.arc(px, py, (plating.hasLime ? 3.8 : 2.8) * propScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  private drawPlatingOutro(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    viewSafeTop: number,
    viewSafeBottom: number,
    t: number,
    bleed: LogicalViewportBounds,
  ): void {
    this.drawModalBackdrop(ctx, bleed, 'rgba(24, 11, 5, 0.62)');

    const plating = engine.plating;
    if (!plating) return;

    // Live count & live summit tracking for dynamic pull-back camera!
    let landedCount = 0;
    let activePeakY = 0;
    for (let i = 0; i < plating.pieces.length; i += 1) {
      const p = plating.pieces[i];
      if (engine.platingTimer >= p.dropDelay + p.dropDuration * 0.5) {
        landedCount += 1;
      }
      if (engine.platingTimer >= p.dropDelay && p.targetY < activePeakY) {
        activePeakY = p.targetY;
      }
    }
    const targetPeak = Math.min(-95, activePeakY - 58);
    const localBottom = 115;
    const localW = 435;
    const localH = localBottom - targetPeak;

    const hasComedy = plating.comedyCount > 0;
    const viewTop = viewSafeTop + (hasComedy ? 200 : 174);
    const viewBottom = viewSafeBottom - 108;
    const viewH = Math.max(240, viewBottom - viewTop);
    const viewW = LOGICAL_WIDTH - 32;

    const camScale =
      plating.tier === 'empty'
        ? 1.0
        : Math.max(0.24, Math.min(1.0, viewW / localW, viewH / localH));

    // For short piles stay centered near 520; as mountain grows tall, anchor plate bottom near viewBottom
    const growT = Math.max(0, Math.min(1, (localH - 270) / 140));
    const anchorY =
      (1 - growT) * 520 + growT * (viewBottom - localBottom * camScale);

    // Warm golden spotlight stretching dynamically behind plate & mountain
    const spotCenterY = Math.max(viewTop + 90, anchorY + targetPeak * 0.35 * camScale);
    ctx.save();
    ctx.fillStyle = '#FFC650';
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(270, spotCenterY, 275, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.20;
    ctx.beginPath();
    ctx.arc(270, spotCenterY, 165, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Top portion ribbon badge with LIVE ticking count + height badge once landed
    const headerTitle =
      plating.tier === 'empty'
        ? s.serveEmptyTitle
        : plating.tier === 'gunung'
          ? s.portionGunung
          : plating.tier === 'juragan'
            ? s.portionJuragan
            : plating.tier === 'spesial'
              ? s.portionSpesial
              : s.portionHemat;

    const topY = viewSafeTop + 56;
    const ribW = 420;
    const ribX = (LOGICAL_WIDTH - ribW) * 0.5;
    drawRoundedRect(
      ctx,
      ribX,
      topY,
      ribW,
      90,
      22,
      'rgba(42, 20, 8, 0.94)',
      plating.tier === 'gunung' ? '#FFE45C' : '#F5C14A',
      plating.tier === 'gunung' ? 4 : 3.5,
    );
    drawOutlinedText(
      ctx,
      headerTitle.toUpperCase(),
      270,
      topY + 34,
      fontSpec(900, 28),
      plating.tier === 'empty' ? '#FF9E9E' : '#FFE05C',
      '#240D02',
      5,
    );

    const rainSettled = engine.platingTimer >= plating.rainEndSec - 0.05;
    let subText = s.serveEmptySub;
    if (plating.tier !== 'empty') {
      if (!rainSettled && plating.totalSliced > 8) {
        subText = `${landedCount} / ${formatTemplate(s.platedCountLabel, { n: plating.totalSliced })}`;
      } else if (plating.totalSliced >= 15) {
        subText = `${formatTemplate(s.platedCountLabel, { n: plating.totalSliced })}  •  ${this.formatMountainHeight(plating.heightCm, s)}`;
      } else {
        subText = formatTemplate(s.platedCountLabel, { n: plating.totalSliced });
      }
    }
    drawOutlinedText(
      ctx,
      subText,
      270,
      topY + 67,
      fontSpec(800, 15),
      '#FFF3DA',
      '#240D02',
      2.5,
    );

    if (hasComedy) {
      const cText = formatTemplate(s.platingComedyBadge, { n: plating.comedyCount });
      const cW = Math.min(340, Math.max(200, cText.length * 9.5 + 32));
      drawRoundedRect(ctx, 270 - cW * 0.5, topY + 98, cW, 28, 14, '#701A75', '#F0ABFC', 2.2);
      drawOutlinedText(ctx, cText, 270, topY + 113, fontSpec(900, 12), '#FDF4FF', '#3B0764', 2.5);
    }

    // Real 1-to-1 Batagor Mountain + equipped Plate + Bowl + Topper + Jeruk Nipis!
    this.drawPlatedBatagor(
      ctx,
      plating,
      assets,
      engine.platingTimer,
      270,
      anchorY,
      camScale,
      t,
      {
        plate: engine.save.equippedPlate,
        bowl: engine.save.equippedBowl,
        topper: engine.save.equippedTopper,
      },
    );

    // Ending beat callout once dipping bowl & lime settle
    const calloutStart = plating.limeStartSec + 0.34;
    if (plating.endedByBomb && engine.platingTimer >= Math.max(1.0, plating.limeStartSec + 0.14)) {
      drawStampBadge(ctx, s.serveBombTag, 386, Math.max(viewTop + 40, anchorY + plating.peakY * camScale + 20), 0.16, '#DC2626', 1.0);
    } else if (plating.tier !== 'empty' && engine.platingTimer >= calloutStart) {
      const p = Math.min(1, (engine.platingTimer - calloutStart) / 0.25);
      const pop = 0.8 + Math.sin(p * Math.PI * 0.7) * 0.25;
      ctx.save();
      ctx.translate(270, viewSafeBottom - 80);
      ctx.scale(pop, pop);
      drawOutlinedText(ctx, s.serveSubtitle, 0, 0, fontSpec(900, 28), '#FFE87A', '#3A1603', 6);
      ctx.restore();
    }

    // Subtle tap-to-skip hint
    const pulse = 0.60 + Math.sin(t * 5) * 0.18;
    ctx.save();
    ctx.globalAlpha = pulse;
    drawRoundedRect(ctx, 180, viewSafeBottom - 50, 180, 30, 15, 'rgba(20, 10, 4, 0.68)', 'rgba(255, 224, 138, 0.65)', 1.5);
    drawOutlinedText(
      ctx,
      s.tapToSkipHint,
      270,
      viewSafeBottom - 34,
      fontSpec(800, 11),
      '#FFF2CC',
      '#140802',
      2,
    );
    ctx.restore();
  }

  private drawGameOverModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    viewSafeTop: number,
    viewSafeBottom: number,
    adBusy: boolean,
    t: number,
    screenAge: number,
    modalScale: number,
    capsuleBottom = viewSafeTop + 56,
    hasCapsule = false,
    bleed: LogicalViewportBounds = {
      left: 0,
      top: 0,
      right: LOGICAL_WIDTH,
      bottom: LOGICAL_HEIGHT,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
    },
  ): void {
    const plating = engine.plating;
    const isEmpty = !plating || plating.tier === 'empty';

    // Branch A: Full-Screen "PAMER PIRING" / "FLEX VIEW" screenshot mode!
    if (engine.plateShowcaseMode && plating && !isEmpty) {
      this.drawModalBackdrop(ctx, bleed, 'rgba(20, 9, 4, 0.78)');

      const headY = hasCapsule ? Math.max(viewSafeTop + 34, capsuleBottom + 24) : viewSafeTop + 34;
      const headline =
        plating.tier === 'gunung' ? s.portionGunung : s.serveHeadline;
      drawOutlinedText(
        ctx,
        headline,
        270,
        headY,
        fontSpec(900, 34),
        '#FFE04D',
        '#3A1403',
        8,
      );

      // Golden trophy stats pill
      const statStr = `${formatTemplate(s.platedCountLabel, { n: plating.totalSliced })}  •  ${this.formatMountainHeight(plating.heightCm, s)}`;
      const pillW = Math.min(440, Math.max(250, statStr.length * 10.5 + 42));
      drawRoundedRect(
        ctx,
        270 - pillW * 0.5,
        headY + 26,
        pillW,
        34,
        17,
        '#4E230B',
        '#FFD43B',
        2.5,
      );
      drawOutlinedText(
        ctx,
        statStr,
        270,
        headY + 44,
        fontSpec(900, 15),
        '#FFF5CC',
        '#240D02',
        2.5,
      );

      drawOutlinedText(
        ctx,
        `${s.finalScoreLabel} ${engine.score}`,
        166,
        headY + 86,
        fontSpec(900, 20),
        '#FFF3DA',
        '#240D02',
        4,
      );
      const rankColor =
        engine.lastRank === 'master'
          ? '#D97706'
          : engine.lastRank === 'juragan'
            ? '#0F766E'
            : '#B91C1C';
      drawStampBadge(
        ctx,
        getRankTitle(engine.lastRank, s).toUpperCase(),
        356,
        headY + 86,
        -0.08,
        rankColor,
        0.78,
      );

      // Full-height showcase bounds maximizing the towering Batagor Mountain!
      const viewTop = headY + 124;
      const viewBottom = viewSafeBottom - 104;
      const viewH = Math.max(300, viewBottom - viewTop);
      const viewW = LOGICAL_WIDTH - 28;
      const localBottom = 115;
      const localTop = Math.min(-95, plating.peakY - 56);
      const localH = localBottom - localTop;
      const flexScale = Math.max(0.26, Math.min(1.0, viewW / 435, viewH / localH));
      const plateAnchorY = viewBottom - localBottom * flexScale;

      const spotCenterY = Math.max(viewTop + 110, plateAnchorY + localTop * 0.35 * flexScale);
      ctx.save();
      ctx.fillStyle = '#FFD068';
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.arc(270, spotCenterY, 275, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.20;
      ctx.beginPath();
      ctx.arc(270, spotCenterY, 165, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      this.drawPlatedBatagor(
        ctx,
        plating,
        assets,
        engine.platingDuration,
        270,
        plateAnchorY,
        flexScale,
        t,
        {
          plate: engine.save.equippedPlate,
          bowl: engine.save.equippedBowl,
          topper: engine.save.equippedTopper,
        },
      );

      if (plating.comedyCount > 0) {
        drawStampBadge(
          ctx,
          formatTemplate(s.platingComedyBadge, { n: plating.comedyCount }),
          132,
          viewTop + 56,
          -0.11,
          '#A21CAF',
          0.66,
        );
      }

      // Optional 105★ Golden Crown frame on Pamer Piring!
      const hasCrown = getTotalSagaStars(engine.getSagaProgress()) >= 105;
      if (hasCrown) {
        drawRoundedRect(ctx, 10, viewSafeTop + 6, LOGICAL_WIDTH - 20, viewSafeBottom - viewSafeTop - 12, 24, undefined, '#FFD43B', 6);
        drawRoundedRect(ctx, 150, headY + 106, 240, 22, 11, '#B45309', '#FEF08A', 1.8);
        drawOutlinedText(ctx, `♛ ${s.shareCardCrownTag}`, 270, headY + 118, fontSpec(900, 10), '#FFFDE0', '#3B1806', 2);
      }

      // Clean watermark greeting pill + compact FLEX CARD share button + tap-to-return hint
      const subW = Math.min(280, Math.max(190, s.serveSubtitle.length * 10 + 36));
      drawRoundedRect(
        ctx,
        24,
        viewSafeBottom - 84,
        subW,
        36,
        18,
        'rgba(66, 30, 10, 0.90)',
        '#FFD43B',
        2.2,
      );
      drawOutlinedText(
        ctx,
        s.serveSubtitle,
        24 + subW * 0.5,
        viewSafeBottom - 65,
        fontSpec(900, 14),
        '#FFE98A',
        '#240D02',
        3,
      );

      const cardBtnW = 152;
      const shareCardRect = {
        x: LOGICAL_WIDTH - cardBtnW - 24,
        y: viewSafeBottom - 86,
        w: cardBtnW,
        h: 40,
      };
      drawButton(ctx, shareCardRect, s.shareCardButton, {
        theme: 'gold',
        fontSize: 13,
        radius: 14,
        pressed: pressedId === 'share_card',
      });
      registry.add('share_card', shareCardRect);

      const pulse = 0.65 + Math.sin(t * 5) * 0.18;
      ctx.save();
      ctx.globalAlpha = pulse;
      drawOutlinedText(
        ctx,
        s.flexViewBackHint,
        270,
        viewSafeBottom - 26,
        fontSpec(800, 12),
        '#FFF2CC',
        '#140802',
        2.5,
      );
      ctx.restore();
      return;
    }

    // Branch B: Normal Result Card with auto-fitted mountain + PAMER PIRING pill button
    this.drawModalBackdrop(ctx, bleed, 'rgba(22, 10, 5, 0.72)');
    const hasRunCoins = engine.runCoinsEarned > 0;
    const nearMission = findNearCompleteDailyMission(engine.save.dailyMissions);
    const showHookStrip = Boolean(nearMission || engine.showDay2HookOnGameOver);

    const pw = 452;
    const ph = (hasRunCoins ? 386 : 448) + (showHookStrip ? 40 : 0);
    const totalContentH = 336 + ph;
    const availH = viewSafeBottom - viewSafeTop;
    const extraGap = Math.max(0, Math.min(48, (availH - totalContentH) * 0.35));
    const headTop = viewSafeTop + extraGap;

    // 1. Hero celebratory header framing the finished plate
    const sagaRes = engine.mode === 'saga' ? engine.sagaResult : null;
    const isDaily = engine.isDailyChallengeRun;
    const dailyRes = isDaily ? engine.lastDailyChallengeResult : null;
    const headline = isDaily
      ? sagaRes?.won
        ? s.dailyChallengeTitle
        : s.sagaFailTitle
      : sagaRes
        ? sagaRes.won
          ? s.sagaVictoryTitle
          : s.sagaFailTitle
        : isEmpty
          ? s.serveEmptyTitle
          : s.serveHeadline;
    const headColor =
      (sagaRes && !sagaRes.won) || isEmpty || engine.gameOverReason === 'bomb'
        ? '#FF9A76'
        : '#FFD645';
    drawOutlinedText(
      ctx,
      headline,
      270,
      headTop + 34,
      fontSpec(900, 34),
      headColor,
      '#3A1403',
      8,
    );

    const subPillText = isDaily
      ? dailyRes?.won
        ? `${s.dailyChallengeClearedTag} · ${formatTemplate(s.dailyChallengeStreakLabel, { n: dailyRes.streak })}`
        : `${s.dailyChallengeButton} · ${engine.save.dailyChallenge.todayDateKey}`
      : sagaRes && engine.activeSagaStage
        ? `${formatTemplate(s.sagaStageLabel, { code: engine.activeSagaStage.code })} · ${
            s.localeCode === 'ID' ? engine.activeSagaStage.titleId : engine.activeSagaStage.titleEn
          }`
        : isEmpty
          ? s.serveEmptySub
          : s.serveSubtitle;
    const subPillW = Math.min(390, Math.max(204, subPillText.length * 9.8 + 36));
    drawRoundedRect(
      ctx,
      270 - subPillW * 0.5,
      headTop + 58,
      subPillW,
      30,
      15,
      '#5B2B11',
      '#FFD43B',
      2.2,
    );
    drawOutlinedText(
      ctx,
      subPillText,
      270,
      headTop + 74,
      fontSpec(800, 13),
      '#FFF5D6',
      '#240D02',
      2.5,
    );

    // 2. Auto-fitted spotlight showcase holding even a 600-slice mountain cleanly below header!
    const boxTop = headTop + 94;
    const boxBottom = headTop + 318;
    const boxH = boxBottom - boxTop;
    const localBottom = 115;
    const localTop = plating && !isEmpty ? Math.min(-95, plating.peakY - 46) : -95;
    const fitScale =
      plating && !isEmpty
        ? Math.max(0.22, Math.min(0.76, (LOGICAL_WIDTH - 36) / 435, boxH / (localBottom - localTop)))
        : 0.76;
    const plateCenterY =
      plating && !isEmpty && localBottom - localTop > 220
        ? boxBottom - 104 * fitScale
        : headTop + 210;

    ctx.save();
    ctx.fillStyle = '#FFD068';
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(270, (boxTop + boxBottom) * 0.5, 175, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.20;
    ctx.beginPath();
    ctx.arc(270, (boxTop + boxBottom) * 0.5, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (plating) {
      this.drawPlatedBatagor(
        ctx,
        plating,
        assets,
        engine.platingDuration,
        270,
        plateCenterY,
        fitScale,
        t,
        {
          plate: engine.save.equippedPlate,
          bowl: engine.save.equippedBowl,
          topper: engine.save.equippedTopper,
        },
      );
      if (plating.endedByBomb) {
        drawStampBadge(ctx, s.serveBombTag, 392, headTop + 150, 0.16, '#DC2626', 0.88);
      }

      // Compact height badge on left for big mountains
      let leftBadgeY = headTop + 94;
      if (!isEmpty && plating.totalSliced >= 15) {
        const hStr = `${plating.totalSliced}× • ${this.formatMountainHeight(plating.heightCm, s)}`;
        const hw = Math.min(184, hStr.length * 8.2 + 22);
        drawRoundedRect(ctx, 16, leftBadgeY, hw, 28, 14, 'rgba(42, 20, 8, 0.88)', '#F5C14A', 2);
        drawOutlinedText(ctx, hStr, 16 + hw * 0.5, leftBadgeY + 15, fontSpec(800, 11), '#FFE87A', '#1E0B02', 2);
        leftBadgeY += 32;
      }

      // Compact chaos comedy pill directly below height badge
      if (!isEmpty && plating.comedyCount > 0) {
        const cShort = formatTemplate(s.platingComedyShort, { n: plating.comedyCount });
        const cw = Math.min(148, Math.max(96, cShort.length * 8.2 + 22));
        drawRoundedRect(ctx, 16, leftBadgeY, cw, 24, 12, '#701A75', '#F0ABFC', 1.8);
        drawOutlinedText(ctx, cShort, 16 + cw * 0.5, leftBadgeY + 13, fontSpec(800, 10), '#FDF4FF', '#3B0764', 2);
        leftBadgeY += 28;
      }

      // Friend Challenge Code dashed pill / Victory pill
      if (engine.lastGeneratedChallengeCode) {
        const codeTxt = formatTemplate(s.challengeCodeLabel, { code: engine.lastGeneratedChallengeCode });
        const cw = Math.min(176, Math.max(122, codeTxt.length * 7.8 + 20));
        ctx.save();
        drawRoundedRect(ctx, 16, leftBadgeY, cw, 24, 8, '#FFF7E4', '#92400E', 1.8);
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.55)';
        roundedRectPath(ctx, 19, leftBadgeY + 3, cw - 6, 18, 5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        drawAutoFitOutlinedText(ctx, codeTxt, 16 + cw * 0.5, leftBadgeY + 13, cw - 12, 10, 8, 900, '#78350F', '#FFFDF2', 0);
        leftBadgeY += 28;
      }
      if (engine.activeChallenge) {
        const cw = 128;
        drawRoundedRect(
          ctx,
          16,
          leftBadgeY,
          cw,
          24,
          12,
          engine.challengeWon ? '#15803D' : '#78350F',
          engine.challengeWon ? '#86EFAC' : '#FDE68A',
          1.8,
        );
        drawAutoFitOutlinedText(
          ctx,
          engine.challengeWon
            ? s.challengeWinPill
            : formatTemplate(s.challengeTargetPill, { n: engine.activeChallenge.target }),
          16 + cw * 0.5,
          leftBadgeY + 13,
          cw - 14,
          10,
          8,
          900,
          '#FFFBEB',
          '#1C0B02',
          1.4,
        );
      }

      // Compact "PAMER PIRING" / "FLEX VIEW" pill button at top-right of showcase area
      if (!isEmpty) {
        const flexRect = { x: LOGICAL_WIDTH - 134, y: headTop + 94, w: 118, h: 30 };
        drawButton(ctx, flexRect, s.flexViewButton, {
          theme: 'gold',
          fontSize: 11,
          radius: 15,
          pressed: pressedId === 'toggle_plate_showcase',
        });
        registry.add('toggle_plate_showcase', flexRect);
      }
    }

    // 3. Compact lower warung serving receipt card (zero overlap, screenshot-worthy!)
    const px = (LOGICAL_WIDTH - pw) * 0.5;
    const py = headTop + 328;

    ctx.save();
    ctx.translate(px + pw * 0.5, py + ph * 0.5);
    ctx.scale(modalScale, modalScale);
    ctx.translate(-(px + pw * 0.5), -(py + ph * 0.5));

    drawThemedPanel(ctx, px, py, pw, ph, 'receipt', '#C27428', assets.icons.uiAtlas);

    // Score (or Shift Malam orders) + Rank strip
    const isShiftResult = engine.mode === 'shift';
    const rollFrac = Math.min(1, screenAge / 0.45);
    const easedRoll = 1 - Math.pow(1 - rollFrac, 3);
    const shownScore = Math.round((isShiftResult ? engine.shiftOrdersCompleted : engine.score) * easedRoll);

    drawRoundedRect(ctx, px + 24, py + 20, pw - 48, 118, 18, '#F5E0B5', '#9C6B39', 3);

    drawAutoFitOutlinedText(
      ctx,
      isShiftResult ? s.shiftMalamButton : s.finalScoreLabel,
      px + 136,
      py + 44,
      166,
      13,
      10,
      800,
      '#754721',
      '#FFF4DA',
      0,
    );
    drawOutlinedText(
      ctx,
      String(shownScore),
      px + 136,
      py + 96,
      `900 58px ${getFontFamily()}`,
      '#3A1804',
      '#FFFDF5',
      4.5,
    );

    if (engine.isNewBest) {
      const bob = Math.sin(t * 7) * 2.2;
      drawRoundedRect(ctx, px + 18, py + 10 + bob, 118, 26, 13, '#E63946', '#FFD43B', 2.2);
      drawOutlinedText(
        ctx,
        s.newBestBadge,
        px + 77,
        py + 24 + bob,
        `900 11px ${getFontFamily()}`,
        '#FFF5B0',
        '#4A070C',
        2.2,
      );
    }

    // Mode pill on right side above rank stamp (or Saga 3-star trophy display!)
    const modeLabel = isDaily
      ? s.dailyChallengeButton
      : isShiftResult
        ? s.shiftMalamTitle
        : sagaRes
          ? s.modeSaga
          : engine.mode === 'arcade'
            ? s.modeArcade
            : s.modeClassic;
    drawRoundedRect(ctx, px + pw - 196, py + 32, 148, 26, 13, '#5B3117', '#FFD43B', 2);
    drawAutoFitOutlinedText(
      ctx,
      modeLabel,
      px + pw - 122,
      py + 46,
      136,
      11,
      9,
      800,
      '#FFF3DA',
      '#260E03',
      2,
    );

    // Saga 3-star display OR slammed tilted rubber ink-stamp for Rank
    if (sagaRes) {
      for (let i = 0; i < 3; i += 1) {
        const sx = px + pw - 156 + i * 34;
        const sy = py + 94;
        const lit = i < sagaRes.stars;
        drawStarPath(ctx, sx, sy, 5, 16, 7.2);
        ctx.fillStyle = lit ? '#FFD43B' : '#CBB994';
        ctx.fill();
        ctx.strokeStyle = '#3A1804';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      if (sagaRes.bossChestCoins > 0) {
        drawOutlinedText(
          ctx,
          formatTemplate(s.sagaBossChestToast, { coins: sagaRes.bossChestCoins }),
          px + pw - 122,
          py + 124,
          `800 10px ${getFontFamily()}`,
          '#B45309',
          '#FFF8E0',
          0,
        );
      } else if (!sagaRes.won) {
        drawOutlinedText(
          ctx,
          `${sagaRes.progressPct}%`,
          px + pw - 122,
          py + 124,
          `900 12px ${getFontFamily()}`,
          '#B91C1C',
          '#FFF8E0',
          0,
        );
      }
    } else {
      const stampDelay = 0.24;
      if (screenAge >= stampDelay) {
        const sp = Math.min(1, (screenAge - stampDelay) / 0.16);
        const stampScale = 1.6 - sp * 0.6;
        const rankColor =
          engine.lastRank === 'master'
            ? '#D97706'
            : engine.lastRank === 'juragan'
              ? '#0F766E'
              : '#B91C1C';
        drawStampBadge(
          ctx,
          getRankTitle(engine.lastRank, s).toUpperCase(),
          px + pw - 122,
          py + 94,
          -0.11,
          rankColor,
          stampScale * 0.92,
        );
      }
    }

    // Koin Earned bar with inline golden 2x AD button
    const koinY = py + 152;
    const koinW = pw - 48;
    drawRoundedRect(ctx, px + 24, koinY, koinW, 56, 16, '#EED3A1', '#8C582B', 2.5);
    this.drawCoinIcon(ctx, px + 54, koinY + 28, 13, assets);
    drawOutlinedText(
      ctx,
      `+${engine.runCoinsEarned} ${s.coinUnit}`,
      px + 76,
      koinY + 29,
      `900 21px ${getFontFamily()}`,
      '#78350F',
      '#FFF9DC',
      2,
      'left',
    );

    if (hasRunCoins) {
      if (!engine.doubleCoinsClaimed) {
        const inlineAdRect = { x: px + pw - 148, y: koinY + 7, w: 112, h: 42 };
        drawButton(ctx, inlineAdRect, adBusy ? '...' : s.doubleCoinsShort, {
          theme: 'gold',
          fontSize: 15,
          radius: 13,
          pressed: pressedId === 'double_coins',
          disabled: adBusy,
        });
        registry.add('double_coins', inlineAdRect);
      } else {
        drawRoundedRect(ctx, px + pw - 142, koinY + 12, 102, 32, 16, '#18A85C', '#0B2F1B', 2);
        drawOutlinedText(ctx, '✓ 2×', px + pw - 91, koinY + 29, `900 15px ${getFontFamily()}`, '#FFFFFF', '#0B2F1B', 2);
      }
    }

    // Embedded 32px dashed coupon strip for near-complete daily mission or Day-2 tutorial hook
    const bx = px + 24;
    const bw = pw - 48;
    if (showHookStrip) {
      const stripY = koinY + 64;
      const stripH = 32;
      ctx.save();
      drawRoundedRect(ctx, bx, stripY, bw, stripH, 10, '#FFF7E4', '#C27428', 1.6);
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(156, 107, 57, 0.55)';
      ctx.lineWidth = 1.1;
      roundedRectPath(ctx, bx + 3, stripY + 3, bw - 6, stripH - 6, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const uiAtlas = assets.icons.uiAtlas;
      if (nearMission) {
        drawAtlasIcon(ctx, uiAtlas, 'daily_clipboard', bx + 20, stripY + stripH * 0.5, 20);
        const label = formatTemplate(s.dailyMissionTemplates[nearMission.kind], {
          n: nearMission.target,
          item: nearMission.targetEntity ? s.snackNames[nearMission.targetEntity] : '',
        });
        const text = formatTemplate(s.nearMissionPill, {
          label,
          cur: nearMission.progress,
          target: nearMission.target,
        });
        drawAutoFitOutlinedText(
          ctx,
          text,
          bx + 36,
          stripY + stripH * 0.5 + 0.5,
          bw - 118,
          11,
          8.5,
          800,
          '#5C2C14',
          '#FFFDF2',
          0,
          'left',
        );
        const barW = 64;
        const barX = bx + bw - barW - 12;
        const barY = stripY + 11;
        drawRoundedRect(ctx, barX, barY, barW, 10, 5, '#DCC8A4', '#8C582B', 1.1);
        const frac = Math.max(0.05, Math.min(1, nearMission.progress / Math.max(1, nearMission.target)));
        drawRoundedRect(ctx, barX + 1.5, barY + 1.5, Math.max(8, (barW - 3) * frac), 7, 3.5, '#16A34A');
      } else {
        drawAtlasIcon(ctx, uiAtlas, 'calendar_stamp', bx + 20, stripY + stripH * 0.5, 20);
        drawAutoFitOutlinedText(
          ctx,
          s.day2HookPill,
          bx + bw * 0.5 + 10,
          stripY + stripH * 0.5 + 0.5,
          bw - 54,
          11.5,
          9,
          900,
          '#92400E',
          '#FFFDF2',
          0,
        );
      }
    }

    // Heroic primary CTA (Next Stage on Saga Win, Retry Stage on Saga Fail, Play Again otherwise)
    const playY = koinY + 70 + (showHookStrip ? 40 : 0);
    const hasNextStage = Boolean(
      !isDaily &&
        !engine.isJbrTastingRun &&
        !engine.isJtgTastingRun &&
        !engine.isJtmTastingRun &&
        sagaRes &&
        sagaRes.won &&
        sagaRes.stageId < SAGA_REGIONS[engine.save.saga.activeRegion].stages.length,
    );
    const primaryId = isDaily
      ? 'restart_game'
      : sagaRes
        ? hasNextStage
          ? 'saga_next_stage'
          : 'restart_game'
        : 'restart_game';
    const primaryLabel = isDaily
      ? s.dailyChallengeReplay
      : sagaRes
        ? hasNextStage
          ? s.sagaStageNext
          : s.sagaStageRetry
        : s.playAgainButton;
    const playRect = { x: bx, y: playY, w: bw, h: 68 };
    drawButton(ctx, playRect, primaryLabel, {
      theme: 'emerald',
      fontSize: 22,
      pressed: pressedId === primaryId,
    });
    registry.add(primaryId, playRect);

    let footerY = playY + 84;
    if (!hasRunCoins) {
      const freeRect = { x: bx, y: playY + 82, w: bw, h: 50 };
      drawButton(ctx, freeRect, adBusy ? '...' : s.shopFreeCoins, {
        theme: 'gold',
        fontSize: 16,
        radius: 15,
        pressed: pressedId === 'shop_free_coins',
        disabled: adBusy,
      });
      registry.add('shop_free_coins', freeRect);
      footerY = playY + 146;
    }

    // Compact 3-column footer row
    const footGap = 10;
    const footW = (bw - footGap * 2) / 3;
    const footH = 52;

    const shareRect = { x: bx, y: footerY, w: footW, h: footH };
    drawButton(ctx, shareRect, s.shareButton, {
      theme: 'cream',
      fontSize: 14,
      radius: 14,
      pressed: pressedId === 'share_score',
    });
    registry.add('share_score', shareRect);

    if (isDaily) {
      const dailyModalRect = { x: bx + footW + footGap, y: footerY, w: footW, h: footH };
      drawButton(ctx, dailyModalRect, s.dailyChallengeButton, {
        theme: 'gold',
        fontSize: 11,
        radius: 14,
        pressed: pressedId === 'open_daily_challenge',
      });
      registry.add('open_daily_challenge', dailyModalRect);

      const mapRect = { x: bx + (footW + footGap) * 2, y: footerY, w: footW, h: footH };
      drawButton(ctx, mapRect, s.sagaMapButton, {
        theme: 'wood',
        fontSize: 12,
        radius: 14,
        pressed: pressedId === 'open_saga_map',
      });
      registry.add('open_saga_map', mapRect);
    } else if (sagaRes) {
      const mapRect = { x: bx + footW + footGap, y: footerY, w: footW, h: footH };
      drawButton(ctx, mapRect, s.sagaMapButton, {
        theme: 'gold',
        fontSize: 13,
        radius: 14,
        pressed: pressedId === 'open_saga_map',
      });
      registry.add('open_saga_map', mapRect);

      const thirdId = hasNextStage ? 'restart_game' : 'open_shop';
      const thirdLabel = hasNextStage ? s.restartButton : s.shopTitle.split(' ')[0];
      const thirdRect = { x: bx + (footW + footGap) * 2, y: footerY, w: footW, h: footH };
      drawButton(ctx, thirdRect, thirdLabel, {
        theme: 'wood',
        fontSize: 13,
        radius: 14,
        pressed: pressedId === thirdId,
      });
      registry.add(thirdId, thirdRect);
    } else {
      const shopRect = { x: bx + footW + footGap, y: footerY, w: footW, h: footH };
      drawButton(ctx, shopRect, s.shopTitle.split(' ')[0], {
        theme: 'wood',
        fontSize: 14,
        radius: 14,
        pressed: pressedId === 'open_shop',
      });
      registry.add('open_shop', shopRect);

      const homeRect = { x: bx + (footW + footGap) * 2, y: footerY, w: footW, h: footH };
      drawButton(ctx, homeRect, s.homeButton, {
        theme: 'wood',
        fontSize: 14,
        radius: 14,
        pressed: pressedId === 'go_home',
      });
      registry.add('go_home', homeRect);
    }
    ctx.restore();
  }

  private drawShopScreen(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    vfx: VfxSystem,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    viewSafeTop: number,
    viewSafeBottom: number,
    capsuleBottom: number,
    adBusy: boolean,
    t: number,
    bleed: LogicalViewportBounds,
  ): void {
    this.drawModalBackdrop(ctx, bleed, 'rgba(22, 12, 6, 0.74)');

    // Top row safely clear of TikTok top-right capsule
    const topY = viewSafeTop + 8;
    const backRect = { x: 18, y: topY, w: 128, h: 42 };
    drawButton(ctx, backRect, `← ${s.shopBack}`, {
      theme: 'wood',
      fontSize: 14,
      radius: 15,
      pressed: pressedId === 'close_shop',
    });
    registry.add('close_shop', backRect);

    this.drawCoinPill(ctx, 156, topY + 1, 144, 40, engine.save.coins, assets);

    // Snug, zero-void Warung awning panel
    const panelTop = Math.max(topY + 72, capsuleBottom + 16);
    const maxAvailH = viewSafeBottom - 16 - panelTop;
    const panelH = Math.min(760, Math.max(660, maxAvailH));
    const px = 20;
    const pw = LOGICAL_WIDTH - 40;

    drawThemedPanel(ctx, px, panelTop, pw, panelH, 'warung', '#D89E36', assets.icons.uiAtlas);

    // Shop title
    drawOutlinedText(ctx, s.shopTitle, 270, panelTop + 54, `900 30px ${getFontFamily()}`, '#F6A428', '#3A1804', 6);

    // Tabs: Blades / Boards / Meja Saji
    const tabY = panelTop + 84;
    const tabGap = 8;
    const tabW = (pw - 52 - tabGap * 2) / 3;
    const bladeTabRect = { x: px + 26, y: tabY, w: tabW, h: 48 };
    const boardTabRect = { x: px + 26 + tabW + tabGap, y: tabY, w: tabW, h: 48 };
    const sajianTabRect = { x: px + 26 + (tabW + tabGap) * 2, y: tabY, w: tabW, h: 48 };

    drawButton(ctx, bladeTabRect, s.shopTabBlades, {
      theme: engine.shopTab === 'blades' ? 'gold' : 'cream',
      fontSize: 15,
      radius: 15,
      pressed: pressedId === 'tab_blades',
    });
    registry.add('tab_blades', bladeTabRect);

    drawButton(ctx, boardTabRect, s.shopTabBoards, {
      theme: engine.shopTab === 'boards' ? 'gold' : 'cream',
      fontSize: 15,
      radius: 15,
      pressed: pressedId === 'tab_boards',
    });
    registry.add('tab_boards', boardTabRect);

    drawButton(ctx, sajianTabRect, s.shopTabSajian, {
      theme: engine.shopTab === 'sajian' ? 'gold' : 'cream',
      fontSize: 15,
      radius: 15,
      pressed: pressedId === 'tab_sajian',
    });
    registry.add('tab_sajian', sajianTabRect);

    const contentTop = tabY + 62;
    const freeBtnH = 58;
    const freeBtnY = panelTop + panelH - freeBtnH - 20;
    const navH = 34;
    const navY = freeBtnY - navH - 10;

    const drawShopPaginator = (
      curPage: number,
      pageCount: number,
      prevId: string,
      nextId: string,
    ) => {
      if (pageCount <= 1) return;
      const btnW = 54;
      const labelW = 114;
      const totalNavW = btnW * 2 + labelW + 24;
      const startX = (LOGICAL_WIDTH - totalNavW) * 0.5;
      const canPrev = curPage > 0;
      const canNext = curPage < pageCount - 1;

      const prevRect = { x: startX, y: navY, w: btnW, h: navH };
      drawButton(ctx, prevRect, '‹', {
        theme: canPrev ? 'wood' : 'slate',
        fontSize: 20,
        radius: 12,
        pressed: pressedId === prevId,
        disabled: !canPrev,
      });
      if (canPrev) registry.add(prevId, prevRect);

      drawRoundedRect(
        ctx,
        startX + btnW + 12,
        navY + 3,
        labelW,
        navH - 6,
        12,
        'rgba(58, 26, 8, 0.14)',
        'rgba(138, 86, 36, 0.45)',
        1.5,
      );
      drawOutlinedText(
        ctx,
        formatTemplate(s.shopPageLabel, { cur: curPage + 1, max: pageCount }),
        startX + btnW + 12 + labelW * 0.5,
        navY + navH * 0.5 + 1,
        `900 13px ${getFontFamily()}`,
        '#3A1804',
        '#FFF',
        0,
      );

      const nextRect = { x: startX + btnW + labelW + 24, y: navY, w: btnW, h: navH };
      drawButton(ctx, nextRect, '›', {
        theme: canNext ? 'wood' : 'slate',
        fontSize: 20,
        radius: 12,
        pressed: pressedId === nextId,
        disabled: !canNext,
      });
      if (canNext) registry.add(nextId, nextRect);
    };

    if (engine.shopTab === 'blades') {
      // Interactive live Blade Test Pad at top of Blades tab (zero dead void!)
      const padH = 112;
      const padRect = { x: px + 26, y: contentTop, w: pw - 52, h: padH };
      drawRoundedRect(ctx, padRect.x, padRect.y, padRect.w, padRect.h, 18, '#28150B', '#6E3E1E', 3);

      // Faint chopping board lines inside pad
      ctx.save();
      roundedRectPath(ctx, padRect.x + 2, padRect.y + 2, padRect.w - 4, padRect.h - 4, 16);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.08)';
      ctx.lineWidth = 2;
      for (let gx = padRect.x + 48; gx < padRect.x + padRect.w; gx += 58) {
        ctx.beginPath();
        ctx.moveTo(gx, padRect.y);
        ctx.lineTo(gx, padRect.y + padRect.h);
        ctx.stroke();
      }

      const equippedDef = getBladeDef(engine.getActiveBladeId());
      if (vfx.shopTrail.length >= 2) {
        this.drawStyledRibbon(ctx, vfx.shopTrail, equippedDef, t);
      } else {
        // Gentle looping showcase slash of the currently equipped blade
        const phase = (t * 0.95) % 1;
        const autoPts: TrailPoint[] = [];
        for (let k = 0; k < 14; k += 1) {
          const u = k / 13;
          const arcT = Math.max(0, Math.min(1, phase - (1 - u) * 0.36));
          autoPts.push({
            x: padRect.x + 42 + arcT * (padRect.w - 84),
            y: padRect.y + padRect.h * 0.62 - Math.sin(arcT * Math.PI) * 40,
            age: (1 - u) * 0.14,
            maxAge: 0.2,
          });
        }
        if (phase > 0.08) {
          this.drawStyledRibbon(ctx, autoPts, equippedDef, t);
        }
      }

      drawOutlinedText(
        ctx,
        `✦  ${s.shopSwipeTestHint}  ✦`,
        padRect.x + padRect.w * 0.5,
        padRect.y + padRect.h - 16,
        `800 11px ${getFontFamily()}`,
        'rgba(255, 232, 168, 0.72)',
        '#140903',
        2,
      );
      ctx.restore();
      registry.add('shop_test_pad', padRect);

      // Spacious paginated 2x2 Blade cards
      const pageCount = engine.getShopBladePageCount();
      const pageIdx = Math.max(0, Math.min(pageCount - 1, engine.shopBladePage));
      const sliceStart = pageIdx * SHOP_ITEMS_PER_PAGE;
      const pageBlades = BLADE_LIST.slice(sliceStart, sliceStart + SHOP_ITEMS_PER_PAGE);

      const gridTop = contentTop + padH + 12;
      const gridH = navY - gridTop - 10;
      const gap = 12;
      const cardW = (pw - 52 - gap) * 0.5;
      const cardH = Math.max(146, (gridH - gap) * 0.5);

      for (let i = 0; i < pageBlades.length; i += 1) {
        const blade = pageBlades[i];
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cx = px + 26 + col * (cardW + gap);
        const cy = gridTop + row * (cardH + gap);

        const unlocked = engine.save.unlockedBlades.includes(blade.id);
        const onTrial = !unlocked && isBladeTrialActive(engine.save.checkIn, blade.id);
        const equipped = engine.getActiveBladeId() === blade.id;

        drawRoundedRect(
          ctx,
          cx,
          cy,
          cardW,
          cardH,
          18,
          equipped ? '#FFF1BA' : onTrial ? '#FEF3C7' : '#F3DFB8',
          equipped ? '#18A85C' : onTrial ? '#D97706' : '#8C582B',
          equipped ? 4 : onTrial ? 3.2 : 2.5,
        );

        // Blade crescent trail preview frame (clipped so star glints stay inside border)
        drawRoundedRect(ctx, cx + 12, cy + 10, cardW - 24, 56, 12, '#2C180E', '#593319', 2);
        ctx.save();
        roundedRectPath(ctx, cx + 14, cy + 12, cardW - 28, 52, 10);
        ctx.clip();
        const previewPts: TrailPoint[] = [];
        for (let k = 0; k < 12; k += 1) {
          const frac = k / 11;
          previewPts.push({
            x: cx + 26 + frac * (cardW - 58),
            y: cy + 48 - Math.sin(frac * Math.PI) * 22 + Math.sin(t * 4 + k * 0.5 + i) * 2.2,
            age: (1 - frac) * 0.11,
            maxAge: 0.2,
          });
        }
        this.drawStyledRibbon(ctx, previewPts, blade, t);
        ctx.restore();

        if (onTrial) {
          drawRoundedRect(ctx, cx + cardW - 96, cy + 14, 82, 18, 9, '#D97706', '#FFF8C7', 1.4);
          drawOutlinedText(ctx, s.shopTrialBadge, cx + cardW - 55, cy + 23.5, fontSpec(900, 8.5), '#FFFBEB', '#451A03', 1.2);
        }

        drawOutlinedText(ctx, s.bladeNames[blade.id], cx + cardW * 0.5, cy + 84, `900 15px ${getFontFamily()}`, '#3A1804', '#FFF', 0);
        drawOutlinedText(ctx, s.bladeTaglines[blade.id], cx + cardW * 0.5, cy + 102, `700 10px ${getFontFamily()}`, '#754721', '#FFF', 0);

        const actRect = { x: cx + 14, y: cy + cardH - 46, w: cardW - 28, h: 38 };
        const canEquip = unlocked || onTrial;
        const btnLabel = equipped
          ? `✓ ${s.shopEquipped}`
          : canEquip
            ? s.shopEquip
            : `${blade.price} ${s.coinUnit}`;
        drawButton(ctx, actRect, btnLabel, {
          theme: equipped ? 'emerald' : canEquip ? 'gold' : engine.save.coins >= blade.price ? 'wood' : 'slate',
          fontSize: 12,
          radius: 13,
          pressed: pressedId === `blade_${blade.id}`,
          disabled: !canEquip && engine.save.coins < blade.price,
        });
        registry.add(`blade_${blade.id}`, actRect);
      }

      drawShopPaginator(pageIdx, pageCount, 'shop_blade_prev', 'shop_blade_next');
    } else if (engine.shopTab === 'boards') {
      // Paginated 2x2 Bandung Landmark Postcard Grid (7 landmarks across 2 pages!)
      const pageCount = engine.getShopBoardPageCount();
      const pageIdx = Math.max(0, Math.min(pageCount - 1, engine.shopBoardPage));
      const sliceStart = pageIdx * SHOP_ITEMS_PER_PAGE;
      const pageBoards = BOARD_LIST.slice(sliceStart, sliceStart + SHOP_ITEMS_PER_PAGE);

      const cols = 2;
      const gap = 12;
      const gridH = navY - contentTop - 10;
      const cardW = (pw - 52 - gap) / cols;
      const cardH = Math.max(186, (gridH - gap) * 0.5);

      for (let i = 0; i < pageBoards.length; i += 1) {
        const board = pageBoards[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = px + 26 + col * (cardW + gap);
        const cy = contentTop + row * (cardH + gap);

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

        const posterX = cx + 8;
        const posterY = cy + 8;
        const posterW = cardW - 16;
        const posterH = Math.max(88, cardH - 96);
        ctx.save();
        roundedRectPath(ctx, posterX, posterY, posterW, posterH, 12);
        ctx.clip();
        const img = assets.landmarks[board.id] ?? assets.boards[board.id];
        if (isImageReady(img)) {
          const sc = Math.max(posterW / img.width, posterH / img.height);
          ctx.drawImage(
            img as unknown as CanvasImageSource,
            posterX + (posterW - img.width * sc) * 0.5,
            posterY + (posterH - img.height * sc) * 0.5,
            img.width * sc,
            img.height * sc,
          );
        } else {
          const g = ctx.createLinearGradient(0, posterY, 0, posterY + posterH);
          g.addColorStop(0, board.fallbackTop);
          g.addColorStop(1, board.fallbackBottom);
          ctx.fillStyle = g;
          ctx.fillRect(posterX, posterY, posterW, posterH);
        }
        ctx.restore();
        drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 12, undefined, '#3A1804', 2);

        // Crisp title + tagline + action button below the landmark postcard
        drawOutlinedText(
          ctx,
          s.boardNames[board.id],
          cx + cardW * 0.5,
          posterY + posterH + 17,
          `900 14px ${getFontFamily()}`,
          '#3A1804',
          '#FFF',
          0,
        );
        drawOutlinedText(
          ctx,
          s.boardTaglines[board.id],
          cx + cardW * 0.5,
          posterY + posterH + 33,
          `700 10px ${getFontFamily()}`,
          '#754721',
          '#FFF',
          0,
        );

        const actRect = { x: cx + 12, y: cy + cardH - 44, w: cardW - 24, h: 36 };
        const btnLabel = equipped
          ? `✓ ${s.shopEquipped}`
          : unlocked
            ? s.shopEquip
            : `${board.price} ${s.coinUnit}`;
        drawButton(ctx, actRect, btnLabel, {
          theme: equipped ? 'emerald' : unlocked ? 'gold' : engine.save.coins >= board.price ? 'wood' : 'slate',
          fontSize: 12,
          radius: 13,
          pressed: pressedId === `board_${board.id}`,
          disabled: !unlocked && engine.save.coins < board.price,
        });
        registry.add(`board_${board.id}`, actRect);
      }

      drawShopPaginator(pageIdx, pageCount, 'shop_board_prev', 'shop_board_next');
    } else {
      // Tab 3: Meja Saji (Plating Atelier) with 144px Live Mini-Plating Preview Stage
      const stageH = 144;
      const stageX = px + 26;
      const stageW = pw - 52;
      drawRoundedRect(ctx, stageX, contentTop, stageW, stageH, 18, '#28150B', '#6E3E1E', 3);

      // Warm radial spotlight inside preview stage
      const pCx = stageX + stageW * 0.5 - 24;
      const pCy = contentTop + stageH * 0.5 + 16;
      ctx.save();
      roundedRectPath(ctx, stageX + 2, contentTop + 2, stageW - 4, stageH - 4, 16);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 208, 104, 0.14)';
      ctx.beginPath();
      ctx.arc(pCx + 18, pCy - 8, 128, 0, Math.PI * 2);
      ctx.fill();

      // Equipped Plate
      const eqPlateImg = assets.plates[engine.save.equippedPlate] ?? assets.props.plate;
      if (isImageReady(eqPlateImg)) {
        ctx.drawImage(eqPlateImg as unknown as CanvasImageSource, pCx - 96, pCy - 60, 192, 134);
      } else {
        this.drawPorcelainPlateFallback(ctx, pCx, pCy, 192, 134);
      }

      // 5 sample golden sliced snacks resting nicely on plate
      const sampleSnacks: Array<{ id: HalvedEntityId; dx: number; dy: number; r: number }> = [
        { id: 'batagor_tahu', dx: -34, dy: -8, r: -0.22 },
        { id: 'siomay_goreng', dx: 28, dy: -6, r: 0.18 },
        { id: 'pangsit_goreng', dx: -10, dy: -16, r: 0.12 },
        { id: 'telur_batagor', dx: 12, dy: -28, r: -0.15 },
        { id: 'batagor_emas', dx: -4, dy: -38, r: 0.08 },
      ];
      for (const sm of sampleSnacks) {
        const halfImg = assets.halves[sm.id]?.left ?? assets.sprites[sm.id];
        if (isImageReady(halfImg)) {
          ctx.save();
          ctx.translate(pCx + sm.dx, pCy + sm.dy);
          ctx.rotate(sm.r);
          ctx.drawImage(halfImg as unknown as CanvasImageSource, -24, -24, 48, 48);
          ctx.restore();
        }
      }

      // Equipped Side Bowl + Lime Slice
      const eqBowlImg = assets.bowls[engine.save.equippedBowl] ?? assets.props.sauceBowl;
      if (isImageReady(eqBowlImg)) {
        ctx.drawImage(eqBowlImg as unknown as CanvasImageSource, pCx + 82, pCy - 30, 82, 82);
      }
      const limeImg = assets.props.limeSlice ?? assets.halves.jeruk_limau?.left;
      if (isImageReady(limeImg)) {
        ctx.drawImage(limeImg as unknown as CanvasImageSource, pCx + 52, pCy + 10, 48, 48);
      }

      // Equipped Topper perched above sample mound
      if (engine.save.equippedTopper !== 'none' && isImageReady(assets.icons.toppersAtlas)) {
        const tRect = TOPPER_ATLAS_RECTS[engine.save.equippedTopper];
        const bob = Math.sin(t * 3.0) * 2;
        ctx.drawImage(
          assets.icons.toppersAtlas as unknown as CanvasImageSource,
          tRect.sx,
          tRect.sy,
          tRect.sw,
          tRect.sh,
          pCx - 28,
          pCy - 86 + bob,
          56,
          56,
        );
      }
      ctx.restore();

      // Sub-section pills: PIRING | MANGKOK | HIASAN
      const secY = contentTop + stageH + 8;
      const secH = 34;
      const secGap = 8;
      const secW = (stageW - secGap * 2) / 3;
      const secDefs: Array<{ key: 'plates' | 'bowls' | 'toppers'; id: string; label: string }> = [
        { key: 'plates', id: 'sajian_sec_plates', label: s.shopSajianPlates },
        { key: 'bowls', id: 'sajian_sec_bowls', label: s.shopSajianBowls },
        { key: 'toppers', id: 'sajian_sec_toppers', label: s.shopSajianToppers },
      ];
      for (let i = 0; i < secDefs.length; i += 1) {
        const sd = secDefs[i];
        const rect = { x: stageX + i * (secW + secGap), y: secY, w: secW, h: secH };
        drawButton(ctx, rect, sd.label, {
          theme: engine.shopSajianSection === sd.key ? 'wood' : 'cream',
          fontSize: 12,
          radius: 12,
          pressed: pressedId === sd.id,
        });
        registry.add(sd.id, rect);
      }

      const gridTop = secY + secH + 10;
      const gridH = freeBtnY - 12 - gridTop;

      if (engine.shopSajianSection === 'plates') {
        // 5 Plates: crisp 3 top + 2 centered bottom cards
        const gap = 8;
        const cardW = Math.floor((stageW - gap * 2) / 3);
        const cardH = Math.max(122, Math.floor((gridH - gap) * 0.5));
        for (let i = 0; i < PLATE_LIST.length; i += 1) {
          const pl = PLATE_LIST[i];
          const isTop = i < 3;
          const row = isTop ? 0 : 1;
          const col = isTop ? i : i - 3;
          const rowStartX = isTop ? stageX : stageX + (stageW - (cardW * 2 + gap)) * 0.5;
          const cx = rowStartX + col * (cardW + gap);
          const cy = gridTop + row * (cardH + gap);
          const unlocked = engine.save.unlockedPlates.includes(pl.id);
          const equipped = engine.save.equippedPlate === pl.id;

          drawRoundedRect(
            ctx,
            cx,
            cy,
            cardW,
            cardH,
            14,
            equipped ? '#FFF1BA' : '#F3DFB8',
            equipped ? '#18A85C' : '#8C582B',
            equipped ? 3.5 : 2.2,
          );
          const img = assets.plates[pl.id] ?? assets.props.plate;
          if (isImageReady(img)) {
            ctx.drawImage(img as unknown as CanvasImageSource, cx + (cardW - 92) * 0.5, cy + 4, 92, 64);
          }
          drawAutoFitOutlinedText(
            ctx,
            s.plateNames[pl.id],
            cx + cardW * 0.5,
            cy + cardH - 50,
            cardW - 10,
            11.5,
            9,
            900,
            '#3A1804',
            '#FFFDF2',
            0,
          );
          const actRect = { x: cx + 8, y: cy + cardH - 36, w: cardW - 16, h: 30 };
          const btnLabel = equipped
            ? `✓ ${s.shopEquipped}`
            : unlocked
              ? s.shopEquip
              : `${pl.price}`;
          drawButton(ctx, actRect, btnLabel, {
            theme: equipped ? 'emerald' : unlocked ? 'gold' : engine.save.coins >= pl.price ? 'wood' : 'slate',
            fontSize: 11,
            radius: 10,
            pressed: pressedId === `plate_${pl.id}`,
            disabled: !unlocked && engine.save.coins < pl.price,
          });
          registry.add(`plate_${pl.id}`, actRect);
        }
      } else if (engine.shopSajianSection === 'bowls') {
        // 4 Bowls: clean 2x2 grid
        const gap = 10;
        const cardW = (stageW - gap) * 0.5;
        const cardH = Math.max(122, (gridH - gap) * 0.5);
        for (let i = 0; i < BOWL_LIST.length; i += 1) {
          const bw = BOWL_LIST[i];
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = stageX + col * (cardW + gap);
          const cy = gridTop + row * (cardH + gap);
          const unlocked = engine.save.unlockedBowls.includes(bw.id);
          const equipped = engine.save.equippedBowl === bw.id;

          drawRoundedRect(
            ctx,
            cx,
            cy,
            cardW,
            cardH,
            16,
            equipped ? '#FFF1BA' : '#F3DFB8',
            equipped ? '#18A85C' : '#8C582B',
            equipped ? 3.5 : 2.2,
          );
          const img = assets.bowls[bw.id] ?? assets.props.sauceBowl;
          if (isImageReady(img)) {
            ctx.drawImage(img as unknown as CanvasImageSource, cx + (cardW - 68) * 0.5, cy + 4, 68, 68);
          }
          drawAutoFitOutlinedText(
            ctx,
            s.bowlNames[bw.id],
            cx + cardW * 0.5,
            cy + cardH - 50,
            cardW - 14,
            13,
            9.5,
            900,
            '#3A1804',
            '#FFFDF2',
            0,
          );
          const actRect = { x: cx + 12, y: cy + cardH - 38, w: cardW - 24, h: 32 };
          const btnLabel = equipped
            ? `✓ ${s.shopEquipped}`
            : unlocked
              ? s.shopEquip
              : `${bw.price} ${s.coinUnit}`;
          drawButton(ctx, actRect, btnLabel, {
            theme: equipped ? 'emerald' : unlocked ? 'gold' : engine.save.coins >= bw.price ? 'wood' : 'slate',
            fontSize: 11.5,
            radius: 11,
            pressed: pressedId === `bowl_${bw.id}`,
            disabled: !unlocked && engine.save.coins < bw.price,
          });
          registry.add(`bowl_${bw.id}`, actRect);
        }
      } else {
        // 4 Toppers: clean 2x2 grid (mahkota_juragan free at 210★ Bandung)
        const gap = 10;
        const cardW = (stageW - gap) * 0.5;
        const cardH = Math.max(122, (gridH - gap) * 0.5);
        for (let i = 0; i < TOPPER_LIST.length; i += 1) {
          const tp = TOPPER_LIST[i];
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = stageX + col * (cardW + gap);
          const cy = gridTop + row * (cardH + gap);
          const milestoneOk = tp.freeAtBandungStars
            ? isTopperMilestoneUnlocked(engine.save, tp.id)
            : false;
          const unlocked = engine.save.unlockedToppers.includes(tp.id) || milestoneOk;
          const equipped = engine.save.equippedTopper === tp.id;

          drawRoundedRect(
            ctx,
            cx,
            cy,
            cardW,
            cardH,
            16,
            equipped ? '#FFF1BA' : '#F3DFB8',
            equipped ? '#18A85C' : '#8C582B',
            equipped ? 3.5 : 2.2,
          );
          if (tp.id === 'none') {
            drawOutlinedText(ctx, '—', cx + cardW * 0.5, cy + 38, fontSpec(900, 34), '#754721', '#FFFDF2', 0);
          } else if (isImageReady(assets.icons.toppersAtlas)) {
            const rect = TOPPER_ATLAS_RECTS[tp.id];
            ctx.drawImage(
              assets.icons.toppersAtlas as unknown as CanvasImageSource,
              rect.sx,
              rect.sy,
              rect.sw,
              rect.sh,
              cx + (cardW - 64) * 0.5,
              cy + 6,
              64,
              64,
            );
          }
          drawAutoFitOutlinedText(
            ctx,
            s.topperNames[tp.id],
            cx + cardW * 0.5,
            cy + cardH - 50,
            cardW - 14,
            13,
            9.5,
            900,
            '#3A1804',
            '#FFFDF2',
            0,
          );
          const isLockedMilestone = Boolean(tp.freeAtBandungStars && !unlocked);
          const actRect = { x: cx + 12, y: cy + cardH - 38, w: cardW - 24, h: 32 };
          const btnLabel = equipped
            ? `✓ ${s.shopEquipped}`
            : unlocked
              ? s.shopEquip
              : isLockedMilestone
                ? s.shopMilestone210
                : `${tp.price} ${s.coinUnit}`;
          drawButton(ctx, actRect, btnLabel, {
            theme: equipped
              ? 'emerald'
              : unlocked
                ? 'gold'
                : !isLockedMilestone && engine.save.coins >= tp.price
                  ? 'wood'
                  : 'slate',
            fontSize: 11.5,
            radius: 11,
            pressed: pressedId === `topper_${tp.id}`,
            disabled: !unlocked && (isLockedMilestone || engine.save.coins < tp.price),
          });
          registry.add(`topper_${tp.id}`, actRect);
        }
      }
    }

    // Bottom FREE +100 KOIN ad CTA
    const freeRect = { x: px + 26, y: freeBtnY, w: pw - 52, h: freeBtnH };
    drawButton(ctx, freeRect, adBusy ? '...' : s.shopFreeCoins, {
      theme: 'emerald',
      fontSize: 19,
      pressed: pressedId === 'shop_free_coins',
      disabled: adBusy,
    });
    registry.add('shop_free_coins', freeRect);
  }

  private drawDailyHubModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    modalScale: number,
    activeTab: 'checkin' | 'missions' | 'challenge',
    bleed: LogicalViewportBounds,
    adBusy = false,
    t = 0,
  ): void {
    this.drawModalBackdrop(ctx, bleed, 'rgba(20, 10, 4, 0.74)');
    const px = 34;
    const py = 104;
    const pw = 472;
    const ph = 752;
    const closeActionId =
      activeTab === 'checkin'
        ? 'close_daily_checkin'
        : activeTab === 'missions'
          ? 'close_daily_missions'
          : 'close_daily_challenge';
    const uiAtlas = assets.icons.uiAtlas;
    const dm = engine.save.dailyMissions;
    const dc = engine.save.dailyChallenge;
    const ci = engine.save.checkIn;
    const checkInReady = canClaimDailyCheckIn(ci);
    const checkInBadge = checkInReady ? 1 : 0;
    const missionsBadge = countClaimableDailyRewards(dm);
    const challengeBadge =
      (!dc.todayCleared ? 1 : 0) +
      (canClaimStreakChest(dc, 3) ? 1 : 0) +
      (canClaimStreakChest(dc, 7) ? 1 : 0) +
      (dc.pendingStreakRescue > 0 ? 1 : 0);

    ctx.save();
    ctx.translate(px + pw * 0.5, py + ph * 0.5);
    ctx.scale(modalScale, modalScale);
    ctx.translate(-(px + pw * 0.5), -(py + ph * 0.5));

    drawThemedPanel(ctx, px, py, pw, ph, 'clipboard', '#E89B2D', uiAtlas);

    // Header + Close X
    const closeRect = { x: px + pw - 56, y: py + 36, w: 38, h: 36 };
    drawButton(ctx, closeRect, '✕', {
      theme: 'crimson',
      fontSize: 16,
      radius: 10,
      pressed: pressedId === closeActionId,
    });
    registry.add(closeActionId, closeRect);

    drawAutoFitOutlinedText(
      ctx,
      activeTab === 'checkin' ? s.checkInTitle : s.dailyHubTitle,
      px + pw * 0.5,
      py + 54,
      pw - 132,
      26,
      19,
      900,
      '#3A1804',
      '#FFFDF2',
      0,
    );

    // 3-Tab Bar (ABSEN | MISI | TANTANGAN) with rim red dots
    const cardX = px + 22;
    const cardW = pw - 44; // 428
    const tabGap = 6;
    const tabW = 138;
    const tabY = py + 82;
    const tabH = 42;

    const tabs: Array<{
      key: 'checkin' | 'missions' | 'challenge';
      id: string;
      label: string;
      badge: number;
    }> = [
      { key: 'checkin', id: 'daily_hub_tab_checkin', label: s.dailyTabCheckIn, badge: checkInBadge },
      { key: 'missions', id: 'daily_hub_tab_missions', label: s.dailyTabMissions, badge: missionsBadge },
      { key: 'challenge', id: 'daily_hub_tab_challenge', label: s.dailyTabChallenge, badge: challengeBadge },
    ];
    for (let i = 0; i < tabs.length; i += 1) {
      const tb = tabs[i];
      const tx = cardX + i * (tabW + tabGap);
      const rect = { x: tx, y: tabY, w: tabW, h: tabH };
      drawButton(ctx, rect, tb.label, {
        theme: activeTab === tb.key ? 'gold' : 'cream',
        fontSize: 12.5,
        radius: 12,
        pressed: pressedId === tb.id,
      });
      registry.add(tb.id, rect);
      if (tb.badge > 0) {
        ctx.save();
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.arc(rect.x + rect.w - 4, rect.y + 4, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF9DC';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Subtle date subtitle under tab strip
    drawOutlinedText(
      ctx,
      activeTab === 'checkin'
        ? s.checkInSub
        : activeTab === 'missions'
          ? `${s.dailySubtitle} • ${dm.dateKey}`
          : `${s.dailyChallengeSub} • ${dc.todayDateKey}`,
      px + pw * 0.5,
      py + 140,
      fontSpec(700, 11),
      '#754721',
      '#FFFDF2',
      0,
    );

    if (activeTab === 'checkin') {
      // Tab 1: 7-Day Cumulative Absen Warung (Days 1-6 3x2 + Day 7 Hero Strip + Kupon Cuti Bar)
      const nextDay = getNextCheckInDay(ci);
      const cellW = 136;
      const cellH = 108;
      const gap = 10;
      const gridTop = py + 156;

      for (let i = 0; i < 6; i += 1) {
        const reward = CHECKIN_REWARDS[i];
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = cardX + col * (cellW + gap);
        const cy = gridTop + row * (cellH + gap);
        const isClaimed = reward.day <= ci.daysClaimed && !(ci.daysClaimed === 7 && checkInReady);
        const isToday = checkInReady && reward.day === nextDay;
        const pulse = isToday ? 1 + Math.sin(t * 6) * 0.025 : 1;

        ctx.save();
        if (isToday) {
          ctx.translate(cx + cellW * 0.5, cy + cellH * 0.5);
          ctx.scale(pulse, pulse);
          ctx.translate(-(cx + cellW * 0.5), -(cy + cellH * 0.5));
        }

        drawRoundedRect(
          ctx,
          cx,
          cy,
          cellW,
          cellH,
          14,
          isClaimed ? '#E4F5E8' : isToday ? '#FEF3C7' : '#FFF7E4',
          isClaimed ? '#16A34A' : isToday ? '#D97706' : '#9C6B39',
          isToday ? 3.2 : 2.2,
        );
        drawOutlinedText(
          ctx,
          formatTemplate(s.checkInDayLabel, { d: reward.day }),
          cx + cellW * 0.5,
          cy + 18,
          fontSpec(900, 11.5),
          isClaimed ? '#15803D' : isToday ? '#B45309' : '#754721',
          '#FFFDF2',
          0,
        );

        if (reward.kind === 'shield') {
          if (!drawAtlasIcon(ctx, uiAtlas, 'ticket_cuti', cx + cellW * 0.5, cy + 52, 40)) {
            this.drawCoinIcon(ctx, cx + cellW * 0.5, cy + 52, 16, assets);
          }
          drawAutoFitOutlinedText(ctx, s.checkInRewardShield, cx + cellW * 0.5, cy + 88, cellW - 14, 12, 9.5, 900, '#3A1804', '#FFFDF2', 0);
        } else if (reward.kind === 'trial_blade') {
          if (!drawAtlasIcon(ctx, uiAtlas, 'calendar_stamp', cx + cellW * 0.5, cy + 52, 38)) {
            this.drawCoinIcon(ctx, cx + cellW * 0.5, cy + 52, 16, assets);
          }
          drawAutoFitOutlinedText(ctx, s.checkInRewardTrial, cx + cellW * 0.5, cy + 88, cellW - 14, 12, 9.5, 900, '#9A3412', '#FFFDF2', 0);
        } else {
          this.drawCoinIcon(ctx, cx + cellW * 0.5, cy + 52, 17, assets);
          drawOutlinedText(ctx, `+${reward.coins}`, cx + cellW * 0.5, cy + 88, fontSpec(900, 14), '#78350F', '#FFFDF2', 0);
        }

        if (isClaimed) {
          drawRoundedRect(ctx, cx + cellW - 30, cy + 6, 24, 24, 12, '#16A34A', '#FFFDF2', 1.6);
          drawOutlinedText(ctx, '✓', cx + cellW - 18, cy + 18.5, fontSpec(900, 13), '#FFFFFF', '#0B2F1B', 1);
        } else if (isToday) {
          registry.add('claim_daily_checkin', { x: cx, y: cy, w: cellW, h: cellH });
        }
        ctx.restore();
      }

      // Day 7 Hero Strip
      const d7Y = py + 392;
      const d7H = 94;
      const d7Claimed = ci.daysClaimed === 7 && !checkInReady;
      const d7Today = checkInReady && nextDay === 7;
      drawRoundedRect(
        ctx,
        cardX,
        d7Y,
        cardW,
        d7H,
        16,
        d7Claimed ? '#E4F5E8' : d7Today ? '#FDE68A' : '#FCE9B6',
        d7Claimed ? '#16A34A' : '#D97706',
        d7Today ? 3.5 : 2.6,
      );
      if (!drawAtlasIcon(ctx, uiAtlas, 'calendar_stamp', cardX + 44, d7Y + d7H * 0.5, 52)) {
        this.drawCoinIcon(ctx, cardX + 44, d7Y + d7H * 0.5, 22, assets);
      }
      drawOutlinedText(
        ctx,
        formatTemplate(s.checkInDayLabel, { d: 7 }),
        cardX + 86,
        d7Y + 30,
        fontSpec(900, 14),
        '#92400E',
        '#FFFDF2',
        0,
        'left',
      );
      drawAutoFitOutlinedText(
        ctx,
        ci.cycle === 0 ? s.checkInRewardDay7 : '+500 Koin',
        cardX + 86,
        d7Y + 58,
        cardW - 216,
        19,
        13,
        900,
        '#3A1804',
        '#FFFDF2',
        0,
        'left',
      );
      drawAtlasIcon(ctx, uiAtlas, 'crown', cardX + cardW - 54, d7Y + d7H * 0.5, 44);
      if (d7Claimed) {
        drawRoundedRect(ctx, cardX + cardW - 38, d7Y + 8, 28, 28, 14, '#16A34A', '#FFFDF2', 1.8);
        drawOutlinedText(ctx, '✓', cardX + cardW - 24, d7Y + 22.5, fontSpec(900, 14), '#FFFFFF', '#0B2F1B', 1);
      } else if (d7Today) {
        registry.add('claim_daily_checkin', { x: cardX, y: d7Y, w: cardW, h: d7H });
      }

      // Kupon Cuti Streak Shield Bar
      const shieldY = py + 502;
      const shieldH = 74;
      drawRoundedRect(ctx, cardX, shieldY, cardW, shieldH, 16, '#FFF7E4', '#9C6B39', 2.4);
      if (!drawAtlasIcon(ctx, uiAtlas, 'ticket_cuti', cardX + 38, shieldY + shieldH * 0.5, 42)) {
        this.drawCoinIcon(ctx, cardX + 38, shieldY + shieldH * 0.5, 16, assets);
      }
      drawAutoFitOutlinedText(
        ctx,
        `${s.kuponCutiLabel}  ${dc.streakShields}/${MAX_STREAK_SHIELDS}`,
        cardX + 70,
        shieldY + 27,
        cardW - 196,
        16,
        12,
        900,
        '#3A1804',
        '#FFFDF2',
        0,
        'left',
      );
      drawAutoFitOutlinedText(
        ctx,
        s.localeCode === 'ID'
          ? `${STREAK_SHIELD_PRICE} ${s.coinUnit} · Jaga streak 1 hari bolong`
          : `${STREAK_SHIELD_PRICE} ${s.coinUnit} · Auto-saves 1 missed day`,
        cardX + 70,
        shieldY + 50,
        cardW - 196,
        11,
        9,
        700,
        '#754721',
        '#FFFDF2',
        0,
        'left',
      );
      const shieldMaxed = dc.streakShields >= MAX_STREAK_SHIELDS;
      const shieldBtn = { x: cardX + cardW - 118, y: shieldY + 15, w: 106, h: 44 };
      drawButton(
        ctx,
        shieldBtn,
        shieldMaxed ? s.kuponCutiMaxTag : s.kuponCutiBuyBtn,
        {
          theme: shieldMaxed ? 'slate' : engine.save.coins >= STREAK_SHIELD_PRICE ? 'gold' : 'slate',
          fontSize: 11.5,
          radius: 12,
          pressed: pressedId === 'buy_streak_shield',
          disabled: shieldMaxed || engine.save.coins < STREAK_SHIELD_PRICE,
        },
      );
      if (!shieldMaxed) {
        registry.add('buy_streak_shield', shieldBtn);
      }

      // Primary Check-In Stamp CTA
      const claimRect = { x: cardX, y: py + 594, w: cardW, h: 60 };
      drawButton(
        ctx,
        claimRect,
        checkInReady ? s.checkInClaimBtn : `✓ ${s.checkInClaimedTag}`,
        {
          theme: checkInReady ? 'emerald' : 'slate',
          fontSize: 20,
          pressed: pressedId === 'claim_daily_checkin',
          disabled: !checkInReady,
        },
      );
      if (checkInReady) {
        registry.add('claim_daily_checkin', claimRect);
      }
    } else if (activeTab === 'missions') {
      // 3 Daily Mission Cards
      const cardH = 114;
      const cardGap = 14;
      const listTop = py + 156;

      for (let i = 0; i < dm.missions.length; i += 1) {
        const m = dm.missions[i];
        const cy = listTop + i * (cardH + cardGap);
        const done = m.progress >= m.target;
        const bg = m.claimed ? '#E7DAC2' : done ? '#ECFDF5' : '#FFF7E4';
        const border = m.claimed ? '#9CA3AF' : done ? '#16A34A' : '#9C6B39';

        drawRoundedRect(ctx, cardX, cy, cardW, cardH, 16, bg, border, 2.6);

        const label = formatTemplate(s.dailyMissionTemplates[m.kind], {
          n: m.target,
          item: m.targetEntity ? s.snackNames[m.targetEntity] : '',
        });
        drawAutoFitOutlinedText(
          ctx,
          label,
          cardX + 16,
          cy + 34,
          cardW - 144,
          15,
          11,
          800,
          '#3A1804',
          '#FFFDF2',
          0,
          'left',
        );

        // Progress bar
        const barX = cardX + 16;
        const barY = cy + 64;
        const barW = cardW - 146;
        const barH = 22;
        const frac = Math.max(0, Math.min(1, m.progress / Math.max(1, m.target)));
        drawRoundedRect(ctx, barX, barY, barW, barH, 11, '#DCC8A4', '#7C4F28', 1.8);
        if (frac > 0.02) {
          drawRoundedRect(
            ctx,
            barX + 2,
            barY + 2,
            Math.max(12, (barW - 4) * frac),
            barH - 4,
            9,
            done ? '#22C55E' : '#F59E0B',
          );
        }
        ctx.font = fontSpec(900, 11);
        ctx.fillStyle = '#2B1203';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${m.progress}/${m.target}`, barX + barW * 0.5, barY + barH * 0.5 + 0.5);

        // Right-side action / status
        const rightX = cardX + cardW - 114;
        if (m.claimed) {
          drawRoundedRect(ctx, rightX, cy + 35, 98, 44, 13, '#16A34A', '#0B2F1B', 2);
          drawOutlinedText(
            ctx,
            `✓ ${s.dailyClaimed}`,
            rightX + 49,
            cy + 58,
            fontSpec(900, 12),
            '#FFFFFF',
            '#0B2F1B',
            2,
          );
        } else if (done) {
          const claimRect = { x: rightX, y: cy + 33, w: 98, h: 48 };
          drawButton(ctx, claimRect, s.dailyClaim, {
            theme: 'emerald',
            subLabel: `+${m.rewardCoins}`,
            fontSize: 13,
            radius: 13,
            pressed: pressedId === `claim_daily_${m.id}`,
          });
          registry.add(`claim_daily_${m.id}`, claimRect);
        } else {
          drawRoundedRect(ctx, rightX, cy + 37, 98, 40, 12, '#F4DFB4', '#8C582B', 1.8);
          this.drawCoinIcon(ctx, rightX + 22, cy + 57, 9, assets);
          ctx.font = fontSpec(900, 13);
          ctx.fillStyle = '#78350F';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${m.rewardCoins}`, rightX + 36, cy + 58);
        }
      }

      // Bottom 3/3 Bonus Chest bar
      const bonusY = py + 542;
      const bonusH = 92;
      const allDone = areAllDailyMissionsComplete(dm);
      drawRoundedRect(
        ctx,
        cardX,
        bonusY,
        cardW,
        bonusH,
        16,
        dm.allBonusClaimed ? '#DFD3BD' : allDone ? '#FEF3C7' : '#F2DEC0',
        allDone ? '#D97706' : '#8C582B',
        2.8,
      );
      if (!drawAtlasIcon(ctx, uiAtlas, 'chest', cardX + 38, bonusY + bonusH * 0.5, 42)) {
        this.drawCoinIcon(ctx, cardX + 34, bonusY + bonusH * 0.5, 14, assets);
      }
      drawAutoFitOutlinedText(
        ctx,
        `${s.dailyBonusTitle} (+${DAILY_ALL_BONUS_COINS})`,
        cardX + 68,
        bonusY + 33,
        cardW - 190,
        15,
        11,
        900,
        '#3A1804',
        '#FFFDF2',
        0,
        'left',
      );
      drawAutoFitOutlinedText(
        ctx,
        s.dailyBonusSub,
        cardX + 68,
        bonusY + 58,
        cardW - 190,
        12,
        10,
        700,
        '#754721',
        '#FFFDF2',
        0,
        'left',
      );

      const bonusRightX = cardX + cardW - 114;
      if (dm.allBonusClaimed) {
        drawRoundedRect(ctx, bonusRightX, bonusY + 25, 98, 42, 13, '#16A34A', '#0B2F1B', 2);
        drawOutlinedText(
          ctx,
          `✓ ${s.dailyClaimed}`,
          bonusRightX + 49,
          bonusY + 47,
          fontSpec(900, 12),
          '#FFFFFF',
          '#0B2F1B',
          2,
        );
      } else if (allDone) {
        const bonusBtn = { x: bonusRightX, y: bonusY + 22, w: 98, h: 48 };
        drawButton(ctx, bonusBtn, s.dailyClaim, {
          theme: 'gold',
          fontSize: 14,
          radius: 13,
          pressed: pressedId === 'claim_daily_bonus',
        });
        registry.add('claim_daily_bonus', bonusBtn);
      }
    } else {
      // Challenge Tab inside unified HARIAN clipboard
      const hasRescue = dc.pendingStreakRescue > 0;
      const stage = getDailyChallengeStage(dc.todayDateKey, isRegionUnlocked(engine.save, 'jabar'));
      const chapter = getSagaChapter(stage.chapterIndex, stage.regionId);
      const chLabel = s.localeCode === 'ID' ? chapter.nameId : chapter.nameEn;

      // Landmark postcard preview frame (tightened slightly if Streak Rescue bar is shown!)
      const imgY = py + 154;
      const imgH = hasRescue ? 92 : 128;
      drawRoundedRect(ctx, cardX, imgY, cardW, imgH, 16, '#3E220D', '#8C582B', 3);
      const landmarkImg = assets.landmarks[stage.boardId];
      if (isImageReady(landmarkImg)) {
        ctx.save();
        roundedRectPath(ctx, cardX + 3, imgY + 3, cardW - 6, imgH - 6, 13);
        ctx.clip();
        const sc = Math.max((cardW - 6) / landmarkImg.width, (imgH - 6) / landmarkImg.height);
        const dw = landmarkImg.width * sc;
        const dh = landmarkImg.height * sc;
        ctx.drawImage(
          landmarkImg as unknown as CanvasImageSource,
          cardX + cardW * 0.5 - dw * 0.5,
          imgY + imgH * 0.5 - dh * 0.5,
          dw,
          dh,
        );
        ctx.fillStyle = 'rgba(26, 12, 4, 0.34)';
        ctx.fillRect(cardX, imgY + imgH - 38, cardW, 38);
        ctx.restore();
      } else {
        ctx.save();
        const grad = ctx.createLinearGradient(cardX, imgY, cardX, imgY + imgH);
        grad.addColorStop(0, '#F59E0B');
        grad.addColorStop(1, '#92400E');
        roundedRectPath(ctx, cardX + 3, imgY + 3, cardW - 6, imgH - 6, 13);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      drawOutlinedText(
        ctx,
        chLabel.toUpperCase(),
        cardX + 16,
        imgY + imgH - 18,
        fontSpec(900, 16),
        '#FFF5C0',
        '#2B1002',
        3.5,
        'left',
      );
      if (dc.todayCleared) {
        drawRoundedRect(ctx, cardX + cardW - 144, imgY + 10, 132, 26, 13, '#16A34A', '#FFF8E0', 2);
        drawOutlinedText(
          ctx,
          `✓ ${s.dailyChallengeClearedTag}`,
          cardX + cardW - 78,
          imgY + 24,
          fontSpec(900, 10),
          '#FFFFFF',
          '#0B2F1B',
          1.5,
        );
      }

      // Order summary card
      const orderY = imgY + imgH + 10;
      const orderH = hasRescue ? 88 : 98;
      drawRoundedRect(ctx, cardX, orderY, cardW, orderH, 16, '#FFF7E4', '#9C6B39', 2.5);
      drawOutlinedText(
        ctx,
        s.dailyChallengeGoalHeader,
        cardX + 16,
        orderY + 20,
        fontSpec(900, 12),
        '#92400E',
        '#FFFDF2',
        0,
        'left',
      );
      drawOutlinedText(
        ctx,
        `${s.sagaArchetypeNames[stage.archetype]} · ${stage.timeLimitSec}s`,
        cardX + cardW - 16,
        orderY + 20,
        fontSpec(800, 11.5),
        '#78350F',
        '#FFFDF2',
        0,
        'right',
      );

      let goalText = formatTemplate(s.sagaGoalScore, { n: stage.scoreTarget ?? 50 });
      if (stage.archetype === 'order_target' && stage.orderTargets && stage.orderTargets.length > 0) {
        goalText = stage.orderTargets
          .map((ot) => `${ot.count}× ${s.snackNames[ot.entityId]}`)
          .join('  +  ');
      } else if (stage.archetype === 'combo_feast') {
        goalText = formatTemplate(s.sagaGoalCombos, { n: stage.comboTarget ?? 5 });
      } else if (stage.archetype === 'plate_mountain') {
        goalText = formatTemplate(s.sagaGoalPlate, { n: stage.plateTarget ?? 35 });
      } else if (stage.archetype === 'clean_plate') {
        goalText = formatTemplate(s.sagaGoalClean, {
          n: stage.scoreTarget ?? 45,
          c: stage.maxComedyAllowed ?? 1,
        });
      }
      drawAutoFitOutlinedText(
        ctx,
        goalText,
        cardX + cardW * 0.5,
        orderY + (hasRescue ? 48 : 55),
        cardW - 32,
        17,
        12,
        900,
        '#3A1804',
        '#FFFDF2',
        0,
      );
      drawOutlinedText(
        ctx,
        dc.todayBestScore > 0
          ? `${s.bestLabel}: ${dc.todayBestScore}  ·  ★ ${dc.todayStars}/3`
          : `+${stage.firstClearCoins} ${s.coinUnit}`,
        cardX + cardW * 0.5,
        orderY + (hasRescue ? 72 : 80),
        fontSpec(800, 12),
        '#15803D',
        '#FFFDF2',
        0,
      );

      // Streak banner
      const streakY = orderY + orderH + 10;
      const streakH = hasRescue ? 48 : 54;
      drawRoundedRect(ctx, cardX, streakY, cardW, streakH, 16, '#FEF3C7', '#D97706', 2.5);
      if (!drawAtlasIcon(ctx, uiAtlas, 'flame', cardX + 34, streakY + streakH * 0.5, 30)) {
        ctx.save();
        ctx.translate(cardX + 34, streakY + streakH * 0.5);
        ctx.fillStyle = dc.streak > 0 ? '#EA580C' : '#A8A29E';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(12, -2, 8, 11);
        ctx.quadraticCurveTo(0, 16, -8, 11);
        ctx.quadraticCurveTo(-12, -2, 0, -14);
        ctx.fill();
        ctx.restore();
      }
      drawOutlinedText(
        ctx,
        formatTemplate(s.dailyChallengeStreakLabel, { n: dc.streak }),
        cardX + 60,
        streakY + streakH * 0.5 + 1,
        fontSpec(900, 17),
        '#9A3412',
        '#FFFDF2',
        0,
        'left',
      );
      drawOutlinedText(
        ctx,
        formatTemplate(s.dailyChallengeBestStreak, { n: dc.bestStreak }),
        cardX + cardW - 16,
        streakY + streakH * 0.5 + 1,
        fontSpec(800, 11.5),
        '#78350F',
        '#FFFDF2',
        0,
        'right',
      );

      // Optional 44px Streak Rescue Ad Bar when player missed 1 day with 0 shields
      let chestY = streakY + streakH + 12;
      if (hasRescue) {
        const rescueY = streakY + streakH + 8;
        const rescueH = 44;
        drawRoundedRect(ctx, cardX, rescueY, cardW, rescueH, 14, '#FFEDD5', '#EA580C', 2.2);
        drawAtlasIcon(ctx, uiAtlas, 'ticket_cuti', cardX + 26, rescueY + rescueH * 0.5, 28);
        drawAutoFitOutlinedText(
          ctx,
          formatTemplate(s.streakRescueBanner, { n: dc.pendingStreakRescue }),
          cardX + 46,
          rescueY + rescueH * 0.5 + 0.5,
          cardW - 190,
          12.5,
          9.5,
          900,
          '#9A3412',
          '#FFFDF2',
          0,
          'left',
        );
        const rescueBtn = { x: cardX + cardW - 134, y: rescueY + 6, w: 124, h: 32 };
        drawButton(ctx, rescueBtn, adBusy ? '...' : s.streakRescueBtn, {
          theme: 'gold',
          fontSize: 10.5,
          radius: 10,
          pressed: pressedId === 'streak_rescue_ad',
          disabled: adBusy,
        });
        registry.add('streak_rescue_ad', rescueBtn);
        chestY = rescueY + rescueH + 10;
      }

      // 3-Day & 7-Day Streak Chests
      const chestGap = 12;
      const chestW = (cardW - chestGap) * 0.5;
      const chestH = hasRescue ? 100 : 106;
      const chests: Array<{
        milestone: 3 | 7;
        id: string;
        label: string;
        coins: number;
        x: number;
      }> = [
        {
          milestone: 3,
          id: 'claim_streak_3',
          label: s.dailyChallengeChest3,
          coins: STREAK_CHEST_3_COINS,
          x: cardX,
        },
        {
          milestone: 7,
          id: 'claim_streak_7',
          label: s.dailyChallengeChest7,
          coins: STREAK_CHEST_7_COINS,
          x: cardX + chestW + chestGap,
        },
      ];
      for (let i = 0; i < chests.length; i += 1) {
        const ch = chests[i];
        const ready = canClaimStreakChest(dc, ch.milestone);
        const cycleMod = dc.streak > 0 && dc.streak % ch.milestone === 0 ? ch.milestone : dc.streak % ch.milestone;
        const shownProg = ready ? ch.milestone : cycleMod;
        drawRoundedRect(
          ctx,
          ch.x,
          chestY,
          chestW,
          chestH,
          16,
          ready ? '#FEF3C7' : '#F3E5C8',
          ready ? '#D97706' : '#9C6B39',
          2.5,
        );
        drawOutlinedText(
          ctx,
          ch.label,
          ch.x + chestW * 0.5,
          chestY + 21,
          fontSpec(900, 13),
          '#3A1804',
          '#FFFDF2',
          0,
        );
        if (!drawAtlasIcon(ctx, uiAtlas, 'chest', ch.x + chestW * 0.5 - 38, chestY + 47, 26)) {
          this.drawCoinIcon(ctx, ch.x + chestW * 0.5 - 32, chestY + 47, 9, assets);
        }
        drawOutlinedText(
          ctx,
          `+${ch.coins} ${s.coinUnit}`,
          ch.x + chestW * 0.5 - 18,
          chestY + 48,
          fontSpec(900, 13),
          '#78350F',
          '#FFFDF2',
          0,
          'left',
        );
        if (ready) {
          const btnRect = { x: ch.x + 14, y: chestY + chestH - 38, w: chestW - 28, h: 30 };
          drawButton(ctx, btnRect, s.dailyClaim, {
            theme: 'emerald',
            fontSize: 12,
            radius: 10,
            pressed: pressedId === ch.id,
          });
          registry.add(ch.id, btnRect);
        } else {
          drawRoundedRect(ctx, ch.x + 20, chestY + chestH - 32, chestW - 40, 20, 10, '#DCC8A4', '#8C582B', 1.6);
          const frac = Math.min(1, shownProg / ch.milestone);
          if (frac > 0.02) {
            drawRoundedRect(
              ctx,
              ch.x + 22,
              chestY + chestH - 30,
              Math.max(10, (chestW - 44) * frac),
              16,
              8,
              '#F59E0B',
            );
          }
          ctx.font = fontSpec(900, 10);
          ctx.fillStyle = '#2B1203';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${shownProg}/${ch.milestone}`, ch.x + chestW * 0.5, chestY + chestH - 21.5);
        }
      }

      // Play Today CTA + KODE Friend Challenge button
      const kodeW = 130;
      const playRect = { x: cardX, y: py + 596, w: cardW - kodeW - 10, h: 60 };
      drawButton(
        ctx,
        playRect,
        dc.todayCleared ? s.dailyChallengeReplay : s.dailyChallengePlay,
        {
          theme: 'emerald',
          fontSize: 19,
          pressed: pressedId === 'start_daily_challenge',
        },
      );
      registry.add('start_daily_challenge', playRect);

      const kodeRect = { x: cardX + cardW - kodeW, y: py + 596, w: kodeW, h: 60 };
      drawButton(ctx, kodeRect, s.challengeOpenBtn, {
        theme: 'gold',
        fontSize: 16,
        pressed: pressedId === 'daily_open_challenge',
      });
      registry.add('daily_open_challenge', kodeRect);
    }

    // Shared Back footer button
    const backRect = { x: px + 44, y: py + 672, w: pw - 88, h: 56 };
    drawButton(ctx, backRect, s.shopBack, {
      theme: 'wood',
      fontSize: 18,
      pressed: pressedId === closeActionId,
    });
    registry.add(closeActionId, backRect);

    ctx.restore();

    // Friend Challenge In-Canvas Keypad Modal (NO window.prompt()!)
    if (engine.challengeModalOpen) {
      registry.regions.length = 0;
      this.drawModalBackdrop(ctx, bleed, 'rgba(14, 7, 3, 0.82)');
      const mx = 52;
      const my = 196;
      const mw = 436;
      const mh = 540;
      drawThemedPanel(ctx, mx, my, mw, mh, 'clipboard', '#E8B84B', uiAtlas);

      const mClose = { x: mx + mw - 54, y: my + 32, w: 36, h: 34 };
      drawButton(ctx, mClose, '✕', {
        theme: 'crimson',
        fontSize: 15,
        radius: 10,
        pressed: pressedId === 'chal_close',
      });
      registry.add('chal_close', mClose);

      drawAutoFitOutlinedText(
        ctx,
        s.challengeTitle,
        mx + mw * 0.5,
        my + 49,
        mw - 120,
        22,
        16,
        900,
        '#3A1804',
        '#FFFDF2',
        0,
      );
      drawAutoFitOutlinedText(
        ctx,
        s.challengeHint,
        mx + mw * 0.5,
        my + 84,
        mw - 50,
        12,
        9.5,
        700,
        '#754721',
        '#FFFDF2',
        0,
      );

      // 6-slot code display (XXX - YYY)
      const slotW = 46;
      const slotH = 54;
      const slotGap = 6;
      const dashGap = 18;
      const totalSlotsW = slotW * 6 + slotGap * 4 + dashGap;
      const slotsStartX = mx + (mw - totalSlotsW) * 0.5;
      const slotsY = my + 108;
      const raw = engine.challengeInputRaw;

      for (let i = 0; i < 6; i += 1) {
        const extraDash = i >= 3 ? dashGap - slotGap : 0;
        const sx = slotsStartX + i * (slotW + slotGap) + extraDash;
        const ch = raw[i] ?? '';
        const isCurrent = i === raw.length;
        drawRoundedRect(
          ctx,
          sx,
          slotsY,
          slotW,
          slotH,
          12,
          ch ? '#FEF3C7' : '#FFFBF0',
          isCurrent ? '#D97706' : engine.challengeErrorMsg === 'invalid' ? '#DC2626' : '#9C6B39',
          isCurrent ? 3 : 2.2,
        );
        if (ch) {
          drawOutlinedText(ctx, ch, sx + slotW * 0.5, slotsY + slotH * 0.5 + 2, fontSpec(900, 26), '#3A1804', '#FFFDF2', 0);
        }
      }
      // Dash between slot 2 and 3
      drawOutlinedText(
        ctx,
        '—',
        slotsStartX + 3 * slotW + 2 * slotGap + dashGap * 0.5,
        slotsY + slotH * 0.5 + 1,
        fontSpec(900, 22),
        '#754721',
        '#FFFDF2',
        0,
      );

      if (engine.challengeErrorMsg === 'invalid') {
        drawOutlinedText(
          ctx,
          s.challengeInvalidMsg,
          mx + mw * 0.5,
          slotsY + slotH + 18,
          fontSpec(800, 12),
          '#DC2626',
          '#FFFDF2',
          0,
        );
      }

      // 4x8 Crockford Base32 Keypad Grid
      const keyW = 46;
      const keyH = 44;
      const keyGap = 5;
      const gridCols = 8;
      const gridW = gridCols * keyW + (gridCols - 1) * keyGap;
      const gridStartX = mx + (mw - gridW) * 0.5;
      const gridStartY = my + 206;

      for (let i = 0; i < CROCKFORD_ALPHABET.length; i += 1) {
        const ch = CROCKFORD_ALPHABET[i];
        const col = i % gridCols;
        const row = Math.floor(i / gridCols);
        const kx = gridStartX + col * (keyW + keyGap);
        const ky = gridStartY + row * (keyH + keyGap);
        const keyRect = { x: kx, y: ky, w: keyW, h: keyH };
        drawButton(ctx, keyRect, ch, {
          theme: 'cream',
          fontSize: 16,
          radius: 10,
          pressed: pressedId === `chal_key_${ch}`,
          disabled: raw.length >= 6,
        });
        registry.add(`chal_key_${ch}`, keyRect);
      }

      // Bottom action row: DEL + MULAI DUEL
      const actY = my + mh - 86;
      const backKeyRect = { x: mx + 24, y: actY, w: 112, h: 52 };
      drawButton(ctx, backKeyRect, 'DEL', {
        theme: 'crimson',
        fontSize: 16,
        radius: 14,
        pressed: pressedId === 'chal_back',
        disabled: raw.length === 0,
      });
      registry.add('chal_back', backKeyRect);

      const submitReady = raw.length === 6;
      const submitRect = { x: mx + 146, y: actY, w: mw - 170, h: 52 };
      drawButton(ctx, submitRect, s.challengePlayBtn, {
        theme: submitReady ? 'emerald' : 'slate',
        fontSize: 17,
        radius: 14,
        pressed: pressedId === 'chal_submit',
        disabled: !submitReady,
      });
      registry.add('chal_submit', submitRect);
    }
  }

  private drawTrophyIcon(
    ctx: CanvasRenderingContext2D,
    icon: 'cart' | 'sate' | 'shield' | 'crown' | 'flame' | 'mountain',
    cx: number,
    cy: number,
    unlocked: boolean,
    uiAtlas?: PlatformImage,
  ): void {
    if (unlocked && (icon === 'crown' || icon === 'flame')) {
      if (drawAtlasIcon(ctx, uiAtlas, icon, cx, cy, 34)) {
        return;
      }
    }
    ctx.save();
    ctx.translate(cx, cy);
    const fill = unlocked ? '#F59E0B' : '#A8A29E';
    const stroke = unlocked ? '#451A03' : '#57534E';
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (icon === 'crown') {
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-14, -6);
      ctx.lineTo(-5, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(5, 0);
      ctx.lineTo(14, -6);
      ctx.lineTo(12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (icon === 'flame') {
      ctx.fillStyle = unlocked ? '#EA580C' : '#A8A29E';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(11, -1, 7, 10);
      ctx.quadraticCurveTo(0, 14, -7, 10);
      ctx.quadraticCurveTo(-11, -1, 0, -12);
      ctx.fill();
      ctx.stroke();
    } else if (icon === 'mountain') {
      ctx.fillStyle = unlocked ? '#0D9488' : '#A8A29E';
      ctx.beginPath();
      ctx.moveTo(-13, 9);
      ctx.lineTo(-2, -10);
      ctx.lineTo(13, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = unlocked ? '#FFFBEB' : '#D6D3D1';
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.lineTo(-2, -10);
      ctx.lineTo(3, -3);
      ctx.lineTo(-1, -1);
      ctx.closePath();
      ctx.fill();
    } else if (icon === 'shield') {
      ctx.fillStyle = unlocked ? '#16A34A' : '#A8A29E';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(10, -7);
      ctx.lineTo(9, 3);
      ctx.quadraticCurveTo(0, 12, 0, 12);
      ctx.quadraticCurveTo(0, 12, -9, 3);
      ctx.lineTo(-10, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (icon === 'sate') {
      ctx.fillStyle = unlocked ? '#D97706' : '#A8A29E';
      ctx.beginPath();
      ctx.moveTo(-10, 9);
      ctx.lineTo(-10, -4);
      ctx.lineTo(-2, -4);
      ctx.lineTo(-2, -12);
      ctx.lineTo(2, -12);
      ctx.lineTo(2, -4);
      ctx.lineTo(10, -4);
      ctx.lineTo(10, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // cart
      ctx.beginPath();
      ctx.rect(-11, -7, 22, 12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, 9, 3.2, 0, Math.PI * 2);
      ctx.arc(6, 9, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = unlocked ? '#78350F' : '#57534E';
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLigaJuraganModal(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    assets: LoadedAssets,
    s: TranslationBundle,
    registry: ReturnType<typeof createHitRegistry>,
    pressedId: string | null,
    modalScale: number,
    metrics: SystemMetrics,
    bleed: LogicalViewportBounds,
  ): void {
    this.drawModalBackdrop(ctx, bleed, 'rgba(20, 10, 4, 0.74)');
    const px = 36;
    const py = 96;
    const pw = 468;
    const ph = 768;

    const isAndroid = metrics.platformName === 'android';
    const combinedStars =
      getTotalSagaStars(engine.save.saga.regions.bandung) +
      getTotalSagaStars(engine.save.saga.regions.jabar) +
      getTotalSagaStars(engine.save.saga.regions.jateng) +
      getTotalSagaStars(engine.save.saga.regions.jatim);
    const unlockedSet = new Set(engine.save.unlockedAchievements);
    const uiAtlas = assets.icons.uiAtlas;
    const activeTab = engine.ligaActiveTab;
    const popoverOpen = activeTab === 'recipes' && engine.selectedRecipeId !== null;
    const claimableRecipes = countClaimableRecipeRewards(engine.save);

    const cardX = px + 22;
    const cardW = pw - 44; // 424

    ctx.save();
    ctx.translate(px + pw * 0.5, py + ph * 0.5);
    ctx.scale(modalScale, modalScale);
    ctx.translate(-(px + pw * 0.5), -(py + ph * 0.5));

    drawThemedPanel(ctx, px, py, pw, ph, 'trophy_cabinet', '#E8B84B', uiAtlas);

    const closeRect = { x: px + pw - 56, y: py + 40, w: 38, h: 36 };
    drawButton(ctx, closeRect, '✕', {
      theme: 'crimson',
      fontSize: 16,
      radius: 10,
      pressed: pressedId === 'close_liga_juragan',
    });
    if (!popoverOpen) {
      registry.add('close_liga_juragan', closeRect);
    }

    drawAutoFitOutlinedText(
      ctx,
      s.ligaTitle,
      px + pw * 0.5,
      py + 58,
      pw - 136,
      26,
      19,
      900,
      '#FFD84D',
      '#1A0802',
      5,
    );
    drawOutlinedText(
      ctx,
      s.ligaSub,
      px + pw * 0.5,
      py + 84,
      fontSpec(700, 12),
      '#F5D59B',
      '#1A0802',
      0,
    );

    // 2-Tab Bar (TROFI | RESEP)
    const tabY = py + 104;
    const tabH = 38;
    const tabGap = 10;
    const tabW = 207;

    const trophiesTabRect = { x: cardX, y: tabY, w: tabW, h: tabH };
    drawButton(ctx, trophiesTabRect, s.ligaTabTrophies, {
      theme: activeTab === 'trophies' ? 'gold' : 'cream',
      fontSize: 13,
      radius: 12,
      leftInset: 24,
      pressed: pressedId === 'liga_tab_trophies',
    });
    drawAtlasIcon(
      ctx,
      uiAtlas,
      'trophy',
      trophiesTabRect.x + 28,
      trophiesTabRect.y + (pressedId === 'liga_tab_trophies' ? 21 : 18),
      22,
    );
    if (!popoverOpen) registry.add('liga_tab_trophies', trophiesTabRect);

    const recipesTabRect = { x: cardX + tabW + tabGap, y: tabY, w: tabW, h: tabH };
    drawButton(ctx, recipesTabRect, s.ligaTabRecipes, {
      theme: activeTab === 'recipes' ? 'gold' : 'cream',
      fontSize: 13,
      radius: 12,
      leftInset: 24,
      pressed: pressedId === 'liga_tab_recipes',
    });
    drawAtlasIcon(
      ctx,
      uiAtlas,
      'recipe_book',
      recipesTabRect.x + 28,
      recipesTabRect.y + (pressedId === 'liga_tab_recipes' ? 21 : 18),
      22,
    );
    if (!popoverOpen) registry.add('liga_tab_recipes', recipesTabRect);
    if (claimableRecipes > 0) {
      ctx.save();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(recipesTabRect.x + recipesTabRect.w - 6, recipesTabRect.y + 5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DC';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    if (activeTab === 'trophies') {
      // Top Shift Malam Hero Card
      const shiftY = py + 150;
      const shiftH = 62;
      drawRoundedRect(ctx, cardX, shiftY, cardW, shiftH, 14, '#2B1B4D', '#F59E0B', 2.4);
      drawAutoFitOutlinedText(
        ctx,
        s.shiftMalamTitle,
        cardX + 14,
        shiftY + 19,
        cardW - 154,
        14,
        10.5,
        900,
        '#FDE68A',
        '#140826',
        1.5,
        'left',
      );
      drawAutoFitOutlinedText(
        ctx,
        formatTemplate(s.shiftMalamBestLabel, { n: engine.save.bestShiftMalamOrders ?? 0 }),
        cardX + 14,
        shiftY + 35,
        cardW - 154,
        10.5,
        8.5,
        800,
        '#DDD6FE',
        '#140826',
        0,
        'left',
      );
      drawAutoFitOutlinedText(
        ctx,
        s.shiftMalamDesc,
        cardX + 14,
        shiftY + 50,
        cardW - 154,
        9.5,
        7.5,
        700,
        '#C4B5FD',
        '#140826',
        0,
        'left',
      );
      const shiftBtn = { x: cardX + cardW - 134, y: shiftY + 11, w: 122, h: 40 };
      drawButton(ctx, shiftBtn, s.shiftMalamPlayBtn, {
        theme: 'gold',
        fontSize: 11.5,
        radius: 11,
        pressed: pressedId === 'liga_start_shift',
      });
      registry.add('liga_start_shift', shiftBtn);

      // 4 compact 48px stat tiles
      const statGap = 8;
      const statW = (cardW - statGap * 3) / 4;
      const statY = py + 220;
      const stats = [
        { label: s.ligaStatClassic, val: String(engine.save.bestClassic), accent: '#92400E' },
        { label: s.ligaStatArcade, val: String(engine.save.bestArcade), accent: '#047857' },
        { label: s.ligaStatStars, val: String(combinedStars), accent: '#B45309' },
        { label: s.ligaStatStreak, val: `${engine.save.dailyChallenge.streak}d`, accent: '#C2410C' },
      ];
      for (let i = 0; i < stats.length; i += 1) {
        const st = stats[i];
        const sx = cardX + i * (statW + statGap);
        drawRoundedRect(ctx, sx, statY, statW, 48, 11, '#FFF7E4', '#E8B84B', 2);
        drawOutlinedText(
          ctx,
          st.val,
          sx + statW * 0.5,
          statY + 19,
          fontSpec(900, 17.5),
          st.accent,
          '#FFFDF2',
          0,
        );
        drawOutlinedText(
          ctx,
          st.label,
          sx + statW * 0.5,
          statY + 37,
          fontSpec(800, 9),
          '#754721',
          '#FFFDF2',
          0,
        );
      }

      let achHeaderY = py + 284;
      let gridTop = py + 298;
      let cellH = 164;
      const rowGap = 10;
      if (isAndroid) {
        const gpgsY = py + 274;
        const gGap = 10;
        const gW = (cardW - gGap) * 0.5;
        const lbRect = { x: cardX, y: gpgsY, w: gW, h: 34 };
        drawButton(ctx, lbRect, s.ligaGpgsLeaderboards, {
          theme: 'emerald',
          fontSize: 10.5,
          radius: 10,
          pressed: pressedId === 'gpgs_leaderboards',
        });
        registry.add('gpgs_leaderboards', lbRect);

        const achRect = { x: cardX + gW + gGap, y: gpgsY, w: gW, h: 34 };
        drawButton(ctx, achRect, s.ligaGpgsAchievements, {
          theme: 'gold',
          fontSize: 10.5,
          radius: 10,
          pressed: pressedId === 'gpgs_achievements',
        });
        registry.add('gpgs_achievements', achRect);
        achHeaderY = py + 320;
        gridTop = py + 332;
        cellH = 148;
      }

      drawOutlinedText(
        ctx,
        formatTemplate(s.ligaAchievementsHeader, { done: engine.save.unlockedAchievements.length }),
        cardX + 4,
        achHeaderY,
        fontSpec(900, 11.5),
        '#FCD34D',
        '#1A0802',
        0,
        'left',
      );
      const icons: Record<(typeof ACHIEVEMENT_LIST)[number], 'cart' | 'sate' | 'shield' | 'crown' | 'flame' | 'mountain'> = {
        master_cibadak: 'cart',
        sultan_gedung_sate: 'sate',
        anti_tutung: 'shield',
        juragan_tur_bandung: 'crown',
        raja_pedas: 'flame',
        gunung_everest: 'mountain',
        kelana_jateng: 'sate',
        kelana_jatim: 'mountain',
        shift_pemula: 'flame',
        shift_master: 'crown',
        penantang_sejati: 'shield',
        kolektor_meja_saji: 'cart',
      };

      const TROPHIES_PER_PAGE = 4;
      const totalTrophyPages = Math.max(1, Math.ceil(ACHIEVEMENT_LIST.length / TROPHIES_PER_PAGE));
      const tPageIdx = Math.max(0, Math.min(totalTrophyPages - 1, engine.ligaTrophyPage));
      const pageAch = ACHIEVEMENT_LIST.slice(
        tPageIdx * TROPHIES_PER_PAGE,
        tPageIdx * TROPHIES_PER_PAGE + TROPHIES_PER_PAGE,
      );

      const colGap = 10;
      const cellW = (cardW - colGap) * 0.5;
      for (let i = 0; i < pageAch.length; i += 1) {
        const id = pageAch[i];
        const unlocked = unlockedSet.has(id);
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cx = cardX + col * (cellW + colGap);
        const cy = gridTop + row * (cellH + rowGap);

        drawRoundedRect(
          ctx,
          cx,
          cy,
          cellW,
          cellH,
          14,
          unlocked ? '#FEF3C7' : '#EDE2CC',
          unlocked ? '#F59E0B' : '#A8967B',
          2.4,
        );
        this.drawTrophyIcon(ctx, icons[id], cx + cellW * 0.5, cy + (isAndroid ? 35 : 38), unlocked, uiAtlas);
        drawAutoFitOutlinedText(
          ctx,
          s.achievementTitles[id],
          cx + cellW * 0.5,
          cy + (isAndroid ? 74 : 82),
          cellW - 14,
          12.5,
          9.5,
          900,
          unlocked ? '#3A1804' : '#6B5B4A',
          '#FFFDF2',
          0,
        );
        drawAutoFitOutlinedText(
          ctx,
          s.achievementDescs[id],
          cx + cellW * 0.5,
          cy + (isAndroid ? 98 : 106),
          cellW - 16,
          10.5,
          8.5,
          700,
          unlocked ? '#78350F' : '#80705E',
          '#FFFDF2',
          0,
        );
        if (unlocked) {
          drawRoundedRect(ctx, cx + cellW * 0.5 - 42, cy + cellH - 30, 84, 20, 10, '#16A34A', '#0B2F1B', 1.4);
          drawOutlinedText(
            ctx,
            '✓ +50',
            cx + cellW * 0.5,
            cy + cellH - 19.5,
            fontSpec(900, 9.5),
            '#FFFFFF',
            '#0B2F1B',
            1.2,
          );
        } else {
          this.drawCoinIcon(ctx, cx + cellW * 0.5 - 20, cy + cellH - 20, 7, assets);
          ctx.font = fontSpec(800, 10.5);
          ctx.fillStyle = '#78350F';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('+50', cx + cellW * 0.5 - 9, cy + cellH - 19.5);
        }
      }

      // Trophy paginator (3 pages of 2x2) cleanly above BACK (py + 694)
      const navY = py + 648;
      const navH = 34;
      const btnW = 54;
      const labelW = 114;
      const totalNavW = btnW * 2 + labelW + 24;
      const startX = (LOGICAL_WIDTH - totalNavW) * 0.5;
      const canPrev = tPageIdx > 0;
      const canNext = tPageIdx < totalTrophyPages - 1;

      const prevRect = { x: startX, y: navY, w: btnW, h: navH };
      drawButton(ctx, prevRect, '‹', {
        theme: canPrev ? 'wood' : 'slate',
        fontSize: 20,
        radius: 12,
        pressed: pressedId === 'liga_trophy_prev',
        disabled: !canPrev,
      });
      if (canPrev) registry.add('liga_trophy_prev', prevRect);

      drawRoundedRect(
        ctx,
        startX + btnW + 12,
        navY + 3,
        labelW,
        navH - 6,
        12,
        'rgba(255, 247, 228, 0.92)',
        '#E8B84B',
        1.5,
      );
      drawOutlinedText(
        ctx,
        formatTemplate(s.shopPageLabel, { cur: tPageIdx + 1, max: totalTrophyPages }),
        startX + btnW + 12 + labelW * 0.5,
        navY + navH * 0.5 + 1,
        fontSpec(900, 12.5),
        '#3A1804',
        '#FFFDF2',
        0,
      );

      const nextRect = { x: startX + btnW + labelW + 24, y: navY, w: btnW, h: navH };
      drawButton(ctx, nextRect, '›', {
        theme: canNext ? 'wood' : 'slate',
        fontSize: 20,
        radius: 12,
        pressed: pressedId === 'liga_trophy_next',
        disabled: !canNext,
      });
      if (canNext) registry.add('liga_trophy_next', nextRect);
    } else {
      // Tab 2: Buku Resep Mang (3x3 paged culinary compendium)
      const totalPages = getRecipeBookPageCount();
      const pageIdx = Math.max(0, Math.min(totalPages - 1, engine.recipeBookPage));
      const sliceStart = pageIdx * RECIPE_BOOK_PAGE_SIZE;
      const entries = RECIPE_BOOK_ENTRIES.slice(sliceStart, sliceStart + RECIPE_BOOK_PAGE_SIZE);

      const gridTop = py + 160;
      const cellW = 134;
      const cellH = 138;
      const colGap = 11;
      const rowGap = 10;
      const tierBorders = ['#A8967B', '#B45309', '#64748B', '#D97706', '#B91C1C'];
      const tierBg = ['#EFE5CF', '#FCF2DA', '#F1F5F9', '#FEF3C7', '#FEE2E2'];
      const getRecipeName = (id: EntityId, isComedy: boolean, seen: boolean): string => {
        if (!seen) return s.recipeUnknownName;
        if (isComedy) return s.comedyTitles[id as keyof typeof s.comedyTitles] ?? id;
        return s.snackNames[id as keyof typeof s.snackNames] ?? id;
      };

      for (let i = 0; i < entries.length; i += 1) {
        const entry = entries[i];
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = cardX + col * (cellW + colGap);
        const cy = gridTop + row * (cellH + rowGap);
        const count = engine.save.snackCounts[entry.id] ?? 0;
        const seen = count > 0;
        const tier = getRecipeTier(count);
        const claimCoins = getClaimableRecipeRewardCoins(engine.save, entry.id);

        drawRoundedRect(
          ctx,
          cx,
          cy,
          cellW,
          cellH,
          14,
          seen ? tierBg[tier] : '#E6DAC0',
          claimCoins > 0 ? '#16A34A' : tierBorders[tier],
          claimCoins > 0 ? 3.2 : tier >= 3 ? 2.8 : 2,
        );

        // Origin code stamp pill at top-left
        drawRoundedRect(
          ctx,
          cx + 7,
          cy + 7,
          36,
          16,
          6,
          entry.category === 'jabar'
            ? '#C2512D'
            : entry.category === 'special'
              ? '#B45309'
              : entry.category === 'comedy'
                ? '#7E22CE'
                : '#6E3B1B',
        );
        ctx.font = fontSpec(900, 8.5);
        ctx.fillStyle = '#FFFDF5';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(entry.originCode, cx + 25, cy + 15.5);

        // Claimable +KOIN pill at top-right
        if (claimCoins > 0) {
          drawRoundedRect(ctx, cx + cellW - 50, cy + 6, 44, 17, 8, '#16A34A', '#FFFDF2', 1.4);
          ctx.font = fontSpec(900, 8.5);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(`+${claimCoins}`, cx + cellW - 28, cy + 15);
        }

        // Sprite or silhouette
        const spr = assets.sprites[entry.id];
        if (seen && isImageReady(spr)) {
          ctx.drawImage(
            spr as unknown as CanvasImageSource,
            cx + cellW * 0.5 - 29,
            cy + 23,
            58,
            58,
          );
        } else if (seen) {
          ctx.save();
          ctx.translate(cx + cellW * 0.5, cy + 52);
          this.drawFallbackEntityVector(ctx, entry.id, 22, 0);
          ctx.restore();
        } else {
          ctx.fillStyle = '#B8A88D';
          ctx.beginPath();
          ctx.arc(cx + cellW * 0.5, cy + 52, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = fontSpec(900, 24);
          ctx.fillStyle = '#FCF2DA';
          ctx.fillText('?', cx + cellW * 0.5, cy + 53.5);
        }

        const label = getRecipeName(entry.id, entry.category === 'comedy', seen);
        drawAutoFitOutlinedText(
          ctx,
          label,
          cx + cellW * 0.5,
          cy + 93,
          cellW - 12,
          11,
          8.5,
          900,
          seen ? '#3A1804' : '#786853',
          '#FFFDF2',
          0,
        );
        ctx.font = fontSpec(800, 9.5);
        ctx.fillStyle = seen ? '#754721' : '#8A7A65';
        ctx.textAlign = 'center';
        ctx.fillText(formatTemplate(s.recipeSlicedCount, { n: count }), cx + cellW * 0.5, cy + 110);

        // 4 Mastery dots along bottom
        for (let d = 0; d < 4; d += 1) {
          const dx = cx + cellW * 0.5 - 21 + d * 14;
          const dy = cy + 125;
          ctx.fillStyle = d < tier ? '#D97706' : '#C9BA9E';
          ctx.beginPath();
          ctx.arc(dx, dy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = d < tier ? '#451A03' : '#96866E';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        if (!popoverOpen) {
          registry.add(`recipe_card_${entry.id}`, { x: cx, y: cy, w: cellW, h: cellH });
        }
      }

      // Paginator row (‹ 1/3 ›)
      const pagY = py + 614;
      const pagH = 40;
      const prevRect = { x: cardX + 66, y: pagY, w: 60, h: pagH };
      drawButton(ctx, prevRect, '‹', {
        theme: 'wood',
        fontSize: 22,
        radius: 12,
        pressed: pressedId === 'recipe_prev',
        disabled: pageIdx <= 0,
      });
      if (!popoverOpen && pageIdx > 0) registry.add('recipe_prev', prevRect);

      drawRoundedRect(ctx, cardX + 144, pagY + 3, 136, pagH - 6, 12, '#FCF2DA', '#9C6B39', 2);
      drawOutlinedText(
        ctx,
        formatTemplate(s.shopPageLabel, { cur: pageIdx + 1, max: totalPages }),
        cardX + 212,
        pagY + pagH * 0.5 + 1,
        fontSpec(900, 12.5),
        '#3A1804',
        '#FFFDF2',
        0,
      );

      const nextRect = { x: cardX + 298, y: pagY, w: 60, h: pagH };
      drawButton(ctx, nextRect, '›', {
        theme: 'wood',
        fontSize: 22,
        radius: 12,
        pressed: pressedId === 'recipe_next',
        disabled: pageIdx >= totalPages - 1,
      });
      if (!popoverOpen && pageIdx < totalPages - 1) registry.add('recipe_next', nextRect);
    }

    const backRect = { x: px + 44, y: py + ph - 74, w: pw - 88, h: 54 };
    drawButton(ctx, backRect, s.shopBack, {
      theme: 'gold',
      fontSize: 18,
      pressed: pressedId === 'close_liga_juragan',
    });
    if (!popoverOpen) registry.add('close_liga_juragan', backRect);

    // Detail Popover overlay when a Buku Resep card is tapped
    if (popoverOpen && engine.selectedRecipeId) {
      const selId = engine.selectedRecipeId;
      const entry =
        RECIPE_BOOK_ENTRIES.find((e) => e.id === selId) ?? RECIPE_BOOK_ENTRIES[0];
      const count = engine.save.snackCounts[entry.id] ?? 0;
      const tier = getRecipeTier(count);
      const nextThr = getNextRecipeThreshold(count);
      const claimCoins = getClaimableRecipeRewardCoins(engine.save, entry.id);

      ctx.save();
      roundedRectPath(ctx, px + 8, py + 8, pw - 16, ph - 16, 20);
      ctx.fillStyle = 'rgba(20, 10, 4, 0.58)';
      ctx.fill();
      ctx.restore();

      const popW = 388;
      const popH = 388;
      const popX = px + (pw - popW) * 0.5;
      const popY = py + (ph - popH) * 0.5 - 8;
      drawRoundedRect(ctx, popX, popY, popW, popH, 22, '#FCF2DA', '#7C4F28', 4);
      drawRoundedRect(ctx, popX + 8, popY + 8, popW - 16, popH - 16, 16, undefined, 'rgba(156, 107, 57, 0.45)', 1.5);

      const popClose = { x: popX + popW - 48, y: popY + 14, w: 34, h: 32 };
      drawButton(ctx, popClose, '✕', {
        theme: 'crimson',
        fontSize: 14,
        radius: 9,
        pressed: pressedId === 'recipe_popover_close',
      });
      registry.add('recipe_popover_close', popClose);

      // Origin stamp
      drawRoundedRect(ctx, popX + 20, popY + 18, 48, 22, 8, '#C2512D');
      ctx.font = fontSpec(900, 10.5);
      ctx.fillStyle = '#FFFDF5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.originCode, popX + 44, popY + 29.5);

      // 96x96 Sprite frame
      drawRoundedRect(ctx, popX + popW * 0.5 - 58, popY + 34, 116, 116, 20, '#F3E3C2', '#9C6B39', 2.4);
      const spr = assets.sprites[entry.id];
      if (count > 0 && isImageReady(spr)) {
        ctx.drawImage(spr as unknown as CanvasImageSource, popX + popW * 0.5 - 48, popY + 44, 96, 96);
      } else if (count > 0) {
        ctx.save();
        ctx.translate(popX + popW * 0.5, popY + 92);
        this.drawFallbackEntityVector(ctx, entry.id, 38, 0);
        ctx.restore();
      } else {
        ctx.font = fontSpec(900, 44);
        ctx.fillStyle = '#8C7A63';
        ctx.fillText('?', popX + popW * 0.5, popY + 94);
      }

      const displayName =
        count <= 0
          ? s.recipeUnknownName
          : entry.category === 'comedy'
            ? (s.comedyTitles[entry.id as keyof typeof s.comedyTitles] ?? entry.id)
            : (s.snackNames[entry.id as keyof typeof s.snackNames] ?? entry.id);
      drawAutoFitOutlinedText(
        ctx,
        displayName,
        popX + popW * 0.5,
        popY + 172,
        popW - 44,
        22,
        15,
        900,
        '#3A1804',
        '#FFFDF2',
        0,
      );

      drawRoundedRect(ctx, popX + popW * 0.5 - 76, popY + 190, 152, 22, 11, '#EFE0BF', '#B45309', 1.4);
      ctx.font = fontSpec(900, 10.5);
      ctx.fillStyle = '#92400E';
      ctx.fillText(`${s.recipeTierNames[tier]} · ${formatTemplate(s.recipeSlicedCount, { n: count })}`, popX + popW * 0.5, popY + 201.5);

      this.drawWrappedText(
        ctx,
        s.recipeLore[entry.id] ?? '',
        popX + popW * 0.5,
        popY + 236,
        popW - 56,
        18,
        fontSpec(700, 12.5),
        '#5C2C14',
        '#FFFDF2',
        0,
      );

      // Progress bar to next mastery tier
      const barW = popW - 64;
      const barX = popX + 32;
      const barY = popY + 278;
      const frac = tier >= 4 ? 1 : Math.max(0, Math.min(1, count / Math.max(1, nextThr)));
      drawRoundedRect(ctx, barX, barY, barW, 24, 12, '#DCC8A4', '#7C4F28', 1.8);
      if (frac > 0.02) {
        drawRoundedRect(ctx, barX + 2, barY + 2, Math.max(12, (barW - 4) * frac), 20, 10, tier >= 4 ? '#16A34A' : '#F59E0B');
      }
      ctx.font = fontSpec(900, 11);
      ctx.fillStyle = '#2B1203';
      ctx.fillText(
        tier >= 4 ? s.recipeMaxedTag : `${count}/${nextThr}`,
        popX + popW * 0.5,
        barY + 12.5,
      );

      const actionRect = { x: popX + 36, y: popY + 318, w: popW - 72, h: 48 };
      if (claimCoins > 0) {
        drawButton(ctx, actionRect, formatTemplate(s.recipeClaimBtn, { coins: claimCoins }), {
          theme: 'emerald',
          fontSize: 16,
          radius: 13,
          pressed: pressedId === `recipe_claim_${entry.id}`,
        });
        registry.add(`recipe_claim_${entry.id}`, actionRect);
      } else {
        drawButton(ctx, actionRect, s.shopBack, {
          theme: 'wood',
          fontSize: 15,
          radius: 13,
          pressed: pressedId === 'recipe_popover_close',
        });
        registry.add('recipe_popover_close', actionRect);
      }
    }

    ctx.restore();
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
      `900 16px ${getFontFamily()}`,
      toast.color,
      '#1C0B02',
      3,
    );
    ctx.restore();
  }
}

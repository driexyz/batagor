import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type BladeId,
  type BoardId,
  type ComedyEntityId,
  type EntityId,
  type GameMode,
  type GameScreen,
  type HalvedEntityId,
  type Locale,
  type RevisitRewardResult,
  type SaveData,
  type SlapstickAnimalId,
  type SliceableEntityId,
} from '../types/contracts';
import {
  BLADE_DEFS,
  BLADE_LIST,
  BOARD_DEFS,
  BOARD_LIST,
  COMEDY_ENTITY_IDS,
  CORE_SNACK_IDS,
  getEntityDef,
  getRankForScore,
  isComedyEntity,
  isCoreSnack,
  isSlapstickAnimal,
  isSliceableEntity,
  type RankId,
} from './catalog';
import {
  GRAVITY,
  PLAY_MAX_X,
  PLAY_MIN_X,
  createBatagorKuahSpawn,
  generateFrenzySideBurst,
  generateWave,
  segmentIntersectsCircle,
  type WaveSpawnItem,
} from './physics';

export type ComboTier = 'mantap' | 'raoseun' | 'lada_pisan' | 'gaskeun';
export type ShopTab = 'blades' | 'boards';
export type PortionTier = 'empty' | 'hemat' | 'spesial' | 'juragan' | 'gunung';

export interface PlatedPiece {
  entityId: HalvedEntityId;
  side: 'left' | 'right';
  targetX: number; // plate-local offset (px at plateScale=1.0)
  targetY: number; // plate-local offset (px at plateScale=1.0)
  rotation: number;
  scale: number;
  dropDelay: number;
  dropDuration: number;
  startOffsetX: number;
  layer: number;
}

export interface PlatingRimGuest {
  entityId: SlapstickAnimalId;
  anchorX: number;
  anchorY: number;
  rotation: number;
  scale: number;
  appearSec: number;
  phase: number;
}

export interface PlatingState {
  pieces: PlatedPiece[];
  rimGuests: PlatingRimGuest[];
  tier: PortionTier;
  totalSliced: number;
  comedyCount: number;
  hasLime: boolean;
  hasGolden: boolean;
  hasKuah: boolean;
  endedByBomb: boolean;
  seed: number;
  peakY: number;
  layerCount: number;
  heightCm: number;
  rainEndSec: number;
  bowlStartSec: number;
  limeStartSec: number;
  dropCueTimes: number[];
}

export interface StartRunOptions {
  skipIntro?: boolean;
  isReplay?: boolean;
}

export interface ActiveEntity {
  uid: number;
  entityId: EntityId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  spin: number;
  sliced: boolean;
  missed: boolean;
  enteredPlay: boolean;
  hitCooldown: number;
  hoverTimer: number;
  hasHovered: boolean;
  goldenHits: number;
  pulsePhase: number;
  isSideCannon: boolean;
  isMini?: boolean;
  bouncesLeft?: number;
}

export interface TitleFloater {
  entityId: SliceableEntityId;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  radius: number;
  ampY: number;
  speed: number;
  phase: number;
  rotation: number;
  spin: number;
}

interface PendingSpawn extends WaveSpawnItem {
  timer: number;
}

export type GameEvent =
  | { type: 'stage_intro_start'; boardId: BoardId; express: boolean }
  | { type: 'stage_intro_complete'; boardId: BoardId }
  | {
      type: 'slice';
      entityId: SliceableEntityId;
      x: number;
      y: number;
      angle: number;
      points: number;
      coins: number;
      frenzy: boolean;
      goldenHit: boolean;
    }
  | {
      type: 'combo';
      count: number;
      tier: ComboTier;
      x: number;
      y: number;
      bonusPoints: number;
      bonusCoins: number;
    }
  | { type: 'frenzy_start'; x: number; y: number; duration: number }
  | {
      type: 'kuah_start';
      x: number;
      y: number;
      duration: number;
      healedLife: boolean;
      bonusPoints: number;
      bonusCoins: number;
      pausedTimer: boolean;
    }
  | { type: 'cimol_pop'; x: number; y: number; count: number }
  | { type: 'pare_hit'; x: number; y: number; penalty: number; timePenalty: number }
  | {
      type: 'cabai_hit';
      x: number;
      y: number;
      fatal: boolean;
      penalty: number;
      reviveOffered: boolean;
    }
  | { type: 'gosong_hit'; x: number; y: number; penalty: number }
  | {
      type: 'comedy_hit';
      entityId: ComedyEntityId;
      x: number;
      y: number;
      angle: number;
      penalty: number;
    }
  | { type: 'miss'; x: number; y: number; livesLeft: number }
  | { type: 'revive_success' }
  | { type: 'plating_start'; tier: PortionTier; count: number }
  | { type: 'plating_drop' }
  | { type: 'plating_sauce_pour' }
  | {
      type: 'game_over';
      mode: GameMode;
      score: number;
      best: number;
      isNewBest: boolean;
      rank: RankId;
      coinsEarned: number;
    }
  | { type: 'save_dirty' }
  | { type: 'spawn_whoosh'; count: number };

export interface ShopActionResult {
  action: 'unlocked' | 'equipped' | 'insufficient';
  id: BladeId | BoardId;
}

export const CLASSIC_START_LIVES = 3;
export const ARCADE_DURATION_SEC = 60.0;
export const REVIVE_WINDOW_SEC = 5.0;
export const FRENZY_DURATION_SEC = 6.0;
export const KUAH_DURATION_SEC = 4.5;
export const KUAH_MIN_ELAPSED_SEC = 15.0;
export const KUAH_COOLDOWN_SEC = 25.0;
export const KUAH_CLASSIC_BONUS_PTS = 10;
export const KUAH_CLASSIC_BONUS_COINS = 5;
export const PARE_PENALTY_PTS = 5;
export const PARE_ARCADE_TIME_PENALTY_SEC = 3.0;
export const SHOP_ITEMS_PER_PAGE = 4;
export const GOLDEN_HOVER_SEC = 2.2;
export const GOLDEN_HIT_COOLDOWN_SEC = 0.1;
export const COMBO_WINDOW_SEC = 0.22;
export const REVIVE_INVULN_SEC = 1.5;
export const COMEDY_PENALTY_PTS = 3;

export const STAGE_INTRO_FULL_SEC = 2.15;
export const STAGE_INTRO_EXPRESS_SEC = 0.50;
export const PLATING_OUTRO_FULL_SEC = 2.15;
export const PLATING_OUTRO_EMPTY_SEC = 1.00;
export const MAX_PLATED_PIECES = 2000;

const MAX_RUN_SLICED_BUFFER = 3000;

interface MoundSlot {
  x: number;
  y: number;
  baseRot: number;
  scale: number;
}

// Center-outward base slots inside Piring Ayam Jago basin for small runs (1..10 slices)
const MOUND_BASE_SLOTS: readonly MoundSlot[] = [
  { x: -18, y: 18, baseRot: -0.18, scale: 1.02 },
  { x: 20, y: 16, baseRot: 0.16, scale: 1.02 },
  { x: -42, y: 6, baseRot: -0.34, scale: 0.98 },
  { x: 42, y: 4, baseRot: 0.30, scale: 0.98 },
  { x: 0, y: -2, baseRot: 0.08, scale: 0.96 },
  { x: -24, y: -12, baseRot: 0.22, scale: 0.94 },
  { x: 22, y: -13, baseRot: -0.24, scale: 0.94 },
  { x: -68, y: 14, baseRot: -0.45, scale: 0.94 },
  { x: 68, y: 10, baseRot: 0.46, scale: 0.92 },
  { x: 0, y: 29, baseRot: -0.10, scale: 0.96 },
];

export function getComboTier(count: number): ComboTier {
  if (count >= 7) return 'gaskeun';
  if (count >= 5) return 'lada_pisan';
  if (count === 4) return 'raoseun';
  return 'mantap';
}

export class GameEngine {
  public screen: GameScreen = 'TITLE';
  public mode: GameMode = 'classic';
  public shopTab: ShopTab = 'blades';
  public shopBladePage = 0;
  public shopBoardPage = 0;

  public score = 0;
  public lives = CLASSIC_START_LIVES;
  public timeRemaining = ARCADE_DURATION_SEC;
  public elapsedSec = 0;
  public frenzyTimer = 0;
  public kuahTimer = 0;
  public reviveTimer = 0;
  public reviveUsed = false;
  public invulnTimer = 0;

  public comboCount = 0;
  public comboWindowTimer = 0;
  private comboAnchorX = LOGICAL_WIDTH * 0.5;
  private comboAnchorY = LOGICAL_HEIGHT * 0.4;

  public runBonusCoins = 0;
  public runCoinsEarned = 0;
  public runSlicedCount = 0;
  public runComedyCount = 0;
  public runSlicedItems: HalvedEntityId[] = [];
  public runRimAnimals: SlapstickAnimalId[] = [];
  public doubleCoinsClaimed = false;
  public isNewBest = false;
  public lastRank: RankId = 'pemula';
  public gameOverReason: 'lives' | 'bomb' | 'time' = 'lives';
  private runFinalized = false;

  public stageIntroTimer = 0;
  public stageIntroDuration = STAGE_INTRO_FULL_SEC;
  public stageIntroExpress = false;
  public lastIntroBoard: BoardId | null = null;

  public platingTimer = 0;
  public platingDuration = PLATING_OUTRO_FULL_SEC;
  public plating: PlatingState | null = null;
  public plateShowcaseMode = false;
  private platingDropCueIdx = 0;
  private platingSauceCueEmitted = false;

  public entities: ActiveEntity[] = [];
  public titleFloaters: TitleFloater[] = [];
  public events: GameEvent[] = [];
  public save: SaveData;

  private pendingSpawns: PendingSpawn[] = [];
  private waveCooldown = 0.65;
  private frenzyBurstCooldown = 0.55;
  private kuahCooldown = KUAH_MIN_ELAPSED_SEC;
  private nextUid = 1;
  private animClock = 0;
  private rng: () => number;
  private previousScreenBeforeShop: GameScreen = 'TITLE';

  constructor(initialSave: SaveData, rng: () => number = Math.random) {
    this.save = initialSave;
    this.rng = rng;
    this.initTitleFloaters();
  }

  private initTitleFloaters(): void {
    // Framed strictly along top/bottom margins with zero overlap behind the center CTA stack
    const layout: Array<{
      entityId: SliceableEntityId;
      x: number;
      y: number;
      amp: number;
      speed: number;
      spin: number;
    }> = [
      { entityId: 'batagor_tahu', x: 64, y: 204, amp: 9, speed: 1.4, spin: 0.42 },
      { entityId: 'siomay_goreng', x: 476, y: 210, amp: 9, speed: 1.25, spin: -0.46 },
      { entityId: 'jeruk_limau', x: 56, y: 422, amp: 8, speed: 1.65, spin: 0.58 },
      { entityId: 'kentang_goreng', x: 484, y: 422, amp: 8, speed: 1.35, spin: -0.5 },
      { entityId: 'pangsit_goreng', x: 74, y: 804, amp: 9, speed: 1.15, spin: -0.34 },
      { entityId: 'telur_batagor', x: 462, y: 798, amp: 9, speed: 1.45, spin: 0.38 },
    ];
    this.titleFloaters = layout.map((item, idx) => ({
      entityId: item.entityId,
      baseX: item.x,
      baseY: item.y,
      x: item.x,
      y: item.y,
      radius: getEntityDef(item.entityId).radius,
      ampY: item.amp,
      speed: item.speed,
      phase: idx * 1.15,
      rotation: idx * 0.6,
      spin: item.spin,
    }));
  }

  public getAnimClock(): number {
    return this.animClock;
  }

  public getUpcomingTelegraphs(): Array<{
    x: number;
    y: number;
    side: 'bottom' | 'left' | 'right';
    entityId: EntityId;
    progress: number;
  }> {
    const windowSec = 0.42;
    const out: Array<{
      x: number;
      y: number;
      side: 'bottom' | 'left' | 'right';
      entityId: EntityId;
      progress: number;
    }> = [];
    for (let i = 0; i < this.pendingSpawns.length; i += 1) {
      const p = this.pendingSpawns[i];
      if (p.timer <= windowSec && p.timer > 0) {
        const progress = Math.max(0, Math.min(1, 1 - p.timer / windowSec));
        let side: 'bottom' | 'left' | 'right' = 'bottom';
        let x = Math.max(36, Math.min(LOGICAL_WIDTH - 36, p.startX));
        let y = LOGICAL_HEIGHT - 16;
        if (p.isSideCannon) {
          if (p.startX < LOGICAL_WIDTH * 0.5) {
            side = 'left';
            x = 16;
            y = Math.max(160, Math.min(LOGICAL_HEIGHT - 140, p.startY));
          } else {
            side = 'right';
            x = LOGICAL_WIDTH - 16;
            y = Math.max(160, Math.min(LOGICAL_HEIGHT - 140, p.startY));
          }
        }
        out.push({ x, y, side, entityId: p.entityId, progress });
      }
    }
    return out;
  }

  public drainEvents(): GameEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  public getBestForMode(mode: GameMode = this.mode): number {
    return mode === 'arcade' ? this.save.bestArcade : this.save.bestClassic;
  }

  public startRun(mode: GameMode, options?: StartRunOptions): void {
    this.mode = mode;
    this.score = 0;
    this.lives = CLASSIC_START_LIVES;
    this.timeRemaining = ARCADE_DURATION_SEC;
    this.elapsedSec = 0;
    this.frenzyTimer = 0;
    this.kuahTimer = 0;
    this.reviveTimer = 0;
    this.reviveUsed = false;
    this.invulnTimer = 0;
    this.comboCount = 0;
    this.comboWindowTimer = 0;
    this.runBonusCoins = 0;
    this.runCoinsEarned = 0;
    this.runSlicedCount = 0;
    this.runComedyCount = 0;
    this.runSlicedItems = [];
    this.runRimAnimals = [];
    this.doubleCoinsClaimed = false;
    this.isNewBest = false;
    this.lastRank = 'pemula';
    this.gameOverReason = mode === 'arcade' ? 'time' : 'lives';
    this.runFinalized = false;
    this.platingTimer = 0;
    this.platingDuration = PLATING_OUTRO_FULL_SEC;
    this.plating = null;
    this.plateShowcaseMode = false;
    this.platingDropCueIdx = 0;
    this.platingSauceCueEmitted = false;
    this.entities = [];
    this.pendingSpawns = [];
    this.waveCooldown = 0.25;
    this.frenzyBurstCooldown = 0.55;
    this.kuahCooldown = KUAH_MIN_ELAPSED_SEC;
    this.events = [];

    if (options?.skipIntro) {
      this.screen = 'PLAYING';
      this.lastIntroBoard = this.save.equippedBoard;
      this.spawnOpeningWave();
      return;
    }

    const isExpress = Boolean(
      options?.isReplay && this.lastIntroBoard === this.save.equippedBoard,
    );
    this.stageIntroExpress = isExpress;
    this.stageIntroDuration = isExpress ? STAGE_INTRO_EXPRESS_SEC : STAGE_INTRO_FULL_SEC;
    this.stageIntroTimer = 0;
    this.lastIntroBoard = this.save.equippedBoard;
    this.screen = 'STAGE_INTRO';
    this.events.push({
      type: 'stage_intro_start',
      boardId: this.save.equippedBoard,
      express: isExpress,
    });
  }

  public skipStageIntro(): void {
    if (this.screen === 'STAGE_INTRO') {
      this.beginPlayingFromIntro();
    }
  }

  private beginPlayingFromIntro(): void {
    this.stageIntroTimer = this.stageIntroDuration;
    this.screen = 'PLAYING';
    this.spawnOpeningWave();
    this.events.push({
      type: 'stage_intro_complete',
      boardId: this.save.equippedBoard,
    });
  }

  private spawnOpeningWave(): void {
    // Immediately launch an inviting opening volley
    const opener = generateWave(this.mode, 0, false, this.rng);
    // Keep opening wave friendly (no hazards on very first second)
    const friendly = opener.filter((item) => !getEntityDef(item.entityId).isHazard);
    if (friendly.length === 0) {
      const fallback = CORE_SNACK_IDS[0];
      this.spawnFromItem({
        entityId: fallback,
        startX: 220,
        startY: LOGICAL_HEIGHT + 52,
        vx: 40,
        vy: -1120,
        delay: 0,
        spin: 2,
        apexX: 260,
        apexY: 280,
      });
    } else {
      for (let i = 0; i < friendly.length; i += 1) {
        this.pendingSpawns.push({ ...friendly[i], timer: friendly[i].delay });
      }
    }
    this.waveCooldown = this.mode === 'arcade' ? 1.45 : 1.75;
  }

  public pause(): void {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
    }
  }

  public resume(): void {
    if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
    }
  }

  public goHome(): void {
    this.entities = [];
    this.pendingSpawns = [];
    this.frenzyTimer = 0;
    this.kuahTimer = 0;
    this.kuahCooldown = KUAH_MIN_ELAPSED_SEC;
    this.reviveTimer = 0;
    this.comboCount = 0;
    this.comboWindowTimer = 0;
    this.runComedyCount = 0;
    this.runRimAnimals = [];
    this.plating = null;
    this.plateShowcaseMode = false;
    this.platingTimer = 0;
    this.stageIntroTimer = 0;
    this.screen = 'TITLE';
  }

  public openShop(fromScreen?: GameScreen): void {
    this.plateShowcaseMode = false;
    this.previousScreenBeforeShop = fromScreen ?? (this.screen === 'SHOP' ? 'TITLE' : this.screen);
    if (
      this.previousScreenBeforeShop === 'PLAYING' ||
      this.previousScreenBeforeShop === 'PAUSED' ||
      this.previousScreenBeforeShop === 'REVIVE_PROMPT' ||
      this.previousScreenBeforeShop === 'STAGE_INTRO' ||
      this.previousScreenBeforeShop === 'PLATING_OUTRO'
    ) {
      this.previousScreenBeforeShop = 'TITLE';
    }
    const bladeIdx = Math.max(
      0,
      BLADE_LIST.findIndex((b) => b.id === this.save.equippedBlade),
    );
    const boardIdx = Math.max(
      0,
      BOARD_LIST.findIndex((b) => b.id === this.save.equippedBoard),
    );
    this.shopBladePage = Math.floor(bladeIdx / SHOP_ITEMS_PER_PAGE);
    this.shopBoardPage = Math.floor(boardIdx / SHOP_ITEMS_PER_PAGE);
    this.screen = 'SHOP';
  }

  public closeShop(): void {
    if (this.screen === 'SHOP') {
      this.screen = this.previousScreenBeforeShop === 'GAME_OVER' ? 'GAME_OVER' : 'TITLE';
    }
  }

  public setShopTab(tab: ShopTab): void {
    this.shopTab = tab;
  }

  public getShopBladePageCount(): number {
    return Math.max(1, Math.ceil(BLADE_LIST.length / SHOP_ITEMS_PER_PAGE));
  }

  public getShopBoardPageCount(): number {
    return Math.max(1, Math.ceil(BOARD_LIST.length / SHOP_ITEMS_PER_PAGE));
  }

  public setShopBladePage(page: number): number {
    const maxPage = this.getShopBladePageCount() - 1;
    this.shopBladePage = Math.max(0, Math.min(maxPage, Math.floor(page)));
    return this.shopBladePage;
  }

  public setShopBoardPage(page: number): number {
    const maxPage = this.getShopBoardPageCount() - 1;
    this.shopBoardPage = Math.max(0, Math.min(maxPage, Math.floor(page)));
    return this.shopBoardPage;
  }

  public spawnEntityForTest(entity: Partial<ActiveEntity> & { entityId: EntityId; x: number; y: number }): ActiveEntity {
    const def = getEntityDef(entity.entityId);
    const created: ActiveEntity = {
      uid: this.nextUid++,
      entityId: entity.entityId,
      x: entity.x,
      y: entity.y,
      vx: entity.vx ?? 0,
      vy: entity.vy ?? 0,
      radius: entity.radius ?? (entity.isMini ? 27 : def.radius),
      rotation: entity.rotation ?? 0,
      spin: entity.spin ?? 0,
      sliced: entity.sliced ?? false,
      missed: entity.missed ?? false,
      enteredPlay: entity.enteredPlay ?? true,
      hitCooldown: entity.hitCooldown ?? 0,
      hoverTimer: entity.hoverTimer ?? 0,
      hasHovered: entity.hasHovered ?? false,
      goldenHits: entity.goldenHits ?? 0,
      pulsePhase: entity.pulsePhase ?? 0,
      isSideCannon: entity.isSideCannon ?? false,
      isMini: entity.isMini ?? false,
      bouncesLeft: entity.bouncesLeft ?? (entity.entityId === 'cireng' ? 1 : 0),
    };
    this.entities.push(created);
    return created;
  }

  private spawnFromItem(item: WaveSpawnItem): void {
    const def = getEntityDef(item.entityId);
    this.entities.push({
      uid: this.nextUid++,
      entityId: item.entityId,
      x: item.startX,
      y: item.startY,
      vx: item.vx,
      vy: item.vy,
      radius: def.radius,
      rotation: this.rng() * Math.PI * 2,
      spin: item.spin,
      sliced: false,
      missed: false,
      enteredPlay: false,
      hitCooldown: 0,
      hoverTimer: 0,
      hasHovered: false,
      goldenHits: 0,
      pulsePhase: this.rng() * Math.PI * 2,
      isSideCannon: Boolean(item.isSideCannon),
      isMini: false,
      bouncesLeft: item.entityId === 'cireng' ? 1 : 0,
    });
  }

  public step(rawDt: number): void {
    const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(rawDt, 0.05)) : 0;
    this.animClock += dt;

    // Gentle floating snacks on Title screen
    if (this.screen === 'TITLE') {
      for (let i = 0; i < this.titleFloaters.length; i += 1) {
        const f = this.titleFloaters[i];
        f.y = f.baseY + Math.sin(this.animClock * f.speed + f.phase) * f.ampY;
        f.rotation += f.spin * dt;
      }
      return;
    }

    if (this.screen === 'STAGE_INTRO') {
      this.stageIntroTimer += dt;
      if (this.stageIntroTimer >= this.stageIntroDuration) {
        this.beginPlayingFromIntro();
      }
      return;
    }

    if (this.screen === 'PLATING_OUTRO') {
      this.platingTimer += dt;
      const plating = this.plating;
      if (plating && plating.tier !== 'empty') {
        while (
          this.platingDropCueIdx < plating.dropCueTimes.length &&
          this.platingTimer >= plating.dropCueTimes[this.platingDropCueIdx]
        ) {
          this.platingDropCueIdx += 1;
          this.events.push({ type: 'plating_drop' });
        }
        if (!this.platingSauceCueEmitted && this.platingTimer >= plating.bowlStartSec) {
          this.platingSauceCueEmitted = true;
          this.events.push({ type: 'plating_sauce_pour' });
        }
      }
      if (this.platingTimer >= this.platingDuration) {
        this.completePlatingOutro();
      }
      return;
    }

    if (this.screen === 'PAUSED' || this.screen === 'GAME_OVER' || this.screen === 'SHOP') {
      return;
    }

    if (this.screen === 'REVIVE_PROMPT') {
      this.reviveTimer -= dt;
      if (this.reviveTimer <= 0) {
        this.reviveTimer = 0;
        this.finalizeGameOver('bomb');
      }
      return;
    }

    // Active PLAYING simulation
    this.elapsedSec += dt;

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    if (this.comboWindowTimer > 0) {
      this.comboWindowTimer -= dt;
      if (this.comboWindowTimer <= 0) {
        this.comboWindowTimer = 0;
        this.flushCombo();
      }
    }

    if (this.frenzyTimer > 0) {
      this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
      this.frenzyBurstCooldown -= dt;
      if (this.frenzyBurstCooldown <= 0 && this.frenzyTimer > 0.6) {
        const burst = generateFrenzySideBurst(this.rng);
        for (let i = 0; i < burst.length; i += 1) {
          this.pendingSpawns.push({ ...burst[i], timer: burst[i].delay });
        }
        this.events.push({ type: 'spawn_whoosh', count: burst.length });
        this.frenzyBurstCooldown = 1.45;
      }
    }

    if (this.kuahTimer > 0) {
      this.kuahTimer = Math.max(0, this.kuahTimer - dt);
    } else {
      this.kuahCooldown -= dt;
      if (this.elapsedSec >= KUAH_MIN_ELAPSED_SEC && this.kuahCooldown <= 0) {
        const kuahActive =
          this.entities.some((ent) => ent.entityId === 'batagor_kuah') ||
          this.pendingSpawns.some((sp) => sp.entityId === 'batagor_kuah');
        if (!kuahActive) {
          const kuahItem = createBatagorKuahSpawn(this.rng);
          this.pendingSpawns.push({ ...kuahItem, timer: kuahItem.delay });
          this.kuahCooldown = KUAH_COOLDOWN_SEC;
        }
      }
    }

    // In Arcade mode, Mode Kuah Hangat pauses the countdown timer!
    if (this.mode === 'arcade' && this.kuahTimer <= 0) {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.finalizeGameOver('time');
        return;
      }
    }

    // Drain delayed wave spawns
    for (let i = this.pendingSpawns.length - 1; i >= 0; i -= 1) {
      const p = this.pendingSpawns[i];
      p.timer -= dt;
      if (p.timer <= 0) {
        this.spawnFromItem(p);
        this.pendingSpawns.splice(i, 1);
      }
    }

    // Schedule next wave (hazard/comedy spawning paused during Frenzy & Kuah Hangat!)
    this.waveCooldown -= dt;
    if (this.waveCooldown <= 0) {
      const isFrenzy = this.frenzyTimer > 0;
      const suppressHazards = isFrenzy || this.kuahTimer > 0;
      const wave = generateWave(this.mode, this.elapsedSec, isFrenzy, this.rng, suppressHazards);
      for (let i = 0; i < wave.length; i += 1) {
        this.pendingSpawns.push({ ...wave[i], timer: wave[i].delay });
      }
      if (wave.length > 0) {
        this.events.push({ type: 'spawn_whoosh', count: wave.length });
      }
      const difficulty = Math.min(1, this.elapsedSec / (this.mode === 'arcade' ? 50 : 75));
      if (isFrenzy) {
        this.waveCooldown = 1.05 + this.rng() * 0.3;
      } else if (this.mode === 'arcade') {
        this.waveCooldown = Math.max(0.85, 1.55 - difficulty * 0.55) + this.rng() * 0.25;
      } else {
        this.waveCooldown = Math.max(1.05, 1.9 - difficulty * 0.65) + this.rng() * 0.35;
      }
    }

    // Warm slow-motion while Mode Kuah Hangat is active
    const entityDt =
      this.kuahTimer > 0 ? dt * (this.mode === 'arcade' ? 0.72 : 0.68) : dt;

    // Advance entities
    let gameEnded = false;
    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const e = this.entities[i];
      e.pulsePhase += entityDt * 6;
      if (e.hitCooldown > 0) {
        e.hitCooldown = Math.max(0, e.hitCooldown - dt);
      }

      if (e.entityId === 'batagor_emas' && !e.sliced) {
        if (!e.hasHovered && e.vy >= -70 && e.y <= 360) {
          e.hasHovered = true;
          e.hoverTimer = GOLDEN_HOVER_SEC;
          e.vx *= 0.14;
          e.vy = -12;
        }
        if (e.hoverTimer > 0) {
          e.hoverTimer -= dt;
          e.x += e.vx * entityDt;
          e.y += Math.sin(e.pulsePhase) * 18 * entityDt;
          e.rotation += e.spin * 0.45 * entityDt;
          if (e.hoverTimer <= 0) {
            e.hoverTimer = 0;
            e.vy = 40;
          }
          continue;
        }
      }

      if (e.entityId === 'pesawat_kertas') {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
        if (e.vy > -180) {
          e.vy += GRAVITY * 0.56 * entityDt;
        } else {
          e.vy += GRAVITY * entityDt;
        }
        e.rotation = Math.atan2(e.vy, e.vx) + 0.35;
      } else if (e.entityId === 'kecoa') {
        e.x += (e.vx + Math.sin(e.pulsePhase * 3.2) * 145) * entityDt;
        e.y += e.vy * entityDt;
        e.vy += GRAVITY * entityDt;
        e.rotation += (e.spin * 0.5 + Math.sin(e.pulsePhase * 4.0) * 1.4) * entityDt;
      } else if (e.entityId === 'cicak') {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
        e.vy += GRAVITY * entityDt;
        e.rotation += (e.spin + Math.sin(e.pulsePhase * 2.8) * 2.2) * entityDt;
      } else {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
        e.vy += GRAVITY * entityDt;
        e.rotation += e.spin * entityDt;
      }

      // Cireng chewy elastic rebound off side margins (once per arc!)
      if (
        e.entityId === 'cireng' &&
        (e.bouncesLeft ?? 0) > 0 &&
        e.enteredPlay &&
        e.y < LOGICAL_HEIGHT - 80
      ) {
        if ((e.x <= PLAY_MIN_X && e.vx < 0) || (e.x >= PLAY_MAX_X && e.vx > 0)) {
          e.x = e.x <= PLAY_MIN_X ? PLAY_MIN_X : PLAY_MAX_X;
          e.vx = -e.vx * 0.92;
          e.vy = Math.min(e.vy, -260);
          e.spin = -e.spin * 1.15;
          e.bouncesLeft = 0;
        }
      }

      if (
        !e.enteredPlay &&
        e.x >= 0 &&
        e.x <= LOGICAL_WIDTH &&
        e.y < LOGICAL_HEIGHT - 12
      ) {
        e.enteredPlay = true;
      }

      // Check bottom exit
      const fellOut = e.y > LOGICAL_HEIGHT + 80 && e.vy > 0;
      const sideOut =
        e.isSideCannon &&
        e.enteredPlay &&
        (e.x < -120 || e.x > LOGICAL_WIDTH + 120);

      if (fellOut || sideOut) {
        if (
          this.mode === 'classic' &&
          !e.sliced &&
          !e.missed &&
          !e.isMini &&
          e.enteredPlay &&
          fellOut &&
          isCoreSnack(e.entityId)
        ) {
          e.missed = true;
          this.lives = Math.max(0, this.lives - 1);
          const missX = Math.max(46, Math.min(LOGICAL_WIDTH - 46, e.x));
          this.events.push({
            type: 'miss',
            x: missX,
            y: LOGICAL_HEIGHT - 60,
            livesLeft: this.lives,
          });
          if (this.lives <= 0) {
            this.finalizeGameOver('lives');
            gameEnded = true;
          }
        }
        this.entities.splice(i, 1);
        if (gameEnded) break;
      } else if (e.sliced && e.entityId !== 'batagor_emas') {
        this.entities.splice(i, 1);
      }
    }
  }

  public sliceSegment(x1: number, y1: number, x2: number, y2: number): number {
    if (this.screen !== 'PLAYING') return 0;

    const sliceAngle = Math.atan2(y2 - y1, x2 - x1);
    let hits = 0;
    let pendingFrenzyHit: { x: number; y: number } | null = null;
    let pendingKuahHit: { x: number; y: number } | null = null;
    const pendingMiniCimols: Array<{ x: number; y: number }> = [];

    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const e = this.entities[i];
      if (!e || e.sliced) continue;
      if (e.entityId === 'batagor_emas' && e.hitCooldown > 0) continue;

      if (!segmentIntersectsCircle(x1, y1, x2, y2, e.x, e.y, e.radius)) {
        continue;
      }

      const def = getEntityDef(e.entityId);

      // Hazards
      if (e.entityId === 'cabai_bomb') {
        if (this.invulnTimer > 0) continue;
        e.sliced = true;
        this.handleCabaiHit(e);
        hits += 1;
        // Stop iterating because handleCabaiHit may change screen or splice shocked entities in-place
        break;
      }

      if (e.entityId === 'batagor_gosong') {
        if (this.invulnTimer > 0) continue;
        e.sliced = true;
        this.score = Math.max(0, this.score - 5);
        this.comboCount = 0;
        this.comboWindowTimer = 0;
        this.events.push({
          type: 'gosong_hit',
          x: e.x,
          y: e.y,
          penalty: 5,
        });
        hits += 1;
        continue;
      }

      if (e.entityId === 'pare_pahit') {
        if (this.invulnTimer > 0) continue;
        e.sliced = true;
        this.score = Math.max(0, this.score - PARE_PENALTY_PTS);
        this.comboCount = 0;
        this.comboWindowTimer = 0;
        const timePenalty =
          this.mode === 'arcade' ? PARE_ARCADE_TIME_PENALTY_SEC : 0;
        if (timePenalty > 0) {
          this.timeRemaining = Math.max(0, this.timeRemaining - timePenalty);
        }
        this.events.push({
          type: 'pare_hit',
          x: e.x,
          y: e.y,
          penalty: PARE_PENALTY_PTS,
          timePenalty,
        });
        hits += 1;
        continue;
      }

      // Non-fatal comedy prank distractors (-3 pts, breaks combo).
      // Everyone 3+: slapstick animals (cicak/kecoa) flee intact & peek on plate rim (never sliced into food!).
      if (isComedyEntity(e.entityId)) {
        if (this.invulnTimer > 0) continue;
        e.sliced = true;
        this.score = Math.max(0, this.score - COMEDY_PENALTY_PTS);
        this.comboCount = 0;
        this.comboWindowTimer = 0;
        this.runComedyCount += 1;
        if (isSlapstickAnimal(e.entityId)) {
          if (this.runRimAnimals.length < 16) {
            this.runRimAnimals.push(e.entityId);
          }
        } else {
          this.runSlicedCount += 1;
          if (this.runSlicedItems.length < MAX_RUN_SLICED_BUFFER) {
            this.runSlicedItems.push(e.entityId);
          }
        }
        this.events.push({
          type: 'comedy_hit',
          entityId: e.entityId,
          x: e.x,
          y: e.y,
          angle: sliceAngle,
          penalty: COMEDY_PENALTY_PTS,
        });
        hits += 1;
        continue;
      }

      // Sliceable snacks & specials
      if (!isSliceableEntity(e.entityId)) continue;

      const isFrenzy = this.frenzyTimer > 0;
      const mult = isFrenzy ? 2 : 1;
      const pts = def.points * mult;
      const coins = def.coins;

      this.score += pts;
      this.runBonusCoins += coins;
      this.runSlicedCount += 1;
      if (this.runSlicedItems.length < MAX_RUN_SLICED_BUFFER) {
        this.runSlicedItems.push(e.entityId);
      }

      if (e.entityId === 'batagor_emas') {
        e.hitCooldown = GOLDEN_HIT_COOLDOWN_SEC;
        e.goldenHits += 1;
        // Bouncy piñata lift on each slash while hovering
        if (e.hoverTimer > 0) {
          e.y = Math.max(150, e.y - 6);
          e.spin = -e.spin * 1.05;
        } else {
          e.vy = Math.min(e.vy, -240);
        }
        this.registerComboHit(e.x, e.y);
        this.events.push({
          type: 'slice',
          entityId: e.entityId,
          x: e.x,
          y: e.y,
          angle: sliceAngle,
          points: pts,
          coins,
          frenzy: isFrenzy,
          goldenHit: true,
        });
        hits += 1;
        continue;
      }

      // Single-slice snack, Jeruk Limau, or Batagor Kuah
      e.sliced = true;
      this.registerComboHit(e.x, e.y);
      this.events.push({
        type: 'slice',
        entityId: e.entityId,
        x: e.x,
        y: e.y,
        angle: sliceAngle,
        points: pts,
        coins,
        frenzy: isFrenzy,
        goldenHit: false,
      });

      if (e.entityId === 'jeruk_limau') {
        pendingFrenzyHit = { x: e.x, y: e.y };
      } else if (e.entityId === 'batagor_kuah') {
        pendingKuahHit = { x: e.x, y: e.y };
      } else if (e.entityId === 'cimol_meletus' && !e.isMini) {
        pendingMiniCimols.push({ x: e.x, y: e.y });
      }

      hits += 1;
    }

    if (pendingFrenzyHit) {
      this.frenzyTimer = FRENZY_DURATION_SEC;
      this.frenzyBurstCooldown = 0.45;
      this.events.push({
        type: 'frenzy_start',
        x: pendingFrenzyHit.x,
        y: pendingFrenzyHit.y,
        duration: FRENZY_DURATION_SEC,
      });
    }

    if (pendingKuahHit) {
      this.kuahTimer = KUAH_DURATION_SEC;
      this.kuahCooldown = KUAH_COOLDOWN_SEC;
      this.clearHazards();
      let healedLife = false;
      let bonusPoints = 0;
      let bonusCoins = 0;
      let pausedTimer = false;
      if (this.mode === 'classic') {
        if (this.lives < CLASSIC_START_LIVES) {
          this.lives += 1;
          healedLife = true;
        } else {
          bonusPoints = KUAH_CLASSIC_BONUS_PTS;
          bonusCoins = KUAH_CLASSIC_BONUS_COINS;
          this.score += bonusPoints;
          this.runBonusCoins += bonusCoins;
        }
      } else {
        pausedTimer = true;
      }
      this.events.push({
        type: 'kuah_start',
        x: pendingKuahHit.x,
        y: pendingKuahHit.y,
        duration: KUAH_DURATION_SEC,
        healedLife,
        bonusPoints,
        bonusCoins,
        pausedTimer,
      });
    }

    // Remove non-golden sliced entities before spawning mini-cimol splits
    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      if (this.entities[i].sliced) {
        this.entities.splice(i, 1);
      }
    }

    // Spawn 2 playful mini cimols per Cimol Meletus AFTER swipe check so same swipe never insta-slices them
    for (let m = 0; m < pendingMiniCimols.length; m += 1) {
      const origin = pendingMiniCimols[m];
      for (const dir of [-1, 1] as const) {
        const mx = Math.max(PLAY_MIN_X, Math.min(PLAY_MAX_X, origin.x + dir * 24));
        const my = Math.max(150, Math.min(LOGICAL_HEIGHT - 160, origin.y - 10));
        this.entities.push({
          uid: this.nextUid++,
          entityId: 'cimol_meletus',
          x: mx,
          y: my,
          vx: dir * (135 + this.rng() * 55),
          vy: -430 - this.rng() * 90,
          radius: 27,
          rotation: this.rng() * Math.PI * 2,
          spin: dir * (4.5 + this.rng() * 2.5),
          sliced: false,
          missed: false,
          enteredPlay: true,
          hitCooldown: 0,
          hoverTimer: 0,
          hasHovered: false,
          goldenHits: 0,
          pulsePhase: this.rng() * Math.PI * 2,
          isSideCannon: false,
          isMini: true,
          bouncesLeft: 0,
        });
      }
      this.events.push({
        type: 'cimol_pop',
        x: origin.x,
        y: origin.y,
        count: 2,
      });
    }

    return hits;
  }

  private registerComboHit(x: number, y: number): void {
    if (this.comboWindowTimer <= 0) {
      this.comboCount = 1;
      this.comboAnchorX = x;
      this.comboAnchorY = y;
    } else {
      this.comboCount += 1;
      this.comboAnchorX = (this.comboAnchorX + x) * 0.5;
      this.comboAnchorY = (this.comboAnchorY + y) * 0.5;
    }
    this.comboWindowTimer = COMBO_WINDOW_SEC;
  }

  private flushCombo(): void {
    if (this.comboCount >= 3) {
      const count = this.comboCount;
      const bonusPoints = count;
      const bonusCoins = count - 1;
      this.score += bonusPoints;
      this.runBonusCoins += bonusCoins;
      this.events.push({
        type: 'combo',
        count,
        tier: getComboTier(count),
        x: Math.max(96, Math.min(LOGICAL_WIDTH - 96, this.comboAnchorX)),
        y: Math.max(175, Math.min(LOGICAL_HEIGHT - 220, this.comboAnchorY)),
        bonusPoints,
        bonusCoins,
      });
    }
    this.comboCount = 0;
  }

  private handleCabaiHit(bomb: ActiveEntity): void {
    this.comboCount = 0;
    this.comboWindowTimer = 0;

    if (this.mode === 'classic') {
      if (!this.reviveUsed) {
        this.screen = 'REVIVE_PROMPT';
        this.reviveTimer = REVIVE_WINDOW_SEC;
        this.clearHazards();
        this.events.push({
          type: 'cabai_hit',
          x: bomb.x,
          y: bomb.y,
          fatal: true,
          penalty: 0,
          reviveOffered: true,
        });
      } else {
        this.lives = 0;
        this.events.push({
          type: 'cabai_hit',
          x: bomb.x,
          y: bomb.y,
          fatal: true,
          penalty: 0,
          reviveOffered: false,
        });
        this.finalizeGameOver('bomb');
      }
      return;
    }

    // Arcade Rush: penalty + shockwave clear nearby entities, never ends run
    this.score = Math.max(0, this.score - 10);
    this.invulnTimer = 0.6;
    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const other = this.entities[i];
      if (other.uid === bomb.uid) continue;
      const dx = other.x - bomb.x;
      const dy = other.y - bomb.y;
      if (dx * dx + dy * dy <= 210 * 210 || getEntityDef(other.entityId).isHazard) {
        this.entities.splice(i, 1);
      }
    }
    this.events.push({
      type: 'cabai_hit',
      x: bomb.x,
      y: bomb.y,
      fatal: false,
      penalty: 10,
      reviveOffered: false,
    });
  }

  private clearHazards(): void {
    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const def = getEntityDef(this.entities[i].entityId);
      if (def.isHazard || def.isComedy) {
        this.entities.splice(i, 1);
      }
    }
    for (let i = this.pendingSpawns.length - 1; i >= 0; i -= 1) {
      const def = getEntityDef(this.pendingSpawns[i].entityId);
      if (def.isHazard || def.isComedy) {
        this.pendingSpawns.splice(i, 1);
      }
    }
  }

  public reviveFromAd(): boolean {
    if (this.screen !== 'REVIVE_PROMPT' || this.reviveUsed) {
      return false;
    }
    this.reviveUsed = true;
    this.lives = Math.max(1, this.lives);
    this.invulnTimer = REVIVE_INVULN_SEC;
    this.reviveTimer = 0;
    this.clearHazards();
    this.screen = 'PLAYING';
    this.waveCooldown = Math.max(this.waveCooldown, 0.75);
    this.events.push({ type: 'revive_success' });
    return true;
  }

  public declineRevive(): void {
    if (this.screen === 'REVIVE_PROMPT') {
      this.lives = 0;
      this.finalizeGameOver('bomb');
    }
  }

  private finalizeGameOver(reason: 'lives' | 'bomb' | 'time' = 'lives'): void {
    if (this.runFinalized) return;
    this.runFinalized = true;
    this.gameOverReason = reason;

    if (this.comboWindowTimer > 0 && this.comboCount >= 3) {
      this.flushCombo();
    }
    this.comboCount = 0;
    this.comboWindowTimer = 0;
    this.frenzyTimer = 0;
    this.kuahTimer = 0;

    const prevBest = this.getBestForMode(this.mode);
    if (this.score > prevBest) {
      this.isNewBest = true;
      if (this.mode === 'arcade') {
        this.save.bestArcade = this.score;
      } else {
        this.save.bestClassic = this.score;
      }
    } else {
      this.isNewBest = false;
    }

    this.runCoinsEarned = Math.floor(this.score / 4) + this.runBonusCoins;
    this.save.coins += this.runCoinsEarned;
    this.save.totalSliced += this.runSlicedCount;
    this.lastRank = getRankForScore(this.score, this.mode);

    // Persist immediately so coins & high scores are never lost if closed mid-outro
    this.events.push({ type: 'save_dirty' });

    // Clear active gameplay entities and stage the Piring Ayam Jago plating outro
    this.entities = [];
    this.pendingSpawns = [];
    this.plateShowcaseMode = false;
    this.plating = this.buildPlatingState(reason);
    this.platingTimer = 0;
    this.platingDuration =
      this.plating.tier === 'empty'
        ? PLATING_OUTRO_EMPTY_SEC
        : this.plating.limeStartSec + 0.82;
    this.platingDropCueIdx = 0;
    this.platingSauceCueEmitted = false;
    this.screen = 'PLATING_OUTRO';
    this.events.push({
      type: 'plating_start',
      tier: this.plating.tier,
      count: this.plating.totalSliced,
    });
  }

  public skipPlatingOutro(): void {
    if (this.screen === 'PLATING_OUTRO') {
      this.platingTimer = this.platingDuration;
      this.completePlatingOutro();
    }
  }

  public togglePlateShowcase(force?: boolean): boolean {
    if (this.screen !== 'GAME_OVER') {
      this.plateShowcaseMode = false;
      return false;
    }
    this.plateShowcaseMode = force !== undefined ? force : !this.plateShowcaseMode;
    return this.plateShowcaseMode;
  }

  public startPlatingPreview(
    sliceCount: number,
    endedByBomb = false,
    comedyCount = 0,
  ): void {
    const safeCount = Math.max(0, Math.min(MAX_PLATED_PIECES, Math.floor(sliceCount)));
    const safeComedy = Math.min(safeCount, Math.max(0, Math.floor(comedyCount)));
    const mix: HalvedEntityId[] = [];
    for (let i = 0; i < safeCount; i += 1) {
      if (i % 19 === 11) {
        mix.push('batagor_emas');
      } else if (i % 13 === 7) {
        mix.push('jeruk_limau');
      } else {
        mix.push(CORE_SNACK_IDS[i % CORE_SNACK_IDS.length]);
      }
    }
    const rimAnimals: SlapstickAnimalId[] = [];
    if (safeComedy > 0 && safeCount > 0) {
      for (let c = 0; c < safeComedy; c += 1) {
        const cid = COMEDY_ENTITY_IDS[c % COMEDY_ENTITY_IDS.length];
        if (isSlapstickAnimal(cid)) {
          if (rimAnimals.length < 16) rimAnimals.push(cid);
        } else {
          const idx = Math.min(
            safeCount - 1,
            Math.floor(((c + 0.5) * safeCount) / safeComedy),
          );
          mix[idx] = cid;
        }
      }
    }
    this.mode = 'arcade';
    this.runSlicedCount = safeCount;
    this.runComedyCount = safeComedy;
    this.runSlicedItems = mix;
    this.runRimAnimals = rimAnimals;
    this.score = Math.max(safeCount, Math.round(safeCount * 1.4));
    this.runCoinsEarned = Math.floor(this.score / 4);
    this.isNewBest = false;
    this.doubleCoinsClaimed = false;
    this.lastRank = getRankForScore(this.score, this.mode);
    this.gameOverReason = endedByBomb ? 'bomb' : 'time';
    this.runFinalized = true;
    this.entities = [];
    this.pendingSpawns = [];
    this.plateShowcaseMode = false;
    this.plating = this.buildPlatingState(endedByBomb ? 'bomb' : 'time');
    this.platingTimer = 0;
    this.platingDuration =
      this.plating.tier === 'empty'
        ? PLATING_OUTRO_EMPTY_SEC
        : this.plating.limeStartSec + 0.82;
    this.platingDropCueIdx = 0;
    this.platingSauceCueEmitted = false;
    this.screen = 'PLATING_OUTRO';
    this.events.push({
      type: 'plating_start',
      tier: this.plating.tier,
      count: this.plating.totalSliced,
    });
  }

  public startComedyDemoWave(): void {
    this.startRun('classic', { skipIntro: true });
    this.score = 30;
    this.entities = [];
    this.pendingSpawns = [];
    this.waveCooldown = 3.2;
    const xs = [85, 160, 235, 310, 385, 455];
    const ys = [470, 390, 320, 440, 360, 460];
    for (let i = 0; i < COMEDY_ENTITY_IDS.length; i += 1) {
      this.spawnEntityForTest({
        entityId: COMEDY_ENTITY_IDS[i],
        x: xs[i],
        y: ys[i],
        vx: (270 - xs[i]) * 0.14,
        vy: -260 - (i % 2) * 35,
        spin: i % 2 === 0 ? 1.4 : -1.4,
      });
    }
  }

  public startV140DemoWave(): void {
    this.startRun('arcade', { skipIntro: true });
    this.score = 40;
    this.entities = [];
    this.pendingSpawns = [];
    this.waveCooldown = 3.6;
    const demoItems: Array<{ id: EntityId; x: number; y: number; vx: number; vy: number }> = [
      { id: 'cireng', x: 82, y: 455, vx: 22, vy: -260 },
      { id: 'gehu_jeletot', x: 162, y: 365, vx: 12, vy: -270 },
      { id: 'odading', x: 245, y: 485, vx: 4, vy: -265 },
      { id: 'bala_bala', x: 330, y: 355, vx: -8, vy: -260 },
      { id: 'cimol_meletus', x: 412, y: 445, vx: -18, vy: -270 },
      { id: 'batagor_kuah', x: 270, y: 275, vx: 0, vy: -225 },
      { id: 'pare_pahit', x: 458, y: 325, vx: -26, vy: -245 },
    ];
    for (let i = 0; i < demoItems.length; i += 1) {
      const it = demoItems[i];
      this.spawnEntityForTest({
        entityId: it.id,
        x: it.x,
        y: it.y,
        vx: it.vx,
        vy: it.vy,
        spin: i % 2 === 0 ? 1.1 : -1.1,
      });
    }
  }

  private completePlatingOutro(): void {
    this.platingTimer = this.platingDuration;
    this.plateShowcaseMode = false;
    this.screen = 'GAME_OVER';
    this.events.push({
      type: 'game_over',
      mode: this.mode,
      score: this.score,
      best: this.getBestForMode(this.mode),
      isNewBest: this.isNewBest,
      rank: this.lastRank,
      coinsEarned: this.runCoinsEarned,
    });
  }

  private buildPlatingState(reason: 'lives' | 'bomb' | 'time'): PlatingState {
    const totalSliced = this.runSlicedCount;
    const comedyCount = this.runComedyCount;
    const endedByBomb = reason === 'bomb';
    const hasLime = this.runSlicedItems.includes('jeruk_limau');
    const hasGolden = this.runSlicedItems.includes('batagor_emas');
    const hasKuah = this.runSlicedItems.includes('batagor_kuah');
    const seed = ((this.score * 31 + totalSliced * 17 + Math.floor(this.elapsedSec * 13)) % 997) + 1;

    if (totalSliced <= 0 && this.runRimAnimals.length === 0) {
      return {
        pieces: [],
        rimGuests: [],
        tier: 'empty',
        totalSliced: 0,
        comedyCount: 0,
        hasLime: false,
        hasGolden: false,
        hasKuah: false,
        endedByBomb,
        seed,
        peakY: 0,
        layerCount: 0,
        heightCm: 0,
        rainEndSec: 0,
        bowlStartSec: 0,
        limeStartSec: 0,
        dropCueTimes: [],
      };
    }

    if (totalSliced <= 0 && this.runRimAnimals.length > 0) {
      const rimGuests = this.buildRimGuests(0, 0.25);
      return {
        pieces: [],
        rimGuests,
        tier: 'empty',
        totalSliced: 0,
        comedyCount,
        hasLime: false,
        hasGolden: false,
        hasKuah: false,
        endedByBomb,
        seed,
        peakY: 0,
        layerCount: 0,
        heightCm: 0,
        rainEndSec: 0.25,
        bowlStartSec: 0.35,
        limeStartSec: 0.65,
        dropCueTimes: [],
      };
    }

    const visualCount = Math.min(totalSliced, MAX_PLATED_PIECES);
    let tier: PortionTier = 'hemat';
    if (totalSliced >= 200) {
      tier = 'gunung';
    } else if (totalSliced >= 50) {
      tier = 'juragan';
    } else if (totalSliced >= 15) {
      tier = 'spesial';
    }

    const sourceItems: HalvedEntityId[] =
      this.runSlicedItems.length > 0
        ? this.runSlicedItems
        : (['batagor_tahu'] as HalvedEntityId[]);

    // Dynamic cascade duration: snappy for small piles, sweeping epic rain for 600-slice mountains
    const rainSpan =
      visualCount <= 12
        ? 0.58
        : Math.min(2.35, 0.58 + Math.sqrt((visualCount - 12) / 588) * 1.77);
    const dropDuration = visualCount > 120 ? 0.18 : 0.24;
    const rainEndSec = 0.10 + rainSpan + dropDuration;
    const bowlStartSec = rainEndSec + 0.04;
    const limeStartSec = bowlStartSec + 0.36;

    const cueCount = Math.min(14, Math.max(2, Math.ceil(visualCount / 4)));
    const cueStart = 0.18;
    const cueEnd = Math.max(0.24, rainEndSec - 0.06);
    const dropCueTimes: number[] = [];
    for (let c = 0; c < cueCount; c += 1) {
      const u = cueCount === 1 ? 0 : c / (cueCount - 1);
      dropCueTimes.push(cueStart + u * (cueEnd - cueStart));
    }

    const pieces: PlatedPiece[] = [];
    let layerCount = 1;
    let peakY = 18;

    if (visualCount <= MOUND_BASE_SLOTS.length) {
      const chosenSlots = MOUND_BASE_SLOTS.slice(0, visualCount).sort((a, b) => a.y - b.y);
      for (let i = 0; i < chosenSlots.length; i += 1) {
        const slot = chosenSlots[i];
        const srcIdx =
          chosenSlots.length === 1
            ? 0
            : Math.min(
                sourceItems.length - 1,
                Math.floor((i * sourceItems.length) / chosenSlots.length),
              );
        const entityId = sourceItems[srcIdx];
        const jitterX = Math.sin(seed * 1.13 + i * 7.31) * 3.8;
        const jitterY = Math.cos(seed * 0.87 + i * 5.19) * 2.5;
        const rotJitter = Math.sin(seed * 2.1 + i * 4.7) * 0.22;
        const targetY = slot.y + jitterY;
        if (targetY < peakY) peakY = targetY;

        const dropDelay =
          chosenSlots.length === 1
            ? 0.10
            : 0.10 + (i / (chosenSlots.length - 1)) * rainSpan;

        pieces.push({
          entityId,
          side: i % 2 === 0 ? 'left' : 'right',
          targetX: slot.x + jitterX,
          targetY,
          rotation: slot.baseRot + rotJitter,
          scale: slot.scale * (isComedyEntity(entityId) ? 1.14 : 1.0),
          dropDelay,
          dropDuration,
          startOffsetX: Math.sin(seed + i * 2.9) * 26,
          layer: 0,
        });
      }
    } else {
      // Split food vs inanimate comedy items so Chaos Mode biases comedy props onto front-facing cone slots!
      const comedyPool: HalvedEntityId[] = [];
      const foodPool: HalvedEntityId[] = [];
      for (let i = 0; i < sourceItems.length; i += 1) {
        const id = sourceItems[i];
        if (isComedyEntity(id)) {
          comedyPool.push(id);
        } else {
          foodPool.push(id);
        }
      }
      const baseFood: HalvedEntityId[] =
        foodPool.length > 0 ? foodPool : sourceItems;

      // True 3D conical Vogel Golden-Angle Spiral mountain packing ALL visualCount pieces 1-to-1!
      const baseRx = Math.min(116, 86 + Math.sqrt(visualCount) * 2.4);
      const baseCap = Math.min(24, Math.max(10, Math.round(baseRx / 5.0)));
      const taperAt = (h: number) => Math.max(0.10, 1 - 0.88 * Math.pow(h, 0.95));
      const rawCapAt = (h: number) =>
        Math.max(1, Math.round(baseCap * Math.pow(taperAt(h), 1.15)));

      let numLayers = 2;
      let layerCounts: number[] = [];
      for (let cand = 2; cand <= 220; cand += 1) {
        const counts: number[] = [];
        let sum = 0;
        for (let L = 0; L < cand; L += 1) {
          const h = L / Math.max(1, cand - 1);
          const cap = rawCapAt(h);
          counts.push(cap);
          sum += cap;
        }
        if (sum >= visualCount) {
          numLayers = cand;
          layerCounts = counts;
          break;
        }
      }

      // Trim excess proportionally from wide lower/mid layers while keeping >= 1 crown piece at apex
      let totalAssigned = layerCounts.reduce((acc, v) => acc + v, 0);
      let cursor = 0;
      while (totalAssigned > visualCount) {
        const idx = cursor % Math.max(1, numLayers - 1);
        if (layerCounts[idx] > 1) {
          layerCounts[idx] -= 1;
          totalAssigned -= 1;
        }
        cursor += 1;
      }

      layerCount = numLayers;
      const layerDy = visualCount >= 200 ? 12.5 : visualCount >= 60 ? 14.0 : 15.5;
      const goldenAngle = 2.3999632;
      let placedIdx = 0;
      const frontSlotIndices: number[] = [];

      for (let L = 0; L < numLayers; L += 1) {
        const k = layerCounts[L];
        if (k <= 0) continue;
        const h = L / Math.max(1, numLayers - 1);
        const taper = taperAt(h);
        const rx = baseRx * taper;
        const ry = Math.max(6, 22 * taper);
        const baseY = 18 - L * layerDy;

        const layerPoints: Array<{
          targetX: number;
          targetY: number;
          rotation: number;
          scale: number;
          startOffsetX: number;
          srcJitter: number;
        }> = [];

        for (let j = 0; j < k; j += 1) {
          const ang = j * goldenAngle + seed * 0.7 + L * 1.13;
          const rad = k === 1 ? 0 : Math.sqrt((j + 0.5) / k);
          const jx = Math.sin(seed * 1.37 + (L * 37 + j) * 5.91) * 3.5;
          const jy = Math.cos(seed * 0.93 + (L * 29 + j) * 4.37) * 2.8;
          const targetX = Math.cos(ang) * rx * rad + jx;
          const targetY = baseY + Math.sin(ang) * ry * rad + jy;
          const rotation = Math.sin(seed * 2.13 + L * 3.1 + j * 4.7) * 0.65;
          const scale =
            visualCount >= 250
              ? 0.80 + ((L + j) % 3) * 0.03
              : 0.86 + ((L + j) % 3) * 0.04;
          const startOffsetX = Math.sin(seed + L * 1.7 + j * 2.9) * 32;

          layerPoints.push({
            targetX,
            targetY,
            rotation,
            scale,
            startOffsetX,
            srcJitter: j,
          });
        }

        // Strict painter's order inside each layer: back (smaller targetY) -> front (larger targetY)
        layerPoints.sort((a, b) => a.targetY - b.targetY);

        for (let j = 0; j < layerPoints.length; j += 1) {
          const pt = layerPoints[j];
          const srcIdx =
            visualCount === 1
              ? 0
              : Math.min(
                  baseFood.length - 1,
                  Math.floor((placedIdx * baseFood.length) / visualCount),
                );
          if (pt.targetY < peakY) peakY = pt.targetY;

          const dropDelay =
            visualCount <= 1
              ? 0.10
              : 0.10 + (placedIdx / (visualCount - 1)) * rainSpan;

          // Largest targetY in each layer faces the camera (foreground of the cone!)
          if (j >= Math.floor(layerPoints.length * 0.55)) {
            frontSlotIndices.push(placedIdx);
          }

          pieces.push({
            entityId: baseFood[srcIdx],
            side: placedIdx % 2 === 0 ? 'left' : 'right',
            targetX: pt.targetX,
            targetY: pt.targetY,
            rotation: pt.rotation,
            scale: pt.scale,
            dropDelay,
            dropDuration,
            startOffsetX: pt.startOffsetX,
            layer: L,
          });
          placedIdx += 1;
        }
      }

      // Bias comedy prank halves onto front-facing slots distributed evenly up the mountain!
      if (comedyPool.length > 0 && foodPool.length > 0) {
        const comedyToPlace = Math.min(comedyPool.length, pieces.length);
        const used = new Set<number>();
        const candidatePool =
          frontSlotIndices.length >= comedyToPlace
            ? frontSlotIndices
            : Array.from({ length: pieces.length }, (_, idx) => idx);
        for (let m = 0; m < comedyToPlace; m += 1) {
          let pickPos = Math.min(
            candidatePool.length - 1,
            Math.floor(((m + 0.5) * candidatePool.length) / comedyToPlace),
          );
          while (used.has(candidatePool[pickPos]) && pickPos < candidatePool.length - 1) {
            pickPos += 1;
          }
          while (used.has(candidatePool[pickPos]) && pickPos > 0) {
            pickPos -= 1;
          }
          const slotIdx = candidatePool[pickPos];
          used.add(slotIdx);
          pieces[slotIdx].entityId = comedyPool[m];
          pieces[slotIdx].scale *= 1.14;
        }
      }
    }

    const heightCm = Math.round(Math.max(4, (26 - peakY) * 0.34));
    const rimGuests = this.buildRimGuests(peakY, rainEndSec);

    return {
      pieces,
      rimGuests,
      tier,
      totalSliced,
      comedyCount,
      hasLime,
      hasGolden,
      hasKuah,
      endedByBomb,
      seed,
      peakY,
      layerCount,
      heightCm,
      rainEndSec,
      bowlStartSec,
      limeStartSec,
      dropCueTimes,
    };
  }

  private buildRimGuests(peakY: number, rainEndSec: number): PlatingRimGuest[] {
    if (this.runRimAnimals.length === 0) return [];
    const guests: PlatingRimGuest[] = [];
    const hasCicak = this.runRimAnimals.includes('cicak');
    const hasKecoa = this.runRimAnimals.includes('kecoa');

    // Place up to 3 lively intact guests strictly outside the stacked batagor mound!
    if (hasCicak) {
      guests.push({
        entityId: 'cicak',
        anchorX: -148,
        anchorY: 16,
        rotation: 0.24,
        scale: 0.92,
        appearSec: Math.max(0.35, rainEndSec * 0.55),
        phase: 0.4,
      });
    }
    if (hasKecoa) {
      guests.push({
        entityId: 'kecoa',
        anchorX: -146,
        anchorY: Math.max(-145, peakY * 0.46),
        rotation: 0.14,
        scale: 0.88,
        appearSec: Math.max(0.45, rainEndSec * 0.65),
        phase: 1.9,
      });
    }
    if (this.runRimAnimals.length >= 3) {
      const thirdId = this.runRimAnimals[2];
      guests.push({
        entityId: thirdId,
        anchorX: 148,
        anchorY: thirdId === 'cicak' ? -24 : Math.max(-135, peakY * 0.42),
        rotation: thirdId === 'cicak' ? -0.26 : -0.16,
        scale: 0.84,
        appearSec: Math.max(0.55, rainEndSec * 0.78),
        phase: 3.1,
      });
    }
    return guests;
  }

  public claimDoubleCoins(): number {
    if (this.screen !== 'GAME_OVER' || this.doubleCoinsClaimed) {
      return 0;
    }
    this.doubleCoinsClaimed = true;
    const bonus = Math.max(0, this.runCoinsEarned);
    if (bonus > 0) {
      this.save.coins += bonus;
      this.events.push({ type: 'save_dirty' });
    }
    return bonus;
  }

  public buyOrEquipBlade(id: BladeId): ShopActionResult {
    const def = BLADE_DEFS[id];
    if (this.save.unlockedBlades.includes(id)) {
      this.save.equippedBlade = id;
      this.events.push({ type: 'save_dirty' });
      return { action: 'equipped', id };
    }
    if (this.save.coins < def.price) {
      return { action: 'insufficient', id };
    }
    this.save.coins -= def.price;
    this.save.unlockedBlades.push(id);
    this.save.equippedBlade = id;
    this.events.push({ type: 'save_dirty' });
    return { action: 'unlocked', id };
  }

  public buyOrEquipBoard(id: BoardId): ShopActionResult {
    const def = BOARD_DEFS[id];
    if (this.save.unlockedBoards.includes(id)) {
      this.save.equippedBoard = id;
      this.events.push({ type: 'save_dirty' });
      return { action: 'equipped', id };
    }
    if (this.save.coins < def.price) {
      return { action: 'insufficient', id };
    }
    this.save.coins -= def.price;
    this.save.unlockedBoards.push(id);
    this.save.equippedBoard = id;
    this.events.push({ type: 'save_dirty' });
    return { action: 'unlocked', id };
  }

  public grantFreeShopCoins(amount = 100): void {
    const safeAmount = Math.max(0, Math.floor(amount));
    if (safeAmount <= 0) return;
    this.save.coins += safeAmount;
    this.events.push({ type: 'save_dirty' });
  }

  public applyRevisitGrant(result: RevisitRewardResult): void {
    if (result.status === 'GRANTED_NOW' && result.coinsGranted > 0) {
      this.save.coins += result.coinsGranted;
      this.events.push({ type: 'save_dirty' });
    }
  }

  public toggleMute(): boolean {
    this.save.muted = !this.save.muted;
    this.events.push({ type: 'save_dirty' });
    return this.save.muted;
  }

  public toggleLocale(): Locale {
    this.save.locale = this.save.locale === 'en' ? 'id' : 'en';
    this.events.push({ type: 'save_dirty' });
    return this.save.locale;
  }

  public resetSave(newSave: SaveData): void {
    this.save = newSave;
    this.goHome();
    this.events.push({ type: 'save_dirty' });
  }
}

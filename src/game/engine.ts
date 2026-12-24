import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type BladeId,
  type BoardId,
  type EntityId,
  type GameMode,
  type GameScreen,
  type Locale,
  type RevisitRewardResult,
  type SaveData,
  type SliceableEntityId,
} from '../types/contracts';
import {
  BLADE_DEFS,
  BOARD_DEFS,
  CORE_SNACK_IDS,
  getEntityDef,
  getRankForScore,
  isCoreSnack,
  isSliceableEntity,
  type RankId,
} from './catalog';
import {
  GRAVITY,
  generateFrenzySideBurst,
  generateWave,
  segmentIntersectsCircle,
  type WaveSpawnItem,
} from './physics';

export type ComboTier = 'mantap' | 'raoseun' | 'lada_pisan' | 'gaskeun';
export type ShopTab = 'blades' | 'boards';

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
      type: 'cabai_hit';
      x: number;
      y: number;
      fatal: boolean;
      penalty: number;
      reviveOffered: boolean;
    }
  | { type: 'gosong_hit'; x: number; y: number; penalty: number }
  | { type: 'miss'; x: number; y: number; livesLeft: number }
  | { type: 'revive_success' }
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
export const GOLDEN_HOVER_SEC = 2.2;
export const GOLDEN_HIT_COOLDOWN_SEC = 0.1;
export const COMBO_WINDOW_SEC = 0.22;
export const REVIVE_INVULN_SEC = 1.5;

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

  public score = 0;
  public lives = CLASSIC_START_LIVES;
  public timeRemaining = ARCADE_DURATION_SEC;
  public elapsedSec = 0;
  public frenzyTimer = 0;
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
  public doubleCoinsClaimed = false;
  public isNewBest = false;
  public lastRank: RankId = 'pemula';
  public gameOverReason: 'lives' | 'bomb' | 'time' = 'lives';
  private runFinalized = false;

  public entities: ActiveEntity[] = [];
  public titleFloaters: TitleFloater[] = [];
  public events: GameEvent[] = [];
  public save: SaveData;

  private pendingSpawns: PendingSpawn[] = [];
  private waveCooldown = 0.65;
  private frenzyBurstCooldown = 0.55;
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

  public startRun(mode: GameMode): void {
    this.mode = mode;
    this.screen = 'PLAYING';
    this.score = 0;
    this.lives = CLASSIC_START_LIVES;
    this.timeRemaining = ARCADE_DURATION_SEC;
    this.elapsedSec = 0;
    this.frenzyTimer = 0;
    this.reviveTimer = 0;
    this.reviveUsed = false;
    this.invulnTimer = 0;
    this.comboCount = 0;
    this.comboWindowTimer = 0;
    this.runBonusCoins = 0;
    this.runCoinsEarned = 0;
    this.runSlicedCount = 0;
    this.doubleCoinsClaimed = false;
    this.isNewBest = false;
    this.lastRank = 'pemula';
    this.gameOverReason = mode === 'arcade' ? 'time' : 'lives';
    this.runFinalized = false;
    this.entities = [];
    this.pendingSpawns = [];
    this.waveCooldown = 0.25;
    this.frenzyBurstCooldown = 0.55;
    this.events = [];

    // Immediately launch an inviting opening volley
    const opener = generateWave(mode, 0, false, this.rng);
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
    this.waveCooldown = mode === 'arcade' ? 1.45 : 1.75;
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
    this.reviveTimer = 0;
    this.comboCount = 0;
    this.comboWindowTimer = 0;
    this.screen = 'TITLE';
  }

  public openShop(fromScreen?: GameScreen): void {
    this.previousScreenBeforeShop = fromScreen ?? (this.screen === 'SHOP' ? 'TITLE' : this.screen);
    if (this.previousScreenBeforeShop === 'PLAYING' || this.previousScreenBeforeShop === 'PAUSED' || this.previousScreenBeforeShop === 'REVIVE_PROMPT') {
      this.previousScreenBeforeShop = 'TITLE';
    }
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

  public spawnEntityForTest(entity: Partial<ActiveEntity> & { entityId: EntityId; x: number; y: number }): ActiveEntity {
    const def = getEntityDef(entity.entityId);
    const created: ActiveEntity = {
      uid: this.nextUid++,
      entityId: entity.entityId,
      x: entity.x,
      y: entity.y,
      vx: entity.vx ?? 0,
      vy: entity.vy ?? 0,
      radius: entity.radius ?? def.radius,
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

    if (this.mode === 'arcade') {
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

    // Schedule next wave
    this.waveCooldown -= dt;
    if (this.waveCooldown <= 0) {
      const isFrenzy = this.frenzyTimer > 0;
      const wave = generateWave(this.mode, this.elapsedSec, isFrenzy, this.rng);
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

    // Advance entities
    let gameEnded = false;
    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const e = this.entities[i];
      e.pulsePhase += dt * 6;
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
          e.x += e.vx * dt;
          e.y += Math.sin(e.pulsePhase) * 18 * dt;
          e.rotation += e.spin * 0.45 * dt;
          if (e.hoverTimer <= 0) {
            e.hoverTimer = 0;
            e.vy = 40;
          }
          continue;
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += GRAVITY * dt;
      e.rotation += e.spin * dt;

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

      // Sliceable snacks & specials
      if (!isSliceableEntity(e.entityId)) continue;

      const isFrenzy = this.frenzyTimer > 0;
      const mult = isFrenzy ? 2 : 1;
      const pts = def.points * mult;
      const coins = def.coins;

      this.score += pts;
      this.runBonusCoins += coins;
      this.runSlicedCount += 1;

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

      // Single-slice snack or Jeruk Limau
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

    // Remove non-golden sliced entities immediately
    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      if (this.entities[i].sliced) {
        this.entities.splice(i, 1);
      }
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
      if (getEntityDef(this.entities[i].entityId).isHazard) {
        this.entities.splice(i, 1);
      }
    }
    for (let i = this.pendingSpawns.length - 1; i >= 0; i -= 1) {
      if (getEntityDef(this.pendingSpawns[i].entityId).isHazard) {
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
    this.screen = 'GAME_OVER';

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

    this.events.push({ type: 'save_dirty' });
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

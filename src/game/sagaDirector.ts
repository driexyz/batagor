import type { SliceableEntityId } from '../types/contracts';
import type { WaveSpawnProfile } from './physics';
import type { SagaBossPhase, SagaStageDef } from './sagaCatalog';

export interface SagaStepResult {
  status: 'ongoing' | 'won' | 'failed';
  failReason?: 'time' | 'hazard' | 'comedy';
  phaseChanged?: number;
}

export class SagaDirector {
  public readonly stage: SagaStageDef;
  public orderCounts: Record<string, number> = {};
  public snacksSliced = 0;
  public combosLanded = 0;
  public platedPieces = 0;
  public hazardHits = 0;
  public comedyHits = 0;
  public bossPhase: 0 | 1 | 2 = 0;
  public bossPhaseTimer = 0;
  public bossPhaseScoreStart = 0;
  public extraHazardAllowance = 0;
  public extraComedyAllowance = 0;
  public goldenBonusSpawned = 0;
  public finishedStatus: 'ongoing' | 'won' | 'failed' = 'ongoing';

  constructor(stage: SagaStageDef) {
    this.stage = stage;
  }

  public getCurrentBossPhase(): SagaBossPhase | null {
    if (!this.stage.isBoss || !this.stage.bossPhases) return null;
    return this.stage.bossPhases[this.bossPhase];
  }

  public getEffectiveMaxHazards(): number {
    return (this.stage.maxHazardsAllowed ?? 99) + this.extraHazardAllowance;
  }

  public getEffectiveMaxComedy(): number {
    return (this.stage.maxComedyAllowed ?? 99) + this.extraComedyAllowance;
  }

  public onSnackSliced(entityId: SliceableEntityId): void {
    if (this.finishedStatus !== 'ongoing') return;
    this.snacksSliced += 1;
    this.platedPieces += 1;
    this.orderCounts[entityId] = (this.orderCounts[entityId] ?? 0) + 1;
  }

  public onCombo(count: number): void {
    if (this.finishedStatus !== 'ongoing') return;
    if (count >= 3) {
      this.combosLanded += 1;
    }
  }

  public onHazardHit(): void {
    if (this.finishedStatus !== 'ongoing') return;
    this.hazardHits += 1;
  }

  public onComedyHit(): void {
    if (this.finishedStatus !== 'ongoing') return;
    this.comedyHits += 1;
  }

  public resetOrderCounts(): void {
    this.orderCounts = {};
  }

  private areOrderTargetsMet(
    targets: readonly { entityId: SliceableEntityId; count: number }[] | undefined,
  ): boolean {
    if (!targets || targets.length === 0) return true;
    for (let i = 0; i < targets.length; i += 1) {
      const entry = targets[i];
      if ((this.orderCounts[entry.entityId] ?? 0) < entry.count) {
        return false;
      }
    }
    return true;
  }

  private getOrderProgressFraction(
    targets: readonly { entityId: SliceableEntityId; count: number }[] | undefined,
  ): number {
    if (!targets || targets.length === 0) return 1;
    let totalNeeded = 0;
    let totalDone = 0;
    for (let i = 0; i < targets.length; i += 1) {
      const t = targets[i];
      totalNeeded += t.count;
      totalDone += Math.min(t.count, this.orderCounts[t.entityId] ?? 0);
    }
    return totalNeeded <= 0 ? 1 : Math.min(1, totalDone / totalNeeded);
  }

  public getProgressFraction(score: number): number {
    const s = this.stage;
    switch (s.archetype) {
      case 'order_target':
        return this.getOrderProgressFraction(s.orderTargets);
      case 'score_rush':
      case 'golden_harvest':
      case 'clean_plate': {
        const target = Math.max(1, s.scoreTarget ?? 1);
        return Math.min(1, score / target);
      }
      case 'zero_hazard': {
        const target = Math.max(1, s.snackTarget ?? 1);
        return Math.min(1, this.snacksSliced / target);
      }
      case 'combo_feast': {
        const target = Math.max(1, s.comboTarget ?? 1);
        return Math.min(1, this.combosLanded / target);
      }
      case 'plate_mountain': {
        const target = Math.max(1, s.plateTarget ?? 1);
        return Math.min(1, this.platedPieces / target);
      }
      case 'tour_boss': {
        const phases = s.bossPhases;
        if (!phases) return 0;
        if (this.bossPhase === 0) {
          return this.getOrderProgressFraction(phases[0].targetOrder) / 3;
        }
        if (this.bossPhase === 1) {
          const dur = Math.max(1, phases[1].durationSec ?? 12);
          return (1 + Math.min(1, this.bossPhaseTimer / dur)) / 3;
        }
        const need = Math.max(1, phases[2].scoreTarget ?? 20);
        return (2 + Math.min(1, (score - this.bossPhaseScoreStart) / need)) / 3;
      }
    }
  }

  public step(dt: number, score: number, timeRemaining: number): SagaStepResult {
    if (this.finishedStatus !== 'ongoing') {
      return { status: this.finishedStatus };
    }

    const s = this.stage;

    // Immediate strike-limit failures
    if (s.archetype === 'zero_hazard' && this.hazardHits > this.getEffectiveMaxHazards()) {
      this.finishedStatus = 'failed';
      return { status: 'failed', failReason: 'hazard' };
    }
    if (s.archetype === 'clean_plate' && this.comedyHits > this.getEffectiveMaxComedy()) {
      this.finishedStatus = 'failed';
      return { status: 'failed', failReason: 'comedy' };
    }

    // Immediate auto-win checks (no waiting around after completing target!)
    let phaseChanged: number | undefined;
    switch (s.archetype) {
      case 'order_target':
        if (this.areOrderTargetsMet(s.orderTargets)) {
          this.finishedStatus = 'won';
          return { status: 'won' };
        }
        break;
      case 'zero_hazard':
        if (this.snacksSliced >= (s.snackTarget ?? 1)) {
          this.finishedStatus = 'won';
          return { status: 'won' };
        }
        break;
      case 'combo_feast':
        if (this.combosLanded >= (s.comboTarget ?? 1)) {
          this.finishedStatus = 'won';
          return { status: 'won' };
        }
        break;
      case 'plate_mountain':
        if (this.platedPieces >= (s.plateTarget ?? 1)) {
          this.finishedStatus = 'won';
          return { status: 'won' };
        }
        break;
      case 'score_rush':
      case 'golden_harvest':
      case 'clean_plate':
        // Let players keep racking up 2★/3★ scores until timer hits 0, winning cleanly if target met!
        break;
      case 'tour_boss': {
        const phases = s.bossPhases;
        if (phases) {
          if (this.bossPhase === 0 && this.areOrderTargetsMet(phases[0].targetOrder)) {
            this.bossPhase = 1;
            this.bossPhaseTimer = 0;
            phaseChanged = 1;
          } else if (this.bossPhase === 1) {
            this.bossPhaseTimer += dt;
            if (this.bossPhaseTimer >= (phases[1].durationSec ?? 12)) {
              this.bossPhase = 2;
              this.bossPhaseScoreStart = score;
              phaseChanged = 2;
            }
          } else if (
            this.bossPhase === 2 &&
            score - this.bossPhaseScoreStart >= (phases[2].scoreTarget ?? 20)
          ) {
            this.finishedStatus = 'won';
            return { status: 'won', phaseChanged };
          }
        }
        break;
      }
    }

    // Time expiry check
    if (s.timeLimitSec > 0 && timeRemaining <= 0) {
      if (
        (s.archetype === 'score_rush' ||
          s.archetype === 'golden_harvest' ||
          s.archetype === 'clean_plate') &&
        score >= (s.scoreTarget ?? 1)
      ) {
        this.finishedStatus = 'won';
        return { status: 'won' };
      }
      this.finishedStatus = 'failed';
      return { status: 'failed', failReason: 'time' };
    }

    return { status: 'ongoing', phaseChanged };
  }

  public canOfferNearMissContinue(score: number, reviveUsed: boolean): boolean {
    if (reviveUsed) return false;
    return this.getProgressFraction(score) >= 0.65;
  }

  public applyContinueRescue(failReason: 'time' | 'hazard' | 'comedy'): {
    addedTimeSec: number;
    extraAllowance: boolean;
  } {
    this.finishedStatus = 'ongoing';
    if (failReason === 'hazard') {
      this.extraHazardAllowance += 1;
      return { addedTimeSec: 0, extraAllowance: true };
    }
    if (failReason === 'comedy') {
      this.extraComedyAllowance += 1;
      return { addedTimeSec: 0, extraAllowance: true };
    }
    return { addedTimeSec: 15, extraAllowance: false };
  }

  public computeStars(won: boolean, score: number, timeRemaining: number): 0 | 1 | 2 | 3 {
    if (!won) return 0;
    const [t1, t2, t3] = this.stage.starThresholds;
    const metric =
      this.stage.starMetric === 'time_left'
        ? Math.max(0, timeRemaining)
        : score;
    if (metric >= t3) return 3;
    if (metric >= t2) return 2;
    if (metric >= t1 || won) return 1;
    return 1;
  }

  public getActiveWaveProfile(isFrenzy: boolean): WaveSpawnProfile {
    const s = this.stage;
    const targetWeights: Partial<Record<SliceableEntityId, number>> = {};

    // Dynamically bias order targets that are still unfinished (55-65% weight!)
    const activeOrders =
      s.archetype === 'order_target'
        ? s.orderTargets
        : s.archetype === 'tour_boss' && this.bossPhase === 0
          ? s.bossPhases?.[0].targetOrder
          : undefined;

    if (activeOrders && activeOrders.length > 0) {
      const remaining = activeOrders.filter(
        (entry) => (this.orderCounts[entry.entityId] ?? 0) < entry.count,
      );
      if (remaining.length > 0) {
        const share = Math.max(0.28, 0.62 / remaining.length);
        for (let i = 0; i < remaining.length; i += 1) {
          targetWeights[remaining[i].entityId] = share;
        }
      }
    }

    const suppressForBossFrenzy = s.archetype === 'tour_boss' && this.bossPhase === 1;
    const isRelief = s.archetype === 'golden_harvest';

    return {
      allowedSnacks: s.allowedSnacks,
      targetWeights: Object.keys(targetWeights).length > 0 ? targetWeights : undefined,
      allowedSpecials: s.allowedSpecials,
      specialChance: isRelief ? 0.52 : s.specialChance,
      goldenChance: isRelief ? 0.85 : s.goldenChance,
      allowedHazards: isFrenzy || suppressForBossFrenzy || isRelief ? [] : s.allowedHazards,
      hazardChance: isFrenzy || suppressForBossFrenzy || isRelief ? 0 : s.hazardChance,
      maxHazards: isFrenzy || suppressForBossFrenzy || isRelief ? 0 : s.maxHazardsPerWave,
      allowedComedy: isFrenzy || suppressForBossFrenzy || isRelief ? [] : s.allowedComedy,
      comedyChance: isFrenzy || suppressForBossFrenzy || isRelief ? 0 : s.comedyChance,
      tightClusterChance: s.tightClusterChance,
      minSnacks: s.minSnacks,
      maxSnacks: s.maxSnacks,
      speedMultiplier: s.speedMultiplier,
      sideCannonChance: suppressForBossFrenzy ? 0.65 : s.sideCannonChance,
    };
  }
}

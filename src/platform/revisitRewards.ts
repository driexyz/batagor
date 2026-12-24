import type {
  PlatformAdapter,
  RevisitClaimState,
  RevisitRewardInfo,
  RevisitRewardResult,
  RevisitRewardScene,
} from '../types/contracts';

export const REVISIT_EDUCATION_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const DEFAULT_REVISIT_COINS = 250;

export interface RevisitEvaluation {
  result: RevisitRewardResult;
  nextClaims: RevisitClaimState;
  shouldReportGranted: boolean;
}

export function normalizeRevisitScene(raw: unknown): RevisitRewardScene | undefined {
  if (raw === 'REVISIT_EDUCATION' || raw === 'ADD_TO_DESKTOP') {
    return raw;
  }
  return undefined;
}

function evaluateRevisitAndClaim(
  info: RevisitRewardInfo,
  claims: RevisitClaimState,
  nowMs: number,
  coinsPerGrant: number = DEFAULT_REVISIT_COINS,
): RevisitEvaluation {
  const nextClaims: RevisitClaimState = { ...claims };

  if (!info.canReceiveReward || !info.rewardScene) {
    return {
      result: {
        status: 'NOT_ELIGIBLE',
        rewardScene: info.rewardScene,
        coinsGranted: 0,
      },
      nextClaims,
      shouldReportGranted: false,
    };
  }

  const scene = normalizeRevisitScene(info.rewardScene);
  if (!scene) {
    return {
      result: {
        status: 'NOT_ELIGIBLE',
        coinsGranted: 0,
      },
      nextClaims,
      shouldReportGranted: false,
    };
  }

  if (scene === 'ADD_TO_DESKTOP') {
    if (typeof claims.ADD_TO_DESKTOP === 'number' && claims.ADD_TO_DESKTOP > 0) {
      return {
        result: {
          status: 'ALREADY_GRANTED',
          rewardScene: 'ADD_TO_DESKTOP',
          coinsGranted: 0,
        },
        nextClaims,
        shouldReportGranted: false,
      };
    }

    nextClaims.ADD_TO_DESKTOP = nowMs;
    return {
      result: {
        status: 'GRANTED_NOW',
        rewardScene: 'ADD_TO_DESKTOP',
        coinsGranted: coinsPerGrant,
      },
      nextClaims,
      shouldReportGranted: true,
    };
  }

  // REVISIT_EDUCATION: eligible once every 14 days
  const lastClaim = claims.REVISIT_EDUCATION;
  if (
    typeof lastClaim === 'number' &&
    lastClaim > 0 &&
    nowMs - lastClaim < REVISIT_EDUCATION_COOLDOWN_MS
  ) {
    return {
      result: {
        status: 'ALREADY_GRANTED',
        rewardScene: 'REVISIT_EDUCATION',
        coinsGranted: 0,
      },
      nextClaims,
      shouldReportGranted: false,
    };
  }

  nextClaims.REVISIT_EDUCATION = nowMs;
  return {
    result: {
      status: 'GRANTED_NOW',
      rewardScene: 'REVISIT_EDUCATION',
      coinsGranted: coinsPerGrant,
    },
    nextClaims,
    shouldReportGranted: true,
  };
}

export class RevisitRewardManager {
  evaluateAndClaim(
    info: RevisitRewardInfo,
    claims: RevisitClaimState,
    nowMs: number,
    coinsPerGrant: number = DEFAULT_REVISIT_COINS,
  ): RevisitEvaluation {
    return evaluateRevisitAndClaim(info, claims, nowMs, coinsPerGrant);
  }
}

export const defaultRevisitRewardManager = new RevisitRewardManager();

const inFlightChecks = new WeakMap<object, Promise<RevisitRewardResult>>();

export async function runRevisitCheck(
  adapter: Pick<PlatformAdapter, 'checkRevisitMissionReward' | 'reportMissionRewardGranted'>,
  getClaims: () => RevisitClaimState,
  saveGrant: (nextClaims: RevisitClaimState, result: RevisitRewardResult) => void | Promise<void>,
  nowMs: number = Date.now(),
  coins: number = DEFAULT_REVISIT_COINS,
): Promise<RevisitRewardResult> {
  const existing = inFlightChecks.get(adapter);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<RevisitRewardResult> => {
    let info: RevisitRewardInfo;
    try {
      info = await adapter.checkRevisitMissionReward();
    } catch {
      return {
        status: 'UNAVAILABLE',
        coinsGranted: 0,
      };
    }

    const evaluation = defaultRevisitRewardManager.evaluateAndClaim(
      info,
      getClaims(),
      nowMs,
      coins,
    );

    if (evaluation.result.status === 'GRANTED_NOW' && evaluation.shouldReportGranted) {
      await saveGrant(evaluation.nextClaims, evaluation.result);
      adapter.reportMissionRewardGranted();
    }

    return evaluation.result;
  })();

  inFlightChecks.set(adapter, task);
  try {
    return await task;
  } finally {
    inFlightChecks.delete(adapter);
  }
}

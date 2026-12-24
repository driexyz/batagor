import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_REVISIT_COINS,
  REVISIT_EDUCATION_COOLDOWN_MS,
  RevisitRewardManager,
  runRevisitCheck,
} from '../src/platform/revisitRewards';
import type { RevisitClaimState, RevisitRewardInfo } from '../src/types/contracts';

const BASE_TIME = Date.UTC(2026, 0, 1, 12, 0, 0);
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

describe('RevisitRewardManager.evaluateAndClaim', () => {
  const manager = new RevisitRewardManager();

  it('grants REVISIT_EDUCATION +250 coins on first claim, denies at 14d - 1ms, and grants again at exact 14d', () => {
    const info: RevisitRewardInfo = {
      canReceiveReward: true,
      rewardScene: 'REVISIT_EDUCATION',
    };

    const first = manager.evaluateAndClaim(info, {}, BASE_TIME);
    expect(first.result).toEqual({
      status: 'GRANTED_NOW',
      rewardScene: 'REVISIT_EDUCATION',
      coinsGranted: DEFAULT_REVISIT_COINS,
    });
    expect(first.shouldReportGranted).toBe(true);
    expect(first.nextClaims.REVISIT_EDUCATION).toBe(BASE_TIME);

    // 14 days minus 1 millisecond -> denied
    const tooEarly = manager.evaluateAndClaim(
      info,
      first.nextClaims,
      BASE_TIME + REVISIT_EDUCATION_COOLDOWN_MS - 1,
    );
    expect(tooEarly.result).toEqual({
      status: 'ALREADY_GRANTED',
      rewardScene: 'REVISIT_EDUCATION',
      coinsGranted: 0,
    });
    expect(tooEarly.shouldReportGranted).toBe(false);
    expect(tooEarly.nextClaims.REVISIT_EDUCATION).toBe(BASE_TIME);

    // Exact 14-day boundary -> granted again
    const eligibleAgainTime = BASE_TIME + REVISIT_EDUCATION_COOLDOWN_MS;
    const second = manager.evaluateAndClaim(info, first.nextClaims, eligibleAgainTime);
    expect(second.result).toEqual({
      status: 'GRANTED_NOW',
      rewardScene: 'REVISIT_EDUCATION',
      coinsGranted: 250,
    });
    expect(second.shouldReportGranted).toBe(true);
    expect(second.nextClaims.REVISIT_EDUCATION).toBe(eligibleAgainTime);
  });

  it('grants ADD_TO_DESKTOP once ever and denies forever even 365 days later', () => {
    const info: RevisitRewardInfo = {
      canReceiveReward: true,
      rewardScene: 'ADD_TO_DESKTOP',
    };

    const first = manager.evaluateAndClaim(info, {}, BASE_TIME);
    expect(first.result).toEqual({
      status: 'GRANTED_NOW',
      rewardScene: 'ADD_TO_DESKTOP',
      coinsGranted: 250,
    });
    expect(first.shouldReportGranted).toBe(true);
    expect(first.nextClaims.ADD_TO_DESKTOP).toBe(BASE_TIME);

    const later = manager.evaluateAndClaim(info, first.nextClaims, BASE_TIME + 365 * ONE_DAY_MS);
    expect(later.result).toEqual({
      status: 'ALREADY_GRANTED',
      rewardScene: 'ADD_TO_DESKTOP',
      coinsGranted: 0,
    });
    expect(later.shouldReportGranted).toBe(false);
    expect(later.nextClaims.ADD_TO_DESKTOP).toBe(BASE_TIME);
  });

  it('tracks REVISIT_EDUCATION and ADD_TO_DESKTOP claim timestamps independently', () => {
    const edu = manager.evaluateAndClaim(
      { canReceiveReward: true, rewardScene: 'REVISIT_EDUCATION' },
      {},
      BASE_TIME,
    );
    const desktop = manager.evaluateAndClaim(
      { canReceiveReward: true, rewardScene: 'ADD_TO_DESKTOP' },
      edu.nextClaims,
      BASE_TIME + 1000,
    );

    expect(desktop.result.status).toBe('GRANTED_NOW');
    expect(desktop.shouldReportGranted).toBe(true);
    expect(desktop.nextClaims.REVISIT_EDUCATION).toBe(BASE_TIME);
    expect(desktop.nextClaims.ADD_TO_DESKTOP).toBe(BASE_TIME + 1000);
  });

  it('returns NOT_ELIGIBLE and never reports when canReceiveReward is false or scene missing/invalid', () => {
    const ineligible = manager.evaluateAndClaim(
      { canReceiveReward: false, rewardScene: 'REVISIT_EDUCATION' },
      {},
      BASE_TIME,
    );
    expect(ineligible.result).toEqual({
      status: 'NOT_ELIGIBLE',
      rewardScene: 'REVISIT_EDUCATION',
      coinsGranted: 0,
    });
    expect(ineligible.shouldReportGranted).toBe(false);

    const missingScene = manager.evaluateAndClaim({ canReceiveReward: true }, {}, BASE_TIME);
    expect(missingScene.result.status).toBe('NOT_ELIGIBLE');
    expect(missingScene.result.coinsGranted).toBe(0);
    expect(missingScene.shouldReportGranted).toBe(false);

    const unknownScene = manager.evaluateAndClaim(
      { canReceiveReward: true, rewardScene: 'UNKNOWN_SCENE' as unknown as 'ADD_TO_DESKTOP' },
      {},
      BASE_TIME,
    );
    expect(unknownScene.result.status).toBe('NOT_ELIGIBLE');
    expect(unknownScene.shouldReportGranted).toBe(false);
  });
});

describe('runRevisitCheck', () => {
  it('persists claims before calling reportMissionRewardGranted() and skips reporting on repeat onShow triggers', async () => {
    let storedClaims: RevisitClaimState = {};
    const callOrder: string[] = [];

    const adapter = {
      checkRevisitMissionReward: vi.fn(async (): Promise<RevisitRewardInfo> => ({
        canReceiveReward: true,
        rewardScene: 'REVISIT_EDUCATION',
      })),
      reportMissionRewardGranted: vi.fn(() => {
        callOrder.push('report');
      }),
    };

    const saveGrant = vi.fn(async (nextClaims: RevisitClaimState) => {
      callOrder.push('save');
      storedClaims = nextClaims;
    });

    // First onShow trigger grants and reports once
    const res1 = await runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME);
    expect(res1.status).toBe('GRANTED_NOW');
    expect(res1.coinsGranted).toBe(250);
    expect(callOrder).toEqual(['save', 'report']);
    expect(adapter.reportMissionRewardGranted).toHaveBeenCalledTimes(1);

    // Repeat onShow triggers inside cooldown never grant or report again
    const res2 = await runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME + 5000);
    const res3 = await runRevisitCheck(
      adapter,
      () => storedClaims,
      saveGrant,
      BASE_TIME + REVISIT_EDUCATION_COOLDOWN_MS - 1,
    );
    expect(res2.status).toBe('ALREADY_GRANTED');
    expect(res3.status).toBe('ALREADY_GRANTED');
    expect(saveGrant).toHaveBeenCalledTimes(1);
    expect(adapter.reportMissionRewardGranted).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent overlapping checks so reportMissionRewardGranted() fires only once', async () => {
    let storedClaims: RevisitClaimState = {};
    let resolveCheck!: (info: RevisitRewardInfo) => void;

    const adapter = {
      checkRevisitMissionReward: vi.fn(
        () =>
          new Promise<RevisitRewardInfo>((resolve) => {
            resolveCheck = resolve;
          }),
      ),
      reportMissionRewardGranted: vi.fn(),
    };

    const saveGrant = vi.fn((nextClaims: RevisitClaimState) => {
      storedClaims = nextClaims;
    });

    const p1 = runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME);
    const p2 = runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME);
    const p3 = runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME);

    resolveCheck({ canReceiveReward: true, rewardScene: 'ADD_TO_DESKTOP' });
    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);

    expect(r1).toEqual(r2);
    expect(r2).toEqual(r3);
    expect(r1.status).toBe('GRANTED_NOW');
    expect(adapter.checkRevisitMissionReward).toHaveBeenCalledTimes(1);
    expect(saveGrant).toHaveBeenCalledTimes(1);
    expect(adapter.reportMissionRewardGranted).toHaveBeenCalledTimes(1);
  });

  it('returns UNAVAILABLE on adapter failure without reporting and clears in-flight guard', async () => {
    const adapter = {
      checkRevisitMissionReward: vi
        .fn<() => Promise<RevisitRewardInfo>>()
        .mockRejectedValueOnce(new Error('network timeout'))
        .mockResolvedValueOnce({ canReceiveReward: true, rewardScene: 'REVISIT_EDUCATION' }),
      reportMissionRewardGranted: vi.fn(),
    };

    let storedClaims: RevisitClaimState = {};
    const saveGrant = vi.fn((nextClaims: RevisitClaimState) => {
      storedClaims = nextClaims;
    });

    const failed = await runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME);
    expect(failed).toEqual({ status: 'UNAVAILABLE', coinsGranted: 0 });
    expect(saveGrant).not.toHaveBeenCalled();
    expect(adapter.reportMissionRewardGranted).not.toHaveBeenCalled();

    // Retry succeeds after in-flight entry was released
    const recovered = await runRevisitCheck(adapter, () => storedClaims, saveGrant, BASE_TIME + 1000);
    expect(recovered.status).toBe('GRANTED_NOW');
    expect(adapter.reportMissionRewardGranted).toHaveBeenCalledTimes(1);
  });
});

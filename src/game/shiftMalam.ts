import type { SliceableEntityId } from '../types/contracts';
import {
  CORE_SNACK_IDS,
  JBR_SNACK_IDS,
  JTG_SNACK_IDS,
  JTM_SNACK_IDS,
} from './catalog';

export const SHIFT_MALAM_CONSTANTS = {
  startTimeSec: 25,
  orderBonusSec: 8,
  vipBonusSec: 10,
  maxTimeSec: 35,
  rescueBonusSec: 12,
  vipInterval: 5,
  baseOrderCoins: 10,
  vipOrderCoins: 24,
  baseTipMultiplier: 1.0,
  tipStepPer2Orders: 0.2,
  maxTipMultiplier: 3.0,
} as const;

export interface ShiftOrderRequirement {
  entityId: SliceableEntityId;
  needed: number;
  done: number;
}

export interface ShiftOrder {
  orderNumber: number;
  isVip: boolean;
  requirements: ShiftOrderRequirement[];
  timeBonusSec: number;
  rewardCoins: number;
}

export function getShiftTipMultiplier(completedOrders: number): number {
  const steps = Math.floor(Math.max(0, completedOrders) / 2);
  return Math.min(
    SHIFT_MALAM_CONSTANTS.maxTipMultiplier,
    Number((SHIFT_MALAM_CONSTANTS.baseTipMultiplier + steps * SHIFT_MALAM_CONSTANTS.tipStepPer2Orders).toFixed(2)),
  );
}

export function isShiftVipOrder(orderNumber: number): boolean {
  return orderNumber > 0 && orderNumber % SHIFT_MALAM_CONSTANTS.vipInterval === 0;
}

export function buildShiftSnackPool(opts: {
  includeJbr?: boolean;
  includeJtg?: boolean;
  includeJtm?: boolean;
}): SliceableEntityId[] {
  const pool: SliceableEntityId[] = [...CORE_SNACK_IDS];
  if (opts.includeJbr) pool.push(...JBR_SNACK_IDS);
  if (opts.includeJtg) pool.push(...JTG_SNACK_IDS);
  if (opts.includeJtm) pool.push(...JTM_SNACK_IDS);
  return pool;
}

export function createShiftOrder(
  orderNumber: number,
  pool: readonly SliceableEntityId[],
  rng: () => number = Math.random,
): ShiftOrder {
  const safePool = pool.length >= 2 ? pool : CORE_SNACK_IDS;
  const isVip = isShiftVipOrder(orderNumber);
  const slotCount = isVip ? 3 : orderNumber <= 2 ? 2 : rng() < 0.45 ? 3 : 2;
  const picked: SliceableEntityId[] = [];

  for (let i = 0; i < 24 && picked.length < Math.min(slotCount, safePool.length); i += 1) {
    const candidate = safePool[Math.floor(rng() * safePool.length)];
    if (!picked.includes(candidate)) {
      picked.push(candidate);
    }
  }

  const baseQty = orderNumber <= 3 ? 1 : Math.min(4, 1 + Math.floor((orderNumber - 1) / 4));
  const requirements: ShiftOrderRequirement[] = picked.map((entityId, idx) => ({
    entityId,
    needed: isVip ? Math.min(4, baseQty + (idx === 0 ? 1 : 0)) : baseQty,
    done: 0,
  }));

  const tipMult = getShiftTipMultiplier(orderNumber - 1);
  const baseCoins = isVip
    ? SHIFT_MALAM_CONSTANTS.vipOrderCoins
    : SHIFT_MALAM_CONSTANTS.baseOrderCoins;

  return {
    orderNumber,
    isVip,
    requirements,
    timeBonusSec: isVip
      ? SHIFT_MALAM_CONSTANTS.vipBonusSec
      : SHIFT_MALAM_CONSTANTS.orderBonusSec,
    rewardCoins: Math.round(baseCoins * tipMult),
  };
}

export function applySliceToShiftOrder(
  order: ShiftOrder,
  entityId: SliceableEntityId,
): { matched: boolean; completed: boolean } {
  let matched = false;
  for (let i = 0; i < order.requirements.length; i += 1) {
    const req = order.requirements[i];
    if (req.entityId === entityId && req.done < req.needed) {
      req.done += 1;
      matched = true;
      break;
    }
  }
  const completed = order.requirements.every((r) => r.done >= r.needed);
  return { matched, completed };
}

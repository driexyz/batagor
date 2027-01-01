import type { GameMode } from '../types/contracts';

export type ChallengeMode = Exclude<GameMode, 'saga'>; // 'classic' | 'arcade' | 'shift'

export interface ChallengePayload {
  mode: ChallengeMode;
  target: number; // 0..16383
  seed: number; // 0..255
}

// Crockford Base32 alphabet (32 unambiguous characters)
export const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CHAR_TO_VAL: Record<string, number> = {};
for (let i = 0; i < CROCKFORD_ALPHABET.length; i += 1) {
  CHAR_TO_VAL[CROCKFORD_ALPHABET[i]] = i;
}

const MODE_TO_CODE: Record<ChallengeMode, number> = {
  classic: 0,
  arcade: 1,
  shift: 2,
};

const CODE_TO_MODE: Record<number, ChallengeMode> = {
  0: 'classic',
  1: 'arcade',
  2: 'shift',
};

function computeChecksum(payload24: number): number {
  let h = (payload24 ^ 0x5a3c9e) >>> 0;
  h = Math.imul(h ^ (h >>> 11), 0x45d9f3b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return h & 0x3f; // 6-bit checksum
}

export function normalizeChallengeInput(raw: string): string {
  const upper = raw.toUpperCase().replace(/[^0-9A-Z]/g, '');
  let out = '';
  for (let i = 0; i < upper.length && out.length < 6; i += 1) {
    let ch = upper[i];
    if (ch === 'O') ch = '0';
    else if (ch === 'I' || ch === 'L') ch = '1';
    if (ch in CHAR_TO_VAL) {
      out += ch;
    }
  }
  return out;
}

export function formatChallengeCode(raw: string): string {
  const norm = normalizeChallengeInput(raw);
  if (norm.length <= 3) return norm;
  return `${norm.slice(0, 3)}-${norm.slice(3, 6)}`;
}

export function isValidChallengeChar(ch: string): boolean {
  const up = ch.toUpperCase();
  return up in CHAR_TO_VAL;
}

export function encodeChallengeCode(payload: ChallengePayload): string {
  const modeBits = MODE_TO_CODE[payload.mode] & 0x03;
  const targetBits = Math.max(0, Math.min(16383, Math.floor(payload.target))) & 0x3fff;
  const seedBits = Math.max(0, Math.min(255, Math.floor(payload.seed))) & 0xff;
  // 24 bits: [mode:2][target:14][seed:8]
  const payload24 = ((modeBits << 22) | (targetBits << 8) | seedBits) >>> 0;
  const checksum6 = computeChecksum(payload24);
  const packed30 = ((payload24 * 64) + checksum6) >>> 0;

  let chars = '';
  for (let shift = 25; shift >= 0; shift -= 5) {
    const idx = Math.floor(packed30 / Math.pow(2, shift)) & 0x1f;
    chars += CROCKFORD_ALPHABET[idx];
  }
  return `${chars.slice(0, 3)}-${chars.slice(3, 6)}`;
}

export function decodeChallengeCode(raw: string): ChallengePayload | null {
  const norm = normalizeChallengeInput(raw);
  if (norm.length !== 6) return null;

  let packed30 = 0;
  for (let i = 0; i < 6; i += 1) {
    const v = CHAR_TO_VAL[norm[i]];
    if (v === undefined) return null;
    packed30 = packed30 * 32 + v;
  }

  const checksum6 = packed30 & 0x3f;
  const payload24 = Math.floor(packed30 / 64) >>> 0;
  if (computeChecksum(payload24) !== checksum6) return null;

  const modeCode = (payload24 >>> 22) & 0x03;
  const mode = CODE_TO_MODE[modeCode];
  if (!mode) return null;

  const target = (payload24 >>> 8) & 0x3fff;
  const seed = payload24 & 0xff;
  if (target <= 0) return null;

  return { mode, target, seed };
}

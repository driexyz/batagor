import type {
  BladeId,
  BoardId,
  ComedyEntityId,
  EntityId,
  GameMode,
  HalvedEntityId,
  SlapstickAnimalId,
  SliceableEntityId,
  SlicedComedyEntityId,
} from '../types/contracts';

export type SauceStyle =
  | 'peanut'
  | 'kecap'
  | 'lime'
  | 'gold'
  | 'chili'
  | 'smoke'
  | 'comedy_egg'
  | 'comedy_paper'
  | 'comedy_metal'
  | 'comedy_pop';

export interface EntityDef {
  id: EntityId;
  radius: number;
  spriteScale: number;
  points: number;
  coins: number;
  isHazard: boolean;
  isSpecial: boolean;
  isComedy: boolean;
  splashPrimary: string;
  splashSecondary: string;
  sauceStyle: SauceStyle;
  fallbackFill: string;
  fallbackAccent: string;
}

export type BladeTrailStyle = 'steel' | 'bamboo' | 'flame' | 'dragon';

export interface BladeDef {
  id: BladeId;
  price: number;
  coreColor: string;
  glowColor: string;
  sparkColor: string;
  accentColor: string;
  trailStyle: BladeTrailStyle;
  trailWidth: number;
}

export interface BoardDef {
  id: BoardId;
  price: number;
  overlayColor: string;
  accentColor: string;
  fallbackTop: string;
  fallbackBottom: string;
  plankLineColor: string;
}

export type RankId = 'pemula' | 'tukang' | 'juragan' | 'master';

export const CORE_SNACK_IDS: readonly SliceableEntityId[] = [
  'batagor_tahu',
  'siomay_goreng',
  'pangsit_goreng',
  'telur_batagor',
  'kentang_goreng',
];

export const SLICEABLE_ENTITY_IDS: readonly SliceableEntityId[] = [
  'batagor_tahu',
  'siomay_goreng',
  'pangsit_goreng',
  'telur_batagor',
  'kentang_goreng',
  'jeruk_limau',
  'batagor_emas',
];

export const SLAPSTICK_ANIMAL_IDS: readonly SlapstickAnimalId[] = [
  'cicak',
  'kecoa',
];

export const SLICED_COMEDY_ENTITY_IDS: readonly SlicedComedyEntityId[] = [
  'pesawat_kertas',
  'garpu_somay',
  'telor_mentah',
  'sendal_jepit',
];

export const COMEDY_ENTITY_IDS: readonly ComedyEntityId[] = [
  ...SLAPSTICK_ANIMAL_IDS,
  ...SLICED_COMEDY_ENTITY_IDS,
];

export const HALVED_ENTITY_IDS: readonly HalvedEntityId[] = [
  ...SLICEABLE_ENTITY_IDS,
  ...SLICED_COMEDY_ENTITY_IDS,
];

export const ENTITY_IDS: readonly EntityId[] = [
  ...SLICEABLE_ENTITY_IDS,
  'cabai_bomb',
  'batagor_gosong',
  ...COMEDY_ENTITY_IDS,
];

export const ENTITY_DEFS: Record<EntityId, EntityDef> = {
  batagor_tahu: {
    id: 'batagor_tahu',
    radius: 44,
    spriteScale: 2.38,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#C8823B',
    splashSecondary: '#4D2612',
    sauceStyle: 'peanut',
    fallbackFill: '#E59F47',
    fallbackAccent: '#FFF3D1',
  },
  siomay_goreng: {
    id: 'siomay_goreng',
    radius: 42,
    spriteScale: 2.34,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#C8823B',
    splashSecondary: '#E7B26B',
    sauceStyle: 'peanut',
    fallbackFill: '#D98E3F',
    fallbackAccent: '#FDE8C4',
  },
  pangsit_goreng: {
    id: 'pangsit_goreng',
    radius: 44,
    spriteScale: 2.42,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#D49547',
    splashSecondary: '#4D2612',
    sauceStyle: 'kecap',
    fallbackFill: '#F2B84B',
    fallbackAccent: '#FFF2B8',
  },
  telur_batagor: {
    id: 'telur_batagor',
    radius: 40,
    spriteScale: 2.32,
    points: 2,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#F6C84C',
    splashSecondary: '#C8823B',
    sauceStyle: 'peanut',
    fallbackFill: '#F7EBD5',
    fallbackAccent: '#FFB703',
  },
  kentang_goreng: {
    id: 'kentang_goreng',
    radius: 39,
    spriteScale: 2.3,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#C8823B',
    splashSecondary: '#E59F3D',
    sauceStyle: 'peanut',
    fallbackFill: '#E7B45E',
    fallbackAccent: '#FFF1CA',
  },
  jeruk_limau: {
    id: 'jeruk_limau',
    radius: 38,
    spriteScale: 2.28,
    points: 2,
    coins: 1,
    isHazard: false,
    isSpecial: true,
    isComedy: false,
    splashPrimary: '#7FD83B',
    splashSecondary: '#D8F878',
    sauceStyle: 'lime',
    fallbackFill: '#6CCF2D',
    fallbackAccent: '#D9FF7A',
  },
  batagor_emas: {
    id: 'batagor_emas',
    radius: 48,
    spriteScale: 2.46,
    points: 3,
    coins: 2,
    isHazard: false,
    isSpecial: true,
    isComedy: false,
    splashPrimary: '#FFD43B',
    splashSecondary: '#FFF3A3',
    sauceStyle: 'gold',
    fallbackFill: '#FFC926',
    fallbackAccent: '#FFF8C7',
  },
  cabai_bomb: {
    id: 'cabai_bomb',
    radius: 38,
    spriteScale: 2.32,
    points: 0,
    coins: 0,
    isHazard: true,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#E63946',
    splashSecondary: '#FF9F1C',
    sauceStyle: 'chili',
    fallbackFill: '#E63946',
    fallbackAccent: '#FFBE0B',
  },
  batagor_gosong: {
    id: 'batagor_gosong',
    radius: 40,
    spriteScale: 2.32,
    points: 0,
    coins: 0,
    isHazard: true,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#3A3535',
    splashSecondary: '#6F6868',
    sauceStyle: 'smoke',
    fallbackFill: '#3A3535',
    fallbackAccent: '#7C7272',
  },
  cicak: {
    id: 'cicak',
    radius: 38,
    spriteScale: 2.42,
    points: 0,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: true,
    splashPrimary: '#A3E635',
    splashSecondary: '#FEF08A',
    sauceStyle: 'comedy_pop',
    fallbackFill: '#DCECC6',
    fallbackAccent: '#84CC16',
  },
  kecoa: {
    id: 'kecoa',
    radius: 39,
    spriteScale: 2.44,
    points: 0,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: true,
    splashPrimary: '#F59E0B',
    splashSecondary: '#FEF08A',
    sauceStyle: 'comedy_pop',
    fallbackFill: '#7C3A16',
    fallbackAccent: '#FBBF24',
  },
  pesawat_kertas: {
    id: 'pesawat_kertas',
    radius: 40,
    spriteScale: 2.44,
    points: 0,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: true,
    splashPrimary: '#E0F2FE',
    splashSecondary: '#60A5FA',
    sauceStyle: 'comedy_paper',
    fallbackFill: '#F8FAFC',
    fallbackAccent: '#93C5FD',
  },
  garpu_somay: {
    id: 'garpu_somay',
    radius: 37,
    spriteScale: 2.42,
    points: 0,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: true,
    splashPrimary: '#E2E8F0',
    splashSecondary: '#38BDF8',
    sauceStyle: 'comedy_metal',
    fallbackFill: '#CBD5E1',
    fallbackAccent: '#F8FAFC',
  },
  telor_mentah: {
    id: 'telor_mentah',
    radius: 38,
    spriteScale: 2.34,
    points: 0,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: true,
    splashPrimary: '#FACC15',
    splashSecondary: '#FFFBEB',
    sauceStyle: 'comedy_egg',
    fallbackFill: '#C2743B',
    fallbackAccent: '#FACC15',
  },
  sendal_jepit: {
    id: 'sendal_jepit',
    radius: 40,
    spriteScale: 2.42,
    points: 0,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: true,
    splashPrimary: '#38BDF8',
    splashSecondary: '#F8FAFC',
    sauceStyle: 'comedy_pop',
    fallbackFill: '#F8FAFC',
    fallbackAccent: '#0EA5E9',
  },
};

export const BLADE_LIST: readonly BladeDef[] = [
  {
    id: 'pisau_dapur',
    price: 0,
    coreColor: '#FFFFFF',
    glowColor: '#A9CBE6',
    sparkColor: '#EBF6FF',
    accentColor: '#76A6CC',
    trailStyle: 'steel',
    trailWidth: 11,
  },
  {
    id: 'golok_sunda',
    price: 150,
    coreColor: '#EEFFF1',
    glowColor: '#22C579',
    sparkColor: '#8DF7B7',
    accentColor: '#0E7F4B',
    trailStyle: 'bamboo',
    trailWidth: 14,
  },
  {
    id: 'sodet_wajan',
    price: 300,
    coreColor: '#FFF7C9',
    glowColor: '#FF7014',
    sparkColor: '#FFD13B',
    accentColor: '#CC3300',
    trailStyle: 'flame',
    trailWidth: 16,
  },
  {
    id: 'sumpit_emas',
    price: 500,
    coreColor: '#FFFDF0',
    glowColor: '#FFD43B',
    sparkColor: '#FF9F00',
    accentColor: '#FFE875',
    trailStyle: 'dragon',
    trailWidth: 17,
  },
];

export const BLADE_DEFS: Record<BladeId, BladeDef> = {
  pisau_dapur: BLADE_LIST[0],
  golok_sunda: BLADE_LIST[1],
  sodet_wajan: BLADE_LIST[2],
  sumpit_emas: BLADE_LIST[3],
};

export const BOARD_LIST: readonly BoardDef[] = [
  {
    id: 'gerobak_klasik',
    price: 0,
    overlayColor: 'rgba(42, 22, 10, 0.24)',
    accentColor: '#F6A93B',
    fallbackTop: '#8C5730',
    fallbackBottom: '#593319',
    plankLineColor: 'rgba(54, 28, 12, 0.45)',
  },
  {
    id: 'braga_night',
    price: 250,
    overlayColor: 'rgba(18, 14, 38, 0.30)',
    accentColor: '#FF9654',
    fallbackTop: '#2E264D',
    fallbackBottom: '#161229',
    plankLineColor: 'rgba(255, 168, 107, 0.16)',
  },
  {
    id: 'alunalun_festival',
    price: 450,
    overlayColor: 'rgba(14, 36, 26, 0.24)',
    accentColor: '#4EE39F',
    fallbackTop: '#25614A',
    fallbackBottom: '#14382A',
    plankLineColor: 'rgba(255, 224, 130, 0.18)',
  },
  {
    id: 'gedung_sate',
    price: 600,
    overlayColor: 'rgba(32, 20, 8, 0.24)',
    accentColor: '#FFD15C',
    fallbackTop: '#5E3A1E',
    fallbackBottom: '#2B180B',
    plankLineColor: 'rgba(255, 214, 112, 0.16)',
  },
];

export const BOARD_DEFS: Record<BoardId, BoardDef> = {
  gerobak_klasik: BOARD_LIST[0],
  braga_night: BOARD_LIST[1],
  alunalun_festival: BOARD_LIST[2],
  gedung_sate: BOARD_LIST[3],
};

export function isSliceableEntity(id: EntityId): id is SliceableEntityId {
  const def = ENTITY_DEFS[id];
  return !def.isHazard && !def.isComedy;
}

export function isComedyEntity(id: EntityId): id is ComedyEntityId {
  return ENTITY_DEFS[id].isComedy;
}

export function isSlapstickAnimal(id: EntityId): id is SlapstickAnimalId {
  return id === 'cicak' || id === 'kecoa';
}

export function isCoreSnack(id: EntityId): boolean {
  return (
    id === 'batagor_tahu' ||
    id === 'siomay_goreng' ||
    id === 'pangsit_goreng' ||
    id === 'telur_batagor' ||
    id === 'kentang_goreng'
  );
}

export function getEntityDef(id: EntityId): EntityDef {
  return ENTITY_DEFS[id];
}

export function getBladeDef(id: BladeId): BladeDef {
  return BLADE_DEFS[id];
}

export function getBoardDef(id: BoardId): BoardDef {
  return BOARD_DEFS[id];
}

export function getRankForScore(score: number, mode: GameMode): RankId {
  if (mode === 'arcade') {
    if (score >= 150) return 'master';
    if (score >= 85) return 'juragan';
    if (score >= 35) return 'tukang';
    return 'pemula';
  }
  if (score >= 120) return 'master';
  if (score >= 65) return 'juragan';
  if (score >= 25) return 'tukang';
  return 'pemula';
}

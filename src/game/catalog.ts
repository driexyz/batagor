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
  | 'broth'
  | 'spicy'
  | 'bitter'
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

export type BladeTrailStyle =
  | 'steel'
  | 'bamboo'
  | 'flame'
  | 'dragon'
  | 'scissor'
  | 'tropical'
  | 'kujang'
  | 'wayang'
  | 'suroboyo';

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
  'cireng',
  'gehu_jeletot',
  'odading',
  'bala_bala',
  'cimol_meletus',
];

export const JBR_SNACK_IDS: readonly SliceableEntityId[] = [
  'nanas_madu',
  'udang_pesisir',
  'kerupuk_seblak',
  'kupat_tahu',
];

export const JTG_SNACK_IDS: readonly SliceableEntityId[] = [
  'lumpia_semarang',
  'bakpia_pathok',
  'tempe_mendoan',
  'sosis_solo',
];

export const JTM_SNACK_IDS: readonly SliceableEntityId[] = [
  'ote_ote',
  'sempol_malang',
  'tahu_walik',
  'brem_madiun',
];

export const ALL_SNACK_IDS: readonly SliceableEntityId[] = [
  ...CORE_SNACK_IDS,
  ...JBR_SNACK_IDS,
  ...JTG_SNACK_IDS,
  ...JTM_SNACK_IDS,
];

export const SLICEABLE_ENTITY_IDS: readonly SliceableEntityId[] = [
  ...ALL_SNACK_IDS,
  'jeruk_limau',
  'batagor_emas',
  'batagor_kuah',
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
  'pare_pahit',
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
  cireng: {
    id: 'cireng',
    radius: 41,
    spriteScale: 2.38,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#F5D08A',
    splashSecondary: '#DC2626',
    sauceStyle: 'peanut',
    fallbackFill: '#F7EFE0',
    fallbackAccent: '#D9532F',
  },
  gehu_jeletot: {
    id: 'gehu_jeletot',
    radius: 42,
    spriteScale: 2.4,
    points: 2,
    coins: 2,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#FF7B00',
    splashSecondary: '#EF4444',
    sauceStyle: 'spicy',
    fallbackFill: '#E09236',
    fallbackAccent: '#EF4444',
  },
  odading: {
    id: 'odading',
    radius: 43,
    spriteScale: 2.38,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#D9933B',
    splashSecondary: '#FFF0C2',
    sauceStyle: 'peanut',
    fallbackFill: '#D98E3A',
    fallbackAccent: '#FDE8B8',
  },
  bala_bala: {
    id: 'bala_bala',
    radius: 43,
    spriteScale: 2.42,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#E09F3E',
    splashSecondary: '#65A30D',
    sauceStyle: 'peanut',
    fallbackFill: '#E09F3E',
    fallbackAccent: '#65A30D',
  },
  cimol_meletus: {
    id: 'cimol_meletus',
    radius: 40,
    spriteScale: 2.38,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#FEF3C7',
    splashSecondary: '#F59E0B',
    sauceStyle: 'peanut',
    fallbackFill: '#FCEFD4',
    fallbackAccent: '#F59E0B',
  },
  batagor_kuah: {
    id: 'batagor_kuah',
    radius: 46,
    spriteScale: 2.44,
    points: 2,
    coins: 1,
    isHazard: false,
    isSpecial: true,
    isComedy: false,
    splashPrimary: '#FEF3C7',
    splashSecondary: '#4ADE80',
    sauceStyle: 'broth',
    fallbackFill: '#FFFBEB',
    fallbackAccent: '#FB923C',
  },
  nanas_madu: {
    id: 'nanas_madu',
    radius: 42,
    spriteScale: 2.38,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#FACC15',
    splashSecondary: '#84CC16',
    sauceStyle: 'gold',
    fallbackFill: '#FCD34D',
    fallbackAccent: '#65A30D',
  },
  udang_pesisir: {
    id: 'udang_pesisir',
    radius: 42,
    spriteScale: 2.4,
    points: 2,
    coins: 1,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#FB923C',
    splashSecondary: '#FED7AA',
    sauceStyle: 'kecap',
    fallbackFill: '#F59E0B',
    fallbackAccent: '#FB7185',
  },
  kerupuk_seblak: {
    id: 'kerupuk_seblak',
    radius: 44,
    spriteScale: 2.42,
    points: 2,
    coins: 1,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#F97316',
    splashSecondary: '#EF4444',
    sauceStyle: 'spicy',
    fallbackFill: '#FDE68A',
    fallbackAccent: '#EA580C',
  },
  kupat_tahu: {
    id: 'kupat_tahu',
    radius: 44,
    spriteScale: 2.4,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#C8823B',
    splashSecondary: '#86EFAC',
    sauceStyle: 'peanut',
    fallbackFill: '#D9F99D',
    fallbackAccent: '#B45309',
  },
  lumpia_semarang: {
    id: 'lumpia_semarang',
    radius: 43,
    spriteScale: 2.42,
    points: 2,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#D98E3F',
    splashSecondary: '#DC2626',
    sauceStyle: 'kecap',
    fallbackFill: '#D98E3F',
    fallbackAccent: '#B91C1C',
  },
  bakpia_pathok: {
    id: 'bakpia_pathok',
    radius: 42,
    spriteScale: 2.38,
    points: 1,
    coins: 2,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#A3B86C',
    splashSecondary: '#FDE68A',
    sauceStyle: 'gold',
    fallbackFill: '#EAB676',
    fallbackAccent: '#84CC16',
  },
  tempe_mendoan: {
    id: 'tempe_mendoan',
    radius: 45,
    spriteScale: 2.44,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#EAB308',
    splashSecondary: '#65A30D',
    sauceStyle: 'kecap',
    fallbackFill: '#E2BA65',
    fallbackAccent: '#65A30D',
  },
  sosis_solo: {
    id: 'sosis_solo',
    radius: 42,
    spriteScale: 2.4,
    points: 1,
    coins: 1,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#F5B041',
    splashSecondary: '#FEF08A',
    sauceStyle: 'peanut',
    fallbackFill: '#F4C46A',
    fallbackAccent: '#9A3412',
  },
  ote_ote: {
    id: 'ote_ote',
    radius: 43,
    spriteScale: 2.42,
    points: 1,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#FB923C',
    splashSecondary: '#FED7AA',
    sauceStyle: 'spicy',
    fallbackFill: '#E59F47',
    fallbackAccent: '#FB7185',
  },
  sempol_malang: {
    id: 'sempol_malang',
    radius: 40,
    spriteScale: 2.44,
    points: 2,
    coins: 0,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#EA580C',
    splashSecondary: '#FDE047',
    sauceStyle: 'spicy',
    fallbackFill: '#D97706',
    fallbackAccent: '#EF4444',
  },
  tahu_walik: {
    id: 'tahu_walik',
    radius: 43,
    spriteScale: 2.42,
    points: 1,
    coins: 1,
    isHazard: false,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#F59E0B',
    splashSecondary: '#DC2626',
    sauceStyle: 'spicy',
    fallbackFill: '#D98E3F',
    fallbackAccent: '#EF4444',
  },
  brem_madiun: {
    id: 'brem_madiun',
    radius: 41,
    spriteScale: 2.36,
    points: 2,
    coins: 1,
    isHazard: false,
    isSpecial: true,
    isComedy: false,
    splashPrimary: '#BAE6FD',
    splashSecondary: '#FEF3C7',
    sauceStyle: 'lime',
    fallbackFill: '#F5EFE0',
    fallbackAccent: '#38BDF8',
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
  pare_pahit: {
    id: 'pare_pahit',
    radius: 40,
    spriteScale: 2.38,
    points: 0,
    coins: 0,
    isHazard: true,
    isSpecial: false,
    isComedy: false,
    splashPrimary: '#3F6212',
    splashSecondary: '#84CC16',
    sauceStyle: 'bitter',
    fallbackFill: '#4D7C0F',
    fallbackAccent: '#A3E635',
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
  {
    id: 'gunting_gerobak',
    price: 650,
    coreColor: '#FFFFFF',
    glowColor: '#CBD5E1',
    sparkColor: '#FFD43B',
    accentColor: '#94A3B8',
    trailStyle: 'scissor',
    trailWidth: 16,
  },
  {
    id: 'pisau_nanas',
    price: 750,
    coreColor: '#FFFBEB',
    glowColor: '#FACC15',
    sparkColor: '#84CC16',
    accentColor: '#65A30D',
    trailStyle: 'tropical',
    trailWidth: 16,
  },
  {
    id: 'kujang_sunda',
    price: 1200,
    coreColor: '#FFFDF0',
    glowColor: '#10B981',
    sparkColor: '#FFD43B',
    accentColor: '#D97706',
    trailStyle: 'kujang',
    trailWidth: 18,
  },
  {
    id: 'sumpit_wayang',
    price: 1100,
    coreColor: '#FEF3C7',
    glowColor: '#0D9488',
    sparkColor: '#FACC15',
    accentColor: '#115E59',
    trailStyle: 'wayang',
    trailWidth: 17,
  },
  {
    id: 'sodet_suroboyo',
    price: 1450,
    coreColor: '#F0FDF4',
    glowColor: '#16A34A',
    sparkColor: '#38BDF8',
    accentColor: '#15803D',
    trailStyle: 'suroboyo',
    trailWidth: 19,
  },
];

export const BLADE_DEFS: Record<BladeId, BladeDef> = {
  pisau_dapur: BLADE_LIST[0],
  golok_sunda: BLADE_LIST[1],
  sodet_wajan: BLADE_LIST[2],
  sumpit_emas: BLADE_LIST[3],
  gunting_gerobak: BLADE_LIST[4],
  pisau_nanas: BLADE_LIST[5],
  kujang_sunda: BLADE_LIST[6],
  sumpit_wayang: BLADE_LIST[7],
  sodet_suroboyo: BLADE_LIST[8],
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
  {
    id: 'sudirman_cibadak',
    price: 750,
    overlayColor: 'rgba(38, 12, 10, 0.26)',
    accentColor: '#FF6B4A',
    fallbackTop: '#5C261A',
    fallbackBottom: '#2B110B',
    plankLineColor: 'rgba(255, 128, 86, 0.18)',
  },
  {
    id: 'pasupati',
    price: 900,
    overlayColor: 'rgba(10, 18, 34, 0.28)',
    accentColor: '#38BDF8',
    fallbackTop: '#223047',
    fallbackBottom: '#101826',
    plankLineColor: 'rgba(56, 189, 248, 0.16)',
  },
  {
    id: 'lembang',
    price: 1100,
    overlayColor: 'rgba(14, 30, 22, 0.24)',
    accentColor: '#34D399',
    fallbackTop: '#365442',
    fallbackBottom: '#1B2E22',
    plankLineColor: 'rgba(110, 231, 183, 0.14)',
  },
  {
    id: 'subang_kebun',
    price: 700,
    overlayColor: 'rgba(38, 28, 10, 0.20)',
    accentColor: '#FACC15',
    fallbackTop: '#6B4E22',
    fallbackBottom: '#3D2A10',
    plankLineColor: 'rgba(250, 204, 21, 0.14)',
  },
  {
    id: 'cirebon_pelabuhan',
    price: 850,
    overlayColor: 'rgba(24, 18, 22, 0.22)',
    accentColor: '#60A5FA',
    fallbackTop: '#4A3628',
    fallbackBottom: '#261A14',
    plankLineColor: 'rgba(96, 165, 250, 0.14)',
  },
  {
    id: 'garut_kawah',
    price: 950,
    overlayColor: 'rgba(34, 18, 10, 0.22)',
    accentColor: '#FB923C',
    fallbackTop: '#5E3A24',
    fallbackBottom: '#301B10',
    plankLineColor: 'rgba(251, 146, 60, 0.14)',
  },
  {
    id: 'tasik_payung',
    price: 1100,
    overlayColor: 'rgba(34, 22, 14, 0.20)',
    accentColor: '#F472B6',
    fallbackTop: '#5C3D2E',
    fallbackBottom: '#2E1D15',
    plankLineColor: 'rgba(244, 114, 182, 0.14)',
  },
  {
    id: 'semarang_lawang',
    price: 900,
    overlayColor: 'rgba(22, 30, 32, 0.22)',
    accentColor: '#2DD4BF',
    fallbackTop: '#6F4E30',
    fallbackBottom: '#3B2817',
    plankLineColor: 'rgba(45, 212, 191, 0.14)',
  },
  {
    id: 'jogja_tugu',
    price: 1000,
    overlayColor: 'rgba(28, 18, 10, 0.24)',
    accentColor: '#F59E0B',
    fallbackTop: '#4E301D',
    fallbackBottom: '#26160C',
    plankLineColor: 'rgba(245, 158, 11, 0.14)',
  },
  {
    id: 'purwokerto_slamet',
    price: 1050,
    overlayColor: 'rgba(18, 30, 18, 0.20)',
    accentColor: '#84CC16',
    fallbackTop: '#734B2A',
    fallbackBottom: '#3D2614',
    plankLineColor: 'rgba(132, 204, 22, 0.14)',
  },
  {
    id: 'solo_keraton',
    price: 1100,
    overlayColor: 'rgba(24, 16, 18, 0.24)',
    accentColor: '#14B8A6',
    fallbackTop: '#5C2C1B',
    fallbackBottom: '#2D140B',
    plankLineColor: 'rgba(20, 184, 166, 0.14)',
  },
  {
    id: 'surabaya_suramadu',
    price: 1000,
    overlayColor: 'rgba(14, 28, 34, 0.22)',
    accentColor: '#0EA5E9',
    fallbackTop: '#6B492A',
    fallbackBottom: '#362313',
    plankLineColor: 'rgba(14, 165, 233, 0.14)',
  },
  {
    id: 'malang_jodipan',
    price: 1050,
    overlayColor: 'rgba(30, 22, 16, 0.18)',
    accentColor: '#FB7185',
    fallbackTop: '#8C5B2D',
    fallbackBottom: '#4E3014',
    plankLineColor: 'rgba(251, 113, 133, 0.14)',
  },
  {
    id: 'banyuwangi_ijen',
    price: 1100,
    overlayColor: 'rgba(10, 26, 30, 0.24)',
    accentColor: '#22D3EE',
    fallbackTop: '#503622',
    fallbackBottom: '#24170E',
    plankLineColor: 'rgba(34, 211, 238, 0.16)',
  },
  {
    id: 'madiun_alunalun',
    price: 1200,
    overlayColor: 'rgba(28, 18, 10, 0.20)',
    accentColor: '#FBBF24',
    fallbackTop: '#6E4224',
    fallbackBottom: '#361E10',
    plankLineColor: 'rgba(251, 191, 36, 0.14)',
  },
];

export const BOARD_DEFS: Record<BoardId, BoardDef> = {
  gerobak_klasik: BOARD_LIST[0],
  braga_night: BOARD_LIST[1],
  alunalun_festival: BOARD_LIST[2],
  gedung_sate: BOARD_LIST[3],
  sudirman_cibadak: BOARD_LIST[4],
  pasupati: BOARD_LIST[5],
  lembang: BOARD_LIST[6],
  subang_kebun: BOARD_LIST[7],
  cirebon_pelabuhan: BOARD_LIST[8],
  garut_kawah: BOARD_LIST[9],
  tasik_payung: BOARD_LIST[10],
  semarang_lawang: BOARD_LIST[11],
  jogja_tugu: BOARD_LIST[12],
  purwokerto_slamet: BOARD_LIST[13],
  solo_keraton: BOARD_LIST[14],
  surabaya_suramadu: BOARD_LIST[15],
  malang_jodipan: BOARD_LIST[16],
  banyuwangi_ijen: BOARD_LIST[17],
  madiun_alunalun: BOARD_LIST[18],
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
  return (CORE_SNACK_IDS as readonly string[]).includes(id);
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

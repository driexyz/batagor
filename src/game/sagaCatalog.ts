import type {
  BoardId,
  ComedyEntityId,
  RegionId,
  SagaDifficulty,
  SagaProvinceTabId,
  SagaRegionProgress,
  SliceableEntityId,
} from '../types/contracts';

export type SagaArchetype =
  | 'order_target'
  | 'score_rush'
  | 'zero_hazard'
  | 'combo_feast'
  | 'plate_mountain'
  | 'golden_harvest'
  | 'clean_plate'
  | 'tour_boss';

export type SagaHazardId = 'cabai_bomb' | 'batagor_gosong' | 'pare_pahit';
export type SagaSpecialId = 'jeruk_limau' | 'batagor_emas' | 'batagor_kuah';

export interface SagaOrderEntry {
  entityId: SliceableEntityId;
  count: number;
}

export interface SagaBossPhase {
  kind: 'order' | 'frenzy' | 'score';
  durationSec?: number;
  targetOrder?: readonly SagaOrderEntry[];
  scoreTarget?: number;
}

export interface SagaStageDef {
  id: number; // 1..35 (Normal), 36..70 (Pedas)
  difficulty?: SagaDifficulty;
  regionId: RegionId;
  chapterIndex: number; // 0..6
  nodeIndex: number; // 0..4 (4 === Boss!)
  code: string; // e.g. '1-1' or 'P1-1'
  boardId: BoardId;
  archetype: SagaArchetype;
  isBoss: boolean;
  titleId: string;
  titleEn: string;
  timeLimitSec: number; // 0 if untimed (e.g. zero_hazard slice count)
  orderTargets?: readonly SagaOrderEntry[];
  scoreTarget?: number;
  snackTarget?: number;
  comboTarget?: number;
  plateTarget?: number;
  maxHazardsAllowed?: number;
  maxComedyAllowed?: number;
  bossPhases?: readonly [SagaBossPhase, SagaBossPhase, SagaBossPhase];
  starThresholds: readonly [number, number, number]; // metric values (score or remaining seconds)
  starMetric: 'score' | 'time_left';
  allowedSnacks: readonly SliceableEntityId[];
  allowedSpecials: readonly SagaSpecialId[];
  allowedHazards: readonly SagaHazardId[];
  allowedComedy: readonly ComedyEntityId[];
  hazardChance: number;
  maxHazardsPerWave: number;
  comedyChance: number;
  specialChance: number;
  goldenChance?: number;
  tightClusterChance?: number;
  minSnacks?: number;
  maxSnacks?: number;
  speedMultiplier?: number;
  sideCannonChance?: number;
  firstClearCoins: number;
  replayCoins: number;
  bossChestCoins?: number;
}

export interface SagaChapterDef {
  regionId: RegionId;
  index: number; // 0..6
  boardId: BoardId;
  nameId: string;
  nameEn: string;
  subtitleId: string;
  subtitleEn: string;
  stageIds: readonly number[];
  bossChestCoins: number;
  themeBgTop: string;
  themeBgBottom: string;
  accentColor: string;
  roadTint: string;
  finialKind: 'cart' | 'lamp' | 'arch' | 'sate' | 'lantern' | 'cable' | 'pine';
}

export interface SagaStarVaultDef {
  starsRequired: number;
  coins: number;
  badge?: 'juragan_tur' | 'golden_crown' | 'sultan_pedas';
}

export interface SagaRegionDef {
  id: RegionId;
  nameId: string;
  nameEn: string;
  chapters: readonly SagaChapterDef[];
  stages: readonly SagaStageDef[];
  starVaults: readonly SagaStarVaultDef[];
  maxStars: number;
}

export const SAGA_STAR_VAULTS: readonly SagaStarVaultDef[] = [
  { starsRequired: 15, coins: 150 },
  { starsRequired: 35, coins: 250 },
  { starsRequired: 60, coins: 350, badge: 'juragan_tur' },
  { starsRequired: 85, coins: 500 },
  { starsRequired: 105, coins: 800, badge: 'golden_crown' },
];

export const SAGA_PEDAS_STAR_VAULTS: readonly SagaStarVaultDef[] = [
  { starsRequired: 125, coins: 250 },
  { starsRequired: 145, coins: 350 },
  { starsRequired: 165, coins: 500 },
  { starsRequired: 185, coins: 650 },
  { starsRequired: 210, coins: 1000, badge: 'sultan_pedas' },
];

export const SAGA_ALL_STAR_VAULTS: readonly SagaStarVaultDef[] = [
  ...SAGA_STAR_VAULTS,
  ...SAGA_PEDAS_STAR_VAULTS,
];

// Progressive snack/special/hazard/comedy pools across 7 Bandung chapters
const CH1_SNACKS: readonly SliceableEntityId[] = [
  'batagor_tahu',
  'siomay_goreng',
  'pangsit_goreng',
  'telur_batagor',
  'kentang_goreng',
];
const CH2_SNACKS: readonly SliceableEntityId[] = [...CH1_SNACKS, 'cireng'];
const CH3_SNACKS: readonly SliceableEntityId[] = [...CH2_SNACKS, 'odading', 'bala_bala'];
const CH4_SNACKS: readonly SliceableEntityId[] = [...CH3_SNACKS, 'gehu_jeletot'];
const CH5_SNACKS: readonly SliceableEntityId[] = [...CH4_SNACKS, 'cimol_meletus'];

const CH1_SPECIALS: readonly SagaSpecialId[] = ['jeruk_limau'];
const CH3_SPECIALS: readonly SagaSpecialId[] = ['jeruk_limau', 'batagor_emas'];
const CH4_SPECIALS: readonly SagaSpecialId[] = ['jeruk_limau', 'batagor_emas', 'batagor_kuah'];

const CH1_HAZARDS: readonly SagaHazardId[] = ['batagor_gosong'];
const CH2_HAZARDS: readonly SagaHazardId[] = ['batagor_gosong', 'cabai_bomb'];
const CH4_HAZARDS: readonly SagaHazardId[] = ['batagor_gosong', 'cabai_bomb', 'pare_pahit'];

const CH3_COMEDY: readonly ComedyEntityId[] = ['pesawat_kertas', 'garpu_somay', 'sendal_jepit'];
const CH5_COMEDY: readonly ComedyEntityId[] = [
  'cicak',
  'kecoa',
  'pesawat_kertas',
  'garpu_somay',
  'telor_mentah',
  'sendal_jepit',
];

export const BANDUNG_CHAPTERS: readonly SagaChapterDef[] = [
  {
    regionId: 'bandung',
    index: 0,
    boardId: 'gerobak_klasik',
    nameId: 'Gerobak Cibadak',
    nameEn: 'Cibadak Cart',
    subtitleId: 'Awal Perjalanan Kuliner',
    subtitleEn: 'Where the Journey Starts',
    stageIds: [1, 2, 3, 4, 5],
    bossChestCoins: 100,
    themeBgTop: '#F3DFB6',
    themeBgBottom: '#E9CB95',
    accentColor: '#D97706',
    roadTint: '#C8A679',
    finialKind: 'cart',
  },
  {
    regionId: 'bandung',
    index: 1,
    boardId: 'braga_night',
    nameId: 'Jalan Braga',
    nameEn: 'Braga Street',
    subtitleId: 'Boulevard Art Deco & Cireng',
    subtitleEn: 'Art Deco Boulevard & Cireng',
    stageIds: [6, 7, 8, 9, 10],
    bossChestCoins: 125,
    themeBgTop: '#EBD4BE',
    themeBgBottom: '#F1DAB0',
    accentColor: '#EA580C',
    roadTint: '#BFA085',
    finialKind: 'lamp',
  },
  {
    regionId: 'bandung',
    index: 2,
    boardId: 'alunalun_festival',
    nameId: 'Alun-Alun Bandung',
    nameEn: 'Alun-Alun Square',
    subtitleId: 'Festival Odading & Bala-Bala',
    subtitleEn: 'Odading & Bala-Bala Fest',
    stageIds: [11, 12, 13, 14, 15],
    bossChestCoins: 150,
    themeBgTop: '#DAE6C5',
    themeBgBottom: '#E8D9B5',
    accentColor: '#16A34A',
    roadTint: '#B8AD8A',
    finialKind: 'arch',
  },
  {
    regionId: 'bandung',
    index: 3,
    boardId: 'gedung_sate',
    nameId: 'Gedung Sate',
    nameEn: 'Gedung Sate',
    subtitleId: 'Gehu Jeletot & Batagor Kuah',
    subtitleEn: 'Spicy Gehu & Warm Broth',
    stageIds: [16, 17, 18, 19, 20],
    bossChestCoins: 175,
    themeBgTop: '#EEDCB7',
    themeBgBottom: '#DAE4C3',
    accentColor: '#CA8A04',
    roadTint: '#C2A77A',
    finialKind: 'sate',
  },
  {
    regionId: 'bandung',
    index: 4,
    boardId: 'sudirman_cibadak',
    nameId: 'Sudirman & Cibadak',
    nameEn: 'Sudirman Night Alley',
    subtitleId: 'Gang Lampion & Cimol Meletus',
    subtitleEn: 'Lantern Alley & Popping Cimol',
    stageIds: [21, 22, 23, 24, 25],
    bossChestCoins: 200,
    themeBgTop: '#EBCDBA',
    themeBgBottom: '#ECDBB8',
    accentColor: '#DC2626',
    roadTint: '#B68F76',
    finialKind: 'lantern',
  },
  {
    regionId: 'bandung',
    index: 5,
    boardId: 'pasupati',
    nameId: 'Flyover Pasupati',
    nameEn: 'Pasupati Bridge',
    subtitleId: 'Aksi Meriam Samping Cepat',
    subtitleEn: 'Fast Side-Cannon Action',
    stageIds: [26, 27, 28, 29, 30],
    bossChestCoins: 250,
    themeBgTop: '#D3DFE9',
    themeBgBottom: '#E9CEC0',
    accentColor: '#0284C7',
    roadTint: '#A6B0BD',
    finialKind: 'cable',
  },
  {
    regionId: 'bandung',
    index: 6,
    boardId: 'lembang',
    nameId: 'Lembang & Tangkuban',
    nameEn: 'Lembang Highlands',
    subtitleId: 'Puncak Master Kuliner Bandung',
    subtitleEn: 'Grand Master Highland Finale',
    stageIds: [31, 32, 33, 34, 35],
    bossChestCoins: 350,
    themeBgTop: '#C5DEC9',
    themeBgBottom: '#D3DFE9',
    accentColor: '#059669',
    roadTint: '#9CB39E',
    finialKind: 'pine',
  },
];

export const BANDUNG_NORMAL_STAGES: readonly SagaStageDef[] = [
  // === CH.1: GEROBAK CIBADAK (Warm welcome, 0 hazards on Stage 1!) ===
  {
    id: 1, regionId: 'bandung', chapterIndex: 0, nodeIndex: 0, code: '1-1',
    boardId: 'gerobak_klasik', archetype: 'order_target', isBoss: false,
    titleId: 'Pesanan Pertama', titleEn: 'First Order',
    timeLimitSec: 45,
    orderTargets: [{ entityId: 'batagor_tahu', count: 6 }, { entityId: 'siomay_goreng', count: 4 }],
    starThresholds: [1, 12, 24], starMetric: 'time_left',
    allowedSnacks: CH1_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: [], allowedComedy: [],
    hazardChance: 0, maxHazardsPerWave: 0, comedyChance: 0, specialChance: 0.14,
    minSnacks: 2, maxSnacks: 3, speedMultiplier: 0.92,
    firstClearCoins: 30, replayCoins: 10,
  },
  {
    id: 2, regionId: 'bandung', chapterIndex: 0, nodeIndex: 1, code: '1-2',
    boardId: 'gerobak_klasik', archetype: 'score_rush', isBoss: false,
    titleId: 'Kejar Omzet Pagi', titleEn: 'Morning Rush',
    timeLimitSec: 38, scoreTarget: 36,
    starThresholds: [36, 52, 70], starMetric: 'score',
    allowedSnacks: CH1_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH1_HAZARDS, allowedComedy: [],
    hazardChance: 0.25, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.16,
    minSnacks: 2, maxSnacks: 4, speedMultiplier: 0.96,
    firstClearCoins: 35, replayCoins: 10,
  },
  {
    id: 3, regionId: 'bandung', chapterIndex: 0, nodeIndex: 2, code: '1-3',
    boardId: 'gerobak_klasik', archetype: 'combo_feast', isBoss: false,
    titleId: 'Tebasan Kombo', titleEn: 'Combo Slice',
    timeLimitSec: 45, comboTarget: 4,
    starThresholds: [1, 10, 20], starMetric: 'time_left',
    allowedSnacks: CH1_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH1_HAZARDS, allowedComedy: [],
    hazardChance: 0.2, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.15,
    tightClusterChance: 0.72, minSnacks: 3, maxSnacks: 4, speedMultiplier: 0.98,
    firstClearCoins: 35, replayCoins: 10,
  },
  {
    id: 4, regionId: 'bandung', chapterIndex: 0, nodeIndex: 3, code: '1-4',
    boardId: 'gerobak_klasik', archetype: 'zero_hazard', isBoss: false,
    titleId: 'Anti Tutung', titleEn: 'No Burnt Pieces',
    timeLimitSec: 0, snackTarget: 18, maxHazardsAllowed: 1,
    starThresholds: [18, 28, 40], starMetric: 'score',
    allowedSnacks: CH1_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH1_HAZARDS, allowedComedy: [],
    hazardChance: 0.42, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.1,
    minSnacks: 2, maxSnacks: 3, speedMultiplier: 1.0,
    firstClearCoins: 40, replayCoins: 12,
  },
  {
    id: 5, regionId: 'bandung', chapterIndex: 0, nodeIndex: 4, code: '1-5',
    boardId: 'gerobak_klasik', archetype: 'tour_boss', isBoss: true,
    titleId: 'Rombongan Cibadak', titleEn: 'Cibadak Crowd',
    timeLimitSec: 60,
    bossPhases: [
      { kind: 'order', targetOrder: [{ entityId: 'batagor_tahu', count: 6 }, { entityId: 'pangsit_goreng', count: 5 }] },
      { kind: 'frenzy', durationSec: 12 },
      { kind: 'score', scoreTarget: 26 },
    ],
    starThresholds: [1, 10, 20], starMetric: 'time_left',
    allowedSnacks: CH1_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH1_HAZARDS, allowedComedy: [],
    hazardChance: 0.3, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.18,
    minSnacks: 2, maxSnacks: 4, speedMultiplier: 1.0,
    firstClearCoins: 60, replayCoins: 18, bossChestCoins: 100,
  },

  // === CH.2: JALAN BRAGA (Introduces cireng + cabai_bomb!) ===
  {
    id: 6, regionId: 'bandung', chapterIndex: 1, nodeIndex: 0, code: '2-1',
    boardId: 'braga_night', archetype: 'order_target', isBoss: false,
    titleId: 'Cireng Mantul Braga', titleEn: 'Bouncy Braga Cireng',
    timeLimitSec: 45,
    orderTargets: [{ entityId: 'cireng', count: 8 }, { entityId: 'telur_batagor', count: 4 }],
    starThresholds: [1, 10, 18], starMetric: 'time_left',
    allowedSnacks: CH2_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: [],
    hazardChance: 0.3, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.15,
    minSnacks: 2, maxSnacks: 4, speedMultiplier: 1.0,
    firstClearCoins: 40, replayCoins: 12,
  },
  {
    id: 7, regionId: 'bandung', chapterIndex: 1, nodeIndex: 1, code: '2-2',
    boardId: 'braga_night', archetype: 'plate_mountain', isBoss: false,
    titleId: 'Porsi Nongkrong', titleEn: 'Braga Platter',
    timeLimitSec: 40, plateTarget: 32,
    starThresholds: [32, 48, 65], starMetric: 'score',
    allowedSnacks: CH2_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: [],
    hazardChance: 0.25, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.18,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.02,
    firstClearCoins: 40, replayCoins: 12,
  },
  {
    id: 8, regionId: 'bandung', chapterIndex: 1, nodeIndex: 2, code: '2-3',
    boardId: 'braga_night', archetype: 'zero_hazard', isBoss: false,
    titleId: 'Awas Cabai Malam', titleEn: 'Dodge Braga Chili',
    timeLimitSec: 0, snackTarget: 22, maxHazardsAllowed: 0,
    starThresholds: [22, 34, 48], starMetric: 'score',
    allowedSnacks: CH2_SNACKS, allowedSpecials: CH1_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: [],
    hazardChance: 0.48, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.12,
    minSnacks: 2, maxSnacks: 3, speedMultiplier: 1.02,
    firstClearCoins: 45, replayCoins: 14,
  },
  {
    id: 9, regionId: 'bandung', chapterIndex: 1, nodeIndex: 3, code: '2-4',
    boardId: 'braga_night', archetype: 'golden_harvest', isBoss: false,
    titleId: 'Hujan Emas Braga', titleEn: 'Golden Braga Shower',
    timeLimitSec: 30, scoreTarget: 38,
    starThresholds: [38, 62, 90], starMetric: 'score',
    allowedSnacks: CH2_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: [], allowedComedy: [],
    hazardChance: 0, maxHazardsPerWave: 0, comedyChance: 0, specialChance: 0.42, goldenChance: 0.78,
    tightClusterChance: 0.55, minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.0,
    firstClearCoins: 55, replayCoins: 15,
  },
  {
    id: 10, regionId: 'bandung', chapterIndex: 1, nodeIndex: 4, code: '2-5',
    boardId: 'braga_night', archetype: 'tour_boss', isBoss: true,
    titleId: 'Wisatawan Braga', titleEn: 'Braga Tour Group',
    timeLimitSec: 60,
    bossPhases: [
      { kind: 'order', targetOrder: [{ entityId: 'cireng', count: 7 }, { entityId: 'siomay_goreng', count: 6 }] },
      { kind: 'frenzy', durationSec: 12 },
      { kind: 'score', scoreTarget: 32 },
    ],
    starThresholds: [1, 10, 20], starMetric: 'time_left',
    allowedSnacks: CH2_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: [],
    hazardChance: 0.35, maxHazardsPerWave: 1, comedyChance: 0, specialChance: 0.2,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.03,
    firstClearCoins: 65, replayCoins: 18, bossChestCoins: 125,
  },

  // === CH.3: ALUN-ALUN BANDUNG (Introduces odading, bala_bala, batagor_emas, early comedy!) ===
  {
    id: 11, regionId: 'bandung', chapterIndex: 2, nodeIndex: 0, code: '3-1',
    boardId: 'alunalun_festival', archetype: 'order_target', isBoss: false,
    titleId: 'Pesta Odading', titleEn: 'Odading & Bala-Bala',
    timeLimitSec: 45,
    orderTargets: [{ entityId: 'odading', count: 7 }, { entityId: 'bala_bala', count: 7 }],
    starThresholds: [1, 9, 18], starMetric: 'time_left',
    allowedSnacks: CH3_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.3, maxHazardsPerWave: 1, comedyChance: 0.16, specialChance: 0.18,
    minSnacks: 2, maxSnacks: 4, speedMultiplier: 1.02,
    firstClearCoins: 45, replayCoins: 14,
  },
  {
    id: 12, regionId: 'bandung', chapterIndex: 2, nodeIndex: 1, code: '3-2',
    boardId: 'alunalun_festival', archetype: 'combo_feast', isBoss: false,
    titleId: 'Kombo Lentera', titleEn: 'Lantern Combos',
    timeLimitSec: 45, comboTarget: 6,
    starThresholds: [1, 10, 18], starMetric: 'time_left',
    allowedSnacks: CH3_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.25, maxHazardsPerWave: 1, comedyChance: 0.15, specialChance: 0.18,
    tightClusterChance: 0.78, minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.03,
    firstClearCoins: 45, replayCoins: 14,
  },
  {
    id: 13, regionId: 'bandung', chapterIndex: 2, nodeIndex: 2, code: '3-3',
    boardId: 'alunalun_festival', archetype: 'clean_plate', isBoss: false,
    titleId: 'Gerobak Bersih', titleEn: 'Clean Cart Challenge',
    timeLimitSec: 40, scoreTarget: 42, maxComedyAllowed: 1,
    starThresholds: [42, 60, 82], starMetric: 'score',
    allowedSnacks: CH3_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: CH1_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.2, maxHazardsPerWave: 1, comedyChance: 0.58, specialChance: 0.16,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.03,
    firstClearCoins: 50, replayCoins: 14,
  },
  {
    id: 14, regionId: 'bandung', chapterIndex: 2, nodeIndex: 3, code: '3-4',
    boardId: 'alunalun_festival', archetype: 'score_rush', isBoss: false,
    titleId: 'Omzet Festival', titleEn: 'Festival Rush',
    timeLimitSec: 40, scoreTarget: 55,
    starThresholds: [55, 78, 105], starMetric: 'score',
    allowedSnacks: CH3_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.36, maxHazardsPerWave: 1, comedyChance: 0.18, specialChance: 0.22,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.04,
    firstClearCoins: 50, replayCoins: 14,
  },
  {
    id: 15, regionId: 'bandung', chapterIndex: 2, nodeIndex: 4, code: '3-5',
    boardId: 'alunalun_festival', archetype: 'tour_boss', isBoss: true,
    titleId: 'Festival Alun-Alun', titleEn: 'Alun-Alun Finale',
    timeLimitSec: 60,
    bossPhases: [
      { kind: 'order', targetOrder: [{ entityId: 'bala_bala', count: 8 }, { entityId: 'odading', count: 6 }] },
      { kind: 'frenzy', durationSec: 12 },
      { kind: 'score', scoreTarget: 36 },
    ],
    starThresholds: [1, 10, 18], starMetric: 'time_left',
    allowedSnacks: CH3_SNACKS, allowedSpecials: CH3_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.38, maxHazardsPerWave: 1, comedyChance: 0.2, specialChance: 0.22,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.05,
    firstClearCoins: 70, replayCoins: 20, bossChestCoins: 150,
  },

  // === CH.4: GEDUNG SATE (Introduces gehu_jeletot, pare_pahit, batagor_kuah!) ===
  {
    id: 16, regionId: 'bandung', chapterIndex: 3, nodeIndex: 0, code: '4-1',
    boardId: 'gedung_sate', archetype: 'order_target', isBoss: false,
    titleId: 'Gehu Jeletot Hangat', titleEn: 'Spicy Gehu Order',
    timeLimitSec: 45,
    orderTargets: [{ entityId: 'gehu_jeletot', count: 8 }, { entityId: 'batagor_tahu', count: 6 }],
    starThresholds: [1, 9, 17], starMetric: 'time_left',
    allowedSnacks: CH4_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.38, maxHazardsPerWave: 1, comedyChance: 0.16, specialChance: 0.18,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.05,
    firstClearCoins: 50, replayCoins: 15,
  },
  {
    id: 17, regionId: 'bandung', chapterIndex: 3, nodeIndex: 1, code: '4-2',
    boardId: 'gedung_sate', archetype: 'zero_hazard', isBoss: false,
    titleId: 'Hindari Pare Pahit', titleEn: 'Skip the Bitter Melon',
    timeLimitSec: 0, snackTarget: 26, maxHazardsAllowed: 1,
    starThresholds: [26, 40, 56], starMetric: 'score',
    allowedSnacks: CH4_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.52, maxHazardsPerWave: 2, comedyChance: 0.12, specialChance: 0.14,
    minSnacks: 2, maxSnacks: 4, speedMultiplier: 1.06,
    firstClearCoins: 55, replayCoins: 15,
  },
  {
    id: 18, regionId: 'bandung', chapterIndex: 3, nodeIndex: 2, code: '4-3',
    boardId: 'gedung_sate', archetype: 'golden_harvest', isBoss: false,
    titleId: 'Bonus Gedung Sate', titleEn: 'Sate Gold Harvest',
    timeLimitSec: 30, scoreTarget: 46,
    starThresholds: [46, 75, 110], starMetric: 'score',
    allowedSnacks: CH4_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: [], allowedComedy: [],
    hazardChance: 0, maxHazardsPerWave: 0, comedyChance: 0, specialChance: 0.45, goldenChance: 0.8,
    tightClusterChance: 0.6, minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.04,
    firstClearCoins: 60, replayCoins: 18,
  },
  {
    id: 19, regionId: 'bandung', chapterIndex: 3, nodeIndex: 3, code: '4-4',
    boardId: 'gedung_sate', archetype: 'plate_mountain', isBoss: false,
    titleId: 'Porsi Enam Tusuk', titleEn: 'Royal Six-Skewer Pile',
    timeLimitSec: 42, plateTarget: 42,
    starThresholds: [42, 62, 85], starMetric: 'score',
    allowedSnacks: CH4_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.35, maxHazardsPerWave: 1, comedyChance: 0.15, specialChance: 0.2,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.06,
    firstClearCoins: 55, replayCoins: 15,
  },
  {
    id: 20, regionId: 'bandung', chapterIndex: 3, nodeIndex: 4, code: '4-5',
    boardId: 'gedung_sate', archetype: 'tour_boss', isBoss: true,
    titleId: 'Sultan Gedung Sate', titleEn: 'Gedung Sate Rush',
    timeLimitSec: 60,
    bossPhases: [
      { kind: 'order', targetOrder: [{ entityId: 'gehu_jeletot', count: 7 }, { entityId: 'cireng', count: 7 }] },
      { kind: 'frenzy', durationSec: 12 },
      { kind: 'score', scoreTarget: 42 },
    ],
    starThresholds: [1, 9, 17], starMetric: 'time_left',
    allowedSnacks: CH4_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH3_COMEDY,
    hazardChance: 0.42, maxHazardsPerWave: 2, comedyChance: 0.18, specialChance: 0.22,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.07,
    firstClearCoins: 75, replayCoins: 22, bossChestCoins: 175,
  },

  // === CH.5: SUDIRMAN & CIBADAK (Introduces cimol_meletus + full 6 comedy props!) ===
  {
    id: 21, regionId: 'bandung', chapterIndex: 4, nodeIndex: 0, code: '5-1',
    boardId: 'sudirman_cibadak', archetype: 'plate_mountain', isBoss: false,
    titleId: 'Cimol Meletus!', titleEn: 'Popping Cimol Stack',
    timeLimitSec: 40, plateTarget: 48,
    starThresholds: [48, 72, 100], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.35, maxHazardsPerWave: 1, comedyChance: 0.24, specialChance: 0.2,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.07,
    firstClearCoins: 55, replayCoins: 16,
  },
  {
    id: 22, regionId: 'bandung', chapterIndex: 4, nodeIndex: 1, code: '5-2',
    boardId: 'sudirman_cibadak', archetype: 'clean_plate', isBoss: false,
    titleId: 'Awas Barang Nyasar', titleEn: 'Dodge Random Props',
    timeLimitSec: 42, scoreTarget: 52, maxComedyAllowed: 0,
    starThresholds: [52, 76, 102], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH1_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.2, maxHazardsPerWave: 1, comedyChance: 0.65, specialChance: 0.18,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.08,
    firstClearCoins: 60, replayCoins: 16,
  },
  {
    id: 23, regionId: 'bandung', chapterIndex: 4, nodeIndex: 2, code: '5-3',
    boardId: 'sudirman_cibadak', archetype: 'order_target', isBoss: false,
    titleId: 'Lampion Tengah Malam', titleEn: 'Midnight Order',
    timeLimitSec: 45,
    orderTargets: [{ entityId: 'cimol_meletus', count: 10 }, { entityId: 'gehu_jeletot', count: 6 }],
    starThresholds: [1, 8, 16], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.42, maxHazardsPerWave: 2, comedyChance: 0.24, specialChance: 0.2,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.08,
    firstClearCoins: 60, replayCoins: 16,
  },
  {
    id: 24, regionId: 'bandung', chapterIndex: 4, nodeIndex: 3, code: '5-4',
    boardId: 'sudirman_cibadak', archetype: 'combo_feast', isBoss: false,
    titleId: 'Kombo Pasar Malam', titleEn: 'Night Market Combos',
    timeLimitSec: 45, comboTarget: 8,
    starThresholds: [1, 8, 16], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.34, maxHazardsPerWave: 1, comedyChance: 0.22, specialChance: 0.2,
    tightClusterChance: 0.82, minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.09,
    firstClearCoins: 60, replayCoins: 16,
  },
  {
    id: 25, regionId: 'bandung', chapterIndex: 4, nodeIndex: 4, code: '5-5',
    boardId: 'sudirman_cibadak', archetype: 'tour_boss', isBoss: true,
    titleId: 'Raja Gang Sudirman', titleEn: 'Sudirman Alley Boss',
    timeLimitSec: 60,
    bossPhases: [
      { kind: 'order', targetOrder: [{ entityId: 'cimol_meletus', count: 8 }, { entityId: 'bala_bala', count: 7 }] },
      { kind: 'frenzy', durationSec: 12 },
      { kind: 'score', scoreTarget: 48 },
    ],
    starThresholds: [1, 8, 16], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.45, maxHazardsPerWave: 2, comedyChance: 0.26, specialChance: 0.22,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.1,
    firstClearCoins: 85, replayCoins: 24, bossChestCoins: 200,
  },

  // === CH.6: FLYOVER PASUPATI (Side-cannon volleys + 1.12× speed!) ===
  {
    id: 26, regionId: 'bandung', chapterIndex: 5, nodeIndex: 0, code: '6-1',
    boardId: 'pasupati', archetype: 'score_rush', isBoss: false,
    titleId: 'Lintas Kabel Cepat', titleEn: 'Bridge Speed Rush',
    timeLimitSec: 40, scoreTarget: 70,
    starThresholds: [70, 96, 128], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.44, maxHazardsPerWave: 2, comedyChance: 0.22, specialChance: 0.22,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.12, sideCannonChance: 0.35,
    firstClearCoins: 65, replayCoins: 18,
  },
  {
    id: 27, regionId: 'bandung', chapterIndex: 5, nodeIndex: 1, code: '6-2',
    boardId: 'pasupati', archetype: 'zero_hazard', isBoss: false,
    titleId: 'Jembatan Presisi', titleEn: 'Precision Crossing',
    timeLimitSec: 0, snackTarget: 32, maxHazardsAllowed: 1,
    starThresholds: [32, 48, 66], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.56, maxHazardsPerWave: 2, comedyChance: 0.2, specialChance: 0.16,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.12, sideCannonChance: 0.28,
    firstClearCoins: 65, replayCoins: 18,
  },
  {
    id: 28, regionId: 'bandung', chapterIndex: 5, nodeIndex: 2, code: '6-3',
    boardId: 'pasupati', archetype: 'golden_harvest', isBoss: false,
    titleId: 'Cahaya Emas Pasupati', titleEn: 'Pasupati Gold Wave',
    timeLimitSec: 30, scoreTarget: 55,
    starThresholds: [55, 88, 125], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: [], allowedComedy: [],
    hazardChance: 0, maxHazardsPerWave: 0, comedyChance: 0, specialChance: 0.48, goldenChance: 0.82,
    tightClusterChance: 0.65, minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.1, sideCannonChance: 0.45,
    firstClearCoins: 75, replayCoins: 20,
  },
  {
    id: 29, regionId: 'bandung', chapterIndex: 5, nodeIndex: 3, code: '6-4',
    boardId: 'pasupati', archetype: 'clean_plate', isBoss: false,
    titleId: 'Angin Malam Bersih', titleEn: 'Spotless Night Span',
    timeLimitSec: 42, scoreTarget: 62, maxComedyAllowed: 1,
    starThresholds: [62, 88, 118], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH2_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.3, maxHazardsPerWave: 1, comedyChance: 0.68, specialChance: 0.2,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.12, sideCannonChance: 0.32,
    firstClearCoins: 70, replayCoins: 18,
  },
  {
    id: 30, regionId: 'bandung', chapterIndex: 5, nodeIndex: 4, code: '6-5',
    boardId: 'pasupati', archetype: 'tour_boss', isBoss: true,
    titleId: 'Konvoi Pasupati', titleEn: 'Pasupati Convoy Boss',
    timeLimitSec: 60,
    bossPhases: [
      { kind: 'order', targetOrder: [{ entityId: 'gehu_jeletot', count: 8 }, { entityId: 'cireng', count: 8 }] },
      { kind: 'frenzy', durationSec: 13 },
      { kind: 'score', scoreTarget: 55 },
    ],
    starThresholds: [1, 8, 16], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.48, maxHazardsPerWave: 2, comedyChance: 0.25, specialChance: 0.24,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.13, sideCannonChance: 0.42,
    firstClearCoins: 95, replayCoins: 26, bossChestCoins: 250,
  },

  // === CH.7: LEMBANG & TANGKUBAN (Grand Master Mix!) ===
  {
    id: 31, regionId: 'bandung', chapterIndex: 6, nodeIndex: 0, code: '7-1',
    boardId: 'lembang', archetype: 'order_target', isBoss: false,
    titleId: 'Pesanan Puncak Pinus', titleEn: 'Pine Forest Order',
    timeLimitSec: 48,
    orderTargets: [
      { entityId: 'batagor_tahu', count: 7 },
      { entityId: 'cimol_meletus', count: 8 },
      { entityId: 'gehu_jeletot', count: 6 },
    ],
    starThresholds: [1, 8, 16], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.46, maxHazardsPerWave: 2, comedyChance: 0.24, specialChance: 0.22,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.12, sideCannonChance: 0.35,
    firstClearCoins: 75, replayCoins: 20,
  },
  {
    id: 32, regionId: 'bandung', chapterIndex: 6, nodeIndex: 1, code: '7-2',
    boardId: 'lembang', archetype: 'combo_feast', isBoss: false,
    titleId: 'Kombo Kabut Lembang', titleEn: 'Misty Combo Storm',
    timeLimitSec: 45, comboTarget: 10,
    starThresholds: [1, 7, 15], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.4, maxHazardsPerWave: 2, comedyChance: 0.22, specialChance: 0.22,
    tightClusterChance: 0.85, minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.14, sideCannonChance: 0.38,
    firstClearCoins: 75, replayCoins: 20,
  },
  {
    id: 33, regionId: 'bandung', chapterIndex: 6, nodeIndex: 2, code: '7-3',
    boardId: 'lembang', archetype: 'plate_mountain', isBoss: false,
    titleId: 'Gunung Tangkuban', titleEn: 'Volcano Mountain Pile',
    timeLimitSec: 45, plateTarget: 62,
    starThresholds: [62, 90, 125], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.42, maxHazardsPerWave: 2, comedyChance: 0.22, specialChance: 0.24,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.14, sideCannonChance: 0.45,
    firstClearCoins: 80, replayCoins: 22,
  },
  {
    id: 34, regionId: 'bandung', chapterIndex: 6, nodeIndex: 3, code: '7-4',
    boardId: 'lembang', archetype: 'zero_hazard', isBoss: false,
    titleId: 'Ujian Master Bandung', titleEn: 'Bandung Master Trial',
    timeLimitSec: 0, snackTarget: 36, maxHazardsAllowed: 0,
    starThresholds: [36, 54, 75], starMetric: 'score',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.6, maxHazardsPerWave: 2, comedyChance: 0.24, specialChance: 0.18,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.15, sideCannonChance: 0.32,
    firstClearCoins: 85, replayCoins: 22,
  },
  {
    id: 35, regionId: 'bandung', chapterIndex: 6, nodeIndex: 4, code: '7-5',
    boardId: 'lembang', archetype: 'tour_boss', isBoss: true,
    titleId: 'Puncak Grand Master', titleEn: 'Grand Master Summit',
    timeLimitSec: 65,
    bossPhases: [
      {
        kind: 'order',
        targetOrder: [
          { entityId: 'odading', count: 6 },
          { entityId: 'gehu_jeletot', count: 6 },
          { entityId: 'cimol_meletus', count: 8 },
        ],
      },
      { kind: 'frenzy', durationSec: 14 },
      { kind: 'score', scoreTarget: 68 },
    ],
    starThresholds: [1, 8, 16], starMetric: 'time_left',
    allowedSnacks: CH5_SNACKS, allowedSpecials: CH4_SPECIALS, allowedHazards: CH4_HAZARDS, allowedComedy: CH5_COMEDY,
    hazardChance: 0.5, maxHazardsPerWave: 2, comedyChance: 0.28, specialChance: 0.26,
    minSnacks: 3, maxSnacks: 4, speedMultiplier: 1.15, sideCannonChance: 0.48,
    firstClearCoins: 140, replayCoins: 35, bossChestCoins: 350,
  },
];

function scaleUp(val: number, factor = 1.25): number {
  return Math.max(1, Math.ceil(val * factor));
}

function buildPedasRemixStage(base: SagaStageDef): SagaStageDef {
  const isRelief = base.archetype === 'golden_harvest';
  const pedasSnacks =
    base.chapterIndex < 2
      ? CH3_SNACKS
      : base.chapterIndex < 4
        ? CH4_SNACKS
        : CH5_SNACKS;
  const pedasHazards: readonly SagaHazardId[] = isRelief
    ? []
    : ['batagor_gosong', 'cabai_bomb', 'pare_pahit'];

  const orderTargets = base.orderTargets?.map((o) => ({
    entityId: o.entityId,
    count: scaleUp(o.count, 1.25),
  }));

  const bossPhases: SagaStageDef['bossPhases'] = base.bossPhases
    ? [
        {
          kind: base.bossPhases[0].kind,
          targetOrder: base.bossPhases[0].targetOrder?.map((o) => ({
            entityId: o.entityId,
            count: scaleUp(o.count, 1.25),
          })),
        },
        {
          kind: base.bossPhases[1].kind,
          durationSec: Math.max(10, (base.bossPhases[1].durationSec ?? 12) + 2),
        },
        {
          kind: base.bossPhases[2].kind,
          scoreTarget: scaleUp(base.bossPhases[2].scoreTarget ?? 25, 1.25),
        },
      ]
    : undefined;

  const starThresholds: readonly [number, number, number] =
    base.starMetric === 'time_left'
      ? [base.starThresholds[0], base.starThresholds[1], base.starThresholds[2]]
      : [
          scaleUp(base.starThresholds[0], 1.25),
          scaleUp(base.starThresholds[1], 1.25),
          scaleUp(base.starThresholds[2], 1.25),
        ];

  return {
    ...base,
    id: base.id + 35,
    difficulty: 'pedas',
    code: `P${base.code}`,
    titleId: `${base.titleId} (Pedas)`,
    titleEn: `${base.titleEn} (Spicy)`,
    orderTargets,
    scoreTarget: base.scoreTarget !== undefined ? scaleUp(base.scoreTarget, 1.25) : undefined,
    snackTarget: base.snackTarget !== undefined ? scaleUp(base.snackTarget, 1.25) : undefined,
    comboTarget: base.comboTarget !== undefined ? scaleUp(base.comboTarget, 1.25) : undefined,
    plateTarget: base.plateTarget !== undefined ? scaleUp(base.plateTarget, 1.25) : undefined,
    bossPhases,
    starThresholds,
    allowedSnacks: pedasSnacks,
    allowedSpecials: CH4_SPECIALS,
    allowedHazards: pedasHazards,
    allowedComedy: base.chapterIndex < 2 ? CH3_COMEDY : CH5_COMEDY,
    hazardChance: isRelief ? 0 : Math.min(0.32, base.hazardChance + 0.08),
    maxHazardsPerWave: isRelief ? 0 : Math.max(2, base.maxHazardsPerWave),
    speedMultiplier: Number(
      ((base.speedMultiplier ?? 1) + 0.12 + base.chapterIndex * 0.025).toFixed(2),
    ),
    sideCannonChance: Math.max(base.sideCannonChance ?? 0, 0.16 + base.chapterIndex * 0.04),
    firstClearCoins: Math.round(base.firstClearCoins * 1.5),
    replayCoins: Math.round(base.replayCoins * 1.5),
    bossChestCoins: base.bossChestCoins ? Math.round(base.bossChestCoins * 1.6) : undefined,
  };
}

export const BANDUNG_PEDAS_STAGES: readonly SagaStageDef[] =
  BANDUNG_NORMAL_STAGES.map(buildPedasRemixStage);

export const BANDUNG_STAGES: readonly SagaStageDef[] = [
  ...BANDUNG_NORMAL_STAGES,
  ...BANDUNG_PEDAS_STAGES,
];

export const SAGA_REGIONS: Record<RegionId, SagaRegionDef> = {
  bandung: {
    id: 'bandung',
    nameId: 'Tur Kuliner Bandung',
    nameEn: 'Bandung Culinary Tour',
    chapters: BANDUNG_CHAPTERS,
    stages: BANDUNG_STAGES,
    starVaults: SAGA_ALL_STAR_VAULTS,
    maxStars: BANDUNG_STAGES.length * 3, // 210★
  },
};

export function isPedasUnlocked(progress: SagaRegionProgress): boolean {
  return progress.highestUnlocked >= 36 || (progress.stars['35'] ?? 0) >= 1;
}

export function getSagaStage(
  stageId: number,
  regionId: RegionId = 'bandung',
): SagaStageDef {
  const region = SAGA_REGIONS[regionId];
  const found = region.stages.find((st) => st.id === stageId);
  return found ?? region.stages[0];
}

export function getSagaChapter(
  chapterIndex: number,
  regionId: RegionId = 'bandung',
): SagaChapterDef {
  const region = SAGA_REGIONS[regionId];
  const safeIdx = Math.max(0, Math.min(region.chapters.length - 1, Math.floor(chapterIndex)));
  return region.chapters[safeIdx];
}

export function getTotalSagaStars(progress: SagaRegionProgress): number {
  let sum = 0;
  for (const key of Object.keys(progress.stars)) {
    const val = progress.stars[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      sum += Math.min(3, Math.floor(val));
    }
  }
  return sum;
}

export function getChapterStars(
  progress: SagaRegionProgress,
  chapterIndex: number,
  regionId: RegionId = 'bandung',
  difficulty: SagaDifficulty = 'normal',
): number {
  const chapter = getSagaChapter(chapterIndex, regionId);
  const offset = difficulty === 'pedas' ? 35 : 0;
  let sum = 0;
  for (let i = 0; i < chapter.stageIds.length; i += 1) {
    sum += Math.min(3, Math.max(0, progress.stars[String(chapter.stageIds[i] + offset)] ?? 0));
  }
  return sum;
}

export function getNextUnfinishedStageId(
  progress: SagaRegionProgress,
  difficulty: SagaDifficulty = 'normal',
): number {
  if (difficulty === 'pedas') {
    return Math.max(36, Math.min(70, progress.highestUnlocked));
  }
  return Math.max(1, Math.min(35, progress.highestUnlocked));
}

// === Pure 4 Culinary Passport Paper Bounds & Province Tabs ===
export const SAGA_PAPER_LEFT = 24;
export const SAGA_PAPER_RIGHT = 488;
export const SAGA_PAPER_CENTER = (SAGA_PAPER_LEFT + SAGA_PAPER_RIGHT) * 0.5; // 256

export interface SagaProvinceTabDef {
  id: SagaProvinceTabId;
  code: string;
  available: boolean;
  color: string;
  lipColor: string;
  textColor: string;
  nameId: string;
  nameEn: string;
  subtitleId: string;
  subtitleEn: string;
  teasersId: readonly string[];
  teasersEn: readonly string[];
}

export const SAGA_PROVINCE_TABS: readonly SagaProvinceTabDef[] = [
  {
    id: 'bdg',
    code: 'BDG',
    available: true,
    color: '#F4A926',
    lipColor: '#B4690E',
    textColor: '#3A1804',
    nameId: 'Bandung',
    nameEn: 'Bandung',
    subtitleId: '7 Landmark · 35 Stage',
    subtitleEn: '7 Landmarks · 35 Stages',
    teasersId: [],
    teasersEn: [],
  },
  {
    id: 'jbr',
    code: 'JBR',
    available: false,
    color: '#C96D50',
    lipColor: '#8F432B',
    textColor: '#FFF8EE',
    nameId: 'Jawa Barat',
    nameEn: 'West Java',
    subtitleId: 'Tur Priangan & Pantura',
    subtitleEn: 'Priangan & North Coast Tour',
    teasersId: [
      'Subang · Nanas Madu',
      'Cirebon · Udang Pesisir',
      'Garut · Kerupuk Seblak Rafael',
      'Tasikmalaya · Kupat Tahu',
    ],
    teasersEn: [
      'Subang · Honey Pineapple',
      'Cirebon · Crispy Coastal Shrimp',
      'Garut · Rafael Seblak Crackers',
      'Tasikmalaya · Kupat Tahu',
    ],
  },
  {
    id: 'jtg',
    code: 'JTG',
    available: false,
    color: '#4F929F',
    lipColor: '#2F6470',
    textColor: '#FFF8EE',
    nameId: 'Jateng & DIY',
    nameEn: 'Central Java & DIY',
    subtitleId: 'Tur Mataram & Pesisir Utara',
    subtitleEn: 'Mataram & Semarang Tour',
    teasersId: [
      'Semarang · Lumpia & Perkedel',
      'Yogyakarta · Tengkleng Jogja',
    ],
    teasersEn: [
      'Semarang · Lumpia & Perkedel',
      'Yogyakarta · Spiced Tengkleng',
    ],
  },
  {
    id: 'jtm',
    code: 'JTM',
    available: false,
    color: '#6C9B60',
    lipColor: '#466C3C',
    textColor: '#FFF8EE',
    nameId: 'Jawa Timur',
    nameEn: 'East Java',
    subtitleId: 'Tur Brantas & Suroboyo',
    subtitleEn: 'Madiun & Surabaya Tour',
    teasersId: [
      'Madiun · Pecel Madiun',
      'Surabaya · Ote-Ote Suroboyo',
    ],
    teasersEn: [
      'Madiun · Peanut Pecel',
      'Surabaya · Crispy Ote-Ote',
    ],
  },
  {
    id: 'nsr',
    code: 'NSR',
    available: false,
    color: '#C8AC54',
    lipColor: '#8D762D',
    textColor: '#3A1804',
    nameId: 'Nusantara',
    nameEn: 'Archipelago',
    subtitleId: 'Tur Lintas Pulau Indonesia',
    subtitleEn: 'Cross-Island Culinary Tour',
    teasersId: [
      'Palembang · Pempek & Cuko',
      'Makassar · Jalangkote Renyah',
      'Manado · Panada Pedas',
    ],
    teasersEn: [
      'Palembang · Pempek & Cuko',
      'Makassar · Crispy Jalangkote',
      'Manado · Spicy Panada',
    ],
  },
];

export function getSagaProvinceTab(tabId: SagaProvinceTabId): SagaProvinceTabDef {
  return SAGA_PROVINCE_TABS.find((t) => t.id === tabId) ?? SAGA_PROVINCE_TABS[0];
}

// === Deterministic Vertical S-Curve Map Layout (South → North Climb) ===
export const SAGA_NODE_SPACING_Y = 122;
export const SAGA_CHAPTER_EXTRA_GAP = 64;
export const SAGA_MAP_BOTTOM_PAD = 250;
export const SAGA_MAP_TOP_PAD = 260;

export interface SagaNodeLayout {
  stageId: number;
  chapterIndex: number;
  nodeIndex: number;
  x: number;
  worldY: number;
  isBoss: boolean;
}

export interface SagaPostcardLayout {
  chapterIndex: number;
  boardId: BoardId;
  x: number;
  worldY: number;
  w: number;
  h: number;
  angleRad: number;
}

export interface SagaVaultLayout {
  starsRequired: number;
  coins: number;
  x: number;
  worldY: number;
  anchorStageId: number;
  anchorX: number;
  anchorY: number;
  badge?: 'juragan_tur' | 'golden_crown' | 'sultan_pedas';
}

export interface SagaMapLayout {
  totalHeight: number;
  nodes: SagaNodeLayout[];
  postcards: SagaPostcardLayout[];
  vaults: SagaVaultLayout[];
  chapterBounds: Array<{ chapterIndex: number; topY: number; bottomY: number; midY: number }>;
}

const cachedBandungLayouts: Partial<Record<SagaDifficulty, SagaMapLayout>> = {};

export function getSagaMapLayout(
  regionId: RegionId = 'bandung',
  difficulty: SagaDifficulty = 'normal',
): SagaMapLayout {
  if (regionId === 'bandung' && cachedBandungLayouts[difficulty]) {
    return cachedBandungLayouts[difficulty]!;
  }

  const region = SAGA_REGIONS[regionId];
  const stageList =
    difficulty === 'pedas' ? BANDUNG_PEDAS_STAGES : BANDUNG_NORMAL_STAGES;
  const vaultList =
    difficulty === 'pedas' ? SAGA_PEDAS_STAR_VAULTS : SAGA_STAR_VAULTS;
  const nodeCount = stageList.length;
  const chapterGaps = Math.max(0, region.chapters.length - 1);
  const totalHeight =
    SAGA_MAP_TOP_PAD +
    SAGA_MAP_BOTTOM_PAD +
    (nodeCount - 1) * SAGA_NODE_SPACING_Y +
    chapterGaps * SAGA_CHAPTER_EXTRA_GAP;

  const nodes: SagaNodeLayout[] = [];
  const chapterMinY: number[] = region.chapters.map(() => totalHeight);
  const chapterMaxY: number[] = region.chapters.map(() => 0);

  let cursorY = totalHeight - SAGA_MAP_BOTTOM_PAD;
  for (let i = 0; i < nodeCount; i += 1) {
    const stage = stageList[i];
    if (i > 0) {
      const prevStage = stageList[i - 1];
      cursorY -= SAGA_NODE_SPACING_Y;
      if (prevStage.chapterIndex !== stage.chapterIndex) {
        cursorY -= SAGA_CHAPTER_EXTRA_GAP;
      }
    }
    // Gentle organic S-curve inside notebook paper (x=152..360)
    const wave = Math.sin(i * 0.88 + 0.35);
    const x = Math.round(SAGA_PAPER_CENTER + wave * 104);
    nodes.push({
      stageId: stage.id,
      chapterIndex: stage.chapterIndex,
      nodeIndex: stage.nodeIndex,
      x,
      worldY: cursorY,
      isBoss: stage.isBoss,
    });
    if (cursorY < chapterMinY[stage.chapterIndex]) chapterMinY[stage.chapterIndex] = cursorY;
    if (cursorY > chapterMaxY[stage.chapterIndex]) chapterMaxY[stage.chapterIndex] = cursorY;
  }

  const chapterBounds = region.chapters.map((ch) => {
    const topY = Math.max(0, chapterMinY[ch.index] - 88);
    const bottomY = Math.min(totalHeight, chapterMaxY[ch.index] + 88);
    return {
      chapterIndex: ch.index,
      topY,
      bottomY,
      midY: (topY + bottomY) * 0.5,
    };
  });

  // Landmark Postcards nestled on the opposite side of the chapter's middle road pocket (x=44..468)
  const postcards: SagaPostcardLayout[] = region.chapters.map((ch) => {
    const midNode = nodes[ch.index * 5 + 2];
    const placeRight = midNode.x < SAGA_PAPER_CENTER;
    const w = 164;
    const h = 120;
    const x = placeRight ? 304 : 44;
    const worldY = midNode.worldY - h * 0.5 - 12;
    const angleRad = placeRight ? 0.055 : -0.055;
    return {
      chapterIndex: ch.index,
      boardId: ch.boardId,
      x,
      worldY,
      w,
      h,
      angleRad,
    };
  });

  // Star Vault chests perched on dotted side spurs strictly inside notebook paper (x=46..466)
  const vaultAnchorIndices = [4, 11, 19, 28, 34];
  const vaults: SagaVaultLayout[] = vaultList.map((v, idx) => {
    const anchor = nodes[Math.min(nodes.length - 1, vaultAnchorIndices[idx])];
    const placeRight = anchor.x < SAGA_PAPER_CENTER;
    const vx = placeRight ? Math.min(430, anchor.x + 132) : Math.max(82, anchor.x - 132);
    return {
      starsRequired: v.starsRequired,
      coins: v.coins,
      x: vx,
      worldY: anchor.worldY - 12,
      anchorStageId: anchor.stageId,
      anchorX: anchor.x,
      anchorY: anchor.worldY,
      badge: v.badge,
    };
  });

  const layout: SagaMapLayout = {
    totalHeight,
    nodes,
    postcards,
    vaults,
    chapterBounds,
  };
  if (regionId === 'bandung') {
    cachedBandungLayouts[difficulty] = layout;
  }
  return layout;
}

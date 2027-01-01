import type {
  BowlId,
  PlateId,
  SaveData,
  TopperId,
} from '../types/contracts';

export interface PlateDef {
  id: PlateId;
  price: number;
  accentColor: string;
}

export interface BowlDef {
  id: BowlId;
  price: number;
  accentColor: string;
}

export interface TopperDef {
  id: TopperId;
  price: number;
  accentColor: string;
  atlasIndex: number; // -1 for 'none'
  freeAtBandungStars?: number;
}

export interface AtlasRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const TOPPER_ATLAS_RECTS: Record<Exclude<TopperId, 'none'>, AtlasRect> = {
  kerupuk_putih: { sx: 0, sy: 0, sw: 128, sh: 128 },
  tusuk_gedung_sate: { sx: 128, sy: 0, sw: 128, sh: 128 },
  mahkota_juragan: { sx: 256, sy: 0, sw: 128, sh: 128 },
};

// Total paid Meja Saji sink = 6700 (plates) + 2750 (bowls) + 750 (toppers) = 10,200 Koin
export const PLATE_LIST: readonly PlateDef[] = [
  { id: 'piring_ayam_jago', price: 0, accentColor: '#DC2626' },
  { id: 'piring_anyaman_bambu', price: 850, accentColor: '#4D8B31' },
  { id: 'piring_keramik_cirebon', price: 1400, accentColor: '#2563EB' },
  { id: 'piring_batik_jogja', price: 1950, accentColor: '#92400E' },
  { id: 'piring_sultan_emas', price: 2500, accentColor: '#D97706' },
];

export const PLATE_DEFS: Record<PlateId, PlateDef> = {
  piring_ayam_jago: PLATE_LIST[0],
  piring_anyaman_bambu: PLATE_LIST[1],
  piring_keramik_cirebon: PLATE_LIST[2],
  piring_batik_jogja: PLATE_LIST[3],
  piring_sultan_emas: PLATE_LIST[4],
};

export const BOWL_LIST: readonly BowlDef[] = [
  { id: 'mangkok_kacang', price: 0, accentColor: '#B45309' },
  { id: 'cobek_batu_sambal', price: 600, accentColor: '#DC2626' },
  { id: 'mangkok_cuko_palembang', price: 950, accentColor: '#4B2E1E' },
  { id: 'mangkok_kuah_emas', price: 1200, accentColor: '#D97706' },
];

export const BOWL_DEFS: Record<BowlId, BowlDef> = {
  mangkok_kacang: BOWL_LIST[0],
  cobek_batu_sambal: BOWL_LIST[1],
  mangkok_cuko_palembang: BOWL_LIST[2],
  mangkok_kuah_emas: BOWL_LIST[3],
};

export const TOPPER_LIST: readonly TopperDef[] = [
  { id: 'none', price: 0, accentColor: '#94A3B8', atlasIndex: -1 },
  { id: 'kerupuk_putih', price: 300, accentColor: '#F59E0B', atlasIndex: 0 },
  { id: 'tusuk_gedung_sate', price: 450, accentColor: '#B45309', atlasIndex: 1 },
  {
    id: 'mahkota_juragan',
    price: 0,
    accentColor: '#FACC15',
    atlasIndex: 2,
    freeAtBandungStars: 210,
  },
];

export const TOPPER_DEFS: Record<TopperId, TopperDef> = {
  none: TOPPER_LIST[0],
  kerupuk_putih: TOPPER_LIST[1],
  tusuk_gedung_sate: TOPPER_LIST[2],
  mahkota_juragan: TOPPER_LIST[3],
};

export const MEJA_SAJI_TOTAL_SINK =
  PLATE_LIST.reduce((s, p) => s + p.price, 0) +
  BOWL_LIST.reduce((s, b) => s + b.price, 0) +
  TOPPER_LIST.reduce((s, t) => s + t.price, 0);

export function isTopperMilestoneUnlocked(save: SaveData, topperId: TopperId): boolean {
  const def = TOPPER_DEFS[topperId];
  if (!def.freeAtBandungStars) return false;
  let bdgStars = 0;
  const stars = save.saga.regions.bandung?.stars ?? {};
  for (const k of Object.keys(stars)) {
    bdgStars += Math.min(3, Math.max(0, stars[k] ?? 0));
  }
  return bdgStars >= def.freeAtBandungStars;
}

export function countOwnedNonDefaultMejaSaji(save: SaveData): number {
  const p = save.unlockedPlates.filter((id) => id !== 'piring_ayam_jago').length;
  const b = save.unlockedBowls.filter((id) => id !== 'mangkok_kacang').length;
  const t = save.unlockedToppers.filter((id) => id !== 'none').length;
  return p + b + t;
}

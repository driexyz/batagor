import type { BladeId, BoardId, ComedyEntityId, Locale } from '../types/contracts';

export interface TranslationBundle {
  localeCode: string;
  toggleLangLabel: string;
  titleMain: string;
  titleSub: string;
  modeClassic: string;
  modeClassicDesc: string;
  modeArcade: string;
  modeArcadeDesc: string;
  bestLabel: string;
  shopButton: string;
  coinUnit: string;
  scoreLabel: string;
  timeLabel: string;
  livesLabel: string;
  frenzyBarLabel: string;
  kuahBarLabel: string;
  kuahTitle: string;
  kuahSubHeal: string;
  kuahSubFull: string;
  kuahSubArcade: string;
  kuahTimerFrozen: string;
  pareTitle: string;
  pareSubClassic: string;
  pareSubArcade: string;
  cimolPopCallout: string;
  shopPageLabel: string;
  goldenHintLabel: string;
  pauseTitle: string;
  resumeButton: string;
  restartButton: string;
  homeButton: string;
  soundOn: string;
  soundOff: string;
  reviveTitle: string;
  reviveSub: string;
  reviveWatchAd: string;
  reviveSkip: string;
  gameOverTitle: string;
  gameOverLives: string;
  gameOverBomb: string;
  gameOverTime: string;
  newBestBadge: string;
  finalScoreLabel: string;
  coinsEarnedLabel: string;
  doubleCoinsButton: string;
  doubleCoinsShort: string;
  doubleCoinsClaimed: string;
  shareButton: string;
  playAgainButton: string;
  rankLabel: string;
  rankPemula: string;
  rankTukang: string;
  rankJuragan: string;
  rankMaster: string;
  shopTitle: string;
  shopBack: string;
  shopTabBlades: string;
  shopTabBoards: string;
  shopSwipeTestHint: string;
  shopFreeCoins: string;
  shopEquipped: string;
  shopEquip: string;
  shopBuy: string;
  shopNotEnough: string;
  shopUnlockedToast: string;
  comboMantap: string;
  comboMantapSub: string;
  comboRaoseun: string;
  comboRaoseunSub: string;
  comboLadaPisan: string;
  comboLadaPisanSub: string;
  comboGaskeun: string;
  comboGaskeunSub: string;
  frenzyTitle: string;
  frenzySub: string;
  goldenTitle: string;
  goldenSub: string;
  gosongTitle: string;
  gosongSub: string;
  cabaiTitle: string;
  cabaiSub: string;
  missCallout: string;
  comedyTitles: Record<ComedyEntityId, string>;
  comedySubs: Record<ComedyEntityId, string>;
  platingComedyBadge: string;
  platingComedyShort: string;
  revisitToastEducation: string;
  revisitToastDesktop: string;
  shareToastOk: string;
  shareToastSim: string;
  shareToastFail: string;
  shareMessageTemplate: string;
  adClosedEarly: string;
  adUnavailable: string;
  adGrantedCoins: string;
  adRevivedToast: string;
  adDoubledToast: string;
  bladeNames: Record<BladeId, string>;
  bladeTaglines: Record<BladeId, string>;
  boardNames: Record<BoardId, string>;
  boardTaglines: Record<BoardId, string>;
  landmarkTitles: Record<BoardId, string>;
  landmarkFacts: Record<BoardId, string>;
  serveHeadline: string;
  serveSubtitle: string;
  serveEmptyTitle: string;
  serveEmptySub: string;
  serveBombTag: string;
  portionHemat: string;
  portionSpesial: string;
  portionJuragan: string;
  portionGunung: string;
  mountainHeightCm: string;
  mountainHeightM: string;
  flexViewButton: string;
  flexViewBackHint: string;
  platedCountLabel: string;
  tapToSkipHint: string;
  introReadyCallout: string;
  introLocationBadge: string;
  swipeHint: string;
  watchHazardsHint: string;
  sliceToPlayHint: string;
  pausedHint: string;
}

const EN_BUNDLE: TranslationBundle = {
  localeCode: 'EN',
  toggleLangLabel: 'EN',
  titleMain: 'BATAGOR MASTER',
  titleSub: 'Bandung Street-Food Slicer',
  modeClassic: 'CLASSIC',
  modeClassicDesc: '3 Lives • Dodge Cabai',
  modeArcade: 'ARCADE RUSH',
  modeArcadeDesc: '60s • Non-Stop Slices',
  bestLabel: 'BEST',
  shopButton: 'WARUNG SHOP',
  coinUnit: 'Koin',
  scoreLabel: 'SCORE',
  timeLabel: 'TIME',
  livesLabel: 'LIVES',
  frenzyBarLabel: 'BUMBU FRENZY 2×',
  kuahBarLabel: 'WARM BROTH!',
  kuahTitle: 'HOT BROTH!',
  kuahSubHeal: 'Warm & cozy! +1 LIFE',
  kuahSubFull: 'Warm & cozy! +10 PTS & +5 COINS',
  kuahSubArcade: 'Warm & cozy! TIMER PAUSED!',
  kuahTimerFrozen: 'PAUSED',
  pareTitle: 'SO BITTER!',
  pareSubClassic: '-5 PTS',
  pareSubArcade: '-5 PTS • -3s',
  cimolPopCallout: 'POP!',
  shopPageLabel: 'PAGE {cur}/{max}',
  goldenHintLabel: 'SLASH!',
  pauseTitle: 'PAUSED',
  resumeButton: 'RESUME',
  restartButton: 'RESTART',
  homeButton: 'HOME',
  soundOn: 'SFX ON',
  soundOff: 'MUTED',
  reviveTitle: 'KADÉ LADA!',
  reviveSub: 'Spicy cabai boom! Save your run?',
  reviveWatchAd: 'REVIVE (AD)',
  reviveSkip: 'END RUN',
  gameOverTitle: 'ORDER UP!',
  gameOverLives: 'ORDER UP!',
  gameOverBomb: 'TOO SPICY!',
  gameOverTime: "TIME'S UP!",
  newBestBadge: 'NEW BEST!',
  finalScoreLabel: 'SCORE',
  coinsEarnedLabel: 'KOIN EARNED',
  doubleCoinsButton: '2× KOIN (AD)',
  doubleCoinsShort: '2× AD',
  doubleCoinsClaimed: '2× CLAIMED',
  shareButton: 'SHARE',
  playAgainButton: 'PLAY AGAIN',
  rankLabel: 'RANK',
  rankPemula: 'Pemula',
  rankTukang: 'Tukang Batagor',
  rankJuragan: 'Juragan Bandung',
  rankMaster: 'Master Batagor!',
  shopTitle: 'WARUNG SHOP',
  shopBack: 'BACK',
  shopTabBlades: 'BLADES',
  shopTabBoards: 'BOARDS',
  shopSwipeTestHint: 'SWIPE HERE TO TEST BLADE',
  shopFreeCoins: 'FREE +100 KOIN (AD)',
  shopEquipped: 'EQUIPPED',
  shopEquip: 'EQUIP',
  shopBuy: 'BUY',
  shopNotEnough: 'Need more Koin Kacang!',
  shopUnlockedToast: 'Unlocked {item}!',
  comboMantap: 'MANTAP!',
  comboMantapSub: '3× COMBO',
  comboRaoseun: 'RAOS PISAN!',
  comboRaoseunSub: '4× COMBO',
  comboLadaPisan: 'LADA PISAN!',
  comboLadaPisanSub: '{n}× COMBO',
  comboGaskeun: 'GASKEUN!',
  comboGaskeunSub: '{n}× COMBO',
  frenzyTitle: 'BUMBU FRENZY!',
  frenzySub: '2× SCORE!',
  goldenTitle: 'BATAGOR EMAS!',
  goldenSub: 'SLASH FAST!',
  gosongTitle: 'BURNT TUTUNG!',
  gosongSub: '-5 PTS',
  cabaiTitle: 'KADÉ LADA!',
  cabaiSub: '-10 PTS',
  missCallout: 'MISS!',
  comedyTitles: {
    cicak: 'GECKO TAIL!',
    kecoa: 'FLYING ROACH!!',
    pesawat_kertas: 'PAPER PLANE!',
    garpu_somay: 'SIOMAY FORK!',
    telor_mentah: 'RAW EGG!',
    sendal_jepit: "KID'S FLIP-FLOP!",
  },
  comedySubs: {
    cicak: 'Still wiggling! -3 PTS',
    kecoa: 'EEK! PANIC! -3 PTS',
    pesawat_kertas: 'Stray note! -3 PTS',
    garpu_somay: 'CLANG! Dull blade! -3 PTS',
    telor_mentah: 'SPLAT! Yolk mess! -3 PTS',
    sendal_jepit: 'SLAP! Whose sandal?! -3 PTS',
  },
  platingComedyBadge: '{n} RANDOM PROPS!',
  platingComedyShort: '+{n} PROPS',
  revisitToastEducation: 'Revisit Bonus: +{coins} Koin Kacang!',
  revisitToastDesktop: 'Shortcut Bonus: +{coins} Koin Kacang!',
  shareToastOk: 'Score shared!',
  shareToastSim: 'Share preview sent!',
  shareToastFail: 'Share unavailable',
  shareMessageTemplate: 'I scored {score} in Batagor Master ({mode})! Beat my slice!',
  adClosedEarly: 'Ad closed early',
  adUnavailable: 'Ad unavailable',
  adGrantedCoins: '+{coins} Koin Kacang!',
  adRevivedToast: 'Revived! Keep slicing!',
  adDoubledToast: 'Coins doubled!',
  bladeNames: {
    pisau_dapur: 'Pisau Dapur',
    golok_sunda: 'Golok Sunda',
    sodet_wajan: 'Sodet Wajan',
    sumpit_emas: 'Sumpit Emas',
    gunting_gerobak: 'Vendor Shears',
  },
  bladeTaglines: {
    pisau_dapur: 'Crisp Silver Edge',
    golok_sunda: 'Jade Bamboo Slash',
    sodet_wajan: 'Sizzling Wok Flame',
    sumpit_emas: 'Royal Starlight Trail',
    gunting_gerobak: 'Twin Steel & Crispy Sparks',
  },
  boardNames: {
    gerobak_klasik: 'Gerobak',
    braga_night: 'Braga Night',
    alunalun_festival: 'Alun-Alun',
    gedung_sate: 'Gedung Sate',
    sudirman_cibadak: 'Cibadak Night',
    pasupati: 'Pasupati',
    lembang: 'Lembang',
  },
  boardTaglines: {
    gerobak_klasik: 'Warm Wood Cart',
    braga_night: 'Neon Street Lights',
    alunalun_festival: 'Bandung Lantern Fest',
    gedung_sate: 'Iconic 6-Skewer Spire',
    sudirman_cibadak: 'Lantern Food Alley',
    pasupati: 'Cable-Stayed Night Sky',
    lembang: 'Misty Pine Highlands',
  },
  landmarkTitles: {
    gerobak_klasik: 'CIBADAK STREET FOOD',
    braga_night: 'JALAN BRAGA',
    alunalun_festival: 'ALUN-ALUN BANDUNG',
    gedung_sate: 'GEDUNG SATE',
    sudirman_cibadak: 'SUDIRMAN & CIBADAK',
    pasupati: 'FLYOVER PASUPATI',
    lembang: 'LEMBANG HIGHLANDS',
  },
  landmarkFacts: {
    gerobak_klasik: 'Crispy Bandung Batagor heritage since 1968',
    braga_night: 'Historic Art Deco boulevard of Paris van Java',
    alunalun_festival: 'City square & Masjid Raya twin minarets',
    gedung_sate: 'Est. 1920 · 6-skewer spire = 6 million guilders',
    sudirman_cibadak: 'Legendary night lantern alley of Bandung snacks',
    pasupati: 'Mochtar Kusumaatmadja iconic cable-stayed bridge',
    lembang: 'Cool pines & Tangkuban Parahu volcano vista',
  },
  serveHeadline: 'BON APPÉTIT!',
  serveSubtitle: 'Wilujeng Tuang!',
  serveEmptyTitle: 'EMPTY PLATE!',
  serveEmptySub: 'Slice some batagor first!',
  serveBombTag: 'EXTRA SPICY!',
  portionHemat: 'Snack Portion',
  portionSpesial: 'Special Portion',
  portionJuragan: 'Juragan Mountain!',
  portionGunung: 'BATAGOR EVEREST!',
  mountainHeightCm: '{cm} cm TALL',
  mountainHeightM: '{m} m TALL',
  flexViewButton: 'FLEX VIEW',
  flexViewBackHint: 'TAP ANYWHERE TO RETURN',
  platedCountLabel: '{n} SLICED',
  tapToSkipHint: 'TAP TO SKIP',
  introReadyCallout: 'READY? SLICE!',
  introLocationBadge: 'BANDUNG, WEST JAVA',
  swipeHint: 'Swipe snacks • Combo 3+!',
  watchHazardsHint: 'Avoid Cabai & Gosong!',
  sliceToPlayHint: 'Tap or Slice a Mode!',
  pausedHint: 'Gerobak is on standby',
};

const ID_BUNDLE: TranslationBundle = {
  localeCode: 'ID',
  toggleLangLabel: 'ID',
  titleMain: 'BATAGOR MASTER',
  titleSub: 'Iris Kuliner Bandung',
  modeClassic: 'KLASIK',
  modeClassicDesc: '3 Nyawa • Hindari Cabai',
  modeArcade: 'SERBU WAKTU',
  modeArcadeDesc: '60d • Iris Tanpa Henti',
  bestLabel: 'REKOR',
  shopButton: 'TOKO WARUNG',
  coinUnit: 'Koin',
  scoreLabel: 'SKOR',
  timeLabel: 'WAKTU',
  livesLabel: 'NYAWA',
  frenzyBarLabel: 'BUMBU FRENZY 2×',
  kuahBarLabel: 'KUAH HANEUT!',
  kuahTitle: 'BATAGOR KUAH!',
  kuahSubHeal: 'Haneut pisan! +1 NYAWA',
  kuahSubFull: 'Haneut pisan! +10 POIN & +5 KOIN',
  kuahSubArcade: 'Haneut pisan! WAKTU JEDA!',
  kuahTimerFrozen: 'JEDA',
  pareTitle: 'PAHIT PISAN!',
  pareSubClassic: '-5 POIN',
  pareSubArcade: '-5 POIN • -3d',
  cimolPopCallout: 'MELETUS!',
  shopPageLabel: 'HAL {cur}/{max}',
  goldenHintLabel: 'IRIS!',
  pauseTitle: 'JEDA',
  resumeButton: 'LANJUT',
  restartButton: 'ULANGI',
  homeButton: 'BERANDA',
  soundOn: 'SUARA ON',
  soundOff: 'BISU',
  reviveTitle: 'KADÉ LADA!',
  reviveSub: 'Kena bom cabai! Lanjut main?',
  reviveWatchAd: 'BANGKIT (IKLAN)',
  reviveSkip: 'AKHIRI',
  gameOverTitle: 'LARIS MANIS!',
  gameOverLives: 'LARIS MANIS!',
  gameOverBomb: 'KEPEDESAN!',
  gameOverTime: 'WAKTU HABIS!',
  newBestBadge: 'REKOR BARU!',
  finalScoreLabel: 'SKOR',
  coinsEarnedLabel: 'KOIN DIDAPAT',
  doubleCoinsButton: '2× KOIN (IKLAN)',
  doubleCoinsShort: '2× IKLAN',
  doubleCoinsClaimed: '2× DIKLAIM',
  shareButton: 'BAGIKAN',
  playAgainButton: 'MAIN LAGI',
  rankLabel: 'GELAR',
  rankPemula: 'Pemula',
  rankTukang: 'Tukang Batagor',
  rankJuragan: 'Juragan Bandung',
  rankMaster: 'Master Batagor!',
  shopTitle: 'TOKO WARUNG',
  shopBack: 'KEMBALI',
  shopTabBlades: 'PISAU',
  shopTabBoards: 'TALENAN',
  shopSwipeTestHint: 'USAP DI SINI UNTUK COBA',
  shopFreeCoins: 'GRATIS +100 KOIN (IKLAN)',
  shopEquipped: 'DIPAKAI',
  shopEquip: 'PAKAI',
  shopBuy: 'BELI',
  shopNotEnough: 'Koin Kacang kurang!',
  shopUnlockedToast: '{item} terbuka!',
  comboMantap: 'MANTAP!',
  comboMantapSub: 'KOMBO 3×',
  comboRaoseun: 'RAOS PISAN!',
  comboRaoseunSub: 'KOMBO 4×',
  comboLadaPisan: 'LADA PISAN!',
  comboLadaPisanSub: 'KOMBO {n}×',
  comboGaskeun: 'GASKEUN!',
  comboGaskeunSub: 'KOMBO {n}×',
  frenzyTitle: 'BUMBU FRENZY!',
  frenzySub: 'SKOR 2×!',
  goldenTitle: 'BATAGOR EMAS!',
  goldenSub: 'IRIS CEPAT!',
  gosongTitle: 'ADUH TUTUNG!',
  gosongSub: '-5 POIN',
  cabaiTitle: 'KADÉ LADA!',
  cabaiSub: '-10 POIN',
  missCallout: 'LEWAT!',
  comedyTitles: {
    cicak: 'BUNTUT CICAK!',
    kecoa: 'KECOA TERBANG!!',
    pesawat_kertas: 'PESAWAT KERTAS!',
    garpu_somay: 'GARPU SOMAY!',
    telor_mentah: 'TELOR MENTAH!',
    sendal_jepit: 'SENDAL BOCIL!',
  },
  comedySubs: {
    cicak: 'Goyang sorangan! -3 POIN',
    kecoa: 'HIYAAA! GELI! -3 POIN',
    pesawat_kertas: 'Surat nyasar! -3 POIN',
    garpu_somay: 'TING! Pisau tumpul! -3 POIN',
    telor_mentah: 'CEPLOK! Amis, Mang! -3 POIN',
    sendal_jepit: 'PLAK! Sendal siapa?! -3 POIN',
  },
  platingComedyBadge: 'ADA {n} BARANG NYASAR!',
  platingComedyShort: '+{n} NYASAR',
  revisitToastEducation: 'Bonus Kembali: +{coins} Koin Kacang!',
  revisitToastDesktop: 'Bonus Pintasan: +{coins} Koin Kacang!',
  shareToastOk: 'Skor dibagikan!',
  shareToastSim: 'Pratinjau bagikan terkirim!',
  shareToastFail: 'Gagal membagikan',
  shareMessageTemplate: 'Skorku {score} di Batagor Master ({mode})! Berani kalahin?',
  adClosedEarly: 'Iklan ditutup terlalu cepat',
  adUnavailable: 'Iklan tidak tersedia',
  adGrantedCoins: '+{coins} Koin Kacang!',
  adRevivedToast: 'Bangkit! Gas terus!',
  adDoubledToast: 'Koin digandakan!',
  bladeNames: {
    pisau_dapur: 'Pisau Dapur',
    golok_sunda: 'Golok Sunda',
    sodet_wajan: 'Sodet Wajan',
    sumpit_emas: 'Sumpit Emas',
    gunting_gerobak: 'Gunting Gerobak',
  },
  bladeTaglines: {
    pisau_dapur: 'Kilau Baja Tajam',
    golok_sunda: 'Tebasan Bambu Giok',
    sodet_wajan: 'Api Wajan Membara',
    sumpit_emas: 'Jejak Bintang Emas',
    gunting_gerobak: 'Bilah Ganda & Percikan Kerak',
  },
  boardNames: {
    gerobak_klasik: 'Gerobak',
    braga_night: 'Malam Braga',
    alunalun_festival: 'Alun-Alun',
    gedung_sate: 'Gedung Sate',
    sudirman_cibadak: 'Cibadak Night',
    pasupati: 'Pasupati',
    lembang: 'Lembang',
  },
  boardTaglines: {
    gerobak_klasik: 'Talenan Kayu Hangat',
    braga_night: 'Nuansa Malam Bandung',
    alunalun_festival: 'Festival Lentera',
    gedung_sate: 'Ikon 6 Tusuk Sate',
    sudirman_cibadak: 'Gang Lampion Kuliner',
    pasupati: 'Jembatan Kabel Malam',
    lembang: 'Hawa Sejuk Pegunungan',
  },
  landmarkTitles: {
    gerobak_klasik: 'KULINER CIBADAK',
    braga_night: 'JALAN BRAGA',
    alunalun_festival: 'ALUN-ALUN BANDUNG',
    gedung_sate: 'GEDUNG SATE',
    sudirman_cibadak: 'SUDIRMAN & CIBADAK',
    pasupati: 'FLYOVER PASUPATI',
    lembang: 'LEMBANG & TANGKUBAN',
  },
  landmarkFacts: {
    gerobak_klasik: 'Jajanan legendaris Batagor Bandung sejak 1968',
    braga_night: 'Koridor Art Deco bersejarah Paris van Java',
    alunalun_festival: 'Jantung kota & menara kembar Masjid Raya',
    gedung_sate: 'Dibangun 1920 · 6 tusuk sate = 6 juta gulden',
    sudirman_cibadak: 'Surga jajanan malam penuh lampion merah-emas',
    pasupati: 'Jembatan Mochtar Kusumaatmadja kebanggaan Bandung',
    lembang: 'Hutan pinus sejuk & siluet Tangkuban Parahu',
  },
  serveHeadline: 'SELAMAT MAKAN!',
  serveSubtitle: 'Wilujeng tuang, Mang!',
  serveEmptyTitle: 'PIRING KOSONG!',
  serveEmptySub: 'Iris batagor dulu, Mang!',
  serveBombTag: 'KEPEDESAN!',
  portionHemat: 'Porsi Hemat',
  portionSpesial: 'Porsi Spesial',
  portionJuragan: 'Porsi Juragan!',
  portionGunung: 'GUNUNG BATAGOR!',
  mountainHeightCm: 'TINGGI {cm} cm',
  mountainHeightM: 'TINGGI {m} m',
  flexViewButton: 'PAMER PIRING',
  flexViewBackHint: 'KETUK UNTUK KEMBALI',
  platedCountLabel: '{n} POTONG',
  tapToSkipHint: 'KETUK UNTUK LEWATI',
  introReadyCallout: 'SIAP? GASKEUN!',
  introLocationBadge: 'BANDUNG, JAWA BARAT',
  swipeHint: 'Iris jajanan • Kombo 3+!',
  watchHazardsHint: 'Hindari Cabai & Gosong!',
  sliceToPlayHint: 'Ketuk atau Iris Mode!',
  pausedHint: 'Gerobak lagi istirahat',
};

export const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: EN_BUNDLE,
  id: ID_BUNDLE,
};

export function getStrings(locale: Locale): TranslationBundle {
  return locale === 'id' ? ID_BUNDLE : EN_BUNDLE;
}

export function detectDefaultLocale(hint?: string): Locale {
  if (!hint) {
    return 'en';
  }
  const lower = hint.toLowerCase();
  if (
    lower.startsWith('id') ||
    lower.startsWith('in') ||
    lower.startsWith('ms') ||
    lower.startsWith('su')
  ) {
    return 'id';
  }
  return 'en';
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  let out = template;
  for (const key of Object.keys(vars)) {
    out = out.split(`{${key}}`).join(String(vars[key]));
  }
  return out;
}

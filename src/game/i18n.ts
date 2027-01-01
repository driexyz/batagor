import type {
  AchievementId,
  BladeId,
  BoardId,
  BowlId,
  ComedyEntityId,
  DailyMissionKind,
  EntityId,
  Locale,
  PlateId,
  SliceableEntityId,
  TitleBadgeId,
  TopperId,
} from '../types/contracts';
import type { SagaArchetype, SagaHazardId } from './sagaCatalog';

export interface TranslationBundle {
  localeCode: string;
  toggleLangLabel: string;
  titleMain: string;
  titleSub: string;
  modeClassic: string;
  modeClassicDesc: string;
  modeArcade: string;
  modeArcadeDesc: string;
  modeSaga: string;
  modeSagaDesc: string;
  dailyMissionsButton: string;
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
  shareCardButton: string;
  shareCardSavedToast: string;
  shareCardCrownTag: string;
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
  shopTabSajian: string;
  shopSajianPlates: string;
  shopSajianBowls: string;
  shopSajianToppers: string;
  shopMilestone210: string;
  shopSwipeTestHint: string;
  shopFreeCoins: string;
  shopEquipped: string;
  shopEquip: string;
  shopBuy: string;
  shopNotEnough: string;
  shopUnlockedToast: string;
  plateNames: Record<PlateId, string>;
  bowlNames: Record<BowlId, string>;
  topperNames: Record<TopperId, string>;
  comboMantap: string;
  comboMantapSub: string;
  comboRaoseun: string;
  comboRaoseunSub: string;
  comboWareugPisan: string;
  comboWareugPisanSub: string;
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
  snackNames: Record<SliceableEntityId, string>;
  hazardNames: Record<SagaHazardId, string>;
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
  // v1.5.0 Tur Kuliner Bandung (Saga Map)
  sagaMapTitle: string;
  sagaChapterPrefix: string;
  sagaContinueStage: string;
  sagaLockedToast: string;
  sagaBossBadge: string;
  sagaActivePin: string;
  sagaSheetStart: string;
  sagaSheetOrderHeader: string;
  sagaSheetHazardWarn: string;
  sagaSheetSafeHint: string;
  sagaSheetBladeLabel: string;
  sagaSheetChangeBlade: string;
  sagaStageLabel: string;
  sagaArchetypeNames: Record<SagaArchetype, string>;
  sagaGoalScore: string;
  sagaGoalSnacks: string;
  sagaGoalCombos: string;
  sagaGoalPlate: string;
  sagaGoalGold: string;
  sagaGoalClean: string;
  sagaGoalBoss: string;
  sagaBossPhase1: string;
  sagaBossPhase2: string;
  sagaBossPhase3: string;
  sagaVaultReady: string;
  sagaVaultClaimed: string;
  sagaVaultNeedStars: string;
  sagaVaultClaimToast: string;
  sagaBossChestToast: string;
  sagaStageNext: string;
  sagaStageRetry: string;
  sagaMapButton: string;
  sagaVictoryTitle: string;
  sagaFailTitle: string;
  sagaFailSub: string;
  sagaNearMissTitle: string;
  sagaNearMissSubTime: string;
  sagaNearMissSubStrike: string;
  sagaNearMissBtn: string;
  sagaShareTemplate: string;
  sagaBossTopLabel: string;
  sagaPassportTitle: string;
  sagaComingSoonStamp: string;
  sagaComingSoonToast: string;
  sagaComingSoonHint: string;
  sagaComingSoonBackBtn: string;
  sagaComingSoonMenuLabel: string;
  // v1.5.0 Daily Missions
  dailyTitle: string;
  dailySubtitle: string;
  dailyClaim: string;
  dailyClaimed: string;
  dailyBonusTitle: string;
  dailyBonusSub: string;
  dailyToastComplete: string;
  dailyToastClaimed: string;
  dailyMissionTemplates: Record<DailyMissionKind, string>;
  // v1.6.0 Voice SFX, Mode Pedas, Daily Challenge, Mercy Boost & Liga Juragan
  voiceOn: string;
  voiceOff: string;
  sagaDiffNormal: string;
  sagaDiffPedas: string;
  sagaPedasLockedToast: string;
  sagaPedasHeaderTag: string;
  dailyChallengeButton: string;
  dailyChallengeTitle: string;
  dailyChallengeSub: string;
  dailyChallengePlay: string;
  dailyChallengeReplay: string;
  dailyChallengeStreakLabel: string;
  dailyChallengeBestStreak: string;
  dailyChallengeChest3: string;
  dailyChallengeChest7: string;
  dailyChallengeClearedTag: string;
  dailyChallengeToastClaim: string;
  dailyChallengeGoalHeader: string;
  dailyHubTitle: string;
  dailyHubButton: string;
  dailyTabMissions: string;
  dailyTabChallenge: string;
  mercyBoostAdBtn: string;
  mercyBoostFreeBtn: string;
  mercyBoostActiveToast: string;
  mercyBoostSub: string;
  ligaButton: string;
  ligaTitle: string;
  ligaSub: string;
  ligaRecordsHeader: string;
  ligaAchievementsHeader: string;
  ligaGpgsLeaderboards: string;
  ligaGpgsAchievements: string;
  ligaGpgsLocalToast: string;
  ligaStatClassic: string;
  ligaStatArcade: string;
  ligaStatStars: string;
  ligaStatStreak: string;
  achievementUnlockedToast: string;
  achievementTitles: Record<AchievementId, string>;
  achievementDescs: Record<AchievementId, string>;
  // v1.8.0 Absen Warung, Buku Resep, Tur Jawa Barat, Share Card v2 & Polish
  dailyTabCheckIn: string;
  checkInTitle: string;
  checkInSub: string;
  checkInDayLabel: string;
  checkInClaimBtn: string;
  checkInClaimedTag: string;
  checkInRewardShield: string;
  checkInRewardTrial: string;
  checkInRewardDay7: string;
  checkInTrialToast: string;
  checkInShieldToast: string;
  kuponCutiLabel: string;
  kuponCutiBuyBtn: string;
  kuponCutiMaxTag: string;
  kuponCutiBoughtToast: string;
  kuponCutiAutoSaveToast: string;
  streakRescueBanner: string;
  streakRescueBtn: string;
  streakRescueSuccessToast: string;
  ligaTabTrophies: string;
  ligaTabRecipes: string;
  recipeUnknownName: string;
  recipeSlicedCount: string;
  recipeNextGoal: string;
  recipeMaxedTag: string;
  recipeClaimBtn: string;
  recipeTierNames: readonly [string, string, string, string, string];
  recipeLore: Record<EntityId, string>;
  modeSagaJbr: string;
  jbrLockedBanner: string;
  jbrTastingBanner: string;
  jbrTastingBadge: string;
  jbrTastingPlayBtn: string;
  jbrLockedToast: string;
  jbrPedasLockedToast: string;
  modeSagaJtg: string;
  modeSagaJtm: string;
  jtgLockedBanner: string;
  jtmLockedBanner: string;
  jtgTastingBanner: string;
  jtmTastingBanner: string;
  jtgLockedToast: string;
  jtmLockedToast: string;
  regionalPedasLockedToast: string;
  shopTrialBadge: string;
  nearMissionPill: string;
  day2HookPill: string;
  shareBonusToast: string;
  titleBadgeNames: Record<TitleBadgeId, string>;
  seblakCrunchCallout: string;
  nanasMagnetCallout: string;
  kupatSplitCallout: string;
  // v1.9.0 Shift Malam, Friend Challenge Code & Travel-Stamp Loader
  shiftMalamButton: string;
  shiftMalamShort: string;
  shiftMalamTitle: string;
  shiftMalamDesc: string;
  shiftMalamPlayBtn: string;
  shiftMalamBestLabel: string;
  shiftMalamOrderLabel: string;
  shiftMalamVipTag: string;
  shiftMalamOrderDoneCallout: string;
  shiftMalamContinueSub: string;
  shiftMalamContinueBtn: string;
  challengeOpenBtn: string;
  challengeTitle: string;
  challengeHint: string;
  challengePlayBtn: string;
  challengeInvalidMsg: string;
  challengeTargetPill: string;
  challengeWinPill: string;
  challengeWonToast: string;
  challengeCodeLabel: string;
  bremChillCallout: string;
  tahuWalikCritCallout: string;
  travelLoaderTitle: string;
  travelLoaderSub: string;
  travelLoaderFail: string;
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
  modeSaga: 'BANDUNG TOUR',
  modeSagaDesc: '35 Stages • 7 Landmarks',
  dailyMissionsButton: 'MISSIONS',
  bestLabel: 'BEST',
  shopButton: 'WARUNG SHOP',
  coinUnit: 'Koin',
  scoreLabel: 'SCORE',
  timeLabel: 'TIME',
  livesLabel: 'LIVES',
  frenzyBarLabel: 'BUMBU FRENZY 2×',
  kuahBarLabel: 'WARM STEAM!',
  kuahTitle: 'WARM SIOMAY!',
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
  shareCardButton: 'FLEX CARD',
  shareCardSavedToast: 'Share card saved!',
  shareCardCrownTag: '105★ BANDUNG MASTER',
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
  shopTabSajian: 'PLATING',
  shopSajianPlates: 'PLATES',
  shopSajianBowls: 'BOWLS',
  shopSajianToppers: 'TOPPERS',
  shopMilestone210: '210★ FREE',
  shopSwipeTestHint: 'SWIPE HERE TO TEST BLADE',
  shopFreeCoins: 'FREE +100 KOIN (AD)',
  shopEquipped: 'EQUIPPED',
  shopEquip: 'EQUIP',
  shopBuy: 'BUY',
  shopNotEnough: 'Need more Koin Kacang!',
  shopUnlockedToast: 'Unlocked {item}!',
  plateNames: {
    piring_ayam_jago: 'Rooster Plate',
    piring_anyaman_bambu: 'Bamboo Woven',
    piring_keramik_cirebon: 'Mega Mendung',
    piring_batik_jogja: 'Jogja Parang',
    piring_sultan_emas: 'Sultan Gold',
  },
  bowlNames: {
    mangkok_kacang: 'Peanut Sauce',
    cobek_batu_sambal: 'Stone Sambal',
    mangkok_cuko_palembang: 'Cuko Bowl',
    mangkok_kuah_emas: 'Royal Gold',
  },
  topperNames: {
    none: 'None',
    kerupuk_putih: 'White Cracker',
    tusuk_gedung_sate: 'Sate Skewer',
    mahkota_juragan: 'Boss Crown',
  },
  comboMantap: 'MANTAP!',
  comboMantapSub: '3× COMBO',
  comboRaoseun: 'RAOS PISAN!',
  comboRaoseunSub: '4× COMBO',
  comboWareugPisan: 'WAREUG PISAN!',
  comboWareugPisanSub: '{n}× COMBO',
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
    pisau_nanas: 'Subang Pineapple',
    kujang_sunda: 'Kujang Sunda',
    sumpit_wayang: 'Wayang Chopsticks',
    sodet_suroboyo: 'Suroboyo Spatula',
  },
  bladeTaglines: {
    pisau_dapur: 'Crisp Silver Edge',
    golok_sunda: 'Jade Bamboo Slash',
    sodet_wajan: 'Sizzling Wok Flame',
    sumpit_emas: 'Royal Starlight Trail',
    gunting_gerobak: 'Twin Steel & Crispy Sparks',
    pisau_nanas: 'Sunny Citrus Glow',
    kujang_sunda: 'Crescent Heritage Edge',
    sumpit_wayang: 'Teal & Gold Parang Trail',
    sodet_suroboyo: 'Emerald Hero Sparks',
  },
  boardNames: {
    gerobak_klasik: 'Gerobak',
    braga_night: 'Braga Night',
    alunalun_festival: 'Alun-Alun',
    gedung_sate: 'Gedung Sate',
    sudirman_cibadak: 'Cibadak Night',
    pasupati: 'Pasupati',
    lembang: 'Lembang',
    subang_kebun: 'Subang Grove',
    cirebon_pelabuhan: 'Cirebon Port',
    garut_kawah: 'Garut Crater',
    tasik_payung: 'Tasik Parasol',
    semarang_lawang: 'Lawang Sewu',
    jogja_tugu: 'Tugu Jogja',
    purwokerto_slamet: 'Baturraden',
    solo_keraton: 'Keraton Solo',
    surabaya_suramadu: 'Suramadu',
    malang_jodipan: 'Jodipan',
    banyuwangi_ijen: 'Kawah Ijen',
    madiun_alunalun: 'Alun Madiun',
  },
  boardTaglines: {
    gerobak_klasik: 'Warm Wood Cart',
    braga_night: 'Neon Street Lights',
    alunalun_festival: 'Bandung Lantern Fest',
    gedung_sate: 'Iconic 6-Skewer Spire',
    sudirman_cibadak: 'Lantern Food Alley',
    pasupati: 'Cable-Stayed Night Sky',
    lembang: 'Misty Pine Highlands',
    subang_kebun: 'Terraced Pineapple Hills',
    cirebon_pelabuhan: 'Mega Mendung Harbor',
    garut_kawah: 'Volcanic Hot Springs',
    tasik_payung: 'Painted Umbrella Plaza',
    semarang_lawang: 'Art-Deco Parang Teak',
    jogja_tugu: 'Sogan Kawung Walnut',
    purwokerto_slamet: 'Woven Bamboo Cedar',
    solo_keraton: 'Royal Gunungan Mahogany',
    surabaya_suramadu: 'Maritime Sea-Wave Oak',
    malang_jodipan: 'Colorful Mosaic Teak',
    banyuwangi_ijen: 'Volcanic Crystal Oak',
    madiun_alunalun: 'Golden Bamboo Chestnut',
  },
  snackNames: {
    batagor_tahu: 'Batagor Tahu',
    siomay_goreng: 'Fried Siomay',
    pangsit_goreng: 'Fried Wonton',
    telur_batagor: 'Egg Batagor',
    kentang_goreng: 'Fried Potato',
    jeruk_limau: 'Calamansi Lime',
    batagor_emas: 'Golden Batagor',
    cireng: 'Cireng',
    gehu_jeletot: 'Gehu Jeletot',
    odading: 'Odading',
    bala_bala: 'Bala-Bala',
    cimol_meletus: 'Popping Cimol',
    batagor_kuah: 'Steamed Siomay',
    nanas_madu: 'Honey Pineapple',
    udang_pesisir: 'Coastal Shrimp',
    kerupuk_seblak: 'Seblak Cracker',
    kupat_tahu: 'Kupat Tahu',
    lumpia_semarang: 'Semarang Lumpia',
    bakpia_pathok: 'Bakpia Pathok',
    tempe_mendoan: 'Tempe Mendoan',
    sosis_solo: 'Sosis Solo',
    ote_ote: 'Ote-Ote',
    sempol_malang: 'Malang Sempol',
    tahu_walik: 'Tahu Walik',
    brem_madiun: 'Brem Madiun',
  },
  hazardNames: {
    cabai_bomb: 'Cabai Bomb',
    batagor_gosong: 'Burnt Batagor',
    pare_pahit: 'Bitter Pare',
  },
  landmarkTitles: {
    gerobak_klasik: 'CIBADAK STREET FOOD',
    braga_night: 'JALAN BRAGA',
    alunalun_festival: 'ALUN-ALUN BANDUNG',
    gedung_sate: 'GEDUNG SATE',
    sudirman_cibadak: 'SUDIRMAN & CIBADAK',
    pasupati: 'FLYOVER PASUPATI',
    lembang: 'LEMBANG HIGHLANDS',
    subang_kebun: 'SUBANG PINEAPPLE HILLS',
    cirebon_pelabuhan: 'KERATON & CIREBON PORT',
    garut_kawah: 'KAWAH PAPANDAYAN GARUT',
    tasik_payung: 'PAYUNG GEULIS TASIK',
    semarang_lawang: 'LAWANG SEWU SEMARANG',
    jogja_tugu: 'TUGU YOGYAKARTA',
    purwokerto_slamet: 'BATURRADEN PURWOKERTO',
    solo_keraton: 'KERATON SURAKARTA',
    surabaya_suramadu: 'SURAMADU SURABAYA',
    malang_jodipan: 'JODIPAN VILLAGE MALANG',
    banyuwangi_ijen: 'KAWAH IJEN BANYUWANGI',
    madiun_alunalun: 'ALUN-ALUN MADIUN',
  },
  landmarkFacts: {
    gerobak_klasik: 'Crispy Bandung Batagor heritage since 1968',
    braga_night: 'Historic Art Deco boulevard of Paris van Java',
    alunalun_festival: 'City square & Masjid Raya twin minarets',
    gedung_sate: 'Est. 1920 · 6-skewer spire = 6 million guilders',
    sudirman_cibadak: 'Legendary night lantern alley of Bandung snacks',
    pasupati: 'Mochtar Kusumaatmadja iconic cable-stayed bridge',
    lembang: 'Cool pines & Tangkuban Parahu volcano vista',
    subang_kebun: 'Sweet golden honey pineapples from North Priangan',
    cirebon_pelabuhan: 'Coastal city of Mega Mendung clouds & crispy shrimp',
    garut_kawah: 'Birthplace of viral Rafael seblak & misty craters',
    tasik_payung: 'Artisan bamboo parasols & hearty peanut kupat tahu',
    semarang_lawang: 'Grand 1904 Dutch-Indies arches & crispy bamboo lumpia',
    jogja_tugu: 'Iconic obelisk of Yogyakarta & warm mung-bean bakpia',
    purwokerto_slamet: 'Misty Mt. Slamet falls & tender tempe mendoan',
    solo_keraton: 'Royal Mataram palace courtyard & savory sosis solo',
    surabaya_suramadu: 'Sweeping strait bridge & crispy shrimp ote-ote',
    malang_jodipan: 'Rainbow riverside hillside & spicy sempol skewers',
    banyuwangi_ijen: 'Turquoise dawn crater lake & inside-out tahu walik',
    madiun_alunalun: 'Lantern-lit town square & cool melting brem cakes',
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
  sagaMapTitle: 'BANDUNG TOUR',
  sagaChapterPrefix: 'CH.',
  sagaContinueStage: 'PLAY STAGE {n}',
  sagaLockedToast: 'Clear Stage {n} first!',
  sagaBossBadge: 'BOSS',
  sagaActivePin: 'PLAY!',
  sagaSheetStart: "LET'S SLICE!",
  sagaSheetOrderHeader: 'CUSTOMER ORDER',
  sagaSheetHazardWarn: 'Watch: {items}',
  sagaSheetSafeHint: 'Safe Stage · No Hazards!',
  sagaSheetBladeLabel: 'Blade:',
  sagaSheetChangeBlade: 'Switch ›',
  sagaStageLabel: 'STAGE {code}',
  sagaArchetypeNames: {
    order_target: 'Customer Order',
    score_rush: 'Score Rush',
    zero_hazard: 'Zero Hazard',
    combo_feast: 'Combo Feast',
    plate_mountain: 'Big Platter',
    golden_harvest: 'Golden Rain',
    clean_plate: 'Clean Cart',
    tour_boss: 'Tour Group Boss',
  },
  sagaGoalScore: 'Score {n} pts',
  sagaGoalSnacks: 'Slice {n} snacks (max {h} hits)',
  sagaGoalCombos: 'Land {n} combos (3+)',
  sagaGoalPlate: 'Stack {n} pieces',
  sagaGoalGold: 'Bonus coins! Score {n}+',
  sagaGoalClean: 'Score {n}+ (max {c} props)',
  sagaGoalBoss: '3-Phase Rush!',
  sagaBossPhase1: 'PHASE 1/3 · ORDER',
  sagaBossPhase2: 'PHASE 2/3 · FRENZY!',
  sagaBossPhase3: 'FINAL SPRINT!',
  sagaVaultReady: 'CLAIM +{c}',
  sagaVaultClaimed: 'CLAIMED',
  sagaVaultNeedStars: 'Need {n}★',
  sagaVaultClaimToast: 'Star Vault: +{coins} Koin!',
  sagaBossChestToast: 'Boss Chest: +{coins} Koin!',
  sagaStageNext: 'NEXT STAGE ▶',
  sagaStageRetry: 'RETRY STAGE',
  sagaMapButton: 'TOUR MAP',
  sagaVictoryTitle: 'STAGE CLEAR!',
  sagaFailTitle: 'SO CLOSE!',
  sagaFailSub: 'Give it another slice!',
  sagaNearMissTitle: 'ALMOST THERE!',
  sagaNearMissSubTime: '{pct}% done! Add +15s?',
  sagaNearMissSubStrike: '{pct}% done! +1 extra chance?',
  sagaNearMissBtn: 'CONTINUE (AD)',
  sagaShareTemplate: 'I cleared Stage {stage} ({stars}★) in Batagor Master!',
  sagaBossTopLabel: 'CULINARY',
  sagaPassportTitle: 'CULINARY PASSPORT',
  sagaComingSoonStamp: 'COMING SOON!',
  sagaComingSoonToast: '{region} · Coming soon in Nusantara Tour!',
  sagaComingSoonHint: 'Keep slicing through Java while we prep this cart!',
  sagaComingSoonBackBtn: 'BACK TO BANDUNG',
  sagaComingSoonMenuLabel: 'UPCOMING SIGNATURE SNACKS',
  dailyTitle: 'DAILY MISSIONS',
  dailySubtitle: 'Refreshes every day',
  dailyClaim: 'CLAIM',
  dailyClaimed: 'DONE',
  dailyBonusTitle: 'ALL 3 BONUS',
  dailyBonusSub: 'Complete all missions today',
  dailyToastComplete: 'Mission done! Claim in Missions',
  dailyToastClaimed: '+{coins} Koin Kacang!',
  dailyMissionTemplates: {
    slice_any: 'Slice {n} snacks',
    slice_snack: 'Slice {n} {item}',
    combos: 'Land {n} combos (3+)',
    play_saga: 'Play {n} Tour stages',
    plate_mountain: 'Stack {n} pieces in 1 run',
    slice_golden: 'Hit Batagor Emas {n}×',
    clean_run: 'Clean run (12+ slices, 0 hazard)',
    earn_coins: 'Earn {n} Koin Kacang',
  },
  voiceOn: 'VOICE: ON',
  voiceOff: 'VOICE: OFF',
  sagaDiffNormal: 'NORMAL',
  sagaDiffPedas: 'SPICY',
  sagaPedasLockedToast: 'Clear Stage 35 (Lembang) to unlock Spicy Mode!',
  sagaPedasHeaderTag: 'SPICY',
  dailyChallengeButton: 'DAILY STAGE',
  dailyChallengeTitle: 'DAILY CHALLENGE',
  dailyChallengeSub: 'Same seeded stage for everyone today',
  dailyChallengePlay: 'PLAY TODAY',
  dailyChallengeReplay: 'REPLAY TODAY',
  dailyChallengeStreakLabel: '{n}-DAY STREAK',
  dailyChallengeBestStreak: 'Best Streak: {n}d',
  dailyChallengeChest3: '3-DAY CHEST',
  dailyChallengeChest7: '7-DAY CHEST',
  dailyChallengeClearedTag: 'CLEARED TODAY',
  dailyChallengeToastClaim: 'Streak Chest: +{coins} Koin!',
  dailyChallengeGoalHeader: "TODAY'S ORDER",
  dailyHubTitle: 'DAILY HUB',
  dailyHubButton: 'DAILY',
  dailyTabMissions: 'MISSIONS',
  dailyTabChallenge: 'DAILY',
  mercyBoostAdBtn: 'BOOST +10s (AD)',
  mercyBoostFreeBtn: 'FREE BOOST +10s',
  mercyBoostActiveToast: 'Mercy Boost active!',
  mercyBoostSub: 'Extra time & chance to clear!',
  ligaButton: 'JURAGAN LEAGUE',
  ligaTitle: 'JURAGAN LEAGUE',
  ligaSub: 'High Scores, Night Shift & Trophies',
  ligaRecordsHeader: 'PERSONAL RECORDS',
  ligaAchievementsHeader: 'TROPHIES ({done}/12)',
  ligaGpgsLeaderboards: 'PLAY LEADERBOARDS',
  ligaGpgsAchievements: 'PLAY ACHIEVEMENTS',
  ligaGpgsLocalToast: 'Local records active · Connect Play Games in Console',
  ligaStatClassic: 'Classic',
  ligaStatArcade: 'Arcade',
  ligaStatStars: 'Tour Stars',
  ligaStatStreak: 'Streak',
  achievementUnlockedToast: 'Trophy: {title} (+{coins})',
  achievementTitles: {
    master_cibadak: 'Cibadak Master',
    sultan_gedung_sate: 'Gedung Sate Sultan',
    anti_tutung: 'Anti-Burnt Pro',
    juragan_tur_bandung: 'Bandung Tour Boss',
    raja_pedas: 'Spicy Mode King',
    gunung_everest: 'Batagor Everest',
    kelana_jateng: 'Central Java Hero',
    kelana_jatim: 'East Java Hero',
    shift_pemula: 'Night Shift Crew',
    shift_master: 'Night Shift Boss',
    penantang_sejati: 'True Challenger',
    kolektor_meja_saji: 'Plating Collector',
  },
  achievementDescs: {
    master_cibadak: 'Clear Stage 5 Boss',
    sultan_gedung_sate: 'Clear Stage 20 or own board',
    anti_tutung: '25+ slices, 0 hazards',
    juragan_tur_bandung: 'Clear Stage 35 Lembang',
    raja_pedas: 'Clear Stage 70 Spicy',
    gunung_everest: 'Stack 200+ in 1 run',
    kelana_jateng: 'Clear Jateng Stage 20',
    kelana_jatim: 'Clear Jatim Stage 20',
    shift_pemula: 'Finish 5 Night Shift orders',
    shift_master: 'Finish 15 Night Shift orders',
    penantang_sejati: 'Beat 1 Friend Challenge Code',
    kolektor_meja_saji: 'Own 3 Plating items',
  },
  dailyTabCheckIn: 'CHECK-IN',
  checkInTitle: 'WARUNG CHECK-IN',
  checkInSub: 'Cumulative 7-day stamps · Never resets!',
  checkInDayLabel: 'DAY {d}',
  checkInClaimBtn: 'STAMP TODAY',
  checkInClaimedTag: 'STAMPED',
  checkInRewardShield: '1× Coupon',
  checkInRewardTrial: '24h Blade',
  checkInRewardDay7: '+400 & Stamp',
  checkInTrialToast: '24h Trial unlocked: {blade}!',
  checkInShieldToast: '+1 Streak Coupon added!',
  kuponCutiLabel: 'Streak Coupon',
  kuponCutiBuyBtn: 'BUY 150',
  kuponCutiMaxTag: 'MAX 3/3',
  kuponCutiBoughtToast: 'Streak Coupon bought!',
  kuponCutiAutoSaveToast: 'Streak Coupon saved your streak!',
  streakRescueBanner: 'Save {n}-day streak!',
  streakRescueBtn: 'RESCUE (AD)',
  streakRescueSuccessToast: '{n}-day streak rescued!',
  ligaTabTrophies: 'TROPHIES',
  ligaTabRecipes: 'RECIPES',
  recipeUnknownName: '???',
  recipeSlicedCount: '{n} sliced',
  recipeNextGoal: '{cur}/{next} → +{coins}',
  recipeMaxedTag: 'MASTERED!',
  recipeClaimBtn: 'CLAIM +{coins}',
  recipeTierNames: ['New', 'Apprentice', 'Vendor', 'Boss', 'Master'],
  recipeLore: {
    batagor_tahu: 'Crispy fried tofu stuffed with savory mackerel paste.',
    siomay_goreng: 'Golden fried Bandung dumpling served with peanut sauce.',
    pangsit_goreng: 'Crunchy diamond wonton wrap for extra texture.',
    telur_batagor: 'Boiled egg wrapped in crispy batagor batter.',
    kentang_goreng: 'Soft potato chunks coated in golden crunch.',
    cireng: 'Chewy tapioca fritter that bounces off the cart rim!',
    gehu_jeletot: 'Spicy stuffed tofu packed with chili bean sprouts.',
    odading: 'Fluffy sweet pillow bread, viral Bandung morning treat.',
    bala_bala: 'Crispy shredded cabbage & carrot vegetable fritter.',
    cimol_meletus: 'Playful popping tapioca balls that split in two!',
    nanas_madu: 'Subang honey pineapple that pulls nearby snacks together.',
    udang_pesisir: 'Crispy coastal shrimp from Cirebon worth +2 pts!',
    kerupuk_seblak: 'Spicy kencur seblak cracker extending combo timing!',
    kupat_tahu: 'Tasikmalaya rice cake & tofu spawning a bonus slice!',
    lumpia_semarang: 'Crispy Semarang bamboo-shoot roll worth +2 pts!',
    bakpia_pathok: 'Flaky Yogyakarta mung-bean pastry granting +2 coins!',
    tempe_mendoan: 'Soft Purwokerto tempeh floating on a wider gentle arc.',
    sosis_solo: 'Savory Solo crepe roll extending combo window +0.18s.',
    ote_ote: 'Surabaya shrimp fritter spawning a twin bonus bite!',
    sempol_malang: 'Nimble Malang chicken skewer worth +2 pts!',
    tahu_walik: 'Banyuwangi crispy tofu scoring +3 Apex Crit at peak!',
    brem_madiun: 'Cooling Madiun fermented cake slowing time briefly.',
    jeruk_limau: 'Zesty lime triggering 2× Bumbu Frenzy mode.',
    batagor_emas: 'Rare golden batagor piñata raining bonus coins.',
    batagor_kuah: 'Fluffy steamed Bandung fish siomay: restores +1 life or pauses time.',
    cabai_bomb: 'Fiery chili hazard — dodge to keep your streak!',
    batagor_gosong: 'Over-fried burnt piece costing -5 points.',
    pare_pahit: 'Bitter gourd deducting points and precious time.',
    cicak: 'Startled cart gecko that flees intact onto the rim.',
    kecoa: 'Dizzy flying roach buzzing harmlessly outside the plate.',
    pesawat_kertas: 'Stray folded paper note drifting across the warung.',
    garpu_somay: 'Metal siomay fork that clangs against your blade.',
    telor_mentah: 'Wobbly raw egg making a messy yolk splat.',
    sendal_jepit: "Lost kid's flip-flop flying past the street cart!",
  },
  modeSagaJbr: 'WEST JAVA TOUR',
  jbrLockedBanner: 'Clear Bandung Stage 35 to unlock all 20 stages!',
  jbrTastingBanner: 'Free Subang 1-1 tasting ticket ready!',
  jbrTastingBadge: 'FREE TASTE!',
  jbrTastingPlayBtn: 'TASTE 1-1 ▶',
  jbrLockedToast: 'Clear Bandung Stage 35 first to unlock West Java!',
  jbrPedasLockedToast: 'Clear West Java Stage 20 to unlock Spicy Mode!',
  modeSagaJtg: 'CENTRAL JAVA',
  modeSagaJtm: 'EAST JAVA',
  jtgLockedBanner: 'Clear West Java Stage 20 to unlock all 20 stages!',
  jtmLockedBanner: 'Clear Central Java Stage 20 to unlock all 20 stages!',
  jtgTastingBanner: 'Free Semarang 1-1 tasting ticket ready!',
  jtmTastingBanner: 'Free Surabaya 1-1 tasting ticket ready!',
  jtgLockedToast: 'Clear West Java Stage 20 first to unlock Central Java!',
  jtmLockedToast: 'Clear Central Java Stage 20 first to unlock East Java!',
  regionalPedasLockedToast: 'Clear Stage 20 to unlock Spicy Mode!',
  shopTrialBadge: '24H TRIAL',
  nearMissionPill: '{label} ({cur}/{target})',
  day2HookPill: 'Check in tomorrow for +100 Koin!',
  shareBonusToast: 'Daily Share Bonus: +{coins} Koin!',
  titleBadgeNames: {
    juragan_tur: 'JURAGAN TUR 60★',
    golden_crown: '105★ BANDUNG MASTER',
    sultan_pedas: '210★ SPICY SULTAN',
    stempel_emas: 'GOLD STAMP',
    kolektor_resep: 'RECIPE COLLECTOR',
    kelana_jabar: 'WEST JAVA HERO',
    kelana_jateng: 'CENTRAL JAVA HERO',
    kelana_jatim: 'EAST JAVA HERO',
    juragan_malam: 'NIGHT SHIFT BOSS',
  },
  seblakCrunchCallout: 'CRUNCH! +COMBO',
  nanasMagnetCallout: 'SWEET PULL!',
  kupatSplitCallout: 'EXTRA TOFU!',
  shiftMalamButton: 'NIGHT SHIFT',
  shiftMalamShort: 'SHIFT',
  shiftMalamTitle: 'NIGHT SHIFT QUEUE',
  shiftMalamDesc: 'Endless orders · +8s each · Tip up to 3×',
  shiftMalamPlayBtn: 'OPEN SHIFT ▶',
  shiftMalamBestLabel: 'BEST: {n} ORDERS',
  shiftMalamOrderLabel: 'ORDER #{n}',
  shiftMalamVipTag: 'VIP!',
  shiftMalamOrderDoneCallout: 'SERVED! +{s}s',
  shiftMalamContinueSub: 'Night shift rush! Add +12s?',
  shiftMalamContinueBtn: '+12s (AD)',
  challengeOpenBtn: 'CODE',
  challengeTitle: 'FRIEND CHALLENGE',
  challengeHint: 'Enter 6-char code (e.g. ABC-DEF)',
  challengePlayBtn: 'START DUEL',
  challengeInvalidMsg: 'Invalid code checksum',
  challengeTargetPill: 'TARGET {n}',
  challengeWinPill: '✓ WON!',
  challengeWonToast: 'Challenge beaten! +1 Trophy progress!',
  challengeCodeLabel: 'CODE: {code}',
  bremChillCallout: 'COOL! 0.78×',
  tahuWalikCritCallout: 'APEX CRIT +3!',
  travelLoaderTitle: 'PACKING CART...',
  travelLoaderSub: 'Loading {region} snacks & landmarks',
  travelLoaderFail: 'Download failed · Check connection',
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
  modeSaga: 'TUR BANDUNG',
  modeSagaDesc: '35 Stage • 7 Landmark',
  dailyMissionsButton: 'MISI HARIAN',
  bestLabel: 'REKOR',
  shopButton: 'TOKO WARUNG',
  coinUnit: 'Koin',
  scoreLabel: 'SKOR',
  timeLabel: 'WAKTU',
  livesLabel: 'NYAWA',
  frenzyBarLabel: 'BUMBU FRENZY 2×',
  kuahBarLabel: 'SIOMAY HANEUT!',
  kuahTitle: 'SIOMAY KUKUS!',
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
  shareCardButton: 'KARTU PAMER',
  shareCardSavedToast: 'Kartu pamer disimpan!',
  shareCardCrownTag: 'MASTER BANDUNG 105★',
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
  shopTabSajian: 'SAJIAN',
  shopSajianPlates: 'PIRING',
  shopSajianBowls: 'MANGKOK',
  shopSajianToppers: 'HIASAN',
  shopMilestone210: '210★ GRATIS',
  shopSwipeTestHint: 'USAP DI SINI UNTUK COBA',
  shopFreeCoins: 'GRATIS +100 KOIN (IKLAN)',
  shopEquipped: 'DIPAKAI',
  shopEquip: 'PAKAI',
  shopBuy: 'BELI',
  shopNotEnough: 'Koin Kacang kurang!',
  shopUnlockedToast: '{item} terbuka!',
  plateNames: {
    piring_ayam_jago: 'Ayam Jago',
    piring_anyaman_bambu: 'Anyam Bambu',
    piring_keramik_cirebon: 'Mega Mendung',
    piring_batik_jogja: 'Batik Jogja',
    piring_sultan_emas: 'Sultan Emas',
  },
  bowlNames: {
    mangkok_kacang: 'Bumbu Kacang',
    cobek_batu_sambal: 'Cobek Sambal',
    mangkok_cuko_palembang: 'Cuko Palembang',
    mangkok_kuah_emas: 'Kuah Emas',
  },
  topperNames: {
    none: 'Polos',
    kerupuk_putih: 'Kerupuk Putih',
    tusuk_gedung_sate: 'Tusuk Sate',
    mahkota_juragan: 'Mahkota 210★',
  },
  comboMantap: 'MANTAP!',
  comboMantapSub: 'KOMBO 3×',
  comboRaoseun: 'RAOS PISAN!',
  comboRaoseunSub: 'KOMBO 4×',
  comboWareugPisan: 'WAREUG PISAN!',
  comboWareugPisanSub: 'KOMBO {n}×',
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
    pisau_nanas: 'Pisau Nanas',
    kujang_sunda: 'Kujang Sunda',
    sumpit_wayang: 'Sumpit Wayang',
    sodet_suroboyo: 'Sodet Suroboyo',
  },
  bladeTaglines: {
    pisau_dapur: 'Kilau Baja Tajam',
    golok_sunda: 'Tebasan Bambu Giok',
    sodet_wajan: 'Api Wajan Membara',
    sumpit_emas: 'Jejak Bintang Emas',
    gunting_gerobak: 'Bilah Ganda & Percikan Kerak',
    pisau_nanas: 'Kilau Segar Subang',
    kujang_sunda: 'Lengkung Pusaka Sunda',
    sumpit_wayang: 'Jejak Parang Toska-Emas',
    sodet_suroboyo: 'Percikan Arek Suroboyo',
  },
  boardNames: {
    gerobak_klasik: 'Gerobak',
    braga_night: 'Malam Braga',
    alunalun_festival: 'Alun-Alun',
    gedung_sate: 'Gedung Sate',
    sudirman_cibadak: 'Cibadak Night',
    pasupati: 'Pasupati',
    lembang: 'Lembang',
    subang_kebun: 'Kebun Subang',
    cirebon_pelabuhan: 'Pelabuhan Crb',
    garut_kawah: 'Kawah Garut',
    tasik_payung: 'Payung Tasik',
    semarang_lawang: 'Lawang Sewu',
    jogja_tugu: 'Tugu Jogja',
    purwokerto_slamet: 'Baturraden',
    solo_keraton: 'Keraton Solo',
    surabaya_suramadu: 'Suramadu',
    malang_jodipan: 'Jodipan',
    banyuwangi_ijen: 'Kawah Ijen',
    madiun_alunalun: 'Alun Madiun',
  },
  boardTaglines: {
    gerobak_klasik: 'Talenan Kayu Hangat',
    braga_night: 'Nuansa Malam Bandung',
    alunalun_festival: 'Festival Lentera',
    gedung_sate: 'Ikon 6 Tusuk Sate',
    sudirman_cibadak: 'Gang Lampion Kuliner',
    pasupati: 'Jembatan Kabel Malam',
    lembang: 'Hawa Sejuk Pegunungan',
    subang_kebun: 'Teras Kebun Nanas',
    cirebon_pelabuhan: 'Dermaga Mega Mendung',
    garut_kawah: 'Kawah & Pemandian Hangat',
    tasik_payung: 'Plaza Payung Geulis',
    semarang_lawang: 'Jati Kolonial & Parang',
    jogja_tugu: 'Walnut Sogan Kawung',
    purwokerto_slamet: 'Cedar Anyaman Bambu',
    solo_keraton: 'Mahoni Gunungan Keraton',
    surabaya_suramadu: 'Oak Ombak Maritim',
    malang_jodipan: 'Jati Mozaik Warna',
    banyuwangi_ijen: 'Oak Kristal Vulkanik',
    madiun_alunalun: 'Chestnut Bambu Emas',
  },
  snackNames: {
    batagor_tahu: 'Batagor Tahu',
    siomay_goreng: 'Siomay Goreng',
    pangsit_goreng: 'Pangsit Goreng',
    telur_batagor: 'Telur Batagor',
    kentang_goreng: 'Kentang Goreng',
    jeruk_limau: 'Jeruk Limau',
    batagor_emas: 'Batagor Emas',
    cireng: 'Cireng',
    gehu_jeletot: 'Gehu Jeletot',
    odading: 'Odading',
    bala_bala: 'Bala-Bala',
    cimol_meletus: 'Cimol Meletus',
    batagor_kuah: 'Siomay Kukus',
    nanas_madu: 'Nanas Madu',
    udang_pesisir: 'Udang Pesisir',
    kerupuk_seblak: 'Kerupuk Seblak',
    kupat_tahu: 'Kupat Tahu',
    lumpia_semarang: 'Lumpia Semarang',
    bakpia_pathok: 'Bakpia Pathok',
    tempe_mendoan: 'Tempe Mendoan',
    sosis_solo: 'Sosis Solo',
    ote_ote: 'Ote-Ote',
    sempol_malang: 'Sempol Malang',
    tahu_walik: 'Tahu Walik',
    brem_madiun: 'Brem Madiun',
  },
  hazardNames: {
    cabai_bomb: 'Bom Cabai',
    batagor_gosong: 'Batagor Tutung',
    pare_pahit: 'Pare Pahit',
  },
  landmarkTitles: {
    gerobak_klasik: 'KULINER CIBADAK',
    braga_night: 'JALAN BRAGA',
    alunalun_festival: 'ALUN-ALUN BANDUNG',
    gedung_sate: 'GEDUNG SATE',
    sudirman_cibadak: 'SUDIRMAN & CIBADAK',
    pasupati: 'FLYOVER PASUPATI',
    lembang: 'LEMBANG & TANGKUBAN',
    subang_kebun: 'KEBUN NANAS SUBANG',
    cirebon_pelabuhan: 'KERATON & DERMAGA CIREBON',
    garut_kawah: 'KAWAH PAPANDAYAN GARUT',
    tasik_payung: 'PAYUNG GEULIS TASIK',
    semarang_lawang: 'LAWANG SEWU SEMARANG',
    jogja_tugu: 'TUGU YOGYAKARTA',
    purwokerto_slamet: 'BATURRADEN PURWOKERTO',
    solo_keraton: 'KERATON SURAKARTA',
    surabaya_suramadu: 'SURAMADU SURABAYA',
    malang_jodipan: 'KAMPUNG JODIPAN MALANG',
    banyuwangi_ijen: 'KAWAH IJEN BANYUWANGI',
    madiun_alunalun: 'ALUN-ALUN MADIUN',
  },
  landmarkFacts: {
    gerobak_klasik: 'Jajanan legendaris Batagor Bandung sejak 1968',
    braga_night: 'Koridor Art Deco bersejarah Paris van Java',
    alunalun_festival: 'Jantung kota & menara kembar Masjid Raya',
    gedung_sate: 'Dibangun 1920 · 6 tusuk sate = 6 juta gulden',
    sudirman_cibadak: 'Surga jajanan malam penuh lampion merah-emas',
    pasupati: 'Jembatan Mochtar Kusumaatmadja kebanggaan Bandung',
    lembang: 'Hutan pinus sejuk & siluet Tangkuban Parahu',
    subang_kebun: 'Nanas madu manis segar khas dataran Subang',
    cirebon_pelabuhan: 'Kota udang pesisir & batik awan Mega Mendung',
    garut_kawah: 'Asal seblak Rafael viral & kawah Papandayan',
    tasik_payung: 'Kerajinan payung geulis & kupat tahu bumbu kacang',
    semarang_lawang: 'Arsitektur 1904 seribu pintu & lumpia rebung renyah',
    jogja_tugu: 'Monumen ikonik Jogja & bakpia kacang hijau hangat',
    purwokerto_slamet: 'Air terjun lereng Slamet & tempe mendoan lembut',
    solo_keraton: 'Gerbang Keraton Mataram & sosis solo gurih',
    surabaya_suramadu: 'Jembatan selat megah & ote-ote udang renyah',
    malang_jodipan: 'Kampung warna tepi sungai & sempol ayam lincah',
    banyuwangi_ijen: 'Danau kawah toska fajar & tahu walik krispi',
    madiun_alunalun: 'Menara jam lampion & brem madiun sejuk lumer',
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
  sagaMapTitle: 'TUR BANDUNG',
  sagaChapterPrefix: 'BAB',
  sagaContinueStage: 'LANJUT STAGE {n}',
  sagaLockedToast: 'Selesaikan Stage {n} dulu, Mang!',
  sagaBossBadge: 'BOSS',
  sagaActivePin: 'MAIN!',
  sagaSheetStart: 'GASKEUN, MANG!',
  sagaSheetOrderHeader: 'PESANAN PELANGGAN',
  sagaSheetHazardWarn: 'Awas: {items}',
  sagaSheetSafeHint: 'Stage Aman · Tanpa Hazard!',
  sagaSheetBladeLabel: 'Pisau:',
  sagaSheetChangeBlade: 'Ganti ›',
  sagaStageLabel: 'STAGE {code}',
  sagaArchetypeNames: {
    order_target: 'Pesanan Pelanggan',
    score_rush: 'Kejar Omzet',
    zero_hazard: 'Anti-Tutung',
    combo_feast: 'Pesta Kombo',
    plate_mountain: 'Porsi Juragan',
    golden_harvest: 'Hujan Emas',
    clean_plate: 'Gerobak Bersih',
    tour_boss: 'Rombongan Wisatawan',
  },
  sagaGoalScore: 'Capai {n} poin',
  sagaGoalSnacks: 'Iris {n} snack (maks {h} salah)',
  sagaGoalCombos: 'Cetak {n} kombo (3+)',
  sagaGoalPlate: 'Tumpuk {n} potong',
  sagaGoalGold: 'Bonus koin! Skor {n}+',
  sagaGoalClean: 'Skor {n}+ (maks {c} barang nyasar)',
  sagaGoalBoss: 'Serbuan 3 Fase!',
  sagaBossPhase1: 'FASE 1/3 · PESANAN',
  sagaBossPhase2: 'FASE 2/3 · FRENZY!',
  sagaBossPhase3: 'SPRINT TERAKHIR!',
  sagaVaultReady: 'KLAIM +{c}',
  sagaVaultClaimed: 'DIKLAIM',
  sagaVaultNeedStars: 'Perlu {n}★',
  sagaVaultClaimToast: 'Peti Bintang: +{coins} Koin!',
  sagaBossChestToast: 'Peti Boss: +{coins} Koin!',
  sagaStageNext: 'STAGE BERIKUTNYA ▶',
  sagaStageRetry: 'ULANGI STAGE',
  sagaMapButton: 'PETA TUR',
  sagaVictoryTitle: 'PESANAN BERES!',
  sagaFailTitle: 'NYARIS BERHASIL!',
  sagaFailSub: 'Coba iris sekali lagi, Mang!',
  sagaNearMissTitle: 'NYARIS BERHASIL!',
  sagaNearMissSubTime: 'Progres {pct}%! Tambah +15 dtk?',
  sagaNearMissSubStrike: 'Progres {pct}%! +1 Kesempatan lagi?',
  sagaNearMissBtn: 'LANJUTKAN (IKLAN)',
  sagaShareTemplate: 'Aku lulus Stage {stage} ({stars}★) di Batagor Master!',
  sagaBossTopLabel: 'KULINER',
  sagaPassportTitle: 'PASPOR KULINER',
  sagaComingSoonStamp: 'SEGERA HADIR!',
  sagaComingSoonToast: '{region} · Segera hadir di Tur Kuliner Nusantara!',
  sagaComingSoonHint: 'Selesaikan Tur Pulau Jawa selagi gerobak berikutnya disiapkan!',
  sagaComingSoonBackBtn: 'KEMBALI KE BANDUNG',
  sagaComingSoonMenuLabel: 'JAJANAN KHAS BERIKUTNYA',
  dailyTitle: 'MISI HARIAN',
  dailySubtitle: 'Berubah setiap hari',
  dailyClaim: 'KLAIM',
  dailyClaimed: 'SELESAI',
  dailyBonusTitle: 'BONUS 3/3 MISI',
  dailyBonusSub: 'Selesaikan semua misi hari ini',
  dailyToastComplete: 'Misi selesai! Klaim di Misi Harian',
  dailyToastClaimed: '+{coins} Koin Kacang!',
  dailyMissionTemplates: {
    slice_any: 'Iris {n} jajanan',
    slice_snack: 'Iris {n} {item}',
    combos: 'Cetak {n} kombo (3+)',
    play_saga: 'Main {n} stage Tur',
    plate_mountain: 'Tumpuk {n} potong dalam 1 run',
    slice_golden: 'Iris Batagor Emas {n}×',
    clean_run: 'Run bersih (12+ iris, 0 hazard)',
    earn_coins: 'Kumpulkan {n} Koin Kacang',
  },
  voiceOn: 'SUARA MANG: ON',
  voiceOff: 'SUARA MANG: OFF',
  sagaDiffNormal: 'NORMAL',
  sagaDiffPedas: 'PEDAS',
  sagaPedasLockedToast: 'Tamatkan Stage 35 (Lembang) untuk buka Mode Pedas!',
  sagaPedasHeaderTag: 'PEDAS',
  dailyChallengeButton: 'TANTANGAN HARIAN',
  dailyChallengeTitle: 'TANTANGAN HARIAN',
  dailyChallengeSub: 'Stage acak seragam untuk semua hari ini',
  dailyChallengePlay: 'MAIN HARI INI',
  dailyChallengeReplay: 'ULANGI HARI INI',
  dailyChallengeStreakLabel: 'STREAK {n} HARI',
  dailyChallengeBestStreak: 'Rekor Streak: {n} hari',
  dailyChallengeChest3: 'PETI 3 HARI',
  dailyChallengeChest7: 'PETI 7 HARI',
  dailyChallengeClearedTag: 'SELESAI HARI INI',
  dailyChallengeToastClaim: 'Peti Streak: +{coins} Koin!',
  dailyChallengeGoalHeader: 'PESANAN HARI INI',
  dailyHubTitle: 'HARIAN',
  dailyHubButton: 'HARIAN',
  dailyTabMissions: 'MISI',
  dailyTabChallenge: 'TANTANGAN',
  mercyBoostAdBtn: 'BOOST +10d (IKLAN)',
  mercyBoostFreeBtn: 'BOOST GRATIS +10d',
  mercyBoostActiveToast: 'Mercy Boost aktif!',
  mercyBoostSub: 'Bonus waktu & kesempatan biar lulus!',
  ligaButton: 'LIGA JURAGAN',
  ligaTitle: 'LIGA JURAGAN',
  ligaSub: 'Rekor Skor, Shift Malam & Piala',
  ligaRecordsHeader: 'REKOR PRIBADI',
  ligaAchievementsHeader: 'PIALA ({done}/12)',
  ligaGpgsLeaderboards: 'LEADERBOARD PLAY',
  ligaGpgsAchievements: 'ACHIEVEMENT PLAY',
  ligaGpgsLocalToast: 'Rekor lokal aktif · Hubungkan Play Games di Console',
  ligaStatClassic: 'Klasik',
  ligaStatArcade: 'Serbu',
  ligaStatStars: 'Bintang',
  ligaStatStreak: 'Streak',
  achievementUnlockedToast: 'Piala: {title} (+{coins})',
  achievementTitles: {
    master_cibadak: 'Master Cibadak',
    sultan_gedung_sate: 'Sultan Gedung Sate',
    anti_tutung: 'Anti Tutung',
    juragan_tur_bandung: 'Juragan Tur Bandung',
    raja_pedas: 'Raja Mode Pedas',
    gunung_everest: 'Gunung Batagor',
    kelana_jateng: 'Kelana Jateng',
    kelana_jatim: 'Kelana Jatim',
    shift_pemula: 'Kru Shift Malam',
    shift_master: 'Bos Shift Malam',
    penantang_sejati: 'Penantang Sejati',
    kolektor_meja_saji: 'Kolektor Meja Saji',
  },
  achievementDescs: {
    master_cibadak: 'Kalahkan Boss Stage 5',
    sultan_gedung_sate: 'Lulus Stage 20 / punya papan',
    anti_tutung: '25+ iris, 0 hazard',
    juragan_tur_bandung: 'Tamatkan Stage 35 Lembang',
    raja_pedas: 'Tamatkan Stage 70 Pedas',
    gunung_everest: 'Tumpuk 200+ dalam 1 run',
    kelana_jateng: 'Tamatkan Jateng Stage 20',
    kelana_jatim: 'Tamatkan Jatim Stage 20',
    shift_pemula: 'Tuntaskan 5 order Shift Malam',
    shift_master: 'Tuntaskan 15 order Shift Malam',
    penantang_sejati: 'Menang 1 Kode Tantangan',
    kolektor_meja_saji: 'Punya 3 item Sajian',
  },
  dailyTabCheckIn: 'ABSEN',
  checkInTitle: 'ABSEN WARUNG',
  checkInSub: 'Stempel 7 hari kumulatif · Anti hangus!',
  checkInDayLabel: 'HARI {d}',
  checkInClaimBtn: 'STEMPEL HARI INI',
  checkInClaimedTag: 'SUDAH ABSEN',
  checkInRewardShield: '1× Kupon',
  checkInRewardTrial: 'Pisau 24j',
  checkInRewardDay7: '+400 & Stempel',
  checkInTrialToast: 'Uji coba 24j terbuka: {blade}!',
  checkInShieldToast: '+1 Kupon Cuti ditambahkan!',
  kuponCutiLabel: 'Kupon Cuti',
  kuponCutiBuyBtn: 'BELI 150',
  kuponCutiMaxTag: 'MAKS 3/3',
  kuponCutiBoughtToast: 'Kupon Cuti dibeli!',
  kuponCutiAutoSaveToast: 'Kupon Cuti menyelamatkan streak!',
  streakRescueBanner: 'Selamatkan streak {n} hari!',
  streakRescueBtn: 'SELAMATKAN',
  streakRescueSuccessToast: 'Streak {n} hari diselamatkan!',
  ligaTabTrophies: 'TROFI',
  ligaTabRecipes: 'RESEP',
  recipeUnknownName: '???',
  recipeSlicedCount: '{n} iris',
  recipeNextGoal: '{cur}/{next} → +{coins}',
  recipeMaxedTag: 'MAKSIMAL!',
  recipeClaimBtn: 'KLAIM +{coins}',
  recipeTierNames: ['Baru', 'Kenal', 'Jagoan', 'Juragan', 'Master'],
  recipeLore: {
    batagor_tahu: 'Tahu goreng renyah berisi adonan ikan tenggiri gurih.',
    siomay_goreng: 'Siomay Bandung keemasan cocok dengan bumbu kacang.',
    pangsit_goreng: 'Kulit pangsit krispi untuk tekstur garing maksimal.',
    telur_batagor: 'Telur rebus berbalut adonan batagor renyah.',
    kentang_goreng: 'Potongan kentang lembut berlapis kerak gurih.',
    cireng: 'Aci goreng kenyal yang memantul di tepi talenan!',
    gehu_jeletot: 'Tahu isi tauge pedas yang bikin nagih.',
    odading: 'Roti bantal manis empuk khas pagi Bandung.',
    bala_bala: 'Bakwan sayur renyah dari kol dan wortel segar.',
    cimol_meletus: 'Bola aci seru yang membelah dua saat diiris!',
    nanas_madu: 'Nanas madu Subang penarik jajanan sekitar untuk kombo!',
    udang_pesisir: 'Udang goreng pesisir Cirebon bernilai +2 poin!',
    kerupuk_seblak: 'Kerupuk seblak kencur memperpanjang waktu kombo!',
    kupat_tahu: 'Kupat tahu Tasikmalaya memunculkan potongan tahu bonus!',
    lumpia_semarang: 'Lumpia rebung renyah Semarang bernilai +2 poin!',
    bakpia_pathok: 'Bakpia kacang hijau Jogja berhadiah +2 koin!',
    tempe_mendoan: 'Tempe mendoan Purwokerto dengan busur melayang lebar.',
    sosis_solo: 'Sosis Solo lembut memperpanjang jendela kombo +0,18d.',
    ote_ote: 'Ote-ote udang Suroboyo memunculkan bonus kembar!',
    sempol_malang: 'Sempol ayam Malang lincah bernilai +2 poin!',
    tahu_walik: 'Tahu walik krispi Banyuwangi bonus Apex Crit +3 di puncak!',
    brem_madiun: 'Brem Madiun sejuk memperlambat tempo sejenak.',
    jeruk_limau: 'Perasan jeruk nipis pemicu Bumbu Frenzy 2×.',
    batagor_emas: 'Batagor emas langka berhujan bonus koin kacang.',
    batagor_kuah: 'Siomay ikan kukus hangat pulen: pulihkan +1 nyawa atau jeda waktu.',
    cabai_bomb: 'Bom cabai rawit super pedas — hindari tebasan!',
    batagor_gosong: 'Potongan tutung pahit yang mengurangi -5 poin.',
    pare_pahit: 'Pare hijau pahit pemotong poin dan waktu.',
    cicak: 'Cicak kaget yang kabur utuh ke tepi piring.',
    kecoa: 'Kecoa pusing berputar lucu di luar gunung batagor.',
    pesawat_kertas: 'Surat kertas nyasar melayang melewati gerobak.',
    garpu_somay: 'Garpu besi somay yang berdentang di bilah pisau.',
    telor_mentah: 'Telur mentah goyang yang ceplok berantakan.',
    sendal_jepit: 'Sendal bocil nyasar terbang dari lapangan!',
  },
  modeSagaJbr: 'TUR JAWA BARAT',
  jbrLockedBanner: 'Tamatkan Bandung Stage 35 untuk buka 20 stage!',
  jbrTastingBanner: 'Tiket Cicip Subang 1-1 gratis tersedia!',
  jbrTastingBadge: 'TIKET CICIP!',
  jbrTastingPlayBtn: 'CICIP 1-1 ▶',
  jbrLockedToast: 'Tamatkan Bandung Stage 35 dulu untuk buka Jawa Barat!',
  jbrPedasLockedToast: 'Tamatkan Jawa Barat Stage 20 untuk buka Mode Pedas!',
  modeSagaJtg: 'JATENG & DIY',
  modeSagaJtm: 'JAWA TIMUR',
  jtgLockedBanner: 'Tamatkan Jawa Barat Stage 20 untuk buka 20 stage!',
  jtmLockedBanner: 'Tamatkan Jateng Stage 20 untuk buka 20 stage!',
  jtgTastingBanner: 'Tiket Cicip Semarang 1-1 gratis tersedia!',
  jtmTastingBanner: 'Tiket Cicip Surabaya 1-1 gratis tersedia!',
  jtgLockedToast: 'Tamatkan Jawa Barat Stage 20 dulu untuk buka Jateng!',
  jtmLockedToast: 'Tamatkan Jateng Stage 20 dulu untuk buka Jawa Timur!',
  regionalPedasLockedToast: 'Tamatkan Stage 20 untuk buka Mode Pedas!',
  shopTrialBadge: 'UJI COBA 24J',
  nearMissionPill: '{label} ({cur}/{target})',
  day2HookPill: 'Absen besok untuk +100 Koin!',
  shareBonusToast: 'Bonus Bagikan Harian: +{coins} Koin!',
  titleBadgeNames: {
    juragan_tur: 'JURAGAN TUR 60★',
    golden_crown: 'MASTER BANDUNG 105★',
    sultan_pedas: 'SULTAN PEDAS 210★',
    stempel_emas: 'STEMPEL EMAS',
    kolektor_resep: 'KOLEKTOR RESEP',
    kelana_jabar: 'KELANA JABAR',
    kelana_jateng: 'KELANA JATENG',
    kelana_jatim: 'KELANA JATIM',
    juragan_malam: 'BOS SHIFT MALAM',
  },
  seblakCrunchCallout: 'KRIUK! +KOMBO',
  nanasMagnetCallout: 'TARIK KOMBO!',
  kupatSplitCallout: 'TAHU BONUS!',
  shiftMalamButton: 'SHIFT MALAM',
  shiftMalamShort: 'SHIFT',
  shiftMalamTitle: 'ANTREAN MALAM',
  shiftMalamDesc: 'Order tanpa henti · +8d/order · Tip s.d 3×',
  shiftMalamPlayBtn: 'BUKA SHIFT ▶',
  shiftMalamBestLabel: 'REKOR: {n} ORDER',
  shiftMalamOrderLabel: 'ORDER #{n}',
  shiftMalamVipTag: 'VIP!',
  shiftMalamOrderDoneCallout: 'BERES! +{s}d',
  shiftMalamContinueSub: 'Antrean ramai! Tambah +12d?',
  shiftMalamContinueBtn: '+12d (IKLAN)',
  challengeOpenBtn: 'KODE',
  challengeTitle: 'TANTANG TEMAN',
  challengeHint: 'Masukkan 6 huruf kode (cth: ABC-DEF)',
  challengePlayBtn: 'MULAI DUEL',
  challengeInvalidMsg: 'Checksum kode tidak valid',
  challengeTargetPill: 'TARGET {n}',
  challengeWinPill: '✓ MENANG!',
  challengeWonToast: 'Tantangan menang! Progres piala +1!',
  challengeCodeLabel: 'KODE: {code}',
  bremChillCallout: 'SEJUK! 0.78×',
  tahuWalikCritCallout: 'APEX CRIT +3!',
  travelLoaderTitle: 'MEMUAT GEROBAK...',
  travelLoaderSub: 'Menyiapkan jajanan & landmark {region}',
  travelLoaderFail: 'Gagal mengunduh · Cek koneksi',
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

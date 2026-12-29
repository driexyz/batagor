import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  type AudioId,
  type BladeId,
  type BoardId,
  type EntityId,
  type PlatformAdapter,
  type RevisitRewardResult,
  type RevisitRewardScene,
  type RewardedAdPlacement,
  type SagaProvinceTabId,
  type SharePayload,
  type SystemMetrics,
  type TikTokConfig,
  type TouchPoint,
} from '../types/contracts';
import { runRevisitCheck } from '../platform/revisitRewards';
import { ASSET_MANIFEST } from './assetManifest';
import {
  BLADE_LIST,
  BOARD_LIST,
  ENTITY_IDS,
  HALVED_ENTITY_IDS,
} from './catalog';
import { ensureDailyMissionsFresh } from './dailyMissions';
import { hitTestRect, type HitRegion } from './drawUtils';
import { GameEngine, type GameEvent } from './engine';
import { detectDefaultLocale, formatTemplate, getStrings } from './i18n';
import { segmentIntersectsCircle } from './physics';
import { GameRenderer, type LoadedAssets } from './renderer';
import { canClaimDailyCheckIn } from './retention';
import {
  SAGA_REGIONS,
  getNextUnfinishedStageId,
  getSagaProvinceTab,
  getTotalSagaStars,
  hasJbrTastingTicket,
  isRegionUnlocked,
} from './sagaCatalog';
import { createDefaultSave, loadSave, persistSave } from './saveStore';
import { renderShareCard } from './shareCard';
import { VfxSystem } from './vfx';

export interface GameAppOptions {
  brandName?: string;
  titleDisplay?: string;
  disableRevisit?: boolean;
}

export interface BatagorAppHandle {
  destroy(): void;
  triggerRevisitRewardCheck(): Promise<void>;
  simulateRevisitReward(scene: RevisitRewardScene): Promise<void>;
  handleBackButton(): boolean;
  resetSave(): void;
  getFps(): number;
  previewPlatingForDev(sliceCount: number, endedByBomb?: boolean, comedyCount?: number): void;
  previewComedyLiveForDev(): void;
  previewV140LiveForDev(): void;
  previewSagaMapForDev(unlockedUpTo?: number): void;
  previewSagaTabForDev(tabId: SagaProvinceTabId): void;
  previewDailyMissionsForDev(): void;
  previewSagaVictoryForDev(stageId?: number, stars?: 1 | 2 | 3): void;
  startSagaStageForDev(stageId: number): void;
  previewDailyCheckInForDev(): void;
  previewRecipeBookForDev(selectEntityId?: string): void;
  previewJbrMapForDev(mode?: 'unlocked' | 'tasting' | 'locked'): void;
  previewJbrLiveForDev(): void;
  previewTitleWithShopDotForDev(): void;
  previewGameOverNearMissionForDev(): void;
}

const OUTER_MATTE_COLOR = '#1C120D';
const ASSET_READY_TIMEOUT_MS = 2500;

function loadImage(
  platform: PlatformAdapter,
  src: string,
  onDone: (ok: boolean) => void,
) {
  const img = platform.createImage();
  let settled = false;
  const finish = (ok: boolean) => {
    if (settled) return;
    settled = true;
    onDone(ok);
  };
  img.onload = () => finish(true);
  img.onerror = () => finish(false);
  img.src = src;
  return img;
}

function preloadAssets(
  platform: PlatformAdapter,
  assets: LoadedAssets,
  onAllSettled: () => void,
): void {
  let pending = 0;
  let completed = false;

  const done = () => {
    pending -= 1;
    if (pending <= 0 && !completed) {
      completed = true;
      onAllSettled();
    }
  };

  const track = (src: string, assign: (img: ReturnType<PlatformAdapter['createImage']>) => void) => {
    if (!src) return;
    pending += 1;
    const img = loadImage(platform, src, () => done());
    assign(img);
  };

  for (const id of ENTITY_IDS) {
    track(ASSET_MANIFEST.sprites[id], (img) => {
      assets.sprites[id] = img;
    });
  }

  for (const id of HALVED_ENTITY_IDS) {
    const pair = ASSET_MANIFEST.halves[id];
    if (!pair) continue;
    assets.halves[id] = {};
    track(pair.left, (img) => {
      const target = assets.halves[id];
      if (target) target.left = img;
    });
    track(pair.right, (img) => {
      const target = assets.halves[id];
      if (target) target.right = img;
    });
  }

  for (const board of BOARD_LIST) {
    track(ASSET_MANIFEST.boards[board.id], (img) => {
      assets.boards[board.id] = img;
    });
    track(ASSET_MANIFEST.landmarks[board.id], (img) => {
      assets.landmarks[board.id] = img;
    });
  }

  track(ASSET_MANIFEST.props.plate, (img) => {
    assets.props.plate = img;
  });
  track(ASSET_MANIFEST.props.sauceBowl, (img) => {
    assets.props.sauceBowl = img;
  });
  track(ASSET_MANIFEST.props.limeSlice, (img) => {
    assets.props.limeSlice = img;
  });
  track(ASSET_MANIFEST.props.cicakBody, (img) => {
    assets.props.cicakBody = img;
  });
  track(ASSET_MANIFEST.props.cicakTail, (img) => {
    assets.props.cicakTail = img;
  });

  track(ASSET_MANIFEST.icons.koin, (img) => {
    assets.icons.koin = img;
  });
  track(ASSET_MANIFEST.icons.revisitReward180, (img) => {
    assets.icons.revisitReward180 = img;
  });
  track(ASSET_MANIFEST.icons.logo, (img) => {
    assets.icons.logo = img;
  });
  track(ASSET_MANIFEST.icons.uiAtlas, (img) => {
    assets.icons.uiAtlas = img;
  });

  // Preload audio clips via platform adapter
  const audioKeys = Object.keys(ASSET_MANIFEST.audio) as AudioId[];
  for (let i = 0; i < audioKeys.length; i += 1) {
    const key = audioKeys[i];
    const src = ASSET_MANIFEST.audio[key];
    if (src) {
      platform.preloadAudio(key, src, key === 'bgm_gerobak');
    }
  }

  if (pending === 0 && !completed) {
    completed = true;
    onAllSettled();
  }
}

export function startBatagorGame(
  platform: PlatformAdapter,
  config: TikTokConfig,
  options?: GameAppOptions,
): BatagorAppHandle {
  const initialMetrics = platform.getSystemMetrics();
  const defaultLocale = detectDefaultLocale(initialMetrics.localeHint);
  const initialSave = loadSave((k) => platform.getStorage(k), defaultLocale);

  const engine = new GameEngine(initialSave);
  ensureDailyMissionsFresh(engine.save);
  const shieldUsedOnBoot = engine.syncDailyChallengeShields();
  const vfx = new VfxSystem();
  const renderer = new GameRenderer((w, h) => platform.createOffscreenCanvas?.(w, h) ?? null);
  const assets: LoadedAssets = {
    sprites: {},
    halves: {},
    boards: {},
    landmarks: {},
    props: {},
    icons: {},
  };

  platform.setMuted(engine.save.muted);

  const canvas = platform.canvas;
  const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');

  let destroyed = false;
  let rafHandle: number | null = null;
  let lastFrameMs = platform.now();
  let smoothedFps = 60;
  let totalElapsedSec = 0;
  let lowFpsDuration = 0;
  let highFpsDuration = 0;
  let qualityTier: 'high' | 'medium' | 'low' = 'high';
  let qualityDprScale = 1.0;
  let hitRegions: HitRegion[] = [];
  let activePointerId: number | null = null;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let titleSwipeDistance = 0;
  let shopPadSwiping = false;
  let sagaDragging = false;
  let sagaDragMoved = false;
  let sagaDragStartX = 0;
  let sagaDragStartY = 0;
  let sagaDragLastY = 0;
  let sagaDragLastMs = 0;
  let sagaDragVelocity = 0;
  let pressedButtonId: string | null = null;
  let lastWhooshMs = 0;
  let lastVoiceMs = 0;
  let whooshToggle = false;
  let adBusy = false;
  let bgmStarted = false;
  let readyReported = false;
  let firstFrameDrawn = false;
  let assetsSettled = false;
  let readyTimeoutHandle: ReturnType<typeof setTimeout> | null = null;

  const tryReportReady = () => {
    if (readyReported || destroyed) return;
    if (firstFrameDrawn && assetsSettled) {
      readyReported = true;
      if (readyTimeoutHandle !== null) {
        clearTimeout(readyTimeoutHandle);
        readyTimeoutHandle = null;
      }
      platform.reportReady();
    }
  };

  const startBgmIfNeeded = () => {
    if (!bgmStarted && !engine.save.muted) {
      bgmStarted = true;
      platform.playAudio('bgm_gerobak', 0.34);
    }
  };

  const playVoice = (
    id: AudioId,
    opts?: { force?: boolean; cooldownMs?: number; duckMs?: number },
  ) => {
    if (engine.save.muted || !engine.save.voiceEnabled) return;
    const now = platform.now();
    const cooldown = opts?.cooldownMs ?? 1100;
    if (!opts?.force && now - lastVoiceMs < cooldown) return;
    lastVoiceMs = now;
    platform.duckBgm?.(0.32, opts?.duckMs ?? 1100);
    platform.playAudio(id, 0.96);
  };

  const saveCurrent = () => {
    persistSave((k, v) => platform.setStorage(k, v), engine.save);
  };

  const showAdFeedbackToast = (status: 'closed_early' | 'unavailable' | 'error') => {
    const s = getStrings(engine.save.locale);
    if (status === 'closed_early') {
      vfx.showToast(s.adClosedEarly, '#FFD966', 2.2);
    } else {
      vfx.showToast(s.adUnavailable, '#FF9E9E', 2.4);
    }
  };

  const showRevisitToast = (result: RevisitRewardResult) => {
    if (result.status !== 'GRANTED_NOW' || result.coinsGranted <= 0) return;
    const s = getStrings(engine.save.locale);
    const msg =
      result.rewardScene === 'ADD_TO_DESKTOP'
        ? formatTemplate(s.revisitToastDesktop, { coins: result.coinsGranted })
        : formatTemplate(s.revisitToastEducation, { coins: result.coinsGranted });
    vfx.showToast(msg, '#FFE866', 3.4);
    platform.playAudio('ui_unlock', 0.85);
    platform.vibrate('medium');
  };

  const performRevisitCheck = async (forcedScene?: RevisitRewardScene): Promise<void> => {
    if (destroyed) return;
    const coinsToGrant =
      typeof config.revisitReward?.coinsGranted === 'number' &&
      config.revisitReward.coinsGranted > 0
        ? config.revisitReward.coinsGranted
        : 250;

    const adapterToUse = forcedScene
      ? {
          checkRevisitMissionReward: async () => ({
            canReceiveReward: true,
            rewardScene: forcedScene,
            scene: forcedScene,
          }),
          reportMissionRewardGranted: () => {
            platform.reportMissionRewardGranted();
          },
        }
      : platform;

    const result = await runRevisitCheck(
      adapterToUse,
      () => ({ ...engine.save.revisitClaims }),
      (nextClaims, grantResult) => {
        engine.save.revisitClaims = { ...nextClaims };
        engine.applyRevisitGrant(grantResult);
        saveCurrent();
      },
      Date.now(),
      coinsToGrant,
    );

    if (!destroyed && result.status === 'GRANTED_NOW') {
      showRevisitToast(result);
    }
  };

  const runRewardedAd = async (
    placement: RewardedAdPlacement,
    onCompleted: () => void,
  ): Promise<void> => {
    if (adBusy || destroyed) return;
    adBusy = true;
    try {
      const result = await platform.showRewardedAd(placement);
      if (destroyed) return;
      if (result.status === 'completed') {
        onCompleted();
      } else {
        showAdFeedbackToast(result.status);
      }
    } catch {
      if (!destroyed) showAdFeedbackToast('error');
    } finally {
      adBusy = false;
    }
  };

  const findHitButton = (x: number, y: number): string | null => {
    for (let i = hitRegions.length - 1; i >= 0; i -= 1) {
      if (hitTestRect(x, y, hitRegions[i].rect)) {
        return hitRegions[i].id;
      }
    }
    return null;
  };

  const shareSnapshotCard = async (): Promise<void> => {
    const s = getStrings(engine.save.locale);
    const brandTitle = options?.titleDisplay ?? s.titleMain;
    const isSaga =
      engine.mode === 'saga' && engine.activeSagaStage && engine.sagaResult;
    const rawTitle = isSaga
      ? formatTemplate(s.sagaShareTemplate, {
          stage: engine.activeSagaStage!.code,
          stars: engine.sagaResult!.stars,
        })
      : formatTemplate(s.shareMessageTemplate, {
          score: engine.score,
          mode: engine.mode === 'arcade' ? s.modeArcade : s.modeClassic,
        });
    const title = options?.brandName
      ? rawTitle.replace(/Batagor Master/g, options.brandName)
      : rawTitle;
    const payload: SharePayload = {
      title,
      query: isSaga
        ? `mode=saga&stage=${engine.activeSagaStage!.id}&stars=${engine.sagaResult!.stars}`
        : `mode=${engine.mode}&score=${engine.score}`,
      score: engine.score,
      mode: engine.mode,
      ...(isSaga
        ? {
            stageLabel: engine.activeSagaStage!.code,
            stars: engine.sagaResult!.stars,
          }
        : {}),
    };

    try {
      const card = renderShareCard(
        (w, h) => platform.createOffscreenCanvas?.(w, h) ?? null,
        engine,
        assets,
        s,
        brandTitle,
        (c, cx, cy, sc, t) => renderer.drawPlatingForShareCard(c, engine, assets, cx, cy, sc, t),
      );
      const res =
        card && typeof platform.shareImage === 'function'
          ? await platform.shareImage(card, payload)
          : await platform.shareScore(payload);
      if (destroyed) return;
      if (res.ok) {
        const toastMsg = card && res.simulated ? s.shareCardSavedToast : res.simulated ? s.shareToastSim : s.shareToastOk;
        const shareBonus = engine.claimDailyShareBonus();
        if (shareBonus > 0) {
          saveCurrent();
          platform.playAudio('ui_unlock', 0.85);
          vfx.showToast(
            `${toastMsg} · ${formatTemplate(s.shareBonusToast, { coins: shareBonus })}`,
            '#FFE866',
            3.0,
          );
        } else {
          vfx.showToast(toastMsg, '#8DF7B7', 2.4);
        }
      } else {
        vfx.showToast(s.shareToastFail, '#FF9E9E', 2.2);
      }
    } catch {
      if (!destroyed) vfx.showToast(s.shareToastFail, '#FF9E9E', 2.2);
    }
  };

  const handleUiAction = (buttonId: string): void => {
    const s = getStrings(engine.save.locale);
    startBgmIfNeeded();
    if (buttonId === 'saga_sheet_panel') {
      return;
    }
    platform.playAudio('ui_tap', 0.72);
    platform.vibrate('light');

    if (buttonId === 'open_saga_map') {
      vfx.clearRound();
      engine.openSagaMap();
      return;
    }
    if (buttonId === 'saga_close') {
      engine.goHome();
      return;
    }
    if (buttonId === 'saga_prev_chapter') {
      engine.jumpSagaMapToChapter(engine.getCurrentSagaChapterIndex() - 1);
      return;
    }
    if (buttonId === 'saga_next_chapter') {
      engine.jumpSagaMapToChapter(engine.getCurrentSagaChapterIndex() + 1);
      return;
    }
    if (buttonId === 'saga_jump_active') {
      engine.jumpSagaMapToActive();
      return;
    }
    if (buttonId === 'saga_quick_play') {
      const activeRegion = engine.save.saga.activeRegion;
      if (activeRegion === 'jabar' && !isRegionUnlocked(engine.save, 'jabar')) {
        if (hasJbrTastingTicket(engine.save)) {
          engine.selectSagaStage(1);
        } else {
          vfx.showToast(s.jbrLockedToast, '#FFCC80', 2.6);
        }
        return;
      }
      if (engine.sagaActiveTab !== 'bdg' && engine.sagaActiveTab !== 'jbr') {
        engine.setSagaProvinceTab('bdg');
      }
      engine.selectSagaStage(
        getNextUnfinishedStageId(
          engine.getSagaProgress(),
          engine.sagaDifficulty,
          engine.save.saga.activeRegion,
        ),
      );
      return;
    }
    if (buttonId === 'saga_tab_bdg_back') {
      engine.setSagaProvinceTab('bdg');
      return;
    }
    if (buttonId.startsWith('saga_tab_')) {
      const tabId = buttonId.slice('saga_tab_'.length) as SagaProvinceTabId;
      const tabDef = getSagaProvinceTab(tabId);
      engine.setSagaProvinceTab(tabId);
      if (!tabDef.available) {
        const regionName = s.localeCode === 'ID' ? tabDef.nameId : tabDef.nameEn;
        vfx.showToast(
          formatTemplate(s.sagaComingSoonToast, { region: regionName }),
          '#FFE082',
          2.5,
        );
      }
      return;
    }
    if (buttonId === 'saga_sheet_close' || buttonId === 'saga_sheet_backdrop') {
      engine.closeSagaSheet();
      return;
    }
    if (buttonId === 'saga_diff_normal') {
      engine.setSagaDifficulty('normal');
      return;
    }
    if (buttonId === 'saga_diff_pedas') {
      if (!engine.setSagaDifficulty('pedas')) {
        vfx.showToast(
          engine.save.saga.activeRegion === 'jabar'
            ? s.jbrPedasLockedToast
            : s.sagaPedasLockedToast,
          '#FFCC80',
          2.6,
        );
      }
      return;
    }
    if (buttonId === 'open_daily_challenge') {
      engine.openDailyChallenge(engine.screen);
      return;
    }
    if (buttonId === 'daily_hub_tab_checkin') {
      engine.switchDailyHubTab('checkin');
      return;
    }
    if (buttonId === 'daily_hub_tab_missions') {
      engine.switchDailyHubTab('missions');
      return;
    }
    if (buttonId === 'daily_hub_tab_challenge') {
      engine.switchDailyHubTab('challenge');
      return;
    }
    if (buttonId === 'close_daily_checkin') {
      engine.closeDailyCheckIn();
      return;
    }
    if (buttonId === 'claim_daily_checkin') {
      const res = engine.claimDailyCheckInNow();
      if (res.claimed) {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.9);
        playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
        platform.vibrate('medium');
        if (res.trialBladeId) {
          vfx.showToast(
            formatTemplate(s.checkInTrialToast, { blade: s.bladeNames[res.trialBladeId] }),
            '#FFE866',
            3.0,
          );
        } else if (res.shieldsGranted > 0) {
          vfx.showToast(s.checkInShieldToast, '#8DF7B7', 2.8);
        } else {
          vfx.showToast(
            formatTemplate(s.dailyToastClaimed, { coins: res.coinsGranted }),
            '#FFE866',
            2.6,
          );
        }
      }
      return;
    }
    if (buttonId === 'buy_streak_shield') {
      const res = engine.buyStreakShieldNow();
      if (res === 'bought') {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.88);
        platform.vibrate('medium');
        vfx.showToast(s.kuponCutiBoughtToast, '#8DF7B7', 2.4);
      } else if (res === 'max') {
        vfx.showToast(s.kuponCutiMaxTag, '#FFE082', 2.0);
      } else {
        vfx.showToast(s.shopNotEnough, '#FF9E9E', 2.0);
      }
      return;
    }
    if (buttonId === 'streak_rescue_ad') {
      void runRewardedAd('streak_rescue', () => {
        const restored = engine.applyStreakRescueAd();
        if (restored > 0) {
          saveCurrent();
          platform.playAudio('shield_save', 0.92);
          platform.vibrate('medium');
          vfx.showToast(
            formatTemplate(s.streakRescueSuccessToast, { n: restored }),
            '#8DF7B7',
            2.8,
          );
        }
      });
      return;
    }
    if (buttonId === 'close_daily_challenge') {
      engine.closeDailyChallenge();
      return;
    }
    if (buttonId === 'start_daily_challenge') {
      vfx.clearRound();
      engine.startDailyChallenge();
      return;
    }
    if (buttonId === 'claim_streak_3' || buttonId === 'claim_streak_7') {
      const milestone = buttonId === 'claim_streak_3' ? 3 : 7;
      const c = engine.claimDailyStreakChest(milestone);
      if (c > 0) {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.9);
        playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
        platform.vibrate('medium');
        vfx.showToast(formatTemplate(s.dailyChallengeToastClaim, { coins: c }), '#FFE866', 2.6);
      }
      return;
    }
    if (buttonId === 'open_liga_juragan') {
      engine.openLigaJuragan(engine.screen);
      return;
    }
    if (buttonId === 'close_liga_juragan') {
      engine.closeLigaJuragan();
      return;
    }
    if (buttonId === 'liga_tab_trophies') {
      engine.setLigaTab('trophies');
      return;
    }
    if (buttonId === 'liga_tab_recipes') {
      engine.setLigaTab('recipes');
      return;
    }
    if (buttonId === 'recipe_prev') {
      engine.setRecipeBookPage(engine.recipeBookPage - 1);
      return;
    }
    if (buttonId === 'recipe_next') {
      engine.setRecipeBookPage(engine.recipeBookPage + 1);
      return;
    }
    if (buttonId === 'recipe_popover_close') {
      engine.selectRecipeCard(null);
      return;
    }
    if (buttonId.startsWith('recipe_card_')) {
      const entityId = buttonId.slice('recipe_card_'.length) as EntityId;
      engine.selectRecipeCard(entityId);
      return;
    }
    if (buttonId.startsWith('recipe_claim_')) {
      const entityId = buttonId.slice('recipe_claim_'.length) as EntityId;
      const coins = engine.claimRecipeMasteryById(entityId);
      if (coins > 0) {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.9);
        playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
        platform.vibrate('medium');
        vfx.showToast(formatTemplate(s.dailyToastClaimed, { coins }), '#FFE866', 2.6);
      }
      return;
    }
    if (buttonId === 'gpgs_leaderboards') {
      void (async () => {
        const ok = await platform.showLeaderboards?.();
        if (!ok && !destroyed) {
          vfx.showToast(s.ligaGpgsLocalToast, '#FFE082', 2.6);
        }
      })();
      return;
    }
    if (buttonId === 'gpgs_achievements') {
      void (async () => {
        const ok = await platform.showAchievements?.();
        if (!ok && !destroyed) {
          vfx.showToast(s.ligaGpgsLocalToast, '#FFE082', 2.6);
        }
      })();
      return;
    }
    if (buttonId === 'saga_start_stage') {
      if (engine.sagaSelectedStageId !== null) {
        vfx.clearRound();
        engine.startSagaStage(engine.sagaSelectedStageId);
      }
      return;
    }
    if (buttonId === 'saga_start_mercy_free') {
      if (engine.sagaSelectedStageId !== null) {
        vfx.clearRound();
        engine.startSagaStage(engine.sagaSelectedStageId, { mercyBoost: true });
        vfx.showToast(s.mercyBoostActiveToast, '#8DF7B7', 2.2);
      }
      return;
    }
    if (buttonId === 'saga_start_mercy_ad') {
      if (engine.sagaSelectedStageId !== null) {
        const sid = engine.sagaSelectedStageId;
        void runRewardedAd('mercy_boost', () => {
          vfx.clearRound();
          engine.startSagaStage(sid, { mercyBoost: true });
          vfx.showToast(s.mercyBoostActiveToast, '#8DF7B7', 2.2);
        });
      }
      return;
    }
    if (buttonId === 'saga_next_stage') {
      if (engine.activeSagaStage && !engine.isDailyChallengeRun && !engine.isJbrTastingRun) {
        const nextId = Math.min(
          SAGA_REGIONS[engine.save.saga.activeRegion].stages.length,
          engine.activeSagaStage.id + 1,
        );
        vfx.clearRound();
        engine.startSagaStage(nextId);
      }
      return;
    }
    if (buttonId.startsWith('saga_node_')) {
      const stageId = Number(buttonId.slice('saga_node_'.length));
      if (Number.isInteger(stageId) && stageId >= 1) {
        if (!engine.selectSagaStage(stageId)) {
          const lockedMsg =
            engine.save.saga.activeRegion === 'jabar' && !isRegionUnlocked(engine.save, 'jabar')
              ? s.jbrLockedToast
              : formatTemplate(s.sagaLockedToast, { n: Math.max(1, stageId - 1) });
          vfx.showToast(lockedMsg, '#FFCC80', 2.1);
        }
      }
      return;
    }
    if (buttonId.startsWith('saga_vault_')) {
      const starsReq = Number(buttonId.slice('saga_vault_'.length));
      const coins = engine.claimSagaVault(starsReq);
      if (coins > 0) {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.9);
        playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
        platform.vibrate('medium');
        vfx.showToast(
          formatTemplate(s.sagaVaultClaimToast, { coins }),
          '#FFE866',
          2.6,
        );
      } else {
        const claimed = engine.getSagaProgress().claimedVaults.includes(starsReq);
        const total = getTotalSagaStars(engine.getSagaProgress());
        vfx.showToast(
          claimed
            ? s.sagaVaultClaimed
            : formatTemplate(s.sagaVaultNeedStars, { n: Math.max(0, starsReq - total) }),
          '#FFD98A',
          2.0,
        );
      }
      return;
    }
    if (buttonId === 'open_daily_missions') {
      if (canClaimDailyCheckIn(engine.save.checkIn)) {
        engine.openDailyCheckIn(engine.screen);
      } else {
        engine.openDailyMissions(engine.screen);
      }
      return;
    }
    if (buttonId === 'close_daily_missions') {
      engine.closeDailyMissions();
      return;
    }
    if (buttonId === 'claim_daily_bonus') {
      const c = engine.claimDailyAllBonusCoins();
      if (c > 0) {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.9);
        playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
        platform.vibrate('medium');
        vfx.showToast(formatTemplate(s.dailyToastClaimed, { coins: c }), '#FFE866', 2.4);
      }
      return;
    }
    if (buttonId.startsWith('claim_daily_')) {
      const missionId = buttonId.slice('claim_daily_'.length);
      const c = engine.claimDailyMissionById(missionId);
      if (c > 0) {
        saveCurrent();
        platform.playAudio('ui_unlock', 0.9);
        playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
        platform.vibrate('medium');
        vfx.showToast(formatTemplate(s.dailyToastClaimed, { coins: c }), '#FFE866', 2.4);
      }
      return;
    }

    if (buttonId === 'play_classic') {
      vfx.clearRound();
      engine.startRun('classic');
      return;
    }
    if (buttonId === 'play_arcade') {
      vfx.clearRound();
      engine.startRun('arcade');
      return;
    }
    if (buttonId === 'pause_game') {
      engine.pause();
      activePointerId = null;
      vfx.clearTrail();
      return;
    }
    if (buttonId === 'resume_game') {
      engine.resume();
      return;
    }
    if (buttonId === 'restart_game') {
      vfx.clearRound();
      if (engine.isDailyChallengeRun) {
        engine.startDailyChallenge({ isReplay: true });
      } else if (engine.mode === 'saga' && engine.activeSagaStage) {
        engine.startSagaStage(engine.activeSagaStage.id, { isReplay: true });
      } else {
        engine.startRun(engine.mode, { isReplay: true });
      }
      return;
    }
    if (buttonId === 'go_home') {
      vfx.clearRound();
      engine.goHome();
      return;
    }
    if (buttonId === 'open_shop' || buttonId === 'open_shop_gear') {
      vfx.clearShopTrail();
      engine.openShop(engine.screen);
      return;
    }
    if (buttonId === 'shop_test_pad') {
      return;
    }
    if (buttonId === 'close_shop') {
      vfx.clearShopTrail();
      engine.closeShop();
      return;
    }
    if (buttonId === 'tab_blades') {
      engine.setShopTab('blades');
      return;
    }
    if (buttonId === 'tab_boards') {
      engine.setShopTab('boards');
      return;
    }
    if (buttonId === 'shop_blade_prev') {
      engine.setShopBladePage(engine.shopBladePage - 1);
      return;
    }
    if (buttonId === 'shop_blade_next') {
      engine.setShopBladePage(engine.shopBladePage + 1);
      return;
    }
    if (buttonId === 'shop_board_prev') {
      engine.setShopBoardPage(engine.shopBoardPage - 1);
      return;
    }
    if (buttonId === 'shop_board_next') {
      engine.setShopBoardPage(engine.shopBoardPage + 1);
      return;
    }
    if (buttonId === 'toggle_mute') {
      const muted = engine.toggleMute();
      platform.setMuted(muted);
      if (muted) {
        platform.pauseAllAudio();
      } else {
        if (!bgmStarted) {
          startBgmIfNeeded();
        } else {
          platform.resumeBgm();
        }
        platform.playAudio('ui_tap', 0.72);
      }
      saveCurrent();
      return;
    }
    if (buttonId === 'toggle_voice') {
      const enabled = engine.toggleVoice();
      if (enabled && !engine.save.muted) {
        playVoice('voice_mantap', { force: true, duckMs: 1770 });
      }
      saveCurrent();
      return;
    }
    if (buttonId === 'toggle_lang') {
      engine.toggleLocale();
      saveCurrent();
      return;
    }
    if (buttonId === 'revive_skip') {
      engine.declineRevive();
      return;
    }
    if (buttonId === 'revive_ad') {
      const placement: RewardedAdPlacement =
        engine.reviveReason === 'saga_continue' ? 'saga_continue' : 'classic_revive';
      void runRewardedAd(placement, () => {
        if (engine.reviveFromAd()) {
          vfx.showToast(s.adRevivedToast, '#6BFFB0', 2.4);
          platform.playAudio('ui_unlock', 0.85);
          platform.vibrate('medium');
        }
      });
      return;
    }
    if (buttonId === 'double_coins') {
      if (engine.doubleCoinsClaimed || engine.runCoinsEarned <= 0) return;
      void runRewardedAd('double_coins', () => {
        const added = engine.claimDoubleCoins();
        if (added > 0) {
          saveCurrent();
          vfx.showToast(`${s.adDoubledToast} (+${added})`, '#FFE866', 2.6);
          platform.playAudio('ui_unlock', 0.85);
          platform.vibrate('medium');
        }
      });
      return;
    }
    if (buttonId === 'shop_free_coins') {
      void runRewardedAd('shop_free_coins', () => {
        engine.grantFreeShopCoins(100);
        saveCurrent();
        vfx.showToast(formatTemplate(s.adGrantedCoins, { coins: 100 }), '#FFE866', 2.5);
        platform.playAudio('ui_unlock', 0.85);
        platform.vibrate('medium');
      });
      return;
    }
    if (buttonId === 'share_score' || buttonId === 'share_card') {
      void shareSnapshotCard();
      return;
    }
    if (buttonId === 'toggle_plate_showcase') {
      engine.togglePlateShowcase(true);
      return;
    }

    if (buttonId.startsWith('blade_')) {
      const bladeId = buttonId.slice('blade_'.length) as BladeId;
      if (BLADE_LIST.some((b) => b.id === bladeId)) {
        const res = engine.buyOrEquipBlade(bladeId);
        if (res.action === 'unlocked') {
          saveCurrent();
          platform.playAudio('ui_unlock', 0.9);
          playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
          platform.vibrate('medium');
          vfx.showToast(
            formatTemplate(s.shopUnlockedToast, { item: s.bladeNames[bladeId] }),
            '#FFE866',
            2.4,
          );
        } else if (res.action === 'equipped') {
          saveCurrent();
        } else {
          vfx.showToast(s.shopNotEnough, '#FF9E9E', 2.0);
        }
      }
      return;
    }

    if (buttonId.startsWith('board_')) {
      const boardId = buttonId.slice('board_'.length) as BoardId;
      if (BOARD_LIST.some((b) => b.id === boardId)) {
        const res = engine.buyOrEquipBoard(boardId);
        if (res.action === 'unlocked') {
          saveCurrent();
          platform.playAudio('ui_unlock', 0.9);
          playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
          platform.vibrate('medium');
          vfx.showToast(
            formatTemplate(s.shopUnlockedToast, { item: s.boardNames[boardId] }),
            '#FFE866',
            2.4,
          );
        } else if (res.action === 'equipped') {
          saveCurrent();
        } else {
          vfx.showToast(s.shopNotEnough, '#FF9E9E', 2.0);
        }
      }
    }
  };

  const processEngineEvents = (events: GameEvent[]) => {
    const s = getStrings(engine.save.locale);
    let dirty = false;

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      switch (ev.type) {
        case 'slice': {
          vfx.spawnSliceEffect(ev.entityId, ev.x, ev.y, ev.angle, ev.goldenHit);
          vfx.triggerScorePop();
          vfx.spawnCallout({
            x: ev.x,
            y: ev.y - 16,
            text: `+${ev.points}`,
            subText: ev.coins > 0 ? `+${ev.coins} ${s.coinUnit}` : '',
            color: ev.goldenHit ? '#FFF176' : ev.frenzy ? '#B2FF59' : '#FFFFFF',
            fontSize: ev.goldenHit ? 32 : 26,
            duration: 0.68,
          });
          if (ev.goldenHit) {
            platform.playAudio('golden_hit', 0.9);
            platform.vibrate('medium');
          } else {
            platform.playAudio('slice_crunch', 0.78);
            platform.vibrate('light');
          }
          break;
        }
        case 'combo': {
          const bannerText =
            ev.tier === 'gaskeun'
              ? s.comboGaskeun
              : ev.tier === 'wareug_pisan'
                ? s.comboWareugPisan
                : ev.tier === 'raoseun'
                  ? s.comboRaoseun
                  : s.comboMantap;
          const subText =
            ev.tier === 'gaskeun'
              ? formatTemplate(s.comboGaskeunSub, { n: ev.count })
              : ev.tier === 'wareug_pisan'
                ? formatTemplate(s.comboWareugPisanSub, { n: ev.count })
                : ev.tier === 'raoseun'
                  ? s.comboRaoseunSub
                  : s.comboMantapSub;
          const color =
            ev.tier === 'gaskeun'
              ? '#FFE033'
              : ev.tier === 'wareug_pisan'
                ? '#FFB703'
                : ev.tier === 'raoseun'
                  ? '#8DF7B7'
                  : '#FFF5B0';

          vfx.spawnCallout({
            x: ev.x,
            y: ev.y - 34,
            text: bannerText,
            subText: `${subText}  +${ev.bonusPoints}`,
            color,
            strokeColor: '#351203',
            fontSize: ev.tier === 'gaskeun' ? 48 : 40,
            duration: 1.15,
            isBanner: true,
          });
          vfx.triggerHitStop(ev.count >= 5 ? 0.048 : 0.036);
          vfx.triggerShake(ev.count >= 5 ? 10 : 6, 0.22);
          platform.playAudio('combo_angklung', 0.92);
          playVoice(
            ev.tier === 'gaskeun'
              ? 'voice_gaskeun'
              : ev.tier === 'raoseun'
                ? 'voice_raos_pisan'
                : 'voice_mantap',
            {
              cooldownMs: 1400,
              duckMs:
                ev.tier === 'gaskeun'
                  ? 1400
                  : ev.tier === 'raoseun'
                    ? 1720
                    : 1770,
            },
          );
          platform.vibrate('medium');
          break;
        }
        case 'frenzy_start': {
          vfx.spawnFrenzyBurst(ev.x, ev.y);
          vfx.spawnCallout({
            x: LOGICAL_WIDTH * 0.5,
            y: 310,
            text: s.frenzyTitle,
            subText: s.frenzySub,
            color: '#FFE854',
            strokeColor: '#2B4200',
            fontSize: 44,
            duration: 1.35,
            isBanner: true,
          });
          platform.playAudio('fever_start', 0.95);
          platform.vibrate('heavy');
          break;
        }
        case 'kuah_start': {
          vfx.spawnKuahBurst(ev.x, ev.y);
          const kuahSub = ev.pausedTimer
            ? s.kuahSubArcade
            : ev.healedLife
              ? s.kuahSubHeal
              : s.kuahSubFull;
          vfx.spawnCallout({
            x: LOGICAL_WIDTH * 0.5,
            y: 350,
            text: s.kuahTitle,
            subText: kuahSub,
            color: '#FDE68A',
            strokeColor: '#451A03',
            fontSize: 40,
            duration: 1.45,
            isBanner: true,
          });
          platform.playAudio('kuah_splash', 0.95);
          playVoice('voice_raos_pisan', { force: true, duckMs: 1720 });
          platform.vibrate('heavy');
          break;
        }
        case 'cimol_pop': {
          vfx.spawnCimolPopBurst(ev.x, ev.y);
          vfx.spawnCallout({
            x: Math.max(96, Math.min(LOGICAL_WIDTH - 96, ev.x)),
            y: Math.max(185, ev.y - 26),
            text: s.cimolPopCallout,
            color: '#FEF08A',
            strokeColor: '#5C2A00',
            fontSize: 28,
            duration: 0.72,
          });
          platform.playAudio('cimol_pop', 0.88);
          platform.vibrate('light');
          break;
        }
        case 'seblak_crunch': {
          vfx.spawnCallout({
            x: Math.max(115, Math.min(LOGICAL_WIDTH - 115, ev.x)),
            y: Math.max(185, ev.y - 24),
            text: s.seblakCrunchCallout,
            color: '#FDBA74',
            strokeColor: '#5C1B06',
            fontSize: 26,
            duration: 0.75,
          });
          platform.playAudio('seblak_crunch', 0.9);
          platform.vibrate('light');
          break;
        }
        case 'nanas_magnet': {
          vfx.spawnCallout({
            x: Math.max(115, Math.min(LOGICAL_WIDTH - 115, ev.x)),
            y: Math.max(185, ev.y - 24),
            text: s.nanasMagnetCallout,
            color: '#FEF08A',
            strokeColor: '#4A3404',
            fontSize: 26,
            duration: 0.78,
          });
          platform.playAudio('golden_hit', 0.75);
          platform.vibrate('light');
          break;
        }
        case 'kupat_split': {
          vfx.spawnCallout({
            x: Math.max(115, Math.min(LOGICAL_WIDTH - 115, ev.x)),
            y: Math.max(185, ev.y - 24),
            text: s.kupatSplitCallout,
            color: '#BBF7D0',
            strokeColor: '#14532D',
            fontSize: 25,
            duration: 0.72,
          });
          platform.vibrate('light');
          break;
        }
        case 'shield_save': {
          vfx.showToast(s.kuponCutiAutoSaveToast, '#FFE866', 3.0);
          platform.playAudio('shield_save', 0.9);
          platform.vibrate('medium');
          dirty = true;
          break;
        }
        case 'pare_hit': {
          vfx.spawnPareBitterPuff(ev.x, ev.y);
          vfx.spawnCallout({
            x: Math.max(106, Math.min(LOGICAL_WIDTH - 106, ev.x)),
            y: Math.max(198, ev.y - 18),
            text: s.pareTitle,
            subText: ev.timePenalty > 0 ? s.pareSubArcade : s.pareSubClassic,
            color: '#BEF264',
            strokeColor: '#1A2E05',
            fontSize: 34,
            duration: 1.0,
            isBanner: true,
          });
          platform.playAudio('pare_bitter', 0.90);
          platform.vibrate('medium');
          break;
        }
        case 'cabai_hit': {
          vfx.spawnCabaiExplosion(ev.x, ev.y);
          vfx.spawnCallout({
            x: Math.max(100, Math.min(LOGICAL_WIDTH - 100, ev.x)),
            y: Math.max(200, ev.y - 24),
            text: s.cabaiTitle,
            subText: ev.penalty > 0 ? s.cabaiSub : '',
            color: '#FF5C5C',
            strokeColor: '#2E0406',
            fontSize: 40,
            duration: 1.05,
            isBanner: true,
          });
          platform.playAudio('cabai_boom', 0.95);
          playVoice('voice_kade_lada', { force: true, duckMs: 1220 });
          platform.vibrate('heavy');
          break;
        }
        case 'gosong_hit': {
          vfx.spawnGosongPuff(ev.x, ev.y);
          vfx.spawnCallout({
            x: Math.max(96, Math.min(LOGICAL_WIDTH - 96, ev.x)),
            y: Math.max(195, ev.y - 18),
            text: s.gosongTitle,
            subText: s.gosongSub,
            color: '#CFC8C8',
            strokeColor: '#1E1A1A',
            fontSize: 34,
            duration: 0.95,
            isBanner: true,
          });
          platform.playAudio('gosong_cough', 0.85);
          playVoice('voice_aduh_tutung', { cooldownMs: 1600, duckMs: 1350 });
          platform.vibrate('medium');
          break;
        }
        case 'comedy_hit': {
          vfx.spawnComedyEffect(ev.entityId, ev.x, ev.y, ev.angle);
          const colorMap = {
            cicak: '#A3E635',
            kecoa: '#FDE047',
            pesawat_kertas: '#BAE6FD',
            garpu_somay: '#E2E8F0',
            telor_mentah: '#FACC15',
            sendal_jepit: '#38BDF8',
          } as const;
          const sfxMap = {
            cicak: 'comedy_boing',
            sendal_jepit: 'comedy_boing',
            kecoa: 'comedy_splat',
            telor_mentah: 'comedy_splat',
            garpu_somay: 'comedy_clang',
            pesawat_kertas: 'comedy_paper',
          } as const;
          vfx.spawnCallout({
            x: Math.max(155, Math.min(LOGICAL_WIDTH - 155, ev.x)),
            y: Math.max(200, ev.y - 26),
            text: s.comedyTitles[ev.entityId],
            subText: s.comedySubs[ev.entityId],
            color: colorMap[ev.entityId],
            strokeColor: '#2E0938',
            fontSize: 30,
            duration: 1.15,
            isBanner: true,
          });
          platform.playAudio(sfxMap[ev.entityId], 0.90);
          platform.vibrate('medium');
          break;
        }
        case 'miss': {
          vfx.triggerLifeLost();
          vfx.spawnCallout({
            x: ev.x,
            y: ev.y,
            text: s.missCallout,
            color: '#FF7070',
            strokeColor: '#36090C',
            fontSize: 28,
            duration: 0.8,
            vy: -48,
          });
          vfx.triggerShake(5, 0.16);
          platform.playAudio('miss_drop', 0.78);
          platform.vibrate('light');
          break;
        }
        case 'stage_intro_start': {
          platform.playAudio('stage_intro', ev.express ? 0.42 : 0.80);
          break;
        }
        case 'stage_intro_complete': {
          if (!engine.stageIntroExpress) {
            playVoice('voice_gaskeun', { force: true, duckMs: 1400 });
          }
          platform.vibrate('light');
          break;
        }
        case 'plating_start': {
          platform.playAudio('plate_drop', 0.68);
          break;
        }
        case 'plating_drop': {
          platform.playAudio('plate_drop', 0.50);
          break;
        }
        case 'plating_sauce_pour': {
          platform.playAudio('sauce_pour', 0.86);
          playVoice('voice_wilujeng_tuang', { force: true, duckMs: 1250 });
          platform.vibrate('light');
          break;
        }
        case 'revive_success': {
          vfx.triggerFlash('#6BFFB0', 0.3);
          break;
        }
        case 'game_over': {
          platform.playAudio('game_over', 0.88);
          platform.vibrate('medium');
          break;
        }
        case 'save_dirty': {
          dirty = true;
          break;
        }
        case 'spawn_whoosh': {
          break;
        }
        case 'saga_phase': {
          const text = ev.phase === 1 ? s.sagaBossPhase2 : s.sagaBossPhase3;
          vfx.spawnCallout({
            x: LOGICAL_WIDTH * 0.5,
            y: 300,
            text,
            color: ev.phase === 1 ? '#FFE854' : '#FF8A65',
            strokeColor: '#2B1002',
            fontSize: 38,
            duration: 1.35,
            isBanner: true,
          });
          platform.playAudio(ev.phase === 1 ? 'fever_start' : 'combo_angklung', 0.92);
          platform.vibrate('medium');
          break;
        }
        case 'saga_vault_claimed': {
          dirty = true;
          break;
        }
        case 'daily_mission_ready': {
          vfx.showToast(s.dailyToastComplete, '#8DF7B7', 2.8);
          break;
        }
        case 'checkin_claimed': {
          dirty = true;
          break;
        }
        case 'recipe_mastery_claimed': {
          dirty = true;
          break;
        }
        case 'title_badge_unlocked': {
          vfx.showToast(s.titleBadgeNames[ev.badgeId], '#FFE866', 3.0);
          dirty = true;
          break;
        }
        case 'achievement_unlocked': {
          vfx.showToast(
            formatTemplate(s.achievementUnlockedToast, {
              title: s.achievementTitles[ev.achievementId],
              coins: ev.coins,
            }),
            '#FFE866',
            3.0,
          );
          platform.playAudio('ui_unlock', 0.9);
          playVoice('voice_hatur_nuhun', { force: true, duckMs: 1270 });
          void platform.unlockAchievement?.(ev.achievementId);
          dirty = true;
          break;
        }
        case 'leaderboard_score': {
          void platform.submitLeaderboardScore?.(ev.leaderboardId, ev.score);
          break;
        }
      }
    }

    if (dirty) {
      saveCurrent();
    }
  };

  const SAGA_STATIC_BUTTONS = new Set<string>([
    'saga_close',
    'saga_jump_active',
    'saga_prev_chapter',
    'saga_next_chapter',
    'open_shop',
    'open_daily_missions',
    'saga_quick_play',
    'saga_tab_bdg',
    'saga_tab_jbr',
    'saga_tab_jtg',
    'saga_tab_jtm',
    'saga_tab_nsr',
    'saga_tab_bdg_back',
    'saga_diff_normal',
    'saga_diff_pedas',
    'open_daily_challenge',
  ]);

  // Pointer listeners (adapter delivers coords already in logical 540×960)
  const onTouchStart = (pt: TouchPoint) => {
    if (destroyed) return;
    startBgmIfNeeded();

    const hitId = findHitButton(pt.x, pt.y);
    if (engine.screen === 'STAGE_INTRO') {
      engine.skipStageIntro();
      platform.playAudio('ui_tap', 0.45);
      activePointerId = null;
      pressedButtonId = null;
      return;
    }

    if (engine.screen === 'PLATING_OUTRO') {
      engine.skipPlatingOutro();
      platform.playAudio('ui_tap', 0.45);
      activePointerId = null;
      pressedButtonId = null;
      return;
    }

    if (engine.screen === 'GAME_OVER' && engine.plateShowcaseMode) {
      if (hitId === 'share_card') {
        pressedButtonId = 'share_card';
        activePointerId = pt.id;
        return;
      }
      engine.togglePlateShowcase(false);
      platform.playAudio('ui_tap', 0.45);
      activePointerId = null;
      pressedButtonId = null;
      return;
    }

    if (engine.screen === 'SAGA_MAP') {
      if (
        engine.sagaSelectedStageId !== null ||
        (engine.sagaActiveTab !== 'bdg' && engine.sagaActiveTab !== 'jbr') ||
        (hitId !== null && SAGA_STATIC_BUTTONS.has(hitId))
      ) {
        activePointerId = pt.id;
        pressedButtonId = hitId;
        sagaDragging = false;
        sagaDragMoved = false;
        return;
      }
      engine.releaseSagaMapDrag(0);
      activePointerId = pt.id;
      pressedButtonId = hitId;
      sagaDragging = true;
      sagaDragMoved = false;
      sagaDragStartX = pt.x;
      sagaDragStartY = pt.y;
      sagaDragLastY = pt.y;
      sagaDragLastMs = platform.now();
      sagaDragVelocity = 0;
      return;
    }

    if (engine.screen === 'PLAYING') {
      if (hitId === 'pause_game') {
        pressedButtonId = hitId;
        activePointerId = pt.id;
        return;
      }
      activePointerId = pt.id;
      lastTouchX = pt.x;
      lastTouchY = pt.y;
      vfx.clearTrail();
      vfx.addTrailPoint(pt.x, pt.y, engine.getActiveBladeId());
      return;
    }

    if (engine.screen === 'TITLE') {
      activePointerId = pt.id;
      lastTouchX = pt.x;
      lastTouchY = pt.y;
      titleSwipeDistance = 0;
      pressedButtonId = hitId;
      vfx.clearTrail();
      vfx.addTrailPoint(pt.x, pt.y, engine.getActiveBladeId());
      return;
    }

    if (engine.screen === 'SHOP' && hitId === 'shop_test_pad') {
      activePointerId = pt.id;
      lastTouchX = pt.x;
      lastTouchY = pt.y;
      shopPadSwiping = true;
      pressedButtonId = null;
      vfx.clearShopTrail();
      vfx.addShopTrailPoint(pt.x, pt.y, engine.getActiveBladeId());
      return;
    }

    activePointerId = pt.id;
    pressedButtonId = hitId;
  };

  const playSwipeSfx = (volume: number) => {
    if (engine.getActiveBladeId() === 'gunting_gerobak') {
      platform.playAudio('gunting_snip', volume);
      return;
    }
    whooshToggle = !whooshToggle;
    platform.playAudio(whooshToggle ? 'swipe_1' : 'swipe_2', volume);
  };

  const onTouchMove = (pt: TouchPoint) => {
    if (destroyed || activePointerId === null || pt.id !== activePointerId) return;

    // Vertical inertial scroll drag on Saga Map (Bandung / West Java)
    if (engine.screen === 'SAGA_MAP' && sagaDragging) {
      const totalDy = pt.y - sagaDragStartY;
      const totalDx = pt.x - sagaDragStartX;
      if (!sagaDragMoved && Math.hypot(totalDx, totalDy) >= 10) {
        sagaDragMoved = true;
        pressedButtonId = null;
      }
      if (sagaDragMoved) {
        const nowMs = platform.now();
        const dtSec = Math.max(0.008, (nowMs - sagaDragLastMs) / 1000);
        const deltaScroll = -(pt.y - sagaDragLastY);
        engine.scrollSagaMapBy(deltaScroll);
        const instVel = deltaScroll / dtSec;
        sagaDragVelocity = sagaDragVelocity * 0.55 + instVel * 0.45;
        sagaDragLastY = pt.y;
        sagaDragLastMs = nowMs;
      }
      return;
    }

    const dx = pt.x - lastTouchX;
    const dy = pt.y - lastTouchY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 2) return;

    // Interactive live Blade Test Pad inside Warung Shop
    if (engine.screen === 'SHOP' && shopPadSwiping) {
      vfx.addShopTrailPoint(pt.x, pt.y, engine.getActiveBladeId());
      const nowMs = platform.now();
      if (dist >= 22 && nowMs - lastWhooshMs >= 165) {
        lastWhooshMs = nowMs;
        playSwipeSfx(0.36);
      }
      lastTouchX = pt.x;
      lastTouchY = pt.y;
      return;
    }

    // Live blade trail & Slice-to-Play (plus D1 smart entry on floating title snacks!)
    if (engine.screen === 'TITLE') {
      vfx.addTrailPoint(pt.x, pt.y, engine.getActiveBladeId());
      titleSwipeDistance += dist;
      const nowMs = platform.now();
      if (dist >= 22 && nowMs - lastWhooshMs >= 165) {
        lastWhooshMs = nowMs;
        playSwipeSfx(0.38);
      }
      if (titleSwipeDistance >= 20 && engine.save.totalSliced === 0) {
        for (let fi = 0; fi < engine.titleFloaters.length; fi += 1) {
          const floater = engine.titleFloaters[fi];
          if (
            segmentIntersectsCircle(
              lastTouchX,
              lastTouchY,
              pt.x,
              pt.y,
              floater.x,
              floater.y,
              floater.radius + 10,
            )
          ) {
            const angle = Math.atan2(dy, dx);
            vfx.clearRound();
            vfx.spawnSliceEffect(floater.entityId, floater.x, floater.y, angle, false);
            platform.playAudio('slice_crunch', 0.85);
            platform.vibrate('light');
            pressedButtonId = null;
            activePointerId = null;
            titleSwipeDistance = 0;
            vfx.clearTrail();
            engine.startFirstTutorialRun();
            return;
          }
        }
      }
      if (titleSwipeDistance >= 36) {
        const crossed = findHitButton(pt.x, pt.y);
        if (
          crossed === 'open_saga_map' ||
          crossed === 'play_classic' ||
          crossed === 'play_arcade'
        ) {
          const angle = Math.atan2(dy, dx);
          vfx.clearRound();
          vfx.spawnSliceEffect(
            crossed === 'open_saga_map'
              ? 'batagor_emas'
              : crossed === 'play_classic'
                ? 'batagor_tahu'
                : 'jeruk_limau',
            pt.x,
            pt.y,
            angle,
            crossed === 'open_saga_map',
          );
          platform.playAudio(crossed === 'open_saga_map' ? 'golden_hit' : 'slice_crunch', 0.8);
          platform.vibrate('light');
          pressedButtonId = null;
          activePointerId = null;
          titleSwipeDistance = 0;
          vfx.clearTrail();
          if (crossed === 'open_saga_map') {
            engine.openSagaMap();
          } else {
            engine.startRun(crossed === 'play_classic' ? 'classic' : 'arcade');
          }
          return;
        }
      }
      lastTouchX = pt.x;
      lastTouchY = pt.y;
      return;
    }

    if (engine.screen !== 'PLAYING' || pressedButtonId !== null) {
      return;
    }

    vfx.addTrailPoint(pt.x, pt.y, engine.getActiveBladeId());

    // Velocity-gated swipe whoosh / Gunting Gerobak snip SFX
    const nowMs = platform.now();
    if (dist >= 22 && nowMs - lastWhooshMs >= 165) {
      lastWhooshMs = nowMs;
      playSwipeSfx(0.42);
    }

    engine.sliceSegment(lastTouchX, lastTouchY, pt.x, pt.y);
    lastTouchX = pt.x;
    lastTouchY = pt.y;
  };

  const onTouchEnd = (pt: TouchPoint) => {
    if (destroyed || activePointerId === null || pt.id !== activePointerId) return;

    shopPadSwiping = false;
    titleSwipeDistance = 0;

    if (engine.screen === 'SAGA_MAP' && sagaDragging) {
      const wasDrag = sagaDragMoved;
      const target = pressedButtonId;
      const vel = sagaDragVelocity;
      sagaDragging = false;
      sagaDragMoved = false;
      sagaDragVelocity = 0;
      pressedButtonId = null;
      activePointerId = null;
      if (wasDrag) {
        engine.releaseSagaMapDrag(vel);
      } else if (target !== null && findHitButton(pt.x, pt.y) === target) {
        handleUiAction(target);
      }
      return;
    }

    if (pressedButtonId !== null) {
      const hitAtRelease = findHitButton(pt.x, pt.y);
      const target = pressedButtonId;
      pressedButtonId = null;
      activePointerId = null;
      if (hitAtRelease === target) {
        handleUiAction(target);
      }
      return;
    }

    activePointerId = null;
  };

  const onTouchCancel = (pt: TouchPoint) => {
    if (activePointerId !== null && pt.id === activePointerId) {
      activePointerId = null;
      pressedButtonId = null;
      shopPadSwiping = false;
      sagaDragging = false;
      sagaDragMoved = false;
      sagaDragVelocity = 0;
      titleSwipeDistance = 0;
      vfx.clearTrail();
    }
  };

  platform.onTouchStart(onTouchStart);
  platform.onTouchMove(onTouchMove);
  platform.onTouchEnd(onTouchEnd);
  platform.onTouchCancel(onTouchCancel);

  // Single lifecycle listeners for hide / show
  platform.onHide(() => {
    if (destroyed) return;
    if (engine.screen === 'PLAYING') {
      engine.pause();
    }
    activePointerId = null;
    pressedButtonId = null;
    sagaDragging = false;
    sagaDragMoved = false;
    sagaDragVelocity = 0;
    vfx.clearTrail();
    platform.pauseAllAudio();
    saveCurrent();
  });

  platform.onShow(() => {
    if (destroyed) return;
    lastFrameMs = platform.now();
    const refreshedMissions = ensureDailyMissionsFresh(engine.save);
    const shieldSaved = engine.syncDailyChallengeShields();
    const drained = engine.drainEvents();
    if (shieldSaved) {
      const s = getStrings(engine.save.locale);
      vfx.showToast(s.kuponCutiAutoSaveToast, '#FFE866', 3.4);
      platform.playAudio('shield_save', 0.9);
    }
    if (refreshedMissions || shieldSaved || drained.some((e) => e.type === 'save_dirty')) {
      saveCurrent();
    }
    if (!engine.save.muted) {
      platform.resumeBgm();
    }
    if (!options?.disableRevisit) {
      void performRevisitCheck();
    }
  });

  // Render helper with uniform centered portrait scaling
  const renderFrame = (metrics: SystemMetrics) => {
    if (!ctx) return;
    const baseDpr = Math.max(1, Math.min(2, metrics.pixelRatio || 1));
    const dpr = Math.max(1, baseDpr * qualityDprScale);
    const cssW = Math.max(1, metrics.windowWidth);
    const cssH = Math.max(1, metrics.windowHeight);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Outer dark warm matte letterbox fill
    ctx.fillStyle = OUTER_MATTE_COLOR;
    ctx.fillRect(0, 0, cssW, cssH);

    // Uniform centered scale into 540×960 logical portrait coords
    const scale = Math.min(cssW / LOGICAL_WIDTH, cssH / LOGICAL_HEIGHT);
    const offsetX = (cssW - LOGICAL_WIDTH * scale) * 0.5;
    const offsetY = (cssH - LOGICAL_HEIGHT * scale) * 0.5;
    const bleed =
      scale > 0
        ? {
            left: -offsetX / scale,
            top: -offsetY / scale,
            right: (cssW - offsetX) / scale,
            bottom: (cssH - offsetY) / scale,
            width: cssW / scale,
            height: cssH / scale,
          }
        : metrics.bleed;

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    hitRegions = renderer.render(ctx, engine, vfx, assets, {
      pressedId: pressedButtonId,
      metrics,
      adBusy,
      titleOverride: options?.titleDisplay,
      qualityTier,
      bleed,
    });

    ctx.restore();
  };

  // Main animation loop
  const frame = (ts: number) => {
    if (destroyed) return;
    const nowMs = Number.isFinite(ts) && ts > 0 ? ts : platform.now();
    const rawDt = Math.max(0, Math.min(0.05, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    totalElapsedSec += rawDt;

    if (rawDt > 0.001) {
      const instantFps = 1 / rawDt;
      smoothedFps = smoothedFps * 0.9 + Math.min(120, instantFps) * 0.1;
    }

    // Lightweight adaptive quality scaling during intense gameplay / plating rain
    if (totalElapsedSec > 1.5 && (engine.screen === 'PLAYING' || engine.screen === 'PLATING_OUTRO')) {
      if (smoothedFps < 46) {
        lowFpsDuration += rawDt;
        highFpsDuration = 0;
        if (lowFpsDuration > 1.5) {
          lowFpsDuration = 0;
          if (qualityTier === 'high') {
            qualityTier = 'medium';
            qualityDprScale = 0.85;
            vfx.setQualityTier('medium');
          } else if (qualityTier === 'medium') {
            qualityTier = 'low';
            qualityDprScale = 0.72;
            vfx.setQualityTier('low');
          }
        }
      } else if (smoothedFps >= 55) {
        highFpsDuration += rawDt;
        lowFpsDuration = 0;
        if (highFpsDuration > 3.5) {
          highFpsDuration = 0;
          if (qualityTier === 'low') {
            qualityTier = 'medium';
            qualityDprScale = 0.85;
            vfx.setQualityTier('medium');
          } else if (qualityTier === 'medium') {
            qualityTier = 'high';
            qualityDprScale = 1.0;
            vfx.setQualityTier('high');
          }
        }
      } else {
        lowFpsDuration = Math.max(0, lowFpsDuration - rawDt * 0.5);
        highFpsDuration = Math.max(0, highFpsDuration - rawDt * 0.5);
      }
    }

    const simDt = vfx.consumeHitStop(rawDt);
    if (simDt > 0) {
      engine.step(simDt);
      if (engine.screen === 'PLAYING') {
        vfx.emitEntityAmbience(engine.entities, simDt);
      }
      processEngineEvents(engine.drainEvents());
    }
    vfx.step(rawDt);

    const metrics = platform.getSystemMetrics();
    renderFrame(metrics);

    if (!firstFrameDrawn) {
      firstFrameDrawn = true;
      tryReportReady();
    }

    rafHandle = platform.requestAnimationFrame(frame);
  };

  // Kick off asset preloading with safety timeout so game never hangs waiting for slow images
  readyTimeoutHandle = setTimeout(() => {
    assetsSettled = true;
    tryReportReady();
  }, ASSET_READY_TIMEOUT_MS);

  preloadAssets(platform, assets, () => {
    assetsSettled = true;
    tryReportReady();
  });

  // Initial revisit mission reward check on launch (TikTok only)
  if (!options?.disableRevisit) {
    void performRevisitCheck();
  }

  // Notify if Kupon Cuti auto-protected streak on boot
  if (shieldUsedOnBoot) {
    engine.drainEvents();
    const s = getStrings(engine.save.locale);
    vfx.showToast(s.kuponCutiAutoSaveToast, '#FFE866', 3.4);
    platform.playAudio('shield_save', 0.9);
    saveCurrent();
  }

  // First immediate render + start loop
  renderFrame(initialMetrics);
  firstFrameDrawn = true;
  tryReportReady();
  rafHandle = platform.requestAnimationFrame(frame);

  return {
    destroy() {
      destroyed = true;
      if (rafHandle !== null) {
        platform.cancelAnimationFrame(rafHandle);
        rafHandle = null;
      }
      if (readyTimeoutHandle !== null) {
        clearTimeout(readyTimeoutHandle);
        readyTimeoutHandle = null;
      }
      platform.pauseAllAudio();
      saveCurrent();
    },
    triggerRevisitRewardCheck() {
      return performRevisitCheck();
    },
    simulateRevisitReward(scene: RevisitRewardScene) {
      return performRevisitCheck(scene);
    },
    handleBackButton() {
      if (engine.screen === 'SHOP') {
        vfx.clearShopTrail();
        engine.closeShop();
        return true;
      }
      if (engine.screen === 'DAILY_CHECKIN') {
        engine.closeDailyCheckIn();
        return true;
      }
      if (engine.screen === 'DAILY_MISSIONS') {
        engine.closeDailyMissions();
        return true;
      }
      if (engine.screen === 'DAILY_CHALLENGE') {
        engine.closeDailyChallenge();
        return true;
      }
      if (engine.screen === 'LIGA_JURAGAN') {
        if (engine.selectedRecipeId !== null) {
          engine.selectRecipeCard(null);
          return true;
        }
        engine.closeLigaJuragan();
        return true;
      }
      if (engine.screen === 'SAGA_MAP') {
        if (engine.sagaSelectedStageId !== null) {
          engine.closeSagaSheet();
          return true;
        }
        if (engine.sagaActiveTab !== 'bdg' && engine.sagaActiveTab !== 'jbr') {
          engine.setSagaProvinceTab('bdg');
          return true;
        }
        engine.goHome();
        return true;
      }
      if (engine.screen === 'STAGE_INTRO') {
        vfx.clearRound();
        engine.goHome();
        return true;
      }
      if (engine.screen === 'PLATING_OUTRO') {
        engine.skipPlatingOutro();
        return true;
      }
      if (engine.screen === 'PLAYING') {
        engine.pause();
        activePointerId = null;
        vfx.clearTrail();
        return true;
      }
      if (engine.screen === 'PAUSED') {
        engine.resume();
        return true;
      }
      if (engine.screen === 'GAME_OVER' && engine.plateShowcaseMode) {
        engine.togglePlateShowcase(false);
        return true;
      }
      if (engine.screen === 'GAME_OVER' && engine.isDailyChallengeRun) {
        vfx.clearRound();
        engine.openDailyChallenge('SAGA_MAP');
        return true;
      }
      if (engine.screen === 'GAME_OVER' && engine.mode === 'saga') {
        vfx.clearRound();
        engine.openSagaMap(engine.activeSagaStage?.id, engine.save.saga.activeRegion);
        return true;
      }
      if (engine.screen === 'GAME_OVER' || engine.screen === 'REVIVE_PROMPT') {
        vfx.clearRound();
        engine.goHome();
        return true;
      }
      return false;
    },
    resetSave() {
      const fresh = createDefaultSave(engine.save.locale);
      engine.resetSave(fresh);
      vfx.clearRound();
      platform.setMuted(fresh.muted);
      saveCurrent();
    },
    getFps() {
      return Math.round(smoothedFps);
    },
    previewPlatingForDev(sliceCount: number, endedByBomb = false, comedyCount = 0) {
      vfx.clearRound();
      engine.startPlatingPreview(sliceCount, endedByBomb, comedyCount);
    },
    previewComedyLiveForDev() {
      vfx.clearRound();
      engine.startComedyDemoWave();
    },
    previewV140LiveForDev() {
      vfx.clearRound();
      engine.startV140DemoWave();
    },
    previewSagaMapForDev(unlockedUpTo = 8) {
      vfx.clearRound();
      engine.previewSagaMapForDev(unlockedUpTo);
    },
    previewSagaTabForDev(tabId: SagaProvinceTabId) {
      if (engine.screen !== 'SAGA_MAP') {
        vfx.clearRound();
        engine.openSagaMap();
      }
      engine.setSagaProvinceTab(tabId);
      const tabDef = getSagaProvinceTab(tabId);
      if (!tabDef.available) {
        const s = getStrings(engine.save.locale);
        const regionName = s.localeCode === 'ID' ? tabDef.nameId : tabDef.nameEn;
        vfx.showToast(
          formatTemplate(s.sagaComingSoonToast, { region: regionName }),
          '#FFE082',
          2.5,
        );
      }
    },
    previewDailyMissionsForDev() {
      vfx.clearRound();
      engine.previewDailyMissionsForDev();
    },
    previewSagaVictoryForDev(stageId = 5, stars: 1 | 2 | 3 = 3) {
      vfx.clearRound();
      engine.previewSagaVictoryForDev(stageId, stars);
    },
    startSagaStageForDev(stageId: number) {
      vfx.clearRound();
      engine.startSagaStage(stageId, { skipIntro: true });
    },
    previewDailyCheckInForDev() {
      vfx.clearRound();
      engine.save.coins = Math.max(engine.save.coins, 350);
      engine.save.checkIn.daysClaimed = 2;
      engine.save.checkIn.lastClaimDate = null;
      engine.save.dailyChallenge.streakShields = 1;
      engine.save.dailyChallenge.streak = 4;
      engine.openDailyCheckIn('TITLE');
    },
    previewRecipeBookForDev(selectEntityId?: string) {
      vfx.clearRound();
      engine.save.snackCounts = {
        ...engine.save.snackCounts,
        batagor_tahu: 215,
        siomay_goreng: 92,
        pangsit_goreng: 18,
        telur_batagor: 64,
        kentang_goreng: 0,
        cireng: 120,
        gehu_jeletot: 75,
        odading: 512,
        bala_bala: 28,
        nanas_madu: 80,
        udang_pesisir: 22,
        kerupuk_seblak: 0,
        kupat_tahu: 16,
      };
      engine.save.snackMasteryClaimed = {
        batagor_tahu: 1,
        siomay_goreng: 2,
        pangsit_goreng: 0,
        odading: 3,
      };
      engine.setRecipeBookPage(0);
      engine.openRecipeBook('TITLE');
      if (selectEntityId) {
        engine.selectRecipeCard(selectEntityId as EntityId);
      }
    },
    previewJbrMapForDev(mode: 'unlocked' | 'tasting' | 'locked' = 'unlocked') {
      vfx.clearRound();
      const bdg = engine.save.saga.regions.bandung;
      if (!engine.save.saga.regions.jabar) {
        engine.save.saga.regions.jabar = {
          highestUnlocked: 1,
          stars: {},
          claimedVaults: [],
          claimedBossChests: [],
          stageFailStreaks: {},
        };
      }
      const jbr = engine.save.saga.regions.jabar;
      if (mode === 'unlocked') {
        bdg.highestUnlocked = 36;
        bdg.stars['35'] = 2;
        jbr.highestUnlocked = 6;
        jbr.stars = { '1': 3, '2': 2, '3': 3, '4': 2, '5': 3 };
        engine.openSagaMap(6, 'jabar');
      } else if (mode === 'tasting') {
        bdg.highestUnlocked = 16;
        bdg.stars['15'] = 2;
        bdg.stars['35'] = 0;
        jbr.highestUnlocked = 1;
        jbr.stars = {};
        engine.save.jbrTastingTicketUsed = false;
        engine.openSagaMap(1, 'jabar');
      } else {
        bdg.highestUnlocked = 5;
        bdg.stars['35'] = 0;
        jbr.highestUnlocked = 1;
        jbr.stars = {};
        engine.save.jbrTastingTicketUsed = true;
        engine.openSagaMap(1, 'jabar');
      }
    },
    previewJbrLiveForDev() {
      vfx.clearRound();
      engine.startJbrDemoWave();
    },
    previewTitleWithShopDotForDev() {
      vfx.clearRound();
      engine.save.coins = 350;
      if (!engine.save.unlockedTitleBadges.includes('stempel_emas')) {
        engine.save.unlockedTitleBadges.push('stempel_emas');
      }
      engine.shopDotDismissedThisSession = false;
      engine.goHome();
    },
    previewGameOverNearMissionForDev() {
      vfx.clearRound();
      ensureDailyMissionsFresh(engine.save);
      if (engine.save.dailyMissions.missions[0]) {
        const m = engine.save.dailyMissions.missions[0];
        m.claimed = false;
        m.target = Math.max(5, m.target);
        m.progress = m.target - 1;
      }
      engine.startRun('classic', { skipIntro: true });
      engine.score = 42;
      engine.runSlicedCount = 18;
      engine.runBonusCoins = 6;
      engine.runSlicedItems = Array.from({ length: 18 }, () => 'batagor_tahu');
      for (let i = 0; i < 3; i += 1) {
        engine.spawnEntityForTest({
          entityId: 'batagor_tahu',
          x: 270,
          y: LOGICAL_HEIGHT + 90,
          vx: 0,
          vy: 120,
          enteredPlay: true,
        });
        engine.step(0.016);
      }
      engine.skipPlatingOutro();
    },
  };
}

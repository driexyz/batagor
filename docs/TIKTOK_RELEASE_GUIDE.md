# TikTok Native Mini Game Release Guide — Batagor Master

This checklist takes **Batagor Master** from the current repository build to submission on the **TikTok Developer Portal**.

---

## 1. Current Verified Package Footprint

Latest verified `npm run build:ttmg && npm run audit:ttmg` output:

| Path | Files | Size |
| --- | :---: | :---: |
| `(root)` (`game.js` 99.5 KB, `game.json` 38 B, `project.config.json` 69 B) | 3 | `99.6 KB` |
| `assets/audio` | 13 | `127.5 KB` |
| `assets/boards` | 3 | `170.1 KB` |
| `assets/icons` | 3 | `71.1 KB` |
| `assets/sprites` | 23 | `149.8 KB` |
| **TOTAL** | **45** | **`618.1 KB` / `4.00 MB`** |

- Headroom: **~3.40 MB free** (`15.1%` of the strict `4.00 MB` TikTok Mini Game cap, well under `1 MB`).
- Revisit reward icon validated: `assets/icons/revisit-reward-koin-180.png` (`180×180`, `colorType=6` RGBA, `bitDepth=8`, `45.9 KB`).

---

## 2. Configure `tiktok.config.json`

Replace the three placeholder values in `tiktok.config.json` before running release builds:

```json
{
  "projectName": "batagor-master",
  "clientKey": "<YOUR_TIKTOK_CLIENT_KEY>",
  "rewardedAdUnitId": "<YOUR_REWARDED_AD_UNIT_ID>",
  "orientation": "portrait",
  "minSdkVersion": "0.32",
  "minTikTokVersion": "46.0.0",
  "revisitReward": {
    "rewardName": "Koin Kacang",
    "rewardAmount": "250",
    "coinsGranted": 250,
    "iconLocalPath": "assets/icons/revisit-reward-koin-180.png",
    "iconUrlPlaceholder": "https://<YOUR_PUBLIC_CDN>/batagor-master/revisit-reward-koin-180.png"
  }
}
```

- `clientKey` is copied to `dist/ttmg/project.config.json` (`appid`).
- `rewardedAdUnitId` is bundled for the three IAA placements: `classic_revive`, `double_coins`, and `shop_free_coins`. While TikTok organization verification is pending, keeping `"REPLACE_WITH_REWARDED_AD_UNIT_ID"` lets the game run safely in DevTool and real-device preview (ad buttons show a graceful localized toast without crashing). Replace it with an Active Placement ID before final TikTok store review.
- Never put `TIKTOK_CLIENT_SECRET` inside `tiktok.config.json` or `src/` (enforced by `scripts/audit-package.mjs`).

---

## 3. Host the Revisit Reward Icon on Public HTTPS

Upload `assets/icons/revisit-reward-koin-180.png` to your public HTTPS CDN/static host (must return `200 OK`, `Content-Type: image/png`, no auth/hotlink block):

- Exact dimensions: **`180×180` pixels**
- Format: **RGBA PNG** (`colorType=6`, `bitDepth=8`, `45.9 KB`)
- Keep the final URL in `REWARD_ICON_URL` and update `revisitReward.iconUrlPlaceholder` for team reference.

---

## 4. Configure Revisit Mission Rewards via Script

`scripts/configure-revisit-rewards.mjs` reads `tiktok.config.json` and configures both `REVISIT_EDUCATION` (14-day cooldown, `+250` Koin Kacang) and `ADD_TO_DESKTOP` (once ever, `+250` Koin Kacang) against the TikTok SG Mini Game reward endpoints.

Set environment variables (never commit secrets):

```bash
export TIKTOK_CLIENT_KEY="<YOUR_TIKTOK_CLIENT_KEY>"
export TIKTOK_CLIENT_SECRET="<YOUR_TIKTOK_CLIENT_SECRET>"
export REWARD_ICON_URL="https://<YOUR_PUBLIC_CDN>/batagor-master/revisit-reward-koin-180.png"
```

Run in three stages:

1. **Dry run (no network calls — verify payloads and endpoints):**
   ```bash
   node scripts/configure-revisit-rewards.mjs --dry-run --status PREVIEW
   ```
   Verify the final request field names (`reward_scene`, `status`, `reward_name`, `reward_amount`, `reward_icon_url`) match the latest TikTok SG portal documentation.

2. **Preview mode for device QA:**
   ```bash
   node scripts/configure-revisit-rewards.mjs --status PREVIEW
   ```
   Inspect live configs anytime with:
   ```bash
   node scripts/configure-revisit-rewards.mjs --check
   ```

3. **Enable globally after review sign-off:**
   ```bash
   node scripts/configure-revisit-rewards.mjs --status ENABLED
   ```

> **Note:** On the client, `src/platform/revisitRewards.ts` deduplicates concurrent `onShow` checks per adapter and calls `reportMissionRewardGranted()` **only** after `saveGrant` persists a `GRANTED_NOW` claim.

---

## 5. TikTok Developer Portal Checklist

- [ ] **App Orientation**: Locked to `portrait` (matches `dist/ttmg/game.json`).
- [ ] **Minimum SDK Version**: Set to **`0.32`** or higher.
- [ ] **Minimum TikTok App Version**: Set to **`46.0.0`** or higher.
- [ ] **IAA Rewarded Video**: Required for final store review (once organization verification clears, enable IAA, create an Active Placement ID, and copy it into `tiktok.config.json` as `rewardedAdUnitId`). Preview builds safely keep `REPLACE_WITH_REWARDED_AD_UNIT_ID`.
- [ ] **Placements Verified**: Test `classic_revive`, `double_coins` (single-claim guard), and `shop_free_coins` (`+100` Koin Kacang).
- [ ] **Test Users**: Authorized sandbox/test TikTok accounts added for both Android and iOS.
- [ ] **Privacy / Permissions**: No external PII collected; all progress persists locally via TikTok native storage (`batagor_master_save_v1`).

---

## 6. Build, Audit, and Preview on Real Devices

Run the full pre-release verification pipeline first:

```bash
npm run build:all
```

Confirm all five steps exit `0`:
1. `npm run typecheck` (`tsc --noEmit`)
2. `npm test` (Vitest unit suite)
3. `npm run build:ttmg` (generates `dist/ttmg/`)
4. `npm run audit:ttmg` (passes forbidden-API scan, JSON checks, 180×180 RGBA icon check, `< 4.00 MB` budget)
5. `npm run build:web` (builds `dist/web/`)

Then authenticate and launch a live QR preview targeting `dist/ttmg/`:

```bash
npx @ttmg/cli login
npx @ttmg/cli dev --client-key <YOUR_TIKTOK_CLIENT_KEY>
```

---

## 7. Real-Device QA Matrix (Android & iOS)

Verify on at least one physical **Android** and one physical **iOS** device (TikTok `46.0.0+`):

- [ ] **Cold launch & `reportReady()`**: First frame renders crisp within safe areas; top-right HUD clears the TikTok `...` capsule (`capsuleClearanceRight: 118`).
- [ ] **Touch slicing & multi-swipe**: Responsive 60 FPS blade trails in both Classic and Arcade Rush; no stuck touches after `onHide`/`onShow`.
- [ ] **Audio lifecycle**: SFX (`slice_crunch`, `combo_angklung`, `cabai_boom`, `gosong_cough`) and `bgm_gerobak` mute cleanly on toggle and pause/resume properly on app background/foreground.
- [ ] **Classic & Arcade Rush rules**:
  - Classic 3 misses → `GAME_OVER`; `cabai_bomb` → one-time `REVIVE_PROMPT`; 2nd `cabai_bomb` → `GAME_OVER`.
  - Arcade Rush 60s timer → `GAME_OVER`; `cabai_bomb` deducts 10 pts without crashing or ending the run.
  - `jeruk_limau` 6s `2×` Bumbu Frenzy and `batagor_emas` rapid multi-slash (`0.10s` cooldown).
- [ ] **Monetization**: Rewarded ads play end-to-end, early close does NOT grant reward, `2× KOIN (AD)` cannot be claimed twice.
- [ ] **Revisit Rewards (`PREVIEW` status)**: Trigger `REVISIT_EDUCATION` and `ADD_TO_DESKTOP` entries; verify `+250` Koin Kacang granted once, no duplicate toast/grant on repeated background→foreground `onShow`.
- [ ] **Localization**: Switch EN ↔ ID on title screen; verify zero clipped text or missing glyphs.
- [ ] **Share Flow**: Game Over `SHARE` card sends cleanly without blocking UI.

---

## 8. Precheck, Upload & Submit

1. Run TikTok CLI / Portal **code precheck** against `dist/ttmg/` and resolve any warnings.
2. Confirm `dist/ttmg/` contains no `REPLACE_WITH_*` placeholders (`game.js` and `project.config.json`).
3. Upload the audited `dist/ttmg/` package in the TikTok Developer Portal, attach EN/ID store screenshots/description, and submit for review.
4. Once approved and live, flip Revisit Mission Rewards from `PREVIEW` to `ENABLED`:
   ```bash
   node scripts/configure-revisit-rewards.mjs --status ENABLED
   ```

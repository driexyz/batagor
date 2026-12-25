# Batagor Master (TikTok) & Batagor Slayer (Android)

A portrait-mode (`540×960` logical canvas) Bandung & Sundanese street-food arcade slicer shipping from a single TypeScript + Canvas 2D codebase to **two platforms**:

- **TikTok Native Mini Games (`Batagor Master`)** — `TTMinis.game` / `tt` (`dist/ttmg/`)
- **Android / Google Play (`Batagor Slayer`, DarDerDor Games)** — Capacitor 8 + Google AdMob 8 (`com.darderdor.batagorslayer`, API 36, `android/`)

Slice flying crispy snacks off the gerobak, chain rapid combos for Sundanese callouts, dodge spicy *cabai* bombs and burnt *batagor*, and spend earned **Koin Kacang** in the **Warung Shop**.

---

## Gameplay

- **Classic (`CLASSIC` / `KLASIK`)**: 3 lives. Dropping a core snack costs 1 life (3 misses → Game Over). Slicing a `cabai_bomb` offers a one-time **Revive (Rewarded Ad)** prompt (5s timer, 1.5s post-revive invulnerability, hazards cleared). A second `cabai_bomb` ends the run.
- **Arcade Rush (`ARCADE RUSH` / `SERBU WAKTU`)**: 60-second non-stop countdown with no miss penalty. Slicing `cabai_bomb` deducts 10 points (clamped at 0), grants 0.6s invulnerability, and clears nearby entities/hazards without ending the run.
- **Combo Window (`220ms`)**: Slicing 3+ snacks within 220ms awards bonus points (`+count`), bonus coins (`+(count - 1)`), and Sundanese callout tiers:
  - `3×` → **MANTAP!** (`mantap`)
  - `4×` → **RAOSEUN!** (`raoseun`)
  - `5×–6×` → **LADA PISAN!** (`lada_pisan`)
  - `7×+` → **GASKEUN!** (`gaskeun`)
- **Bumbu Frenzy (`jeruk_limau`)**: Triggers 6 seconds of **2× slice scoring** with off-screen side-cannon snack bursts and no hazards.
- **Golden Piñata (`batagor_emas`)**: Hovers near the apex for ~2.2s and supports rapid multi-slice hits (`+3` pts, `+2` Koin Kacang per slash, `0.10s` per-hit cooldown).
- **Economy & Warung Shop**: Run earnings equal `Math.floor(score / 4) + runBonusCoins`, with an optional single-claim **2× Koin (Ad)** on Game Over and **Free +100 Koin (Ad)** in the shop. Revisit Missions (`REVISIT_EDUCATION` with 14-day cooldown; `ADD_TO_DESKTOP` once ever) grant `+250` Koin Kacang idempotently.
- **Localization**: Full **EN / ID** toggle with recursive translation parity and Indonesian/Sundanese flavor.
- **Ranks**: `Pemula` → `Tukang Batagor` → `Juragan Bandung` → `Master Batagor!` (thresholds: 25/65/120 in Classic; 35/85/150 in Arcade Rush).

---

## Bandung / Sundanese Roster

### Sliceable Snacks & Specials

| ID | Type | Points | Coins | Radius | Notes |
| --- | --- | :---: | :---: | :---: | --- |
| `batagor_tahu` | Core Snack | 1 | 0 | 44 | Classic fried tofu fishcake |
| `siomay_goreng` | Core Snack | 1 | 0 | 42 | Fried siomay dumpling |
| `pangsit_goreng` | Core Snack | 1 | 0 | 44 | Crispy wonton (kecap splash) |
| `telur_batagor` | Core Snack | 2 | 0 | 40 | Halved egg batagor |
| `kentang_goreng` | Core Snack | 1 | 0 | 39 | Fried potato bite |
| `jeruk_limau` | Special | 2 | 1 | 38 | Starts 6s **Bumbu Frenzy (2×)** |
| `batagor_emas` | Special | 3 | 2 | 48 | Hovers & allows rapid multi-slash (`0.10s` cd) |

### Hazards

| ID | Radius | Classic Effect | Arcade Rush Effect |
| --- | :---: | --- | --- |
| `cabai_bomb` | 38 | Triggers one-time **Revive Prompt**; 2nd hit ends run | `-10` pts (min 0), clears nearby entities & hazards |
| `batagor_gosong` | 40 | `-5` pts (min 0), breaks combo, run continues | `-5` pts (min 0), breaks combo, run continues |

### Warung Shop Cosmetics

- **Blades**: `pisau_dapur` (Free, steel) · `golok_sunda` (150 Koin, bamboo) · `sodet_wajan` (300 Koin, flame) · `sumpit_emas` (500 Koin, dragon)
- **Boards**: `gerobak_klasik` (Free) · `braga_night` (250 Koin) · `alunalun_festival` (450 Koin)

---

## Architecture

Built with a strict **Platform Adapter** boundary so core simulation and rendering stay pure TypeScript with zero DOM or TikTok globals leaked into `src/game/`:

```text
src/
├── types/contracts.ts          # Shared types, logical constants (540×960), PlatformAdapter interface
├── game/
│   ├── catalog.ts              # Entities, blades, boards, ranks
│   ├── physics.ts              # Segment-circle collision, ballistic solver, wave & hazard spacing
│   ├── engine.ts               # Deterministic GameEngine state machine (Classic, Arcade, Shop)
│   ├── saveStore.ts            # Versioned save/load with corrupt-JSON & bounds sanitization
│   ├── i18n.ts                 # EN/ID translation bundles, template formatter, locale detector
│   ├── vfx.ts / drawUtils.ts   # Sauce splashes, particles, UI hit-testing helpers
│   ├── renderer.ts             # Canvas 2D renderer (no roundRect() for native compatibility)
│   ├── assetManifest.ts        # Sprite, cut-half, board, icon, and audio paths
│   └── app.ts                  # Game loop, input wiring, asset preload, revisit reward trigger
├── platform/
│   ├── revisitRewards.ts       # Idempotent RevisitRewardManager + in-flight deduplicated runRevisitCheck
│   ├── tiktokAdapter.ts        # Native TikTok runtime adapter (TTMinis.game / tt)
│   ├── ttminis.d.ts            # Ambient TikTok runtime declarations
│   └── webMockAdapter.ts       # Browser mock adapter (ads, revisit queue, QA debug hook)
└── entries/
    ├── ttmg-entry.ts           # Bundled by esbuild to dist/ttmg/game.js (IIFE, ES2019)
    └── web-entry.ts            # Vite web preview entry (web/index.html)
```

- **Multi-agent workflow**: Separated ownership across contracts/core engine, platform adapters, Nano Banana visual & procedural audio pipelines, build/audit scripts, and QA tests/docs.
- **No forbidden native APIs**: `scripts/audit-package.mjs` enforces zero DOM selectors (`document.*`), `localStorage`, Web `AudioContext`, `roundRect(`, `CLIENT_SECRET`, or legacy mission APIs inside `dist/ttmg/game.js`.

---

## Nano Banana Asset & Audio Pipeline

1. **Art (`scripts/process-assets.py`)**: Processes raw Nano Banana PNGs in `assets/raw/` (solid `#FF00FF` magenta backdrop):
   - Dynamic corner sampling, flood-fill background removal, enclosed hole clearing, anti-aliased edge feathering, and magenta spill decontamination.
   - Crops & centers 9 entity sprites (`192×192`), generates ~30° diagonal-sliced left/right halves for all 7 sliceable entities (14 cut sprites) with painted crust/filling cut ribbons.
   - Quantizes PNGs via Pillow `FASTOCTREE` (256 colors, RGBA preserved) + `optimize=True`.
   - Exports `assets/icons/revisit-reward-koin-180.png` as an exact `180×180` RGBA PNG (`colorType=6`, `bitDepth=8`, `45.9 KB`).
   - Resizes the 3 boards into `540×960` progressive JPEGs (quality 78).
2. **Audio (`scripts/generate-audio.py`)**: Procedurally synthesizes 13 warm Sundanese-pentatonic SFX & BGM clips (mono `44.1 kHz`, `48 kbps` CBR MP3 via Python stdlib + `ffmpeg`), totaling `127.5 KB`.

### Current `dist/ttmg/` Package Size Breakdown

| Folder | Files | Size |
| --- | :---: | :---: |
| `(root)` (`game.js`, `game.json`, `project.config.json`) | 3 | `100.2 KB` |
| `assets/audio` | 13 | `127.5 KB` |
| `assets/boards` | 3 | `170.1 KB` |
| `assets/icons` | 3 | `71.1 KB` |
| `assets/sprites` | 23 | `149.8 KB` |
| **TOTAL** | **45** | **`618.7 KB` / `4.00 MB`** |

---

## npm Scripts

| Script | Description |
| --- | --- |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run deterministic Vitest suite (`tests/**/*.test.ts`) |
| `npm run dev:web` | Start TikTok web preview server on port `5173` |
| `npm run build:web` | Build TikTok browser preview to `dist/web/` |
| `npm run dev:android-web` | Start Android fullscreen preview server on port `5174` |
| `npm run build:android-web` | Build offline Android web bundle to `dist/android-web/` |
| `npm run cap:sync` | Build `dist/android-web/` and sync Capacitor Android project |
| `npm run build:android:apk` | Build installable debug APK (`android/app/build/outputs/apk/debug/app-debug.apk`) |
| `npm run build:android:aab` | Build Play Store AAB (`android/app/build/outputs/bundle/release/app-release.aab`) |
| `npm run build:android` | Build both debug APK and release AAB |
| `npm run build:ttmg` | Bundle `src/entries/ttmg-entry.ts` and copy assets to `dist/ttmg/` |
| `npm run audit:ttmg` | Validate `dist/ttmg/` manifests, forbidden APIs, 180×180 RGBA icon, and 4 MB cap |
| `npm run assets:process` | Run `python3 scripts/process-assets.py` (Nano Banana raw → optimized assets) |
| `npm run audio:generate` | Run `python3 scripts/generate-audio.py` (procedural MP3 synthesis) |
| `npm run revisit:configure` | Run `node scripts/configure-revisit-rewards.mjs` (pass `--dry-run`, `--status`, or `--check`) |
| `npm run build:all` | Run `typecheck`, `test`, `build:ttmg`, `audit:ttmg`, `build:web`, and `build:android-web` |

---

## Quick Start

### Android / Google Play (`Batagor Slayer`)

```bash
npm install
npm run build:android
```

See [docs/PLAY_STORE_LISTING.md](docs/PLAY_STORE_LISTING.md) for ASO copy (EN/ID), AdMob production ID swap (2 lines), keystore signing instructions, and Data Safety/IARC cheat sheet. Privacy Policy HTML lives at [docs/privacy-policy.html](docs/privacy-policy.html).

### Local TikTok Web Preview (`Batagor Master`)

```bash
npm install
npm run dev:web
```

Open `http://localhost:5173` (append `?lang=id` or `?lang=en` to force locale).

### TikTok Native Mini Game (`ttmg dev`)

```bash
npm run build:ttmg
npm run audit:ttmg
npx @ttmg/cli login
npx @ttmg/cli dev
```

See [docs/TIKTOK_RELEASE_GUIDE.md](docs/TIKTOK_RELEASE_GUIDE.md) for the TikTok shipping checklist.

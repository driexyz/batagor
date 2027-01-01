# Roadmap — Batagor Master (TikTok) & Batagor Slayer (Android)

Dokumen ini merangkum rencana pengembangan berkelanjutan untuk **Batagor Master** (TikTok Native Mini Games — batas ketat `4.00 MB` paket utama) dan **Batagor Slayer** (Android / Google Play — `com.darderdor.batagorslayer`, DarDerDor Games, saat ini `v1.9.0` / `versionCode 13`).

---

## Rilis Saat Ini

### v1.9.0 — Meja Saji (Plating Atelier), Shift Malam, Tur Jawa (`JTG` + `JTM`), Kode Tantangan & TikTok `subpackages`

Fokus: memperdalam *coin sink* jangka menengah-panjang lewat **Meja Saji**, menambah mode *endless skill* **Shift Malam**, membuka 2 wilayah Pulau Jawa (**`JTG` & `JTM`** — 100% jajanan padat *sliceable*), menambahkan tantangan viral **Kode Tantangan Teman (`0 KB`)**, serta membagi aset regional ke **`subpackages` TikTok** dengan *Travel-Stamp Loader*.

- **Meja Saji (`SAJIAN` — Tab 3 `TOKO WARUNG`, total sink berbayar `10.200 Koin`)**: panggung mini-plating `144px` + 3 sub-filter (`PIRING | MANGKOK | TOPPING`): **`5` piring** (`piring_ayam_jago` gratis + 4 berbayar `850..2.500`), **`4` mangkok bumbu** (`mangkok_kacang` gratis + 3 berbayar `600..1.200`), dan **`4` hiasan puncak** (`toppers_atlas.png` `384×128`: `none`, `kerupuk_putih` `300`, `tusuk_gedung_sate` `450`, dan `mahkota_juragan` gratis di `210★` Bandung). Terintegrasi penuh di Plating Outro, Flex View, dan Share Card.
- **Shift Malam (*Antrean Pelanggan* — Endless Skill Mode)**: mulai `25 dtk`, `+8 dtk`/pesanan (`+10 dtk` VIP, maks `35 dtk`), Tip Multiplier `1.0× → 3.0×`, **Rombongan VIP** tiap pesanan ke-5, `1×` *rescue* opsional (`shift_continue`, `+12 dtk`), HUD struk bergerigi, dan leaderboard GPGS `shift_malam_orders` (`gpgs_enabled=false` tetap aman). Diakses dari Hero Card `LIGA JURAGAN` dan tombol split header Peta Saga (`HARIAN | SHIFT`).
- **Regions 3 & 4 Live — Tur `JTG` (`40` Stage / `120★`) & `JTM` (`40` Stage / `120★`)**: total kini **`190` stage / `570★`** (`BDG 70 + JBR 40 + JTG 40 + JTM 40`), **`25` jajanan padat *sliceable*** (`8` baru: `lumpia_semarang`, `bakpia_pathok`, `tempe_mendoan`, `sosis_solo`, `ote_ote`, `sempol_malang`, `tahu_walik` Apex Crit `+3` poin total, `brem_madiun` mini-chill `1.2 dtk`), `8` talenan & `8` landmark baru (total **`19` talenan**), `2` pisau baru (`sumpit_wayang` `1.100`, `sodet_suroboyo` `1.450`, total **`9` pisau**), **`31` entri Buku Resep (`4` halaman `3×3`)**, serta **`12` trofi Liga Juragan (`3` halaman `2×2`)**.
- **Kode Tantangan Teman (`0 KB`)**: kode 6 karakter Crockford Base32 (`XXX-YYY`) ber-checksum 6-bit, modal keypad in-canvas (tanpa `window.prompt()`), footer tiket di Share Card, dan kapsul HUD `TARGET {n}` / `✓ MENANG!`.
- **TikTok `subpackages` & *Travel-Stamp Loader***: `60` aset regional (`jbr` 20, `jtg` 20, `jtm` 20) dipisah ke `dist/ttmg/subpackages/{jbr,jtg,jtm}/` lengkap dengan stub `game.js`, indikator muat sepia, serta duplikasi `0`. Di Android & Web seluruh wilayah tetap dibundel lokal (`0 ms`).
- **Verifikasi `v1.9.0`**: `typecheck` 0 error, `vitest` **13/13 file (107/107 tes)** PASS (`tests/android-hooks.test.ts` tidak disentuh), `dist/ttmg` paket utama **`2.81 MB / 4.00 MB`** (`124` file, sisa `1.19 MB`) + subpackages `jbr` **`550.9 KB`**, `jtg` **`520.7 KB`**, `jtm` **`547.6 KB`** (`21` file/paket), total gabungan **`4.39 MB / 20.00 MB`**, `audit:ttmg` PASS, `revisit-reward-koin-180.png` `180×180 colorType=6`, Android `assembleDebug bundleRelease` **`BUILD SUCCESSFUL`** (APK + AAB), QA visual Playwright multi-resolusi (`9:16`, `20:9` inset `36px/24px`, `4:3`) `10/10` screenshot (`0` error console/page, font `BatagorDisplay` aktif, `0` bar `#1C120D`; perbaikan tata letak paginator trofi `Liga Juragan` agar tidak tertutup tombol `BACK`).

### v1.8.0 — Absen Warung, Buku Resep, Tur Jawa Barat (`JBR`), Siomay Kukus Hangat & `WAREUG PISAN!`

Fokus: memperkuat retensi D1–D7 & *coin sink* jangka menengah, membuka provinsi kedua (**Tur Jawa Barat**), memoles logika makanan dengan redesign **Siomay Kukus Hangat**, dan menyempurnakan eskalasi kombo Sunda tanpa mengorbankan 60 FPS atau batas `4.00 MB` TikTok.

- **Absen Warung 7 Hari & Kupon Cuti (Streak Shield + Rescue)**: stempel kumulatif anti hangus (`+50` → `+400` + lencana `stempel_emas`, siklus 1+ `+500`), Hari ke-3 `1× Kupon Cuti`, Hari ke-5 uji coba pisau `24 jam`, beli `Kupon Cuti` (`150 Koin`, maks `3/3`) untuk auto-save celah 1 hari (`gap === 2`) + opsi Rewarded Ad `streak_rescue`.
- **Buku Resep Mang (23 Entri · 4 Tier)**: tab `RESEP` di `LIGA JURAGAN`, grid `3×3` berhalaman (`3` hal), siluet `???`, popover *lore* EN/ID, klaim koin Tier 1–4 (`+25/+50/+100/+150`), dan lencana `kolektor_resep`.
- **Tur Jawa Barat (`JBR` · 40 Stage / 120★) & 4 Jajanan Baru**: Bab Subang (*Nanas Madu* magnet kombo), Cirebon (*Udang Pesisir* `+2` poin/`+1` koin), Garut (*Kerupuk Seblak Rafael* `+0.18 dtk` jendela kombo + SFX `seblak_crunch.mp3`), Tasikmalaya (*Kupat Tahu* bonus tahu non-rekursif), **Tiket Cicip Subang 1-1** (usai BDG Stage 15), 4 board/landmark JBR, washi tape Mega Mendung, dan 2 pisau baru (`pisau_nanas`, `kujang_sunda`).
- **Redesign `batagor_kuah` → Siomay Kukus Hangat**: sprite kukus putih-krem baru (`0` bocor magenta, `0.0%` white edge) menggantikan potongan mangkok keramik agar 100% tumpukan piring berupa makanan asli; copy ID/EN (`SIOMAY KUKUS!` / `WARM SIOMAY!`), lore, dan fallback vektor diperbarui.
- **Share Card v2, Micro-Hooks & `WAREUG PISAN!`**: stempel region `BDG`/`JBR`, kapsul Streak Flame, lencana judul terpadu, bonus bagikan harian `+25 Koin`, D1 Smart Entry (swipe item Title → Stage `1-1` + hook Hari ke-2), titik emas tombol Toko, strip misi `≥ 70%` di Game Over, `ui_atlas.png` `512×320`, serta kombo `5–6×` **`WAREUG PISAN!`**.
- **Verifikasi `v1.8.0`**: `typecheck` 0 error, `vitest` **12/12 file (99/99 tes)** PASS, `dist/ttmg` **`3.05 MB / 4.00 MB`** (`136` file, `audit:ttmg` PASS), `revisit-reward-koin-180.png` `180×180 colorType=6`, Android `assembleDebug bundleRelease` **`BUILD SUCCESSFUL`**, QA visual Playwright multi-resolusi (`9:16`, `20:9` inset `36px/24px`, `4:3`) `0` error & `0` bar `#1C120D`.

### v1.7.0 — Polish Anti-AI-Slop, Multi-Resolusi Full-Bleed & Overhaul UI/VFX

Fokus: mengeksekusi seluruh 3 gelombang perbaikan hasil kritik UI/UX, artistik 2D, dan rekayasa multi-resolusi agar kualitas visual setara game unggulan di semua rasio layar ponsel/tablet tanpa mengorbankan 60 FPS atau batas `4.00 MB` TikTok.

- **Wave C — Aset 2D Anti-AI-Slop (`scripts/process-assets.py`)**
  - Mengganti 4 papan (*board*) menjadi ilustrasi 2D matte hangat: `board_gedung_sate`, `board_sudirman_cibadak`, `board_pasupati`, dan `board_lembang`.
  - Menghapus bingkai stiker putih di sprite hasil *sheet*, membersihkan kebocoran magenta (`0` piksel bocor), kompresi `pngquant`, mengunci `logo.png` tepat `256×256`, menjaga `revisit-reward-koin-180.png` sebagai RGBA 32-bit (`colorType=6`), serta memperbaiki potongan autotomi `cicak_body.png` & `cicak_tail.png`.
  - Total aset visual terproses: `78 file = 1.822 MB` (`< 2.2 MB`).
- **Wave A — Full-Bleed Multi-Resolusi & Safe-Area Insets**
  - Menambahkan plugin native [`DisplayInsetsPlugin.java`](../android/app/src/main/java/com/darderdor/batagorslayer/DisplayInsetsPlugin.java) dan mengaktifkan `LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS` / `SHORT_EDGES` di [`MainActivity.java`](../android/app/src/main/java/com/darderdor/batagorslayer/MainActivity.java).
  - Memperbarui seluruh adapter platform (`androidAdapter.ts`, `tiktokAdapter.ts`, `webMockAdapter.ts`, `ttminis.d.ts`) untuk *full-bleed* `9:16`, `20:9`, dan `4:3` (**`0` piksel *letterbox/pillarbox* `#1C120D`**), *safe-area inset* notch/gesture bar, kapsul TikTok, `onWindowResize`, `tt.loadFont`, dan pemetaan sentuhan di area *bleed*.
- **Wave B — Font Display, Atlas Ikon 2D, Hub Harian, 6 Skin Modal & VFX Aditif**
  - Font display tunggal **`BatagorDisplay` (`Fredoka-Bold`)** via `src/game/typography.ts` (`15.4 KB` `.woff2` web/Android, `35.0 KB` `.ttf` TikTok) + auto-fit teks `drawAutoFitOutlinedText()` & `drawButton()` untuk string ID/EN.
  - Atlas ikon 2D **`assets/ui/ui_atlas.png` (`512×256`, `46.1 KB`, `0` magenta leak)** lewat `scripts/build-ui-atlas.py` & `src/game/uiAtlas.ts`.
  - Penyatuan modal **`HARIAN`** 2 tab (`MISI HARIAN` & `TANTANGAN`) dengan badge gabungan.
  - 6 tema modal berbeda di `src/game/drawUtils.ts`: `warung`, `clipboard`, `trophy_cabinet`, `chili_alert`, `chalkboard`, dan `receipt` + papan kayu & garis buku kontinyu penuh pada Peta Saga.
  - Efek **`lighter` aditif** untuk jejak bilah tebasan, kilatan, partikel bintang/berlian, dan ring + klip kotak *preview* pisau di `TOKO WARUNG` agar kilatan `Golok Sunda` & `Sumpit Emas` tetap rapi di dalam bingkai.
- **Verifikasi `v1.7.0`**: `typecheck` 0 error, `vitest` **11/11 file (91/91 tes)** PASS, `dist/ttmg` **`2.43 MB / 4.00 MB`** (`114` file, `audit:ttmg` PASS), Android `BUILD SUCCESSFUL`, QA visual Playwright `9:16` / `20:9` (simulasi inset `36px/24px`) / `4:3` (`0` error console/page, `0` bar `#1C120D`, sentuhan area *bleed* aktif).

### v1.6.1 — Upgrade Voice SFX Sunda (Gemini TTS)

Fokus: mengganti seluruh 7 klip suara `espeak-ng` dengan rekaman **Gemini TTS** (`assets/audio/voice/*.wav` dari commit `7de122c`) yang dimaster ulang ke MP3 mono `44.1 kHz / 64 kbps` (`71.5 KB`; seluruh audio MP3 `230.7 KB / 350 KB`), tanpa `aecho` dan tetap bebas clipping (`loudnorm -14 LUFS`, `max -1.8..-2.3 dB`). File sumber `.wav` disimpan di repositori dan otomatis dikecualikan dari paket rilis TikTok, Web, dan Android. Durasi *BGM auto-ducking* (`duckMs`) disinkronkan dengan panjang tiap klip baru.

### v1.6.0 — Voice SFX Sunda, Mode Pedas, Tantangan Harian & Liga Juragan (GPGS)

Fokus: daya tarik audio viral (TikTok/Reels/Shorts), konten *endgame* tanpa tambahan aset gambar berat (`0 KB` gambar baru, `+35.5 KB` audio suara MP3), retensi harian lintas-pemain, dan kesiapan sosial **Google Play Games Services v2** (Android).

- **Paket Speech SFX Bahasa Sunda (Akting Mang Batagor)**
  - `7` klip suara MP3 mono 44.1 kHz / 40 kbps (`scripts/generate-voice-sfx.py`, total `35.5 KB`; seluruh `assets/audio/` `194.6 KB / 350 KB`): `voice_gaskeun.mp3`, `voice_raos_pisan.mp3`, `voice_mantap.mp3`, `voice_kade_lada.mp3`, `voice_aduh_tutung.mp3`, `voice_wilujeng_tuang.mp3`, `voice_hatur_nuhun.mp3`.
  - **BGM Auto-Ducking** otomatis (`duckBgm(0.32, durationMs)`) saat Mang Batagor bicara + tombol **`SUARA MANG: ON/OFF`** di modal Jeda (`voiceEnabled`, default `true` di migrasi Save v3).
- **Mode Pedas (Hard Remix Stage 36–70, total 210★)**
  - Terbuka setelah menyelesaikan **Stage 35 (Lembang Normal)** pada 7 peta Bandung eksisting (`P1-1..P7-5`), lengkap dengan **Peti Bintang Pedas** (`125★..210★`) & nuansa kertas sambal merah pada Saga Map.
- **Tantangan Harian (*Daily Seeded Stage*) & Pre-Stage Mercy Boost**
  - 1 stage harian deterministik berbasis FNV-1a/Mulberry32 (seragam untuk seluruh pemain pada tanggal lokal yang sama) + penghitung *streak* hari berturut-turut dan **Peti Streak 3 Hari (`+200 Koin`) & 7 Hari (`+500 Koin`)**.
  - **Pre-Stage Mercy Boost** di Kertas Pesanan: `failStreak >= 2` membuka boost via Rewarded Ad (`mercy_boost`), `failStreak >= 3` membuka boost **GRATIS** (`+10 dtk` dan toleransi tambahan `+1` pada stage hazard/clean plate).
- **Liga Juragan & Google Play Games Services v2 (Android)**
  - Modal **Liga Juragan** berisi 4 rekor pribadi (Klasik, Serbu Waktu, Bintang Tur, Streak) + **6 trofi lokal** (`+50 Koin` per trofi: `master_cibadak`, `sultan_gedung_sate`, `anti_tutung`, `juragan_tur_bandung`, `raja_pedas`, `gunung_everest`).
  - Plugin native Capacitor `GpgsPlugin.java` (`play-services-games-v2:20.1.2`) dengan guard aman nonaktif default (`gpgs_enabled=false`) + panduan [`docs/GPGS_SETUP.md`](./GPGS_SETUP.md).

### v1.5.1 — Redesign Saga Map *Buku Menu & Paspor Kuliner* (Pure Opsi 4)

Fokus: menyulap tampilan Saga Map **Tur Kuliner Bandung** menjadi buku resep & paspor perjalanan kuliner taktil (Pure Opsi 4) yang ringan (`+0 KB` gambar baru, tetap 60 FPS) dengan tab provinsi **Tur Kuliner Nusantara** terkunci (*Coming Soon*) sejak hari pertama.

- **Estetika Buku Paspor Kuliner & Papan Kayu Gerobak**
  - Latar papan kayu gerobak gelap, penjilidan jahitan benang di tepi kiri, kertas krem bergaris dengan margin tinta merah ganda & coretan tinta sepia (batagor, jeruk nipis, cabai).
  - **Kartu Pos Landmark** bertape *batik washi* terakota & klip kertas kuningan memakai ulang 7 `assets/landmarks/landmark_*.jpg`.
  - **Node Segel Lilin & Stempel Paspor**: stempel karet merah-emas (selesai), segel lilin amber berpendar + token gerobak mini + tag `MAIN!` (aktif), segel kertas kraft berembos + gembok kuningan (terkunci), dan segel foil emas 16-lekuk `KULINER / BOSS`.
- **Tab Indeks Provinsi Kanan (`BDG`, `JBR`, `JTG`, `JTM`, `NSR`)**
  - Tab **BDG** aktif dan menampilkan rute 35 stage Bandung.
  - Tab **JBR**, **JTG**, **JTM**, dan **NSR** menampilkan **toast notifikasi** dan **halaman kertas kosong *"SEGERA HADIR!"*** berisi daftar jajanan khas tiap daerah (Subang, Cirebon, Garut, Tasikmalaya, Semarang, Yogyakarta, Madiun, Surabaya, Palembang, Makassar, Manado) plus tombol `KEMBALI KE BANDUNG`.
- **Layout Aman Kapsul TikTok & Kertas Buku (`x=24..488`)**: seluruh node, kartu pos, peti bintang, dan tab kanan bebas tabrakan dengan kapsul kanan atas `··· | ✕`.

### v1.5.0 — Tur Kuliner Bandung (Saga Map) & Retensi Harian (Dirilis)

Fokus: mengangkat retensi jangka panjang (D1–D7+) melalui mode progresi peta level yang ringan (`+0–45 KB` aset visual, 60 FPS terkunci) dan dirancang *region-ready* (`regionId: "bandung"`) sebagai fondasi ekspansi *Tur Kuliner Nusantara*.

- **Mode Hero Baru — `TUR BANDUNG` (Berdampingan dengan Klasik & Serbu Waktu)**
  - Tombol Hero #1 di Layar Judul dengan badge progres dinamis (mis. `BAB 2 · 2-3 BRAGA ★ 18/105`); mode **Klasik** & **Serbu Waktu** tetap tersedia penuh.
  - **35 Stage (7 Landmark Bandung × 5 Node = 105★)** dengan *Progressive Mechanic Drip* per bab:
    - Bab 1 **Gerobak Cibadak** (`gerobak_klasik`): 5 snack inti, `jeruk_limau`, `batagor_gosong`.
    - Bab 2 **Jalan Braga** (`braga_night`): `cireng`, `cabai_bomb`.
    - Bab 3 **Alun-Alun Bandung** (`alunalun_festival`): `odading`, `bala_bala`, `batagor_emas`, item komedi awal.
    - Bab 4 **Gedung Sate** (`gedung_sate`): `gehu_jeletot`, `pare_pahit`, `batagor_kuah`.
    - Bab 5 **Sudirman & Cibadak** (`sudirman_cibadak`): `cimol_meletus`, 6 item komedi lengkap.
    - Bab 6 **Flyover Pasupati** (`pasupati`): side-cannon volley, kecepatan `1.12×`.
    - Bab 7 **Lembang** (`lembang`): Grand Master Mix seluruh 10 snack, 3 spesial, dan 3 hazard.
- **Peta Wisata Kuliner Bandung**
  - Jalur S-curve vertikal Selatan → Utara (Cibadak ke Lembang), **Kartu Pos Landmark miring (`±3°`)** yang memakai 7 `assets/landmarks/landmark_*.jpg` eksisting, 6 state node, Sticky Chapter Banner, Floating Dock `LANJUT STAGE`, dan **Bottom Sheet "Kertas Pesanan"**.
  - Optimasi 60 FPS: **3-tile offscreen ring buffer** via `PlatformAdapter.createOffscreenCanvas()`, scroll inersia vertikal penuh, dan tata letak aman dari kapsul TikTok (`x=422..540`).
- **8 Archetype Objektif (100% Mekanik `v1.4.0`, 0 KB Gambar Baru)**
  - `order_target` (*Pesanan Pelanggan*), `score_rush` (*Kejar Omzet*), `zero_hazard` (*Anti-Tutung*), `combo_feast` (*Pesta Kombo*), `plate_mountain` (*Porsi Juragan*), `golden_harvest` (*Hujan Emas* — 0 hazard *relief valve*), `clean_plate` (*Gerobak Bersih* — hindari item komedi), dan `tour_boss` (*Rombongan Wisatawan* — 3 fase di Node 5 tiap bab).
- **Retensi & Ekonomi Sehat (Tanpa Energy / 5-Heart Timer)**
  - **Unlimited Free Retry** + intro kilat `0.50 dtk` saat mengulang stage.
  - Opt-in Rewarded Ad **`saga_continue`** hanya saat *near-miss* (progres `≥ 65%`: `+15 dtk` atau `+1 nyawa`, maks 1×/percobaan).
  - **Try-Before-You-Buy**: bermain di Bab baru langsung menampilkan papan & intro landmark tersebut; pembelian di Toko Warung membukanya permanen untuk Klasik/Serbu Waktu.
  - **5 Peti Bintang (*Star Vaults*)** di `15★`, `35★`, `60★`, `85★`, dan `105★` tanpa *hard star gate* antar-bab (cukup `1★` di Boss untuk lanjut).
- **Misi Harian Warung (Daily Missions) & Share Card Canvas Snapshot**
  - 3 misi harian ringan (reset lokal `YYYY-MM-DD`) berhadiah Koin Kacang.
  - Tombol ekspor *Share Card* langsung dari canvas Result Screen / *Pamer Piring* memuat Gunung Batagor + skor/stempel.
- **Arsitektur Modular**
  - `src/game/sagaCatalog.ts` (berbasis `regionId`), `src/game/sagaDirector.ts`, `src/game/sagaMapRenderer.ts`, parameter opsional `profile?: WaveSpawnProfile` pada `generateWave()` di `src/game/physics.ts`, dan migrasi `SAVE_VERSION = 2` pada `SaveData` (`src/game/saveStore.ts`, `src/types/contracts.ts`).

### v1.4.0 — Ekspansi Kuliner & Landmark Bandung

Fokus: memperkaya variasi visual, mekanik risiko-hadiah, pengalaman opening parallax, dan pilihan koleksi pemain (`78` aset visual `1.56 MB`, `24` audio MP3 `159.14 KB / 350 KB`, total paket TikTok **`1.88 MB / 4.00 MB`**).

- **Jajanan Bandung Baru (`CORE_SNACK_IDS` jadi 10 item)**
  - **Cireng** (`cireng`): kenyal renyah + efek membal sekali di tepi layar (*elastic rebound*).
  - **Gehu Jeletot** (`gehu_jeletot`): pedas bonus **`+2 POIN` & `+2 Koin Kacang`**.
  - **Odading** (`odading`): roti goreng manis wijen empuk (`+1 POIN`).
  - **Bala-Bala** (`bala_bala`): gorengan sayur renyah khas Bandung (`+1 POIN`, menggantikan *Surabi*).
  - **Cimol Meletus** (`cimol_meletus`): pecah menjadi **2 mini cimol** saat diiris (tidak mengurangi nyawa jika terlewat, tidak rekursif).
- **Varian Autentik (Power-Up Terkunci) — Batagor Kuah (`batagor_kuah`)**
  - Mangkok kaldu hangat langka (muncul mulai detik ke-15, cooldown `25 dtk`, tidak mengurangi nyawa jika terlewat).
  - Saat diiris: callout **`BATAGOR KUAH!`** (*"Haneut pisan!"* / EN: **`HOT BROTH!`** — *"Warm & cozy!"*), cipratan kuah kaldu & seledri (`kuah_splash.mp3`), dan **Mode Kuah Hangat (`4.5 dtk`)**:
    - *Classic*: pulihkan **`+1 nyawa`** jika `< 3` (atau bonus **`+10 POIN` & `+5 Koin Kacang`** jika nyawa penuh `3/3`) + *slow-motion* hangat (`0.68×`) + jeda spawn hazard & komedi.
    - *Arcade*: ***pause timer* `4.5 dtk`** (badge `JEDA` / `PAUSED`) + *slow-motion* hangat (`0.72×`) + jeda spawn hazard & komedi.
    - *Plating*: potongan ikut masuk tumpukan `1:1` + **5 uap emas hangat ekstra** di puncak Gunung Batagor (`plating.hasKuah`).
- **Hazard Baru — Pare Pahit (`pare_pahit`)**
  - Hazard non-fatal (`-5 POIN`, memutus kombo, serta **`-3 dtk`** di mode Arcade; tidak mengakhiri ronde Classic). Callout **`PAHIT PISAN!`** / **`SO BITTER!`** + `pare_bitter.mp3`.
- **Pisau Ikonik Baru (Kosmetik Terkunci) — Gunting Gerobak (`gunting_gerobak`, `650 Koin`)**
  - **Murni kosmetik** seperti 4 pisau sebelumnya (kontrol tetap *swipe* standar tanpa *double-tap* input; Gunung Batagor tetap `1:1`).
  - Visual *double-blade scissor trail* baja perak yang menyatu di ujung + kilau **X-snip**, percikan kerak emas, dan suara gunting **`gunting_snip.mp3`**.
- **3 Landmark & Talenan Bandung Tambahan (total 7)**
  - **Sudirman / Cibadak Night** (`750 Koin`): gang kuliner malam berlampion merah-emas.
  - **Flyover Pasupati (Mochtar Kusumaatmadja)** (`900 Koin`): jembatan kabel ikonik malam hari.
  - **Lembang / Tangkuban Parahu** (`1100 Koin`): hutan pinus sejuk & gerbang bambu pegunungan.
- **Upgrade Visual Opening & Toko Warung**
  - **2-Layer Parallax Opening (`STAGE_INTRO`)**: lapisan siluet depan bergerak lebih cepat (lampion bergoyang, kabel Pasupati, ranting pinus Lembang, ornamen tusuk sate Gedung Sate, atap gerobak) untuk kedalaman *camera dive* yang lebih sinematik.
  - **Pagination Toko Warung (`‹ HAL 1/2 ›`)**: tab **Pisau** (`5` item) dan **Talenan** (`7` item) tertata rapi dalam grid `2×2` per halaman dan otomatis membuka halaman item yang sedang dipakai.
- **4 SFX Prosedural Baru (`scripts/generate-audio.py`)**: `kuah_splash.mp3`, `cimol_pop.mp3`, `pare_bitter.mp3`, `gunting_snip.mp3` (`0` clipping).

---

## Rencana Pengembangan (Upcoming) — Roadmap Retensi (`v1.8.0` – `v2.1.0`)

Disusun dari audit bersama **Retention Game Designer** (ekonomi, progresi, loop D1–D30+) dan **Coherent Game Artist / Art Director** (identitas visual anti-AI-slop, tata letak multi-resolusi `9:16` / `20:9` / `4:3`, dan disiplin anggaran `< 4.00 MB` TikTok).

**Prinsip Non-Negosiasi:** tanpa sistem *energy/5-heart timer*, tanpa *pay-to-win*, iklan berhadiah 100% opsional, patuh rating **`Everyone 3+`**, 60 FPS Canvas 2D, hitbox tombol `TITLE` terkunci (`android-hooks.test.ts`), dan tidak menambah *skin* modal baru di luar 6 permukaan `v1.7.0` + Paspor Kuliner.

---

### 1. Diagnosis Celah Retensi & Inflasi Koin (`v1.7.0` Baseline)

| Sumber Koin Saat Ini | Koin Kacang | Total *Coin Sink* Toko Warung Saat Ini | Koin Kacang |
|---|---:|---|---:|
| Bandung Normal (`1-1..7-5`) + Boss Chests + Vaults + Skor | **~6.245** | 4 Pisau berbayar (`150+300+500+650`) | `1.600` |
| Mode Pedas (`36..70` + Vaults `125★..210★`) | `~9.028` | 6 Talenan berbayar (`250..1.100`) | `4.050` |
| Hub Harian (`~473/hari` ≈ `3.310/mgg`) + Trofi | `~3.610+` | Sink berulang / *plating* / *prestige* | **`0`** |
| **Total Pekan 1 (Normal saja)** | **`~6.245`** | **TOTAL SINK SEUMUR HIDUP SAAT INI** | **`5.650`** |

- **Masalah Utama:**
  1. **Inflasi Minggu ke-1:** Menamatkan Bandung Normal saja sudah memborong seluruh Toko Warung (`5.650 Koin`), sehingga koin dari Mode Pedas, Misi Harian, dan iklan berhadiah menjadi koin mati di Hari ke-5–7.
  2. **Rookie Funnel D1:** Saat `totalSliced === 0`, mengiris item mengambang di Layar Judul melempar pemain baru ke **Mode Klasik** (*instant-death* Bom Cabai), melewati Stage `1-1` (*Pesanan Pertama*) yang bebas hazard.
  3. **Streak Reset Keras (`dailyChallenge.ts`):** Absen 1 hari langsung mereset *streak* & progres peti 3/7 hari ke `0` tanpa pelindung.
  4. **Belum Ada Loop Koleksi/Mastery:** 22 entitas unik hanya tercatat sebagai angka tunggal `totalSliced`, belum ada kompendium **Buku Resep**.
  5. **Tab Wilayah Kosong & Share Pasif:** `JBR/JTG/JTM/NSR` masih berupa halaman *Segera Hadir*, sementara Share Card belum memiliki kode tantangan teman.

---

### 2. Ringkasan Fase, Coin Sink Kumulatif & Anggaran Paket

| Rilis | Tema Utama | Target Retensi (KPI) | Sink Koin Kumulatif | Estimasi `dist/ttmg` Utama |
|---|---|---|---:|---:|
| **`v1.7.0`** | Polish Anti-AI-Slop, Full-Bleed Multi-Res & UI/VFX | Baseline visual & konversi | `5.650` | `2.43 MB / 4.00 MB` (`1.57 MB` sisa) |
| **`v1.8.0`** *(Live)* | **Absen Warung, Buku Resep, Tur Jawa Barat (`JBR`) & Siomay Kukus** | D1 `+6–9pp`, D7 `+5–8pp`, survival streak `>65%` | **`11.200+`** *(+150/mgg)* | **`3.05 MB / 4.00 MB`** (`0.95 MB` sisa, single) |
| **`v1.9.0`** *(Live)* | **Meja Saji (Plating), Shift Malam, Tur Jawa (`JTG` 4 Bab + `JTM` 4 Bab) & TikTok `subpackages`** | D14–D30 `+6–10pp`, durasi sesi `+25%` | **`32.350+`** | **`2.81 MB / 4.00 MB`** *(`1.19 MB` sisa, via `subpkg_jbr/jtg/jtm`)* |
| **`v2.0.0`** | **Tab ke-6 `JKT` (Jakarta & Banten · 4 Bab) + `NSR` (4 Bab), Festival Mingguan & Renovasi Gerobak** | D30+ `10–14%+`, retensi mingguan `>35%` | **`64.950+`** | **`~2.82 MB / 4.00 MB`** *(+ `subpkg_jkt/nsr`)* |
| **`v2.1.0`** *(Akhir Seri)* | **Switch `MODE KAWAII: ON / OFF` (Dual-Art Kawaii 2D ↔ Opsi A Painterly · `33` Makanan)** | Daya tarik ulang, *shareability* & kepuasan visual | **`64.950+`** *(fitur gratis)* | **`~2.83 MB / 4.00 MB`** *(via `subpkg_art_painterly`)* |

*\*Di Android (AAB), seluruh 6 wilayah & dual-art tetap dibundel lokal (~6.4 MB, instan 0 ms). Di TikTok, tiap wilayah ekspansi (`JKT`/`JBR`/`JTG`/`JTM`/`NSR`) & paket Painterly dikemas sebagai `subpackage` on-demand (`< 500 KB` per wilayah) dengan Travel-Stamp Loader.*

---

### 3. Spesifikasi Terpadu per Rilis (Desain × Artistik)

#### `v1.8.0` — Absen Warung, Buku Resep & Tur Jawa Barat (`JBR`)
1. **D1 Smart Entry, 7-Day Absen Warung & Kupon Cuti (Pelindung Streak)**
   - Saat `totalSliced === 0`, swipe item di Layar Judul masuk **Stage `1-1`** (0 hazard) + *hook* hari ke-2 di layar hasil (*"Balik besok: Absen Hari 2 dapat +100 Koin!"*).
   - **Tab 1 di `clipboard` Hub `HARIAN`** (3 tab ringkas: **`ABSEN | MISI | TANTANGAN`** / **`CHECK-IN | MISSIONS | DAILY`**, `tabW = 138px`, titik notifikasi merah dipindah ke sudut luar rim tab agar tidak memotong teks). Grid `3×2` (Hari 1–6: `+50`, `+100`, `1× Kupon Cuti`, `+150`, `Uji Pisau 24 Jam`, `+250`) + banner emas Hari 7 (`+400` & stempel *Absen Emas*; siklus berikutnya `+500`).
   - **Kupon Cuti** (stok maks `3`): otomatis menyelamatkan *streak* saat absen 1 hari; bisa dibeli **`150 Koin`** (sink berulang) atau opsional Rewarded Ad `streak_rescue` bila stok `0`.
   - **Micro-Nudge Halus:** titik emas kecil `6.5px` tanpa angka di sudut `shopRect` Layar Judul (tunduk pada badge merah `HARIAN`, hitbox utuh) + strip kupon `32px` di dalam kartu `receipt` `GAME_OVER` bila ada misi harian `≥ 70%` selesai.
2. **Buku Resep Mang (Kompendium & Mastery 4 Tier)**
   - **Tab 2 di `LIGA JURAGAN`** (`TROFI | RESEP` / `TROPHIES | RECIPES`). Kartu krem `#FCF2DA` grid **`3×3` berhalaman (`‹ 1/3 ›`)** di dalam kabinet beludru gelap `trophy_cabinet`.
   - 4 Tier per jajanan (`0` siluet `???`, **Cicip `15`**, **Langganan `75`** bingkai perak, **Andalan `200`** segel lilin emas + stiker Share Card, **Legenda `500`** segel foil merah-emas) + popover detail *lore* & klaim koin (`+25/+50/+100/+150`).
3. **Region 2 Live — Tur Jawa Barat (`JBR`: 20 Normal + 20 Pedas = 120★)**
   - Terbuka penuh usai **Bandung Stage 35 (Lembang Normal)** + **1× Tiket Cicip Subang** gratis usai **Stage 15** (pita voucher emas di Stage `JBR 1-1`).
   - 4 bab & jajanan: **Subang** (*Nanas Madu* — daya tarik kombo ringan), **Cirebon** (*Udang Pesisir* — `+2 Poin`), **Garut** (*Kerupuk Seblak Rafael* — perpanjang jendela kombo `+0.18 dtk`), **Tasikmalaya** (*Kupat Tahu* — irisan ganda opsional).
   - 4 talenan (`700..1.100`, total `3.600 Koin`), 4 *postcard* landmark, dan 2 pisau kosmetik (`pisau_nanas` `750`, `kujang_sunda` `1.200` — jejak prosedural 0 KB).
4. **Share Card v2 & Ekspansi Tunggal `ui_atlas.png` (`512×256` → `512×320`)**
   - Share Card `540×720`: kapsul *streak* kiri atas, stempel wilayah kanan atas, 1 pil Gelar Aktif terpadu, Gunung Batagor bersih di tengah, footer kode `#HARI-YYYY-MM-DD`, bonus **`+25 Koin/hari`**.
   - Tambah 1 baris (`y=256`, 8 slot `64×64`) pada `ui_atlas.png` sekaligus untuk seluruh `v1.8–v2.0` (`+~20 KB`): `calendar_stamp`, `ticket_cuti`, `recipe_book`, `share_card`, `plate_atelier`, `night_lantern`, `festival_banner`, `gerobak_wrench`.
5. **Polish Istilah Sunda Kombo (`LADA PISAN!` → `WAREUG PISAN!`, `0 KB` aset)**
   - Mengganti *callout* kombo tier `5–6×` dari `LADA PISAN!` menjadi **`WAREUG PISAN!`** (*"kenyang puas banget!"*) agar eskalasi kombo terasa lebih pas secara kuliner (`MANTAP! → RAOS PISAN! → WAREUG PISAN! → GASKEUN!`) dan tidak tumpang tindih dengan peringatan hazard bom cabai (`KADÉ LADA!` & `voice_kade_lada.mp3` tetap khusus hazard `cabai_bomb`).
   - Cakupan update kode & teks saat implementasi `v1.8.0`: `src/game/i18n.ts` (`comboLadaPisan` → `comboWareugPisan`), `src/game/engine.ts` (`ComboTier`), `src/game/app.ts`, `tests/i18n.test.ts`, `tests/engine.test.ts`, dan `docs/PLAY_STORE_LISTING.md`.

#### `v1.9.0` — Meja Saji (Plating Atelier), Shift Malam & Tur Jawa (`JTG` + `JTM`)
1. **Meja Saji (`SAJIAN` — Tab 3 `TOKO WARUNG`, total sink `10.200 Koin`)**
   - Tab `PISAU | TALENAN | SAJIAN` (`144px` masing-masing) dilengkapi **panggung mini-plating `144px`** di bagian atas + 3 sub-filter `PIRING | MANGKOK | TOPPING`.
   - **5 Piring** (`356×250` RGBA, tunduk pada **Hukum Cekungan Terang / *Bright-Basin Law*** agar tumpukan batagor emas tak pernah menyatu dengan piring): `piring_ayam_jago` (Gratis), `piring_anyaman_bambu` (`400`, **dialasi daun pisang hijau `#4D8B31`**), `piring_keramik_cirebon` (`800`, cekungan porselen biru pucat `#EEF6FA` + Mega Mendung di tepi), `piring_batik_jogja` (`1.200`, cekungan krem gading `#FBF2DC` + Parang di bibir), `piring_sultan_emas` (`2.200`, enamel mutiara `#FFF8EA` + bingkai emas 24K).
   - **4 Mangkok Bumbu** (`160×160` RGBA): `mangkok_kacang` (Gratis), `cobek_batu_sambal` (`550`), `mangkok_cuko_palembang` (`900`), `mangkok_kuah_emas` (`1.500`).
   - **4 Hiasan Puncak** (`toppers_atlas.png` `384×128`, ~14 KB): `none`, `kerupuk_putih` (`350`), `tusuk_gedung_sate` (`700`), `mahkota_juragan` (`1.600` / gratis di `210★`).
2. **Shift Malam (*Antrean Pelanggan* — Endless Skill Mode)**
   - Timer `25 dtk`, `+8 dtk`/pesanan (maks `35 dtk`), Tip Multiplier `1.0× → 3.0×`, **Rombongan VIP** tiap pesanan ke-5, `1×` *rescue* opsional (`shift_continue`), leaderboard GPGS `shift_malam_orders`.
   - **Tanpa merusak HUD atau Layar Judul:** diakses lewat Hero Card `68px` di Tab 1 `LIGA JURAGAN` (4 stat dipadatkan `54px`, 12 trofi dipaginasi `2×2` `‹ 1/3 ›`) & pembagian tombol `dcRect` di header Peta Saga (`[HARIAN] | [SHIFT MALAM]`). Tiket pesanan memakai ulang slot `pillY` sebagai struk kertas bergerigi.
3. **Regions 3 & 4 Live — Tur `JTG` (`4` Bab · `40` Stage / `120★`) & `JTM` (`4` Bab · `40` Stage / `120★`) — 100% Padat *Sliceable* (Opsi 3 Terkunci, Anti-Mangkok)**
   - **`JTG` (Jateng & DIY — `4` jajanan):** **Semarang** (*Lumpia Semarang* — `+2` Poin), **Yogyakarta** (*Bakpia Pathok* — `+2` Koin Kacang, menggantikan *Tengkleng* bermangkok), **Purwokerto/Banyumas** (*Tempe Mendoan* — hitbox lebar melayang pelan, jembatan kombo), **Solo** (*Sosis Solo* — perpanjang jendela kombo `+0.18 dtk`).
   - **`JTM` (Jawa Timur — `4` jajanan):** **Surabaya** (*Ote-Ote Suroboyo* — muncul kembar `2×`), **Malang** (*Sempol Ayam Malang* — lincah, `+2` Poin), **Banyuwangi** (*Tahu Walik Krispi* — *Apex Crit* `+3` Poin di puncak lengkungan), **Madiun** (*Brem Madiun* — *Mini-Chill* `1.2 dtk`, menggantikan *Pecel* pincuk).
   - `8` talenan (`~8.400 Koin`), `8` landmark, `2` pisau (`sumpit_wayang` `1.100`, `sodet_suroboyo` `1.450`), +6 trofi baru (total 12).
4. **Kode Tantangan Teman (0 KB)**
   - Kode 6 karakter (`KODE: X7K-92P`) pada Share Card + tombol **Tantang Kode** di Hub Harian + kapsul emas `TARGET {score}` di sub-slot `BEST` HUD (berubah hijau `✓ MENANG!` saat terlampaui).
5. **TikTok `subpackages` & *Travel-Stamp Loader* (dimajukan ke `v1.9.0` untuk Opsi 3)**
   - Memindahkan `subpkg_jbr` (`~480 KB`) serta mengemas `subpkg_jtg` (`~440 KB`) & `subpkg_jtm` (`~440 KB`) secara *on-demand* agar paket utama turun ke **`~2.72 MB / 4.00 MB`** (`~1.311 KB` sisa headroom); halaman buku terbuka `0 ms` dengan pita progres sepia + gerobak kayu mini meluncur saat mengunduh paket wilayah.

#### `v2.0.0` — Tab ke-6 `JKT` (Jakarta & Banten), Tur Nusantara (`NSR` · 4 Bab), Festival Mingguan & Renovasi Gerobak
1. **Pulau Jawa 100% Lengkap (`JKT`) & Nusantara Seimbang (`NSR`) — Total `270` Stage / `810★`**
   - **Tab ke-6 `JKT` (Jakarta & Banten — `4` Bab · `40` Stage / `120★`, `subpkg_jkt`):** **Monas/Betawi** (*Kerak Telor* — `+2` Poin & `+2` Koin), **Cikini** (*Gohyong Betawi* — mini *multi-slice* `2×` hit), **Kota Tua/Pasar Baru** (*Kue Ape* — kontras hijau pandan, `+0.18 dtk` jendela kombo), **Serang/Banten Lama** (*Sate Bandeng Banten* — ikan panggang tanpa duri 100% padat, `+2` Poin & *slow arc*). Tinggi tab kanan di `sagaMapRenderer.ts` disesuaikan (`tabH: 72 → 62px`, `tabGap: 6px`) agar `6` tab (`BDG | JKT | JBR | JTG | JTM | NSR`) rapi di semua rasio layar (`9:16`, `20:9`, `4:3`).
   - **Region 6 Live — `NSR` (Nusantara — `4` Bab · `40` Stage / `120★`, `subpkg_nsr`):** **Palembang** (*Pempek Kapal Selam* — padat isi kuning telur + cipratan cuko tanpa mangkok), **Makassar** (*Jalangkote* — `+1` Koin di kombo `3+`), **Manado** (*Panada Cakalang* — `3` irisan memicu Mini-Frenzy `3 dtk`), **Bali** (*Pie Susu Bali* — `+2` Koin Kacang, menyeimbangkan jadi `4` jajanan!).
   - `8` talenan (`JKT` `~4.400` + `NSR` `~4.800`), `8` landmark, `4` pisau (`pisau_ondel`, `golok_banten`, `bilah_ampera`, `ombak_bunaken`, total `~5.400 Koin`), **Sampul Paspor Emas Nusantara** + toggle *Menu Campuran Nusantara*.
2. **Festival Kuliner Mingguan (`FESTIVAL` — Tab 3 `LIGA JURAGAN`: `TROFI | RESEP | FESTIVAL`)**
   - 8 modifier mingguan deterministik berbasis ISO-week (`YYYY-Www`, tanpa server), 5 divisi (`Kaki Lima` → `Legenda Nusantara`), peti hadiah mingguan (`+250..1.000 Koin`), dan stiker koleksi (`passport_stickers_atlas.png` `256×256`, ~26 KB).
3. **Renovasi Gerobak (`GEROBAK` — Tab 4 `TOKO WARUNG`, sink `~18.000 Koin`)**
   - Rel kayu terbenam 4-tab (`PISAU | TALENAN | SAJIAN | GEROBAK` / `BLADES | BOARDS | PLATES | CART`) + **Diorama Gerobak `148px`**.
   - 5 modul × 3 tier visual memakai **`gerobak_props_atlas.png` (`512×256`, ~55 KB)**: *Tenda & Lampu*, *Kayu & Roda*, *Kompor & Wajan*, *Etalase & Stiker*, dan *Kotak Tip Pelanggan* (bonus sambutan harian `+20 / +40 / +75 Koin/hari`).
   - Tunduk pada **Hukum Bingkai Tepi (*Perimeter Framing Law*)**: props di Layar Judul hanya menghiasi bingkai luar & plakat peringkat kuningan (`y=790..820`), menjaga stack CTA tengah 100% bersih dan hitbox terkunci.
4. **Ekspansi `subpackages` (`JKT` + `NSR`) & Live-Ops Musiman Prosedural (0 KB)**
   - Menambahkan `subpkg_jkt` (`~440 KB`) dan `subpkg_nsr` (`~440 KB`) ke sistem *subpackage* `v1.9.0` (total `5` subpackage wilayah `~2.24 MB`, paket utama tetap **`~2.82 MB / 4.00 MB`** dengan *Travel-Stamp Loader*).
   - Overlay musiman prosedural 0 KB (Ramadhan/Lebaran, HUT RI 17 Agustus, Imlek, Tahun Baru) khusus di header Title & Saga Map.

#### `v2.1.0` *(Rilis Akhir Seri)* — Switch `MODE KAWAII: ON / OFF` (Dual-Art Kawaii 2D ↔ Opsi A Painterly)
1. **Toggle Visual di Modal Jeda (`kawaiiMode: boolean`, default `true`)**
   - Ditempatkan berdampingan dengan `SUARA MANG: ON/OFF` di Modal Jeda agar Layar Judul & HUD tetap bersih (`0` clutter, `0` perubahan hitbox).
   - **`MODE KAWAII: ON`** (default): seluruh jajanan tampil dalam gaya klasik **Kawaii 2D** berwajah imut.
   - **`MODE KAWAII: OFF`**: seluruh makanan beralih ke gaya **Opsi A (*Stylized Painterly / Ghibli Food*)** tanpa wajah — menyatu penuh dengan `piring_ayam_jago.png`, `mangkok_bumbu.png`, dan `jeruk_nipis.png`, membuat tumpukan *Gunung Batagor* terlihat realistis dan menggugah selera.
2. **Keputusan Kontras Hazard, Komedi & Logo**
   - Item bahaya (`cabai_bomb`, `pare_pahit`, `batagor_gosong`), 6 item komedi, serta `logo.png` tetap mempertahankan gaya kartun ekspresif di kedua mode agar kontras bahaya/humor langsung terbaca dalam `0,2` detik dan identitas merek tetap konsisten.
3. **Arsitektur Dual-Asset Multi-Platform**
   - **Android (AAB):** kedua set sprite `192×192` dibundel lokal → pergantian mode instan **`0 ms`** saat toggle ditekan.
   - **TikTok Mini Games (`4.00 MB`):** set alternatif *Painterly* ditempatkan dalam **`subpkg_art_painterly`** yang diunduh *on-demand* 1× saat pemain mematikan *Mode Kawaii* (dilengkapi indikator muat sepia ringan) → paket utama tetap hemat (`+6 KB` kode switch).
4. **Basis PoC Siap Pakai & Catatan Polish**
   - **`17/17` makanan `v1.8.0`** (`51` PNG `192×192` `pngquant`, total aktual **`632.1 KB`**, **`0 px` magenta leak**, termasuk **`Jeruk Limau v2` terpotong** & **`Batagor Emas v2` 24k**) sudah tervalidasi di PoC read-only. Saat eksekusi `v2.1.0`: rapikan sudut potong `udang_pesisir` & `kupat_tahu` di `scripts/process-assets.py`, serta lengkapi pasangan *Painterly* untuk **`16` jajanan baru `v1.9.0–v2.0.0`** (total **`33` makanan / `99` PNG** di `subpkg_art_painterly`, `~1.22 MB` *on-demand*).

---

### 4. Kontrak Konsistensi Visual & Anti-AI-Slop (Designer × Artist)

#### Palet Aksen Provinsi Paspor Kuliner (Kertas Dasar Krem Terkunci `#FBF2DC` / Pedas `#FBE2C6`)

| Provinsi | Warna Tab / Bibir | Garis Margin | Judul / Tinta Menu | Washi Tape & Motif | Tinta Rute Terbuka | Coretan Sepia 2D |
|---|---|---|---|---|---|---|
| **BDG** | `#F4A926` / `#B4690E` | `#B64E38` | `#7E2318` | `#C85C3A` · Batik Diamond | `#C86D12` | Batagor, Limau, Cabai |
| **JKT** | `#9A567E` / `#693454` | `#843E67` | `#521E3D` | `#8D4B72` · Gigi Balang | `#7E3B62` | Monas, Ondel-Ondel, Kerak Telor |
| **JBR** | `#C96D50` / `#8F432B` | `#B85234` | `#8A321B` | `#C96D50` · Mega Mendung | `#C2512D` | Nanas, Udang, Ketupat |
| **JTG** | `#4F929F` / `#2F6470` | `#2F6E7A` | `#1F4F5A` | `#3D7F8C` · Parang | `#2B7A88` | Gunungan, Lumpia, Teratai |
| **JTM** | `#6C9B60` / `#466C3C` | `#4A7C44` | `#2F592B` | `#5B8A50` · Kawung | `#3D7A38` | Suramadu, Ombak, Brem |
| **NSR** | `#C8AC54` / `#8D762D` | `#A67C21` | `#6E4609` | `#B88A24` · Songket | `#B87D14` | Phinisi, Ampera, Karang |

#### Kunci Prompt & Gerbang QA Aset (`scripts/process-assets.py` & `build-ui-atlas.py`)
- **Gaya Wajib:** ilustrasi 2D *hand-painted matte* hangat, outline cokelat tua `#3B1A08`, latar chroma murni `#FF00FF`, **tanpa** tepi stiker putih, bayangan jatuh, teks, 3D CGI, atau neon plastik; ramah **`Everyone 3+`**.
- **Audit Otomatis Wajib:** **`0` piksel bocor magenta**, **`white_edge ≤ 3.0%`**, `pngquant` untuk sprite/atlas (kecuali `revisit-reward-koin-180.png` wajib tetap `colorType=6`), JPEG progresif `q75` (`540×960`) untuk papan/landmark baru (`~42–44 KB`).
- **Disiplin UI:** satu font (`BatagorDisplay`), maks 3 tab (`clipboard`/`trophy_cabinet`) atau 4 segmen (`warung`), label ≤ 9 karakter (ID/EN), serta wajib lulus QA visual 3 viewport (`9:16`, `20:9` + inset + kapsul TikTok, `4:3`).
- **Ekspansi Lanjutan (`v2.1+` Plug-and-Play):** Padang (*Keripik Balado*), Medan (*Bika Ambon*), Pontianak (*Chai Kue*), Makassar/Manado bonus.

#### Tabel Anggaran KB Aset Terpadu (`dist/ttmg`, Batas `4.00 MB`)

| Rilis | Aset Baru & Format Kompresi | Delta | Total Utama (`dist/ttmg`) | Sisa Headroom |
|---|---|---:|---:|---:|
| **`v1.7.0`** | Baseline BDG (`7` board, `7` landmark, `19` entitas), `ui_atlas.png` `512×256`, `BatagorDisplay` | — | **`2.43 MB`** (`2.488 KB`) | `1.608 KB` |
| **`v1.8.0`** | `JBR`: `4` board q75, `4` landmark q75, `12` PNG snack, `ui_atlas` → `512×320`, *Siomay Kukus* *(aktual terukur `136` file)* | `+635 KB` | **`3.05 MB`** (`3.123 KB`) | `973 KB` |
| **`v1.9.0`** | Pindah `subpkg_jbr` (`-480 KB`) + baru `subpkg_jtg`/`jtm` (`880 KB` on-demand); tambah main `4` piring (`76 KB`), `3` mangkok (`30 KB`), `toppers_atlas` (`14 KB`), JS (`+22 KB`) | **`-338 KB`** *(main)* | **`2.72 MB`** (`2.785 KB`) *(total subpkg `1.36 MB`)* | **`1.311 KB`** |
| **`v2.0.0`** | Baru `subpkg_jkt` (`440 KB`) + `subpkg_nsr` (`440 KB`) on-demand; tambah main `gerobak_props_atlas` (`55 KB`), `passport_stickers_atlas` (`26 KB`), JS (`+22 KB`) | **`+103 KB`** *(main)* | **`2.82 MB`** (`2.888 KB`) *(total subpkg `2.24 MB`)* | **`1.208 KB`** |
| **`v2.1.0`** | Switch `MODE KAWAII: ON/OFF`: `subpkg_art_painterly` on-demand (`~1.22 MB` untuk `33` makanan / `99` PNG) + JS toggle (`+6 KB`) | **`+6 KB`** *(main)* | **`2.83 MB`** (`2.894 KB`) *(+ subpkg on-demand)* | **`1.202 KB`** |

---

## Riwayat Rilis Sebelumnya

### v1.3.1 — Everyone 3+ Slapstick Comedy (Opsi A) & Optimasi 60 FPS Mobile

Fokus: memastikan 100% kepatuhan rating **`Everyone 3+`** (tanpa pemotongan hewan) sekaligus mengatasi penurunan FPS & *micro-stutter* di Android WebView dan TikTok Mini Games.

- **Opsi A — Slapstick Kartun Murni `cicak` & `kecoa` (`Everyone 3+`, Zero Dismemberment)**
  - **`cicak` (Autotomi Kartun)**: tidak lagi dibelah dua! Badan cicak utuh (`cicak_body.png`) kaget dengan tetesan keringat biru & langsung kabur *boing* ke pinggir layar, sementara **hanya buntutnya saja** (`cicak_tail.png`) yang lepas dan bergoyang lucu — cocok 100% dengan callout *"BUNTUT CICAK! Goyang sorangan!"*.
  - **`kecoa` (Bonk Pusing Utuh)**: tidak lagi dibelah dua! Kecoa utuh kepental muter-muter dengan 3 bintang pusing kuning mengorbit.
  - **Chaos Mode Piring Aman**: `cicak` & `kecoa` tidak pernah masuk ke dalam tumpukan makanan (`plating.pieces`), melainkan muncul **utuh & hidup di tepi luar piring / melayang di samping gunung** (`plating.rimGuests`). File usang `cicak_half_*.png` & `kecoa_half_*.png` dihapus total dari paket build (`53` aset visual, `0.901 MB / 1.80 MB`).
- **Optimasi Performa & Target 60 FPS Smooth Mobile**
  1. **Eliminasi DOM Layout Thrashing (`androidAdapter.ts`, `webMockAdapter.ts`, `tiktokAdapter.ts`)**: cache `getSystemMetrics()`, `readSafeAreaPx()`, dan `canvasRect` saat resize/rotasi (zero `getComputedStyle` per frame & zero `getBoundingClientRect` per event sentuhan).
  2. **Incremental Offscreen Mountain Baking (`renderer.ts`)**: potongan Gunung Batagor yang sudah mendarat di-bake bertahap ke offscreen canvas via `PlatformAdapter.createOffscreenCanvas()` (kompatibel Android WebView & TikTok `tt.createCanvas()` tanpa `document` di `src/game/`), memangkas 600+ `drawImage` per frame menjadi **1 kali blit**.
  3. **Smart DPR Cap, Opaque Context & Adaptive Quality (`app.ts`, `vfx.ts`)**: `MAX_DPR` diturunkan ke `1.75` (Android/TikTok) & `2.0` (Web), `getContext('2d', { alpha: false })`, serta *dynamic quality scaling* otomatis (`high` / `medium` / `low`) berbasis `smoothedFps`.
  4. **Board+Vignette Cache & Eliminasi Alokasi Gradient Per Frame (`renderer.ts`)**: foto talenan + overlay + radial vignette di-bake sekali per ganti board; aura entitas, bayangan piring/mangkok/jeruk, dan spotlight menggunakan lingkaran/elips konsentris ringan tanpa `createRadialGradient` berulang.
  5. **Batched Splatters, Fast Particles & Zero-GC Trail (`renderer.ts`, `vfx.ts`)**: path splatter di-batch tanpa nested `save/restore`, partikel `'circle'` memakai jalur cepat tanpa transformasi matriks, dan `drawStyledRibbon()` memakai buffer `Float32Array(64)` pra-alokasi.
  6. **Android WebView Tuning (`AndroidManifest.xml`)**: `android:hardwareAccelerated="true"` ditetapkan secara eksplisit pada `<application>`.

### v1.3.0 — Barang Komedi Random & Chaos Mode Plating

Fokus: menambah kejutan receh khas suasana gerobak kaki lima Indonesia yang viral-friendly & aman rating `Everyone 3+`.

- **6 Barang Komedi Random Non-Fatal (`-3 POIN`, tidak kurangi nyawa)**
  - **Cicak Dinding** (`cicak`): goyang panik saat terbang, *BUNTUT CICAK!* + suara *boing*.
  - **Kecoa Terbang** (`kecoa`): terbang zig-zag bikin panik, *KECOA TERBANG!!* + *splat*.
  - **Pesawat Kertas** (`pesawat_kertas`): melayang gravitasi rendah dari buku tulis bergaris, confetti kertas + suara robekan.
  - **Garpu Somay** (`garpu_somay`): garpu aluminium legendaris gerobak, percikan logam *TING!* + *clang*.
  - **Telor Mentah** (`telor_mentah`): telur cokelat retak berkeringat, cipratan kuning telur besar *CEPLOK!*.
  - **Sendal Jepit Anak** (`sendal_jepit`): sendal bocil putih-biru tanpa merek, suara *PLAK!* karet.
  - *Catatan riset:* ide awal *Ompreng MBG* diganti selama riset `v1.3.0` dengan properti gerobak kaki lima yang aman merek & non-politis (*Garpu Somay*, *Telor Mentah*, *Sendal Jepit*) demi menjaga kepatuhan rating `Everyone 3+` di Google Play. *(Pemotongan visual `cicak` & `kecoa` kemudian disempurnakan menjadi slapstick utuh pada **`v1.3.1`**.)*
- **Chaos Mode Gunung Batagor (`PLATING_OUTRO`, `GAME_OVER`, & `PAMER PIRING`)**
  - Setiap barang komedi yang ter-slice benar-benar ikut menumpuk **nyelip di bagian depan** Gunung Batagor (skala `1.14×` agar langsung terlihat!), disertai badge/stempel **`ADA {n} BARANG NYASAR!`**.
- **Aset Visual & 4 SFX Komedi Prosedural Baru (`scripts/generate-audio.py`)**
  - `55` aset visual teroptimasi + 4 SFX baru: `comedy_boing.mp3`, `comedy_splat.mp3`, `comedy_clang.mp3`, `comedy_paper.mp3` (total seluruh audio tetap `148.62 KB / 350 KB`).

---

### v1.2.1 — Gunung Batagor 1:1 Real Stacking & Pamer Piring

Fokus: menepati kepuasan visual pemain saat mendapatkan ratusan irisan — **600 slice = 600 potongan nyata menumpuk menggunung** di atas Piring Ayam Jago, siap dipamerkan!

- **1-to-1 Real Conical Mountain Stacking (`MAX_PLATED_PIECES = 2000`)**
  - Setiap potongan yang diiris pemain benar-benar dirender satu-per-satu menggunakan algoritma *3D conical Vogel Golden-Angle Spiral* dengan *depth sorting* per lapis (*painter's order*).
  - Tier porsi baru: **`GUNUNG BATAGOR!`** (`200+` irisan), melengkapi *Porsi Hemat*, *Porsi Spesial*, dan *Porsi Juragan!*.
  - Estimasi tinggi piring ditampilkan secara nyata (misalnya `600 POTONG • TINGGI 2.2 m`).
- **Kamera Zoom-Out Dinamis & Fast Path Dasar**
  - Saat hujan ratusan irisan jatuh, kamera *pull-back* otomatis dari skala dekat hingga seluruh puncak gunung masuk *frame* dengan mulus, disertai penghitung langsung `{landed} / {total} POTONG`.
  - Menggunakan *single ambient-occlusion cone shadow* + *fast path* dasar untuk melewati kalkulasi squash/scale potongan yang sudah mendarat (caching offscreen penuh untuk mengunci 60 FPS pada 600+ potong dijadwalkan pada **`v1.3.1`**).
- **Mode Full-Screen `PAMER PIRING` / `FLEX VIEW` (`GAME_OVER`)**
  - Tombol emas **`PAMER PIRING`** di kartu hasil membuka tampilan *spotlight* layar penuh tanpa panel skor yang menghalangi, ideal untuk *screenshot* dan pamer setinggi apa gunung batagor pemain.

---

### v1.2.0 — Bandung Landmark Intro & Plating Outro

Fokus: memperkuat identitas lokal Bandung/Sunda sejak detik pertama hingga akhir ronde, sekaligus meningkatkan nilai *shareability* Result Screen.

- **Opening Scene Transisi Landmark Bandung (`STAGE_INTRO`)**
  - Kartu pos ilustrasi landmark Bandung dengan efek *Ken Burns pan/zoom*, plang lokasi bergaya vintage, dan 1 baris *micro-trivia* edukatif.
  - Transisi *camera tilt-down dive* mulus menuju talenan kayu, ditutup callout **`SIAP? GASKEUN!`** (ID) / **`READY? SLICE!`** (EN).
  - **Smart Replay Pacing**: intro penuh `2.15s` saat pertama main atau pindah board/landmark; intro ekspres `0.50s` saat menekan `PLAY AGAIN` berulang di board yang sama; **tap/swipe di mana saja untuk skip**.
- **Board & Landmark ke-4: Gedung Sate (`gedung_sate`)**
  - Tambahan talenan kayu jati gelap beraksen kuningan kolonial & motif *tusuk sate* di tepi frame, plus postcard **Gedung Sate** (1920, 6 tusuk sate = 6 juta gulden).
  - Tab **Talenan / Boards** di Warung Shop ditingkatkan menjadi grid **2×2 postcard landmark Bandung**.
- **Ending Scene Plating & Mangkok Bumbu Kacang Pisah (`PLATING_OUTRO`)**
  - Memanfaatkan 14 sprite belahan diagonal (`_half_l`/`_half_r`) yang sudah ada untuk menjatuhkan potongan hasil irisan ronde tersebut ke **Piring Ayam Jago** dalam slot piramida elips 3 lapis (60 FPS, tanpa physics engine berat).
  - **Tier Porsi** sesuai jumlah potongan: *Porsi Hemat* (`1–14`), *Porsi Spesial* (`15–49`), *Porsi Juragan!* (`50+`).
  - Disajikan **terpisah seperti di gerobak asli**: **Mangkok Bumbu Kacang** keramik (berisi bumbu kacang kental + swirl *kecap manis* dari Nano Banana) meluncur mulus di sisi kanan piring, ditemani potongan segar **Jeruk Nipis**, plus kilau emas (jika mengiris *Batagor Emas*) dan uap hangat mengepul.
  - Edge cases: piring kosong (*"Piring Kosong!"*) saat skor 0 dan `cabai_bomb` berasap + cap *"KEPEDESAN!"* saat kalah terkena bom cabai.
- **Result Screen Terintegrasi (`GAME_OVER`)**
  - Piring Ayam Jago + Mangkok Bumbu Kacang pisah + Jeruk Nipis tetap dipamerkan di bagian atas layar skor dengan sapaan autentik bahasa Sunda (*undak-usuk basa*):
    - ID: **`SELAMAT MAKAN!`** — *"Wilujeng tuang, Mang!"*
    - EN: **`BON APPÉTIT!`** — *"Wilujeng Tuang!"*
- **Koreksi Istilah Bahasa Sunda (`src/game/i18n.ts`)**
  - `RAOSEUN!` → **`RAOS PISAN!`** (lebih alami & akurat).
  - `ADUH GOSONG!` → **`ADUH TUTUNG!`** / `BURNT TUTUNG!`.
  - `KADE LADA!` → **`KADÉ LADA!`** (tanda diakritik tepat).
  - `SELAMAT MAKAN!` → dipasangkan dengan **`Wilujeng tuang!`** (*tuang* = basa lemes untuk lawan bicara/pelanggan, bukan *neda*).
- **3 Efek Suara Prosedural Baru (`scripts/generate-audio.py`)**
  - `stage_intro.mp3`: triad angklung Sunda (D4–G4–A4–D5) + hembusan suling bambu.
  - `plate_drop.mp3`: denting tipis piring keramik & bunyi lembut potongan mendarat.
  - `sauce_pour.mp3`: denting mangkok bumbu keramik saat diletakkan + tap jeruk nipis + lonceng saji warung hangat (`A5 + D6`).

# Roadmap — Batagor Master (TikTok) & Batagor Slayer (Android)

Dokumen ini merangkum rencana pengembangan berkelanjutan untuk **Batagor Master** (TikTok Native Mini Games — batas ketat `4.00 MB`) dan **Batagor Slayer** (Android / Google Play — `com.darderdor.batagorslayer`, DarDerDor Games, saat ini `v1.6.0` / `versionCode 9`).

---

## Rilis Saat Ini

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

## Rencana Pengembangan (Upcoming)

### v1.6.0 (Terencana) — Voice SFX Sunda, Liga Juragan (GPGS) & Mode Pedas

Fokus: daya tarik audio viral (TikTok/Reels/Shorts), kompetisi sosial Android, dan konten *endgame* bebas aset berat.

- **Paket Speech SFX Bahasa Sunda (Akting Mang Batagor)**: *"Gaskeun!"*, *"Raos pisan!"*, *"Mantap!"*, *"Kadé lada!"*, *"Aduh tutung!"*, *"Wilujeng tuang!"*, *"Hatur nuhun!"* (MP3 mono 32–48 kbps pendek + *auto-ducking* BGM).
- **Integrasi Google Play Games Services (Android)**: Leaderboard (*Skor Klasik*, *Serbu Waktu*) dan Achievements (*Master Cibadak*, *Sultan Gedung Sate*, *Anti Tutung*, *Juragan Tur Bandung*).
- **Mode Pedas (Hard Remix Stage 36–70)**: varian tantangan tingkat lanjut pada 7 peta Bandung yang sama (`0 KB` gambar baru).
- **Tantangan Harian (*Daily Seeded Stage*)**: 1 stage acak harian seragam dengan peti *streak* 3/7 hari + *Pre-Stage Mercy Boost*.

### Visi Ekspansi Franchise — Tur Kuliner Nusantara (v1.7.0+ – v2.0.0+)

Memanfaatkan arsitektur `regionId` yang sudah disiapkan sejak `v1.5.0` untuk menghadirkan Selektor Peta Wilayah lintas kota & provinsi Indonesia lengkap dengan jajanan khas dan landmark ikonik masing-masing.

- **Strategi Pengelolaan Ukuran Paket Dual-Platform**
  - **Android (Google Play)**: **Play Asset Delivery (PAD)** / *on-demand regional packs* agar unduhan awal tetap ringan.
  - **TikTok Native Mini Games (batas ketat `4.00 MB`)**: *TikTok Subpackages* (`subpackages` di `game.json`) atau rotasi *Tur Musiman (Seasonal Tour)*.
- **`v1.7.0` — Region 2: Tur Jawa Barat (*Priangan & Pantura*)**
  - **Subang** — *Nanas Madu Subang* (segar manis, cipratan jus keemasan)
  - **Cirebon** — *Udang Cirebon* (sajian/kerupuk udang gurih pesisir)
  - **Garut** — *Kerupuk Seblak Rafael* (kerupuk mawar pedas kencur viral)
  - **Tasikmalaya** — *Kupat Tahu Tasik* (ketupat & tahu bumbu kacang khas Priangan Timur)
- **`v1.8.0` — Region 3: Tur Jawa Tengah, DIY & Jawa Timur**
  - **Semarang** — *Lumpia Semarang* & *Perkedel*
  - **Yogyakarta** — *Tengkleng Jogja*
  - **Madiun** — *Pecel Madiun*
  - **Surabaya** — *Ote-Ote Surabaya* (bakwan udang/weci khas Suroboyo)
- **`v2.0.0` — Region 4: Tur Nusantara (*Lintas Pulau*)**
  - **Palembang** — *Pempek Palembang* (kapal selam/lenjer + cuko)
  - **Makassar** — *Jalangkote* (pastel renyah + sambal cair)
  - **Manado** — *Panada* (roti goreng isi cakalang pedas)
  - Terbuka untuk destinasi Nusantara berikutnya (Padang, Bali, Medan, Pontianak, dll.) sebagai update live-ops musiman.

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

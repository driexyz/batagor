# Roadmap — Batagor Master (TikTok) & Batagor Slayer (Android)

Dokumen ini merangkum rencana pengembangan berkelanjutan untuk **Batagor Master** (TikTok Native Mini Games — paket saat ini `~1.19 MB / 4.00 MB`) dan **Batagor Slayer** (Android / Google Play — `com.darderdor.batagorslayer`, DarDerDor Games, saat ini `v1.3.1` / `versionCode 5`).

---

## Rilis Saat Ini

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

---

## Rencana Pengembangan (Upcoming)

### v1.4.0 (Terencana) — Ekspansi Kuliner & Landmark Bandung

Fokus: memperkaya variasi visual, mekanik risiko-hadiah, dan pilihan koleksi pemain.

- **Jajanan Bandung Baru**
  - *Core/Bonus Snacks*: **Cireng** (kenyal renyah + efek membal), **Gehu Jeletot** (pedas bonus koin), **Odading**, **Bala-Bala** (gorengan sayur renyah khas Bandung), **Cimol Meletus** (mini-split saat diiris).
  - *Varian Autentik (Power-Up Terkunci)*: **Batagor Kuah** — mangkok kaldu hangat langka (muncul setelah detik ke-15, tiap ~25 dtk, tidak mengurangi nyawa jika terlewat). Saat diiris: callout **`BATAGOR KUAH!`** (*"Haneut pisan!"* / EN: *"Warm & cozy!"*), cipratan kuah kaldu & seledri, plus **Mode Kuah Hangat (`4.5 dtk`)**:
    - *Classic*: pulihkan **`+1 nyawa`** jika `< 3` (atau bonus **`+10 POIN` & `+5 Koin Kacang`** jika nyawa penuh `3/3`) + *slow-motion* hangat (`0.68×`) + jeda spawn hazard sementara.
    - *Arcade*: ***pause timer* `4.5 dtk`** + *slow-motion* hangat (`0.72×`) + jeda spawn hazard sementara.
    - *Plating*: potongan ikut masuk tumpukan `1:1` + uap hangat ekstra di puncak Gunung Batagor.
  - *Hazard Baru*: **Pare Pahit** (pengurang kombo/waktu di mode tertentu).
- **Pisau Ikonik Baru (Kosmetik Terkunci)**: **Gunting Gerobak** — **murni kosmetik** seperti 4 pisau sebelumnya (kontrol tetap *swipe* standar tanpa *double-tap* input, dan rasio Gunung Batagor tetap `1:1` tanpa potongan ekstra). Menampilkan visual *double-blade trail* logam khas gunting tukang batagor, efek percikan kerak emas, dan aksen kilau gunting.
- **Landmark & Board Tambahan**
  - **Sudirman / Cibadak Night** (lampion merah-emas & neon street food).
  - **Flyover Pasupati (Mochtar Kusumaatmadja)** (siluet kabel jembatan ikonik malam hari).
  - **Lembang / Tangkuban Parahu** (nuansa sejuk pegunungan & gerbang hijau).
- **Upgrade Visual Opening (Opsional)**: 2-layer parallax (langit/landmark belakang + siluet lampion/pohon depan) agar *camera dive* terasa semakin dalam.

---

### v1.5.0 (Terencana) — Voice SFX Sunda & Retensi Harian

Fokus: daya tarik audio viral (TikTok/Reels/Shorts) dan retensi jangka panjang di Play Store.

- **Paket Speech SFX Bahasa Sunda (Perekam Suara / Akting Mang Batagor)**
  - *"Gaskeun!"*, *"Raos pisan!"*, *"Mantap!"*, *"Kadé lada!"*, *"Aduh tutung!"*, *"Wilujeng tuang!"*, *"Hatur nuhun!"*.
  - Format MP3 mono 32–48 kbps pendek dengan *ducking* BGM otomatis agar dialog selalu jernih.
- **Misi Harian Warung (Daily Missions)**: target ringan seperti *"Sajikan 3 Porsi Juragan"* atau *"Iris 10 Batagor Emas"* berhadiah Koin Kacang.
- **Integrasi Google Play Games Services (Android)**: Leaderboard *Skor Klasik*, *Serbu Waktu*, dan *Achievements* (*Master Cibadak*, *Sultan Gedung Sate*, *Anti Tutung*).
- **Share Card Snapshot (Android/Web)**: opsi berbagi gambar langsung dari canvas Result Screen yang memuat piring hasil plating + skor pemain.

---

## Riwayat Rilis Sebelumnya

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

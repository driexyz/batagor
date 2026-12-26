# Panduan Rilis Google Play Store — Batagor Slayer `v1.6.1` (`DarDerDor Games`)

Panduan praktis langkah demi langkah dari nol sampai **Live di Google Play Store** untuk **`com.darderdor.batagorslayer`** (`versionCode 10`, Android 16 / API 36).

> **Keunggulan akun 2017:** Karena akun developer **DarDerDor Games** dibuat tahun 2017, Anda **tidak wajib** melewati Closed Testing 12 tester × 14 hari — aplikasi bisa langsung diajukan ke track **Production** (tetap disarankan uji cepat 1× di **Internal Testing** untuk cek iklan & Play Games!).

---

## Langkah 1 — Buat Aplikasi di Google Play Console
1. Login ke [Google Play Console](https://play.google.com/console) menggunakan akun **DarDerDor Games**.
2. Klik **Create app**:
   - **App name:** `Batagor Slayer: Potong Jajan` (default bahasa `id`) atau `Batagor Slayer: Food Slice` (default `en-US`).
   - **Default language:** `Indonesian (id)` atau `English (United States) - en-US` *(catat pilihan ini untuk Langkah 5!)*.
   - **App or game:** `Game` • **Free or paid:** `Free`.
3. Centang deklarasi kebijakan → **Create app**.

---

## Langkah 2 — Siapkan Privacy Policy (Gratis via GitHub Pages)
1. Buka [`docs/privacy-policy.html`](./privacy-policy.html) lalu ganti 2 baris `REPLACE_WITH_SUPPORT_EMAIL@example.com` dengan email dukungan resmi **DarDerDor Games** → commit & push ke `main`.
2. Di repo GitHub **`driexyz/batagor`**:
   - Masuk **Settings → Pages → Source: Deploy from a branch**.
   - Pilih branch **`main`**, folder **`/docs`**, klik **Save**.
   - URL Privacy Policy Anda otomatis aktif di:
     `https://driexyz.github.io/batagor/privacy-policy.html`
   - *(Opsional: tambahkan `app-ads.txt` di root website/domain developer Anda jika memakai verifikasi AdMob `app-ads.txt`.)*

---

## Langkah 3 — Buat Upload Keystore & Signed `.aab`
> **PENTING:** File `.jks` / `.keystore` dan `keystore.properties` **sudah masuk `.gitignore`** — JANGAN pernah di-commit ke Git! Simpan cadangan file `.jks` dan passwordnya di Google Drive/password manager pribadi.

1. Buat upload keystore baru (lewati jika sudah punya keystore khusus DarDerDor Games):
   ```bash
   keytool -genkey -v -keystore android/darderdor-upload.jks \
     -alias batagorslayer -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Buat file `android/keystore.properties`:
   ```properties
   storeFile=darderdor-upload.jks
   storePassword=PASSWORD_KEYSTORE_ANDA
   keyAlias=batagorslayer
   keyPassword=PASSWORD_KEY_ANDA
   ```
3. Cek SHA-1 Upload Key (berguna untuk verifikasi Play Games):
   ```bash
   keytool -list -v -keystore android/darderdor-upload.jks -alias batagorslayer
   ```
4. Catatan: build `.aab` di `releases/batagor-slayer-v1.6.1-unsigned.aab` masih **unsigned** untuk referensi. Setelah Langkah 4 & 5 (ID AdMob & GPGS produksi terisi), jalankan perintah ini di komputer lokal untuk menghasilkan `.aab` **signed** siap unggah:
   ```bash
   npm run build:android:aab
   ```
   Output: `android/app/build/outputs/bundle/release/app-release.aab`.

---

## Langkah 4 — Ganti ID AdMob Test → ID Produksi
Build saat ini menggunakan Test ID resmi Google (`ca-app-pub-3940256099942544~...`) agar aman saat dites. Sebelum rilis Production:

1. Buat aplikasi **Batagor Slayer** di [Google AdMob](https://admob.google.com) → buat 1 unit iklan **Rewarded**.
2. Update [`android/app/src/main/res/values/strings.xml`](../android/app/src/main/res/values/strings.xml):
   ```xml
   <string name="admob_app_id">ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY</string>
   ```
3. Update [`android.config.json`](../android.config.json):
   ```json
   "admob": {
     "testing": false,
     "androidAppId": "ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY",
     "rewardedAdUnitId": "ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ"
   }
   ```
*(Catatan: Rewarded Ad dipakai untuk `classic_revive`, `saga_continue`, `mercy_boost`, `double_coins`, dan `shop_free_coins`. Satu Rewarded Ad Unit ID bisa dipakai untuk kelima penempatan tersebut.)*

---

## Langkah 5 — Setup Google Play Games Services v2 & Bulk Import Achievement ZIP
1. Buka **Grow users → Play Games Services → Setup and management → Configuration**.
2. Pilih **No, my game doesn't use Google APIs** (atau tautkan proyek Google Cloud existing) → salin **Project ID (12 digit)** sebagai `gpgs_app_id`.
3. Tambahkan **OAuth 2.0 Android Credential** dengan:
   - Package name: `com.darderdor.batagorslayer`
   - SHA-1 dari **Play App Signing key** *(lihat di Setup → App signing setelah upload `.aab` pertama ke Internal Testing!)* + SHA-1 Upload/Debug key untuk pengujian lokal.
4. **Buat 2 Leaderboard** di **Play Games Services → Leaderboards**:
   - `classic_high_score`: **Skor Klasik Terbaik** (`Larger is better`, `Numeric`)
   - `arcade_high_score`: **Serbu Waktu Terbaik** (`Larger is better`, `Numeric`)
5. **Bulk Import 6 Achievements (Total `800 XP`, otomatis dengan ikon `512×512`)**:
   - Masuk ke **Play Games Services → Setup and management → Achievements → Import achievements**.
   - Pilih salah satu ZIP siap pakai:
     - **Paling cepat (1 klik, tanpa setup bahasa dulu):** [`store/play-store/achievements-import.zip`](../store/play-store/achievements-import.zip)
     - **Dwibahasa EN + ID sekaligus:** masuk dulu ke **Configuration → Edit properties → Manage translations**, pastikan default `en-US` dan tambahkan bahasa **`Indonesian` (`id`)**, lalu unggah [`store/play-store/achievements-import-bilingual-en-id.zip`](../store/play-store/achievements-import-bilingual-en-id.zip).
   - Klik **Save as draft**.
6. Salin ke-2 Leaderboard ID & ke-6 Achievement ID ke [`android.config.json`](../android.config.json) (set `"enabled": true` & `"appId": "123456789012"`) serta [`android/app/src/main/res/values/strings.xml`](../android/app/src/main/res/values/strings.xml) (`gpgs_enabled` → `true`, `gpgs_app_id` → Project ID 12 digit).
7. **Rebuild `.aab` signed** (`npm run build:android:aab`).
8. Tambahkan email akun Google Anda di **Play Games Services → Testers**, uji unlock trofi di Internal Testing, lalu klik **Review and publish → Publish** di halaman **Play Games Services → Publishing** *(wajib, karena Achievement berstatus Draft tidak tampil ke pemain publik!)*.

---

## Langkah 6 — Upload Store Listing & Aset Visual
Masuk ke **Grow users → Store presence → Main store listing** (lalu tambah terjemahan `id` / `en-US` via **Manage translations**):
1. Salin **App Name**, **Short Description**, dan **Full Description** dari [`docs/PLAY_STORE_LISTING.md`](./PLAY_STORE_LISTING.md).
2. Unggah **App Icon**: `store/play-store/icon-512x512.png` (`512×512` PNG).
3. Unggah **Feature Graphic**: `store/play-store/feature-graphic-1024x500.png` (`1024×500` PNG).
4. Unggah ke-6 **Phone Screenshots (`1080×1920` PNG)** berurutan:
   - `store/play-store/screenshots/01_title_batagor_slayer.png`
   - `store/play-store/screenshots/02_tur_bandung_saga_map.png`
   - `store/play-store/screenshots/03_aksi_iris_bandung.png`
   - `store/play-store/screenshots/04_gunung_batagor_plating.png`
   - `store/play-store/screenshots/05_toko_warung.png`
   - `store/play-store/screenshots/06_liga_juragan.png`
5. Isi **Contact details** (email support DarDerDor Games) & klik **Save**.

---

## Langkah 7 — Isi Deklarasi App Content (Wajib)
Gunakan tabel contekan di Bagian 4 [`docs/PLAY_STORE_LISTING.md`](./PLAY_STORE_LISTING.md):
- **Privacy Policy:** tempel URL GitHub Pages Anda.
- **Ads:** pilih **Yes, my app contains ads**.
- **App Access:** pilih **All functionality is available without special access**.
- **Content Rating (IARC):** jawab sesuai fakta (kartun slice makanan jalanan, tanpa darah/kekerasan nyata, tanpa judi/chat/pembelian in-app) → estimasi **Everyone / 3+**.
- **Target Audience:** pilih **13–15, 16–17, 18+** (hindari `<13`).
- **Data Safety:** centang *Advertising ID*, *Approximate location*, *App interactions & Diagnostics* (AdMob) + *User IDs / Game activity* (jika GPGS diaktifkan).
- **Advertising ID:** pilih **Yes → Advertising or marketing**.

---

## Langkah 8 — Upload Signed `.aab` & Rilis!
1. Masuk ke **Release → Testing → Internal testing** (disarankan) atau langsung **Production → Create new release**.
2. Biarkan **Google Play App Signing** aktif (default).
3. Unggah `android/app/build/outputs/bundle/release/app-release.aab` (`versionCode 10`, `versionName 1.6.1`).
4. Tempel **Release Notes** dari Bagian 2 [`docs/PLAY_STORE_LISTING.md`](./PLAY_STORE_LISTING.md).
5. Klik **Next → Save → Send for review**! Review pertama biasanya selesai dalam **1–3 hari kerja**.

---

## Checklist Final Sebelum Submit
- [ ] Email support di `docs/privacy-policy.html` sudah diganti email asli & GitHub Pages aktif.
- [ ] Upload keystore `.jks` sudah di-backup aman di luar repo.
- [ ] `admob.testing` = `false` dan ID AdMob produksi sudah terpasang di `strings.xml` & `android.config.json`.
- [ ] Jika GPGS aktif: `achievements-import*.zip` sudah di-import, 2 Leaderboard dibuat, ID produksi sudah terpasang, `.aab` di-rebuild setelahnya, dan **Play Games Services → Publish** sudah diklik.
- [ ] `icon-512x512.png`, `feature-graphic-1024x500.png`, dan 6 screenshot `1080×1920` sudah terunggah.
- [ ] Seluruh deklarasi App Content (Privacy Policy, Ads, IARC, Target Audience `13+`, Data Safety, `AD_ID`) hijau semua.
- [ ] Signed `.aab` (`versionCode 10`) sudah lulus upload tanpa error dan lolos uji instalasi di HP fisik.

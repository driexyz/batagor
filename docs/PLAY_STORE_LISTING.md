# Batagor Slayer — Google Play Store Release Kit (`DarDerDor Games`)

**Package ID:** `com.darderdor.batagorslayer`  
**App / Icon Name:** `Batagor Slayer`  
**Developer Name:** `DarDerDor Games`  
**Target SDK:** Android 16 (**API 36**), Min SDK: Android 7.0 (**API 24**)  
**Stack:** Capacitor 8 + Vite + Canvas 2D + Google AdMob 8 (`@capacitor-community/admob`)

---

## 1. Ready-to-Paste Play Store Listing (ASO Optimized)

### English (`en-US`)

- **App Name (26 / 30 chars):**
  `Batagor Slayer: Food Slice`
- **Short Description (79 / 80 chars):**
  `Slice crispy Bandung batagor, siomay & snacks! Dodge spicy cabai in fast arcade!`
  *(Double-check length in Console: 80 chars exact — safe!)*
- **Full Description:**
  > Slice, combo, and master the crispy flavors of Bandung street food in **Batagor Slayer**!
  >
  > Toss golden Batagor Tahu, Siomay Goreng, Pangsit Goreng, Telur, and Kentang across your wooden *gerobak* cart. Slash fast for juicy peanut-sauce combos (`MANTAP!`, `RAOSEUN!`, `LADA PISAN!`, `GASKEUN!`) — just watch out for explosive **Cabai Rawit Bombs** and burnt **Batagor Gosong**!
  >
  > **GAME MODES**
  > - **Classic:** 3 lives — miss three snacks or hit a Cabai Bomb and your run is on the line!
  > - **Arcade Rush:** 60 seconds of frantic non-stop slicing. Trigger **Bumbu Frenzy** (`2×` Score!) with Jeruk Limau and slash **Batagor Emas** piñatas for massive coin bursts!
  >
  > **WARUNG SHOP**
  > Spend earned **Koin Kacang** to unlock:
  > - **4 Blade Trails:** Pisau Dapur, Golok Sunda, Sodet Wajan, and Sumpit Emas (with interactive blade test pad!)
  > - **3 Bandung Boards:** Gerobak Klasik, Braga Night, and Alun-Alun Festival
  >
  > **FEATURES**
  > - Crisp 60 FPS touch slicing built for one-handed portrait play
  > - Vibrant hand-crafted cel-shaded Bandung street-food art
  > - Original Sundanese-inspired pentatonic soundtrack & crunchy SFX
  > - Bilingual **English / Bahasa Indonesia** toggle built right in
  > - Optional rewarded ads for Revive, 2× Coins, and Free Shop Coins
  > - Play offline anytime!

### Bahasa Indonesia (`id`)

- **Nama Aplikasi (28 / 30 karakter):**
  `Batagor Slayer: Potong Jajan`
- **Deskripsi Singkat (79 / 80 karakter):**
  `Potong batagor, siomay & jajanan Bandung! Hindari bom cabai di game arcade seru!`
- **Deskripsi Lengkap:**
  > Iris, kombo, dan kuasai serunya jajanan kaki lima khas Bandung di **Batagor Slayer**!
  >
  > Lempar dan potong Batagor Tahu, Siomay Goreng, Pangsit Goreng, Telur, dan Kentang di atas talenan *gerobak* kayu. Ciptakan kombo bumbu kacang dahsyat (`MANTAP!`, `RAOSEUN!`, `LADA PISAN!`, `GASKEUN!`) — tapi hati-hati dengan **Bom Cabai Rawit** dan **Batagor Gosong**!
  >
  > **MODE PERMAINAN**
  > - **Klasik:** 3 nyawa — hindari bom cabai dan jangan biarkan jajanan jatuh!
  > - **Serbu Waktu:** 60 detik penuh aksi tanpa henti! Aktifkan **Bumbu Frenzy** (`Skor 2×!`) lewat Jeruk Limau dan serbu **Batagor Emas** untuk hujan Koin Kacang!
  >
  > **TOKO WARUNG**
  > Kumpulkan **Koin Kacang** untuk membuka:
  > - **4 Jejak Pisau:** Pisau Dapur, Golok Sunda, Sodet Wajan, dan Sumpit Emas (lengkap dengan area uji coba tebasan!)
  > - **3 Tema Talenan:** Gerobak, Malam Braga, dan Festival Alun-Alun
  >
  > **FITUR UNGGULAN**
  > - Aksi iris 60 FPS responsif dalam mode potret satu tangan
  > - Grafis kartun cel-shaded kuliner Bandung yang meriah
  > - Musik & efek suara pentatonis khas Sunda yang renyah
  > - Pilihan bahasa **Indonesia / Inggris** instan
  > - Iklan berhadiah opsional untuk Bangkit, Koin 2×, & Koin Gratis
  > - Bisa dimainkan offline kapan saja!

---

## 2. Store Graphics (Included in Repo)

- **App Icon (`512×512` PNG):** `store/play-store/icon-512x512.png`
- **Feature Graphic (`1024×500` PNG):** `store/play-store/feature-graphic-1024x500.png`
- **Adaptive Launcher Icons:** `android/app/src/main/res/mipmap-*/ic_launcher*.png` + `#4A220B` background
- **Privacy Policy HTML:** `docs/privacy-policy.html` (enable GitHub Pages on `docs/` or host on your domain; replace `REPLACE_WITH_SUPPORT_EMAIL@example.com` with your real DarDerDor Games support email first!)

---

## 3. Switch from Google AdMob Test IDs → Production IDs (2 Lines)

Current builds ship with **Google's official test AdMob IDs** so you can safely test on your own phones without invalid-traffic bans.

Before uploading to Play Store Production:

1. **`android/app/src/main/res/values/strings.xml`** — replace `admob_app_id`:
   ```xml
   <string name="admob_app_id">ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY</string>
   ```
2. **`android.config.json`** — set `"testing": false` and paste your live IDs:
   ```json
   "admob": {
     "testing": false,
     "androidAppId": "ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY",
     "rewardedAdUnitId": "ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ"
   }
   ```

---

## 4. Sign & Build Your Release `.aab` (DarDerDor Games Keystore)

> **Never commit `.jks` / `.keystore` / `keystore.properties` to Git.** (Already ignored in `.gitignore`.)

1. **Create an upload keystore** (skip if you already have one for DarDerDor Games):
   ```bash
   keytool -genkey -v -keystore android/darderdor-upload.jks \
     -alias batagorslayer -keyalg RSA -keysize 2048 -validity 10000
   ```
2. **Create `android/keystore.properties`:**
   ```properties
   storeFile=darderdor-upload.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=batagorslayer
   keyPassword=YOUR_KEY_PASSWORD
   ```
   *(Or export `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.)*
3. **Build signed Play Store bundle (`.aab`) + installable test APK:**
   ```bash
   npm run build:android
   ```
   Outputs:
   - Signed Play Store bundle: `android/app/build/outputs/bundle/release/app-release.aab`
   - Installable test APK: `android/app/build/outputs/apk/debug/app-debug.apk`

---

## 5. Google Play Console Declarations Cheat Sheet

| Section | Recommended Answer |
| --- | --- |
| **App Category** | Game → **Arcade** |
| **Contains Ads?** | **Yes** (Rewarded Video via Google AdMob) |
| **Target Audience** | **13+** (avoid <13 "Families" unless enabling strict COPPA AdMob flags) |
| **Data Safety → Collects / Shares Data?** | **Yes** (via Google Mobile Ads SDK): *Device or other IDs (Advertising ID)*, *Approximate location*, *App interactions / Diagnostics* — Purpose: Advertising, Analytics, Fraud prevention — Encrypted in transit: **Yes** — Can user request deletion: **No** (no user accounts) |
| **Advertising ID (`AD_ID`) Declaration** | **Yes** — Used for Advertising or marketing (Google AdMob) |
| **Content Rating (IARC)** | Cartoon street-food slicing, no realistic violence/blood, no gambling/chat → typically **E / PEGI 3 / Rated 3+** |
| **Store Listing Countries** | All regions (Indonesia + global English) |
| **2017 Account Advantage** | Exempt from the 14-day / 12-tester closed test rule — can submit directly to **Production**! |

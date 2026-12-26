# Panduan Setup Google Play Games Services v2 — Batagor Slayer

Dokumen ini menjelaskan langkah mengaktifkan Leaderboard & Achievements native **Google Play Games Services (GPGS) v2** untuk **Batagor Slayer** (`com.darderdor.batagorslayer` — **DarDerDor Games**).

Secara default, integrasi GPGS **nonaktif aman (`gpgs_enabled = false`)** agar build debug/unsigned tetap berjalan normal dengan **Liga Juragan lokal** tanpa popup login atau crash.

## 1. Aktifkan Play Games Services di Google Play Console
1. Buka **Google Play Console** → pilih aplikasi **Batagor Slayer** (`com.darderdor.batagorslayer`).
2. Masuk ke **Grow users → Play Games Services → Setup and management → Configuration**.
3. Pilih **No, my game doesn't use Google APIs** (atau tautkan proyek Google Cloud existing milik DarDerDor Games).
4. Salin **Project ID (12 digit angka)** — ini adalah nilai `gpgs_app_id`.
5. Tambahkan **OAuth 2.0 Android Credential** dengan:
   - Package name: `com.darderdor.batagorslayer`
   - SHA-1 fingerprint dari **Play App Signing key** (dan upload/debug key untuk pengujian lokal).

## 2. Buat 2 Leaderboard
Di **Play Games Services → Leaderboards**:
| Key di Aplikasi (`android.config.json`) | Nama Saran | Urutan | Format |
| --- | --- | --- | --- |
| `classic_high_score` | Skor Klasik Terbaik | Larger is better | Numeric |
| `arcade_high_score` | Serbu Waktu Terbaik | Larger is better | Numeric |

## 3. Bulk Import 6 Achievements (Total `800 XP` + `+50 Koin` di-game)
Tersedia **2 file ZIP siap impor** (sudah lolos validasi skema resmi Google: root datar tanpa subfolder, tanpa baris header CSV, tanpa koma di teks, ikon `512×512` PNG `< 1 MB`):
- **Universal 1-klik (Default `en-US`):** [`store/play-store/achievements-import.zip`](../store/play-store/achievements-import.zip)
- **Dwibahasa EN + ID (`locale = id`):** [`store/play-store/achievements-import-bilingual-en-id.zip`](../store/play-store/achievements-import-bilingual-en-id.zip)  
  *(Prasyarat: aktifkan bahasa **Indonesian (`id`)** dulu di **Play Games Services → Configuration → Edit properties → Manage translations** dengan default `en-US`, agar tidak muncul error `Locale not supported`.)*

Cara impor:
1. Buka **Grow users → Play Games Services → Setup and management → Achievements → Import achievements**.
2. Unggah ZIP → klik **Save as draft**.
3. Daftar 6 Achievements yang terimpor:

| Key di Aplikasi (`android.config.json`) | Nama (`en-US` / `id`) | XP | Syarat |
| --- | --- | --- | --- |
| `master_cibadak` | Cibadak Master / Master Cibadak | `50` | Selesaikan Boss Stage 5 (Cibadak) |
| `sultan_gedung_sate` | Gedung Sate Sultan / Sultan Gedung Sate | `100` | Selesaikan Stage 20 atau miliki talenan Gedung Sate |
| `anti_tutung` | Anti-Burnt Pro / Anti Tutung Pro | `100` | Selesaikan 1 ronde 25+ irisan tanpa kena hazard |
| `juragan_tur_bandung` | Bandung Tour Boss / Juragan Tur Bandung | `150` | Selesaikan Stage 35 (Lembang Normal) |
| `raja_pedas` | Spicy Mode King / Raja Mode Pedas | `200` | Selesaikan Stage 70 (Lembang Pedas) |
| `gunung_everest` | Batagor Everest / Gunung Batagor Everest | `200` | Tumpuk 200+ potongan dalam 1 ronde |

> **Wajib sebelum rilis:** Setelah uji coba di Internal Testing, buka **Play Games Services → Publishing → Review and publish → Publish**. Achievement berstatus *Draft* tidak akan tampil ke pemain publik!

## 4. Masukkan ID ke Kode
1. Update [`android/app/src/main/res/values/strings.xml`](../android/app/src/main/res/values/strings.xml):
   ```xml
   <string name="gpgs_enabled">true</string>
   <string name="gpgs_app_id">123456789012</string>
   ```
2. Update [`android.config.json`](../android.config.json):
   - Set `"enabled": true` dan `"appId": "123456789012"`.
   - Ganti seluruh placeholder `REPLACE_WITH_*` dengan ID Leaderboard & Achievement dari Play Console.
3. Rebuild & sync:
   ```bash
   npm run build:android:aab
   ```
4. Tambahkan akun email tester di **Play Games Services → Testers** sebelum menguji di perangkat fisik.

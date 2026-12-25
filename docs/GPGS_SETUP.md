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

## 3. Buat 6 Achievements (+50 Koin di-game)
Di **Play Games Services → Achievements**:
| Key di Aplikasi (`android.config.json`) | Nama Saran | Syarat |
| --- | --- | --- |
| `master_cibadak` | Master Cibadak | Selesaikan Boss Stage 5 (Cibadak) |
| `sultan_gedung_sate` | Sultan Gedung Sate | Selesaikan Stage 20 atau miliki talenan Gedung Sate |
| `anti_tutung` | Anti Tutung Pro | Selesaikan 1 ronde 25+ irisan tanpa kena hazard |
| `juragan_tur_bandung` | Juragan Tur Bandung | Selesaikan Stage 35 (Lembang Normal) |
| `raja_pedas` | Raja Mode Pedas | Selesaikan Stage 70 (Lembang Pedas) |
| `gunung_everest` | Gunung Batagor Everest | Tumpuk 200+ potongan dalam 1 ronde |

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
   npm run build:web && npm run cap:sync
   ```
4. Tambahkan akun email tester di **Play Games Services → Testers** sebelum menguji di perangkat fisik.

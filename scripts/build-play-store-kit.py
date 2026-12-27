#!/usr/bin/env python3
"""Build validated Google Play Console Achievement Import ZIPs & Master Publish Kit.

Outputs under store/play-store/:
  - achievements/ach_*.png (6 x 512x512 optimized PNG icons, < 1 MB each)
  - achievements/AchievementsMetadata.csv (reference, NO header)
  - achievements/AchievementsIconsMappings.csv (reference, NO header)
  - achievements/AchievementsLocalizations.csv (reference, NO header, locale=id)
  - achievements-import.zip (Universal 1-click EN default ZIP, flat root)
  - achievements-import-bilingual-en-id.zip (EN default + ID translation ZIP, flat root)
  - batagor-slayer-v{version}-publish-kit.zip (Complete store assets + zips + guides)

Usage:
    python3 scripts/build-play-store-kit.py
    python3 scripts/build-play-store-kit.py --pack-kit
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import os
import zipfile
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTIFACT_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/8ccfe569-7658-46d8-91bf-cc17af5da500"
STORE_DIR = os.path.join(REPO_ROOT, "store", "play-store")
ACH_DIR = os.path.join(STORE_DIR, "achievements")
SHOT_DIR = os.path.join(STORE_DIR, "screenshots")
DOCS_DIR = os.path.join(REPO_ROOT, "docs")

ACHIEVEMENTS = [
    {
        "key": "master_cibadak",
        "src": os.path.join(ARTIFACT_DIR, "ach_master_cibadak_1798247069980.jpg"),
        "icon": "ach_master_cibadak.png",
        "name_en": "Cibadak Master",
        "desc_en": "Clear Chapter 1 Cibadak Boss (Stage 5) in Bandung Tour.",
        "name_id": "Master Cibadak",
        "desc_id": "Selesaikan Boss Bab 1 Cibadak (Stage 5) di Tur Bandung.",
        "incremental": "False",
        "steps": "",
        "state": "Revealed",
        "points": 50,
        "order": 1,
    },
    {
        "key": "sultan_gedung_sate",
        "src": os.path.join(ARTIFACT_DIR, "ach_sultan_gedung_sate_1798247070266.jpg"),
        "icon": "ach_sultan_gedung_sate.png",
        "name_en": "Gedung Sate Sultan",
        "desc_en": "Clear Stage 20 Boss or unlock the Gedung Sate board in Warung Shop.",
        "name_id": "Sultan Gedung Sate",
        "desc_id": "Selesaikan Boss Stage 20 atau buka talenan Gedung Sate di Toko Warung.",
        "incremental": "False",
        "steps": "",
        "state": "Revealed",
        "points": 100,
        "order": 2,
    },
    {
        "key": "anti_tutung",
        "src": os.path.join(ARTIFACT_DIR, "ach_anti_tutung_1798247071031.jpg"),
        "icon": "ach_anti_tutung.png",
        "name_en": "Anti-Burnt Pro",
        "desc_en": "Finish any run with 25 or more slices and zero hazard hits.",
        "name_id": "Anti Tutung Pro",
        "desc_id": "Selesaikan satu ronde dengan minimal 25 irisan tanpa kena hazard.",
        "incremental": "False",
        "steps": "",
        "state": "Revealed",
        "points": 100,
        "order": 3,
    },
    {
        "key": "juragan_tur_bandung",
        "src": os.path.join(ARTIFACT_DIR, "ach_juragan_tur_bandung_1798247081736.jpg"),
        "icon": "ach_juragan_tur_bandung.png",
        "name_en": "Bandung Tour Boss",
        "desc_en": "Complete Stage 35 Lembang to finish the Bandung Normal Tour.",
        "name_id": "Juragan Tur Bandung",
        "desc_id": "Selesaikan Stage 35 Lembang untuk menamatkan Tur Bandung Normal.",
        "incremental": "False",
        "steps": "",
        "state": "Revealed",
        "points": 150,
        "order": 4,
    },
    {
        "key": "raja_pedas",
        "src": os.path.join(ARTIFACT_DIR, "ach_raja_pedas_1798247073092.jpg"),
        "icon": "ach_raja_pedas.png",
        "name_en": "Spicy Mode King",
        "desc_en": "Conquer Stage 70 Lembang in Spicy Mode Hard Remix.",
        "name_id": "Raja Mode Pedas",
        "desc_id": "Taklukkan Stage 70 Lembang di Mode Pedas Hard Remix.",
        "incremental": "False",
        "steps": "",
        "state": "Revealed",
        "points": 200,
        "order": 5,
    },
    {
        "key": "gunung_everest",
        "src": os.path.join(ARTIFACT_DIR, "ach_gunung_everest_v2_1798247120491.jpg"),
        "icon": "ach_gunung_everest.png",
        "name_en": "Batagor Everest",
        "desc_en": "Stack 200 or more sliced pieces on one plate in a single run.",
        "name_id": "Gunung Batagor Everest",
        "desc_id": "Tumpuk minimal 200 potongan di atas satu piring dalam satu ronde.",
        "incremental": "False",
        "steps": "",
        "state": "Revealed",
        "points": 200,
        "order": 6,
    },
]

ALLOWED_EXTS = {".csv", ".png", ".jpeg", ".jpg"}
MAX_ENTRY_BYTES = 1024 * 1024  # 1 MB per Play Console bulk-import spec


def export_icons() -> None:
    os.makedirs(ACH_DIR, exist_ok=True)
    for item in ACHIEVEMENTS:
        if not os.path.isfile(item["src"]):
            raise FileNotFoundError(f"Missing source icon: {item['src']}")
        dst = os.path.join(ACH_DIR, item["icon"])
        with Image.open(item["src"]) as im:
            rgb = im.convert("RGB")
            resized = rgb.resize((512, 512), Image.Resampling.LANCZOS)
            resized.save(dst, format="PNG", optimize=True)
        sz = os.path.getsize(dst)
        if sz >= MAX_ENTRY_BYTES:
            raise ValueError(f"Icon exceeds 1 MB limit: {dst} ({sz} bytes)")
        print(f"  Icon {item['icon']:28s} 512x512 PNG  {sz / 1024:5.1f} KB")


def write_csv_no_header(rows: list[list[str]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    for row in rows:
        for val in row:
            if "," in val:
                raise ValueError(f"Comma prohibited in Play Console CSV field: {val!r}")
        writer.writerow(row)
    return buf.getvalue()


def build_csv_texts() -> tuple[str, str, str]:
    meta_rows = []
    icon_rows = []
    loc_rows = []

    seen_names = set()
    total_xp = 0
    for item in ACHIEVEMENTS:
        name = item["name_en"]
        assert name not in seen_names, f"Duplicate achievement name: {name}"
        seen_names.add(name)
        assert len(name) <= 100
        assert len(item["desc_en"]) <= 500
        assert len(item["name_id"]) <= 100
        assert len(item["desc_id"]) <= 500
        pts = int(item["points"])
        assert 5 <= pts <= 200 and pts % 5 == 0, f"Invalid XP points: {pts}"
        total_xp += pts

        meta_rows.append(
            [
                name,
                item["desc_en"],
                item["incremental"],
                item["steps"],
                item["state"],
                str(pts),
                str(item["order"]),
            ]
        )
        icon_rows.append([name, item["icon"]])
        loc_rows.append([name, item["name_id"], item["desc_id"], "id"])

    print(f"  Validated {len(meta_rows)} achievements, total XP = {total_xp}")
    return (
        write_csv_no_header(meta_rows),
        write_csv_no_header(icon_rows),
        write_csv_no_header(loc_rows),
    )


def validate_achievement_zip(zip_path: str, expect_localizations: bool) -> None:
    with zipfile.ZipFile(zip_path, "r") as zf:
        names = zf.namelist()
        assert len(names) == len(set(names)), f"Duplicate entries in {zip_path}"
        assert len(names) <= 403, f"Too many files in {zip_path}"
        for name in names:
            assert "/" not in name and "\\" not in name, f"Subdirectory forbidden: {name}"
            ext = os.path.splitext(name)[1].lower()
            assert ext in ALLOWED_EXTS, f"Disallowed extension: {name}"
            info = zf.getinfo(name)
            assert info.file_size < MAX_ENTRY_BYTES, f"File >= 1 MB: {name}"

        assert "AchievementsMetadata.csv" in names
        assert "AchievementsIconsMappings.csv" in names
        if expect_localizations:
            assert "AchievementsLocalizations.csv" in names
        else:
            assert "AchievementsLocalizations.csv" not in names

        meta_lines = zf.read("AchievementsMetadata.csv").decode("utf-8").strip().splitlines()
        assert len(meta_lines) == 6
        meta_names = set()
        for line in meta_lines:
            cols = next(csv.reader([line]))
            assert len(cols) == 7, f"Expected 7 cols in metadata row: {cols}"
            meta_names.add(cols[0])
            assert cols[2] in ("True", "False")
            assert cols[4] in ("Hidden", "Revealed")
            pts = int(cols[5])
            assert 5 <= pts <= 200 and pts % 5 == 0

        icon_lines = zf.read("AchievementsIconsMappings.csv").decode("utf-8").strip().splitlines()
        assert len(icon_lines) == 6
        for line in icon_lines:
            cols = next(csv.reader([line]))
            assert len(cols) == 2
            assert cols[0] in meta_names
            assert cols[1] in names
            with Image.open(io.BytesIO(zf.read(cols[1]))) as im:
                assert im.size == (512, 512), f"Icon {cols[1]} not 512x512: {im.size}"

        if expect_localizations:
            loc_lines = zf.read("AchievementsLocalizations.csv").decode("utf-8").strip().splitlines()
            assert len(loc_lines) == 6
            for line in loc_lines:
                cols = next(csv.reader([line]))
                assert len(cols) == 4
                assert cols[0] in meta_names
                assert cols[3] == "id"

    print(
        f"  VALIDATED {os.path.basename(zip_path)}: {len(names)} files, "
        f"{os.path.getsize(zip_path) / 1024:.1f} KB"
    )


def build_achievement_zips(meta_csv: str, icons_csv: str, loc_csv: str) -> None:
    with open(os.path.join(ACH_DIR, "AchievementsMetadata.csv"), "w", encoding="utf-8") as f:
        f.write(meta_csv)
    with open(os.path.join(ACH_DIR, "AchievementsIconsMappings.csv"), "w", encoding="utf-8") as f:
        f.write(icons_csv)
    with open(os.path.join(ACH_DIR, "AchievementsLocalizations.csv"), "w", encoding="utf-8") as f:
        f.write(loc_csv)

    zip_uni = os.path.join(STORE_DIR, "achievements-import.zip")
    zip_bi = os.path.join(STORE_DIR, "achievements-import-bilingual-en-id.zip")

    for zpath, include_loc in ((zip_uni, False), (zip_bi, True)):
        with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            zf.writestr("AchievementsMetadata.csv", meta_csv.encode("utf-8"))
            zf.writestr("AchievementsIconsMappings.csv", icons_csv.encode("utf-8"))
            if include_loc:
                zf.writestr("AchievementsLocalizations.csv", loc_csv.encode("utf-8"))
            for item in ACHIEVEMENTS:
                icon_path = os.path.join(ACH_DIR, item["icon"])
                zf.write(icon_path, arcname=item["icon"])
        validate_achievement_zip(zpath, expect_localizations=include_loc)


def pack_master_publish_kit() -> None:
    with open(os.path.join(REPO_ROOT, "package.json"), "r", encoding="utf-8") as f:
        pkg_version = json.load(f)["version"]
    out_zip = os.path.join(STORE_DIR, f"batagor-slayer-v{pkg_version}-publish-kit.zip")
    files_to_add = [
        (os.path.join(STORE_DIR, "icon-512x512.png"), "icon-512x512.png"),
        (os.path.join(STORE_DIR, "feature-graphic-1024x500.png"), "feature-graphic-1024x500.png"),
        (os.path.join(STORE_DIR, "achievements-import.zip"), "achievements-import.zip"),
        (
            os.path.join(STORE_DIR, "achievements-import-bilingual-en-id.zip"),
            "achievements-import-bilingual-en-id.zip",
        ),
        (os.path.join(DOCS_DIR, "PLAY_STORE_RELEASE_GUIDE.md"), "docs/PLAY_STORE_RELEASE_GUIDE.md"),
        (os.path.join(DOCS_DIR, "PLAY_STORE_LISTING.md"), "docs/PLAY_STORE_LISTING.md"),
        (os.path.join(DOCS_DIR, "GPGS_SETUP.md"), "docs/GPGS_SETUP.md"),
        (os.path.join(DOCS_DIR, "privacy-policy.html"), "docs/privacy-policy.html"),
    ]
    for item in ACHIEVEMENTS:
        files_to_add.append(
            (os.path.join(ACH_DIR, item["icon"]), f"achievements/{item['icon']}")
        )
    if os.path.isdir(SHOT_DIR):
        for fname in sorted(os.listdir(SHOT_DIR)):
            if fname.endswith(".png"):
                files_to_add.append((os.path.join(SHOT_DIR, fname), f"screenshots/{fname}"))

    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for src, arc in files_to_add:
            if not os.path.isfile(src):
                raise FileNotFoundError(f"Missing publish kit file: {src}")
            zf.write(src, arcname=arc)

    print(
        f"  PACKED {os.path.basename(out_zip)}: {len(files_to_add)} files, "
        f"{os.path.getsize(out_zip) / (1024 * 1024):.2f} MB"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pack-kit", action="store_true", help="Also build master publish kit ZIP")
    args = parser.parse_args()

    print("Exporting 6 x 512x512 achievement icons...")
    export_icons()
    print("Building & validating Google Play Console Achievement ZIPs...")
    meta_csv, icons_csv, loc_csv = build_csv_texts()
    build_achievement_zips(meta_csv, icons_csv, loc_csv)
    if args.pack_kit:
        print("Packing master Publish Kit ZIP...")
        pack_master_publish_kit()


if __name__ == "__main__":
    main()

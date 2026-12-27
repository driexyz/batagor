#!/usr/bin/env python3
"""Capture 6 clean 1080x1920 Android Batagor Slayer screenshots for Google Play Store.

Starts a temporary Vite dev server against vite.android.config.ts (no TikTok capsule,
no web QA sidebar, no FPS badge) and drives Playwright Chromium at 540x960 @ 2x DPR.

Usage:
    python3 scripts/capture-play-store-screenshots.py
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import urllib.request
from PIL import Image
from playwright.sync_api import sync_playwright

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO_ROOT, "store", "play-store", "screenshots")
PORT = 5176
BASE_URL = f"http://127.0.0.1:{PORT}/"


def wait_for_server(url: str, timeout_sec: float = 20.0) -> None:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Vite server did not respond at {url} within {timeout_sec}s")


def build_showcase_save() -> dict:
    # Seed attractive mid-progression Bahasa Indonesia save (SaveData v3)
    stars: dict[str, int] = {}
    for stage_id in range(1, 16):
        stars[str(stage_id)] = 3 if stage_id % 3 != 0 else 2
    return {
        "version": 3,
        "coins": 2450,
        "bestClassic": 185,
        "bestArcade": 240,
        "unlockedBlades": [
            "pisau_dapur",
            "golok_sunda",
            "sodet_wajan",
            "sumpit_emas",
            "gunting_gerobak",
        ],
        "equippedBlade": "sumpit_emas",
        "unlockedBoards": [
            "gerobak_klasik",
            "braga_night",
            "alunalun_festival",
            "gedung_sate",
        ],
        "equippedBoard": "gedung_sate",
        "locale": "id",
        "muted": True,  # Silent capture, zero audio stall
        "voiceEnabled": True,
        "revisitClaims": {},
        "totalSliced": 1480,
        "saga": {
            "activeRegion": "bandung",
            "regions": {
                "bandung": {
                    "highestUnlocked": 16,
                    "stars": stars,
                    "claimedVaults": [15, 35],
                    "claimedBossChests": [5, 10, 15],
                    "stageFailStreaks": {},
                }
            },
        },
        "dailyMissions": {
            "dateKey": "2026-12-26",
            "missions": [
                {
                    "id": "m1",
                    "kind": "slice_any",
                    "target": 40,
                    "progress": 40,
                    "rewardCoins": 60,
                    "claimed": False,
                },
                {
                    "id": "m2",
                    "kind": "combos",
                    "target": 5,
                    "progress": 3,
                    "rewardCoins": 80,
                    "claimed": False,
                },
                {
                    "id": "m3",
                    "kind": "play_saga",
                    "target": 3,
                    "progress": 2,
                    "rewardCoins": 70,
                    "claimed": False,
                },
            ],
            "allBonusClaimed": False,
        },
        "dailyChallenge": {
            "lastClearedDate": "2026-12-25",
            "streak": 5,
            "bestStreak": 7,
            "todayDateKey": "2026-12-26",
            "todayCleared": False,
            "todayBestScore": 0,
            "todayStars": 0,
            "claimedStreak3Cycle": 1,
            "claimedStreak7Cycle": 0,
        },
        "unlockedAchievements": [
            "master_cibadak",
            "sultan_gedung_sate",
            "anti_tutung",
        ],
    }


def save_shot(page, filename: str) -> None:
    out_path = os.path.join(OUT_DIR, filename)
    page.screenshot(path=out_path, full_page=False)
    im = Image.open(out_path)
    kb = os.path.getsize(out_path) / 1024
    print(f"  Captured {filename}: {im.size[0]}x{im.size[1]} {im.mode} ({kb:.1f} KB)")
    if im.size != (1080, 1920):
        raise RuntimeError(f"Expected 1080x1920 for {filename}, got {im.size}")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    server = subprocess.Popen(
        [
            "npm",
            "run",
            "dev:android-web",
            "--",
            "--host",
            "127.0.0.1",
            "--port",
            str(PORT),
            "--strictPort",
        ],
        cwd=REPO_ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        wait_for_server(BASE_URL, timeout_sec=25.0)
        save_json = json.dumps(build_showcase_save())

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={"width": 540, "height": 960},
                device_scale_factor=2,
            )
            page = context.new_page()

            # Pre-seed showcase save before app boots
            page.add_init_script(
                f"window.localStorage.setItem('batagor_master_save_v1', {json.dumps(save_json)});"
            )
            page.goto(BASE_URL, wait_until="networkidle")
            page.evaluate("() => document.fonts.ready")
            page.wait_for_timeout(1400)

            # Ensure no dev FPS badge appears in any screenshot
            page.evaluate(
                "() => { const el = document.getElementById('dev-fps-badge'); if (el) el.remove(); }"
            )

            # 1. Title screen (BATAGOR SLAYER)
            save_shot(page, "01_title_batagor_slayer.png")

            # 2. Liga Juragan modal (tapped from Title before navigating away)
            page.mouse.click(270, 754)
            page.wait_for_timeout(450)
            save_shot(page, "06_liga_juragan.png")

            # Close Liga Juragan modal -> back to Title
            page.mouse.click(270, 822)
            page.wait_for_timeout(350)

            # 3. Warung Shop (Blades tab showcasing all blades + interactive test pad)
            page.mouse.click(169, 688)
            page.wait_for_timeout(400)
            # Perform a small swipe on the blade test pad so a live trail glows
            page.mouse.move(110, 290)
            page.mouse.down()
            for step in range(1, 9):
                page.mouse.move(110 + step * 40, 290 - (step % 2) * 18)
                page.wait_for_timeout(14)
            page.mouse.up()
            page.wait_for_timeout(40)
            save_shot(page, "05_toko_warung.png")

            # 4. Tur Bandung Saga Map (Pure Opsi 4 Paspor Kuliner)
            page.evaluate("() => window.__batagorPreview.sagaMap(16)")
            page.wait_for_timeout(700)
            save_shot(page, "02_tur_bandung_saga_map.png")

            # 5. Live Action Slicing Wave (v1.4.0 snacks + Batagor Kuah + diagonal blade trail)
            page.evaluate("() => window.__batagorPreview.v140Live()")
            page.wait_for_timeout(560)
            page.mouse.move(95, 560)
            page.mouse.down()
            for step in range(1, 14):
                page.mouse.move(95 + step * 28, 560 - step * 19)
                page.wait_for_timeout(12)
            page.wait_for_timeout(15)
            save_shot(page, "03_aksi_iris_bandung.png")
            page.mouse.up()

            # 6. Gunung Batagor Plating Result Screen (180 slices + side sauce bowl + lime)
            page.evaluate("() => window.__batagorPreview.plating(180, false, 4)")
            page.wait_for_timeout(2900)
            save_shot(page, "04_gunung_batagor_plating.png")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    main()

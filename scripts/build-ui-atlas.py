#!/usr/bin/env python3
"""Build assets/ui/ui_atlas.png (512x256 RGBA, pngquant-compressed) from Nano Banana UI sheets.

Atlas layout (512x256):
  Row 0 (y=0, h=64)  — 8 HUD icons (64x64 cells):
    0: speaker_on
    1: speaker_off
    2: pause
    3: star_full
    4: star_empty
    5: heart_full
    6: heart_empty
    7: padlock
  Row 1 (y=64, h=64) — 8 Feature icons (64x64 cells):
    0: warung
    1: daily_clipboard
    2: trophy
    3: flame
    4: timer
    5: chest
    6: crown
    7: compass
  Row 2 (y=128, h=128) — Decorative UI strips:
    (0, 128, 512, 80): awning_strip (tiled scalloped terracotta & cream warung awning)
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from collections import deque
from pathlib import Path
from typing import List, Tuple

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
UI_DIR = ROOT / "assets" / "ui"
ART_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "8ccfe569-7658-46d8-91bf-cc17af5da500"
)

HUD_SHEET = ART_DIR / "ui_icons_hud_1798341089514.jpg"
FEAT_SHEET = ART_DIR / "ui_icons_features_1798341089721.jpg"
AWNING_SHEET = ART_DIR / "ui_awning_strip_1798341101981.jpg"
V180_SHEET = ART_DIR / "ui_icons_v180_1798503663637.jpg"

# Reuse keying helpers from process-assets.py via direct import
import sys

sys.path.insert(0, str(ROOT / "scripts"))
import importlib.util

_spec = importlib.util.spec_from_file_location("process_assets", ROOT / "scripts" / "process-assets.py")
assert _spec and _spec.loader
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

HUD_KEYS = [
    "speaker_on",
    "speaker_off",
    "pause",
    "star_full",
    "star_empty",
    "heart_full",
    "heart_empty",
    "padlock",
]

FEAT_KEYS = [
    "warung",
    "daily_clipboard",
    "trophy",
    "flame",
    "timer",
    "chest",
    "crown",
    "compass",
]

ROADMAP_KEYS = [
    "calendar_stamp",
    "ticket_cuti",
    "recipe_book",
    "share_card",
    "plate_atelier",
    "night_lantern",
    "festival_banner",
    "gerobak_wrench",
]


def extract_grid_cells(sheet_path: Path, cols: int = 4, rows: int = 2) -> List[Image.Image]:
    """Key out magenta background once, then split into cols x rows centered 64x64 cells."""
    raw = Image.open(sheet_path).convert("RGB")
    keyed, stats = pa.remove_magenta_bg(raw, clear_interior_holes=True)
    keyed = pa.scrub_magenta_remnants(keyed)
    w, h = keyed.size
    print(f"  [sheet] {sheet_path.name} ({w}x{h}) bg={stats['bg']} holes={stats['holes_cleared']}")

    cell_w = w / cols
    cell_h = h / rows
    cells: List[Image.Image] = []
    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * cell_w))
            y0 = int(round(r * cell_h))
            x1 = int(round((c + 1) * cell_w))
            y1 = int(round((r + 1) * cell_h))
            crop = keyed.crop((x0, y0, x1, y1))
            icon = pa.fit_centered(crop, 64, 64, inner_pad=4)
            cells.append(icon)
    return cells


def extract_awning_strip(sheet_path: Path, target_w: int = 512, target_h: int = 80) -> Image.Image:
    """Key out magenta background and crop tightly onto the scalloped awning strip."""
    raw = Image.open(sheet_path).convert("RGB")
    keyed, stats = pa.remove_magenta_bg(raw, clear_interior_holes=True)
    keyed = pa.scrub_magenta_remnants(keyed)
    print(f"  [awning] {sheet_path.name} ({keyed.size[0]}x{keyed.size[1]}) bg={stats['bg']}")

    alpha = keyed.split()[3].point(lambda a: 255 if a > 20 else 0)
    bbox = alpha.getbbox()
    if bbox is None:
        raise ValueError("Awning strip became fully transparent!")
    # Trim 4px off left/right edges so vertical sides end flush inside scalloped stripes
    l, t, r, b = bbox
    pad_trim = min(4, (r - l) // 40)
    cropped = keyed.crop((l + pad_trim, t, r - pad_trim, b))
    cw, ch = cropped.size
    scale = min((target_w) / cw, (target_h - 4) / ch)
    nw = target_w
    nh = max(1, min(target_h, round(ch * scale)))
    # Fit full width flush for clean edge-to-edge tiling across panels
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    strip = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    strip.paste(resized, (0, 2), resized)
    return strip


def verify_no_magenta_leaks(img: Image.Image) -> int:
    rgba = img.convert("RGBA")
    data = rgba.tobytes()
    leaks = 0
    for i in range(0, len(data), 4):
        r, g, b, a = data[i], data[i + 1], data[i + 2], data[i + 3]
        if a > 20 and (min(r, b) - g) > 28:
            leaks += 1
    return leaks


def main() -> None:
    UI_DIR.mkdir(parents=True, exist_ok=True)
    atlas = Image.new("RGBA", (512, 320), (0, 0, 0, 0))

    print("=== Building assets/ui/ui_atlas.png (512x320 RGBA) ===")
    hud_cells = extract_grid_cells(HUD_SHEET, 4, 2)
    for idx, icon in enumerate(hud_cells):
        atlas.paste(icon, (idx * 64, 0), icon)
        print(f"    HUD [{idx}] {HUD_KEYS[idx]:16s} -> ({idx * 64}, 0, 64, 64)")

    feat_cells = extract_grid_cells(FEAT_SHEET, 4, 2)
    for idx, icon in enumerate(feat_cells):
        atlas.paste(icon, (idx * 64, 64), icon)
        print(f"    FEAT[{idx}] {FEAT_KEYS[idx]:16s} -> ({idx * 64}, 64, 64, 64)")

    awning = extract_awning_strip(AWNING_SHEET, 512, 80)
    atlas.paste(awning, (0, 128), awning)
    print("    STRIP    awning_strip     -> (0, 128, 512, 80)")

    # Row 3 (y=256, 48px safety gutter from awning_strip bottom at y=208)
    roadmap_cells = extract_grid_cells(V180_SHEET, 4, 2)
    for idx, icon in enumerate(roadmap_cells):
        atlas.paste(icon, (idx * 64, 256), icon)
        print(f"    V180[{idx}] {ROADMAP_KEYS[idx]:16s} -> ({idx * 64}, 256, 64, 64)")

    leaks = verify_no_magenta_leaks(atlas)
    assert leaks == 0, f"Found {leaks} magenta leak pixels in ui_atlas.png!"

    out_path = UI_DIR / "ui_atlas.png"
    pa.save_quantized_png(atlas, out_path)
    sz = out_path.stat().st_size
    print(f"  SAVED {out_path} ({atlas.size[0]}x{atlas.size[1]}, {sz / 1024:.1f} KB, 0 magenta leaks)")


if __name__ == "__main__":
    main()

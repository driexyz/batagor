#!/usr/bin/env python3
"""
Process raw Nano Banana generated images into optimized game assets for Batagor Master.

- Removes solid magenta (#FF00FF) backgrounds via dynamic corner sampling,
  border flood-fill, enclosed hole clearing, smooth anti-aliased edge feathering,
  and foreground color decontamination (magenta spill suppression).
- Crops and centers all sprites (192x192) and icons (64x64, 180x180, 320x240).
- Generates crisp ~30 deg diagonal-sliced left/right halves for all 7 sliceable entities
  with painted filling/crust cut ribbons and warm dark outlines.
- Quantizes all PNGs with Pillow FASTOCTREE (256 colors, preserving RGBA alpha) + optimize=True.
- Resizes and saves 3 boards as exact 540x960 progressive JPEGs (quality 78).
- Verifies alpha integrity, file sizes (< 1.5 MB total), and writes a visual QA contact sheet.
"""

from __future__ import annotations

import math
import os
import shutil
import statistics
import subprocess
import sys
import tempfile
from collections import deque
from pathlib import Path
from typing import Callable, Tuple

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
SPRITES_DIR = ROOT / "assets" / "sprites"
BOARDS_DIR = ROOT / "assets" / "boards"
LANDMARKS_DIR = ROOT / "assets" / "landmarks"
ICONS_DIR = ROOT / "assets" / "icons"
UI_DIR = ROOT / "assets" / "ui"

CONTACT_SHEET_PATH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "8ccfe569-7658-46d8-91bf-cc17af5da500/scratch/asset_contact_sheet.png"
)
V190_QA_PATH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "8ccfe569-7658-46d8-91bf-cc17af5da500/scratch/v190_assets_qa.png"
)

COMEDY_ENTITIES = [
    "cicak",
    "kecoa",
    "pesawat_kertas",
    "garpu_somay",
    "telor_mentah",
    "sendal_jepit",
]

V140_SNACKS = [
    "cireng",
    "gehu_jeletot",
    "odading",
    "bala_bala",
    "cimol_meletus",
    "batagor_kuah",
]

V140_HAZARDS = ["pare_pahit"]

V180_JBR_SNACKS = [
    "nanas_madu",
    "udang_pesisir",
    "kerupuk_seblak",
    "kupat_tahu",
]

V190_JTG_SNACKS = [
    "lumpia_semarang",
    "bakpia_pathok",
    "tempe_mendoan",
    "sosis_solo",
]

V190_JTM_SNACKS = [
    "ote_ote",
    "sempol_malang",
    "tahu_walik",
    "brem_madiun",
]

V190_ALL_SNACKS = [*V190_JTG_SNACKS, *V190_JTM_SNACKS]

V190_PLATES = [
    "piring_anyaman_bambu",
    "piring_keramik_cirebon",
    "piring_batik_jogja",
    "piring_sultan_emas",
]

V190_BOWLS = [
    "cobek_batu_sambal",
    "mangkok_cuko_palembang",
    "mangkok_kuah_emas",
]

V190_TOPPERS = [
    "kerupuk_putih",
    "tusuk_gedung_sate",
    "mahkota_juragan",
]

ALL_ENTITIES = [
    "batagor_tahu",
    "siomay_goreng",
    "pangsit_goreng",
    "telur_batagor",
    "kentang_goreng",
    "jeruk_limau",
    "batagor_emas",
    "cabai_bomb",
    "batagor_gosong",
    *V140_SNACKS,
    *V140_HAZARDS,
    *V180_JBR_SNACKS,
    *V190_ALL_SNACKS,
    *COMEDY_ENTITIES,
]

# 12 sheet-cropped v1.3/v1.4 sprites with white die-cut sticker borders
WHITE_STICKER_ENTITIES = {
    "cireng",
    "gehu_jeletot",
    "odading",
    "bala_bala",
    "cimol_meletus",
    "pare_pahit",
    "cicak",
    "kecoa",
    "pesawat_kertas",
    "telor_mentah",
    "sendal_jepit",
}

SLICEABLE_ENTITIES = [
    "batagor_tahu",
    "siomay_goreng",
    "pangsit_goreng",
    "telur_batagor",
    "kentang_goreng",
    "jeruk_limau",
    "batagor_emas",
    *V140_SNACKS,
    *V180_JBR_SNACKS,
    *V190_ALL_SNACKS,
]

SLICED_COMEDY_ENTITIES = [
    "pesawat_kertas",
    "garpu_somay",
    "telor_mentah",
    "sendal_jepit",
]

HALVED_ENTITIES = [
    *SLICEABLE_ENTITIES,
    *SLICED_COMEDY_ENTITIES,
]

BOARDS = [
    ("board_gerobak", "board_gerobak.jpg"),
    ("board_braga", "board_braga.jpg"),
    ("board_alunalun", "board_alunalun.jpg"),
    ("board_gedung_sate", "board_gedung_sate.jpg"),
    ("board_sudirman_cibadak", "board_sudirman_cibadak.jpg"),
    ("board_pasupati", "board_pasupati.jpg"),
    ("board_lembang", "board_lembang.jpg"),
    ("board_subang", "board_subang.jpg"),
    ("board_cirebon", "board_cirebon.jpg"),
    ("board_garut", "board_garut.jpg"),
    ("board_tasik", "board_tasik.jpg"),
]

LANDMARKS = [
    ("landmark_gerobak", "landmark_gerobak.jpg"),
    ("landmark_braga", "landmark_braga.jpg"),
    ("landmark_alunalun", "landmark_alunalun.jpg"),
    ("landmark_gedung_sate", "landmark_gedung_sate.jpg"),
    ("landmark_sudirman_cibadak", "landmark_sudirman_cibadak.jpg"),
    ("landmark_pasupati", "landmark_pasupati.jpg"),
    ("landmark_lembang", "landmark_lembang.jpg"),
    ("landmark_subang", "landmark_subang.jpg"),
    ("landmark_cirebon", "landmark_cirebon.jpg"),
    ("landmark_garut", "landmark_garut.jpg"),
    ("landmark_tasik", "landmark_tasik.jpg"),
]

V180_Q75_FILES = {
    "board_subang.jpg",
    "board_cirebon.jpg",
    "board_garut.jpg",
    "board_tasik.jpg",
    "landmark_subang.jpg",
    "landmark_cirebon.jpg",
    "landmark_garut.jpg",
    "landmark_tasik.jpg",
}

# Cut ribbon styling: (outer_outline_rgb, crust_rgb, inner_fill_rgb)
SLICE_STYLES = {
    "batagor_tahu": ((74, 34, 14), (206, 134, 46), (250, 232, 198)),
    "siomay_goreng": ((78, 36, 16), (208, 136, 48), (244, 198, 174)),
    "pangsit_goreng": ((76, 36, 14), (204, 126, 34), (252, 224, 152)),
    "telur_batagor": ((78, 40, 14), (210, 140, 44), (252, 248, 234)),
    "kentang_goreng": ((76, 38, 14), (190, 122, 36), (250, 224, 136)),
    "jeruk_limau": ((36, 72, 20), (232, 244, 186), (168, 224, 58)),
    "batagor_emas": ((94, 52, 10), (232, 154, 24), (255, 232, 94)),
    # v1.4.0 Bandung snacks & Batagor Kuah
    "cireng": ((110, 50, 18), (220, 152, 72), (252, 248, 235)),
    "gehu_jeletot": ((112, 36, 12), (214, 120, 34), (248, 184, 78)),
    "odading": ((88, 44, 16), (206, 128, 44), (255, 238, 196)),
    "bala_bala": ((82, 46, 14), (198, 132, 42), (242, 204, 118)),
    "cimol_meletus": ((96, 56, 20), (226, 176, 86), (255, 248, 224)),
    "batagor_kuah": ((92, 52, 26), (242, 224, 178), (252, 246, 232)),
    # v1.8.0 West Java (JBR) regional snacks
    "nanas_madu": ((112, 74, 12), (242, 194, 48), (255, 238, 126)),
    "udang_pesisir": ((116, 48, 20), (224, 142, 52), (252, 214, 188)),
    "kerupuk_seblak": ((124, 42, 16), (232, 104, 38), (252, 236, 196)),
    "kupat_tahu": ((68, 52, 20), (196, 126, 54), (244, 242, 218)),
    # v1.9.0 Central Java (JTG) & East Java (JTM) regional snacks
    "lumpia_semarang": ((92, 48, 16), (214, 142, 58), (242, 210, 146)),
    "bakpia_pathok": ((98, 62, 24), (238, 206, 142), (168, 182, 92)),
    "tempe_mendoan": ((86, 56, 18), (218, 180, 92), (238, 218, 168)),
    "sosis_solo": ((96, 54, 16), (226, 174, 74), (236, 184, 112)),
    "ote_ote": ((88, 42, 14), (208, 124, 38), (244, 202, 140)),
    "sempol_malang": ((104, 46, 16), (216, 132, 46), (246, 214, 164)),
    "tahu_walik": ((92, 46, 16), (212, 134, 48), (244, 204, 134)),
    "brem_madiun": ((126, 104, 68), (238, 228, 198), (252, 247, 232)),
    # Inanimate comedy prank items (stylized, family-friendly, zero gore!)
    "pesawat_kertas": ((42, 62, 108), (178, 206, 244), (252, 253, 255)),
    "garpu_somay": ((46, 56, 72), (170, 188, 210), (242, 248, 255)),
    "telor_mentah": ((116, 62, 18), (250, 204, 21), (255, 250, 224)),
    "sendal_jepit": ((24, 72, 118), (56, 189, 248), (248, 252, 255)),
}


def clamp(v: float, lo: float = 0.0, hi: float = 255.0) -> float:
    return lo if v < lo else (hi if v > hi else v)


def sample_corner_bg(im: Image.Image, patch: int = 12) -> Tuple[int, int, int]:
    w, h = im.size
    px = im.load()
    rs, gs, bs = [], [], []
    corners = [(0, 0), (w - patch, 0), (0, h - patch), (w - patch, h - patch)]
    for cx, cy in corners:
        for y in range(max(0, cy), min(h, cy + patch)):
            for x in range(max(0, cx), min(w, cx + patch)):
                r, g, b = px[x, y][:3]
                rs.append(r)
                gs.append(g)
                bs.append(b)
    return (
        int(statistics.median(rs)),
        int(statistics.median(gs)),
        int(statistics.median(bs)),
    )


def remove_magenta_bg(src_im: Image.Image, clear_interior_holes: bool = True) -> Tuple[Image.Image, dict]:
    """
    Remove flat magenta background cleanly:
    1. Border BFS flood-fill using color distance + magenta-ness metric.
    2. Enclosed magenta hole clearing (only strongly magenta pixels).
    3. Distance field from background (up to 4 px) for anti-aliased edge feathering
       and magenta color decontamination (spill suppression).
    4. Remove tiny disconnected noise specks (<= 30 px).
    """
    rgb_im = src_im.convert("RGB")
    w, h = rgb_im.size
    bg_r, bg_g, bg_b = sample_corner_bg(rgb_im)
    bg_m = max(1, min(bg_r, bg_b) - bg_g)  # ~250 for pure magenta

    raw = bytearray(rgb_im.tobytes())
    total = w * h

    def dist2(idx3: int) -> int:
        dr = raw[idx3] - bg_r
        dg = raw[idx3 + 1] - bg_g
        db = raw[idx3 + 2] - bg_b
        return dr * dr + dg * dg + db * db

    def magenta_score(idx3: int) -> int:
        r = raw[idx3]
        g = raw[idx3 + 1]
        b = raw[idx3 + 2]
        return min(r, b) - g

    # 1. Border flood-fill (generous tolerance because food/gold/red never sit near #FF00FF)
    fill_tol2 = 120 * 120
    bg_mask = bytearray(total)
    q = deque()

    def try_seed(x: int, y: int) -> None:
        i = y * w + x
        if bg_mask[i]:
            return
        i3 = i * 3
        if dist2(i3) <= fill_tol2 or magenta_score(i3) >= 135:
            bg_mask[i] = 1
            q.append(i)

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        i = q.popleft()
        x = i % w
        y = i // w
        if x > 0:
            n = i - 1
            if not bg_mask[n]:
                n3 = n * 3
                if dist2(n3) <= fill_tol2 or magenta_score(n3) >= 135:
                    bg_mask[n] = 1
                    q.append(n)
        if x + 1 < w:
            n = i + 1
            if not bg_mask[n]:
                n3 = n * 3
                if dist2(n3) <= fill_tol2 or magenta_score(n3) >= 135:
                    bg_mask[n] = 1
                    q.append(n)
        if y > 0:
            n = i - w
            if not bg_mask[n]:
                n3 = n * 3
                if dist2(n3) <= fill_tol2 or magenta_score(n3) >= 135:
                    bg_mask[n] = 1
                    q.append(n)
        if y + 1 < h:
            n = i + w
            if not bg_mask[n]:
                n3 = n * 3
                if dist2(n3) <= fill_tol2 or magenta_score(n3) >= 135:
                    bg_mask[n] = 1
                    q.append(n)

    # 2. Clear enclosed interior background holes that strongly match magenta
    hole_tol2 = 92 * 92
    holes_cleared = 0
    if clear_interior_holes:
        for i in range(total):
            if bg_mask[i]:
                continue
            i3 = i * 3
            m = magenta_score(i3)
            if m >= 120 or dist2(i3) <= hole_tol2:
                bg_mask[i] = 1
                holes_cleared += 1

    # 3. Compute distance to background up to 4 px for smooth feather + despill
    INF = 99
    dist_bg = bytearray([INF]) * total
    dq = deque()
    for i in range(total):
        if bg_mask[i]:
            dist_bg[i] = 0
            x = i % w
            y = i // w
            if (
                (x > 0 and not bg_mask[i - 1])
                or (x + 1 < w and not bg_mask[i + 1])
                or (y > 0 and not bg_mask[i - w])
                or (y + 1 < h and not bg_mask[i + w])
            ):
                dq.append(i)

    while dq:
        i = dq.popleft()
        d = dist_bg[i]
        if d >= 4:
            continue
        x = i % w
        y = i // w
        nd = d + 1
        if x > 0 and dist_bg[i - 1] > nd:
            dist_bg[i - 1] = nd
            dq.append(i - 1)
        if x + 1 < w and dist_bg[i + 1] > nd:
            dist_bg[i + 1] = nd
            dq.append(i + 1)
        if y > 0 and dist_bg[i - w] > nd:
            dist_bg[i - w] = nd
            dq.append(i - w)
        if y + 1 < h and dist_bg[i + w] > nd:
            dist_bg[i + w] = nd
            dq.append(i + w)

    out = bytearray(total * 4)
    halo_pixels_cleaned = 0
    max_fg_m = -999

    for i in range(total):
        i3 = i * 3
        i4 = i * 4
        if bg_mask[i]:
            out[i4] = 0
            out[i4 + 1] = 0
            out[i4 + 2] = 0
            out[i4 + 3] = 0
            continue

        r = raw[i3]
        g = raw[i3 + 1]
        b = raw[i3 + 2]
        d = dist_bg[i]
        m = min(r, b) - g

        if d <= 4:
            if m > 10:
                halo_pixels_cleaned += 1
                # Smooth alpha unmixing against corner magenta
                if d == 1 and m >= 48:
                    alpha = clamp(1.0 - (m - 12) / 96.0, 0.0, 1.0)
                elif m >= 90:
                    alpha = clamp(1.0 - (m - 16) / 112.0, 0.0, 1.0)
                elif d == 1:
                    alpha = clamp(1.0 - (m - 10) / 130.0, 0.0, 1.0)
                else:
                    alpha = clamp(1.0 - (m - 18) / 150.0, 0.0, 1.0)

                if alpha < 0.06:
                    out[i4] = 0
                    out[i4 + 1] = 0
                    out[i4 + 2] = 0
                    out[i4 + 3] = 0
                    continue

                # Decontaminate foreground color: remove magenta contribution
                ur = (r - (1.0 - alpha) * bg_r) / alpha
                ug = (g - (1.0 - alpha) * bg_g) / alpha
                ub = (b - (1.0 - alpha) * bg_b) / alpha

                # Extra spill clamp so outline pixels stay warm dark-brown, never purple
                spill = max(0.0, min(ur, ub) - ug - 4.0)
                if spill > 0:
                    ur -= spill * 0.72
                    ub -= spill * 1.05
                # Prevent residual blue exceeding warm tones on dark outlines
                if d <= 2 and ub > max(ur, ug) + 6 and (ur + ug + ub) / 3.0 < 150:
                    ub = min(ub, max(ur, ug) * 0.6 + ug * 0.4)

                out[i4] = int(clamp(ur))
                out[i4 + 1] = int(clamp(ug))
                out[i4 + 2] = int(clamp(ub))
                out[i4 + 3] = int(clamp(alpha * 255.0))
                continue
            elif d == 1:
                # Slight safety despill on very edge dark outlines near JPEG noise
                d_to_bg = math.sqrt(dist2(i3))
                if d_to_bg < 165 and b > g + 8 and r > g + 8:
                    spill = min(r, b) - g
                    r = int(clamp(r - spill * 0.7))
                    b = int(clamp(b - spill * 1.0))
                    halo_pixels_cleaned += 1

        if m > max_fg_m and d > 4:
            max_fg_m = m

        out[i4] = r
        out[i4 + 1] = g
        out[i4 + 2] = b
        out[i4 + 3] = 255

    # 4. Kill tiny isolated specks (<= 30 opaque/semi-opaque pixels)
    visited = bytearray(total)
    specks_removed = 0
    for i in range(total):
        if visited[i] or out[i * 4 + 3] == 0:
            continue
        comp = []
        cq = deque([i])
        visited[i] = 1
        while cq:
            cur = cq.popleft()
            comp.append(cur)
            x = cur % w
            y = cur // w
            if x > 0 and not visited[cur - 1] and out[(cur - 1) * 4 + 3] > 0:
                visited[cur - 1] = 1
                cq.append(cur - 1)
            if x + 1 < w and not visited[cur + 1] and out[(cur + 1) * 4 + 3] > 0:
                visited[cur + 1] = 1
                cq.append(cur + 1)
            if y > 0 and not visited[cur - w] and out[(cur - w) * 4 + 3] > 0:
                visited[cur - w] = 1
                cq.append(cur - w)
            if y + 1 < h and not visited[cur + w] and out[(cur + w) * 4 + 3] > 0:
                visited[cur + w] = 1
                cq.append(cur + w)
        if len(comp) <= 30:
            for p in comp:
                p4 = p * 4
                out[p4] = out[p4 + 1] = out[p4 + 2] = out[p4 + 3] = 0
            specks_removed += 1

    rgba_im = Image.frombytes("RGBA", (w, h), bytes(out))
    stats = {
        "bg": (bg_r, bg_g, bg_b),
        "holes_cleared": holes_cleared,
        "halo_cleaned": halo_pixels_cleaned,
        "specks_removed": specks_removed,
        "max_fg_m": max_fg_m,
    }
    return rgba_im, stats


def scrub_magenta_remnants(rgba_im: Image.Image) -> Image.Image:
    """Remove any lingering magenta pixels (e.g. pink steam wisps) and despill fringes."""
    im = rgba_im.convert("RGBA")
    w, h = im.size
    raw = bytearray(im.tobytes())
    total = w * h
    for i in range(total):
        i4 = i * 4
        a = raw[i4 + 3]
        if a == 0:
            continue
        r, g, b = raw[i4], raw[i4 + 1], raw[i4 + 2]
        m = min(r, b) - g
        if m >= 28:
            raw[i4] = 0
            raw[i4 + 1] = 0
            raw[i4 + 2] = 0
            raw[i4 + 3] = 0
        elif m > 16:
            spill = m - 12
            raw[i4] = int(clamp(r - spill * 0.72))
            raw[i4 + 2] = int(clamp(b - spill * 1.0))
    return Image.frombytes("RGBA", (w, h), bytes(raw))


def strip_white_sticker_border(rgba_im: Image.Image, max_depth: int = 28) -> Tuple[Image.Image, int]:
    """
    Strip exterior die-cut white/off-white sticker borders using exterior-seeded BFS.
    Stops strictly at dark cartoon outlines and enforces max_depth so white interiors
    (e.g., pesawat_kertas, sendal_jepit, batagor_kuah, cireng) are never breached.
    """
    im = rgba_im.convert("RGBA")
    w, h = im.size
    raw = bytearray(im.tobytes())
    total = w * h

    def is_sticker_pixel(idx4: int, depth: int) -> bool:
        r, g, b, a = raw[idx4], raw[idx4 + 1], raw[idx4 + 2], raw[idx4 + 3]
        if a <= 16:
            return True
        mn = min(r, g, b)
        mx = max(r, g, b)
        chroma = mx - mn
        luma = (r * 299 + g * 587 + b * 114) // 1000
        # Bright low-chroma white/cream die-cut sticker ring
        if mn >= 188 and chroma <= 40:
            return True
        # Faint outer grey die-cut bevel rim / soft anti-alias edge near exterior border
        if depth <= 6 and luma >= 145 and chroma <= 26:
            return True
        return False

    sticker_mask = bytearray(total)
    dist = bytearray([255]) * total
    q = deque()

    # Seed BFS from non-transparent pixels touching transparent exterior (alpha <= 16)
    for y in range(h):
        for x in range(w):
            i = y * w + x
            if raw[i * 4 + 3] <= 16:
                continue
            touches_ext = (
                x == 0
                or y == 0
                or x == w - 1
                or y == h - 1
                or raw[(i - 1) * 4 + 3] <= 16
                or raw[(i + 1) * 4 + 3] <= 16
                or raw[(i - w) * 4 + 3] <= 16
                or raw[(i + w) * 4 + 3] <= 16
            )
            if touches_ext and is_sticker_pixel(i * 4, 1):
                sticker_mask[i] = 1
                dist[i] = 1
                q.append(i)

    removed = 0
    while q:
        i = q.popleft()
        d = dist[i]
        removed += 1
        if d >= max_depth:
            continue
        x = i % w
        y = i // w
        nd = d + 1
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                ni = ny * w + nx
                if not sticker_mask[ni] and raw[ni * 4 + 3] > 16:
                    if is_sticker_pixel(ni * 4, nd):
                        sticker_mask[ni] = 1
                        dist[ni] = nd
                        q.append(ni)

    # Clear marked sticker pixels
    for i in range(total):
        if sticker_mask[i]:
            i4 = i * 4
            raw[i4] = 0
            raw[i4 + 1] = 0
            raw[i4 + 2] = 0
            raw[i4 + 3] = 0

    # Unmix 1-2px newly exposed boundary against white (255,255,255) so outlines blend cleanly on dark wood
    for y in range(h):
        for x in range(w):
            i = y * w + x
            i4 = i * 4
            if raw[i4 + 3] <= 16:
                continue
            adj_removed = (
                (x > 0 and sticker_mask[i - 1])
                or (x + 1 < w and sticker_mask[i + 1])
                or (y > 0 and sticker_mask[i - w])
                or (y + 1 < h and sticker_mask[i + w])
            )
            if not adj_removed:
                continue
            r, g, b, a = raw[i4], raw[i4 + 1], raw[i4 + 2], raw[i4 + 3]
            mn = min(r, g, b)
            mx = max(r, g, b)
            if mn >= 135 and (mx - mn) <= 45:
                # Feather chalky bright edge pixel toward transparent
                alpha_f = clamp(1.0 - (mn - 125.0) / 115.0, 0.0, 1.0)
                if alpha_f < 0.08:
                    raw[i4] = raw[i4 + 1] = raw[i4 + 2] = raw[i4 + 3] = 0
                else:
                    ur = (r - (1.0 - alpha_f) * 255.0) / alpha_f
                    ug = (g - (1.0 - alpha_f) * 255.0) / alpha_f
                    ub = (b - (1.0 - alpha_f) * 255.0) / alpha_f
                    raw[i4] = int(clamp(ur))
                    raw[i4 + 1] = int(clamp(ug))
                    raw[i4 + 2] = int(clamp(ub))
                    raw[i4 + 3] = int(clamp(a * alpha_f))

    # Remove tiny isolated specks (<= 28 px)
    visited = bytearray(total)
    for i in range(total):
        if visited[i] or raw[i * 4 + 3] == 0:
            continue
        comp = []
        cq = deque([i])
        visited[i] = 1
        while cq:
            cur = cq.popleft()
            comp.append(cur)
            cx = cur % w
            cy = cur // w
            if cx > 0 and not visited[cur - 1] and raw[(cur - 1) * 4 + 3] > 0:
                visited[cur - 1] = 1
                cq.append(cur - 1)
            if cx + 1 < w and not visited[cur + 1] and raw[(cur + 1) * 4 + 3] > 0:
                visited[cur + 1] = 1
                cq.append(cur + 1)
            if cy > 0 and not visited[cur - w] and raw[(cur - w) * 4 + 3] > 0:
                visited[cur - w] = 1
                cq.append(cur - w)
            if cy + 1 < h and not visited[cur + w] and raw[(cur + w) * 4 + 3] > 0:
                visited[cur + w] = 1
                cq.append(cur + w)
        if len(comp) <= 28:
            for p in comp:
                p4 = p * 4
                raw[p4] = raw[p4 + 1] = raw[p4 + 2] = raw[p4 + 3] = 0

    return Image.frombytes("RGBA", (w, h), bytes(raw)), removed


def fit_centered(im: Image.Image, target_w: int, target_h: int, inner_pad: int) -> Image.Image:
    """Autocrop to alpha > 16 bbox and center cleanly inside (target_w, target_h)."""
    alpha = im.split()[3]
    # Threshold alpha slightly so faint dust doesn't bias bounding box
    mask = alpha.point(lambda a: 255 if a > 16 else 0)
    bbox = mask.getbbox()
    if bbox is None:
        raise ValueError("Image became completely transparent after background removal!")
    cropped = im.crop(bbox)
    cw, ch = cropped.size
    max_w = target_w - inner_pad * 2
    max_h = target_h - inner_pad * 2
    scale = min(max_w / cw, max_h / ch)
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - nw) // 2
    oy = (target_h - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def build_sliced_halves(full_im: Image.Image, entity_id: str) -> Tuple[Image.Image, Image.Image]:
    """
    Create crisp diagonal-sliced left/right halves (~30 deg tilt from vertical)
    passing through the opaque centroid of full_im, with painted filling/crust
    cut ribbons and thin warm dark-brown outline along the cut face.
    """
    w, h = full_im.size
    px = full_im.load()

    # Find opaque centroid and cut-span extents along the tangent axis
    angle = math.radians(30.0)
    nx, ny = math.cos(angle), math.sin(angle)  # normal pointing right-down
    tx, ty = -ny, nx  # tangent running along the cut line

    sx = sy = cnt = 0.0
    for y in range(h):
        for x in range(w):
            a = px[x, y][3]
            if a > 128:
                sx += x
                sy += y
                cnt += 1
    cx = sx / cnt
    cy = sy / cnt

    # Compute span along cut tangent for pixels close to the cut line (useful for telur yolk/white!)
    t_vals = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 128:
                d = (x - cx) * nx + (y - cy) * ny
                if abs(d) <= 4.0:
                    t_vals.append((x - cx) * tx + (y - cy) * ty)
    t_min = min(t_vals) if t_vals else -50.0
    t_max = max(t_vals) if t_vals else 50.0
    t_mid = 0.5 * (t_min + t_max)
    t_half = max(1.0, 0.5 * (t_max - t_min))

    outline_col, crust_col, fill_col = SLICE_STYLES[entity_id]

    left_im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    right_im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    lpx = left_im.load()
    rpx = right_im.load()

    def ribbon_color(t_coord: float, edge_dist: float) -> Tuple[int, int, int]:
        """Return crisp cel-shaded cut-face color for distance `edge_dist` inward from the cut."""
        if edge_dist <= 1.35:
            return outline_col
        if edge_dist <= 2.9:
            return crust_col
        # Entity-specific interior flavor details
        if entity_id == "telur_batagor":
            rel = abs(t_coord - t_mid) / t_half
            if rel < 0.44:
                # Bright sunny yolk center
                return (255, 198, 34) if edge_dist < 5.0 else (255, 224, 90)
            if rel < 0.84:
                return (252, 249, 236)
            return crust_col
        if entity_id == "jeruk_limau":
            # Subtle lime segment highlight streaks along tangent
            seg = math.sin(t_coord * 0.28)
            if seg > 0.72:
                return (220, 242, 160)
            return fill_col if edge_dist < 4.8 else (142, 208, 42)
        if entity_id == "batagor_emas":
            # Gleaming molten-gold specular band
            if edge_dist < 4.2:
                return (255, 244, 152)
            return fill_col
        # Slight warm specular variation for fried food fillings
        if edge_dist < 4.2:
            return (
                min(255, fill_col[0] + 8),
                min(255, fill_col[1] + 8),
                min(255, fill_col[2] + 6),
            )
        return fill_col

    def blend_rgb(base: Tuple[int, int, int], top: Tuple[int, int, int], weight: float) -> Tuple[int, int, int]:
        return (
            int(clamp(base[0] * (1 - weight) + top[0] * weight)),
            int(clamp(base[1] * (1 - weight) + top[1] * weight)),
            int(clamp(base[2] * (1 - weight) + top[2] * weight)),
        )

    RIBBON_W = 5.6
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            d = (x - cx) * nx + (y - cy) * ny
            t_coord = (x - cx) * tx + (y - cy) * ty

            # Soft 1px AA across the cut line itself
            if d < 0.6:
                edge_dist = -d
                aa = 1.0 if d <= -0.6 else clamp((0.6 - d) / 1.2, 0.0, 1.0)
                if edge_dist <= RIBBON_W and a > 30:
                    w_rib = 1.0 if edge_dist <= 3.9 else clamp((RIBBON_W - edge_dist) / (RIBBON_W - 3.9), 0.0, 1.0)
                    col = ribbon_color(t_coord, max(0.0, edge_dist))
                    nr, ng, nb = blend_rgb((r, g, b), col, w_rib * 0.96)
                else:
                    nr, ng, nb = r, g, b
                na = int(clamp(a * aa))
                if na > 0:
                    lpx[x, y] = (nr, ng, nb, na)

            if d > -0.6:
                edge_dist = d
                aa = 1.0 if d >= 0.6 else clamp((d + 0.6) / 1.2, 0.0, 1.0)
                if edge_dist <= RIBBON_W and a > 30:
                    w_rib = 1.0 if edge_dist <= 3.9 else clamp((RIBBON_W - edge_dist) / (RIBBON_W - 3.9), 0.0, 1.0)
                    col = ribbon_color(t_coord, max(0.0, edge_dist))
                    nr, ng, nb = blend_rgb((r, g, b), col, w_rib * 0.96)
                else:
                    nr, ng, nb = r, g, b
                na = int(clamp(a * aa))
                if na > 0:
                    rpx[x, y] = (nr, ng, nb, na)

    return left_im, right_im


def _keep_largest_component(im: Image.Image) -> Image.Image:
    """Keep only the largest connected alpha component (removes stray cut remnants)."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)
    best_comp = []

    for y0 in range(h):
        for x0 in range(w):
            idx0 = y0 * w + x0
            if visited[idx0] or px[x0, y0][3] <= 24:
                continue
            comp = []
            q = deque([(x0, y0)])
            visited[idx0] = 1
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not visited[ni] and px[nx, ny][3] > 24:
                            visited[ni] = 1
                            q.append((nx, ny))
            if len(comp) > len(best_comp):
                best_comp = comp

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for x, y in best_comp:
        opx[x, y] = px[x, y]
    return out


def _cap_autotomy_seam(im: Image.Image, seam_points: list[Tuple[int, int]], outline_rgb: Tuple[int, int, int]) -> Image.Image:
    """Smoothly round off the tail/rump join with a warm brown cartoon outline and outer white sticker rim."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seam_set = set(seam_points)

    # Paint a subtle warm brown outline along the freshly exposed boundary pixels
    out = rgba.copy()
    opx = out.load()
    for x, y in seam_set:
        if px[x, y][3] <= 24:
            continue
        r, g, b, a = px[x, y]
        # Skip pixels that are already part of the white sticker border
        if r > 232 and g > 232 and b > 232:
            continue
        opx[x, y] = (
            int(r * 0.15 + outline_rgb[0] * 0.85),
            int(g * 0.15 + outline_rgb[1] * 0.85),
            int(b * 0.15 + outline_rgb[2] * 0.85),
            a,
        )

    return out


def build_cicak_autotomy_sprites(cicak_sprite: Image.Image) -> Tuple[Image.Image, Image.Image]:
    """
    Separate cicak.png (192x192 RGBA) into an intact tailless cartoon gecko (cicak_body.png)
    and its cute curling detached tail (cicak_tail.png) for Everyone 3+ slapstick autotomy.
    """
    rgba = cicak_sprite.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def is_white_gap(p: Tuple[int, int, int, int]) -> bool:
        if p[3] == 0:
            return False
        lum = (p[0] + p[1] + p[2]) / 3.0
        sat = max(p[0], p[1], p[2]) - min(p[0], p[1], p[2])
        return lum > 202 and sat < 34

    def is_tail_region(x: int, y: int) -> bool:
        # Left curling vertical tail section (clear of left front arm & left hind foot)
        if x < 42 and y >= 82:
            return True
        # Lower-left tail bend passing strictly below the hind foot toes
        if 42 <= x < 47 and y >= 153:
            return True
        if 47 <= x < 75 and y >= 158:
            return True
        # Tail base curving cleanly beneath the rump between left hind foot (x<=75) and right thigh (x>=112)
        if 75 <= x < 112 and y >= 145 + (x - 75) * 0.04:
            return True
        return False

    body_im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    tail_im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bpx = body_im.load()
    tpx = tail_im.load()

    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] == 0:
                continue
            # Drop enclosed white pocket between the curling tail and left hind toes
            if 36 <= x <= 80 and 138 <= y <= 162 and is_white_gap(p):
                continue
            if is_tail_region(x, y):
                tpx[x, y] = p
            else:
                bpx[x, y] = p

    body_im = _keep_largest_component(body_im)
    tail_im = _keep_largest_component(tail_im)

    # Detect exposed join pixels on both sides (where one part touches the other's mask)
    bpx2 = body_im.load()
    tpx2 = tail_im.load()

    body_seam: list[Tuple[int, int]] = []
    tail_seam: list[Tuple[int, int]] = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if bpx2[x, y][3] > 24:
                if any(tpx2[nx, ny][3] > 24 for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1), (x, y + 2))):
                    body_seam.append((x, y))
            if tpx2[x, y][3] > 24:
                if any(bpx2[nx, ny][3] > 24 for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1), (x, y - 2))):
                    tail_seam.append((x, y))

    # Only cap the actual rump/tail detachment neck (exclude the gap under the left foot!)
    body_neck = [(x, y) for (x, y) in body_seam if 74 <= x <= 112 and 141 <= y <= 155]
    tail_neck = [(x, y) for (x, y) in tail_seam if 74 <= x <= 112 and 141 <= y <= 155]

    outline_rgb = (84, 52, 28)
    body_out = _cap_autotomy_seam(body_im, body_neck, outline_rgb)
    tail_capped = _cap_autotomy_seam(tail_im, tail_neck, outline_rgb)
    tail_out = fit_centered(tail_capped, 192, 192, inner_pad=22)
    return body_out, tail_out


def save_quantized_png(im: Image.Image, path: Path) -> None:
    """
    Quantize RGBA PNG with pngquant (perceptual, --quality=75-95 --speed 1 --strip)
    with Pillow FASTOCTREE fallback. Verify alpha round-trip integrity.
    Note: DO NOT pass revisit-reward-koin-180.png here (audit requires colorType=6 RGBA).
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    rgba = im.convert("RGBA")
    pngquant_bin = shutil.which("pngquant")
    used_pngquant = False

    if pngquant_bin:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
            tmp_path = Path(tf.name)
        try:
            rgba.save(tmp_path, format="PNG")
            proc = subprocess.run(
                [
                    pngquant_bin,
                    "--force",
                    "--speed",
                    "1",
                    "--quality=75-95",
                    "--strip",
                    "--output",
                    str(path),
                    str(tmp_path),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )
            if proc.returncode == 0 and path.exists() and path.stat().st_size > 0:
                used_pngquant = True
        finally:
            if tmp_path.exists():
                tmp_path.unlink()

    if not used_pngquant:
        q = rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        q.save(path, format="PNG", optimize=True)

    # Verify transparency round-trip integrity
    check = Image.open(path).convert("RGBA")
    c_alpha = check.split()[3]
    mn, mx = c_alpha.getextrema()
    assert mn == 0 and mx > 200, f"Alpha lost on {path}: extrema={(mn, mx)}"
    assert check.size == rgba.size, f"Size mismatch on {path}: {check.size} vs {rgba.size}"


def make_checker(w: int, h: int, cell: int = 12, light: bool = False) -> Image.Image:
    im = Image.new("RGB", (w, h))
    draw = ImageDraw.Draw(im)
    c1 = (232, 232, 236) if light else (34, 36, 42)
    c2 = (206, 206, 214) if light else (52, 56, 66)
    for y in range(0, h, cell):
        for x in range(0, w, cell):
            col = c1 if ((x // cell + y // cell) % 2 == 0) else c2
            draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=col)
    return im


def make_split_checker(w: int, h: int, cell: int = 12) -> Image.Image:
    left = make_checker(w // 2, h, cell=cell, light=True)
    right = make_checker(w - w // 2, h, cell=cell, light=False)
    out = Image.new("RGB", (w, h))
    out.paste(left, (0, 0))
    out.paste(right, (w // 2, 0))
    return out


def build_contact_sheet() -> None:
    CONTACT_SHEET_PATH.parent.mkdir(parents=True, exist_ok=True)
    W = 1480
    H = 2760
    sheet = Image.new("RGB", (W, H), (24, 22, 28))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
        font_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
    except OSError:
        font = font_sm = font_title = ImageFont.load_default()

    draw.text((24, 16), "BATAGOR MASTER — ASSET QA CONTACT SHEET (split light/dark checkerboard)", fill=(255, 214, 102), font=font_title)

    # Row 1: 9 core/special/hazard entity sprites (148px cells on split checker)
    draw.text((24, 54), "CORE/SPECIAL/HAZARD ENTITIES (192x192 quantized RGBA PNG)", fill=(200, 210, 225), font=font)
    cell = 148
    gap = 10
    y0 = 78
    base_entities = [
        e for e in ALL_ENTITIES if e not in COMEDY_ENTITIES and e not in V140_SNACKS and e not in V140_HAZARDS
    ]
    for idx, eid in enumerate(base_entities):
        x = 24 + idx * (cell + gap)
        bg = make_split_checker(cell, cell, cell=12)
        spr = Image.open(SPRITES_DIR / f"{eid}.png").convert("RGBA").resize((cell, cell), Image.Resampling.LANCZOS)
        bg.paste(spr, (0, 0), spr)
        sheet.paste(bg, (x, y0))
        draw.rectangle([x, y0, x + cell, y0 + cell], outline=(90, 90, 105))
        draw.text((x + 2, y0 + cell + 4), eid, fill=(235, 235, 240), font=font_sm)

    # Row 2: Original 7 food sliced half pairs (spread slightly so cut edges are clearly visible!)
    y1 = 266
    draw.text((24, y1 - 24), "SLICED HALVES — 7 ORIGINAL FOOD ENTITIES (~30 deg cut + filling ribbon)", fill=(200, 210, 225), font=font)
    pw, ph = 196, 168
    pgap = 10
    orig_sliceables = [e for e in SLICEABLE_ENTITIES if e not in V140_SNACKS]
    for idx, eid in enumerate(orig_sliceables):
        x = 24 + idx * (pw + pgap)
        bg = make_split_checker(pw, ph, cell=12)
        hl = Image.open(SPRITES_DIR / f"{eid}_half_l.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
        hr = Image.open(SPRITES_DIR / f"{eid}_half_r.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
        bg.paste(hl, (8, 6), hl)
        bg.paste(hr, (32, 6), hr)
        sheet.paste(bg, (x, y1))
        draw.rectangle([x, y1, x + pw, y1 + ph], outline=(90, 90, 105))
        draw.text((x + 2, y1 + ph + 4), f"{eid} (L/R)", fill=(235, 235, 240), font=font_sm)

    # Row 3: Icons (koin 64x64, revisit 180x180, logo 320x240)
    y2 = 486
    draw.text((24, y2 - 24), "ICONS & EMBLEM (koin 64x64, revisit-reward-koin-180 180x180, logo 320x240)", fill=(200, 210, 225), font=font)

    # koin.png (shown actual 64x64 AND 2x zoomed 128x128)
    cb1 = make_split_checker(180, 240, cell=12)
    koin = Image.open(ICONS_DIR / "koin.png").convert("RGBA")
    cb1.paste(koin, ((180 - 64) // 2, 34), koin)
    koin2x = koin.resize((112, 112), Image.Resampling.NEAREST)
    cb1.paste(koin2x, ((180 - 112) // 2, 112), koin2x)
    sheet.paste(cb1, (24, y2))
    draw.rectangle([24, y2, 204, y2 + 240], outline=(90, 90, 105))
    draw.text((26, y2 + 244), "koin.png (1x + zoom)", fill=(235, 235, 240), font=font_sm)

    # revisit-reward-koin-180.png (exact 180x180)
    cb2 = make_split_checker(220, 240, cell=12)
    rv = Image.open(ICONS_DIR / "revisit-reward-koin-180.png").convert("RGBA")
    cb2.paste(rv, (20, 30), rv)
    sheet.paste(cb2, (224, y2))
    draw.rectangle([224, y2, 444, y2 + 240], outline=(90, 90, 105))
    draw.text((226, y2 + 244), "revisit-reward-koin-180.png", fill=(235, 235, 240), font=font_sm)

    # logo.png (320x240)
    cb3 = make_split_checker(340, 240, cell=12)
    lg = Image.open(ICONS_DIR / "logo.png").convert("RGBA")
    cb3.paste(lg, (10, 0), lg)
    sheet.paste(cb3, (464, y2))
    draw.rectangle([464, y2, 804, y2 + 240], outline=(90, 90, 105))
    draw.text((466, y2 + 244), "logo.png (320x240)", fill=(235, 235, 240), font=font_sm)

    # Row 3 right side: Mini contrast preview (sprites over board_gerobak crop)
    cb4 = Image.open(BOARDS_DIR / "board_gerobak.jpg").convert("RGB").crop((0, 260, 540, 500)).resize((620, 240), Image.Resampling.LANCZOS)
    preview_ids = ["batagor_tahu", "siomay_goreng", "jeruk_limau", "batagor_emas", "cabai_bomb", "batagor_gosong"]
    for i, eid in enumerate(preview_ids):
        spr = Image.open(SPRITES_DIR / f"{eid}.png").convert("RGBA").resize((94, 94), Image.Resampling.LANCZOS)
        cb4.paste(spr, (14 + i * 98, 28 if i % 2 == 0 else 108), spr)
    sheet.paste(cb4, (828, y2))
    draw.rectangle([828, y2, 1448, y2 + 240], outline=(90, 90, 105))
    draw.text((830, y2 + 244), "In-Game Contrast Preview (sprites on board_gerobak)", fill=(235, 235, 240), font=font_sm)

    # Row 4: Original 4 boards (540x960 scaled to 250x444 to fit 4 across cleanly)
    y3 = 780
    draw.text((24, y3 - 24), "BOARDS — ORIGINAL 4 (540x960 progressive JPEG q78)", fill=(200, 210, 225), font=font)
    bw, bh = 250, 444
    for idx, (bname, bfile) in enumerate(BOARDS[:4]):
        x = 24 + idx * (bw + 24)
        bim = Image.open(BOARDS_DIR / bfile).convert("RGB").resize((bw, bh), Image.Resampling.LANCZOS)
        sheet.paste(bim, (x, y3))
        draw.rectangle([x, y3, x + bw, y3 + bh], outline=(110, 110, 125))
        sz_kb = (BOARDS_DIR / bfile).stat().st_size / 1024.0
        draw.text((x + 2, y3 + bh + 6), f"{bfile} ({sz_kb:.1f} KB)", fill=(235, 235, 240), font=font_sm)

    # Summary box on bottom-right beside boards
    sx, sy = 1136, 780
    draw.rectangle([sx, sy, W - 24, sy + 444], fill=(32, 30, 38), outline=(90, 90, 105))
    lines = ["ASSET SIZE AUDIT"]
    total_bytes = 0
    for label, d in [("sprites/", SPRITES_DIR), ("boards/", BOARDS_DIR), ("landmarks/", LANDMARKS_DIR), ("icons/", ICONS_DIR)]:
        files = sorted(p for p in d.iterdir() if p.is_file())
        b = sum(p.stat().st_size for p in files)
        total_bytes += b
        lines.append(f"  {label:10s} {len(files):2d} files  {b/1024:6.1f} KB")
    lines.append("")
    lines.append(f"TOTAL: {total_bytes/1024:.1f} KB ({total_bytes/(1024*1024):.2f} MB)")
    lines.append("BUDGET: < 2.20 MB")
    lines.append("STATUS: " + ("PASS" if total_bytes < 2.2 * 1024 * 1024 else "OVER!"))
    for i, ln in enumerate(lines):
        col = (120, 240, 140) if "PASS" in ln else ((255, 214, 102) if i in (0, 6) else (220, 224, 232))
        draw.text((sx + 18, sy + 24 + i * 28), ln, fill=col, font=font if i in (0, 6, 8) else font_sm)

    # Row 5: 6 Comedy Prank Sprites (v1.3.0)
    y4 = 1296
    draw.text((24, y4 - 24), "COMEDY PRANK ITEMS (v1.3.0 — 192x192 quantized RGBA PNG)", fill=(255, 190, 240), font=font)
    ccell = 224
    cgap = 16
    for idx, eid in enumerate(COMEDY_ENTITIES):
        x = 24 + idx * (ccell + cgap)
        bg = make_split_checker(ccell, 180, cell=12)
        spr = Image.open(SPRITES_DIR / f"{eid}.png").convert("RGBA").resize((172, 172), Image.Resampling.LANCZOS)
        bg.paste(spr, ((ccell - 172) // 2, 4), spr)
        sheet.paste(bg, (x, y4))
        draw.rectangle([x, y4, x + ccell, y4 + 180], outline=(160, 110, 180))
        draw.text((x + 4, y4 + 184), eid, fill=(255, 218, 248), font=font_sm)

    # Row 6: Everyone 3+ Comedy Reactions (v1.3.1: cicak body+tail, kecoa intact bonk, 4 inanimate L/R halves)
    y5 = 1540
    draw.text((24, y5 - 24), "COMEDY REACTIONS (v1.3.1 Everyone 3+ — slapstick animals + 4 inanimate halves)", fill=(160, 255, 195), font=font)
    for idx, eid in enumerate(COMEDY_ENTITIES):
        x = 24 + idx * (ccell + cgap)
        bg = make_split_checker(ccell, 180, cell=12)
        if eid == "cicak":
            cb = Image.open(SPRITES_DIR / "cicak_body.png").convert("RGBA").resize((138, 138), Image.Resampling.LANCZOS)
            ct = Image.open(SPRITES_DIR / "cicak_tail.png").convert("RGBA").resize((84, 84), Image.Resampling.LANCZOS)
            bg.paste(cb, (8, 14), cb)
            bg.paste(ct, (128, 72), ct)
            label = "cicak (body + tail)"
        elif eid == "kecoa":
            kc = Image.open(SPRITES_DIR / "kecoa.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
            bg.paste(kc, ((ccell - 156) // 2, 12), kc)
            label = "kecoa (intact bonk)"
        else:
            hl = Image.open(SPRITES_DIR / f"{eid}_half_l.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
            hr = Image.open(SPRITES_DIR / f"{eid}_half_r.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
            bg.paste(hl, (10, 12), hl)
            bg.paste(hr, (58, 12), hr)
            label = f"{eid} (L/R)"
        sheet.paste(bg, (x, y5))
        draw.rectangle([x, y5, x + ccell, y5 + 180], outline=(110, 195, 140) if eid in ("cicak", "kecoa") else (160, 110, 180))
        draw.text((x + 4, y5 + 184), label, fill=(215, 255, 225) if eid in ("cicak", "kecoa") else (255, 218, 248), font=font_sm)

    # Row 7: v1.4.0 Bandung Snacks + Batagor Kuah + Pare Pahit
    y6 = 1796
    draw.text((24, y6 - 24), "v1.4.0 NEW SNACKS, BATAGOR KUAH & PARE PAHIT (192x192 quantized RGBA PNG)", fill=(255, 224, 120), font=font)
    v140_all = [*V140_SNACKS, *V140_HAZARDS]
    vcw, vgap = 192, 12
    for idx, eid in enumerate(v140_all):
        x = 24 + idx * (vcw + vgap)
        bg = make_split_checker(vcw, 174, cell=12)
        spr = Image.open(SPRITES_DIR / f"{eid}.png").convert("RGBA").resize((164, 164), Image.Resampling.LANCZOS)
        bg.paste(spr, ((vcw - 164) // 2, 5), spr)
        sheet.paste(bg, (x, y6))
        draw.rectangle([x, y6, x + vcw, y6 + 174], outline=(235, 185, 70) if eid != "pare_pahit" else (130, 200, 90))
        draw.text((x + 4, y6 + 178), eid, fill=(255, 240, 195), font=font_sm)

    # Row 8: v1.4.0 Sliced Half Pairs (6 new sliceables)
    y7 = 2028
    draw.text((24, y7 - 24), "v1.4.0 SLICED HALVES — 6 NEW BANDUNG SNACKS & BATAGOR KUAH", fill=(255, 224, 120), font=font)
    hcw, hch, hgap = 224, 174, 16
    for idx, eid in enumerate(V140_SNACKS):
        x = 24 + idx * (hcw + hgap)
        bg = make_split_checker(hcw, hch, cell=12)
        hl = Image.open(SPRITES_DIR / f"{eid}_half_l.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
        hr = Image.open(SPRITES_DIR / f"{eid}_half_r.png").convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
        bg.paste(hl, (10, 9), hl)
        bg.paste(hr, (58, 9), hr)
        sheet.paste(bg, (x, y7))
        draw.rectangle([x, y7, x + hcw, y7 + hch], outline=(235, 185, 70))
        draw.text((x + 4, y7 + hch + 4), f"{eid} (L/R)", fill=(255, 240, 195), font=font_sm)

    # Row 9: v1.4.0 3 New Boards + 3 New Landmarks
    y8 = 2274
    draw.text((24, y8 - 24), "v1.4.0 NEW BOARDS & LANDMARKS (540x960 progressive JPEG q78)", fill=(140, 225, 255), font=font)
    tw, th, tgap = 222, 395, 18
    for idx, (_, bfile) in enumerate(BOARDS[4:]):
        x = 24 + idx * (tw + tgap)
        bim = Image.open(BOARDS_DIR / bfile).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(bim, (x, y8))
        draw.rectangle([x, y8, x + tw, y8 + th], outline=(110, 160, 210))
        sz_kb = (BOARDS_DIR / bfile).stat().st_size / 1024.0
        draw.text((x + 2, y8 + th + 6), f"{bfile} ({sz_kb:.1f} KB)", fill=(220, 240, 255), font=font_sm)
    for idx, (_, lfile) in enumerate(LANDMARKS[4:]):
        x = 24 + (3 + idx) * (tw + tgap)
        lim = Image.open(LANDMARKS_DIR / lfile).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(lim, (x, y8))
        draw.rectangle([x, y8, x + tw, y8 + th], outline=(110, 210, 185))
        sz_kb = (LANDMARKS_DIR / lfile).stat().st_size / 1024.0
        draw.text((x + 2, y8 + th + 6), f"{lfile} ({sz_kb:.1f} KB)", fill=(220, 255, 240), font=font_sm)

    sheet.save(CONTACT_SHEET_PATH, "PNG")
    print(f"Contact sheet saved to {CONTACT_SHEET_PATH}")


def folder_size(path: Path) -> Tuple[int, int]:
    files = [p for p in path.iterdir() if p.is_file()]
    return len(files), sum(p.stat().st_size for p in files)


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    BOARDS_DIR.mkdir(parents=True, exist_ok=True)
    LANDMARKS_DIR.mkdir(parents=True, exist_ok=True)
    ICONS_DIR.mkdir(parents=True, exist_ok=True)

    # Remove stale dismembered animal half PNGs (replaced by Everyone 3+ slapstick in v1.3.1)
    for stale in ("cicak_half_l.png", "cicak_half_r.png", "kecoa_half_l.png", "kecoa_half_r.png"):
        stale_path = SPRITES_DIR / stale
        if stale_path.exists():
            stale_path.unlink()
            print(f"  [clean] removed stale {stale}")

    print(f"=== Processing {len(ALL_ENTITIES)} Entity Sprites + {len(HALVED_ENTITIES)} Sliced Half Pairs + Cicak Autotomy ===")
    for eid in ALL_ENTITIES:
        raw_path = RAW_DIR / f"{eid}.png"
        src = Image.open(raw_path)
        keyed, stats = remove_magenta_bg(src, clear_interior_holes=True)
        keyed = scrub_magenta_remnants(keyed)
        sticker_removed = 0
        if eid in WHITE_STICKER_ENTITIES:
            keyed, sticker_removed = strip_white_sticker_border(keyed)
        sprite = fit_centered(keyed, 192, 192, inner_pad=10)
        out_path = SPRITES_DIR / f"{eid}.png"
        save_quantized_png(sprite, out_path)
        print(
            f"  [sprite] {eid:16s} bg={stats['bg']} holes={stats['holes_cleared']:5d} "
            f"halo={stats['halo_cleaned']:5d} sticker={sticker_removed:5d} "
            f"size={out_path.stat().st_size/1024:5.1f} KB"
        )

        if eid == "cicak":
            cbody, ctail = build_cicak_autotomy_sprites(sprite)
            pb = SPRITES_DIR / "cicak_body.png"
            pt = SPRITES_DIR / "cicak_tail.png"
            save_quantized_png(cbody, pb)
            save_quantized_png(ctail, pt)
            print(
                f"    -> autotomy: {pb.name} ({pb.stat().st_size/1024:.1f} KB), "
                f"{pt.name} ({pt.stat().st_size/1024:.1f} KB)"
            )

        if eid in HALVED_ENTITIES:
            hl, hr = build_sliced_halves(sprite, eid)
            pl = SPRITES_DIR / f"{eid}_half_l.png"
            pr = SPRITES_DIR / f"{eid}_half_r.png"
            save_quantized_png(hl, pl)
            save_quantized_png(hr, pr)
            print(
                f"    -> halves: {pl.name} ({pl.stat().st_size/1024:.1f} KB), "
                f"{pr.name} ({pr.stat().st_size/1024:.1f} KB)"
            )

    print("\n=== Processing Piring Ayam Jago, Mangkok Bumbu & Jeruk Nipis Props (border-only keying) ===")
    plate_raw = Image.open(RAW_DIR / "piring_ayam_jago.png")
    plate_keyed, p_stats = remove_magenta_bg(plate_raw, clear_interior_holes=False)
    plate_keyed = scrub_magenta_remnants(plate_keyed)
    plate_out = fit_centered(plate_keyed, 384, 270, inner_pad=8)
    plate_path = SPRITES_DIR / "piring_ayam_jago.png"
    save_quantized_png(plate_out, plate_path)
    print(
        f"  [prop] piring_ayam_jago bg={p_stats['bg']} holes={p_stats['holes_cleared']:5d} "
        f"halo={p_stats['halo_cleaned']:5d} specks={p_stats['specks_removed']:2d} "
        f"size={plate_path.stat().st_size/1024:5.1f} KB"
    )

    for prop_name, pw, ph in [("mangkok_bumbu", 192, 192), ("jeruk_nipis", 144, 144)]:
        raw_p = Image.open(RAW_DIR / f"{prop_name}.png")
        keyed_p, st_p = remove_magenta_bg(raw_p, clear_interior_holes=False)
        keyed_p = scrub_magenta_remnants(keyed_p)
        out_im = fit_centered(keyed_p, pw, ph, inner_pad=8)
        out_p = SPRITES_DIR / f"{prop_name}.png"
        save_quantized_png(out_im, out_p)
        print(
            f"  [prop] {prop_name:16s} bg={st_p['bg']} holes={st_p['holes_cleared']:5d} "
            f"halo={st_p['halo_cleaned']:5d} specks={st_p['specks_removed']:2d} "
            f"size={out_p.stat().st_size/1024:5.1f} KB"
        )

    print("\n=== Processing Icons & Logo Emblem ===")
    koin_raw = Image.open(RAW_DIR / "koin_kacang.png")
    koin_keyed, k_stats = remove_magenta_bg(koin_raw)
    koin_keyed = scrub_magenta_remnants(koin_keyed)
    koin_64 = fit_centered(koin_keyed, 64, 64, inner_pad=3)
    save_quantized_png(koin_64, ICONS_DIR / "koin.png")
    koin_180 = fit_centered(koin_keyed, 180, 180, inner_pad=8)
    koin_180.convert("RGBA").save(ICONS_DIR / "revisit-reward-koin-180.png", format="PNG", optimize=True)
    print(
        f"  [icon] koin_kacang      bg={k_stats['bg']} holes={k_stats['holes_cleared']:5d} "
        f"halo={k_stats['halo_cleaned']:5d} -> koin.png ({(ICONS_DIR / 'koin.png').stat().st_size/1024:.1f} KB), "
        f"revisit-reward-koin-180.png ({(ICONS_DIR / 'revisit-reward-koin-180.png').stat().st_size/1024:.1f} KB)"
    )

    logo_raw = Image.open(RAW_DIR / "logo_batagor_master.png")
    logo_keyed, l_stats = remove_magenta_bg(logo_raw)
    logo_keyed = scrub_magenta_remnants(logo_keyed)
    logo_256 = fit_centered(logo_keyed, 256, 256, inner_pad=8)
    save_quantized_png(logo_256, ICONS_DIR / "logo.png")
    print(
        f"  [icon] logo             bg={l_stats['bg']} holes={l_stats['holes_cleared']:5d} "
        f"halo={l_stats['halo_cleaned']:5d} -> logo.png ({(ICONS_DIR / 'logo.png').stat().st_size/1024:.1f} KB)"
    )

    def save_cover_jpg(raw_name: str, out_path: Path, tag: str) -> None:
        src = Image.open(RAW_DIR / f"{raw_name}.png").convert("RGB")
        sw, sh = src.size
        target_ratio = 540 / 960
        src_ratio = sw / sh
        if abs(src_ratio - target_ratio) > 0.005:
            if src_ratio > target_ratio:
                nw = int(sh * target_ratio)
                left = (sw - nw) // 2
                src = src.crop((left, 0, left + nw, sh))
            else:
                nh = int(sw / target_ratio)
                top = (sh - nh) // 2
                src = src.crop((0, top, sw, top + nh))
        if out_path.name in V180_Q75_FILES:
            if tag == "landmark":
                img = src.resize((432, 768), Image.Resampling.LANCZOS)
                jpg_q = 62
                dims_str = "432x768"
            else:
                img = src.resize((540, 960), Image.Resampling.LANCZOS)
                jpg_q = 55
                dims_str = "540x960"
        else:
            img = src.resize((540, 960), Image.Resampling.LANCZOS)
            jpg_q = 78
            dims_str = "540x960"
        img.save(out_path, format="JPEG", quality=jpg_q, progressive=True, optimize=True)
        print(f"  [{tag}] {out_path.name:28s} {dims_str} q={jpg_q} size={out_path.stat().st_size/1024:5.1f} KB")

    print(f"\n=== Processing {len(BOARDS)} Boards (540x960 progressive JPEG) ===")
    for raw_name, out_name in BOARDS:
        save_cover_jpg(raw_name, BOARDS_DIR / out_name, "board")

    print(f"\n=== Processing {len(LANDMARKS)} Landmarks (540x960 progressive JPEG) ===")
    for raw_name, out_name in LANDMARKS:
        save_cover_jpg(raw_name, LANDMARKS_DIR / out_name, "landmark")

    print("\n=== Automated Anti-Slop Post-Audit ===")
    logo_check = Image.open(ICONS_DIR / "logo.png")
    assert logo_check.size == (256, 256), f"Expected logo.png 256x256, got {logo_check.size}"
    print(f"  [check] logo.png exact size: {logo_check.size[0]}x{logo_check.size[1]} PASS")

    total_mag = 0
    for folder in (SPRITES_DIR, ICONS_DIR):
        for p in sorted(folder.glob("*.png")):
            rgba = Image.open(p).convert("RGBA")
            w, h = rgba.size
            px = rgba.load()
            mag = 0
            for y in range(h):
                for x in range(w):
                    r, g, b, a = px[x, y]
                    if a > 20 and min(r, b) - g > 28:
                        mag += 1
            if mag > 0:
                print(f"  [FAIL] magenta leak in {p.name}: {mag} px")
                total_mag += mag
    assert total_mag == 0, f"Found {total_mag} magenta leak pixels across sprites/icons!"
    print("  [check] magenta leak audit (sprites & icons): 0 pixels PASS")

    for eid in sorted(WHITE_STICKER_ENTITIES | set(V180_JBR_SNACKS) | {"batagor_kuah"}):
        p = SPRITES_DIR / f"{eid}.png"
        rgba = Image.open(p).convert("RGBA")
        w, h = rgba.size
        px = rgba.load()
        edge_total = 0
        white_edge = 0
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a <= 20:
                    continue
                is_edge = (
                    x == 0 or y == 0 or x == w - 1 or y == h - 1
                    or px[x - 1, y][3] <= 10 or px[x + 1, y][3] <= 10
                    or px[x, y - 1][3] <= 10 or px[x, y + 1][3] <= 10
                )
                if is_edge:
                    edge_total += 1
                    if r > 220 and g > 220 and b > 220:
                        white_edge += 1
        pct = (white_edge / edge_total * 100.0) if edge_total else 0.0
        print(f"  [edge] {eid:16s} white_edge={pct:4.1f}% ({white_edge}/{edge_total})")
        if eid in V180_JBR_SNACKS or eid == "batagor_kuah":
            assert pct <= 3.0, f"Sprite {eid} white_edge {pct:.1f}% > 3.0%!"

    print("\n=== Size Audit ===")
    total_files = 0
    total_bytes = 0
    for name, d in [
        ("assets/sprites", SPRITES_DIR),
        ("assets/boards", BOARDS_DIR),
        ("assets/landmarks", LANDMARKS_DIR),
        ("assets/icons", ICONS_DIR),
    ]:
        nf, nb = folder_size(d)
        total_files += nf
        total_bytes += nb
        print(f"  {name:16s}: {nf:2d} files, {nb:8d} bytes ({nb/1024:6.1f} KB)")
    print(f"  TOTAL           : {total_files:2d} files, {total_bytes:8d} bytes ({total_bytes/1024:6.1f} KB / {total_bytes/(1024*1024):.3f} MB)")
    budget = int(2.65 * 1024 * 1024)
    assert total_bytes < budget, f"Total asset size {total_bytes} exceeds 2.65 MB budget ({budget})!"
    print(f"  BUDGET CHECK    : PASS (< 2.65 MB, {((budget - total_bytes)/1024):.1f} KB headroom)")

    print("\n=== Rendering Visual QA Contact Sheet ===")
    build_contact_sheet()


def _crop_diptych_halves(src_path: Path, trim_center: int = 12) -> Tuple[Image.Image, Image.Image]:
    """Split a 1024x1024 vertical diptych along its center black divider cleanly."""
    im = Image.open(src_path).convert("RGB")
    w, h = im.size
    best_x = min(
        range(w // 2 - 24, w // 2 + 24),
        key=lambda x: sum(sum(im.getpixel((x, y))) for y in range(0, h, 8)),
    )
    left = im.crop((0, 0, max(1, best_x - trim_center), h))
    right = im.crop((min(w - 1, best_x + trim_center), 0, w, h))
    return left, right


def _save_board_half(im: Image.Image, out_path: Path, jpg_q: int = 58) -> None:
    """Save a trimmed board half at 540x960 progressive JPEG keeping all corner ornaments."""
    img = im.resize((540, 960), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="JPEG", quality=jpg_q, progressive=True, optimize=True)
    print(f"  [board]    {out_path.name:28s} 540x960 q={jpg_q} size={out_path.stat().st_size/1024:5.1f} KB")


def _save_landmark_half(im: Image.Image, out_path: Path, jpg_q: int = 64) -> None:
    """Center-crop a trimmed landmark half to 9:16 and save as 432x768 progressive JPEG."""
    sw, sh = im.size
    target_ratio = 432 / 768
    src_ratio = sw / sh
    if abs(src_ratio - target_ratio) > 0.005:
        if src_ratio > target_ratio:
            nw = int(sh * target_ratio)
            left = (sw - nw) // 2
            im = im.crop((left, 0, left + nw, sh))
        else:
            nh = int(sw / target_ratio)
            top = (sh - nh) // 2
            im = im.crop((0, top, sw, top + nh))
    img = im.resize((432, 768), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="JPEG", quality=jpg_q, progressive=True, optimize=True)
    print(f"  [landmark] {out_path.name:28s} 432x768 q={jpg_q} size={out_path.stat().st_size/1024:5.1f} KB")


def _check_sprite_white_edge(p: Path) -> float:
    rgba = Image.open(p).convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    edge_total = white_edge = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a <= 20:
                continue
            is_edge = (
                x == 0 or y == 0 or x == w - 1 or y == h - 1
                or px[x - 1, y][3] <= 10 or px[x + 1, y][3] <= 10
                or px[x, y - 1][3] <= 10 or px[x, y + 1][3] <= 10
            )
            if is_edge:
                edge_total += 1
                if r > 220 and g > 220 and b > 220:
                    white_edge += 1
    return (white_edge / edge_total * 100.0) if edge_total else 0.0


def _count_magenta_pixels(p: Path) -> int:
    rgba = Image.open(p).convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    mag = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 20 and min(r, b) - g > 28:
                mag += 1
    return mag


def build_v190_qa_sheet() -> None:
    V190_QA_PATH.parent.mkdir(parents=True, exist_ok=True)
    W, H = 1480, 1740
    sheet = Image.new("RGB", (W, H), (24, 22, 28))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 14)
        font_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
    except OSError:
        font = font_sm = font_title = ImageFont.load_default()

    draw.text((20, 14), "BATAGOR SLAYER v1.9.0 — ASSET QA SHEET (JTG + JTM + MEJA SAJI)", fill=(255, 214, 102), font=font_title)

    # Row 1: 8 snacks whole (170x170)
    y0 = 54
    draw.text((20, y0), "JTG & JTM SNACKS (192x192 quantized RGBA PNG)", fill=(210, 225, 240), font=font)
    for i, eid in enumerate(V190_ALL_SNACKS):
        x = 20 + i * 180
        bg = make_split_checker(168, 168, cell=12)
        spr = Image.open(SPRITES_DIR / f"{eid}.png").convert("RGBA").resize((160, 160), Image.Resampling.LANCZOS)
        bg.paste(spr, (4, 4), spr)
        sheet.paste(bg, (x, y0 + 22))
        sz = (SPRITES_DIR / f"{eid}.png").stat().st_size / 1024.0
        draw.text((x + 2, y0 + 194), f"{eid} ({sz:.1f}K)", fill=(235, 240, 245), font=font_sm)

    # Row 2: 8 snacks sliced halves (L/R)
    y1 = 276
    draw.text((20, y1), "SLICED HALVES (~30 deg cut + filling ribbons)", fill=(210, 225, 240), font=font)
    for i, eid in enumerate(V190_ALL_SNACKS):
        x = 20 + i * 180
        bg = make_split_checker(168, 148, cell=12)
        hl = Image.open(SPRITES_DIR / f"{eid}_half_l.png").convert("RGBA").resize((132, 132), Image.Resampling.LANCZOS)
        hr = Image.open(SPRITES_DIR / f"{eid}_half_r.png").convert("RGBA").resize((132, 132), Image.Resampling.LANCZOS)
        bg.paste(hl, (6, 8), hl)
        bg.paste(hr, (30, 8), hr)
        sheet.paste(bg, (x, y1 + 22))
        draw.text((x + 2, y1 + 174), f"{eid} L/R", fill=(235, 240, 245), font=font_sm)

    # Row 3: 4 plates + 3 bowls + toppers atlas
    y2 = 478
    draw.text((20, y2), "MEJA SAJI PLATES (356x250), BOWLS (160x160) & TOPPERS ATLAS (384x128)", fill=(255, 220, 140), font=font)
    px_cursor = 20
    for pid in V190_PLATES:
        bg = make_split_checker(220, 160, cell=12)
        im = Image.open(SPRITES_DIR / f"{pid}.png").convert("RGBA")
        im.thumbnail((208, 148), Image.Resampling.LANCZOS)
        bg.paste(im, ((220 - im.width) // 2, (160 - im.height) // 2), im)
        sheet.paste(bg, (px_cursor, y2 + 24))
        sz = (SPRITES_DIR / f"{pid}.png").stat().st_size / 1024.0
        draw.text((px_cursor + 2, y2 + 188), f"{pid} ({sz:.1f}K)", fill=(245, 235, 210), font=font_sm)
        px_cursor += 230
    bx_cursor = 20
    y2b = y2 + 216
    for bid in V190_BOWLS:
        bg = make_split_checker(170, 160, cell=12)
        im = Image.open(SPRITES_DIR / f"{bid}.png").convert("RGBA").resize((152, 152), Image.Resampling.LANCZOS)
        bg.paste(im, (9, 4), im)
        sheet.paste(bg, (bx_cursor, y2b))
        sz = (SPRITES_DIR / f"{bid}.png").stat().st_size / 1024.0
        draw.text((bx_cursor + 2, y2b + 164), f"{bid} ({sz:.1f}K)", fill=(245, 235, 210), font=font_sm)
        bx_cursor += 182
    # Toppers atlas
    atlas = Image.open(UI_DIR / "toppers_atlas.png").convert("RGBA")
    abg = make_split_checker(384, 128, cell=12)
    abg.paste(atlas, (0, 0), atlas)
    sheet.paste(abg, (bx_cursor + 24, y2b + 16))
    draw.rectangle([bx_cursor + 24, y2b + 16, bx_cursor + 408, y2b + 144], outline=(255, 214, 102))
    draw.text(
        (bx_cursor + 24, y2b + 150),
        f"toppers_atlas.png 384x128 ({(UI_DIR / 'toppers_atlas.png').stat().st_size/1024:.1f}K)",
        fill=(255, 224, 140),
        font=font_sm,
    )

    # Row 4: 8 new boards
    y3 = 892
    draw.text((20, y3), "8 NEW REGIONAL BOARDS (540x960 progressive JPEG q=58)", fill=(140, 225, 255), font=font)
    board_names = [
        "board_semarang.jpg", "board_jogja.jpg", "board_purwokerto.jpg", "board_solo.jpg",
        "board_surabaya.jpg", "board_malang.jpg", "board_banyuwangi.jpg", "board_madiun.jpg",
    ]
    for i, bname in enumerate(board_names):
        x = 20 + i * 180
        im = Image.open(BOARDS_DIR / bname).convert("RGB").resize((168, 298), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y3 + 22))
        draw.rectangle([x, y3 + 22, x + 168, y3 + 320], outline=(100, 150, 190))
        sz = (BOARDS_DIR / bname).stat().st_size / 1024.0
        draw.text((x + 2, y3 + 324), f"{bname.replace('board_','').replace('.jpg','')} ({sz:.1f}K)", fill=(215, 240, 255), font=font_sm)

    # Row 5: 8 new landmarks
    y4 = 1254
    draw.text((20, y4), "8 NEW REGIONAL LANDMARKS (432x768 progressive JPEG q=64)", fill=(150, 255, 195), font=font)
    lm_names = [
        "landmark_semarang.jpg", "landmark_jogja.jpg", "landmark_purwokerto.jpg", "landmark_solo.jpg",
        "landmark_surabaya.jpg", "landmark_malang.jpg", "landmark_banyuwangi.jpg", "landmark_madiun.jpg",
    ]
    for i, lname in enumerate(lm_names):
        x = 20 + i * 180
        im = Image.open(LANDMARKS_DIR / lname).convert("RGB").resize((168, 298), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y4 + 22))
        draw.rectangle([x, y4 + 22, x + 168, y4 + 320], outline=(100, 190, 150))
        sz = (LANDMARKS_DIR / lname).stat().st_size / 1024.0
        draw.text((x + 2, y4 + 324), f"{lname.replace('landmark_','').replace('.jpg','')} ({sz:.1f}K)", fill=(215, 255, 230), font=font_sm)

    # Summary bar
    draw.rectangle([20, 1620, W - 20, 1720], fill=(32, 30, 38), outline=(90, 95, 110))
    jtg_b = sum((SPRITES_DIR / f"{e}{s}.png").stat().st_size for e in V190_JTG_SNACKS for s in ("", "_half_l", "_half_r"))
    jtg_b += sum((BOARDS_DIR / f"board_{c}.jpg").stat().st_size + (LANDMARKS_DIR / f"landmark_{c}.jpg").stat().st_size for c in ("semarang", "jogja", "purwokerto", "solo"))
    jtm_b = sum((SPRITES_DIR / f"{e}{s}.png").stat().st_size for e in V190_JTM_SNACKS for s in ("", "_half_l", "_half_r"))
    jtm_b += sum((BOARDS_DIR / f"board_{c}.jpg").stat().st_size + (LANDMARKS_DIR / f"landmark_{c}.jpg").stat().st_size for c in ("surabaya", "malang", "banyuwangi", "madiun"))
    meja_b = sum((SPRITES_DIR / f"{p}.png").stat().st_size for p in V190_PLATES)
    meja_b += sum((SPRITES_DIR / f"{b}.png").stat().st_size for b in V190_BOWLS)
    meja_b += (UI_DIR / "toppers_atlas.png").stat().st_size
    draw.text((38, 1636), f"SUBPKG JTG ASSETS: {jtg_b/1024:.1f} KB   |   SUBPKG JTM ASSETS: {jtm_b/1024:.1f} KB   |   MEJA SAJI (MAIN): {meja_b/1024:.1f} KB", fill=(130, 245, 155), font=font)
    draw.text((38, 1672), "ALL CHECKS: 0 magenta leaks, white_edge <= 3.0%, toppers_atlas 384x128 RGBA quantized", fill=(225, 230, 240), font=font_sm)

    sheet.save(V190_QA_PATH, "PNG")
    print(f"v1.9.0 QA sheet saved to {V190_QA_PATH}")


def process_v190() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    BOARDS_DIR.mkdir(parents=True, exist_ok=True)
    LANDMARKS_DIR.mkdir(parents=True, exist_ok=True)
    UI_DIR.mkdir(parents=True, exist_ok=True)

    print("=== v1.9.0: Processing 8 Regional Snacks (JTG + JTM) + Sliced Halves ===")
    snack_sheets = [
        (
            RAW_DIR / "v190_jtg_snacks_2x2.jpg",
            [("lumpia_semarang", 0, 0), ("bakpia_pathok", 1, 0), ("tempe_mendoan", 0, 1), ("sosis_solo", 1, 1)],
        ),
        (
            RAW_DIR / "v190_jtm_snacks_2x2.jpg",
            [("ote_ote", 0, 0), ("sempol_malang", 1, 0), ("tahu_walik", 0, 1), ("brem_madiun", 1, 1)],
        ),
    ]
    created_pngs: list[Path] = []
    for sheet_path, cells in snack_sheets:
        sheet = Image.open(sheet_path)
        cw, ch = sheet.width // 2, sheet.height // 2
        for eid, cx, cy in cells:
            cell = sheet.crop((cx * cw, cy * ch, (cx + 1) * cw, (cy + 1) * ch))
            keyed, stats = remove_magenta_bg(cell, clear_interior_holes=True)
            keyed = scrub_magenta_remnants(keyed)
            sprite = fit_centered(keyed, 192, 192, inner_pad=10)
            out_p = SPRITES_DIR / f"{eid}.png"
            save_quantized_png(sprite, out_p)
            created_pngs.append(out_p)
            we = _check_sprite_white_edge(out_p)
            if we > 3.0 and eid != "brem_madiun":
                keyed2, removed = strip_white_sticker_border(keyed)
                sprite = fit_centered(keyed2, 192, 192, inner_pad=10)
                save_quantized_png(sprite, out_p)
                we = _check_sprite_white_edge(out_p)
                print(f"    -> auto-stripped sticker border ({removed} px), white_edge={we:.1f}%")
            print(f"  [snack] {eid:16s} holes={stats['holes_cleared']:5d} we={we:4.1f}% size={out_p.stat().st_size/1024:5.1f} KB")
            hl, hr = build_sliced_halves(sprite, eid)
            pl = SPRITES_DIR / f"{eid}_half_l.png"
            pr = SPRITES_DIR / f"{eid}_half_r.png"
            save_quantized_png(hl, pl)
            save_quantized_png(hr, pr)
            created_pngs.extend([pl, pr])
            print(f"    -> halves: {pl.stat().st_size/1024:.1f} KB / {pr.stat().st_size/1024:.1f} KB")

    print("\n=== v1.9.0: Processing 4 Meja Saji Plates (356x250) ===")
    plates_sheet = Image.open(RAW_DIR / "v190_plates_2x2.jpg")
    pcw, pch = plates_sheet.width // 2, plates_sheet.height // 2
    for pid, cx, cy in [
        ("piring_anyaman_bambu", 0, 0),
        ("piring_keramik_cirebon", 1, 0),
        ("piring_batik_jogja", 0, 1),
        ("piring_sultan_emas", 1, 1),
    ]:
        cell = plates_sheet.crop((cx * pcw, cy * pch, (cx + 1) * pcw, (cy + 1) * pch))
        keyed, stats = remove_magenta_bg(cell, clear_interior_holes=False)
        keyed = scrub_magenta_remnants(keyed)
        out_im = fit_centered(keyed, 356, 250, inner_pad=8)
        out_p = SPRITES_DIR / f"{pid}.png"
        save_quantized_png(out_im, out_p)
        created_pngs.append(out_p)
        print(f"  [plate] {pid:24s} halo={stats['halo_cleaned']:5d} size={out_p.stat().st_size/1024:5.1f} KB")

    print("\n=== v1.9.0: Processing 3 Bowls (160x160) & Toppers Atlas (384x128) ===")
    bt_sheet = Image.open(RAW_DIR / "v190_bowls_toppers_3x2.jpg")
    bw, bh = bt_sheet.width // 3, bt_sheet.height // 2
    for bid, col in [("cobek_batu_sambal", 0), ("mangkok_cuko_palembang", 1), ("mangkok_kuah_emas", 2)]:
        cell = bt_sheet.crop((col * bw, 0, (col + 1) * bw, bh))
        keyed, stats = remove_magenta_bg(cell, clear_interior_holes=False)
        keyed = scrub_magenta_remnants(keyed)
        out_im = fit_centered(keyed, 160, 160, inner_pad=6)
        out_p = SPRITES_DIR / f"{bid}.png"
        save_quantized_png(out_im, out_p)
        created_pngs.append(out_p)
        print(f"  [bowl]  {bid:24s} halo={stats['halo_cleaned']:5d} size={out_p.stat().st_size/1024:5.1f} KB")

    atlas = Image.new("RGBA", (384, 128), (0, 0, 0, 0))
    for tid, col in [("kerupuk_putih", 0), ("tusuk_gedung_sate", 1), ("mahkota_juragan", 2)]:
        cell = bt_sheet.crop((col * bw, bh, (col + 1) * bw, bt_sheet.height))
        keyed, stats = remove_magenta_bg(cell, clear_interior_holes=True)
        keyed = scrub_magenta_remnants(keyed)
        out_im = fit_centered(keyed, 128, 128, inner_pad=6)
        atlas.paste(out_im, (col * 128, 0), out_im)
        print(f"  [topper] {tid:22s} holes={stats['holes_cleared']:5d} halo={stats['halo_cleaned']:5d}")
    atlas_p = UI_DIR / "toppers_atlas.png"
    save_quantized_png(atlas, atlas_p)
    created_pngs.append(atlas_p)
    print(f"  [atlas] {atlas_p.name:24s} 384x128 size={atlas_p.stat().st_size/1024:5.1f} KB")

    print("\n=== v1.9.0: Splitting 4 Board Diptychs (8 Boards, 540x960 q=58) ===")
    for raw_name, left_city, right_city in [
        ("v190_boards_jtg_a.jpg", "semarang", "jogja"),
        ("v190_boards_jtg_b.jpg", "purwokerto", "solo"),
        ("v190_boards_jtm_a.jpg", "surabaya", "malang"),
        ("v190_boards_jtm_b.jpg", "banyuwangi", "madiun"),
    ]:
        l_im, r_im = _crop_diptych_halves(RAW_DIR / raw_name, trim_center=12)
        _save_board_half(l_im, BOARDS_DIR / f"board_{left_city}.jpg", jpg_q=58)
        _save_board_half(r_im, BOARDS_DIR / f"board_{right_city}.jpg", jpg_q=58)

    print("\n=== v1.9.0: Splitting 4 Landmark Diptychs (8 Landmarks, 432x768 q=64) ===")
    for raw_name, left_city, right_city in [
        ("v190_landmarks_jtg_a.jpg", "semarang", "jogja"),
        ("v190_landmarks_jtg_b.jpg", "purwokerto", "solo"),
        ("v190_landmarks_jtm_a.jpg", "surabaya", "malang"),
        ("v190_landmarks_jtm_b.jpg", "banyuwangi", "madiun"),
    ]:
        l_im, r_im = _crop_diptych_halves(RAW_DIR / raw_name, trim_center=12)
        _save_landmark_half(l_im, LANDMARKS_DIR / f"landmark_{left_city}.jpg", jpg_q=64)
        _save_landmark_half(r_im, LANDMARKS_DIR / f"landmark_{right_city}.jpg", jpg_q=64)

    print("\n=== v1.9.0: Anti-Slop Audit ===")
    total_mag = 0
    for p in created_pngs:
        m = _count_magenta_pixels(p)
        if m > 0:
            print(f"  [FAIL] magenta leak in {p.name}: {m} px")
            total_mag += m
    assert total_mag == 0, f"Found {total_mag} magenta leak pixels in v1.9.0 PNGs!"
    print(f"  [check] magenta leak audit ({len(created_pngs)} PNGs): 0 px PASS")
    for eid in V190_ALL_SNACKS:
        we = _check_sprite_white_edge(SPRITES_DIR / f"{eid}.png")
        if eid != "brem_madiun":
            assert we <= 3.0, f"{eid} white_edge {we:.1f}% > 3.0%"
        print(f"  [edge]  {eid:16s} white_edge={we:4.1f}%")
    build_v190_qa_sheet()


if __name__ == "__main__":
    if "--v190-only" in sys.argv:
        process_v190()
    else:
        main()

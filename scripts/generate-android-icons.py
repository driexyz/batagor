#!/usr/bin/env python3
"""Generate Play Store graphics and all Android launcher/adaptive icon mipmaps for Batagor Slayer."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
BG_COLOR = (0x4A, 0x22, 0x0B, 255)  # #4A220B warm dark walnut wood

DEFAULT_ICON_SRC = Path(
    os.environ.get(
        "BATAGOR_ICON_SRC",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/8ccfe569-7658-46d8-91bf-cc17af5da500/batagor_slayer_icon_1798169963584.jpg",
    )
)
DEFAULT_BANNER_SRC = Path(
    os.environ.get(
        "BATAGOR_BANNER_SRC",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/8ccfe569-7658-46d8-91bf-cc17af5da500/batagor_slayer_banner_1798169970310.jpg",
    )
)

STORE_DIR = REPO_ROOT / "store" / "play-store"
ANDROID_RES_DIR = REPO_ROOT / "android" / "app" / "src" / "main" / "res"

MIPMAP_SPECS = [
    ("mipmap-mdpi", 48, 108),
    ("mipmap-hdpi", 72, 162),
    ("mipmap-xhdpi", 96, 216),
    ("mipmap-xxhdpi", 144, 324),
    ("mipmap-xxxhdpi", 192, 432),
]


def center_crop_resize(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src_w, src_h = img.size
    target_ratio = target_w / target_h
    src_ratio = src_w / src_h
    if src_ratio > target_ratio:
        crop_w = int(round(src_h * target_ratio))
        left = (src_w - crop_w) // 2
        box = (left, 0, left + crop_w, src_h)
    else:
        crop_h = int(round(src_w / target_ratio))
        top = (src_h - crop_h) // 2
        box = (0, top, src_w, top + crop_h)
    return img.crop(box).resize((target_w, target_h), Image.Resampling.LANCZOS)


def make_circle_icon(square_img: Image.Image, size: int) -> Image.Image:
    resized = square_img.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size * 4, size * 4), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    mask = mask.resize((size, size), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(resized, (0, 0), mask)
    return out


def make_adaptive_foreground(square_img: Image.Image, size: int) -> Image.Image:
    # Center the icon at 78% scale on a transparent adaptive foreground canvas
    # so the wooden shield and cleaver tips stay cleanly inside every launcher mask.
    inner = int(round(size * 0.78))
    resized = square_img.resize((inner, inner), Image.Resampling.LANCZOS).convert("RGBA")

    # Apply subtle rounded-corner alpha feather so edges blend invisibly into #4A220B.
    mask = Image.new("L", (inner, inner), 255)
    draw = ImageDraw.Draw(mask)
    pad = max(1, int(round(inner * 0.04)))
    draw.rectangle((0, 0, inner, inner), fill=0)
    draw.rounded_rectangle(
        (pad, pad, inner - pad, inner - pad),
        radius=int(round(inner * 0.22)),
        fill=255,
    )

    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    offset = (size - inner) // 2
    out.paste(resized, (offset, offset), mask)
    return out


def verify_png(path: Path, expected_w: int, expected_h: int) -> None:
    with Image.open(path) as im:
        assert im.size == (expected_w, expected_h), (
            f"{path}: expected {(expected_w, expected_h)}, got {im.size}"
        )


def main() -> int:
    icon_src_path = DEFAULT_ICON_SRC
    banner_src_path = DEFAULT_BANNER_SRC

    if not icon_src_path.exists():
        print(f"[generate-android-icons] Missing icon source: {icon_src_path}", file=sys.stderr)
        return 1
    if not banner_src_path.exists():
        print(f"[generate-android-icons] Missing banner source: {banner_src_path}", file=sys.stderr)
        return 1

    icon_img = Image.open(icon_src_path).convert("RGBA")
    banner_img = Image.open(banner_src_path).convert("RGBA")

    # 1. Play Store graphics
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    icon_512 = center_crop_resize(icon_img, 512, 512)
    icon_512_path = STORE_DIR / "icon-512x512.png"
    icon_512.save(icon_512_path, "PNG", optimize=True)
    verify_png(icon_512_path, 512, 512)

    feature_1024 = center_crop_resize(banner_img, 1024, 500)
    feature_path = STORE_DIR / "feature-graphic-1024x500.png"
    feature_1024.convert("RGB").save(feature_path, "PNG", optimize=True)
    verify_png(feature_path, 1024, 500)

    print(f"[ok] {icon_512_path.relative_to(REPO_ROOT)} (512x512, {icon_512_path.stat().st_size} B)")
    print(f"[ok] {feature_path.relative_to(REPO_ROOT)} (1024x500, {feature_path.stat().st_size} B)")

    # 2. Android launcher mipmaps (only if android/res exists or create it cleanly)
    if ANDROID_RES_DIR.exists():
        for folder, legacy_size, fg_size in MIPMAP_SPECS:
            target_dir = ANDROID_RES_DIR / folder
            target_dir.mkdir(parents=True, exist_ok=True)

            legacy = center_crop_resize(icon_img, legacy_size, legacy_size)
            legacy_path = target_dir / "ic_launcher.png"
            legacy.convert("RGB").save(legacy_path, "PNG", optimize=True)
            verify_png(legacy_path, legacy_size, legacy_size)

            round_icon = make_circle_icon(icon_img, legacy_size)
            round_path = target_dir / "ic_launcher_round.png"
            round_icon.save(round_path, "PNG", optimize=True)
            verify_png(round_path, legacy_size, legacy_size)

            fg_icon = make_adaptive_foreground(icon_img, fg_size)
            fg_path = target_dir / "ic_launcher_foreground.png"
            fg_icon.save(fg_path, "PNG", optimize=True)
            verify_png(fg_path, fg_size, fg_size)

            print(
                f"[ok] {folder}: ic_launcher({legacy_size}), ic_launcher_round({legacy_size}), ic_launcher_foreground({fg_size})"
            )

        values_dir = ANDROID_RES_DIR / "values"
        values_dir.mkdir(parents=True, exist_ok=True)
        bg_xml = values_dir / "ic_launcher_background.xml"
        bg_xml.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            '    <color name="ic_launcher_background">#4A220B</color>\n'
            "</resources>\n",
            encoding="utf-8",
        )
        print(f"[ok] {bg_xml.relative_to(REPO_ROOT)} (#4A220B)")
    else:
        print("[info] android/app/src/main/res not present yet; generated Play Store graphics only.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

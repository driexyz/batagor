#!/usr/bin/env python3
"""Master Mang Batagor Sundanese Gemini TTS WAV recordings into MP3 SFX clips.

Reads source WAV files from assets/audio/voice/ and outputs lightweight mono
44.1 kHz, 64 kbps CBR MP3 clips under assets/audio/voice_*.mp3.

Usage:
    python3 scripts/generate-voice-sfx.py
"""

from __future__ import annotations

import os
import subprocess

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(REPO_ROOT, "assets", "audio", "voice")
OUT_DIR = os.path.join(REPO_ROOT, "assets", "audio")

# (output filename, source wav filename, label)
VOICE_CLIPS = [
    ("voice_gaskeun.mp3", "batagor-gaskeun.wav", "Gaskeun!"),
    ("voice_raos_pisan.mp3", "batagor-raos pisan.wav", "Raos pisan!"),
    ("voice_mantap.mp3", "batagor-mantep.wav", "Mantep!"),
    ("voice_kade_lada.mp3", "batagor-kade lada.wav", "Kade lada!"),
    ("voice_aduh_tutung.mp3", "batagor-alah tutung.wav", "Alah tutung!"),
    ("voice_wilujeng_tuang.mp3", "batagor-mangga dileueut.wav", "Mangga dileueut!"),
    ("voice_hatur_nuhun.mp3", "batagor-hatur nuhun.wav", "Hatur nuhun!"),
]

def build_dsp_chain(silence_threshold_db: str = "-45dB") -> str:
    return (
        "highpass=f=85,"
        "equalizer=f=3000:t=q:w=1.2:g=1.5,"
        "acompressor=threshold=-18dB:ratio=2.5:attack=10:release=90,"
        "loudnorm=I=-14:TP=-1.5:LRA=7,"
        f"silenceremove=start_periods=1:start_threshold={silence_threshold_db}:start_silence=0.015,"
        "areverse,"
        f"silenceremove=start_periods=1:start_threshold={silence_threshold_db}:start_silence=0.06,"
        "afade=t=in:st=0:d=0.025,"
        "areverse"
    )


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return float(out)


def encode_all(bitrate: str, silence_threshold_db: str) -> tuple[int, list[tuple[str, float, float, int]]]:
    dsp = build_dsp_chain(silence_threshold_db)
    total_voice_bytes = 0
    results: list[tuple[str, float, float, int]] = []
    for out_name, src_name, _label in VOICE_CLIPS:
        src_path = os.path.join(SRC_DIR, src_name)
        mp3_path = os.path.join(OUT_DIR, out_name)
        if not os.path.isfile(src_path):
            raise FileNotFoundError(f"Missing source WAV: {src_path}")

        src_dur = probe_duration(src_path)
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                src_path,
                "-af",
                dsp,
                "-ac",
                "1",
                "-ar",
                "44100",
                "-b:a",
                bitrate,
                "-map_metadata",
                "-1",
                mp3_path,
            ],
            check=True,
        )
        size = os.path.getsize(mp3_path)
        dur = probe_duration(mp3_path)
        total_voice_bytes += size
        results.append((out_name, src_dur, dur, size))
    return total_voice_bytes, results


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    bitrate = "64k"
    threshold = "-45dB"
    total_voice_bytes, results = encode_all(bitrate, threshold)

    # Check if any clip was trimmed too aggressively (< 40% of source duration)
    if any(dur < src_dur * 0.4 or dur < 0.35 for _, src_dur, dur, _ in results):
        threshold = "-52dB"
        print(f"Loosening silence trim threshold to {threshold} to preserve tails...")
        total_voice_bytes, results = encode_all(bitrate, threshold)

    all_audio_bytes = sum(
        os.path.getsize(os.path.join(OUT_DIR, f))
        for f in os.listdir(OUT_DIR)
        if f.endswith(".mp3")
    )
    if all_audio_bytes > 300 * 1024:
        bitrate = "48k"
        print(f"Total audio {all_audio_bytes / 1024:.1f} KB > 300 KB; re-encoding at {bitrate}...")
        total_voice_bytes, results = encode_all(bitrate, threshold)
        all_audio_bytes = sum(
            os.path.getsize(os.path.join(OUT_DIR, f))
            for f in os.listdir(OUT_DIR)
            if f.endswith(".mp3")
        )

    for out_name, src_dur, dur, size in results:
        print(f"  {out_name:28s} {src_dur:4.2f}s -> {dur:4.2f}s  {size / 1024:5.1f} KB  ({bitrate}, {threshold})")
    print(f"Voice SFX total: {total_voice_bytes / 1024:.1f} KB")
    print(f"All MP3 audio total: {all_audio_bytes / 1024:.1f} KB / 350.0 KB")


if __name__ == "__main__":
    main()

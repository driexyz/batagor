#!/usr/bin/env python3
"""Generate crisp, warm Mang Batagor Sundanese voice SFX MP3 clips.

Uses espeak-ng (-v id) piped through an ffmpeg studio voice DSP chain to
produce lightweight mono 44.1 kHz, 40 kbps CBR MP3 clips under assets/audio/.

Usage:
    python3 scripts/generate-voice-sfx.py
"""

from __future__ import annotations

import os
import subprocess
import tempfile

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO_ROOT, "assets", "audio")

# (filename, espeak text, pitch 0-99, speed wpm, amplitude 0-200)
VOICE_CLIPS = [
    ("voice_gaskeun.mp3", "Gas keun!", 62, 168, 175),
    ("voice_raos_pisan.mp3", "Ra-os pisan!", 56, 156, 175),
    ("voice_mantap.mp3", "Man-tap!", 58, 164, 175),
    ("voice_kade_lada.mp3", "Ka-de, la-da!", 68, 172, 175),
    ("voice_aduh_tutung.mp3", "A-duh, tu-tung!", 48, 152, 175),
    ("voice_wilujeng_tuang.mp3", "Wi-lu-jeng tu-ang!", 52, 146, 175),
    ("voice_hatur_nuhun.mp3", "Ha-tur nu-hun!", 55, 154, 175),
]

DSP_CHAIN = (
    "highpass=f=105,"
    "equalizer=f=220:t=q:w=1.2:g=3.5,"
    "equalizer=f=2400:t=q:w=1.4:g=3.0,"
    "equalizer=f=4600:t=q:w=1.6:g=-3.5,"
    "lowpass=f=7200,"
    "acompressor=threshold=-16dB:ratio=3:attack=8:release=80,"
    "aecho=0.8:0.75:26:0.14,"
    "dynaudnorm,"
    "alimiter=limit=0.84,"
    "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,"
    "areverse,"
    "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04,"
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


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    total_voice_bytes = 0

    with tempfile.TemporaryDirectory() as tmp:
        for filename, text, pitch, speed, amp in VOICE_CLIPS:
            wav_path = os.path.join(tmp, filename.replace(".mp3", ".wav"))
            mp3_path = os.path.join(OUT_DIR, filename)

            subprocess.run(
                [
                    "espeak-ng",
                    "-v",
                    "id",
                    "-p",
                    str(pitch),
                    "-s",
                    str(speed),
                    "-a",
                    str(amp),
                    "-w",
                    wav_path,
                    text,
                ],
                check=True,
            )

            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    wav_path,
                    "-af",
                    DSP_CHAIN,
                    "-ac",
                    "1",
                    "-ar",
                    "44100",
                    "-b:a",
                    "40k",
                    "-map_metadata",
                    "-1",
                    mp3_path,
                ],
                check=True,
            )

            size = os.path.getsize(mp3_path)
            dur = probe_duration(mp3_path)
            total_voice_bytes += size
            print(f"  {filename:28s} {dur:4.2f}s  {size / 1024:5.1f} KB  ({text})")

    all_audio_bytes = sum(
        os.path.getsize(os.path.join(OUT_DIR, f))
        for f in os.listdir(OUT_DIR)
        if f.endswith(".mp3")
    )
    print(f"\nVoice clips total: {total_voice_bytes / 1024:.1f} KB")
    print(f"All assets/audio total: {all_audio_bytes / 1024:.1f} KB / 350.0 KB budget")


if __name__ == "__main__":
    main()

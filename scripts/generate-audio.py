#!/usr/bin/env python3
"""Procedural audio generator for Batagor Master (Bandung street-food arcade).

Synthesizes warm, crisp, zero-clipping mono 44.1 kHz MP3 assets (48 kbps CBR)
using only Python 3 stdlib + ffmpeg. Total assets/audio/ footprint stays well
under 350 KB.

Usage:
    python3 scripts/generate-audio.py
"""

from __future__ import annotations

import math
import os
import random
import struct
import subprocess
import tempfile
import wave
from typing import Callable, List, Sequence, Tuple

SR = 44100
TWO_PI = 2.0 * math.pi
BITRATE = "48k"

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO_ROOT, "assets", "audio")

# D Major / Sundanese-inspired pentatonic frequencies (Hz)
NOTES = {
    "E2": 82.41,
    "G2": 98.00,
    "A2": 110.00,
    "B2": 123.47,
    "D3": 146.83,
    "E3": 164.81,
    "G3": 196.00,
    "A3": 220.00,
    "B3": 246.94,
    "D4": 293.66,
    "E4": 329.63,
    "G4": 392.00,
    "A4": 440.00,
    "B4": 493.88,
    "D5": 587.33,
    "E5": 659.25,
    "G5": 783.99,
    "A5": 880.00,
    "B5": 987.77,
    "D6": 1174.66,
    "E6": 1318.51,
    "G6": 1567.98,
    "A6": 1760.00,
}


# ---------------------------------------------------------------------------
# Basic DSP helpers
# ---------------------------------------------------------------------------


def make_buf(duration_s: float) -> List[float]:
    return [0.0] * max(1, int(round(duration_s * SR)))


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def soft_clip(buf: List[float], drive: float = 1.6) -> None:
    """Smooth musical tanh soft-saturation."""
    norm = math.tanh(drive)
    for i, x in enumerate(buf):
        buf[i] = math.tanh(x * drive) / norm


def dc_block(buf: List[float], r: float = 0.995) -> None:
    """First-order DC-blocking highpass filter."""
    x_prev = 0.0
    y_prev = 0.0
    for i, x in enumerate(buf):
        y = x - x_prev + r * y_prev
        buf[i] = y
        x_prev = x
        y_prev = y


def apply_edge_fade(buf: List[float], fade_in_ms: float = 2.0, fade_out_ms: float = 8.0) -> None:
    """Apply smooth raised-cosine edge fades to eliminate clicks."""
    n = len(buf)
    fi = min(n, int(SR * fade_in_ms / 1000.0))
    fo = min(n, int(SR * fade_out_ms / 1000.0))
    for i in range(fi):
        g = 0.5 * (1.0 - math.cos(math.pi * (i / max(1, fi))))
        buf[i] *= g
    for i in range(fo):
        idx = n - 1 - i
        g = 0.5 * (1.0 - math.cos(math.pi * (i / max(1, fo))))
        buf[idx] *= g


def peak_db(buf: Sequence[float]) -> float:
    p = max((abs(x) for x in buf), default=0.0)
    return -120.0 if p <= 1e-6 else 20.0 * math.log10(p)


def rms_db(buf: Sequence[float]) -> float:
    if not buf:
        return -120.0
    mean_sq = sum(x * x for x in buf) / len(buf)
    return -120.0 if mean_sq <= 1e-12 else 10.0 * math.log10(mean_sq)


def normalize_peak(buf: List[float], target_dbfs: float = -1.5) -> None:
    p = max((abs(x) for x in buf), default=0.0)
    if p <= 1e-6:
        return
    gain = (10.0 ** (target_dbfs / 20.0)) / p
    for i in range(len(buf)):
        buf[i] *= gain


def mix_into(dst: List[float], src: Sequence[float], start_s: float = 0.0, gain: float = 1.0, wrap: bool = False) -> None:
    """Mix src into dst starting at start_s. If wrap=True, fold tail circularly for seamless loops."""
    n_dst = len(dst)
    offset = int(round(start_s * SR))
    if wrap:
        for i, s in enumerate(src):
            dst[(offset + i) % n_dst] += s * gain
    else:
        for i, s in enumerate(src):
            idx = offset + i
            if 0 <= idx < n_dst:
                dst[idx] += s * gain


class SVF:
    """Cytomic/TPT State Variable Filter — unconditionally stable during fast sweeps."""

    def __init__(self, cutoff_hz: float = 1000.0, q: float = 1.0) -> None:
        self.ic1eq = 0.0
        self.ic2eq = 0.0
        self.g = 0.0
        self.k = 1.0
        self.a1 = 0.0
        self.a2 = 0.0
        self.a3 = 0.0
        self.set_params(cutoff_hz, q)

    def set_params(self, cutoff_hz: float, q: float = 1.0) -> None:
        fc = clamp(cutoff_hz, 25.0, SR * 0.44)
        q_c = max(0.35, q)
        self.g = math.tan(math.pi * fc / SR)
        self.k = 1.0 / q_c
        self.a1 = 1.0 / (1.0 + self.g * (self.g + self.k))
        self.a2 = self.g * self.a1
        self.a3 = self.g * self.a2

    def process(self, x: float) -> Tuple[float, float, float]:
        """Return (lowpass, bandpass_normalized, highpass)."""
        v3 = x - self.ic2eq
        v1 = self.a1 * self.ic1eq + self.a2 * v3
        v2 = self.ic2eq + self.a2 * self.ic1eq + self.a3 * v3
        self.ic1eq = 2.0 * v1 - self.ic1eq
        self.ic2eq = 2.0 * v2 - self.ic2eq
        lp = v2
        bp = v1
        hp = x - self.k * v1 - v2
        return lp, bp, hp


def add_bamboo_room(buf: List[float], wet: float = 0.16, wrap: bool = False) -> None:
    """Tasteful short warm wooden-stall early reflections + damped feedback tap."""
    taps = [
        (0.017, 0.42),
        (0.029, 0.31),
        (0.043, 0.24),
        (0.067, 0.17),
        (0.097, 0.12),
    ]
    n = len(buf)
    reverb = [0.0] * n
    for delay_s, amp in taps:
        d = int(round(delay_s * SR))
        if wrap:
            for i in range(n):
                reverb[(i + d) % n] += buf[i] * amp
        else:
            for i in range(n - d):
                reverb[i + d] += buf[i] * amp

    # Soft lowpass warmth on reflections
    svf = SVF(3200.0, 0.7)
    for i in range(n):
        lp, _, _ = svf.process(reverb[i])
        reverb[i] = lp

    # Gentle highpass so bass stays tight
    dc_block(reverb, 0.99)
    for i in range(n):
        buf[i] += reverb[i] * wet


def tri(phase: float) -> float:
    """Unit-amplitude triangle wave for phase in radians."""
    t = (phase / TWO_PI) % 1.0
    if t < 0.25:
        return 4.0 * t
    if t < 0.75:
        return 2.0 - 4.0 * t
    return 4.0 * t - 4.0


def saw(phase: float) -> float:
    """Unit-amplitude sawtooth wave for phase in radians."""
    return 2.0 * ((phase / TWO_PI) % 1.0) - 1.0


# ---------------------------------------------------------------------------
# Instrument synthesizers (Sundanese street-food arcade palette)
# ---------------------------------------------------------------------------


def synth_angklung(
    freq: float,
    dur: float,
    rng: random.Random,
    shake_rate: float = 14.5,
    vel: float = 1.0,
    octave_pair: float = 0.62,
    bright: float = 1.0,
    single_tap: bool = False,
) -> List[float]:
    """Authentic bamboo angklung: octave-paired hollow tubes shaken with rapid rattle."""
    n = int(round(dur * SR))
    out = [0.0] * n

    # Slight organic tuning spread between the two bamboo tubes
    f1 = freq * (1.0 + rng.uniform(-0.0025, 0.0025))
    f2 = freq * 2.0 * (1.0 + rng.uniform(-0.004, 0.004))
    f3 = freq * 2.98

    # Generate discrete rattle strike times (hand-shaking hits both sides of frame)
    strikes: List[Tuple[int, float]] = []
    if single_tap:
        strikes.append((0, 1.0))
    else:
        t = 0.0
        idx = 0
        period = 1.0 / shake_rate
        while t < dur * 0.72:
            jitter = rng.uniform(-0.004, 0.004) if idx > 0 else 0.0
            ts = max(0.0, t + jitter)
            s_idx = int(round(ts * SR))
            if s_idx < n:
                # Slight crescendo then taper as hand finishes shaking
                progress = t / max(0.05, dur * 0.72)
                amp = (0.78 + 0.22 * math.sin(min(1.0, progress * 1.4) * math.pi)) * (1.0 - 0.35 * progress)
                if idx == 0:
                    amp *= 1.05
                strikes.append((s_idx, amp))
            t += period
            idx += 1

    # Excite a resonant hollow-tube envelope from strikes
    env_main = 0.0
    env_upper = 0.0
    env_clack = 0.0
    dec_main = math.exp(-1.0 / (SR * (0.042 if not single_tap else 0.095)))
    dec_upper = math.exp(-1.0 / (SR * 0.028))
    dec_clack = math.exp(-1.0 / (SR * 0.006))

    ph1 = rng.uniform(0.0, TWO_PI)
    ph2 = rng.uniform(0.0, TWO_PI)
    ph3 = rng.uniform(0.0, TWO_PI)
    dph1 = TWO_PI * f1 / SR
    dph2 = TWO_PI * f2 / SR
    dph3 = TWO_PI * f3 / SR

    strike_ptr = 0
    clack_svf = SVF(clamp(freq * 2.2, 700.0, 4200.0), 3.0)
    tail_start = int(n * 0.72)

    for i in range(n):
        if strike_ptr < len(strikes) and i == strikes[strike_ptr][0]:
            s_amp = strikes[strike_ptr][1]
            env_main = min(1.35, env_main + 0.75 * s_amp)
            env_upper = min(1.2, env_upper + 0.65 * s_amp)
            env_clack = 0.9 * s_amp
            strike_ptr += 1

        # Smooth tail decay after shaking stops
        if i > tail_start:
            fade = (1.0 - (i - tail_start) / max(1, n - tail_start)) ** 1.6
        else:
            fade = 1.0

        tone = (
            math.sin(ph1) * 0.78
            + 0.16 * math.sin(ph1 * 2.0 + 0.15) * bright
            + octave_pair * env_upper * (0.42 * math.sin(ph2) + 0.12 * tri(ph2))
            + 0.08 * bright * env_upper * math.sin(ph3)
        )
        # Bamboo frame knock noise transient on each shake
        _, bp, _ = clack_svf.process(rng.uniform(-1.0, 1.0))
        knock = bp * env_clack * 0.28 * bright

        out[i] = (tone * env_main + knock) * fade * vel

        env_main *= dec_main
        env_upper *= dec_upper
        env_clack *= dec_clack
        ph1 += dph1
        ph2 += dph2
        ph3 += dph3

    apply_edge_fade(out, fade_in_ms=1.5, fade_out_ms=12.0)
    return out


def synth_marimba(freq: float, dur: float, rng: random.Random, vel: float = 1.0) -> List[float]:
    """Warm wooden bamboo-marimba / calung tone for bassy melody & UI plonks."""
    n = int(round(dur * SR))
    out = [0.0] * n
    ph1 = 0.0
    ph2 = 0.0
    ph3 = 0.0
    dph1 = TWO_PI * freq / SR
    dph2 = TWO_PI * (freq * 3.96) / SR  # characteristic wooden bar overtone (~4th)
    dph3 = TWO_PI * (freq * 2.0) / SR
    attack_s = int(SR * 0.0025)
    knock_svf = SVF(clamp(freq * 3.1, 900.0, 4600.0), 2.5)
    tau1 = max(0.03, dur * 0.34)
    tau2 = 0.022
    tau3 = max(0.02, dur * 0.16)
    for i in range(n):
        t = i / SR
        att = i / max(1, attack_s) if i < attack_s else 1.0
        e1 = math.exp(-t / tau1)
        e2 = math.exp(-t / tau2)
        e3 = math.exp(-t / tau3)
        ek = math.exp(-t / 0.0045)
        _, bp, _ = knock_svf.process(rng.uniform(-1.0, 1.0))
        val = (
            math.sin(ph1) * 0.85 * e1
            + math.sin(ph3) * 0.22 * e3
            + math.sin(ph2) * 0.14 * e2
            + bp * 0.18 * ek
        )
        out[i] = val * att * vel
        ph1 += dph1
        ph2 += dph2
        ph3 += dph3
    apply_edge_fade(out, fade_in_ms=1.0, fade_out_ms=6.0)
    return out


def synth_kendang_dong(rng: random.Random, vel: float = 1.0) -> List[float]:
    """Low warm Sundanese kendang belly hit."""
    dur = 0.19
    n = int(round(dur * SR))
    out = [0.0] * n
    ph = 0.0
    slap_svf = SVF(420.0, 1.8)
    for i in range(n):
        t = i / SR
        freq = 86.0 + 98.0 * math.exp(-t / 0.024)
        ph += TWO_PI * freq / SR
        env = math.exp(-t / 0.072)
        att = min(1.0, t / 0.002)
        body = math.sin(ph) * 0.82 + tri(ph * 0.5) * 0.10 + math.sin(ph * 2.0) * 0.12 * math.exp(-t / 0.022)
        _, bp, _ = slap_svf.process(rng.uniform(-1.0, 1.0))
        slap = bp * 0.34 * math.exp(-t / 0.009)
        out[i] = (body * env + slap) * att * vel
    apply_edge_fade(out, fade_in_ms=1.0, fade_out_ms=8.0)
    return out


def synth_kendang_tak(rng: random.Random, vel: float = 1.0) -> List[float]:
    """Crisp high Sundanese kendang edge slap."""
    dur = 0.085
    n = int(round(dur * SR))
    out = [0.0] * n
    ph = 0.0
    svf = SVF(1950.0, 2.3)
    for i in range(n):
        t = i / SR
        freq = 265.0 + 185.0 * math.exp(-t / 0.011)
        ph += TWO_PI * freq / SR
        env = math.exp(-t / 0.026)
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        snap = bp * 0.65 * math.exp(-t / 0.012)
        out[i] = (math.sin(ph) * 0.52 * env + snap) * min(1.0, t / 0.001) * vel
    apply_edge_fade(out, fade_in_ms=0.8, fade_out_ms=5.0)
    return out


def synth_kecrek(rng: random.Random, vel: float = 1.0) -> List[float]:
    """Subtle light street-cart bamboo shaker / kecrek tick."""
    dur = 0.055
    n = int(round(dur * SR))
    out = [0.0] * n
    svf = SVF(4600.0, 2.2)
    for i in range(n):
        t = i / SR
        env = math.exp(-t / 0.011) * min(1.0, t / 0.0015)
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        out[i] = bp * env * vel
    apply_edge_fade(out, fade_in_ms=0.5, fade_out_ms=4.0)
    return out


# ---------------------------------------------------------------------------
# Sound effects (12 SFX) + seamless BGM loop (1)
# ---------------------------------------------------------------------------


def gen_swipe(rng: random.Random, dur: float, f_start: float, f_end: float, air_start: float, air_end: float, q: float, peak_pos: float, whistle_f0: float, whistle_f1: float) -> List[float]:
    n = int(round(dur * SR))
    buf = [0.0] * n
    svf1 = SVF(f_start, q)
    svf2 = SVF(air_start, 1.3)
    ph = 0.0
    for i in range(n):
        u = i / max(1, n - 1)
        # Asymmetric smooth whoosh envelope peaking early
        if u < peak_pos:
            env = math.sin(0.5 * math.pi * (u / peak_pos)) ** 1.3
        else:
            env = math.cos(0.5 * math.pi * ((u - peak_pos) / (1.0 - peak_pos))) ** 1.8

        # Exponential sweep feels natural to human ears
        f1 = f_start * ((f_end / f_start) ** (u ** 0.85))
        f2 = air_start * ((air_end / air_start) ** u)
        svf1.set_params(f1, q)
        svf2.set_params(f2, 1.3)

        noise = rng.uniform(-1.0, 1.0)
        _, bp1, _ = svf1.process(noise)
        _, bp2, _ = svf2.process(rng.uniform(-1.0, 1.0))

        wf = whistle_f0 * ((whistle_f1 / whistle_f0) ** u)
        ph += TWO_PI * wf / SR
        whistle = math.sin(ph) * 0.06

        buf[i] = (bp1 * 0.85 + bp2 * 0.42 + whistle) * env

    dc_block(buf, 0.992)
    apply_edge_fade(buf, fade_in_ms=2.5, fade_out_ms=6.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_swipe_1() -> List[float]:
    rng = random.Random(101)
    return gen_swipe(rng, 0.14, 3600.0, 950.0, 5800.0, 2200.0, q=2.2, peak_pos=0.28, whistle_f0=2100.0, whistle_f1=780.0)


def gen_swipe_2() -> List[float]:
    rng = random.Random(102)
    return gen_swipe(rng, 0.16, 4600.0, 1450.0, 6800.0, 2600.0, q=2.6, peak_pos=0.22, whistle_f0=2750.0, whistle_f1=1080.0)


def gen_slice_crunch() -> List[float]:
    """Crispy fried-tofu batter crackles + juicy knife bite + subtle peanut-sauce plop."""
    rng = random.Random(103)
    dur = 0.18
    buf = make_buf(dur)
    n = len(buf)

    # Layer 1: tight initial knife bite noise sweep
    bite_svf = SVF(1650.0, 1.6)
    for i in range(int(SR * 0.085)):
        t = i / SR
        u = t / 0.085
        bite_svf.set_params(1650.0 * (0.42 ** u), 1.6)
        _, bp, _ = bite_svf.process(rng.uniform(-1.0, 1.0))
        env = min(1.0, t / 0.002) * math.exp(-t / 0.022)
        buf[i] += bp * env * 0.85

    # Layer 2: crispy fried-tofu micro-crackles
    crackle_times = [0.000, 0.011, 0.023, 0.036, 0.052, 0.068, 0.086]
    for idx, ct in enumerate(crackle_times):
        center_f = rng.uniform(2400.0, 6200.0)
        c_svf = SVF(center_f, rng.uniform(2.2, 4.0))
        c_dur = rng.uniform(0.010, 0.018)
        c_len = int(SR * c_dur)
        start = int(SR * ct)
        amp = (1.0 - 0.10 * idx) * rng.uniform(0.55, 0.95)
        for j in range(c_len):
            pos = start + j
            if pos >= n:
                break
            tj = j / SR
            env = min(1.0, tj / 0.001) * math.exp(-tj / (c_dur * 0.34))
            _, bp, _ = c_svf.process(rng.uniform(-1.0, 1.0))
            buf[pos] += bp * env * amp * 0.72

    # Layer 3: meaty tofu cut thump + playful peanut-sauce drop plop
    ph_thump = 0.0
    for i in range(int(SR * 0.09)):
        t = i / SR
        freq = 92.0 + 185.0 * math.exp(-t / 0.015)
        ph_thump += TWO_PI * freq / SR
        env = min(1.0, t / 0.0015) * math.exp(-t / 0.028)
        buf[i] += math.sin(ph_thump) * env * 0.58

    ph_plop = 0.0
    plop_start = int(SR * 0.032)
    for i in range(int(SR * 0.09)):
        pos = plop_start + i
        if pos >= n:
            break
        t = i / SR
        u = t / 0.09
        # Gentle upward bubble-plop arc
        freq = 185.0 + 165.0 * math.sin(math.pi * min(1.0, u * 1.15)) - 45.0 * u
        ph_plop += TWO_PI * freq / SR
        env = math.sin(math.pi * u) ** 1.1 * math.exp(-t / 0.055)
        buf[pos] += math.sin(ph_plop) * env * 0.25

    dc_block(buf, 0.992)
    soft_clip(buf, drive=1.45)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=8.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_combo_angklung() -> List[float]:
    """Joyful Sundanese pentatonic angklung shaken run: D5, E5, G5, A5, B5."""
    rng = random.Random(104)
    dur = 0.45
    buf = make_buf(dur)
    seq = [
        ("D5", 0.000, 0.28, 0.85),
        ("E5", 0.042, 0.28, 0.88),
        ("G5", 0.084, 0.30, 0.94),
        ("A5", 0.126, 0.30, 0.98),
        ("B5", 0.168, 0.28, 1.00),
    ]
    for name, start, ndur, vel in seq:
        note = synth_angklung(NOTES[name], ndur, rng, shake_rate=15.5, vel=vel, octave_pair=0.65, bright=1.05)
        mix_into(buf, note, start)
    add_bamboo_room(buf, wet=0.18)
    dc_block(buf)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=22.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_fever_start() -> List[float]:
    """Exhilarating Bumbu Frenzy rising angklung arpeggio + golden shimmer chord."""
    rng = random.Random(105)
    dur = 0.75
    buf = make_buf(dur)

    arp = [
        ("D4", 0.000, 0.24, 0.72),
        ("G4", 0.046, 0.24, 0.76),
        ("A4", 0.092, 0.24, 0.80),
        ("B4", 0.138, 0.24, 0.84),
        ("D5", 0.184, 0.26, 0.88),
        ("E5", 0.230, 0.26, 0.92),
        ("G5", 0.276, 0.28, 0.96),
        ("A5", 0.322, 0.28, 1.00),
    ]
    for name, start, ndur, vel in arp:
        note = synth_angklung(NOTES[name], ndur, rng, shake_rate=16.5, vel=vel, bright=1.1)
        mix_into(buf, note, start)

    # Shimmering rising sizzle swell leading into the burst chord
    swell_n = int(SR * 0.42)
    svf = SVF(1800.0, 1.8)
    for i in range(swell_n):
        u = i / max(1, swell_n - 1)
        svf.set_params(1800.0 + 5200.0 * (u ** 1.4), 1.8)
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        env = (u ** 2.2) * (1.0 - max(0.0, (u - 0.88) / 0.12))
        buf[i] += bp * env * 0.30

    # Radiant pentatonic climax chord (D5 + A5 + D6 + E6 + G6 shimmer)
    chord_start = 0.365
    chord_dur = 0.385
    chord_notes = [("D5", 0.65), ("A5", 0.62), ("D6", 0.78), ("E6", 0.34), ("G6", 0.24)]
    for name, amp in chord_notes:
        ang = synth_angklung(NOTES[name], chord_dur, rng, shake_rate=14.0, vel=amp * 0.75, octave_pair=0.45, bright=1.15)
        mix_into(buf, ang, chord_start)
        # Delicate sparkling bell partial
        bell_n = int(SR * chord_dur)
        bell = [0.0] * bell_n
        f = NOTES[name]
        ph = 0.0
        for i in range(bell_n):
            t = i / SR
            ph += TWO_PI * f / SR
            bell[i] = (math.sin(ph) * 0.7 + tri(ph * 2.0) * 0.18) * math.exp(-t / 0.20) * min(1.0, t / 0.004) * amp * 0.36
        mix_into(buf, bell, chord_start)

    add_bamboo_room(buf, wet=0.22)
    dc_block(buf)
    soft_clip(buf, drive=1.2)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=28.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_golden_hit() -> List[float]:
    """Sparkling golden coin/bell ping in D-pentatonic (A5 -> D6 + airy glints)."""
    rng = random.Random(106)
    dur = 0.28
    buf = make_buf(dur)

    def add_ping(freq: float, start_s: float, p_dur: float, amp: float) -> None:
        n = int(round(p_dur * SR))
        p_buf = [0.0] * n
        ph1 = 0.0
        ph2 = 0.0
        ph3 = 0.0
        for i in range(n):
            t = i / SR
            ph1 += TWO_PI * freq / SR
            ph2 += TWO_PI * (freq * 2.0) / SR
            ph3 += TWO_PI * (freq * 3.005) / SR
            att = min(1.0, t / 0.0018)
            val = (
                math.sin(ph1) * 0.74 * math.exp(-t / (p_dur * 0.42))
                + tri(ph2) * 0.28 * math.exp(-t / (p_dur * 0.26))
                + math.sin(ph3) * 0.14 * math.exp(-t / (p_dur * 0.14))
            )
            p_buf[i] = val * att * amp
        mix_into(buf, p_buf, start_s)

    add_ping(NOTES["A5"], 0.000, 0.16, 0.85)
    add_ping(NOTES["D6"], 0.056, 0.224, 1.00)
    add_ping(NOTES["A6"], 0.058, 0.16, 0.26)
    # Tiny delicate sparkle noise glint
    svf = SVF(6800.0, 4.0)
    for i in range(int(SR * 0.04)):
        t = i / SR
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        buf[int(SR * 0.056) + i] += bp * math.exp(-t / 0.010) * 0.12

    add_bamboo_room(buf, wet=0.14)
    dc_block(buf)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=16.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_gosong_cough() -> List[float]:
    """Comical burnt-toast descending wah/buzz + charcoal 'pff-cough' sizzle thud."""
    rng = random.Random(107)
    dur = 0.32
    buf = make_buf(dur)
    n = len(buf)

    # Layer 1: goofy descending low wah/buzz
    ph = 0.0
    wah = SVF(920.0, 3.2)
    for i in range(n):
        t = i / SR
        u = t / dur
        wobble = 1.0 + 0.07 * math.sin(TWO_PI * 10.5 * t)
        freq = (82.0 + 148.0 * math.exp(-t / 0.115)) * wobble
        ph += TWO_PI * freq / SR
        wah_fc = 240.0 + 740.0 * math.exp(-t / 0.088) * (0.85 + 0.15 * math.sin(TWO_PI * 9.0 * t))
        wah.set_params(wah_fc, 3.2)
        raw = 0.62 * saw(ph) + 0.45 * tri(ph * 0.5)
        lp, _, _ = wah.process(raw)
        env = min(1.0, t / 0.005) * (1.0 - u ** 2.2) * 0.72
        buf[i] += lp * env

    # Layer 2: dull burnt-pan thud
    ph_t = 0.0
    for i in range(int(SR * 0.12)):
        t = i / SR
        freq = 48.0 + 74.0 * math.exp(-t / 0.024)
        ph_t += TWO_PI * freq / SR
        env = min(1.0, t / 0.002) * math.exp(-t / 0.042)
        buf[i] += math.sin(ph_t) * env * 0.70

    # Layer 3: comical two-puff charcoal cough sizzle ("pff-kh!")
    for start_s, p_dur, f0, f1, amp in [
        (0.015, 0.085, 1300.0, 580.0, 0.45),
        (0.115, 0.125, 1650.0, 480.0, 0.58),
    ]:
        p_len = int(SR * p_dur)
        st = int(SR * start_s)
        svf = SVF(f0, 2.0)
        for j in range(p_len):
            pos = st + j
            if pos >= n:
                break
            u = j / max(1, p_len - 1)
            svf.set_params(f0 * ((f1 / f0) ** u), 2.0)
            _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
            env = math.sin(math.pi * u) ** 0.7 * (1.0 - 0.3 * u)
            buf[pos] += bp * env * amp

    dc_block(buf)
    soft_clip(buf, drive=1.4)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=14.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_cabai_boom() -> List[float]:
    """Fiery chili sizzle escalating into a punchy low arcade boom + ember crackles."""
    rng = random.Random(108)
    dur = 0.65
    buf = make_buf(dur)
    n = len(buf)

    # Phase 1: escalating spicy sizzle fuse (0.00 -> 0.165s)
    fuse_n = int(SR * 0.165)
    fuse_svf = SVF(1600.0, 2.1)
    for i in range(fuse_n):
        u = i / max(1, fuse_n - 1)
        fuse_svf.set_params(1600.0 + 4400.0 * (u ** 1.5), 2.1)
        _, bp, _ = fuse_svf.process(rng.uniform(-1.0, 1.0))
        pop = 1.8 if rng.random() < 0.006 else 1.0
        env = (0.28 + 0.72 * (u ** 1.3)) * 0.58
        buf[i] += bp * env * pop

    # Phase 2: punchy sub-bass arcade boom starting at 0.145s
    boom_start = int(SR * 0.145)
    boom_n = n - boom_start
    ph = 0.0
    blast_svf = SVF(1100.0, 1.0)
    for j in range(boom_n):
        pos = boom_start + j
        t = j / SR
        u = j / max(1, boom_n - 1)
        # Pitch drops sharply from punchy mid-low down to warm rumble
        freq = 36.0 + 135.0 * math.exp(-t / 0.048)
        ph += TWO_PI * freq / SR
        sub = math.sin(ph) * 0.95 + math.sin(ph * 2.0) * 0.30 * math.exp(-t / 0.055)
        sub_env = min(1.0, t / 0.003) * math.exp(-t / 0.19)

        # Low-mid blast crunch noise sweeping down
        blast_svf.set_params(140.0 + 1200.0 * math.exp(-t / 0.10), 0.9)
        lp, _, _ = blast_svf.process(rng.uniform(-1.0, 1.0))
        blast_env = min(1.0, t / 0.002) * math.exp(-t / 0.16)

        buf[pos] += (sub * sub_env * 1.1 + lp * blast_env * 1.25) * (1.0 - max(0.0, (u - 0.85) / 0.15))

    # Fiery trailing chili ember crackles after blast peak
    for _ in range(18):
        ct = rng.uniform(0.18, 0.56)
        c_start = int(SR * ct)
        c_len = int(SR * rng.uniform(0.006, 0.015))
        c_svf = SVF(rng.uniform(2600.0, 6200.0), 3.2)
        c_amp = rng.uniform(0.15, 0.38) * math.exp(-(ct - 0.18) / 0.25)
        for k in range(c_len):
            pos = c_start + k
            if pos >= n:
                break
            tk = k / SR
            _, bp, _ = c_svf.process(rng.uniform(-1.0, 1.0))
            buf[pos] += bp * math.exp(-tk / 0.004) * c_amp

    dc_block(buf)
    normalize_peak(buf, 0.0)
    soft_clip(buf, drive=1.75)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=25.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_miss_drop() -> List[float]:
    """Gentle descending wooden marimba/woodblock plonk when a snack falls unsliced."""
    rng = random.Random(109)
    dur = 0.28
    buf = make_buf(dur)

    # Soft "plok-bloop" falling fourth: G4 -> D4 (gentle droop on 2nd knock)
    n1 = synth_marimba(NOTES["G4"], 0.12, rng, vel=0.78)
    mix_into(buf, n1, 0.000)

    n2_len = int(SR * 0.185)
    n2 = [0.0] * n2_len
    ph = 0.0
    ph_wood = 0.0
    f0 = NOTES["D4"]
    svf = SVF(950.0, 2.2)
    for i in range(n2_len):
        t = i / SR
        freq = f0 * (1.0 - 0.13 * (1.0 - math.exp(-t / 0.08)))
        ph += TWO_PI * freq / SR
        ph_wood += TWO_PI * (freq * 3.0) / SR
        att = min(1.0, t / 0.002)
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        val = math.sin(ph) * 0.88 * math.exp(-t / 0.072) + math.sin(ph_wood) * 0.14 * math.exp(-t / 0.022) + bp * 0.18 * math.exp(-t / 0.005)
        n2[i] = val * att * 0.85
    mix_into(buf, n2, 0.092)

    add_bamboo_room(buf, wet=0.10)
    dc_block(buf)
    apply_edge_fade(buf, fade_in_ms=1.5, fade_out_ms=14.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_ui_tap() -> List[float]:
    """Crisp soft wooden click for UI buttons."""
    rng = random.Random(110)
    dur = 0.08
    buf = make_buf(dur)
    ph1 = 0.0
    ph2 = 0.0
    svf = SVF(2200.0, 2.4)
    for i in range(len(buf)):
        t = i / SR
        f1 = 520.0 + 250.0 * math.exp(-t / 0.008)
        ph1 += TWO_PI * f1 / SR
        ph2 += TWO_PI * 1480.0 / SR
        att = min(1.0, t / 0.0014)
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        buf[i] = (
            math.sin(ph1) * 0.86 * math.exp(-t / 0.015)
            + math.sin(ph2) * 0.24 * math.exp(-t / 0.007)
            + bp * 0.34 * math.exp(-t / 0.0038)
        ) * att
    dc_block(buf, 0.99)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=6.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_ui_unlock() -> List[float]:
    """Celebratory ascending Sundanese chime fanfare for unlocks & revisit rewards."""
    rng = random.Random(111)
    dur = 0.55
    buf = make_buf(dur)
    fanfare = [
        ("D5", 0.000, 0.20, 0.78),
        ("E5", 0.072, 0.20, 0.82),
        ("G5", 0.144, 0.22, 0.88),
        ("A5", 0.216, 0.24, 0.94),
        ("D6", 0.288, 0.262, 1.00),
    ]
    for name, start, ndur, vel in fanfare:
        ang = synth_angklung(NOTES[name], ndur, rng, shake_rate=15.0, vel=vel * 0.65, bright=1.08)
        mar = synth_marimba(NOTES[name], ndur * 0.9, rng, vel=vel * 0.55)
        mix_into(buf, ang, start)
        mix_into(buf, mar, start)

    # Golden sparkle tail chord
    for name, amp in [("G5", 0.24), ("A5", 0.30), ("D6", 0.42), ("A6", 0.14)]:
        n_len = int(SR * 0.26)
        tail = [0.0] * n_len
        ph = 0.0
        f = NOTES[name]
        for i in range(n_len):
            t = i / SR
            ph += TWO_PI * f / SR
            tail[i] = math.sin(ph) * math.exp(-t / 0.14) * min(1.0, t / 0.004) * amp
        mix_into(buf, tail, 0.288)

    add_bamboo_room(buf, wet=0.18)
    dc_block(buf)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=24.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_game_over() -> List[float]:
    """Playful warm arcade brass/angklung descending cadence (encouraging, not harsh)."""
    rng = random.Random(112)
    dur = 0.90
    buf = make_buf(dur)

    def synth_warm_brass(freq: float, n_dur: float, vel: float = 1.0) -> List[float]:
        n = int(round(n_dur * SR))
        out = [0.0] * n
        ph = 0.0
        svf = SVF(clamp(freq * 2.2, 420.0, 2200.0), 0.9)
        for i in range(n):
            t = i / SR
            u = t / n_dur
            vib = 1.0 + 0.0045 * math.sin(TWO_PI * 5.2 * t) * min(1.0, t / 0.12)
            ph += TWO_PI * freq * vib / SR
            raw = 0.55 * saw(ph) + 0.50 * tri(ph) + 0.25 * math.sin(ph)
            fc = freq * (1.5 + 2.1 * math.exp(-t / 0.09))
            svf.set_params(clamp(fc, 380.0, 2400.0), 0.85)
            lp, _, _ = svf.process(raw)
            att = min(1.0, t / 0.018)
            rel = (1.0 - max(0.0, (u - 0.62) / 0.38)) ** 1.3
            out[i] = lp * att * rel * vel
        return out

    cadence = [
        ("B4", 0.00, 0.20, 0.72),
        ("A4", 0.17, 0.20, 0.72),
        ("G4", 0.34, 0.20, 0.74),
    ]
    for name, start, ndur, vel in cadence:
        mix_into(buf, synth_warm_brass(NOTES[name], ndur, vel * 0.65), start)
        mix_into(buf, synth_angklung(NOTES[name], ndur + 0.06, rng, shake_rate=13.5, vel=vel * 0.52, single_tap=False), start)

    # Settled warm home chord: D4 + A4 + D5
    chord_start = 0.51
    chord_dur = 0.39
    for name, amp in [("D4", 0.62), ("A4", 0.50), ("D5", 0.44)]:
        mix_into(buf, synth_warm_brass(NOTES[name], chord_dur, amp * 0.62), chord_start)
        mix_into(buf, synth_angklung(NOTES[name], chord_dur, rng, shake_rate=12.5, vel=amp * 0.40, octave_pair=0.45), chord_start)

    add_bamboo_room(buf, wet=0.20)
    dc_block(buf)
    apply_edge_fade(buf, fade_in_ms=3.0, fade_out_ms=32.0)
    normalize_peak(buf, -1.5)
    return buf


def gen_bgm_gerobak() -> List[float]:
    """Cheerful 16.0s seamless Bandung street-food arcade loop at 120 BPM (8 bars of 4/4)."""
    rng = random.Random(2025)
    bpm = 120.0
    beat_s = 60.0 / bpm  # 0.500 s exactly
    bars = 8
    total_beats = bars * 4  # 32 beats
    dur = total_beats * beat_s  # 16.000 s exact (705,600 samples)
    buf = make_buf(dur)

    # 1) Lead melody: jaunty woody angklung / calung-marimba in D Major pentatonic
    # (note, beat_pos, len_beats, vel)
    melody: List[Tuple[str, float, float, float]] = [
        # Bar 1
        ("D5", 0.0, 0.75, 0.92), ("B4", 1.0, 0.45, 0.78), ("A4", 1.5, 0.45, 0.80),
        ("G4", 2.0, 0.75, 0.86), ("A4", 3.0, 0.45, 0.76), ("B4", 3.5, 0.45, 0.82),
        # Bar 2
        ("A4", 4.0, 0.75, 0.90), ("G4", 5.0, 0.45, 0.78), ("E4", 5.5, 0.45, 0.76),
        ("G4", 6.0, 0.85, 0.86), ("A4", 7.0, 0.85, 0.88),
        # Bar 3
        ("B4", 8.0, 0.75, 0.90), ("A4", 9.0, 0.45, 0.80), ("G4", 9.5, 0.45, 0.78),
        ("A4", 10.0, 0.45, 0.82), ("B4", 10.5, 0.45, 0.85), ("D5", 11.0, 0.85, 0.95),
        # Bar 4
        ("E5", 12.0, 0.75, 0.94), ("D5", 13.0, 0.45, 0.84), ("B4", 13.5, 0.45, 0.80),
        ("A4", 14.0, 1.35, 0.84), ("G4", 15.5, 0.42, 0.76),
        # Bar 5 (B-section bright lift)
        ("D5", 16.0, 0.75, 0.95), ("E5", 17.0, 0.45, 0.86), ("D5", 17.5, 0.45, 0.84),
        ("B4", 18.0, 0.75, 0.86), ("D5", 19.0, 0.85, 0.92),
        # Bar 6
        ("E5", 20.0, 0.75, 0.96), ("D5", 21.0, 0.45, 0.86), ("B4", 21.5, 0.45, 0.80),
        ("G4", 22.0, 0.75, 0.86), ("A4", 23.0, 0.45, 0.80), ("B4", 23.5, 0.45, 0.86),
        # Bar 7 (playful bounce)
        ("A4", 24.0, 0.45, 0.86), ("G4", 24.5, 0.45, 0.80), ("E4", 25.0, 0.45, 0.78), ("G4", 25.5, 0.45, 0.82),
        ("A4", 26.0, 0.45, 0.84), ("B4", 26.5, 0.45, 0.88), ("D5", 27.0, 0.45, 0.95), ("B4", 27.5, 0.45, 0.84),
        # Bar 8 (turnaround resolving cleanly into bar 1 D5)
        ("A4", 28.0, 0.75, 0.90), ("G4", 29.0, 0.45, 0.82), ("E4", 29.5, 0.45, 0.78),
        ("D4", 30.0, 0.45, 0.76), ("E4", 30.5, 0.45, 0.80), ("G4", 31.0, 0.45, 0.84), ("A4", 31.5, 0.45, 0.90),
    ]
    for name, beat_pos, len_beats, vel in melody:
        t0 = beat_pos * beat_s
        n_dur = max(0.18, len_beats * beat_s)
        f = NOTES[name]
        # Blend crisp woody marimba with gentle shaken angklung flavor on longer notes
        mar = synth_marimba(f, n_dur * 1.15, rng, vel=vel * 0.44)
        mix_into(buf, mar, t0, wrap=True)
        if len_beats >= 0.7:
            ang = synth_angklung(f, n_dur * 0.98, rng, shake_rate=13.5, vel=vel * 0.30, octave_pair=0.45, bright=0.88)
        else:
            ang = synth_angklung(f, n_dur * 0.85, rng, vel=vel * 0.24, octave_pair=0.42, bright=0.82, single_tap=True)
        mix_into(buf, ang, t0, wrap=True)

    # 2) Soft calung-style offbeat bamboo ostinato (chime bed)
    bar_chords = [
        ("D4", "A4", "D5"),  # Bar 1
        ("G4", "B4", "D5"),  # Bar 2
        ("D4", "G4", "B4"),  # Bar 3
        ("E4", "A4", "D5"),  # Bar 4
        ("D4", "A4", "D5"),  # Bar 5
        ("G4", "B4", "E5"),  # Bar 6
        ("E4", "G4", "A4"),  # Bar 7
        ("E4", "A4", "B4"),  # Bar 8
    ]
    for bar in range(bars):
        c = bar_chords[bar]
        for step in range(8):
            if step in (1, 3, 5, 7):  # crisp offbeat bounce
                note_name = c[(step // 2) % len(c)]
                pluck = synth_marimba(NOTES[note_name], 0.14, rng, vel=0.14)
                mix_into(buf, pluck, (bar * 4 + step * 0.5) * beat_s, wrap=True)

    # 3) Warm rounded bassline (sine + soft 2nd harmonic)
    bass_bars = [
        ("D3", "A2"), ("G2", "D3"), ("B2", "G2"), ("A2", "E3"),
        ("D3", "A2"), ("G2", "B2"), ("E2", "A2"), ("A2", "A2"),
    ]
    for bar in range(bars):
        b1, b2 = bass_bars[bar]
        for sub_beat, name, vel in [(0.0, b1, 0.36), (1.5, b1, 0.22), (2.0, b2, 0.34), (3.5, b2, 0.22)]:
            f = NOTES[name]
            b_dur = 0.28
            bn = int(SR * b_dur)
            b_buf = [0.0] * bn
            ph = 0.0
            for i in range(bn):
                t = i / SR
                ph += TWO_PI * f / SR
                att = min(1.0, t / 0.006)
                env = math.exp(-t / 0.15)
                b_buf[i] = (math.sin(ph) * 0.88 + math.sin(ph * 2.0) * 0.18 * math.exp(-t / 0.08)) * att * env * vel
            apply_edge_fade(b_buf, fade_in_ms=2.0, fade_out_ms=10.0)
            mix_into(buf, b_buf, (bar * 4 + sub_beat) * beat_s, wrap=True)

    # 4) Jaunty Sundanese kendang groove + subtle bamboo kecrek ticks
    dong_hi = synth_kendang_dong(rng, vel=0.36)
    dong_lo = synth_kendang_dong(rng, vel=0.25)
    tak_hi = synth_kendang_tak(rng, vel=0.26)
    tak_soft = synth_kendang_tak(rng, vel=0.17)
    kecrek_accent = synth_kecrek(rng, vel=0.13)
    kecrek_soft = synth_kecrek(rng, vel=0.075)

    for bar in range(bars):
        base = bar * 4.0
        # Core buoyant groove
        mix_into(buf, dong_hi, (base + 0.0) * beat_s, wrap=True)
        mix_into(buf, tak_hi, (base + 1.0) * beat_s, wrap=True)
        mix_into(buf, dong_lo, (base + 1.75) * beat_s, wrap=True)
        mix_into(buf, dong_hi, (base + 2.0) * beat_s, wrap=True)
        mix_into(buf, tak_hi, (base + 3.0) * beat_s, wrap=True)
        if bar in (3, 7):
            # Playful turnaround fill pulling cleanly back to beat 1
            mix_into(buf, tak_soft, (base + 3.25) * beat_s, wrap=True)
            mix_into(buf, tak_hi, (base + 3.5) * beat_s, wrap=True)
            mix_into(buf, dong_lo, (base + 3.75) * beat_s, wrap=True)
        else:
            mix_into(buf, tak_soft, (base + 3.5) * beat_s, wrap=True)

        # Light offbeat kecrek shimmer
        for e in range(8):
            mix_into(buf, kecrek_accent if e % 2 == 1 else kecrek_soft, (base + e * 0.5) * beat_s, wrap=True)

    # Wrap warm wooden stall room tail circularly for mathematically seamless loop!
    add_bamboo_room(buf, wet=0.15, wrap=True)
    dc_block(buf, 0.995)
    # Pre-normalize so gentle tanh bus glue lifts RMS warmth uniformly for phone speakers
    normalize_peak(buf, 0.0)
    soft_clip(buf, drive=2.1)

    # Gentle calm level so SFX (-1.5 dBFS peak) clearly pop over BGM
    # while BGM still feels warm & audible (~-18 to -20 dBFS RMS, -9.0 dBFS peak)
    normalize_peak(buf, -9.0)
    return buf


# ---------------------------------------------------------------------------
# Encoding & verification pipeline
# ---------------------------------------------------------------------------


def write_wav_int16(path: str, buf: Sequence[float]) -> None:
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        # Strict clamp to [-32767, 32767] guarantees zero integer wrap/clipping
        frames = struct.pack(
            f"<{len(buf)}h",
            *(max(-32767, min(32767, int(round(s * 32767.0)))) for s in buf),
        )
        wf.writeframes(frames)


def encode_mp3(wav_path: str, mp3_path: str) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        wav_path,
        "-ac",
        "1",
        "-ar",
        str(SR),
        "-codec:a",
        "libmp3lame",
        "-b:a",
        BITRATE,
        "-map_metadata",
        "-1",
        mp3_path,
    ]
    subprocess.run(cmd, check=True)


def probe_mp3(mp3_path: str) -> Tuple[str, int, float]:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=codec_name,sample_rate,duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        mp3_path,
    ]
    res = subprocess.run(cmd, check=True, capture_output=True, text=True)
    lines = [ln.strip() for ln in res.stdout.strip().splitlines() if ln.strip()]
    if len(lines) < 3:
        raise RuntimeError(f"Unexpected ffprobe output for {mp3_path}: {res.stdout!r}")
    codec, sr_str, dur_str = lines[0], lines[1], lines[2]
    return codec, int(sr_str), float(dur_str)


def measure_decoded_stats(mp3_path: str) -> Tuple[float, float, int]:
    """Decode MP3 back to PCM via ffmpeg to verify zero clipping and true decoded loudness."""
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        mp3_path,
        "-f",
        "s16le",
        "-ac",
        "1",
        "-ar",
        str(SR),
        "-",
    ]
    res = subprocess.run(cmd, check=True, capture_output=True)
    raw = res.stdout
    count = len(raw) // 2
    if count == 0:
        return -120.0, -120.0, 0
    samples = struct.unpack(f"<{count}h", raw)
    max_abs = max(abs(s) for s in samples)
    clipped = sum(1 for s in samples if abs(s) >= 32767)
    peak = max_abs / 32767.0
    mean_sq = sum((s / 32767.0) ** 2 for s in samples) / count
    pk_db = -120.0 if peak <= 1e-6 else 20.0 * math.log10(peak)
    r_db = -120.0 if mean_sq <= 1e-12 else 10.0 * math.log10(mean_sq)
    return pk_db, r_db, clipped


def gen_stage_intro() -> List[float]:
    """Rising Sundanese angklung triad (D4-G4-A4-D5) with soft bamboo flute swell."""
    rng = random.Random(1201)
    dur = 0.78
    buf = make_buf(dur)

    # Rising welcoming Sundanese pentatonic angklung arpeggio
    chord_notes = [
        ("D4", 0.00, 0.34, 0.56),
        ("G4", 0.11, 0.36, 0.64),
        ("A4", 0.22, 0.38, 0.70),
        ("D5", 0.33, 0.44, 0.78),
    ]
    for name, start_s, n_dur, vel in chord_notes:
        mix_into(buf, synth_angklung(NOTES[name], n_dur, rng, shake_rate=13.5, vel=vel, octave_pair=0.58), start_s, gain=0.65)

    # Breathy bamboo suling swell gliding D5 -> E5 -> D5
    f_dur = 0.64
    fn = int(SR * f_dur)
    flute = [0.0] * fn
    ph = 0.0
    breath_svf = SVF(1350.0, 2.2)
    for i in range(fn):
        t = i / SR
        u = t / f_dur
        freq = NOTES["D5"] * (1.0 + 0.008 * math.sin(TWO_PI * 5.2 * t))
        if u > 0.22 and u < 0.48:
            freq *= 1.0 + 0.055 * math.sin(math.pi * (u - 0.22) / 0.26)
        ph += TWO_PI * freq / SR
        env = math.sin(math.pi * min(1.0, u / 0.24) * 0.5) * math.exp(-max(0.0, u - 0.45) * 3.8)
        tone = math.sin(ph) * 0.78 + math.sin(ph * 2.0) * 0.14
        _, bp, _ = breath_svf.process(rng.uniform(-1.0, 1.0))
        flute[i] = (tone * 0.24 + bp * 0.08) * env
    apply_edge_fade(flute, fade_in_ms=10.0, fade_out_ms=35.0)
    mix_into(buf, flute, 0.08, gain=0.72)

    add_bamboo_room(buf, wet=0.22)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.4)
    apply_edge_fade(buf, fade_in_ms=3.0, fade_out_ms=28.0)
    normalize_peak(buf, -1.8)
    return buf


def gen_plate_drop() -> List[float]:
    """Crisp ceramic warung plate clink + soft crispy batagor thud."""
    rng = random.Random(1202)
    dur = 0.19
    n = int(SR * dur)
    buf = [0.0] * n

    ph_thud = 0.0
    ph_c1 = 0.0
    ph_c2 = 0.0
    ph_c3 = 0.0
    svf = SVF(1800.0, 1.1)
    for i in range(n):
        t = i / SR
        # Warm damped thud (260 -> 105 Hz)
        f_thud = 105.0 + 155.0 * math.exp(-t / 0.022)
        ph_thud += TWO_PI * f_thud / SR
        thud = math.sin(ph_thud) * math.exp(-t / 0.036) * 0.58

        # Delicate porcelain ping (2420 Hz + 4080 Hz + 5630 Hz)
        ph_c1 += TWO_PI * 2420.0 / SR
        ph_c2 += TWO_PI * 4080.0 / SR
        ph_c3 += TWO_PI * 5630.0 / SR
        clink = (
            math.sin(ph_c1) * math.exp(-t / 0.048) * 0.28
            + math.sin(ph_c2) * math.exp(-t / 0.030) * 0.16
            + math.sin(ph_c3) * math.exp(-t / 0.018) * 0.08
        )

        # Crisp fried crust brush
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        crust = bp * math.exp(-t / 0.015) * 0.26

        buf[i] = thud + clink + crust

    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.5)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=16.0)
    normalize_peak(buf, -2.2)
    return buf


def gen_sauce_pour() -> List[float]:
    """Warm ceramic dipping bowl placement clink + lime pop + warung serving bell chime."""
    rng = random.Random(1203)
    dur = 0.72
    n = int(SR * dur)
    buf = [0.0] * n

    # 1) Soft wooden-table set-down + crisp porcelain bowl rim clink (at 0.00s)
    clink_n = int(SR * 0.16)
    clink = [0.0] * clink_n
    ph_t = 0.0
    ph_r1 = 0.0
    ph_r2 = 0.0
    ph_r3 = 0.0
    svf = SVF(1650.0, 1.3)
    for i in range(clink_n):
        t = i / SR
        f_thud = 115.0 + 145.0 * math.exp(-t / 0.020)
        ph_t += TWO_PI * f_thud / SR
        thud = math.sin(ph_t) * math.exp(-t / 0.032) * 0.44
        ph_r1 += TWO_PI * 2680.0 / SR
        ph_r2 += TWO_PI * 4420.0 / SR
        ph_r3 += TWO_PI * 6180.0 / SR
        ping = (
            math.sin(ph_r1) * math.exp(-t / 0.056) * 0.34
            + math.sin(ph_r2) * math.exp(-t / 0.034) * 0.20
            + math.sin(ph_r3) * math.exp(-t / 0.018) * 0.09
        )
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        clink[i] = thud + ping + bp * math.exp(-t / 0.012) * 0.14
    apply_edge_fade(clink, fade_in_ms=1.0, fade_out_ms=12.0)
    mix_into(buf, clink, 0.0, gain=0.92)

    # 2) Subtle bright double porcelain tap (lime wedge landing beside bowl at 0.22s)
    tap_n = int(SR * 0.10)
    tap = [0.0] * tap_n
    ph_l1 = 0.0
    ph_l2 = 0.0
    for i in range(tap_n):
        t = i / SR
        ph_l1 += TWO_PI * 3120.0 / SR
        ph_l2 += TWO_PI * 4980.0 / SR
        tap[i] = (
            math.sin(ph_l1) * math.exp(-t / 0.036) * 0.22
            + math.sin(ph_l2) * math.exp(-t / 0.022) * 0.12
        )
    apply_edge_fade(tap, fade_in_ms=1.0, fade_out_ms=10.0)
    mix_into(buf, tap, 0.22, gain=0.72)

    # 3) Warm warung serving bell chime (A5 + D6) announcing "Wilujeng tuang!"
    bell_start = 0.30
    bell_n = int(SR * 0.40)
    bell = [0.0] * bell_n
    ph_a = 0.0
    ph_d = 0.0
    ph_h = 0.0
    for i in range(bell_n):
        t = i / SR
        ph_a += TWO_PI * NOTES["A5"] / SR
        ph_d += TWO_PI * NOTES["D6"] / SR
        ph_h += TWO_PI * (NOTES["D6"] * 2.0) / SR
        bell[i] = (
            math.sin(ph_a) * math.exp(-t / 0.22) * 0.34
            + math.sin(ph_d) * math.exp(-t / 0.25) * 0.40
            + math.sin(ph_h) * math.exp(-t / 0.10) * 0.12
        ) * min(1.0, t / 0.004)
    apply_edge_fade(bell, fade_in_ms=1.5, fade_out_ms=26.0)
    mix_into(buf, bell, bell_start, gain=0.90)

    add_bamboo_room(buf, wet=0.18)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.45)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=28.0)
    normalize_peak(buf, -1.6)
    return buf


def gen_comedy_boing() -> List[float]:
    """Cartoon rubber-slap PLAK + springy pitch-swept boing (cicak / sendal jepit)."""
    rng = random.Random(1301)
    dur = 0.34
    n = int(SR * dur)
    buf = [0.0] * n
    ph = 0.0
    ph2 = 0.0
    svf = SVF(1600.0, 1.4)
    for i in range(n):
        t = i / SR
        # Sharp slap transient (PLAK!) in first 35ms
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        slap = bp * math.exp(-t / 0.014) * 0.85
        # Wobbly spring boing (195 -> 510 Hz with vibrato wobble)
        sweep = 195.0 + 315.0 * (1.0 - math.exp(-t / 0.065))
        wobble = 1.0 + 0.22 * math.sin(TWO_PI * 19.0 * t) * math.exp(-t / 0.24)
        freq = sweep * wobble
        ph += TWO_PI * freq / SR
        ph2 += TWO_PI * (freq * 2.0) / SR
        env = min(1.0, t / 0.006) * math.exp(-t / 0.16)
        boing = (math.sin(ph) * 0.65 + math.sin(ph2) * 0.22) * env
        buf[i] = slap + boing
    add_bamboo_room(buf, wet=0.14)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.55)
    apply_edge_fade(buf, fade_in_ms=1.5, fade_out_ms=20.0)
    normalize_peak(buf, -1.6)
    return buf


def gen_comedy_splat() -> List[float]:
    """Goofy wet cartoon SPLORCH / BONK + quick downward slide whistle (kecoa / telor mentah)."""
    rng = random.Random(1302)
    dur = 0.36
    n = int(SR * dur)
    buf = [0.0] * n
    ph_w = 0.0
    ph_b = 0.0
    svf = SVF(750.0, 2.2)
    for i in range(n):
        t = i / SR
        # Wet squelch burst with falling bandpass
        fc = 260.0 + 1850.0 * math.exp(-t / 0.055)
        svf.set_params(fc, 2.0)
        lp, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        splat = (bp * 0.95 + lp * 0.35) * math.exp(-t / 0.055) * 0.9
        # Cartoon bonk thump
        fb = 95.0 + 210.0 * math.exp(-t / 0.025)
        ph_b += TWO_PI * fb / SR
        bonk = math.sin(ph_b) * math.exp(-t / 0.048) * 0.62
        # Quick descending gag whistle
        if t >= 0.03:
            tw = t - 0.03
            fw = 980.0 * math.exp(-tw / 0.14) + 280.0
            ph_w += TWO_PI * fw / SR
            whistle = math.sin(ph_w) * math.exp(-tw / 0.18) * min(1.0, tw / 0.012) * 0.34
        else:
            whistle = 0.0
        buf[i] = splat + bonk + whistle
    add_bamboo_room(buf, wet=0.14)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.55)
    apply_edge_fade(buf, fade_in_ms=1.5, fade_out_ms=22.0)
    normalize_peak(buf, -1.6)
    return buf


def gen_comedy_clang() -> List[float]:
    """Bright inharmonic aluminum fork TING-KLONTANG ring (garpu somay)."""
    rng = random.Random(1303)
    dur = 0.38
    n = int(SR * dur)
    buf = [0.0] * n
    partials = [
        (1180.0, 0.36, 0.24),
        (2145.0, 0.30, 0.18),
        (3410.0, 0.26, 0.14),
        (4890.0, 0.18, 0.09),
        (6520.0, 0.11, 0.05),
    ]
    phases = [0.0] * len(partials)
    svf = SVF(4200.0, 1.5)
    for i in range(n):
        t = i / SR
        ring = 0.0
        for idx, (freq, amp, dec) in enumerate(partials):
            phases[idx] += TWO_PI * freq / SR
            ring += math.sin(phases[idx]) * math.exp(-t / dec) * amp
        # Secondary mini-clink at 0.07s for fork rattle
        if t >= 0.07:
            t2 = t - 0.07
            ring += math.sin(TWO_PI * 2680.0 * t2) * math.exp(-t2 / 0.11) * 0.24
        _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
        strike = bp * math.exp(-t / 0.008) * 0.45
        buf[i] = (ring * min(1.0, t / 0.002)) + strike
    add_bamboo_room(buf, wet=0.18)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.45)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=24.0)
    normalize_peak(buf, -1.7)
    return buf


def gen_comedy_paper() -> List[float]:
    """Crisp paper-rip transient + playful brief glider whoosh (pesawat kertas)."""
    rng = random.Random(1304)
    dur = 0.30
    n = int(SR * dur)
    buf = [0.0] * n
    svf_rip = SVF(3200.0, 1.1)
    svf_air = SVF(1200.0, 2.5)
    ph = 0.0
    for i in range(n):
        t = i / SR
        # Ripping notebook paper texture (modulated high-band noise)
        crackle = 0.55 + 0.45 * math.sin(TWO_PI * 46.0 * t)
        _, bp_rip, hp_rip = svf_rip.process(rng.uniform(-1.0, 1.0))
        rip = (bp_rip * 0.65 + hp_rip * 0.55) * crackle * math.exp(-t / 0.085) * 0.85
        # Soft falling glider whistle
        fc_air = 1850.0 * math.exp(-t / 0.16) + 520.0
        svf_air.set_params(fc_air, 2.8)
        _, bp_air, _ = svf_air.process(rng.uniform(-1.0, 1.0))
        ph += TWO_PI * (960.0 - 420.0 * (t / dur)) / SR
        whoosh = bp_air * math.exp(-t / 0.14) * 0.45 + math.sin(ph) * math.exp(-t / 0.18) * 0.14
        buf[i] = rip + whoosh
    add_bamboo_room(buf, wet=0.14)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.45)
    apply_edge_fade(buf, fade_in_ms=1.5, fade_out_ms=20.0)
    normalize_peak(buf, -1.8)
    return buf


def gen_kuah_splash() -> List[float]:
    """Warm savory broth splash (soft bubble bursts) + cozy Sundanese chime (D5-G5-A5-D6)."""
    rng = random.Random(1401)
    dur = 0.56
    n = int(SR * dur)
    buf = [0.0] * n
    svf_splash = SVF(1650.0, 1.3)
    # Soft rising broth bubbles
    bubbles = [
        (0.015, 290.0, 620.0, 0.055, 0.34),
        (0.055, 380.0, 790.0, 0.050, 0.30),
        (0.110, 440.0, 910.0, 0.048, 0.24),
        (0.175, 520.0, 1080.0, 0.045, 0.18),
    ]
    for i in range(n):
        t = i / SR
        fc = 1400.0 + 950.0 * math.exp(-t / 0.14)
        svf_splash.set_params(fc, 1.1)
        _, bp, _ = svf_splash.process(rng.uniform(-1.0, 1.0))
        splash = bp * math.exp(-t / 0.13) * 0.55
        bub = 0.0
        for start, f0, f1, span, amp in bubbles:
            lt = t - start
            if 0.0 <= lt < span:
                u = lt / span
                freq = f0 + (f1 - f0) * (u * u)
                env = math.sin(u * math.pi)
                bub += math.sin(TWO_PI * freq * lt) * env * amp
        buf[i] = splash + bub
    # Cozy pentatonic angklung/chime shimmer on D5-G5-A5-D6
    for idx, (note, onset, gain) in enumerate([
        ("D5", 0.05, 0.36),
        ("G5", 0.13, 0.34),
        ("A5", 0.21, 0.32),
        ("D6", 0.30, 0.38),
    ]):
        tone = synth_angklung(NOTES[note], 0.24, random.Random(1410 + idx), shake_rate=16.0, vel=1.0, single_tap=True)
        mix_into(buf, tone, start_s=onset, gain=gain)
    add_bamboo_room(buf, wet=0.22)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.45)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=28.0)
    normalize_peak(buf, -1.6)
    return buf


def gen_cimol_pop() -> List[float]:
    """Snappy playful double PLETOK-POP! tapioca burst for Cimol Meletus."""
    rng = random.Random(1402)
    dur = 0.30
    n = int(SR * dur)
    buf = [0.0] * n
    svf = SVF(2600.0, 2.0)
    pops = [
        (0.005, 420.0, 1280.0, 0.055, 0.85),
        (0.095, 560.0, 1520.0, 0.062, 0.95),
        (0.180, 740.0, 1780.0, 0.048, 0.55),
    ]
    for i in range(n):
        t = i / SR
        val = 0.0
        for start, f0, f1, span, amp in pops:
            lt = t - start
            if 0.0 <= lt < span:
                u = lt / span
                # Sharp upward chirp -> crisp hollow pop!
                freq = f0 + (f1 - f0) * (1.0 - math.exp(-u * 5.2))
                env = math.exp(-u * 4.5) * min(1.0, lt / 0.0025)
                val += math.sin(TWO_PI * freq * lt) * env * amp
                _, bp, _ = svf.process(rng.uniform(-1.0, 1.0))
                val += bp * math.exp(-lt / 0.009) * 0.42 * amp
        buf[i] = val
    add_bamboo_room(buf, wet=0.14)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.55)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=18.0)
    normalize_peak(buf, -1.6)
    return buf


def gen_pare_bitter() -> List[float]:
    """Comical sour/bitter descending 'wah-waah' reed squelch for Pare Pahit."""
    rng = random.Random(1403)
    dur = 0.42
    n = int(SR * dur)
    buf = [0.0] * n
    svf = SVF(980.0, 3.2)
    ph = 0.0
    for i in range(n):
        t = i / SR
        u = t / dur
        # Two-step playful sour bend down
        if u < 0.46:
            v = u / 0.46
            freq = 365.0 - 45.0 * v + math.sin(TWO_PI * 12.0 * t) * 8.0
            env = min(1.0, t / 0.015) * (0.95 - 0.15 * v)
        else:
            v = (u - 0.46) / 0.54
            freq = 310.0 - 118.0 * (v ** 0.9) + math.sin(TWO_PI * 9.5 * t) * 6.0
            env = (1.0 - v * 0.72)
        ph += TWO_PI * freq / SR
        # Nasal reed timbre via muted saw + triangle
        raw = 0.52 * saw(ph) + 0.34 * tri(ph) + 0.14 * rng.uniform(-0.18, 0.18)
        svf.set_params(680.0 + 420.0 * (1.0 - u), 3.0)
        lp, bp, _ = svf.process(raw)
        buf[i] = (lp * 0.55 + bp * 0.55) * env
    add_bamboo_room(buf, wet=0.14)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.55)
    apply_edge_fade(buf, fade_in_ms=2.0, fade_out_ms=26.0)
    normalize_peak(buf, -1.7)
    return buf


def gen_gunting_snip() -> List[float]:
    """Crisp metallic twin-blade scissor CEKRIK! snip for Gunting Gerobak."""
    rng = random.Random(1404)
    dur = 0.20
    n = int(SR * dur)
    buf = [0.0] * n
    svf_hi = SVF(5400.0, 1.8)
    svf_mid = SVF(2950.0, 2.2)
    partials = [
        (2480.0, 0.30, 0.055),
        (3860.0, 0.26, 0.045),
        (5420.0, 0.22, 0.032),
        (7180.0, 0.14, 0.022),
    ]
    phases = [0.0] * len(partials)
    for i in range(n):
        t = i / SR
        # Brief rising blade-slide scrape followed by crisp metallic snap at 0.055s
        scrape = 0.0
        if t < 0.068:
            svf_hi.set_params(3400.0 + 4200.0 * (t / 0.068), 2.1)
            _, bp_s, hp_s = svf_hi.process(rng.uniform(-1.0, 1.0))
            scrape = (bp_s * 0.55 + hp_s * 0.45) * (t / 0.068) * 0.55
        snap = 0.0
        if t >= 0.052:
            lt = t - 0.052
            for idx, (freq, amp, dec) in enumerate(partials):
                phases[idx] += TWO_PI * freq / SR
                snap += math.sin(phases[idx]) * math.exp(-lt / dec) * amp
            _, bp_m, _ = svf_mid.process(rng.uniform(-1.0, 1.0))
            snap += bp_m * math.exp(-lt / 0.009) * 0.65
        buf[i] = scrape + snap
    add_bamboo_room(buf, wet=0.10)
    dc_block(buf, 0.995)
    soft_clip(buf, drive=1.45)
    apply_edge_fade(buf, fade_in_ms=1.0, fade_out_ms=16.0)
    normalize_peak(buf, -1.8)
    return buf


def gen_seblak_crunch() -> List[float]:
    """Crisp spicy kerupuk snap + airy crackle for Kerupuk Seblak Rafael."""
    rng = random.Random(1801)
    dur = 0.24
    n = int(SR * dur)
    buf = [0.0] * n
    svf_hi = SVF(3600.0, 1.5)
    svf_mid = SVF(1450.0, 1.8)
    for i in range(n):
        t = i / SR
        w = rng.uniform(-1.0, 1.0)
        # Double crisp crackle snaps at 0ms and 52ms
        e1 = math.exp(-t * 42.0)
        e2 = math.exp(-max(0.0, t - 0.052) * 34.0) if t >= 0.052 else 0.0
        hp = svf_hi.process(w)[1]
        bp = svf_mid.process(w)[1]
        sizzle = math.sin(2.0 * math.pi * 1900.0 * t + 1.4 * math.sin(2.0 * math.pi * 88.0 * t)) * math.exp(-t * 18.0)
        buf[i] = (hp * 0.72 + bp * 0.45) * (e1 + 0.75 * e2) + sizzle * 0.14
    normalize_peak(buf, -2.0)
    return buf


def gen_shield_save() -> List[float]:
    """Warm brass protective chime + soft upward breeze when Kupon Cuti saves a streak."""
    rng = random.Random(1802)
    dur = 0.48
    n = int(SR * dur)
    buf = [0.0] * n
    svf = SVF(1800.0, 1.4)
    notes = [(0.0, 587.33), (0.09, 880.0), (0.18, 1174.66)]  # D5 - A5 - D6 warm chord
    for i in range(n):
        t = i / SR
        val = 0.0
        for start, freq in notes:
            if t >= start:
                dt = t - start
                env = min(1.0, dt / 0.008) * math.exp(-dt * 5.8)
                val += env * (
                    0.70 * math.sin(2.0 * math.pi * freq * dt)
                    + 0.22 * math.sin(2.0 * math.pi * freq * 2.0 * dt)
                )
        whoosh_env = math.sin(math.pi * min(1.0, t / 0.28)) * (1.0 if t < 0.28 else 0.0)
        whoosh = svf.process(rng.uniform(-1.0, 1.0))[1] * whoosh_env * 0.12
        buf[i] = val * 0.42 + whoosh
    normalize_peak(buf, -2.0)
    return buf


GENERATORS: List[Tuple[str, Callable[[], List[float]]]] = [
    ("swipe_1.mp3", gen_swipe_1),
    ("swipe_2.mp3", gen_swipe_2),
    ("slice_crunch.mp3", gen_slice_crunch),
    ("combo_angklung.mp3", gen_combo_angklung),
    ("fever_start.mp3", gen_fever_start),
    ("golden_hit.mp3", gen_golden_hit),
    ("gosong_cough.mp3", gen_gosong_cough),
    ("cabai_boom.mp3", gen_cabai_boom),
    ("miss_drop.mp3", gen_miss_drop),
    ("ui_tap.mp3", gen_ui_tap),
    ("ui_unlock.mp3", gen_ui_unlock),
    ("game_over.mp3", gen_game_over),
    ("stage_intro.mp3", gen_stage_intro),
    ("plate_drop.mp3", gen_plate_drop),
    ("sauce_pour.mp3", gen_sauce_pour),
    ("comedy_boing.mp3", gen_comedy_boing),
    ("comedy_splat.mp3", gen_comedy_splat),
    ("comedy_clang.mp3", gen_comedy_clang),
    ("comedy_paper.mp3", gen_comedy_paper),
    ("kuah_splash.mp3", gen_kuah_splash),
    ("cimol_pop.mp3", gen_cimol_pop),
    ("pare_bitter.mp3", gen_pare_bitter),
    ("gunting_snip.mp3", gen_gunting_snip),
    ("seblak_crunch.mp3", gen_seblak_crunch),
    ("shield_save.mp3", gen_shield_save),
    ("bgm_gerobak.mp3", gen_bgm_gerobak),
]


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    total_bytes = 0
    rows: List[Tuple[str, str, int, float, int, float, float, float, float, int]] = []

    with tempfile.TemporaryDirectory(prefix="batagor_audio_") as tmpdir:
        for filename, gen_fn in GENERATORS:
            buf = gen_fn()
            wav_path = os.path.join(tmpdir, filename.replace(".mp3", ".wav"))
            mp3_path = os.path.join(OUT_DIR, filename)

            # Encode and auto-trim slightly if lossy MP3 quantization overshoots -0.5 dBFS
            for attempt in range(4):
                write_wav_int16(wav_path, buf)
                encode_mp3(wav_path, mp3_path)
                mp3_peak, mp3_rms, clipped = measure_decoded_stats(mp3_path)
                if mp3_peak <= -0.5 and clipped == 0:
                    break
                # Back off gently to eliminate any codec ringing overshoot
                overshoot = max(0.6, mp3_peak - (-0.8))
                scale = 10.0 ** (-overshoot / 20.0)
                buf = [s * scale for s in buf]

            wav_peak = peak_db(buf)
            wav_rms = rms_db(buf)

            # Remove temp wav immediately
            if os.path.exists(wav_path):
                os.remove(wav_path)

            codec, sr, dur = probe_mp3(mp3_path)
            size_b = os.path.getsize(mp3_path)

            if codec != "mp3" or sr != SR or dur <= 0.0 or size_b <= 0:
                raise RuntimeError(
                    f"Validation failed for {filename}: codec={codec}, sr={sr}, dur={dur}, size={size_b}"
                )
            if mp3_peak >= 0.0 or clipped > 0:
                raise RuntimeError(
                    f"Clipping detected in {filename}: decoded peak {mp3_peak:.2f} dBFS, clipped={clipped}"
                )

            total_bytes += size_b
            rows.append((filename, codec, sr, dur, size_b, wav_peak, wav_rms, mp3_peak, mp3_rms, clipped))

    # Print crisp verification table
    print(
        f"{'File':<20} {'Codec':<6} {'SR':>6} {'Dur(s)':>7} {'Bytes':>8} "
        f"{'WAV Pk':>8} {'WAV RMS':>8} {'MP3 Pk':>8} {'MP3 RMS':>8} {'Clip':>5}"
    )
    print("-" * 96)
    for filename, codec, sr, dur, size_b, wav_peak, wav_rms, mp3_peak, mp3_rms, clipped in rows:
        print(
            f"{filename:<20} {codec:<6} {sr:>6d} {dur:>7.3f} {size_b:>8d} "
            f"{wav_peak:>7.2f}d {wav_rms:>7.2f}d {mp3_peak:>7.2f}d {mp3_rms:>7.2f}d {clipped:>5d}"
        )
    print("-" * 96)
    total_kb = total_bytes / 1024.0
    print(f"TOTAL: {total_bytes} bytes ({total_kb:.2f} KB / 350.00 KB limit)")
    if total_bytes >= 350 * 1024:
        raise RuntimeError(f"Total audio size {total_kb:.2f} KB exceeds 350 KB limit!")


if __name__ == "__main__":
    main()

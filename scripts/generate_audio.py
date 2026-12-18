#!/usr/bin/env python3
"""Synthesize two original, local, seamless ambient loops for the journey."""

from __future__ import annotations

import math
import os
import subprocess
import wave
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)

RATE = 32000
DURATION = 60.0
SAMPLES = int(RATE * DURATION)
BPM = 64.0
BEAT = 60.0 / BPM
BAR = BEAT * 4.0
EIGHTH = BEAT / 2.0
rng = np.random.default_rng(717)


def midi(note: float) -> float:
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def smooth_window(n: int, attack: float, release: float) -> np.ndarray:
    env = np.ones(n, dtype=np.float64)
    a = max(1, min(n, int(attack * RATE)))
    r = max(1, min(n, int(release * RATE)))
    env[:a] *= np.linspace(0.0, 1.0, a) ** 1.7
    env[-r:] *= np.linspace(1.0, 0.0, r) ** 2.1
    return env


def add_mono(buffer: np.ndarray, signal: np.ndarray, start: float, pan: float = 0.0, gain: float = 1.0) -> None:
    start_i = int(round(start * RATE))
    if start_i >= SAMPLES or start_i + len(signal) <= 0:
        return
    src_start = max(0, -start_i)
    dst_start = max(0, start_i)
    count = min(len(signal) - src_start, SAMPLES - dst_start)
    if count <= 0:
        return
    angle = (pan + 1.0) * math.pi / 4.0
    left = math.cos(angle) * gain
    right = math.sin(angle) * gain
    chunk = signal[src_start : src_start + count]
    buffer[dst_start : dst_start + count, 0] += chunk * left
    buffer[dst_start : dst_start + count, 1] += chunk * right


def soft_pad(freq: float, length: float, phase: float = 0.0) -> np.ndarray:
    t = np.arange(int(length * RATE), dtype=np.float64) / RATE
    drift = 1.0 + 0.0018 * np.sin(2 * math.pi * 0.11 * t + phase)
    base = np.sin(2 * math.pi * freq * t * drift + phase)
    base += 0.28 * np.sin(2 * math.pi * (freq * 2.0) * t + phase * 0.7)
    base += 0.09 * np.sin(2 * math.pi * (freq * 3.0) * t + 0.3 + phase)
    lfo = 0.86 + 0.14 * np.sin(2 * math.pi * 0.0833333333 * t + phase)
    return base * lfo * smooth_window(len(t), min(1.8, length * 0.32), min(2.2, length * 0.37))


def felt_note(freq: float, length: float, brightness: float = 1.0) -> np.ndarray:
    t = np.arange(int(length * RATE), dtype=np.float64) / RATE
    attack = 0.008 + 0.004 * rng.random()
    env = np.exp(-t * (2.8 + freq / 520.0))
    env *= np.minimum(1.0, t / attack)
    bloom = np.exp(-t * 0.68) * (1.0 - np.exp(-t * 20.0))
    fundamental = np.sin(2 * math.pi * freq * t)
    second = np.sin(2 * math.pi * freq * 2.002 * t + 0.15) * (0.26 + 0.11 * brightness)
    third = np.sin(2 * math.pi * freq * 3.004 * t + 0.4) * (0.09 + 0.07 * brightness)
    fourth = np.sin(2 * math.pi * freq * 4.01 * t + 0.6) * (0.025 * brightness)
    hammer = rng.normal(0, 1, len(t)) * np.exp(-t * 80.0) * 0.018 * brightness
    return (fundamental + second + third + fourth) * (env * 0.54 + bloom * 0.46) + hammer


def bell_note(freq: float, length: float, gain: float = 1.0) -> np.ndarray:
    t = np.arange(int(length * RATE), dtype=np.float64) / RATE
    env = np.exp(-t * 1.45) * np.minimum(1.0, t / 0.012)
    partials = [(1.0, 1.0), (2.01, 0.24), (2.71, 0.14), (4.08, 0.07)]
    signal = np.zeros_like(t)
    for ratio, amp in partials:
        signal += amp * np.sin(2 * math.pi * freq * ratio * t + ratio)
    return signal * env * gain


def add_reverb(buffer: np.ndarray, wet: float = 0.17) -> np.ndarray:
    # Four low-gain, deterministic echo taps create a small warm room without external files.
    result = buffer.copy()
    taps = [(0.083, 0.28), (0.167, 0.20), (0.281, 0.13), (0.443, 0.08)]
    for delay_s, gain in taps:
        delay = int(delay_s * RATE)
        result[delay:, 0] += buffer[:-delay, 1] * gain * wet
        result[delay:, 1] += buffer[:-delay, 0] * gain * wet
    return result


def filtered_noise(samples: int, cutoff: float, order: float = 4.0) -> np.ndarray:
    noise = rng.normal(0.0, 1.0, samples)
    spectrum = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(samples, 1.0 / RATE)
    falloff = 1.0 / np.sqrt(1.0 + (freqs / cutoff) ** (2.0 * order))
    filtered = np.fft.irfft(spectrum * falloff, n=samples)
    return filtered / (np.max(np.abs(filtered)) + 1e-9)


def add_rail_rhythm(buffer: np.ndarray, level: float = 0.075) -> None:
    click = filtered_noise(int(0.085 * RATE), 1400.0, 2.0)
    t = np.arange(len(click)) / RATE
    click *= np.exp(-t * 52.0) * np.minimum(1.0, t / 0.002)
    low = np.sin(2 * math.pi * 88.0 * t) * np.exp(-t * 38.0) * 0.36
    thump = click + low
    # 64 BPM: one soft pair every half-bar keeps the rhythm under the music.
    for bar in range(int(DURATION / BAR)):
        for offset, velocity in [(0.0, 0.7), (BEAT, 0.56), (BEAT * 2.0, 0.72), (BEAT * 3.0, 0.56)]:
            start = bar * BAR + offset + 0.004
            if start < DURATION - 0.2:
                add_mono(buffer, thump, start, pan=-0.08, gain=level * velocity)
                add_mono(buffer, np.roll(thump, 190), start + 0.145, pan=0.10, gain=level * velocity * 0.55)


def finish_track(buffer: np.ndarray, name: str, peak: float = 0.78) -> None:
    buffer = add_reverb(buffer, 0.14)
    # Short edge fades prevent a click at loop boundaries.
    edge = int(0.9 * RATE)
    buffer[:edge] *= np.linspace(0.0, 1.0, edge)[:, None] ** 1.3
    buffer[-edge:] *= np.linspace(1.0, 0.0, edge)[:, None] ** 1.4
    peak_now = float(np.max(np.abs(buffer)))
    if peak_now > 0:
        buffer *= peak / peak_now
    pcm = np.clip(buffer * 32767.0, -32768, 32767).astype("<i2")
    wav_path = OUT / f"{name}.wav"
    with wave.open(str(wav_path), "wb") as wav_file:
        wav_file.setnchannels(2)
        wav_file.setsampwidth(2)
        wav_file.setframerate(RATE)
        wav_file.writeframes(pcm.tobytes())
    m4a_path = OUT / f"{name}.m4a"
    try:
        subprocess.run(
            ["/usr/bin/afconvert", "-f", "m4af", "-d", "aac", "-b", "128000", str(wav_path), str(m4a_path)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        print(f"{name}: {m4a_path.stat().st_size / 1024:.0f} KB AAC, {wav_path.stat().st_size / 1024:.0f} KB WAV")
    except Exception as error:
        print(f"{name}: WAV written; AAC conversion unavailable ({error})")


def build_train() -> None:
    buffer = np.zeros((SAMPLES, 2), dtype=np.float64)
    progression = [
        ("Dmaj9", [38, 50, 57, 61, 64, 66]),
        ("Bm9", [35, 47, 54, 57, 61, 62]),
        ("Gmaj9", [31, 43, 50, 54, 57, 59]),
        ("A6sus", [33, 45, 52, 57, 62, 64]),
    ]
    melodies = [
        [74, 78, 76, 81, 73, 78, 76, 74],
        [71, 74, 73, 78, 69, 74, 73, 71],
        [67, 71, 69, 74, 66, 71, 69, 67],
        [69, 73, 76, 74, 66, 69, 73, 76],
    ]
    for bar in range(16):
        chord_name, chord = progression[bar % 4]
        start_bar = bar * BAR
        # Warm sustained voices.
        for voice_index, note in enumerate(chord[1:]):
            pad = soft_pad(midi(note), BAR + 1.7, phase=voice_index * 1.3 + bar * 0.21)
            add_mono(buffer, pad, start_bar - 0.35, pan=(-0.55 + voice_index * 0.2), gain=0.038)
        # Soft bass.
        bass_note = felt_note(midi(chord[0]), BAR * 0.9, 0.15)
        add_mono(buffer, bass_note, start_bar, pan=0.0, gain=0.24)
        # Felt piano arpeggio, gently humanized.
        arp = [chord[2], chord[3], chord[4], chord[5], chord[4], chord[2], chord[3], chord[5]]
        for step, note in enumerate(arp):
            when = start_bar + step * EIGHTH + rng.normal(0, 0.007)
            gain = (0.15 if step in (0, 4) else 0.105) * (0.9 + rng.random() * 0.2)
            add_mono(buffer, felt_note(midi(note + 12), 3.4, 0.7), when, pan=(-0.25 + 0.08 * (step % 4)), gain=gain)
        # Original, unhurried motif.
        melody = melodies[bar % 4]
        if bar % 4 in (0, 2):
            for index, offset in enumerate([0.0, 1.5, 3.0]):
                note = melody[(bar * 2 + index) % len(melody)] - 12
                add_mono(
                    buffer,
                    bell_note(midi(note), 3.2, 0.75),
                    start_bar + offset * BEAT + 0.02,
                    pan=0.26 if index % 2 else -0.26,
                    gain=0.068,
                )
    add_rail_rhythm(buffer, 0.055)
    finish_track(buffer, "night-train", 0.74)


def build_sea() -> None:
    buffer = np.zeros((SAMPLES, 2), dtype=np.float64)
    progression = [
        ([38, 50, 57, 61, 64, 66], [74, 73, 69, 66, 69, 73]),
        ([31, 43, 50, 54, 57, 59], [71, 69, 66, 62, 66, 69]),
        ([35, 47, 54, 57, 61, 62], [73, 74, 78, 76, 73, 69]),
        ([33, 45, 52, 57, 59, 64], [69, 73, 76, 73, 71, 69]),
    ]
    # Four ocean swells per minute, their envelopes periodic across the loop boundary.
    t_all = np.arange(SAMPLES, dtype=np.float64) / RATE
    swell = (0.46 + 0.54 * (0.5 + 0.5 * np.sin(2 * math.pi * t_all / 15.0 - math.pi / 2)) ** 1.6)
    for channel in range(2):
        raw = filtered_noise(SAMPLES, 720.0, 1.8)
        hiss = filtered_noise(SAMPLES, 2600.0, 1.5)
        pan_phase = 0.0 if channel == 0 else 0.85
        slow_mod = 0.72 + 0.28 * np.sin(2 * math.pi * t_all / 30.0 + pan_phase)
        buffer[:, channel] += (raw * 0.074 + hiss * 0.018) * swell * slow_mod
    for bar in range(16):
        chord, melody = progression[bar % 4]
        start_bar = bar * BAR
        for voice_index, note in enumerate(chord[1:]):
            pad = soft_pad(midi(note), BAR + 2.0, phase=voice_index * 0.9 + bar * 0.17)
            add_mono(buffer, pad, start_bar - 0.45, pan=(-0.55 + voice_index * 0.22), gain=0.052)
        add_mono(buffer, felt_note(midi(chord[0]), BAR, 0.15), start_bar, gain=0.18)
        if bar % 2 == 0:
            motif = melody[:4]
            for index, note in enumerate(motif):
                when = start_bar + index * 1.25 * BEAT + 0.1
                add_mono(buffer, felt_note(midi(note - 12), 4.2, 0.55), when, pan=(-0.2 + 0.12 * index), gain=0.115)
                add_mono(buffer, bell_note(midi(note), 3.8, 0.6), when + 0.015, pan=(0.25 - 0.1 * index), gain=0.042)
        # A sparse echo from the previous phrase.
        echo_note = melody[(bar + 3) % len(melody)] - 12
        add_mono(buffer, felt_note(midi(echo_note), 4.5, 0.35), start_bar + 3.25 * BEAT, pan=0.3, gain=0.064)
    finish_track(buffer, "moonlit-sea", 0.74)


if __name__ == "__main__":
    build_train()
    build_sea()

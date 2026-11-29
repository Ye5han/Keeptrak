"""Makes Keeptrak's original music cues (no samples, no licences needed).

Run: python3 scripts/make-sounds.py   (needs numpy)
Writes small mono WAV files to assets/sounds/.
"""
import wave
from pathlib import Path

import numpy as np

SR = 22050
OUT = Path(__file__).resolve().parent.parent / "assets" / "sounds"


def note(n):  # MIDI note number to Hz
    return 440.0 * 2 ** ((n - 69) / 12)


def tone(freq, dur, amp=0.2, attack=0.02, release=0.5, bright=0.25):
    t = np.arange(int(dur * SR)) / SR
    wave_ = np.sin(2 * np.pi * freq * t) + bright * np.sin(4 * np.pi * freq * t) + 0.08 * np.sin(6 * np.pi * freq * t)
    env = np.minimum(1, t / max(attack, 1e-3)) * np.exp(-t / max(release, 1e-3))
    return amp * wave_ * env


def pad(freqs, dur, amp=0.08, swell=2.5, fade=2.5):
    t = np.arange(int(dur * SR)) / SR
    out = np.zeros_like(t)
    for f in freqs:
        for detune in (-0.6, 0.6):
            out += np.sin(2 * np.pi * (f + detune) * t + 0.3 * np.sin(2 * np.pi * 0.2 * t))
    env = np.minimum(1, t / swell) * np.minimum(1, (dur - t) / fade)
    return amp * out * env / len(freqs)


def mix(length, *parts):
    out = np.zeros(int(length * SR))
    for start, sig in parts:
        i = int(start * SR)
        j = min(len(out), i + len(sig))
        out[i:j] += sig[: j - i]
    return out


def reverb(sig, mix_=0.3):
    out = sig.copy()
    for delay, gain in ((0.031, 0.5), (0.047, 0.45), (0.071, 0.4), (0.113, 0.35), (0.167, 0.3)):
        d = int(delay * SR)
        echo = np.zeros_like(sig)
        echo[d:] = sig[:-d]
        for _ in range(3):
            echo[d:] += gain * echo[:-d] * 0.5
        out += mix_ * gain * echo
    return out


def save(name, sig):
    sig = reverb(sig)
    sig = sig / max(1e-6, np.max(np.abs(sig))) * 0.8
    data = (sig * 32767).astype(np.int16)
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(name, f"{len(data) / SR:.1f}s")


# Goal start: a slow, warm swell (Dmaj9) with a few sparkling notes on top.
start = mix(
    9.0,
    (0.0, pad([note(50), note(57), note(62), note(66), note(69)], 9.0, swell=3.0, fade=3.0)),
    *[(1.2 + i * 0.55, tone(note(n), 3.0, amp=0.07, release=1.2)) for i, n in enumerate([74, 78, 81, 85, 81, 78])],
)
save("start.wav", start)

# Tick: two bright, quick notes.
chime = mix(1.4, (0.0, tone(note(84), 1.2, amp=0.25, release=0.35)), (0.09, tone(note(91), 1.2, amp=0.2, release=0.4)))
save("chime.wav", chime)

# Milestone: a rising arpeggio over a pad.
arp = [62, 66, 69, 74, 78, 81, 86]
milestone = mix(
    6.0,
    (0.0, pad([note(50), note(57), note(62), note(66)], 6.0, swell=0.8, fade=2.5, amp=0.07)),
    *[(0.15 * i, tone(note(n), 2.5, amp=0.12, release=0.9)) for i, n in enumerate(arp)],
    (1.2, tone(note(90), 3.5, amp=0.09, release=1.6)),
)
save("milestone.wav", milestone)

# Goal complete: a fuller swell that resolves, with a final shimmer.
done = mix(
    8.0,
    (0.0, pad([note(45), note(52), note(57), note(61), note(64)], 4.0, swell=1.0, fade=1.5)),
    (3.2, pad([note(50), note(57), note(62), note(66), note(69), note(73)], 4.8, swell=0.6, fade=2.5)),
    *[(0.2 + 0.18 * i, tone(note(n), 2.0, amp=0.09, release=0.8)) for i, n in enumerate([69, 73, 76, 81, 85])],
    *[(3.3 + 0.12 * i, tone(note(n), 3.0, amp=0.1, release=1.2)) for i, n in enumerate([74, 78, 81, 86, 90])],
)
save("done.wav", done)

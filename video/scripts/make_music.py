"""Synthesize the background music bed and sound effects.

The music is generated here instead of downloaded, so it has no licensing
questions. It follows common advice for study music: instrumental, slow
(about 70 BPM), soft major-seventh harmony, no sudden changes in loudness.

Outputs (in public/):
    music/bed.wav     the full-length music bed, matched to the timeline
    sfx/whoosh.wav    scene transition
    sfx/chime.wav     title and conclusion
    sfx/tick.wav      list items appearing

To use a different track instead, put it at public/music/bed.wav (WAV, or
change MUSIC_FILE in src/theme.ts).
"""
import json
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, lfilter, oaconvolve

VIDEO = Path(__file__).resolve().parents[1]
TIMELINE = VIDEO / "src" / "data" / "timeline.json"
PUBLIC = VIDEO / "public"
SR = 32000
BPM = 70
BEAT = 60 / BPM
rng = np.random.default_rng(7)


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


# Key of F major. Each chord lasts two bars (8 beats).
PROGRESSIONS = [
    [("F", [53, 57, 60, 64]), ("Am7", [57, 60, 64, 67]), ("Dm9", [50, 57, 60, 64]), ("Bbmaj7", [46, 53, 57, 62])],
    [("Fmaj7", [53, 57, 60, 64]), ("C/E", [52, 55, 60, 62]), ("Dm7", [50, 53, 57, 60]), ("Bbmaj9", [46, 53, 57, 60])],
    [("Gm7", [55, 58, 62, 65]), ("Am7", [57, 60, 64, 67]), ("Bbmaj7", [58, 62, 65, 69]), ("Csus", [48, 55, 60, 65])],
]


def write_wav(path: Path, stereo: np.ndarray, sr: int = SR) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = np.clip(stereo, -1, 1)
    pcm = (data * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.T.reshape(-1).tobytes() if pcm.ndim == 2 else pcm.tobytes())


def env_adsr(n: int, a: float, r: float) -> np.ndarray:
    t = np.arange(n) / SR
    e = np.minimum(1.0, t / a)
    rel = np.clip((n / SR - t) / r, 0, 1)
    return e * rel


def pad_voice(freq: float, n: int) -> np.ndarray:
    t = np.arange(n) / SR
    sig = np.zeros(n, dtype=np.float32)
    for detune in (-0.12, 0.0, 0.11):
        f = freq * 2 ** (detune / 12)
        ph = rng.uniform(0, 2 * np.pi)
        sig += np.sin(2 * np.pi * f * t + ph) + 0.18 * np.sin(4 * np.pi * f * t + ph)
    # slow tremolo for movement
    sig *= 1 + 0.08 * np.sin(2 * np.pi * 0.15 * t + rng.uniform(0, 6))
    return sig / 3


def pluck(freq: float, dur: float = 2.2) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.35 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t * 3)
        + 0.12 * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t * 6)
    )
    attack = np.minimum(1.0, t / 0.006)
    return (sig * attack * np.exp(-t * 1.9)).astype(np.float32)


def reverb_ir(seconds: float = 2.4) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n).astype(np.float32) * np.exp(-t * 2.6).astype(np.float32)
    b, a = butter(1, 3500 / (SR / 2))
    ir = lfilter(b, a, ir).astype(np.float32)
    ir[0] = 0
    return ir / np.sqrt(np.sum(ir ** 2))


def make_bed(total_sec: float) -> np.ndarray:
    n_total = int((total_sec + 2) * SR)
    left = np.zeros(n_total, dtype=np.float32)
    right = np.zeros(n_total, dtype=np.float32)
    chord_len = 8 * BEAT
    chord_n = int(chord_len * SR)
    overlap = int(1.5 * SR)

    pos, idx = 0, 0
    while pos < n_total:
        prog = PROGRESSIONS[(idx // 8) % len(PROGRESSIONS)] if idx // 4 % 2 else PROGRESSIONS[0]
        _, notes = prog[idx % 4]
        n = min(chord_n + overlap, n_total - pos)
        e = env_adsr(n, 1.6, 1.8)
        # pad: chord one octave below the written notes, plus bass root
        pad = sum(pad_voice(midi(m - 12), n) for m in notes) * 0.13
        bass = np.sin(2 * np.pi * midi(notes[0] - 24) * np.arange(n) / SR).astype(np.float32) * 0.16
        left[pos:pos + n] += (pad * 1.0 + bass) * e
        right[pos:pos + n] += (pad * 0.92 + bass) * e

        # sparse eighth-note arpeggio, a gentle "piano" layer
        pattern = [0, 2, 1, 3, 2, 1, 3, 0]
        for step in range(16):
            if rng.random() > 0.5:
                continue
            note = notes[pattern[step % 8]] + 12
            p = pluck(midi(note)) * rng.uniform(0.05, 0.085)
            start = pos + int(step * BEAT / 2 * SR)
            end = min(start + len(p), n_total)
            if start >= n_total:
                break
            pan = 0.5 + 0.35 * np.sin(step * 0.9 + idx)
            left[start:end] += p[: end - start] * (1 - pan)
            right[start:end] += p[: end - start] * pan
        pos += chord_n
        idx += 1

    b, a = butter(2, 2600 / (SR / 2))
    left = lfilter(b, a, left).astype(np.float32)
    right = lfilter(b, a, right).astype(np.float32)
    ir = reverb_ir()
    wet_l = oaconvolve(left, ir)[:n_total]
    wet_r = oaconvolve(right, np.roll(ir, 97))[:n_total]
    left = 0.65 * left + 0.35 * wet_l
    right = 0.65 * right + 0.35 * wet_r

    out = np.stack([left, right])
    t = np.arange(n_total) / SR
    fade = np.minimum(1, t / 4) * np.clip((n_total / SR - t) / 8, 0, 1)
    out *= fade
    return out / np.max(np.abs(out)) * 0.8


def make_whoosh() -> np.ndarray:
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n).astype(np.float32)
    out = np.zeros(n, dtype=np.float32)
    cuts = [300, 900, 2200, 4000]
    filtered = [lfilter(*butter(2, c / (SR / 2)), noise) for c in cuts]
    pos = t / t[-1]
    for i, f in enumerate(filtered):
        w = np.clip(1 - np.abs(pos * (len(cuts) - 1) - i), 0, 1)
        out += f * w
    env = np.sin(np.pi * np.clip(pos, 0, 1)) ** 2
    out *= env
    out /= np.max(np.abs(out))
    return np.stack([out * 0.5, np.roll(out, 200) * 0.5])


def make_chime() -> np.ndarray:
    n = int(3.0 * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for f, amp in [(midi(77), 1.0), (midi(81), 0.7), (midi(84), 0.5)]:
        for ratio, a2, d in [(1, 1, 1.4), (2.76, 0.3, 3.0), (5.4, 0.12, 5.0)]:
            sig += amp * a2 * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * d)
    sig *= np.minimum(1, t / 0.004)
    sig = sig / np.max(np.abs(sig)) * 0.6
    return np.stack([sig, np.roll(sig, 300)])


def make_tick() -> np.ndarray:
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * midi(84) * t) * np.exp(-t * 28) + 0.3 * np.sin(2 * np.pi * midi(91) * t) * np.exp(-t * 40)
    sig *= np.minimum(1, t / 0.002)
    sig = sig / np.max(np.abs(sig)) * 0.5
    return np.stack([sig, sig])


def main() -> None:
    timeline = json.loads(TIMELINE.read_text(encoding="utf-8"))
    total = timeline["totalFrames"] / timeline["fps"]
    print(f"Rendering {total / 60:.1f} minutes of music...")
    write_wav(PUBLIC / "music" / "bed.wav", make_bed(total))
    write_wav(PUBLIC / "sfx" / "whoosh.wav", make_whoosh())
    write_wav(PUBLIC / "sfx" / "chime.wav", make_chime())
    write_wav(PUBLIC / "sfx" / "tick.wav", make_tick())
    print("Wrote public/music/bed.wav and public/sfx/*.wav")


if __name__ == "__main__":
    main()

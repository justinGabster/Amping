"""Mix the final soundtrack from the timeline, without Remotion.

Matches what src/Main.tsx plays: narration per scene, the music bed ducked
under speech (same levels as MUSIC_SPEECH / MUSIC_GAP), a whoosh at each scene
change, chimes at the title and the closing card, and a soft tick when each
cued sentence starts.

Then joins it with the silent video:
    out/video_only.mp4 + out/soundtrack.wav -> out/amping_walkthrough.mp4
"""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

VIDEO = Path(__file__).resolve().parents[1]
PUBLIC = VIDEO / "public"
OUT = VIDEO / "out"
SR = 48000
MUSIC_SPEECH, MUSIC_GAP = 0.07, 0.16


def load(path: Path) -> np.ndarray:
    """Read a 16-bit WAV as float stereo at 48 kHz, shape (2, n)."""
    with wave.open(str(path), "rb") as w:
        rate, ch = w.getframerate(), w.getnchannels()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    data = data.reshape(-1, ch).T
    if ch == 1:
        data = np.vstack([data, data])
    if rate != SR:
        g = np.gcd(SR, rate)
        data = resample_poly(data, SR // g, rate // g, axis=1).astype(np.float32)
    return data


def add(mix: np.ndarray, clip: np.ndarray, at_sec: float, gain: float) -> None:
    start = int(round(at_sec * SR))
    if start >= mix.shape[1]:
        return
    end = min(mix.shape[1], start + clip.shape[1])
    mix[:, start:end] += clip[:, : end - start] * gain


def main() -> None:
    tl = json.loads((VIDEO / "src" / "data" / "timeline.json").read_text(encoding="utf-8"))
    fps, total = tl["fps"], tl["totalFrames"]
    n = int(total / fps * SR)
    mix = np.zeros((2, n), dtype=np.float32)

    whoosh, chime, tick = (load(PUBLIC / "sfx" / f) for f in ("whoosh.wav", "chime.wav", "tick.wav"))
    speech = []
    for i, s in enumerate(tl["scenes"]):
        t0 = s["from"] / fps
        add(mix, load(PUBLIC / "audio" / f"{s['id']}.wav"), t0, 1.0)
        if i > 0:
            add(mix, whoosh, t0, 0.18)
        for x in s["sentences"]:
            speech.append(((s["from"] + x["start"]) / fps, (s["from"] + x["end"]) / fps))
            if x["cue"] and s["id"] != "intro":
                add(mix, tick, (s["from"] + x["start"]) / fps, 0.22)
            if s["id"] == "conclusion" and x["cue"] == "thanks":
                add(mix, chime, (s["from"] + x["start"]) / fps, 0.3)
    add(mix, chime, 6 / fps, 0.35)

    # music, ducked by distance (in frames) to the nearest spoken sentence
    music = load(PUBLIC / "music" / "bed.wav")[:, :n]
    frames = np.arange(total)
    dist = np.full(total, np.inf)
    for a, b in speech:
        fa, fb = a * fps, b * fps
        d = np.where(frames < fa, fa - frames, np.where(frames > fb, frames - fb, 0))
        dist = np.minimum(dist, d)
    level = MUSIC_SPEECH + (MUSIC_GAP - MUSIC_SPEECH) * np.clip(dist / 20, 0, 1)
    fade = np.interp(frames, [0, 30, total - 150, total], [0, 1, 1, 0])
    gain = np.interp(np.arange(music.shape[1]) / SR * fps, frames, level * fade).astype(np.float32)
    mix[:, : music.shape[1]] += music * gain

    peak = np.max(np.abs(mix))
    if peak > 0.89:
        mix *= 0.89 / peak  # about -1 dBFS true peak, headroom for AAC
    OUT.mkdir(exist_ok=True)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(OUT / "soundtrack.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.T.reshape(-1).tobytes())
    print(f"Wrote out/soundtrack.wav ({n / SR / 60:.1f} min, peak {peak:.2f})")

    video = OUT / "video_only.mp4"
    if video.exists():
        subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(video), "-i", str(OUT / "soundtrack.wav"),
             "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest",
             "-movflags", "+faststart", str(OUT / "amping_walkthrough.mp4")],
            check=True,
        )
        print("Wrote out/amping_walkthrough.mp4")
    else:
        print("out/video_only.mp4 not found yet; run scripts/render_chunks.mjs first, then this script again.")


if __name__ == "__main__":
    main()

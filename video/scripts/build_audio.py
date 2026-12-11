"""Generate the narration with Piper TTS and the timeline the video follows.

For each scene in narration/script.json, every sentence is synthesized
separately, so the video knows exactly when each sentence starts. The
sentences are joined with short pauses into one WAV per scene
(public/audio/<scene>.wav), and the timings go to src/data/timeline.json.

Sentences are cached by text and voice settings in .cache/tts, so editing one
sentence only re-synthesizes that sentence.

Usage:
    python scripts/build_audio.py                 # voice from script.json
    python scripts/build_audio.py --voice en_US-ryan-high
"""
import argparse
import hashlib
import io
import json
import math
import re
import wave
from pathlib import Path

import numpy as np

try:  # the package was renamed; support both names
    from piper_tts import PiperVoice, SynthesisConfig  # type: ignore
except ImportError:
    from piper import PiperVoice, SynthesisConfig

VIDEO = Path(__file__).resolve().parents[1]
SCRIPT = VIDEO / "narration" / "script.json"
VOICES = VIDEO / "voices"
AUDIO_OUT = VIDEO / "public" / "audio"
CACHE = VIDEO / ".cache" / "tts"
TIMELINE = VIDEO / "src" / "data" / "timeline.json"
FPS = 30


def apply_pronunciations(text: str, table: dict) -> str:
    for key in sorted(table, key=len, reverse=True):
        left = r"\b" if key[0].isalnum() else ""
        right = r"\b" if key[-1].isalnum() else ""
        text = re.sub(left + re.escape(key) + right, table[key], text)
    return text


def synth(voice, cfg, text: str, cache_key: str) -> tuple[np.ndarray, int]:
    path = CACHE / f"{cache_key}.wav"
    if not path.exists():
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            voice.synthesize_wav(text, w, syn_config=cfg)
        path.write_bytes(buf.getvalue())
    with wave.open(str(path), "rb") as w:
        rate = w.getframerate()
        audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return audio, rate


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", help="Piper voice name in voices/ (overrides script.json)")
    args = ap.parse_args()

    spec = json.loads(SCRIPT.read_text(encoding="utf-8"))
    voice_name = args.voice or spec["voice"]
    model = VOICES / f"{voice_name}.onnx"
    if not model.exists():
        raise SystemExit(
            f"Voice model {model} not found. Download it with:\n"
            f"  python -m piper.download_voices {voice_name} --data-dir voices"
        )
    voice = PiperVoice.load(str(model))
    cfg = SynthesisConfig(length_scale=spec["length_scale"], noise_scale=0.667, noise_w_scale=0.8)

    AUDIO_OUT.mkdir(parents=True, exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)

    pause, lead, tail = spec["sentence_pause"], spec["scene_lead_in"], spec["scene_tail"]
    scenes_out, cursor = [], 0
    for scene in spec["scenes"]:
        chunks, sentences, rate = [], [], None
        t = lead
        for i, item in enumerate(scene["sentences"]):
            text = item if isinstance(item, str) else item["t"]
            cue = None if isinstance(item, str) else item.get("cue")
            spoken = apply_pronunciations(text, spec["pronunciations"])
            key = hashlib.sha1(
                f"{voice_name}|{spec['length_scale']}|{spoken}".encode("utf-8")
            ).hexdigest()[:16]
            audio, rate = synth(voice, cfg, spoken, key)
            dur = len(audio) / rate
            sentences.append({
                "text": text,
                "cue": cue,
                "start": round(t * FPS),
                "end": round((t + dur) * FPS),
            })
            chunks.append(audio)
            t += dur
            if i < len(scene["sentences"]) - 1:
                chunks.append(np.zeros(int(pause * rate), dtype=np.int16))
                t += pause
        total_sec = t + tail
        lead_pad = np.zeros(int(lead * rate), dtype=np.int16)
        tail_pad = np.zeros(int(tail * rate), dtype=np.int16)
        full = np.concatenate([lead_pad, *chunks, tail_pad])
        with wave.open(str(AUDIO_OUT / f"{scene['id']}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(full.tobytes())

        frames = math.ceil(total_sec * FPS)
        scenes_out.append({
            "id": scene["id"],
            "chapter": scene["chapter"],
            "title": scene["title"],
            "from": cursor,
            "durationInFrames": frames,
            "sentences": sentences,
        })
        cursor += frames
        print(f"{scene['id']:<12} {total_sec:6.1f}s  {len(sentences)} sentences")

    TIMELINE.parent.mkdir(parents=True, exist_ok=True)
    TIMELINE.write_text(
        json.dumps({"fps": FPS, "voice": voice_name, "totalFrames": cursor, "scenes": scenes_out}, indent=1),
        encoding="utf-8",
    )
    print(f"Total: {cursor / FPS / 60:.1f} minutes ({cursor} frames)")


if __name__ == "__main__":
    main()

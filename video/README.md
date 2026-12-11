# Amping explainer video

A narrated motion walkthrough of the EDA paper (`eda/EDA_Davao_Dengue.md`), built with [Remotion](https://www.remotion.dev/). Charts are drawn from the paper's own outputs (`eda/outputs/` and the cached weekly table), so every number on screen matches the paper.

## Requirements

- Node.js 18+ and npm
- Python 3.10+ with `pandas`, `numpy`, `scipy`, `pyarrow`, `piper-tts`
- FFmpeg is not needed separately; Remotion ships its own

## First-time setup

```powershell
cd video
npm install
pip install piper-tts
python -m piper.download_voices en_US-lessac-high --data-dir voices
npm run assets      # exports data, synthesizes narration, generates music
```

`npm run assets` runs three scripts:

| Script | What it does |
|---|---|
| `scripts/export_data.py` | Copies figures and writes small JSON files to `src/data/` from `eda/outputs/` |
| `scripts/build_audio.py` | Synthesizes each sentence with Piper, writes `public/audio/<scene>.wav` and `src/data/timeline.json` |
| `scripts/make_music.py` | Generates the background music and sound effects in `public/` |

## Preview and render

```powershell
npm run studio      # opens the Remotion preview in the browser
npm run render      # writes out/amping_walkthrough.mp4
```

`npm run render` renders the silent video in four resumable chunks (`scripts/render_chunks.mjs`), then mixes the soundtrack with NumPy and joins the two with FFmpeg (`scripts/mix_audio.py`). If a chunk fails, run it again: finished chunks are skipped. On a laptop the full 24-minute render takes about 1.5–2 hours. `npm run render:direct` does everything in one Remotion pass instead, but its audio step failed after 1h43m on this machine. To change audio only (narration levels, music), run `python scripts/mix_audio.py` again without re-rendering the video.

`npm run stills -- <sceneId>` renders one preview frame per sentence into `out/stills/` for checking layouts quickly.

## Editing

- **Narration:** edit `narration/script.json`, then run `npm run voice` and `npm run music` (the music length follows the narration). Only changed sentences are re-synthesized.
- **Pronunciation:** add entries to `pronunciations` in `script.json`. The captions keep the original spelling.
- **Voice:** change `voice` in `script.json` (other downloaded voices: `en_US-ryan-high`, `en_GB-cori-high`). Speed is `length_scale` (higher is slower).
- **Visuals:** each scene is a component in `src/scenes/`. Animations are keyed to sentence `cue` names in the script, so they stay in sync when the narration changes.
- **Music:** replace `public/music/bed.wav` with any track, or change the levels in `src/Main.tsx` and `scripts/mix_audio.py` (`MUSIC_SPEECH`, `MUSIC_GAP`).

Generated files (`public/audio`, `public/music`, `public/sfx`, `public/figures`, `src/data`, `voices`, `out`) are git-ignored.

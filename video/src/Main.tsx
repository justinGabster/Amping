import React from "react";
import { AbsoluteFill, Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Background, Captions, ChapterLabel, ProgressBar } from "./components/chrome";
import { Fill } from "./components/ui";
import { SCENES } from "./scenes";
import { MUSIC_FILE } from "./theme";
import { SceneProvider, timeline } from "./timeline";

const MUSIC_SPEECH = 0.07; // music level under the voice
const MUSIC_GAP = 0.16; // music level in pauses between sentences and scenes

const speech = timeline.scenes.flatMap((s) => s.sentences.map((x) => [s.from + x.start, s.from + x.end] as const));

const musicVolume = (f: number) => {
  let d = Infinity;
  for (const [a, b] of speech) {
    if (f >= a && f <= b) {
      d = 0;
      break;
    }
    d = Math.min(d, f < a ? a - f : f - b);
  }
  const level = interpolate(d, [0, 20], [MUSIC_SPEECH, MUSIC_GAP], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fade = interpolate(f, [0, 30, timeline.totalFrames - 150, timeline.totalFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return level * fade;
};

const SceneFrame: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 14, duration - 14, duration], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blur = interpolate(frame, [0, 14], [8, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: o, filter: blur > 0.1 ? `blur(${blur}px)` : undefined }}>{children}</AbsoluteFill>;
};

const Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const scene = timeline.scenes.find((s) => frame >= s.from && frame < s.from + s.durationInFrames) ?? timeline.scenes[timeline.scenes.length - 1];
  const local = frame - scene.from;
  return (
    <>
      <ChapterLabel scene={scene} localFrame={local} />
      <Captions scene={scene} localFrame={local} />
      <ProgressBar />
    </>
  );
};

export const Main: React.FC = () => {
  return (
    <Fill>
      <Background />
      <Html5Audio src={staticFile(MUSIC_FILE)} volume={musicVolume} />
      {timeline.scenes.map((s, i) => {
        const Comp = SCENES[s.id];
        if (!Comp) throw new Error(`No component for scene ${s.id}`);
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.durationInFrames} name={s.id}>
            <SceneProvider value={s}>
              <Html5Audio src={staticFile(`audio/${s.id}.wav`)} />
              {i > 0 && <Html5Audio src={staticFile("sfx/whoosh.wav")} volume={0.18} />}
              <SceneFrame duration={s.durationInFrames}>
                <Comp />
              </SceneFrame>
            </SceneProvider>
          </Sequence>
        );
      })}
      <Overlay />
    </Fill>
  );
};

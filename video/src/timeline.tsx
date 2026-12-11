import React, { createContext, useContext } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import timelineJson from "./data/timeline.json";

export type Sentence = { text: string; cue: string | null; start: number; end: number };
export type SceneInfo = {
  id: string;
  chapter: string;
  title: string;
  from: number;
  durationInFrames: number;
  sentences: Sentence[];
};
export type Timeline = { fps: number; voice: string; totalFrames: number; scenes: SceneInfo[] };

export const timeline = timelineJson as Timeline;

const SceneCtx = createContext<SceneInfo | null>(null);
export const SceneProvider = SceneCtx.Provider;

export const useScene = (): SceneInfo => {
  const s = useContext(SceneCtx);
  if (!s) throw new Error("useScene must be used inside a scene");
  return s;
};

/** Local frame (within the scene) at which the sentence with this cue starts. */
export const useCue = (cue: string): number => {
  const s = useScene();
  const found = s.sentences.find((x) => x.cue === cue);
  if (!found) throw new Error(`Cue "${cue}" not found in scene "${s.id}"`);
  return found.start;
};

/** Returns several cue frames at once: const [a, b] = useCues("a", "b"). */
export const useCues = (...cues: string[]): number[] => {
  const s = useScene();
  return cues.map((cue) => {
    const found = s.sentences.find((x) => x.cue === cue);
    if (!found) throw new Error(`Cue "${cue}" not found in scene "${s.id}"`);
    return found.start;
  });
};

/** 0 → 1 spring that starts at `at` (local frames). */
export const useEnter = (at: number, opts: { damping?: number; durationInFrames?: number } = {}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - at,
    fps,
    config: { damping: opts.damping ?? 200 },
    durationInFrames: opts.durationInFrames ?? 24,
  });
};

/** Linear-eased progress 0 → 1 between two local frames. */
export const useProgress = (from: number, to: number) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
};

/** True while local frame is at or after `at`. */
export const useAfter = (at: number) => useCurrentFrame() >= at;

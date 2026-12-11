import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, FONT } from "../theme";
import { SceneInfo, timeline } from "../timeline";

/** Slowly drifting gradient background shared by every scene. */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const blob = (x: number, y: number, r: number, color: string, speed: number, phase: number) => {
    const cx = x + Math.sin(t * speed + phase) * 120;
    const cy = y + Math.cos(t * speed * 0.8 + phase) * 80;
    return `radial-gradient(circle ${r}px at ${cx}px ${cy}px, ${color}, transparent 70%)`;
  };
  return (
    <AbsoluteFill
      style={{
        background: [
          blob(300, 250, 700, "rgba(77,171,247,0.13)", 0.05, 0),
          blob(1600, 850, 800, "rgba(255,107,107,0.10)", 0.04, 2),
          blob(1200, 150, 600, "rgba(99,230,190,0.07)", 0.06, 4),
          `linear-gradient(160deg, ${C.bg} 0%, ${C.bg2} 100%)`,
        ].join(","),
      }}
    >
      {/* faint grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      />
    </AbsoluteFill>
  );
};

/** Chapter label in the top-left corner. */
export const ChapterLabel: React.FC<{ scene: SceneInfo; localFrame: number }> = ({ scene, localFrame }) => {
  if (scene.id === "intro") return null;
  const o = interpolate(localFrame, [0, 15], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        top: 40,
        left: 120,
        fontFamily: FONT,
        fontSize: 22,
        letterSpacing: 3,
        textTransform: "uppercase",
        color: C.muted,
        fontWeight: 600,
        opacity: o,
        display: "flex",
        alignItems: "center",
        gap: 14,
      }}
    >
      <span style={{ width: 10, height: 10, borderRadius: 5, background: C.cases, display: "inline-block" }} />
      {scene.chapter}
      <span style={{ color: C.faint, marginLeft: 12 }}>Amping · Davao City dengue EDA</span>
    </div>
  );
};

const CHUNK_WORDS = 15;

/** Splits a sentence into caption chunks, timed by word share. */
const chunks = (s: { text: string; start: number; end: number }) => {
  const words = s.text.split(/\s+/);
  const n = Math.max(1, Math.round(words.length / CHUNK_WORDS));
  const per = Math.ceil(words.length / n);
  const out: { text: string; start: number; end: number }[] = [];
  let used = 0;
  for (let i = 0; i < n; i++) {
    const w = words.slice(i * per, (i + 1) * per);
    if (!w.length) break;
    const start = s.start + ((s.end - s.start) * used) / words.length;
    used += w.length;
    const end = s.start + ((s.end - s.start) * used) / words.length;
    out.push({ text: w.join(" "), start, end });
  }
  return out;
};

/** Subtitles for the sentence currently being spoken. */
export const Captions: React.FC<{ scene: SceneInfo; localFrame: number }> = ({ scene, localFrame }) => {
  const all = scene.sentences.flatMap(chunks);
  const current = all.find((c) => localFrame >= c.start && localFrame < c.end + 8);
  if (!current) return null;
  const o = interpolate(localFrame, [current.start, current.start + 6, current.end, current.end + 8], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        bottom: 70,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        fontFamily: FONT,
      }}
    >
      <div
        style={{
          maxWidth: 1500,
          textAlign: "center",
          fontSize: 34,
          lineHeight: 1.35,
          fontWeight: 500,
          color: "#ffffff",
          background: "rgba(5,10,20,0.72)",
          padding: "14px 30px",
          borderRadius: 14,
          opacity: o,
        }}
      >
        {current.text}
      </div>
    </div>
  );
};

/** Thin progress bar with a tick at every chapter. */
export const ProgressBar: React.FC = () => {
  const frame = useCurrentFrame();
  const total = timeline.totalFrames;
  return (
    <div style={{ position: "absolute", bottom: 26, left: 120, right: 120, height: 6 }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,0.08)", borderRadius: 3 }} />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: `${(frame / total) * 100}%`,
          background: `linear-gradient(90deg, ${C.rain}, ${C.cases})`,
          borderRadius: 3,
        }}
      />
      {timeline.scenes.map((s) => (
        <div
          key={s.id}
          style={{
            position: "absolute",
            left: `${(s.from / total) * 100}%`,
            top: -3,
            width: 2,
            height: 12,
            background: "rgba(255,255,255,0.25)",
          }}
        />
      ))}
    </div>
  );
};

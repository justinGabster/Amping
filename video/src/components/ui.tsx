import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, Img, staticFile, Sequence, Html5Audio } from "remotion";
import { C, FONT } from "../theme";
import { useEnter, useScene } from "../timeline";

/** Fades and slides children in when local frame reaches `at`. */
export const Reveal: React.FC<{
  at: number;
  children: React.ReactNode;
  dy?: number;
  dx?: number;
  style?: React.CSSProperties;
  dimAfter?: number;
}> = ({ at, children, dy = 24, dx = 0, style, dimAfter }) => {
  const p = useEnter(at);
  const frame = useCurrentFrame();
  const dim = dimAfter !== undefined ? interpolate(frame, [dimAfter, dimAfter + 15], [1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return (
    <div
      style={{
        opacity: p * dim,
        transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; glow?: string }> = ({
  children,
  style,
  glow,
}) => (
  <div
    style={{
      background: C.panel,
      border: `1px solid ${glow ?? C.panelBorder}`,
      boxShadow: glow ? `0 0 40px ${glow}33` : undefined,
      borderRadius: 24,
      padding: 32,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Scene title shown at the top of the content area. */
export const SceneTitle: React.FC<{ text?: string }> = ({ text }) => {
  const s = useScene();
  const p = useEnter(4);
  return (
    <div
      style={{
        position: "absolute",
        top: 92,
        left: 120,
        right: 120,
        fontSize: 58,
        fontWeight: 800,
        letterSpacing: -1.5,
        color: C.text,
        opacity: p,
        transform: `translateY(${(1 - p) * -20}px)`,
      }}
    >
      {text ?? s.title}
    </div>
  );
};

/** Main content area under the title and above the captions. */
export const Stage: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: "absolute", top: 200, left: 120, right: 120, bottom: 210, ...style }}>{children}</div>
);

/** Number that counts up from 0 to `value` starting at `at`. */
export const CountUp: React.FC<{
  value: number;
  at: number;
  decimals?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  style?: React.CSSProperties;
}> = ({ value, at, decimals = 0, duration = 40, prefix = "", suffix = "", style }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [at, at + duration], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eased = 1 - Math.pow(1 - t, 3);
  const v = value * eased;
  const s = v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>
      {prefix}
      {s}
      {suffix}
    </span>
  );
};

export const BigStat: React.FC<{
  at: number;
  value: number;
  label: string;
  color?: string;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  size?: number;
}> = ({ at, value, label, color = C.accent, decimals, suffix, prefix, size = 96 }) => (
  <Reveal at={at}>
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <CountUp
        value={value}
        at={at}
        decimals={decimals}
        suffix={suffix}
        prefix={prefix}
        style={{ fontSize: size, fontWeight: 800, color, letterSpacing: -2, lineHeight: 1 }}
      />
      <span style={{ fontSize: 28, color: C.muted, fontWeight: 500 }}>{label}</span>
    </div>
  </Reveal>
);

export const Pill: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({
  children,
  color = C.accent,
  style,
}) => (
  <span
    style={{
      display: "inline-block",
      padding: "8px 20px",
      borderRadius: 999,
      background: `${color}22`,
      border: `1.5px solid ${color}88`,
      color,
      fontSize: 26,
      fontWeight: 600,
      ...style,
    }}
  >
    {children}
  </span>
);

/** Bullet row with a colored marker, used for lists that build up one by one. */
export const Bullet: React.FC<{
  at: number;
  color?: string;
  children: React.ReactNode;
  icon?: string;
  size?: number;
  dimAfter?: number;
}> = ({ at, color = C.accent, children, icon, size = 34, dimAfter }) => (
  <Reveal at={at} dx={-30} dy={0} dimAfter={dimAfter}>
    <Tick at={at} />
    <div style={{ display: "flex", alignItems: "flex-start", gap: 22, fontSize: size, lineHeight: 1.35, color: C.text }}>
      <div
        style={{
          minWidth: size * 1.35,
          height: size * 1.35,
          borderRadius: 12,
          background: `${color}22`,
          border: `2px solid ${color}`,
          color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 800,
          fontSize: size * 0.72,
        }}
      >
        {icon ?? "•"}
      </div>
      <div style={{ paddingTop: 2 }}>{children}</div>
    </div>
  </Reveal>
);

/** A figure from the paper, shown on a white card with a slow zoom. */
export const PaperFigure: React.FC<{ src: string; at: number; caption: string; style?: React.CSSProperties; zoom?: number }> = ({
  src,
  at,
  caption,
  style,
  zoom = 1.06,
}) => {
  const frame = useCurrentFrame();
  const p = useEnter(at);
  const scale = interpolate(frame, [at, at + 600], [1, zoom], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 30}px)`, display: "flex", flexDirection: "column", gap: 14, ...style }}>
      <div style={{ background: "white", borderRadius: 18, overflow: "hidden", padding: 16, flex: 1, display: "flex" }}>
        <Img
          src={staticFile(`figures/${src}`)}
          style={{ width: "100%", height: "100%", objectFit: "contain", transform: `scale(${scale})` }}
        />
      </div>
      <div style={{ color: C.muted, fontSize: 22 }}>{caption}</div>
    </div>
  );
};

/** Shows its children only between local frames `from` and `to`, with fades. */
export const Phase: React.FC<{ from: number; to?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  from,
  to = Infinity,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  if (frame < from - 1 || frame > to + 1) return null;
  const fadeIn = interpolate(frame, [from, from + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = to === Infinity ? 1 : interpolate(frame, [to - 12, to], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <div style={{ position: "absolute", inset: 0, opacity: Math.min(fadeIn, fadeOut), ...style }}>{children}</div>;
};

/** Soft tick sound at local frame `at`. */
export const Tick: React.FC<{ at: number; volume?: number }> = ({ at, volume = 0.22 }) => (
  <Sequence from={at} durationInFrames={10} layout="none">
    <Html5Audio src={staticFile("sfx/tick.wav")} volume={volume} />
  </Sequence>
);

export const Fill: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ fontFamily: FONT, color: C.text }}>{children}</AbsoluteFill>
);

import React from "react";
import { interpolate, useCurrentFrame, spring, useVideoConfig, Easing } from "remotion";
import { C, FONT } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type Bar = { label: string; value: number; color?: string };

/** Vertical bar chart whose bars grow in one after another. */
export const BarChart: React.FC<{
  data: Bar[];
  width: number;
  height: number;
  at: number;
  stagger?: number;
  max?: number;
  min?: number;
  color?: string;
  format?: (v: number) => string;
  showValues?: boolean;
  highlight?: (b: Bar, i: number) => boolean;
  highlightAt?: number;
  highlightColor?: string;
  gap?: number;
  labelSize?: number;
  valueSize?: number;
  hLine?: { value: number; label: string; color: string; at: number };
}> = ({
  data,
  width,
  height,
  at,
  stagger = 3,
  max,
  min,
  color = C.cases,
  format = (v) => v.toLocaleString("en-US"),
  showValues = true,
  highlight,
  highlightAt = Infinity,
  highlightColor = C.accent,
  gap = 0.25,
  labelSize = 20,
  valueSize = 18,
  hLine,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const padB = 40;
  const padT = showValues ? 34 : 8;
  const top = max ?? Math.max(...data.map((d) => d.value));
  const bottom = min ?? Math.min(0, ...data.map((d) => d.value));
  const plotH = height - padB - padT;
  const y = (v: number) => padT + plotH * (1 - (v - bottom) / (top - bottom));
  const bw = width / data.length;
  const hl = Number.isFinite(highlightAt) ? interpolate(frame, [highlightAt, highlightAt + 12], [0, 1], clamp) : 0;
  return (
    <svg width={width} height={height} style={{ overflow: "visible", fontFamily: FONT }}>
      <line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.25)" />
      {data.map((d, i) => {
        const p = spring({ frame: frame - at - i * stagger, fps, config: { damping: 200 }, durationInFrames: 26 });
        const isHl = highlight ? highlight(d, i) : false;
        const fill = d.color ?? color;
        const v = d.value * p;
        const y0 = y(0);
        const y1 = y(v);
        const dim = highlight && !isHl ? 1 - 0.6 * hl : 1;
        return (
          <g key={i} opacity={dim}>
            <rect
              x={i * bw + (bw * gap) / 2}
              width={bw * (1 - gap)}
              y={Math.min(y0, y1)}
              height={Math.abs(y1 - y0)}
              rx={Math.min(6, bw * 0.15)}
              fill={isHl && hl > 0 ? highlightColor : fill}
            />
            {showValues && (
              <text
                x={i * bw + bw / 2}
                y={d.value >= 0 ? y1 - 10 : y1 + valueSize + 6}
                textAnchor="middle"
                fontSize={valueSize}
                fill={C.text}
                opacity={p}
                fontWeight={600}
              >
                {format(d.value)}
              </text>
            )}
            <text x={i * bw + bw / 2} y={height - 10} textAnchor="middle" fontSize={labelSize} fill={C.muted}>
              {d.label}
            </text>
          </g>
        );
      })}
      {hLine && (
        <g opacity={interpolate(frame, [hLine.at, hLine.at + 15], [0, 1], clamp)}>
          <line
            x1={0}
            x2={width * interpolate(frame, [hLine.at, hLine.at + 25], [0, 1], clamp)}
            y1={y(hLine.value)}
            y2={y(hLine.value)}
            stroke={hLine.color}
            strokeWidth={3}
            strokeDasharray="10 8"
          />
          <text x={width} y={y(hLine.value) - 12} textAnchor="end" fill={hLine.color} fontSize={22} fontWeight={700}>
            {hLine.label}
          </text>
        </g>
      )}
    </svg>
  );
};

export type Series = { values: (number | null)[]; color: string; label?: string; width?: number; dash?: string };

/** Line chart that draws itself from left to right between drawFrom and drawTo. */
export const LineChart: React.FC<{
  series: Series[];
  width: number;
  height: number;
  drawFrom: number;
  drawTo: number;
  min?: number;
  max?: number;
  xTicks?: { index: number; label: string }[];
  yTicks?: number[];
  yFormat?: (v: number) => string;
  children?: (helpers: { x: (i: number) => number; y: (v: number) => number }) => React.ReactNode;
  area?: boolean;
  zeroLine?: boolean;
}> = ({ series, width, height, drawFrom, drawTo, min, max, xTicks = [], yTicks = [], yFormat = (v) => `${v}`, children, area, zeroLine }) => {
  const frame = useCurrentFrame();
  const n = Math.max(...series.map((s) => s.values.length));
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const lo = min ?? Math.min(...all);
  const hi = max ?? Math.max(...all);
  const padL = 70;
  const padB = 44;
  const plotW = width - padL;
  const plotH = height - padB;
  const x = (i: number) => padL + (plotW * i) / Math.max(1, n - 1);
  const y = (v: number) => plotH * (1 - (v - lo) / (hi - lo));
  const prog = interpolate(frame, [drawFrom, drawTo], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const upto = Math.floor(prog * (n - 1));
  return (
    <svg width={width} height={height} style={{ overflow: "visible", fontFamily: FONT }}>
      {yTicks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.07)" />
          <text x={padL - 12} y={y(t) + 7} textAnchor="end" fontSize={20} fill={C.muted}>
            {yFormat(t)}
          </text>
        </g>
      ))}
      {zeroLine && <line x1={padL} x2={width} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.35)" />}
      {xTicks.map((t) => (
        <text key={t.index} x={x(t.index)} y={height - 8} textAnchor="middle" fontSize={20} fill={C.muted}>
          {t.label}
        </text>
      ))}
      {series.map((s, si) => {
        let d = "";
        let areaD = "";
        let pen = false;
        let firstX = 0;
        let lastX = 0;
        const closeArea = () => {
          if (pen) areaD += `L${lastX.toFixed(1)},${y(lo).toFixed(1)}L${firstX.toFixed(1)},${y(lo).toFixed(1)}Z`;
        };
        for (let i = 0; i <= upto && i < s.values.length; i++) {
          const v = s.values[i];
          if (v === null) {
            closeArea();
            pen = false;
            continue;
          }
          const seg = `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
          if (!pen) firstX = x(i);
          d += seg;
          areaD += seg;
          lastX = x(i);
          pen = true;
        }
        closeArea();
        return (
          <g key={si}>
            {area && areaD && <path d={areaD} fill={`${s.color}22`} />}
            <path d={d} fill="none" stroke={s.color} strokeWidth={s.width ?? 3} strokeDasharray={s.dash} strokeLinejoin="round" />
          </g>
        );
      })}
      {children?.({ x, y })}
    </svg>
  );
};

/** Correlation heatmap with a diverging color scale. */
export const Heatmap: React.FC<{
  labels: string[];
  values: number[][];
  size: number;
  at: number;
  highlight?: [string, string][];
  highlightAt?: number;
}> = ({ labels, values, size, at, highlight = [], highlightAt = Infinity }) => {
  const frame = useCurrentFrame();
  const n = labels.length;
  const pad = 150;
  const cell = (size - pad) / n;
  const color = (v: number) => {
    const a = Math.min(1, Math.abs(v));
    return v >= 0 ? `rgba(255,107,107,${0.12 + a * 0.85})` : `rgba(77,171,247,${0.12 + a * 0.85})`;
  };
  const hl = Number.isFinite(highlightAt) ? interpolate(frame, [highlightAt, highlightAt + 15], [0, 1], clamp) : 0;
  const isHl = (a: string, b: string) => highlight.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  return (
    <svg width={size} height={size} style={{ fontFamily: FONT, overflow: "visible" }}>
      {labels.map((l, i) => (
        <g key={l}>
          <text x={pad - 10} y={pad + i * cell + cell * 0.65} textAnchor="end" fontSize={17} fill={C.muted}>
            {l}
          </text>
          <text
            x={pad + i * cell + cell * 0.6}
            y={pad - 10}
            fontSize={17}
            fill={C.muted}
            transform={`rotate(-55 ${pad + i * cell + cell * 0.6} ${pad - 10})`}
          >
            {l}
          </text>
        </g>
      ))}
      {values.map((row, i) =>
        row.map((v, j) => {
          const delay = at + (i + j) * 1.2;
          const o = interpolate(frame, [delay, delay + 10], [0, 1], clamp);
          const h = isHl(labels[i], labels[j]) && i !== j;
          const dim = highlight.length ? 1 - 0.65 * hl * (h ? 0 : 1) : 1;
          return (
            <g key={`${i}-${j}`} opacity={o * dim}>
              <rect x={pad + j * cell + 1} y={pad + i * cell + 1} width={cell - 2} height={cell - 2} rx={3} fill={color(v)} />
              {h && hl > 0 && (
                <rect
                  x={pad + j * cell + 1}
                  y={pad + i * cell + 1}
                  width={cell - 2}
                  height={cell - 2}
                  rx={3}
                  fill="none"
                  stroke={C.accent}
                  strokeWidth={3}
                />
              )}
            </g>
          );
        })
      )}
    </svg>
  );
};

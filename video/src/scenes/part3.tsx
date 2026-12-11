import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { BarChart, Heatmap, LineChart } from "../components/charts";
import { Bullet, Panel, Phase, Pill, Reveal, SceneTitle, Stage, Tick } from "../components/ui";
import lagAnom from "../data/lag_anomaly.json";
import lagRaw from "../data/lag_raw.json";
import results from "../data/results.json";
import spearman from "../data/spearman.json";
import { C } from "../theme";
import { useCues } from "../timeline";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type LagTable = Record<string, number[]>;
const RAW = lagRaw as LagTable;
const ANOM = lagAnom as LagTable;
const NICE: Record<string, string> = {
  tave: "mean temp",
  tmin: "min temp",
  tmax: "max temp",
  heat_index: "heat index",
  pr_sum: "rainfall (total)",
  pr_max_day: "wettest day",
  rain_days: "rain days",
  rh: "humidity",
  wind_speed: "wind speed",
  solar_rad: "solar rad.",
  uv_rad: "UV rad.",
  ndvi: "NDVI",
  spi3: "SPI-3",
  spi6: "SPI-6",
  pnp: "PNP index",
};
const VAR_COLOR: Record<string, string> = {
  pr_sum: C.rain,
  pr_max_day: "#74c0fc",
  rh: C.humid,
  wind_speed: C.purple,
  ndvi: C.veg,
  tmin: C.temp,
  tave: C.temp,
  tmax: "#ff922b",
  pnp: "#91a7ff",
};
const lagTicks = [0, 2, 4, 6, 8, 10, 12, 14, 16].map((l) => ({ index: l, label: `${l}` }));

// ---------------------------------------------------------------- redundancy
export const Redundancy: React.FC = () => {
  const [def, matrix, pairs, keepone] = useCues("def", "matrix", "pairs", "keepone");
  const labels = spearman.labels.filter((l) => l !== "log_cases");
  const values = spearman.values.slice(0, labels.length).map((r) => r.slice(0, labels.length));
  const top = Object.entries(results.collinear_pairs).slice(0, 4);
  const hl = top.map(([k]) => k.split(" ~ ") as [string, string]);
  return (
    <>
      <SceneTitle />
      <Stage>
        <div style={{ position: "absolute", left: 0, top: 0, width: 860, display: "flex", flexDirection: "column", gap: 22 }}>
          <Reveal at={def}>
            <Panel glow={C.accent} style={{ padding: 26 }}>
              <div style={{ fontSize: 30, fontWeight: 700, color: C.accent }}>Spearman ρ</div>
              <div style={{ fontSize: 26, marginTop: 8 }}>Do two variables rise and fall together in rank order? −1 to +1.</div>
              <div style={{ fontSize: 22, color: C.muted, marginTop: 8 }}>No straight-line assumption · robust to outliers and skew</div>
            </Panel>
          </Reveal>
          {top.map(([k, v], i) => (
            <Bullet key={k} at={pairs + 60 + i * 80} color={C.accent} icon={v.toFixed(2)} size={30}>
              {k
                .split(" ~ ")
                .map((x) => NICE[x] ?? x)
                .join("  ≈  ")}
            </Bullet>
          ))}
          <Reveal at={keepone}>
            <Pill color={C.humid} style={{ fontSize: 28 }}>
              Keep one per cluster
            </Pill>
          </Reveal>
        </div>
        <div style={{ position: "absolute", right: 0, top: -50 }}>
          <Heatmap labels={labels} values={values} size={720} at={matrix} highlight={hl} highlightAt={pairs + 40} />
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- autocorrelation
export const Autocorr: React.FC = () => {
  const frame = useCurrentFrame();
  const [def, bars, tail, plain, strongest] = useCues("def", "bars", "tail", "plain", "strongest");
  const ac = Object.entries(results.autocorr_log_cases).map(([l, v]) => ({ label: `${l} wk`, value: v }));
  // illustration of shifting a series
  const wave = Array.from({ length: 80 }, (_, i) => 50 + 30 * Math.sin(i / 6) + 10 * Math.sin(i / 2.3));
  const shift = interpolate(frame, [def + 20, def + 70], [0, 8], clamp);
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={bars}>
          <Reveal at={def}>
            <svg width={1680} height={420}>
              {[0, 1].map((k) => (
                <path
                  key={k}
                  d={wave.map((v, i) => `${i ? "L" : "M"}${200 + (i + (k ? shift : 0)) * 15},${(k ? 260 : 60) + v}`).join("")}
                  stroke={k ? C.purple : C.cases}
                  strokeWidth={4}
                  fill="none"
                />
              ))}
              <text x={160} y={120} fill={C.cases} fontSize={26} textAnchor="end">
                cases now
              </text>
              <text x={160} y={320} fill={C.purple} fontSize={26} textAnchor="end">
                cases L weeks ago
              </text>
              <text x={200 + 81 * 15} y={420} fill={C.muted} fontSize={26} textAnchor="end">
                shift by L = {shift.toFixed(0)} weeks, then correlate
              </text>
            </svg>
          </Reveal>
        </Phase>
        <Phase from={bars}>
          <BarChart
            data={ac}
            width={1100}
            height={600}
            at={bars + 5}
            stagger={20}
            max={1}
            color={C.purple}
            format={(v) => v.toFixed(2)}
            highlight={frame >= plain ? undefined : (b) => (frame >= tail ? b.label === "13 wk" || b.label === "26 wk" || b.label === "52 wk" : b.label === "4 wk" || b.label === "8 wk")}
            highlightAt={frame >= tail ? tail + 10 : bars + 120}
            highlightColor={frame >= tail ? C.bad : C.accent}
            labelSize={24}
            valueSize={26}
          />
          <div style={{ position: "absolute", right: 0, top: 20, width: 500, display: "flex", flexDirection: "column", gap: 26 }}>
            <Reveal at={bars}>
              <div style={{ fontSize: 26, color: C.muted }}>Autocorrelation of log cases</div>
            </Reveal>
            <Reveal at={plain}>
              <Panel style={{ padding: 26 }}>
                <div style={{ fontSize: 30 }}>
                  High now → <b style={{ color: C.accent }}>still elevated 1–2 months later</b>
                </div>
                <div style={{ fontSize: 26, color: C.muted, marginTop: 12 }}>Last year tells you little about this year.</div>
              </Panel>
            </Reveal>
            <Reveal at={strongest}>
              <Tick at={strongest} />
              <Pill color={C.purple} style={{ fontSize: 30 }}>
                Strongest feature: lagged cases
              </Pill>
            </Reveal>
          </div>
        </Phase>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- lag correlations (raw)
const LagLines: React.FC<{
  table: LagTable;
  vars: string[];
  drawFrom: number;
  emphasis?: string[];
  emphasisAt?: number;
  width?: number;
  height?: number;
  band?: number;
  bandAt?: number;
  labels?: boolean;
}> = ({ table, vars, drawFrom, emphasis, emphasisAt = Infinity, width = 1150, height = 600, band, bandAt = Infinity, labels = true }) => {
  const frame = useCurrentFrame();
  const e = Number.isFinite(emphasisAt) ? interpolate(frame, [emphasisAt, emphasisAt + 15], [0, 1], clamp) : 0;
  return (
    <LineChart
      series={vars.map((v) => ({
        values: table[v],
        color: VAR_COLOR[v] ?? C.muted,
        width: emphasis?.includes(v) ? 3 + 3 * e : 3,
      }))}
      width={width}
      height={height}
      drawFrom={drawFrom}
      drawTo={drawFrom + 60}
      min={-0.3}
      max={0.4}
      xTicks={lagTicks}
      yTicks={[-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4]}
      yFormat={(v) => v.toFixed(1)}
      zeroLine
    >
      {({ x, y }) => (
        <g>
          {band !== undefined && (
            <g opacity={Number.isFinite(bandAt) ? interpolate(frame, [bandAt, bandAt + 15], [0, 1], clamp) : 1}>
              <rect x={70} y={y(band)} width={width - 70} height={y(-band) - y(band)} fill="rgba(255,255,255,0.05)" />
              <line x1={70} x2={width} y1={y(0.35)} y2={y(0.35)} stroke={C.bad} strokeDasharray="6 6" strokeWidth={2} />
              <text x={width} y={y(0.35) - 8} textAnchor="end" fill={C.bad} fontSize={20}>
                0.35
              </text>
            </g>
          )}
          {labels && vars.map((v) => {
            const vals = table[v];
            const o = interpolate(frame, [drawFrom + 60, drawFrom + 75], [0, 1], clamp) * (emphasis && !emphasis.includes(v) ? 1 - 0.6 * e : 1);
            return (
              <text key={v} x={x(16) + 12} y={y(vals[16]) + 7} fill={VAR_COLOR[v] ?? C.muted} fontSize={20} fontWeight={600} opacity={o}>
                {NICE[v]}
              </text>
            );
          })}
        </g>
      )}
    </LineChart>
  );
};

export const Lags: React.FC = () => {
  const frame = useCurrentFrame();
  const [concept, best, raw, weak, values, rain] = useCues("concept", "best", "raw", "weak", "values", "rain");
  const L = Math.round(interpolate(frame, [concept + 30, concept + 200], [0, 16], clamp));
  const vars = ["ndvi", "tmin", "rh", "pr_sum", "wind_speed"];
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={raw}>
          <Reveal at={concept}>
            <svg width={1680} height={460} style={{ overflow: "visible" }}>
              {Array.from({ length: 21 }, (_, i) => (
                <g key={i}>
                  <rect x={60 + i * 76} y={180} width={64} height={64} rx={10} fill={i === 20 ? `${C.cases}55` : i === 20 - L ? `${C.rain}55` : C.panel} stroke={i === 20 ? C.cases : i === 20 - L ? C.rain : C.panelBorder} strokeWidth={2} />
                  <text x={92 + i * 76} y={285} textAnchor="middle" fill={C.muted} fontSize={18}>
                    {i === 20 ? "t" : `t−${20 - i}`}
                  </text>
                </g>
              ))}
              <path d={`M${92 + (20 - L) * 76},170 Q${(92 + (20 - L) * 76 + 92 + 20 * 76) / 2},${60} ${92 + 20 * 76},170`} stroke={C.accent} strokeWidth={4} fill="none" />
              <text x={(92 + (20 - L) * 76 + 92 + 20 * 76) / 2} y={70} textAnchor="middle" fill={C.accent} fontSize={30} fontWeight={700}>
                L = {L}
              </text>
              <text x={92 + 20 * 76} y={340} textAnchor="end" fill={C.cases} fontSize={26} fontWeight={700}>
                log cases this week
              </text>
              <text x={60} y={340} fill={C.rain} fontSize={26} fontWeight={700}>
                climate value L weeks earlier
              </text>
            </svg>
          </Reveal>
          <Reveal at={best} style={{ position: "absolute", left: 60, bottom: 40 }}>
            <Pill color={C.accent} style={{ fontSize: 30 }}>
              Best lag = how far ahead the variable moves
            </Pill>
          </Reveal>
        </Phase>
        <Phase from={raw}>
          <LagLines table={RAW} vars={vars} drawFrom={raw} band={0.35} bandAt={weak} labels={false} emphasis={frame >= rain ? ["pr_sum"] : undefined} emphasisAt={rain} />
          <div style={{ position: "absolute", right: 0, top: 0, width: 400, display: "flex", flexDirection: "column", gap: 20 }}>
            <Reveal at={raw}>
              <div style={{ fontSize: 24, color: C.muted }}>Raw lagged Spearman ρ with log cases · x = lag in weeks</div>
            </Reveal>
            <Reveal at={weak}>
              <Pill color={C.bad}>All weak: |ρ| &lt; 0.35</Pill>
            </Reveal>
            {frame >= values &&
              [
                ["NDVI", "0.33 (lag 3)", C.veg],
                ["wind", "−0.25 (lag 7)", C.purple],
                ["min temp", "0.23 (lag 9)", C.temp],
                ["humidity", "0.22 (lag 4)", C.humid],
                ["rainfall", "0.20 (lag 7)", C.rain],
              ].map(([n, v, c], i) => (
                <Reveal key={n} at={values + i * 40}>
                  <div style={{ fontSize: 28 }}>
                    <span style={{ color: c, fontWeight: 700 }}>{n}</span> {v}
                  </div>
                </Reveal>
              ))}
            <Reveal at={rain + 30}>
              <Tick at={rain + 30} />
              <Panel glow={C.rain} style={{ padding: 22 }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: C.rain }}>Rain leads by 6–7 weeks</div>
                <div style={{ fontSize: 22, color: C.muted, marginTop: 6 }}>breeding sites → mosquitoes develop → virus incubates</div>
              </Panel>
            </Reveal>
          </div>
        </Phase>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- anomaly
export const Anomaly: React.FC = () => {
  const frame = useCurrentFrame();
  const [trap, method, remains, compare, drop, survive, answer] = useCues("trap", "method", "remains", "compare", "drop", "survive", "answer");
  const clim = results.monthly_climatology as Record<string, { cases: number; pr_sum: number }>;
  const months = Array.from({ length: 36 }, (_, i) => clim[`${(i % 12) + 1}`]);
  const norm = (arr: number[]) => {
    const lo = Math.min(...arr);
    const hi = Math.max(...arr);
    return arr.map((v) => (v - lo) / (hi - lo));
  };
  const nc = norm(months.map((m) => m.cases));
  const nr = norm(months.map((m) => m.pr_sum));
  // a noisy "actual" week series and its seasonal average, for the method illustration
  const base = Array.from({ length: 104 }, (_, i) => 0.5 + 0.35 * Math.sin((2 * Math.PI * i) / 52 - 1.3));
  const actual = base.map((b, i) => b + 0.12 * Math.sin(i * 1.7) + 0.08 * Math.cos(i * 0.6 + 1));
  const vars = ["pr_sum", "wind_speed", "rh", "pnp", "pr_max_day", "tmax", "tave", "ndvi"];
  const best = results.best_lag_raw as Record<string, { lag: number; rho: number }>;
  const bestA = results.best_lag_anomaly as Record<string, { lag: number; rho: number }>;
  const survivors = ["rh", "pnp", "pr_max_day", "tmax", "tave"];
  const dropped = ["pr_sum", "wind_speed"];
  const hl = frame >= survive ? survivors : frame >= drop ? dropped : [];
  const rowO = (v: string) => (hl.length && !hl.includes(v) ? 0.3 : 1);
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={method}>
          <Reveal at={trap}>
            <svg width={1680} height={560} style={{ overflow: "visible" }}>
              {[
                [nc, C.cases, "cases (monthly average)"],
                [nr, C.rain, "rainfall (monthly average)"],
              ].map(([arr, col, lab], k) => (
                <g key={k}>
                  <path d={(arr as number[]).map((v, i) => `${i ? "L" : "M"}${i * 46},${80 + k * 30 + (1 - v) * 380}`).join("")} stroke={col as string} strokeWidth={5} fill="none" />
                  <text x={36 * 46} y={60 + k * 34} fill={col as string} fontSize={24} textAnchor="end" fontWeight={600}>
                    {lab as string}
                  </text>
                </g>
              ))}
            </svg>
          </Reveal>
          <Reveal at={trap + 120} style={{ position: "absolute", left: 0, bottom: 10 }}>
            <Pill color={C.bad} style={{ fontSize: 30 }}>
              Both follow the calendar → they look correlated anyway
            </Pill>
          </Reveal>
        </Phase>
        <Phase from={method} to={compare}>
          <Reveal at={method}>
            <Panel glow={C.accent} style={{ padding: "20px 30px", display: "inline-block" }}>
              <span style={{ fontSize: 38, fontWeight: 700 }}>
                anomaly = value − <span style={{ color: C.accent }}>average for that week of the year</span>
              </span>
            </Panel>
          </Reveal>
          <div style={{ marginTop: 20 }}>
            <LineChart
              series={[
                { values: actual, color: C.rain, width: 3 },
                { values: base, color: C.accent, width: 3, dash: "10 8" },
              ]}
              width={1680}
              height={440}
              drawFrom={method + 30}
              drawTo={method + 110}
              min={0}
              max={1}
            >
              {({ x, y }) => (
                <g opacity={interpolate(frame, [remains, remains + 20], [0, 1], clamp)}>
                  {actual.map((v, i) => (
                    <line key={i} x1={x(i)} x2={x(i)} y1={y(v)} y2={y(base[i])} stroke={v > base[i] ? C.humid : C.temp} strokeWidth={6} opacity={0.8} />
                  ))}
                  <text x={x(103)} y={y(0.02)} textAnchor="end" fill={C.humid} fontSize={26} fontWeight={700}>
                    the gaps = anomalies: wetter / drier than usual for that week
                  </text>
                </g>
              )}
            </LineChart>
          </div>
        </Phase>
        <Phase from={compare}>
          <div style={{ display: "flex", gap: 30, fontSize: 22, color: C.muted, marginBottom: 12, paddingLeft: 260 }}>
            <span>
              <span style={{ display: "inline-block", width: 18, height: 18, background: C.faint, borderRadius: 4, marginRight: 8 }} />
              raw best ρ
            </span>
            <span>
              <span style={{ display: "inline-block", width: 18, height: 18, background: C.accent, borderRadius: 4, marginRight: 8 }} />
              after removing season
            </span>
          </div>
          {vars.map((v, i) => {
            const at = compare + 10 + i * 8;
            const p = interpolate(frame, [at, at + 25], [0, 1], clamp);
            const pa = interpolate(frame, [compare + 70 + i * 8, compare + 95 + i * 8], [0, 1], clamp);
            const scale = 1500;
            const rw = best[v].rho;
            const an = bestA[v].rho;
            const bar = (val: number, prog: number, col: string, yOff: number) => (
              <div
                style={{
                  position: "absolute",
                  left: 260 + 520 + Math.min(0, val) * scale * prog,
                  top: yOff,
                  width: Math.abs(val) * scale * prog,
                  height: 20,
                  background: col,
                  borderRadius: 4,
                }}
              />
            );
            return (
              <div key={v} style={{ position: "relative", height: 62, opacity: rowO(v) }}>
                <div style={{ position: "absolute", left: 0, top: 10, width: 240, textAlign: "right", fontSize: 26, color: VAR_COLOR[v] ?? C.text, fontWeight: 600 }}>{NICE[v]}</div>
                <div style={{ position: "absolute", left: 780, top: 0, width: 2, height: 62, background: "rgba(255,255,255,0.3)" }} />
                {bar(rw, p, C.faint, 6)}
                {bar(an, pa, C.accent, 32)}
                <div style={{ position: "absolute", left: 1320, top: 10, fontSize: 24, color: C.muted, fontVariantNumeric: "tabular-nums", opacity: pa }}>
                  {rw.toFixed(2)} → <b style={{ color: C.text }}>{an.toFixed(2)}</b> <span style={{ fontSize: 20 }}>(lag {bestA[v].lag})</span>
                </div>
              </div>
            );
          })}
          <Reveal at={answer} style={{ position: "absolute", right: 0, bottom: -20 }}>
            <Tick at={answer} />
            <Pill color={C.accent} style={{ fontSize: 30 }}>
              Independent climate signal ≈ |ρ| 0.10–0.15
            </Pill>
          </Reveal>
        </Phase>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- seasonal profile
export const Profile: React.FC = () => {
  const frame = useCurrentFrame();
  const [chart, peaks, gap] = useCues("chart", "peaks", "gap");
  const clim = results.monthly_climatology as Record<string, { cases: number; pr_sum: number }>;
  const m = Array.from({ length: 12 }, (_, i) => clim[`${i + 1}`]);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const W = 1500;
  const H = 520;
  const x = (i: number) => 90 + (i * (W - 140)) / 11;
  const yr = (v: number) => H - 40 - (v / 70) * (H - 80);
  const yc = (v: number) => H - 40 - (v / 180) * (H - 80);
  const prog = interpolate(frame, [chart, chart + 70], [0, 1], clamp);
  const upto = prog * 11;
  const path = (f: (v: (typeof m)[number]) => number) =>
    m
      .slice(0, Math.floor(upto) + 1)
      .map((v, i) => `${i ? "L" : "M"}${x(i)},${f(v)}`)
      .join("");
  const pk = interpolate(frame, [peaks, peaks + 15], [0, 1], clamp);
  const pk2 = interpolate(frame, [peaks + 90, peaks + 105], [0, 1], clamp);
  const g = interpolate(frame, [gap, gap + 30], [0, 1], clamp);
  return (
    <>
      <SceneTitle />
      <Stage>
        <svg width={W + 180} height={H + 80} style={{ overflow: "visible", marginLeft: 0 }}>
          {names.map((n, i) => (
            <text key={n} x={x(i)} y={H} textAnchor="middle" fill={C.muted} fontSize={22}>
              {n}
            </text>
          ))}
          {m.map((v, i) => (
            <rect key={i} x={x(i) - 30} y={yr(v.pr_sum)} width={60} height={H - 40 - yr(v.pr_sum)} rx={6} fill={C.rain} opacity={0.35 * (i <= upto ? 1 : 0)} />
          ))}
          <path d={path((v) => yr(v.pr_sum))} stroke={C.rain} strokeWidth={4} fill="none" />
          <path d={path((v) => yc(v.cases))} stroke={C.cases} strokeWidth={6} fill="none" />
          <text x={x(11) + 20} y={yc(m[11].cases)} fill={C.cases} fontSize={24} fontWeight={700} opacity={prog}>
            cases / week
          </text>
          <text x={x(11) + 20} y={yr(m[11].pr_sum) - 10} fill={C.rain} fontSize={24} fontWeight={700} opacity={prog}>
            rain mm / week
          </text>
          <g opacity={pk}>
            <circle cx={x(4)} cy={yr(m[4].pr_sum)} r={12} fill={C.rain} />
            <text x={x(4)} y={yr(m[4].pr_sum) - 26} textAnchor="middle" fill={C.rain} fontSize={28} fontWeight={800}>
              May · 64 mm
            </text>
          </g>
          <g opacity={pk2}>
            <circle cx={x(6)} cy={yc(m[6].cases)} r={12} fill={C.cases} />
            <text x={x(6)} y={yc(m[6].cases) - 26} textAnchor="middle" fill={C.cases} fontSize={28} fontWeight={800}>
              July · 165 cases
            </text>
          </g>
          <g opacity={g}>
            <line x1={x(4)} x2={x(4) + (x(6) - x(4)) * g} y1={H + 40} y2={H + 40} stroke={C.accent} strokeWidth={5} />
            <line x1={x(4)} x2={x(4)} y1={H + 25} y2={H + 55} stroke={C.accent} strokeWidth={5} />
            <line x1={x(6)} x2={x(6)} y1={H + 25} y2={H + 55} stroke={C.accent} strokeWidth={5} opacity={g > 0.95 ? 1 : 0} />
            <text x={x(6) + 30} y={H + 52} fill={C.accent} fontSize={34} fontWeight={800}>
              6–7 weeks to act
            </text>
          </g>
        </svg>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- caution
export const Caution: React.FC = () => {
  const frame = useCurrentFrame();
  const [ndvi, flat, temp, curve, davao] = useCues("ndvi", "flat", "temp", "curve", "davao");
  const W = 760;
  const H = 360;
  // schematic inverted-U, peak at 27.5 °C (after Seposo et al., 2023)
  const tx = (t: number) => 40 + ((t - 24) / 7) * (W - 80);
  const ty = (r: number) => H - 50 - r * (H - 110);
  const risk = (t: number) => Math.exp(-Math.pow((t - 27.5) / 1.9, 2));
  const pts = Array.from({ length: 71 }, (_, i) => 24 + i * 0.1);
  const cp = interpolate(frame, [curve, curve + 50], [0, 1], clamp);
  const dv = interpolate(frame, [davao, davao + 20], [0, 1], clamp);
  return (
    <>
      <SceneTitle />
      <Stage>
        <div style={{ display: "flex", gap: 60 }}>
          <Reveal at={ndvi}>
            <Panel glow={C.veg} style={{ width: 810, height: 640 }}>
              <div style={{ fontSize: 32, fontWeight: 700, color: C.veg }}>1 · Vegetation index (NDVI)</div>
              <div style={{ fontSize: 22, color: C.muted, marginBottom: 14 }}>anomaly ρ with log cases by lag</div>
              <LagLines table={ANOM} vars={["ndvi", "rh"]} drawFrom={ndvi + 20} width={680} height={380} />
              {frame >= flat && (
                <Reveal at={flat}>
                  <Tick at={flat} />
                  <div style={{ fontSize: 26, marginTop: 16 }}>
                    <b style={{ color: C.veg }}>Flat</b> ≈ 0.23 at every lag → slow shared trend, not a delayed cause.{" "}
                    <b style={{ color: C.accent }}>Hold back.</b>
                  </div>
                </Reveal>
              )}
            </Panel>
          </Reveal>
          <Reveal at={temp}>
            <Panel glow={C.temp} style={{ width: 810, height: 640 }}>
              <div style={{ fontSize: 32, fontWeight: 700, color: C.temp }}>2 · Temperature</div>
              <div style={{ fontSize: 24, marginTop: 6 }}>Warmer-than-usual weeks → slightly fewer cases (ρ ≈ −0.12 to −0.15, lag 4)</div>
              <svg width={W} height={H} style={{ marginTop: 20, overflow: "visible" }}>
                <path
                  d={pts
                    .slice(0, Math.floor(cp * 70) + 1)
                    .map((t, i) => `${i ? "L" : "M"}${tx(t)},${ty(risk(t))}`)
                    .join("")}
                  stroke={C.temp}
                  strokeWidth={5}
                  fill="none"
                />
                {[24, 25, 26, 27, 28, 29, 30, 31].map((t) => (
                  <text key={t} x={tx(t)} y={H - 14} textAnchor="middle" fill={C.muted} fontSize={20}>
                    {t}°
                  </text>
                ))}
                <g opacity={cp}>
                  <line x1={tx(27.5)} x2={tx(27.5)} y1={ty(1)} y2={H - 50} stroke={C.temp} strokeDasharray="6 6" />
                  <text x={tx(27.5)} y={ty(1) - 14} textAnchor="middle" fill={C.temp} fontSize={22} fontWeight={700}>
                    peak ≈ 27.5 °C
                  </text>
                </g>
                <g opacity={dv}>
                  <circle cx={tx(26.5)} cy={ty(risk(26.5))} r={13} fill={C.accent} />
                  <text x={tx(26.5) - 20} y={ty(risk(26.5)) + 8} textAnchor="end" fill={C.accent} fontSize={24} fontWeight={800}>
                    Davao ≈ 26.5 °C
                  </text>
                </g>
                <text x={0} y={-2} fill={C.muted} fontSize={18}>
                  dengue risk (schematic, after Seposo et al., 2023)
                </text>
              </svg>
            </Panel>
          </Reveal>
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- group comparisons
const Compare: React.FC<{ at: number; title: string; a: [string, string]; b: [string, string]; p: string; colorA: string; colorB: string }> = ({ at, title, a, b, p, colorA, colorB }) => (
  <Reveal at={at}>
    <Tick at={at} />
    <Panel style={{ width: 520, height: 330 }}>
      <div style={{ fontSize: 26, fontWeight: 700 }}>{title}</div>
      <div style={{ display: "flex", gap: 30, marginTop: 24 }}>
        <div>
          <div style={{ fontSize: 22, color: colorA }}>{a[0]}</div>
          <div style={{ fontSize: 70, fontWeight: 800, color: colorA }}>{a[1]}</div>
        </div>
        <div>
          <div style={{ fontSize: 22, color: colorB }}>{b[0]}</div>
          <div style={{ fontSize: 70, fontWeight: 800, color: colorB }}>{b[1]}</div>
        </div>
      </div>
      <div style={{ marginTop: 20 }}>
        <Pill color={C.accent}>{p}</Pill>
      </div>
    </Panel>
  </Reveal>
);

export const Groups: React.FC = () => {
  const frame = useCurrentFrame();
  const [season, covid, rain, years, drier, hypothesis, staticC] = useCues("season", "covid", "rain", "years", "drier", "hypothesis", "static");
  const g = results.groups;
  const terc = g.rain_lag4_tercile.median_log_case_anomaly;
  const yc = g.jan_jun_climate_high_vs_low_years;
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={years}>
          <div style={{ display: "flex", gap: 40 }}>
            <Compare at={season} title="Season · median weekly cases" a={["Jun–Nov", "78"]} b={["Dec–May", "47"]} p="Mann–Whitney p < 0.001" colorA={C.cases} colorB={C.rain} />
            <Compare at={covid} title="Period · median weekly cases" a={["2008–19", "65"]} b={["COVID 2020–22", "41.5"]} p="Mann–Whitney p < 0.001" colorA={C.text} colorB={C.purple} />
            <Reveal at={rain}>
              <Tick at={rain} />
              <Panel style={{ width: 520, height: 330 }}>
                <div style={{ fontSize: 26, fontWeight: 700 }}>Rain 4 weeks earlier → case anomaly</div>
                <BarChart
                  data={[
                    { label: "dry", value: terc.dry, color: C.temp },
                    { label: "normal", value: terc.normal, color: C.muted },
                    { label: "wet", value: terc.wet, color: C.rain },
                  ]}
                  width={460}
                  height={190}
                  at={rain + 20}
                  stagger={15}
                  max={0.05}
                  min={-0.03}
                  format={(v) => (v > 0 ? `+${v.toFixed(3)}` : v.toFixed(3))}
                />
                <Pill color={C.accent}>Kruskal–Wallis p = 0.037</Pill>
              </Panel>
            </Reveal>
          </div>
          <Reveal at={covid + 120} style={{ marginTop: 30 }}>
            <span style={{ fontSize: 24, color: C.muted }}>COVID-period drop likely reflects disrupted reporting, not only less dengue</span>
          </Reveal>
        </Phase>
        <Phase from={years}>
          <div style={{ display: "flex", gap: 40 }}>
            <Reveal at={years}>
              <Panel style={{ width: 760 }}>
                <div style={{ fontSize: 26, color: C.cases, fontWeight: 700 }}>High-case years</div>
                <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
                  {g.year_terciles.high.map((y) => (
                    <Pill key={y} color={C.cases}>
                      {y}
                    </Pill>
                  ))}
                </div>
                <div style={{ fontSize: 26, color: C.rain, fontWeight: 700, marginTop: 26 }}>Low-case years</div>
                <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
                  {g.year_terciles.low.map((y) => (
                    <Pill key={y} color={C.rain}>
                      {y}
                    </Pill>
                  ))}
                </div>
              </Panel>
            </Reveal>
            <Reveal at={drier}>
              <Panel style={{ width: 860 }}>
                <div style={{ fontSize: 26, fontWeight: 700 }}>January–June climate: high vs low years</div>
                {[
                  ["SPI-3 (wetness)", yc.spi3.mean_high.toFixed(2), yc.spi3.mean_low.toFixed(2), "p = 0.025"],
                  ["Mean temp °C", yc.tave.mean_high.toFixed(2), yc.tave.mean_low.toFixed(2), "p = 0.058"],
                  ["Rainfall mm/wk", yc.pr_sum.mean_high.toFixed(1), yc.pr_sum.mean_low.toFixed(1), "p = 0.23"],
                ].map(([n, h, l, p], i) => (
                  <Reveal key={n} at={drier + 30 + i * 50}>
                    <div style={{ display: "flex", fontSize: 28, marginTop: 20, gap: 20 }}>
                      <span style={{ width: 280, color: C.muted }}>{n}</span>
                      <span style={{ width: 120, color: C.cases, fontWeight: 700 }}>{h}</span>
                      <span style={{ width: 120, color: C.rain, fontWeight: 700 }}>{l}</span>
                      <span style={{ color: C.accent }}>{p}</span>
                    </div>
                  </Reveal>
                ))}
                <Reveal at={drier + 200}>
                  <div style={{ fontSize: 24, color: C.muted, marginTop: 20 }}>Several high years (2010, 2016) followed El Niño events</div>
                </Reveal>
              </Panel>
            </Reveal>
          </div>
          <div style={{ display: "flex", gap: 30, marginTop: 30 }}>
            <Reveal at={hypothesis}>
              <Tick at={hypothesis} />
              <Pill color={C.temp} style={{ fontSize: 28 }}>
                Hypothesis, not a finding · needs an external El Niño index
              </Pill>
            </Reveal>
            <Reveal at={staticC}>
              <Pill color={C.muted} style={{ fontSize: 28 }}>
                Population & night lights: no timing signal → dropped
              </Pill>
            </Reveal>
          </div>
        </Phase>
      </Stage>
    </>
  );
};

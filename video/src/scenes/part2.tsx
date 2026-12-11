import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { BarChart, LineChart } from "../components/charts";
import { BigStat, Bullet, CountUp, Panel, Phase, Pill, Reveal, SceneTitle, Stage, Tick } from "../components/ui";
import hist from "../data/histogram.json";
import results from "../data/results.json";
import weekly from "../data/weekly.json";
import { C } from "../theme";
import { useCues } from "../timeline";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const cases = weekly.map((w) => w.cases);
const yearTicks = weekly
  .map((w, i) => ({ i, d: w.date }))
  .filter((x, k, arr) => k === 0 || x.d.slice(0, 4) !== arr[k - 1].d.slice(0, 4))
  .filter((x) => +x.d.slice(0, 4) % 2 === 0)
  .map((x) => ({ index: x.i, label: x.d.slice(0, 4) }));

// ---------------------------------------------------------------- cleaning
export const Cleaning: React.FC = () => {
  const frame = useCurrentFrame();
  const [missing, lagging, climate, yearly, dupes, plaus, verdict] = useCues("missing", "lagging", "climate", "yearly", "dupes", "plaus", "verdict");
  const n = weekly.length;
  const stripW = 1680;
  const gaps = weekly.map((w, i) => (w.cases === null ? i : -1)).filter((i) => i >= 0);
  const stripO = interpolate(frame, [missing, missing + 30], [0, 1], clamp);
  return (
    <>
      <SceneTitle />
      <Stage>
        <div style={{ opacity: stripO }}>
          <div style={{ fontSize: 22, color: C.muted, marginBottom: 10 }}>782 calendar weeks, 2008–2022 (each line = one week)</div>
          <svg width={stripW} height={110} style={{ overflow: "visible" }}>
            {weekly.map((w, i) => {
              const show = frame > missing + (i / n) * 60;
              return <rect key={i} x={(i / n) * stripW} y={0} width={1.6} height={60} fill={w.cases === null ? "transparent" : C.humid} opacity={show ? 0.75 : 0} />;
            })}
            {gaps.map((g) => {
              const o = interpolate(frame, [missing + 90, missing + 105], [0, 1], clamp);
              return (
                <g key={g} opacity={o}>
                  <rect x={(g / n) * stripW - 4} y={-6} width={10} height={72} fill="none" stroke={C.bad} strokeWidth={3} />
                  <text x={(g / n) * stripW} y={100} fill={C.bad} fontSize={22} textAnchor="middle" fontWeight={700}>
                    {weekly[g].date}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div style={{ display: "flex", gap: 60, marginTop: 30 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20, width: 1000 }}>
            <Bullet at={lagging} color={C.accent} icon="⏱" size={28}>
              Gaps left empty, not filled. <span style={{ color: C.muted }}>"4 weeks earlier" = 4 calendar weeks, not 4 rows.</span>
            </Bullet>
            <Bullet at={climate} color={C.rain} icon="✓" size={28}>
              Atmosphere: 0 missing. Land: 712 NDVI gaps of 1,336,815 rows <span style={{ color: C.muted }}>(0.05%)</span>
            </Bullet>
            <Bullet at={yearly} color={C.purple} icon="↦" size={28}>
              Population carried forward to 2021–22. Night lights start in 2012.
            </Bullet>
            <Bullet at={dupes} color={C.good} icon="✓" size={28}>
              No duplicate rows in the dengue or climate tables
            </Bullet>
            <Bullet at={plaus} color={C.good} icon="✓" size={28}>
              No climate value outside physical ranges
            </Bullet>
          </div>
          <Reveal at={verdict}>
            <Tick at={verdict} />
            <Panel glow={C.good} style={{ width: 560, textAlign: "center", padding: 40 }}>
              <div style={{ fontSize: 30, color: C.good, fontWeight: 700 }}>VERDICT</div>
              <div style={{ fontSize: 110, fontWeight: 800, letterSpacing: -3 }}>
                780<span style={{ color: C.muted, fontSize: 60 }}> / 782</span>
              </div>
              <div style={{ fontSize: 28, color: C.muted }}>weeks have data · complete enough to model</div>
            </Panel>
          </Reveal>
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- outliers
export const Outliers: React.FC = () => {
  const frame = useCurrentFrame();
  const [rule, raw, yrs, top, log, keep, handle] = useCues("rule", "raw", "years", "top", "log", "keep", "handle");
  const W = 1180;
  const H = 520;
  const thr = interpolate(frame, [log, log + 30], [results.outliers.iqr_upper_raw, results.outliers.iqr_upper_log], clamp);
  const flagged = cases.filter((c) => c !== null && c > thr).length;
  const yearsAbove = Object.entries(results.outliers.years_above_iqr_raw).map(([y, n]) => ({ label: y, value: n as number }));
  const topIdx = weekly.findIndex((w) => w.date === "2012-07-16");
  return (
    <>
      <SceneTitle />
      <Stage>
        <Reveal at={rule}>
          <Panel style={{ position: "absolute", right: 0, top: 0, width: 440, padding: 26 }}>
            <div style={{ fontSize: 22, color: C.muted }}>IQR rule</div>
            <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6 }}>flag if &gt; Q3 + 1.5 × IQR</div>
            <div style={{ fontSize: 22, color: C.muted, marginTop: 6 }}>IQR = Q3 − Q1 (the middle 50%)</div>
          </Panel>
        </Reveal>
        <div style={{ position: "absolute", left: 0, top: 10 }}>
          <LineChart
            series={[{ values: cases, color: C.cases, width: 2 }]}
            width={W}
            height={H}
            drawFrom={0}
            drawTo={rule + 60}
            min={0}
            max={540}
            xTicks={yearTicks}
            yTicks={[0, 100, 200, 300, 400, 500]}
          >
            {({ x, y }) => (
              <g>
                {frame >= raw && (
                  <>
                    <line x1={70} x2={W} y1={y(thr)} y2={y(thr)} stroke={C.accent} strokeWidth={3} strokeDasharray="10 8" />
                    <text x={W} y={y(thr) - 12} fill={C.accent} textAnchor="end" fontSize={24} fontWeight={700}>
                      threshold {thr.toFixed(1)} cases
                    </text>
                    {cases.map((c, i) =>
                      c !== null && c > thr ? <circle key={i} cx={x(i)} cy={y(c)} r={4} fill={C.accent} opacity={interpolate(frame, [raw + 20, raw + 40], [0, 1], clamp)} /> : null
                    )}
                  </>
                )}
                {frame >= top && (
                  <g opacity={interpolate(frame, [top, top + 15], [0, 1], clamp)}>
                    <circle cx={x(topIdx)} cy={y(522)} r={14} fill="none" stroke={C.text} strokeWidth={3} />
                    <text x={x(topIdx) + 22} y={y(522) + 8} fill={C.text} fontSize={24} fontWeight={700}>
                      2012-07-16 · 522 cases
                    </text>
                  </g>
                )}
              </g>
            )}
          </LineChart>
        </div>
        <div style={{ position: "absolute", right: 0, top: 180, width: 440 }}>
          <Reveal at={raw + 30}>
            <div style={{ fontSize: 26, color: C.muted }}>{frame >= log ? "log scale" : "raw scale"} · weeks flagged</div>
            <CountUp value={flagged} at={frame >= log ? log : raw + 30} duration={20} style={{ fontSize: 110, fontWeight: 800, color: C.accent }} />
          </Reveal>
          {frame >= yrs && frame < log && (
            <Reveal at={yrs}>
              <BarChart data={yearsAbove} width={440} height={220} at={yrs + 5} color={C.accent} labelSize={18} valueSize={20} />
            </Reveal>
          )}
          {frame >= keep && (
            <Reveal at={keep}>
              <Tick at={keep} />
              <div style={{ marginTop: 30, fontSize: 46, fontWeight: 800, color: C.good, border: `4px solid ${C.good}`, borderRadius: 16, padding: "10px 24px", display: "inline-block", transform: "rotate(-4deg)" }}>
                KEEP THEM
              </div>
              <div style={{ fontSize: 24, color: C.muted, marginTop: 18 }}>real epidemic peaks, not errors</div>
            </Reveal>
          )}
          {frame >= handle && (
            <Reveal at={handle + 20}>
              <div style={{ marginTop: 18 }}>
                <Pill color={C.rain}>handled by target transform + loss</Pill>
              </div>
            </Reveal>
          )}
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- distribution
export const Distribution: React.FC = () => {
  const frame = useCurrentFrame();
  const [series, bursts, h, overdisp, poisson, log, zeros] = useCues("series", "bursts", "hist", "overdisp", "poisson", "log", "zeros");
  const st = results.summary_stats.cases;
  const rawBars = hist.raw.counts.map((c, i) => ({ label: i % 5 === 0 ? `${Math.round(hist.raw.edges[i])}` : "", value: c }));
  const logBars = hist.log.counts.map((c, i) => ({ label: i % 6 === 0 ? `${Math.round(Math.expm1(hist.log.edges[i]))}` : "", value: c }));
  const idx2010 = weekly.findIndex((w) => w.date >= "2010-07-12");
  const idx2012 = weekly.findIndex((w) => w.date >= "2012-07-16");
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={h}>
          <LineChart
            series={[{ values: cases, color: C.cases, width: 2.5 }]}
            width={1300}
            height={600}
            drawFrom={series}
            drawTo={series + 150}
            min={0}
            max={540}
            xTicks={yearTicks}
            yTicks={[0, 100, 200, 300, 400, 500]}
            area
          >
            {({ x, y }) => (
              <g>
                <g opacity={interpolate(frame, [series + 150, series + 170], [0, 1], clamp)}>
                  <line x1={70} x2={1300} y1={y(61)} y2={y(61)} stroke={C.accent} strokeWidth={2} strokeDasharray="8 6" />
                  <text x={1300} y={y(61) - 10} fill={C.accent} fontSize={22} textAnchor="end">
                    median 61
                  </text>
                </g>
                {frame >= bursts &&
                  [
                    [idx2010, "2010"],
                    [idx2012, "2012"],
                  ].map(([i, l]) => (
                    <text key={l} x={x(i as number)} y={y(cases[i as number] ?? 0) - 18} fill={C.text} fontSize={30} fontWeight={800} textAnchor="middle" opacity={interpolate(frame, [bursts + 20, bursts + 35], [0, 1], clamp)}>
                      {l}
                    </text>
                  ))}
              </g>
            )}
          </LineChart>
          <div style={{ position: "absolute", right: 0, top: 20, display: "flex", flexDirection: "column", gap: 40 }}>
            <BigStat at={series + 60} value={st["50%"]} label="median cases / week" color={C.accent} size={84} />
            <BigStat at={series + 110} value={st.mean} decimals={1} label="mean" color={C.text} size={84} />
            <BigStat at={series + 160} value={st.max} label="worst week" color={C.cases} size={84} />
          </div>
        </Phase>
        <Phase from={h}>
          <div style={{ display: "flex", gap: 70 }}>
            <div>
              <Reveal at={h}>
                <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 10 }}>
                  Raw cases <span style={{ color: C.muted, fontWeight: 400 }}>· skew {st.skew}</span>
                </div>
              </Reveal>
              <BarChart data={rawBars} width={780} height={380} at={h + 5} stagger={1} gap={0.08} showValues={false} color={C.cases} />
            </div>
            <div style={{ opacity: frame >= log ? 1 : 0.0 }}>
              <Reveal at={log}>
                <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 10 }}>
                  log(1 + cases) <span style={{ color: C.muted, fontWeight: 400 }}>· nearly symmetric</span>
                </div>
              </Reveal>
              <BarChart data={logBars} width={780} height={380} at={log + 5} stagger={1} gap={0.08} showValues={false} color={C.humid} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 30, marginTop: 34 }}>
            <Reveal at={overdisp}>
              <Tick at={overdisp} />
              <Panel glow={C.accent} style={{ padding: "20px 30px" }}>
                <span style={{ fontSize: 30 }}>variance ≈ </span>
                <span style={{ fontSize: 44, fontWeight: 800, color: C.accent }}>{hist.variance_to_mean} × mean</span>
                <span style={{ fontSize: 26, color: C.muted }}> · overdispersion</span>
              </Panel>
            </Reveal>
            <Reveal at={poisson}>
              <Panel style={{ padding: "20px 30px" }}>
                <span style={{ fontSize: 28, color: C.muted }}>Poisson assumes </span>
                <span style={{ fontSize: 30, fontWeight: 700 }}>variance = mean</span>
                <span style={{ fontSize: 30, color: C.bad, fontWeight: 800 }}> ✗</span>
              </Panel>
            </Reveal>
            <Reveal at={zeros}>
              <Panel style={{ padding: "20px 30px" }}>
                <span style={{ fontSize: 28 }}>zero weeks: </span>
                <span style={{ fontSize: 30, fontWeight: 700, color: C.good }}>almost none</span>
              </Panel>
            </Reveal>
          </div>
        </Phase>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- annual
export const Annual: React.FC = () => {
  const frame = useCurrentFrame();
  const [bars, extremes, cycle, rebound, recent, train] = useCues("bars", "extremes", "cycle", "rebound", "recent", "train");
  const yearsData = Object.entries(results.yearly).map(([y, v]) => ({ label: y, value: v.cases }));
  const showRecent = frame >= recent;
  const data = showRecent
    ? [...yearsData, { label: "", value: 0, color: "transparent" }, { label: "2024*", value: 7157, color: C.faint }, { label: "2025*", value: 3335, color: C.faint }]
    : yearsData;
  const high = ["2010", "2012", "2013", "2014", "2016"];
  let highlight: ((b: { label: string }) => boolean) | undefined;
  let hlAt = Infinity;
  if (frame >= train) {
    highlight = undefined;
  } else if (frame >= recent) {
    highlight = (b) => b.label.endsWith("*");
    hlAt = recent + 20;
  } else if (frame >= rebound) {
    highlight = (b) => ["2020", "2021", "2022"].includes(b.label);
    hlAt = rebound;
  } else if (frame >= cycle) {
    highlight = (b) => high.includes(b.label);
    hlAt = cycle;
  } else if (frame >= extremes) {
    highlight = (b) => b.label === "2012" || b.label === "2020";
    hlAt = extremes + 20;
  }
  const W = 1680;
  const bw = W / data.length;
  const splitX = 8 * bw;
  const trainO = interpolate(frame, [train + 40, train + 60], [0, 1], clamp);
  return (
    <>
      <SceneTitle />
      <Stage>
        <BarChart
          data={data}
          width={W}
          height={600}
          at={bars}
          max={14000}
          highlight={highlight}
          highlightAt={hlAt}
          highlightColor={frame >= rebound && frame < recent ? C.humid : C.accent}
          labelSize={22}
          valueSize={20}
          format={(v) => (v === 0 ? "" : v.toLocaleString("en-US"))}
        />
        {showRecent && (
          <Reveal at={recent + 30} style={{ position: "absolute", right: 0, top: 120 }}>
            <Pill color={C.muted}>* City Government of Davao reports, outside the dataset</Pill>
          </Reveal>
        )}
        {frame >= extremes && frame < cycle && (
          <Reveal at={extremes + 40} style={{ position: "absolute", left: 600, top: 40 }}>
            <Pill color={C.accent} style={{ fontSize: 34 }}>
              ~12× spread between 2020 and 2012
            </Pill>
          </Reveal>
        )}
        {frame >= train && (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 560, opacity: trainO }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: splitX, height: 560, background: `${C.rain}14`, borderRight: `3px dashed ${C.rain}` }} />
            <div style={{ position: "absolute", left: 20, top: -34, fontSize: 26, fontWeight: 800, color: C.rain }}>TRAINING side · includes 2012</div>
            <div style={{ position: "absolute", left: splitX + 20, top: -34, fontSize: 26, fontWeight: 800, color: C.cases }}>
              TEST side · peak week 245 (2019)
            </div>
          </div>
        )}
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- seasonality
export const Seasonality: React.FC = () => {
  const frame = useCurrentFrame();
  const [months, halves, mild] = useCues("months", "halves", "mild");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const data = names.map((n, i) => ({
    label: n,
    value: (results.monthly_mean as Record<string, { mean: number }>)[`${i + 1}`].mean,
    color: i >= 5 && i <= 10 ? C.cases : C.rain,
  }));
  return (
    <>
      <SceneTitle />
      <Stage>
        <BarChart
          data={data}
          width={1050}
          height={620}
          at={months}
          stagger={5}
          max={180}
          format={(v) => v.toFixed(0)}
          highlight={(b) => b.label === "Jul" || b.label === "Mar"}
          highlightAt={months + 90}
          labelSize={24}
          valueSize={24}
        />
        <div style={{ position: "absolute", right: 0, top: 0, width: 560, display: "flex", flexDirection: "column", gap: 30 }}>
          <Reveal at={months}>
            <div style={{ fontSize: 26, color: C.muted }}>Mean weekly cases by month, 2008–2022</div>
          </Reveal>
          <Reveal at={halves}>
            <Tick at={halves} />
            <Panel style={{ display: "flex", gap: 40 }}>
              <div>
                <div style={{ fontSize: 24, color: C.cases }}>Jun–Nov median</div>
                <CountUp value={results.groups.season_mwu.median_jun_nov} at={halves + 10} style={{ fontSize: 90, fontWeight: 800, color: C.cases }} />
              </div>
              <div>
                <div style={{ fontSize: 24, color: C.rain }}>Dec–May median</div>
                <CountUp value={results.groups.season_mwu.median_dec_may} at={halves + 60} style={{ fontSize: 90, fontWeight: 800, color: C.rain }} />
              </div>
            </Panel>
          </Reveal>
          <Reveal at={halves + 150}>
            <div style={{ fontSize: 60, fontWeight: 800, color: C.accent }}>≈ 1.7× higher</div>
          </Reveal>
          <Reveal at={mild}>
            <Panel glow={C.muted} style={{ padding: 24 }}>
              <div style={{ fontSize: 28 }}>Real but mild. The month alone can't tell a 2012 from a 2017.</div>
            </Panel>
          </Reveal>
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- climate distributions
const RangeCard: React.FC<{
  at: number;
  name: string;
  color: string;
  mean: number;
  sd: number;
  min: number;
  max: number;
  unit: string;
  decimals?: number;
}> = ({ at, name, color, mean, sd, min, max, unit, decimals = 1 }) => {
  const frame = useCurrentFrame();
  const cv = (sd / Math.abs(mean)) * 100;
  const p = interpolate(frame, [at + 20, at + 60], [0, 1], clamp);
  return (
    <Reveal at={at}>
      <Tick at={at} />
      <Panel glow={color} style={{ width: 800, height: 255, padding: 26 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 34, fontWeight: 700, color }}>{name}</span>
          <span style={{ fontSize: 26, color: C.muted }}>
            mean {mean.toFixed(decimals)} {unit} · SD {sd.toFixed(decimals + 1)}
          </span>
        </div>
        <div style={{ fontSize: 22, color: C.muted, marginTop: 26 }}>week-to-week variation (SD as % of mean)</div>
        <div style={{ marginTop: 12, height: 40, background: "rgba(255,255,255,0.06)", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ width: `${Math.min(100, cv * p * 1.4)}%`, height: "100%", background: color, borderRadius: 8 }} />
        </div>
        <div style={{ fontSize: 48, fontWeight: 800, marginTop: 14 }}>{(cv * p).toFixed(1)}%</div>
        <div style={{ fontSize: 22, color: C.muted }}>
          range {min.toFixed(decimals)} – {max.toFixed(decimals)} {unit}
        </div>
      </Panel>
    </Reveal>
  );
};

export const Climate: React.FC = () => {
  const [temp, small, rain, rh] = useCues("temp", "small", "rain", "rh");
  const s = results.summary_stats;
  return (
    <>
      <SceneTitle />
      <Stage>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40 }}>
          <RangeCard at={temp} name="Mean temperature" color={C.temp} unit="°C" mean={s.tave.mean} sd={s.tave.std} min={s.tave.min} max={s.tave.max} />
          <RangeCard at={rain} name="Weekly rainfall" color={C.rain} unit="mm" mean={s.pr_sum.mean} sd={s.pr_sum.std} min={s.pr_sum.min} max={s.pr_sum.max} decimals={0} />
          <RangeCard at={rh} name="Relative humidity" color={C.humid} unit="%" mean={s.rh.mean} sd={s.rh.std} min={s.rh.min} max={s.rh.max} />
          <RangeCard at={rh + 90} name="Vegetation (NDVI)" color={C.veg} unit="" mean={s.ndvi.mean} sd={s.ndvi.std} min={s.ndvi.min} max={s.ndvi.max} decimals={2} />
        </div>
        <Reveal at={small} style={{ position: "absolute", left: 0, bottom: 20 }}>
          <Pill color={C.temp}>Temperature barely moves → can only explain small changes</Pill>
        </Reveal>
      </Stage>
    </>
  );
};


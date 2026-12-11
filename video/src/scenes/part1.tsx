import React from "react";
import { Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { BarChart, LineChart } from "../components/charts";
import { BigStat, Bullet, Panel, Phase, Pill, Reveal, SceneTitle, Stage, Tick } from "../components/ui";
import results from "../data/results.json";
import weekly from "../data/weekly.json";
import { C } from "../theme";
import { useCues, useEnter, useScene } from "../timeline";

const years = Object.entries(results.yearly).map(([y, v]) => ({ label: `'${y.slice(2)}`, year: +y, value: v.cases }));

// ---------------------------------------------------------------- intro
export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const [meaning, goal, focus, nomodel] = useCues("meaning", "goal", "focus", "nomodel");
  const titleP = useEnter(10, { durationInFrames: 40 });
  const cases = weekly.map((w) => w.cases);
  return (
    <>
      <Sequence from={6} durationInFrames={90} layout="none">
        <Html5Audio src={staticFile("sfx/chime.wav")} volume={0.35} />
      </Sequence>
      <div style={{ position: "absolute", left: 0, right: 0, top: 620, opacity: 0.35 }}>
        <LineChart
          series={[{ values: cases, color: C.cases, width: 2 }]}
          width={1920}
          height={300}
          drawFrom={0}
          drawTo={Math.max(goal, 200)}
          area
          min={0}
          max={540}
        />
      </div>
      <div style={{ position: "absolute", top: 210, left: 0, right: 0, textAlign: "center" }}>
        <div
          style={{
            fontSize: 190,
            fontWeight: 800,
            letterSpacing: -6,
            opacity: titleP,
            transform: `scale(${0.9 + 0.1 * titleP})`,
            background: `linear-gradient(90deg, ${C.rain}, ${C.humid}, ${C.cases})`,
            WebkitBackgroundClip: "text",
            color: "transparent",
          }}
        >
          Amping
        </div>
        <Reveal at={30}>
          <div style={{ fontSize: 40, color: C.text, fontWeight: 500, marginTop: 6 }}>
            Exploring weekly dengue cases in Davao City
            <br />
            <span style={{ color: C.muted }}>toward a data-driven early warning model</span>
          </div>
        </Reveal>
        <div style={{ marginTop: 44, display: "flex", gap: 22, justifyContent: "center", height: 60 }}>
          <Reveal at={meaning}>
            <Pill color={C.humid}>Bisaya: "take care"</Pill>
          </Reveal>
          {frame >= focus && (
            <>
              <Reveal at={focus + 40}>
                <Pill color={C.rain}>Dataset exploration</Pill>
              </Reveal>
              <Reveal at={focus + 70}>
                <Pill color={C.accent}>Methodology</Pill>
              </Reveal>
              <Reveal at={focus + 100}>
                <Pill color={C.cases}>Results</Pill>
              </Reveal>
            </>
          )}
        </div>
        <Reveal at={nomodel} style={{ marginTop: 30 }}>
          <span style={{ fontSize: 28, color: C.muted }}>Stage: exploratory data analysis · no model built yet</span>
        </Reveal>
      </div>
    </>
  );
};

// ---------------------------------------------------------------- problem
const Step: React.FC<{ at: number; n: string; title: string; color: string; sub?: string }> = ({ at, n, title, color, sub }) => (
  <Reveal at={at}>
    <Tick at={at} />
    <Panel style={{ width: 380, height: 260, display: "flex", flexDirection: "column", gap: 14 }} glow={color}>
      <div style={{ fontSize: 64, fontWeight: 800, color }}>{n}</div>
      <div style={{ fontSize: 32, fontWeight: 700 }}>{title}</div>
      {sub && <div style={{ fontSize: 22, color: C.muted }}>{sub}</div>}
    </Panel>
  </Reveal>
);

export const Problem: React.FC = () => {
  const frame = useCurrentFrame();
  const s = useScene();
  const [who, range, drops, fourS, reactive, proactive, differs] = useCues("who", "range", "drops", "fourS", "reactive", "proactive", "differs");
  const dropList = [
    { from: 2012, to: 2015, pct: "−84%" },
    { from: 2016, to: 2017, pct: "−68%" },
    { from: 2019, to: 2020, pct: "−73%" },
  ];
  const chartW = 1500;
  const bw = chartW / years.length;
  const yMax = 14000;
  const chartH = 560;
  const yOf = (v: number) => 34 + (chartH - 74) * (1 - v / yMax);
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={range}>
          <div style={{ display: "flex", gap: 120, alignItems: "center", height: "100%", paddingLeft: 40 }}>
            <BigStat at={who + 10} value={14.4} decimals={1} suffix="M" label="dengue cases reported to WHO in 2024" color={C.cases} size={130} />
            <BigStat at={who + 40} value={11000} prefix="" suffix="+" label="deaths, the highest ever recorded" color={C.bad} size={130} />
            <Reveal at={who + 200}>
              <Panel style={{ width: 420 }}>
                <div style={{ fontSize: 28, color: C.muted }}>Philippines (DOH)</div>
                <div style={{ fontSize: 40, fontWeight: 700, marginTop: 10 }}>A large outbreak every 3–5 years</div>
              </Panel>
            </Reveal>
          </div>
        </Phase>
        <Phase from={range} to={fourS}>
          <div style={{ position: "absolute", left: 90, top: 30 }}>
            <BarChart
              data={years.map((y) => ({ label: y.label, value: y.value }))}
              width={chartW}
              height={chartH}
              at={range + 5}
              max={yMax}
              highlight={(b) => b.label === "'12" || b.label === "'20"}
              highlightAt={range + 70}
              format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
            />
            <svg width={chartW} height={chartH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              {dropList.map((d, i) => {
                const at = drops + 40 + i * 70;
                const o = interpolate(frame, [at, at + 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                const i0 = years.findIndex((y) => y.year === d.from);
                const i1 = years.findIndex((y) => y.year === d.to);
                const x0 = i0 * bw + bw / 2;
                const x1 = i1 * bw + bw / 2;
                const y0 = yOf(years[i0].value) - 50;
                const y1 = yOf(years[i1].value) - 50;
                return (
                  <g key={i} opacity={o}>
                    <path d={`M${x0},${y0} Q${(x0 + x1) / 2},${Math.min(y0, y1) - 60} ${x1},${y1}`} stroke={C.accent} strokeWidth={4} fill="none" strokeDasharray="8 6" />
                    <circle cx={x1} cy={y1} r={7} fill={C.accent} />
                    <text x={(x0 + x1) / 2} y={Math.min(y0, y1) - 50} fill={C.accent} fontSize={34} fontWeight={800} textAnchor="middle">
                      {d.pct}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <Reveal at={range + 20} style={{ position: "absolute", right: 0, top: -10 }}>
            <Pill color={C.cases}>Davao City annual dengue cases, 2008–2022 (PIDSR)</Pill>
          </Reveal>
        </Phase>
        <Phase from={fourS} to={reactive}>
          <Reveal at={fourS}>
            <div style={{ fontSize: 32, color: C.muted, marginBottom: 30 }}>City Ordinance No. 0401-20 · Barangay Mosquito-Borne Diseases Task Forces · DOH "4S"</div>
          </Reveal>
          <div style={{ display: "flex", gap: 28 }}>
            <Step at={fourS + 150} n="S1" title="Search & destroy" sub="breeding sites" color={C.rain} />
            <Step at={fourS + 190} n="S2" title="Secure self-protection" color={C.humid} />
            <Step at={fourS + 230} n="S3" title="Seek early consultation" color={C.accent} />
            <Step at={fourS + 270} n="S4" title="Support fogging" sub="only in hotspots" color={C.cases} />
          </div>
        </Phase>
        <Phase from={reactive} to={differs}>
          <ReactiveVsProactive reactive={reactive} proactive={proactive} />
        </Phase>
        <Phase from={differs} to={s.durationInFrames + 10}>
          <div style={{ display: "flex", gap: 40, marginTop: 20 }}>
            <Reveal at={differs + 10}>
              <Panel style={{ width: 780, height: 520 }}>
                <div style={{ fontSize: 26, color: C.muted, marginBottom: 20 }}>CCHAIN baseline (Zamboanga City)</div>
                {["Outbreak: yes / no", "Classifies the current week", "Zamboanga City"].map((t, i) => (
                  <div key={t} style={{ fontSize: 38, marginBottom: 34, color: C.muted, opacity: frame > differs + 80 + i * 90 ? 1 : 0.25 }}>
                    {t}
                  </div>
                ))}
              </Panel>
            </Reveal>
            <Reveal at={differs + 40}>
              <Panel style={{ width: 780, height: 520 }} glow={C.humid}>
                <div style={{ fontSize: 26, color: C.humid, marginBottom: 20 }}>Amping</div>
                {["Predicts the number of cases", "Forecasts weeks ahead", "Built for Davao City"].map((t, i) => (
                  <div key={t} style={{ fontSize: 38, marginBottom: 34, fontWeight: 700, opacity: frame > differs + 80 + i * 90 ? 1 : 0.25 }}>
                    ✓ {t}
                  </div>
                ))}
              </Panel>
            </Reveal>
          </div>
        </Phase>
      </Stage>
    </>
  );
};

const ReactiveVsProactive: React.FC<{ reactive: number; proactive: number }> = ({ reactive, proactive }) => {
  const frame = useCurrentFrame();
  // stylised epidemic curve over 16 weeks
  const curve = Array.from({ length: 17 }, (_, i) => 40 + 260 / (1 + Math.exp(-(i - 9) / 1.4)));
  const W = 1500;
  const H = 400;
  const x = (i: number) => (W * i) / 16;
  const y = (v: number) => H - (v / 320) * H;
  const d = curve.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
  const showPro = frame >= proactive;
  const o1 = interpolate(frame, [reactive + 60, reactive + 80], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const o2 = interpolate(frame, [proactive + 30, proactive + 50], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 80, top: 40 }}>
      <svg width={W} height={H + 80} style={{ overflow: "visible" }}>
        <path d={d} stroke={C.cases} strokeWidth={5} fill="none" />
        <text x={W} y={y(curve[16]) - 20} textAnchor="end" fill={C.cases} fontSize={26} fontWeight={700}>
          weekly cases
        </text>
        {/* reactive trigger */}
        <g opacity={o1}>
          <rect x={x(10)} y={0} width={x(2)} height={H} fill={`${C.bad}22`} />
          <line x1={x(12)} x2={x(12)} y1={0} y2={H} stroke={C.bad} strokeWidth={3} />
          <text x={x(12) + 14} y={H - 70} fill={C.bad} fontSize={28} fontWeight={700}>
            Fogging allowed
          </text>
          <text x={x(12) + 14} y={H - 34} fill={C.muted} fontSize={22}>
            after 2 weeks of rising cases
          </text>
        </g>
        {showPro && (
          <g opacity={o2}>
            <rect x={x(2)} y={0} width={x(6)} height={H} fill={`${C.humid}1f`} />
            <line x1={x(2)} x2={x(2)} y1={0} y2={H} stroke={C.humid} strokeWidth={3} />
            <text x={x(2) + 14} y={40} fill={C.humid} fontSize={28} fontWeight={700}>
              Forecast warns 4–8 weeks ahead
            </text>
            <text x={x(2) + 14} y={76} fill={C.muted} fontSize={22}>
              clean-ups · advisories · beds, blood, test kits
            </text>
          </g>
        )}
        <line x1={0} x2={W} y1={H} y2={H} stroke="rgba(255,255,255,0.3)" />
        <text x={0} y={H + 40} fill={C.muted} fontSize={22}>
          weeks →
        </text>
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------- objectives
export const Objectives: React.FC = () => {
  const [q1, q2, q3, q4, q5, keep] = useCues("q1", "q2", "q3", "q4", "q5", "keep");
  const qs = [
    { at: q1, c: C.cases, t: "How are weekly cases distributed by year and season?" },
    { at: q2, c: C.humid, t: "Is the weekly series complete and consistent enough to model?" },
    { at: q3, c: C.rain, t: "Which climate variables move with cases, and how many weeks ahead?" },
    { at: q4, c: C.temp, t: "How much of that is just the shared rainy-season timing?" },
    { at: q5, c: C.purple, t: "Which features are redundant? What target transform and validation?" },
  ];
  return (
    <>
      <SceneTitle />
      <Stage>
        <Reveal at={10}>
          <Panel style={{ padding: "22px 32px", marginBottom: 34 }}>
            <span style={{ color: C.accent, fontWeight: 700, fontSize: 28 }}>General objective · </span>
            <span style={{ fontSize: 28 }}>prepare a regression model that forecasts weekly dengue cases several weeks ahead from lagged climate and surveillance data</span>
          </Panel>
        </Reveal>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {qs.map((q, i) => (
            <Bullet key={i} at={q.at} color={q.c} icon={`${i + 1}`} size={36}>
              <span style={{ fontWeight: 600 }}>{q.t}</span>
            </Bullet>
          ))}
        </div>
        <Reveal at={keep + 30} style={{ position: "absolute", right: 0, bottom: 0 }}>
          <Pill color={C.accent}>Every section answers one of these</Pill>
        </Reveal>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- dataset
const TABLES: { name: string; group: string; used?: string }[] = [
  { name: "disease_pidsr_totals", group: "disease", used: "label" },
  { name: "disease_lgu_disaggregated", group: "disease" },
  { name: "disease_psa_totals", group: "disease" },
  { name: "disease_fhsis_totals", group: "disease" },
  { name: "disease", group: "disease" },
  { name: "climate_atmosphere", group: "climate", used: "climate" },
  { name: "climate_land", group: "climate", used: "climate" },
  { name: "climate_indices", group: "climate", used: "climate" },
  { name: "climate_air_quality", group: "climate" },
  { name: "climate_atmosphere_downscaled", group: "climate" },
  { name: "climate_timestep_check", group: "climate" },
  { name: "location", group: "keys", used: "keys" },
  { name: "brgy_geography", group: "keys" },
  { name: "calendar", group: "keys" },
  { name: "worldpop_population", group: "socio", used: "yearly" },
  { name: "nighttime_lights", group: "socio", used: "yearly" },
  { name: "tm_relative_wealth_index", group: "socio" },
  { name: "ookla_internet_speed", group: "socio" },
  { name: "project_noah_hazards", group: "env" },
  { name: "esa_worldcover", group: "env" },
  { name: "tm_open_buildings", group: "env" },
  { name: "google_open_buildings", group: "env" },
  { name: "osm_poi_amenity", group: "env" },
  { name: "osm_poi_health", group: "env" },
  { name: "osm_poi_sanitation", group: "env" },
  { name: "osm_poi_water_body", group: "env" },
  { name: "osm_poi_total", group: "env" },
  { name: "geoportal_doh_poi_health", group: "env" },
  { name: "mapbox_health_brgy_isochrones", group: "env" },
  { name: "mapbox_health_city_isochrones", group: "env" },
];
const GROUP_COLOR: Record<string, string> = { disease: C.cases, climate: C.rain, keys: C.accent, socio: C.purple, env: C.humid };

export const Dataset: React.FC = () => {
  const frame = useCurrentFrame();
  const [stats, tables, six, label, climate, yearly, keys] = useCues("stats", "tables", "six", "label", "climate", "yearly", "keys");
  const shrink = interpolate(frame, [six, six + 25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cueOf: Record<string, number> = { label, climate, yearly, keys };
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={tables}>
          <div style={{ display: "flex", gap: 90, alignItems: "center", height: "100%", justifyContent: "center" }}>
            <BigStat at={stats + 10} value={20} label="years (2003–2022)" color={C.rain} size={140} />
            <BigStat at={stats + 60} value={12} label="Philippine cities" color={C.humid} size={140} />
            <Reveal at={stats + 110}>
              <div style={{ fontSize: 100, fontWeight: 800, color: C.accent }}>barangay</div>
              <div style={{ fontSize: 28, color: C.muted }}>level detail</div>
            </Reveal>
          </div>
          <Reveal at={20} style={{ position: "absolute", bottom: 0, left: 0 }}>
            <span style={{ color: C.muted, fontSize: 24 }}>Thinking Machines Data Science (2024) · Kaggle v4 · CC BY 4.0</span>
          </Reveal>
        </Phase>
        <Phase from={tables}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              display: "grid",
              gridTemplateColumns: "repeat(5, 1fr)",
              gap: 12,
              width: 1680 - shrink * 760,
            }}
          >
            {TABLES.map((t, i) => {
              const o = interpolate(frame, [tables + i * 3, tables + i * 3 + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
              const isUsed = Boolean(t.used);
              const lit = isUsed && frame >= (t.used ? cueOf[t.used] : 0);
              const col = GROUP_COLOR[t.group];
              return (
                <div
                  key={t.name}
                  style={{
                    opacity: o * (shrink > 0 && !isUsed ? 1 - 0.7 * shrink : 1),
                    height: 92 - shrink * 6,
                    borderRadius: 12,
                    background: lit ? `${col}33` : C.panel,
                    border: `2px solid ${isUsed && shrink > 0 ? col : `${col}55`}`,
                    padding: "10px 12px",
                    fontSize: 19 - shrink * 3,
                    color: C.text,
                    display: "flex",
                    alignItems: "flex-end",
                    wordBreak: "break-all",
                    fontFamily: "monospace",
                  }}
                >
                  {t.name}
                </div>
              );
            })}
          </div>
          <Reveal at={tables + 30} style={{ position: "absolute", right: shrink * 800, bottom: -20, opacity: 1 - shrink }}>
            <Pill color={C.accent}>30 linked CSV tables · ~1.9 GB unzipped · joined on location + date</Pill>
          </Reveal>
          {frame >= six && (
            <div style={{ position: "absolute", right: 0, top: 0, width: 700, display: "flex", flexDirection: "column", gap: 22 }}>
              <Reveal at={six + 10}>
                <div style={{ fontSize: 34, fontWeight: 800 }}>6 tables used</div>
              </Reveal>
              <Bullet at={label} color={C.cases} icon="y" size={26}>
                <b>Label:</b> PIDSR weekly city dengue counts (DOH)
              </Bullet>
              <Bullet at={climate} color={C.rain} icon="x" size={26}>
                <b>Climate:</b> daily atmosphere + land, monthly drought indices
              </Bullet>
              <Bullet at={yearly} color={C.purple} icon="x" size={26}>
                <b>Yearly:</b> WorldPop population, nighttime lights
              </Bullet>
              <Bullet at={keys} color={C.accent} icon="#" size={26}>
                <b>Keys:</b> location.csv · Davao City = <span style={{ fontFamily: "monospace" }}>PH112402000</span> · 183 barangays
              </Bullet>
            </div>
          )}
        </Phase>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- grain
export const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const [label, climate, step1, step2, agg, coarse, result, columns] = useCues("label", "climate", "step1", "step2", "agg", "coarse", "result", "columns");
  const dots = Array.from({ length: 183 }, (_, i) => i);
  const merge = interpolate(frame, [step1 + 40, step1 + 100], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const days = weekly.slice(300, 304);
  const rules = [
    { v: "Temperature, humidity, wind, radiation, NDVI", how: "weekly mean", c: C.temp },
    { v: "Rainfall", how: "weekly total · wettest day · rain days (≥ 1 mm)", c: C.rain },
    { v: "Drought / precipitation indices (monthly)", how: "month of the week's Monday", c: C.humid },
    { v: "Population, nighttime lights (yearly)", how: "year of the week", c: C.purple },
  ];
  const cols = ["cases", "log_cases", "incidence_100k", "tave", "tmin", "tmax", "heat_index", "pr_sum", "pr_max_day", "rain_days", "rh", "wind_speed", "solar_rad", "uv_rad", "ndvi", "spi3", "spi6", "pnp", "population", "ntl_mean", "month", "weekofyear", "season", "period", "n_days"];
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={agg}>
          <div style={{ display: "flex", alignItems: "center", gap: 40, height: "100%" }}>
            <Reveal at={climate}>
              <Panel style={{ width: 520, height: 520 }} glow={C.rain}>
                <div style={{ fontSize: 26, color: C.rain, fontWeight: 700 }}>Climate: barangay × day</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 24, width: 450 }}>
                  {dots.map((i) => {
                    const tx = merge * (217 - ((i % 15) * 29 + 11));
                    const ty = merge * (188 - (Math.floor(i / 15) * 29 + 11));
                    return <div key={i} style={{ width: 22, height: 22, borderRadius: 11, background: C.rain, opacity: 0.25 + 0.75 * (1 - merge) + (i === 91 ? merge : 0), transform: `translate(${tx}px, ${ty}px)` }} />;
                  })}
                </div>
                <div style={{ fontSize: 24, color: C.muted, marginTop: 22 }}>183 barangays · 1,336,815 rows per table</div>
              </Panel>
            </Reveal>
            <Reveal at={step1}>
              <div style={{ fontSize: 26, color: C.accent, textAlign: "center", width: 220 }}>
                <div style={{ fontSize: 60 }}>→</div>Step 1<br />mean of 183 barangays per day
              </div>
            </Reveal>
            <Reveal at={step1 + 20}>
              <Panel style={{ width: 300, height: 520 }}>
                <div style={{ fontSize: 26, fontWeight: 700 }}>City · day</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 24 }}>
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                    <div key={d} style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 22 }}>
                      <span style={{ width: 56, color: C.muted }}>{d}</span>
                      <div style={{ height: 18, width: 60 + ((i * 37) % 110), background: C.rain, borderRadius: 4, opacity: 0.8 }} />
                    </div>
                  ))}
                </div>
              </Panel>
            </Reveal>
            <Reveal at={step2}>
              <div style={{ fontSize: 26, color: C.accent, textAlign: "center", width: 180 }}>
                <div style={{ fontSize: 60 }}>→</div>Step 2<br />Monday-start weeks
              </div>
            </Reveal>
            <Reveal at={label}>
              <Panel style={{ width: 300, height: 520 }} glow={C.cases}>
                <div style={{ fontSize: 26, fontWeight: 700, color: C.cases }}>City · week</div>
                <div style={{ fontSize: 22, color: C.muted, marginTop: 8 }}>the label's grain (PIDSR)</div>
                {days.map((d) => (
                  <div key={d.date} style={{ marginTop: 20, fontSize: 22, opacity: frame > step2 + 20 ? 1 : 0.3 }}>
                    <div style={{ fontFamily: "monospace", color: C.muted }}>Mon {d.date}</div>
                    <div>
                      <span style={{ color: C.cases, fontWeight: 700 }}>{d.cases} cases</span> · {d.pr_sum.toFixed(0)} mm
                    </div>
                  </div>
                ))}
              </Panel>
            </Reveal>
          </div>
        </Phase>
        <Phase from={agg} to={result}>
          <div style={{ display: "flex", flexDirection: "column", gap: 24, marginTop: 10 }}>
            {rules.map((r, i) => (
              <Reveal key={r.v} at={i < 2 ? agg + 20 + i * 120 : coarse + (i - 2) * 90}>
                <Tick at={i < 2 ? agg + 20 + i * 120 : coarse + (i - 2) * 90} />
                <Panel style={{ display: "flex", justifyContent: "space-between", padding: "26px 36px" }} glow={r.c}>
                  <span style={{ fontSize: 32, fontWeight: 600 }}>{r.v}</span>
                  <span style={{ fontSize: 30, color: r.c, fontWeight: 700 }}>{r.how}</span>
                </Panel>
              </Reveal>
            ))}
          </div>
        </Phase>
        <Phase from={result}>
          <div style={{ display: "flex", gap: 60, alignItems: "center", height: "100%" }}>
            <Reveal at={result + 5}>
              <div style={{ fontSize: 120, fontWeight: 800, color: C.accent, letterSpacing: -3, lineHeight: 1 }}>
                782 <span style={{ color: C.muted, fontSize: 70 }}>×</span> 29
              </div>
              <div style={{ fontSize: 30, color: C.muted, marginTop: 10 }}>weeks × columns · one row per Monday week</div>
              <div style={{ fontSize: 22, color: C.faint, marginTop: 20, fontFamily: "monospace" }}>data/processed/weekly_PH112402000_A90-A91.parquet</div>
            </Reveal>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, width: 820 }}>
              {cols.map((c, i) => {
                const at = columns + i * 6;
                const col = i < 3 ? C.cases : i < 18 ? C.rain : i < 20 ? C.purple : C.muted;
                return (
                  <Reveal key={c} at={at} dy={10}>
                    <span style={{ fontFamily: "monospace", fontSize: 27, padding: "7px 16px", borderRadius: 8, border: `1.5px solid ${col}88`, color: col, background: `${col}14` }}>
                      {c}
                    </span>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </Phase>
      </Stage>
    </>
  );
};

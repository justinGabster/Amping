import React from "react";
import { Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Bullet, Panel, Phase, Pill, Reveal, SceneTitle, Stage, Tick } from "../components/ui";
import { C } from "../theme";
import { useCues } from "../timeline";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ---------------------------------------------------------------- key findings
export const Findings: React.FC = () => {
  const cues = useCues("f1", "f2", "f3", "f4", "f5", "f6");
  const items = [
    { big: "780/782", t: "weeks with data · no duplicates · almost no zero weeks", c: C.good },
    { big: "12×", t: "spread between the lowest and highest years", c: C.cases },
    { big: "1.7×", t: "Jun–Nov vs Dec–May median · peak in July", c: C.temp },
    { big: "0.77", t: "correlation with cases 4 weeks earlier", c: C.purple },
    { big: "6–7 wk", t: "rain leads cases · humidity ~4 weeks · |ρ| ≈ 0.10–0.15", c: C.rain },
    { big: "0.99", t: "solar ≈ UV: many features redundant · static features add nothing", c: C.accent },
  ];
  return (
    <>
      <SceneTitle />
      <Stage>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 30 }}>
          {items.map((it, i) => (
            <Reveal key={i} at={cues[i]}>
              <Tick at={cues[i]} />
              <Panel glow={it.c} style={{ height: 300 }}>
                <div style={{ fontSize: 24, color: C.muted }}>Finding {i + 1}</div>
                <div style={{ fontSize: 84, fontWeight: 800, color: it.c, letterSpacing: -2 }}>{it.big}</div>
                <div style={{ fontSize: 27, marginTop: 8 }}>{it.t}</div>
              </Panel>
            </Reveal>
          ))}
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- feature plan
const Row: React.FC<{ at: number; tag: "KEEP" | "ADD" | "DROP" | "HOLD"; name: string; detail: string }> = ({ at, tag, name, detail }) => {
  const col = { KEEP: C.good, ADD: C.rain, DROP: C.bad, HOLD: C.temp }[tag];
  return (
    <Reveal at={at} dx={-30} dy={0}>
      <Tick at={at} />
      <div style={{ display: "flex", alignItems: "center", gap: 26, padding: "8px 0", borderBottom: `1px solid ${C.panelBorder}` }}>
        <span style={{ width: 120, textAlign: "center", fontWeight: 800, fontSize: 24, color: col, border: `2px solid ${col}`, borderRadius: 10, padding: "5px 0" }}>{tag}</span>
        <span style={{ width: 600, fontSize: 30, fontWeight: 700 }}>{name}</span>
        <span style={{ fontSize: 28, color: C.muted }}>{detail}</span>
      </div>
    </Reveal>
  );
};

export const Features: React.FC = () => {
  const [cases, rain, others, season, drop] = useCues("cases", "rain", "others", "season", "drop");
  return (
    <>
      <SceneTitle />
      <Stage>
        <Row at={cases} tag="KEEP" name="Lagged log cases" detail="lags h … h + 8 weeks (h = horizon)" />
        <Row at={rain} tag="KEEP" name="Rainfall (total or wettest day)" detail="lags 4–10 weeks + rolling 4-week sums" />
        <Row at={others} tag="KEEP" name="Humidity" detail="lags 2–6 weeks" />
        <Row at={others + 70} tag="KEEP" name="One temperature (tave or tmin)" detail="drop heat index and tmax" />
        <Row at={others + 160} tag="KEEP" name="One wetness index (PNP or SPI-3)" detail="lags 4–8 weeks" />
        <Row at={season} tag="ADD" name="Week-of-year sin + cos" detail="season made explicit; climate judged beyond it" />
        <Row at={drop} tag="DROP" name="UV radiation" detail="duplicates solar radiation (ρ 0.99)" />
        <Row at={drop + 90} tag="HOLD" name="NDVI" detail="check long-term trend first" />
        <Row at={drop + 150} tag="DROP" name="Static features" detail="constant across weeks in a single-city model" />
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- validation
const YEARS = Array.from({ length: 15 }, (_, i) => 2008 + i);

export const Validation: React.FC = () => {
  const frame = useCurrentFrame();
  const [target, objective, random, walk, covid, baselines, three, gap] = useCues("target", "objective", "random", "walk", "covid", "baselines", "three", "gap");
  const folds = [2016, 2017, 2018, 2019, 2020, 2021, 2022];
  const cell = 92;
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={random}>
          <Reveal at={target}>
            <div style={{ fontSize: 30, color: C.muted }}>Target</div>
            <div style={{ fontSize: 76, fontWeight: 800, marginTop: 6 }}>
              cases at week <span style={{ color: C.accent }}>t + h</span>
            </div>
            <div style={{ fontSize: 30, color: C.muted, marginTop: 8 }}>h = forecast horizon, e.g. 2 or 4 weeks ahead · chosen by the team</div>
          </Reveal>
          <Reveal at={objective} style={{ marginTop: 50 }}>
            <Tick at={objective} />
            <div style={{ display: "flex", gap: 24 }}>
              <Pill color={C.rain} style={{ fontSize: 32 }}>
                Poisson objective
              </Pill>
              <Pill color={C.humid} style={{ fontSize: 32 }}>
                Tweedie objective
              </Pill>
              <Pill color={C.purple} style={{ fontSize: 32 }}>
                or predict log(1 + cases)
              </Pill>
            </div>
            <div style={{ fontSize: 26, color: C.muted, marginTop: 18 }}>because counts are overdispersed and skewed</div>
          </Reveal>
        </Phase>
        <Phase from={random} to={baselines}>
          {frame < walk ? (
            <div>
              <Reveal at={random}>
                <div style={{ fontSize: 32, fontWeight: 700, color: C.bad, marginBottom: 20 }}>✗ Random split: future weeks leak into training</div>
              </Reveal>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, width: 1680 }}>
                {Array.from({ length: 120 }, (_, i) => {
                  const test = (i * 37) % 5 === 0;
                  return <div key={i} style={{ width: 44, height: 44, borderRadius: 6, background: test ? C.cases : C.rain, opacity: interpolate(frame, [random + i * 0.6, random + i * 0.6 + 8], [0, 0.85], clamp) }} />;
                })}
              </div>
            </div>
          ) : (
            <div>
              <Reveal at={walk}>
                <div style={{ fontSize: 32, fontWeight: 700, color: C.good, marginBottom: 16 }}>✓ Walk-forward by year</div>
              </Reveal>
              <div style={{ display: "flex", marginLeft: 140, gap: 4, marginBottom: 8 }}>
                {YEARS.map((y) => (
                  <div key={y} style={{ width: cell, textAlign: "center", fontSize: 20, color: C.muted }}>
                    {y}
                  </div>
                ))}
              </div>
              {folds.map((testYear, k) => {
                const at = walk + 20 + k * 45;
                return (
                  <Reveal key={testYear} at={at} dx={-20} dy={0}>
                    <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 6 }}>
                      <div style={{ width: 136, fontSize: 22, color: C.muted }}>Fold {k + 1}</div>
                      {YEARS.map((y) => {
                        const isTrain = y < testYear;
                        const isTest = y === testYear;
                        const isCovid = isTest && y >= 2020 && frame >= covid;
                        return (
                          <div
                            key={y}
                            style={{
                              width: cell,
                              height: 44,
                              borderRadius: 6,
                              background: isTest ? (isCovid ? C.purple : C.cases) : isTrain ? `${C.rain}bb` : "rgba(255,255,255,0.05)",
                              backgroundImage: isCovid ? "repeating-linear-gradient(45deg, transparent 0 8px, rgba(0,0,0,0.25) 8px 16px)" : undefined,
                            }}
                          />
                        );
                      })}
                    </div>
                  </Reveal>
                );
              })}
              <div style={{ display: "flex", gap: 24, marginTop: 16, marginLeft: 140 }}>
                <Pill color={C.rain}>train</Pill>
                <Pill color={C.cases}>test</Pill>
                {frame >= covid && <Pill color={C.purple}>COVID years · reported separately</Pill>}
              </div>
            </div>
          )}
        </Phase>
        <Phase from={baselines}>
          <div style={{ display: "flex", gap: 30 }}>
            {[
              { n: "Persistence", d: "cases at t + h = cases at t", c: C.muted },
              { n: "Seasonal mean", d: "average for that week of the year", c: C.temp },
              { n: "Cases-only model", d: "same model, no climate features", c: C.purple },
            ].map((b, i) => (
              <Reveal key={b.n} at={three + i * 110}>
                <Tick at={three + i * 110} />
                <Panel glow={b.c} style={{ width: 530, height: 210 }}>
                  <div style={{ fontSize: 24, color: C.muted }}>Baseline {i + 1}</div>
                  <div style={{ fontSize: 40, fontWeight: 800, color: b.c, marginTop: 6 }}>{b.n}</div>
                  <div style={{ fontSize: 26, marginTop: 10 }}>{b.d}</div>
                </Panel>
              </Reveal>
            ))}
          </div>
          <Reveal at={gap} style={{ marginTop: 50 }}>
            <GapBars at={gap} />
          </Reveal>
        </Phase>
      </Stage>
    </>
  );
};

const GapBars: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at + 10, at + 50], [0, 1], clamp);
  const g = interpolate(frame, [at + 60, at + 80], [0, 1], clamp);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {[
          ["cases-only", 0.68, C.purple],
          ["cases + climate", 0.76, C.humid],
        ].map(([n, v, c]) => (
          <div key={n as string} style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <span style={{ width: 250, fontSize: 28, textAlign: "right" }}>{n as string}</span>
            <div style={{ width: (v as number) * 1000 * p, height: 50, background: c as string, borderRadius: 8 }} />
          </div>
        ))}
      </div>
      <div style={{ opacity: g, fontSize: 30, fontWeight: 700, color: C.accent }}>
        ← the gap = measured value of climate
        <div style={{ fontSize: 22, color: C.muted, fontWeight: 400, marginTop: 8 }}>illustration only, no model results yet</div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- models, metrics, alerts
export const Models: React.FC = () => {
  const frame = useCurrentFrame();
  const [models, leak, metrics, usable, alert, lead] = useCues("models", "leak", "metrics", "usable", "alert", "lead");
  // illustrative forecast vs alert level
  const n = 40;
  const actual = Array.from({ length: n }, (_, i) => 60 + 170 / (1 + Math.exp(-(i - 24) / 2.2)) + 8 * Math.sin(i * 1.3));
  const forecast = Array.from({ length: n }, (_, i) => 62 + 165 / (1 + Math.exp(-(i - 20) / 2.4)));
  const alertLevel = 120;
  const W = 1300;
  const H = 440;
  const x = (i: number) => 60 + (i * (W - 80)) / (n - 1);
  const y = (v: number) => H - 30 - (v / 260) * (H - 60);
  const crossF = forecast.findIndex((v) => v > alertLevel);
  const crossA = actual.findIndex((v) => v > alertLevel);
  const pr = interpolate(frame, [alert, alert + 80], [0, 1], clamp);
  const upto = Math.floor(pr * (n - 1));
  const line = (arr: number[]) => arr.slice(0, upto + 1).map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
  const lp = interpolate(frame, [lead, lead + 30], [0, 1], clamp);
  return (
    <>
      <SceneTitle />
      <Stage>
        <Phase from={0} to={usable}>
          <div style={{ display: "flex", gap: 30 }}>
            <Reveal at={models}>
              <Tick at={models} />
              <Panel glow={C.rain} style={{ width: 530, height: 440 }}>
                <div style={{ fontSize: 34, fontWeight: 800, color: C.rain }}>Models</div>
                <div style={{ fontSize: 28, marginTop: 24 }}>
                  <b>Regularized count GLM</b>
                  <div style={{ color: C.muted, fontSize: 24 }}>interpretable baseline</div>
                </div>
                <div style={{ fontSize: 28, marginTop: 24 }}>
                  <b>Gradient boosting</b>
                  <div style={{ color: C.muted, fontSize: 24 }}>e.g. LightGBM, Poisson objective</div>
                </div>
                <div style={{ fontSize: 28, marginTop: 24 }}>
                  <b>SHAP values</b>
                  <div style={{ color: C.muted, fontSize: 24 }}>explain which drivers matter</div>
                </div>
              </Panel>
            </Reveal>
            <Reveal at={leak}>
              <Tick at={leak} />
              <Panel glow={C.bad} style={{ width: 530, height: 440 }}>
                <div style={{ fontSize: 34, fontWeight: 800, color: C.bad }}>Leakage control</div>
                <div style={{ fontSize: 28, marginTop: 24 }}>Features only from weeks ≤ t</div>
                <div style={{ fontSize: 28, marginTop: 24 }}>Week-of-year means from training folds only</div>
                <div style={{ fontSize: 28, marginTop: 24 }}>Alert thresholds from training folds only</div>
              </Panel>
            </Reveal>
            <Reveal at={metrics}>
              <Tick at={metrics} />
              <Panel glow={C.accent} style={{ width: 530, height: 440 }}>
                <div style={{ fontSize: 34, fontWeight: 800, color: C.accent }}>Error metrics</div>
                <div style={{ fontSize: 28, marginTop: 24 }}>
                  <b>MAE</b> · mean absolute error
                </div>
                <div style={{ fontSize: 28, marginTop: 24 }}>
                  <b>RMSE</b> · root mean squared error
                </div>
                <div style={{ fontSize: 28, marginTop: 24 }}>
                  <b>Peak-week error</b>
                  <div style={{ color: C.muted, fontSize: 24 }}>weeks above the training 75th percentile</div>
                </div>
              </Panel>
            </Reveal>
          </div>
        </Phase>
        <Phase from={usable}>
          <Reveal at={usable}>
            <div style={{ fontSize: 26, color: C.muted, marginBottom: 10 }}>Turning forecasts into alerts (illustration, not model output)</div>
          </Reveal>
          <svg width={W + 300} height={H + 40} style={{ overflow: "visible" }}>
            <g opacity={interpolate(frame, [alert + 20, alert + 40], [0, 1], clamp)}>
              <line x1={60} x2={W} y1={y(alertLevel)} y2={y(alertLevel)} stroke={C.accent} strokeWidth={3} strokeDasharray="12 8" />
              <text x={W + 14} y={y(alertLevel) + 8} fill={C.accent} fontSize={24} fontWeight={700}>
                alert level
              </text>
              <text x={W + 14} y={y(alertLevel) + 36} fill={C.muted} fontSize={20}>
                training 75th pct for that week
              </text>
            </g>
            <path d={line(actual)} stroke={C.cases} strokeWidth={5} fill="none" />
            <path d={line(forecast)} stroke={C.humid} strokeWidth={4} fill="none" strokeDasharray="4 6" />
            <text x={x(n - 1) + 14} y={y(actual[n - 1])} fill={C.cases} fontSize={24} fontWeight={700} opacity={pr}>
              actual cases
            </text>
            <text x={x(n - 1) + 14} y={y(forecast[n - 1]) + 30} fill={C.humid} fontSize={24} fontWeight={700} opacity={pr}>
              forecast
            </text>
            {upto >= crossF && (
              <g>
                <circle cx={x(crossF)} cy={y(forecast[crossF])} r={12} fill={C.humid} />
                <text x={x(crossF) - 16} y={y(forecast[crossF]) - 20} textAnchor="end" fill={C.humid} fontSize={26} fontWeight={800}>
                  "Prepare" signal
                </text>
              </g>
            )}
            <g opacity={lp}>
              <circle cx={x(crossA)} cy={y(actual[crossA])} r={12} fill={C.cases} />
              <line x1={x(crossF)} x2={x(crossA)} y1={H} y2={H} stroke={C.accent} strokeWidth={5} />
              <line x1={x(crossF)} x2={x(crossF)} y1={H - 14} y2={H + 14} stroke={C.accent} strokeWidth={5} />
              <line x1={x(crossA)} x2={x(crossA)} y1={H - 14} y2={H + 14} stroke={C.accent} strokeWidth={5} />
              <text x={(x(crossF) + x(crossA)) / 2} y={H + 44} textAnchor="middle" fill={C.accent} fontSize={28} fontWeight={800}>
                lead time = preparation weeks
              </text>
            </g>
          </svg>
        </Phase>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- limitations
export const Limitations: React.FC = () => {
  const [l1, l2, l3, l4, l5] = useCues("l1", "l2", "l3", "l4", "l5");
  return (
    <>
      <SceneTitle />
      <Stage>
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          <Bullet at={l1} color={C.rain} icon="1" size={34}>
            <b>City-level label.</b> <span style={{ color: C.muted }}>No barangay differences; climate averaged over 183 barangays, equal weights.</span>
          </Bullet>
          <Bullet at={l2} color={C.cases} icon="2" size={34}>
            <b>Reported cases, not infections.</b> <span style={{ color: C.muted }}>2020–2022 affected by COVID-19 disruptions.</span>
          </Bullet>
          <Bullet at={l3} color={C.temp} icon="3" size={34}>
            <b>Data ends in 2022.</b> <span style={{ color: C.muted }}>The 2023–2026 swings can't be tested.</span>
          </Bullet>
          <Bullet at={l4} color={C.humid} icon="4" size={34}>
            <b>Modeled climate.</b> <span style={{ color: C.muted }}>Gridded products, not one weather station.</span>
          </Bullet>
          <Bullet at={l5} color={C.purple} icon="5" size={34}>
            <b>Descriptive group tests.</b> <span style={{ color: C.muted }}>Not adjusted for multiple comparisons or autocorrelation.</span>
          </Bullet>
        </div>
      </Stage>
    </>
  );
};

// ---------------------------------------------------------------- conclusion
export const Conclusion: React.FC = () => {
  const frame = useCurrentFrame();
  const [c1, c2, c3, c4, thanks] = useCues("c1", "c2", "c3", "c4", "thanks");
  return (
    <>
      <Phase from={0} to={thanks}>
        <SceneTitle />
        <Stage>
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <Bullet at={c1} color={C.cases} icon="↺" size={34}>
              A low year is not the end: every major drop was followed by a rebound.
            </Bullet>
            <Bullet at={c2} color={C.good} icon="✓" size={34}>
              The data supports an early-warning forecast: complete series, strong recent-case signal, modest real climate signal.
            </Bullet>
            <Bullet at={c3} color={C.rain} icon="☂" size={34}>
              Rain peaks in May, cases peak in July: <b style={{ color: C.accent }}>6–7 weeks to prepare.</b>
            </Bullet>
            <Bullet at={c4} color={C.accent} icon="→" size={34}>
              Next: count-based regression on lagged cases + climate, walk-forward validated, judged on early warning.
            </Bullet>
          </div>
        </Stage>
      </Phase>
      <Phase from={thanks}>
        <Sequence from={thanks} layout="none">
          <Html5Audio src={staticFile("sfx/chime.wav")} volume={0.3} />
        </Sequence>
        <div style={{ position: "absolute", top: 230, left: 0, right: 0, textAlign: "center" }}>
          <div
            style={{
              fontSize: 170,
              fontWeight: 800,
              letterSpacing: -5,
              background: `linear-gradient(90deg, ${C.rain}, ${C.humid}, ${C.cases})`,
              WebkitBackgroundClip: "text",
              color: "transparent",
              transform: `scale(${interpolate(frame, [thanks, thanks + 40], [0.92, 1], clamp)})`,
            }}
          >
            Amping
          </div>
          <div style={{ fontSize: 40, color: C.muted }}>take care, ahead of time</div>
          <div style={{ fontSize: 22, color: C.faint, marginTop: 70, lineHeight: 1.6 }}>
            Data: Thinking Machines Data Science (2024). Project CCHAIN Dataset, Kaggle. doi:10.34740/kaggle/ds/4918229 · CC BY 4.0
            <br />
            Narration: Piper TTS · Music and sound: generated for this video
          </div>
        </div>
      </Phase>
    </>
  );
};

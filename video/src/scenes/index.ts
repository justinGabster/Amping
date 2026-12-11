import React from "react";
import { Dataset, Grain, Intro, Objectives, Problem } from "./part1";
import { Annual, Cleaning, Climate, Distribution, Outliers, Seasonality } from "./part2";
import { Anomaly, Autocorr, Caution, Groups, Lags, Profile, Redundancy } from "./part3";
import { Conclusion, Features, Findings, Limitations, Models, Validation } from "./part4";

/** Scene id in narration/script.json → component. */
export const SCENES: Record<string, React.FC> = {
  intro: Intro,
  problem: Problem,
  objectives: Objectives,
  dataset: Dataset,
  grain: Grain,
  cleaning: Cleaning,
  outliers: Outliers,
  distribution: Distribution,
  annual: Annual,
  seasonality: Seasonality,
  climate: Climate,
  redundancy: Redundancy,
  autocorr: Autocorr,
  lags: Lags,
  anomaly: Anomaly,
  profile: Profile,
  caution: Caution,
  groups: Groups,
  findings: Findings,
  features: Features,
  validation: Validation,
  models: Models,
  limitations: Limitations,
  conclusion: Conclusion,
};

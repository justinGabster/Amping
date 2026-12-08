# Amping: Exploring Weekly Dengue Cases in Davao City Toward a Data-Driven Early Warning Model

> *Amping* is Bisaya for "take care." The project's aim is a forecast that tells Davao City ahead of time when to act: when to run clean-up drives, mobilize the barangay task forces and prepare health facilities before cases rise.

## Abstract

Davao City's dengue cases swing widely from year to year. A low year doesn't mean the threat is gone. The city's surveillance data shows 1,121 to 13,387 cases a year between 2008 and 2022, and the city's case counts fell from 7,157 in 2024 to 3,335 in 2025. In the past, drops of that size have been followed by rebounds.

Davao's current dengue response is mostly reactive. Under the Department of Health's guidance, fogging is limited to hotspots where cases have already risen for two consecutive weeks. This project, *Amping*, aims to forecast weekly dengue cases several weeks ahead, so the city and its barangay mosquito-borne disease task forces can schedule search-and-destroy drives, clean-ups, public advisories and hospital preparation before an increase begins.

This paper reports the exploratory data analysis that will guide how the model is built. It uses weekly city-level dengue counts from the Philippine Integrated Disease Surveillance and Response system (780 weeks, 2008–2022), linked to daily climate data for Davao's 183 barangays from the Project CCHAIN dataset.

**Findings:**
- The series is complete and usable. It is overdispersed, with a median of 61 cases per week and a maximum of 522.
- Cases peak in July, about 6–7 weeks after rainfall peaks in May. That gap is a natural lead time for early action.
- Past cases are the strongest predictor (correlation 0.77 with cases 4 weeks earlier).
- After removing the shared seasonal cycle, climate signals are modest, about 0.10–0.15. The main ones are humidity 4 weeks earlier, heavy-rain days 6 weeks earlier, and a weak negative effect of temperature.

These results point to a model design: a count-based regression that uses lagged cases and lagged climate, validated year by year (walk-forward) against simple baselines.

---

## 1. Introduction

### 1.1 Background and problem context

Dengue is the fastest-growing mosquito-borne disease in the world. In 2024, WHO received reports of about 14.4 million cases and over 11,000 deaths, the highest ever recorded (World Health Organization [WHO], 2025). Cases roughly doubled each year from 2021 to 2024 (WHO, 2024). Global counts fell in 2025–2026 (WHO, 2026), but dengue has followed this boom-and-bust pattern for decades. In the Philippines, the Department of Health (DOH) expects a large outbreak every 3–5 years (Ombay, 2025).

The recent decline is not a reason to stand down. Zamboanga City also had a low 2025, then declared a dengue epidemic in August 2026 after a reported 500% rise (ASEAN BioDiaspora Virtual Center, 2026). By December 2026, DOH had flagged 35 provinces and highly urbanized cities above their epidemic thresholds ("Dengue Cases Surge by 3%," 2026). Climate variability makes these swings larger. El Niño–Southern Oscillation (ENSO) fluctuations explain an estimated 63% of the variation in dengue cases across 57 countries, and warming is projected to strengthen that effect (Tian et al., 2025). Projections for Southeast Asia expect the largest increases in equatorial areas such as Mindanao (Colón-González et al., 2023).

Davao City shows the same pattern. Its PIDSR data (2008–2022) has annual totals from 1,121 to 13,387 cases. Large drops have happened several times and each was followed by a rebound: 2012 to 2015 fell 84%, 2016 to 2017 fell 68%, and 2019 to 2020 fell 73%. The city's recent figures (7,157 cases in 2024, 3,335 in 2025 and 644 in January–May 2026; City Government of Davao, 2026a, 2026b) fit the same cycle. In the first half of 2024, Davao Region recorded 26% more cases than a year earlier ("Dengue Cases in Davao Go Up," 2024). A 13-year study of Davao City found that confirmed dengue incidence rose significantly from 2012 to 2024 (Hinay et al., 2026).

Davao already has the people and structures to respond. City Ordinance No. 0401-20 created Barangay Mosquito-Borne Diseases Task Forces, and its implementing rules adopt DOH's "4S" strategy:
- search and destroy mosquito breeding sites
- secure self-protection
- seek early consultation
- support fogging, only in hotspots where cases have risen for two consecutive weeks (City Government of Davao, 2023)

What the city lacks is advance notice. The fogging trigger and the standard Philippine outbreak thresholds look backward. The thresholds are based on historical moving averages, which extreme years skew and which respond slowly to change (Eligado et al., 2026). By the time a threshold is crossed, mosquitoes have already bred and people have already been infected.

A forecast changes the timing. If the model predicts that cases will rise in 4–8 weeks, the city can:
- schedule clean-up and search-and-destroy drives in that window
- issue public advisories
- prepare hospital beds, blood supply and test kits

Weekly forecasting models for Philippine cities have already produced earlier and more responsive warnings than moving-average thresholds (Eligado et al., 2026). Systematic reviews show that combining climate data with past case data is standard in dengue prediction (Leung et al., 2023; Fang et al., 2024). They also show that early warning systems perform well when built on good data (Baharom et al., 2022).

Project CCHAIN provides that data for Davao City: 15 years of weekly cases linked to daily climate for each of its 183 barangays. The dataset's creators published a baseline for Zamboanga City that classifies whether the current week is an outbreak (Thinking Machines Data Science, n.d.-b). *Amping* differs from that baseline in three ways:
- It predicts the number of cases, not a yes/no label.
- It forecasts weeks ahead, rather than classifying the current week.
- It is built for Davao City, so the city can act before a rise begins.

### 1.2 Objectives and guiding questions

**General objective:** develop a regression model that forecasts weekly dengue cases in Davao City several weeks ahead from lagged climate and surveillance data. The forecast is meant as an early warning that lets the city and its barangays prepare preventive action before cases rise.

**Objectives of this EDA:**

1. Check whether the weekly PIDSR dengue series for Davao City is complete, consistent and suitable for regression.
2. Describe how cases are distributed and how they vary across years and seasons, including the cycle of epidemic years and low years.
3. Find which climate variables move with dengue cases, and at what lead time. That lead time is the window the city has to act.
4. Separate real climate signals from the shared seasonal cycle.
5. Recommend features, a target transform and a validation design for the forecasting model.

**Guiding questions:**

1. How are weekly dengue cases in Davao City distributed, and how do they vary by year and season?
2. Is the weekly series complete and consistent enough to model?
3. Which climate variables move with dengue cases, and how many weeks ahead do they move? In other words, how much warning could the city get?
4. How much of the climate–dengue relationship is only the shared rainy-season timing?
5. Which features are redundant, and what target transform and validation design does the data call for?

---

## 2. Dataset Description

### 2.1 Source and collection method

- **Dataset:** Project CCHAIN (Climate Change, Health, and Artificial Intelligence), version 4, by Thinking Machines Data Science, released under CC BY 4.0 (Thinking Machines Data Science, 2024). It links 20 years (2003–2022) of health, climate, environment and socioeconomic data at barangay level for 12 Philippine cities (Thinking Machines Data Science, n.d.-a).
- **Label source:** `disease_pidsr_totals.csv`. These are city-level weekly case totals from the Philippine Integrated Disease Surveillance and Response (PIDSR) system of the Department of Health (`source_name = PIDSR-DOH`, `source_filename = City-weekly_2008-2022`).
- **Climate sources:** gridded climate products that the dataset creators processed into barangay-level daily tables (`climate_atmosphere.csv`, `climate_land.csv`) and monthly drought indices (`climate_indices.csv`).
- **Other sources:** yearly WorldPop population (`worldpop_population.csv`) and VIIRS nighttime lights (`nighttime_lights.csv`), both per barangay.
- **Keys:** `location.csv` maps each barangay code (`adm4_pcode`) to its city code (`adm3_pcode`). Davao City is `PH112402000` and has 183 barangays.

### 2.2 Size, variables, and data dictionary

Raw inputs after filtering to Davao City:

| Table | Grain | Rows (Davao) | Coverage |
|---|---|---|---|
| `disease_pidsr_totals.csv` (dengue, `A90-A91`) | city, weekly (Monday) | 780 | 2008-01-07 to 2022-12-26 |
| `climate_atmosphere.csv` | barangay, daily | 1,336,815 | 2003-01-01 to 2022-12-31 |
| `climate_land.csv` | barangay, daily | 1,336,815 | 2003-01-01 to 2022-12-31 |
| `climate_indices.csv` | barangay, monthly | 43,920 | 2003-01 to 2022-12 |
| `worldpop_population.csv` | barangay, yearly | 3,843 | 2000–2020 |
| `nighttime_lights.csv` | barangay, yearly | 2,013 | 2012–2022 |

**Analysis table:** 782 weeks × 29 columns, one row per Monday week, cached as `data/processed/weekly_PH112402000_A90-A91.parquet`.

| Variable | Type | Unit | Derivation |
|---|---|---|---|
| `cases` | integer (target) | cases/week | PIDSR `case_total` |
| `log_cases` | float | log(1+cases) | transform of the target |
| `incidence_100k` | float | per 100,000 people | cases ÷ population × 100,000 |
| `tave`, `tmin`, `tmax` | float | °C | daily barangay values → city daily mean → weekly mean |
| `tmax_max` | float | °C | hottest day of the week |
| `heat_index` | float | °C | weekly mean |
| `pr_sum` | float | mm/week | weekly total of city-mean daily rainfall |
| `pr_max_day` | float | mm | wettest day of the week |
| `rain_days` | integer | days | days with ≥ 1 mm rain |
| `rh` | float | % | weekly mean relative humidity |
| `wind_speed` | float | m/s | weekly mean |
| `solar_rad`, `uv_rad` | float | W/m² | weekly mean |
| `ndvi` | float | index (0–1) | weekly mean vegetation index |
| `pr_norm`, `spi3`, `spi6`, `pnp` | float | index | monthly drought and precipitation indices, assigned to each week by the month of its Monday |
| `population` | float | people | yearly WorldPop total of the 183 barangays |
| `ntl_mean` | float | nW/cm²/sr | yearly mean nighttime radiance |
| `year`, `month`, `weekofyear` | integer | | calendar fields |
| `season` | categorical | | Jun–Nov or Dec–May |
| `period` | categorical | | Pre-COVID (2008–19) or COVID (2020–22) |
| `n_days` | integer | | days of climate data in the week (quality check) |

### 2.3 Limitations

- **City-level label only.** PIDSR provides one count for all of Davao City, and no barangay-level dengue data exists for Davao in this dataset. Climate values from the 183 barangays are therefore averaged into one series, which hides differences within the city.
- **Unweighted climate averages.** Each barangay counts equally in the city average, whatever its population or area. Weighting by population is an option to test later.
- **Data ends in 2022.** The 2023–2026 rise and fall described in Section 1.1 can't be checked against this data.
- **Reported cases, not infections.** PIDSR counts suspected, probable and confirmed cases together. Reporting practice can change over time, and the 2020–2022 counts are likely affected by COVID-19 disruptions (Chen et al., 2022). A Davao study found that trends differ by case classification (Hinay et al., 2026).
- **Coarse yearly features.** Population ends in 2020 and was carried forward to 2021–2022. Nighttime lights start in 2012.
- **Modeled climate.** The climate values are gridded products, not readings from a single weather station.

---

## 3. Data Cleaning and Preprocessing

### 3.1 Missing values

| Source | Finding | Handling |
|---|---|---|
| PIDSR dengue (Davao) | No null values. **Two weeks are missing** (2012-12-31 and 2018-01-01, both at year boundaries). | Reindexed to a complete weekly calendar. The two weeks are left as `NaN` and not imputed, so that "L weeks earlier" is correct when lagging. |
| `climate_atmosphere` | No missing or infinite values, no duplicate (barangay, date) keys. | None |
| `climate_land` | 712 missing NDVI values out of 1,336,815 rows (0.05%) | Ignored in the barangay and weekly means. No weekly NDVI value is missing. |
| `climate_indices` | No missing values for Davao. (`-inf` appears in other cities, for example the first row of `spi3`.) | `±inf` converted to `NaN` in the code. |
| `worldpop_population` | Ends in 2020 | Carried forward to 2021–2022 |
| `nighttime_lights` | Starts in 2012. 154 missing barangay-year values. | Left as `NaN` (208 weeks before 2012) |
| Weekly climate | 1 of 782 weeks has fewer than 7 days of climate data (the final partial week) | Flagged by `n_days` |

### 3.2 Duplicates

There are no duplicate (date, city, disease) rows in the Davao dengue series, and no duplicate (barangay, date) rows in the climate tables. (`disease_fhsis_totals.csv` does have 156 duplicate keys, but it isn't used here.)

### 3.3 Outliers

- **Raw scale:** the IQR rule (Q3 + 1.5 × IQR = 179.5 cases) flags 86 weeks: 37 in 2012, 15 in 2010, 11 in 2013, 10 in 2014, 8 in 2016 and 5 in 2019.
- **Log scale:** the same rule on log(1+cases) flags only 15 weeks, those above about 375 cases.
- **Largest weeks:** 2012-07-16 (522), 2012-06-18 (518), 2012-06-11 (514), 2012-07-23 (478), 2012-05-28 (464), 2010-07-12 (441).
- **Decision: keep them.** These weeks are real epidemic peaks, not errors, and they're the events an early-warning model most needs to capture. Their influence should be handled through the target transform (log or count objective), not by removing them.
- **Plausibility check:** no daily climate value falls outside physical ranges (temperature, humidity 0–100%, rainfall 0–500 mm, wind).

### 3.4 Type and format corrections

- **Dates:** `date` columns were parsed from text to datetime. Every PIDSR week starts on a Monday.
- **Weekly aggregation:** daily climate was assigned to its Monday-start week to match PIDSR.
- **Monthly indices:** mapped to weeks by the month of the week's Monday.
- **Barangay to city:** codes were matched through `location.csv`. All 183 Davao barangays appear in every climate table.
- **Types:** `case_total` is already an integer with no negative values.

---

## 4. Univariate Analysis

### 4.1 Numerical variables

Weekly summary statistics, 2008–2022 (from `eda/outputs/summary_stats.csv`):

| Variable | Mean | SD | Min | Median | 95th pct | Max | Skew |
|---|---|---|---|---|---|---|---|
| cases | 84.9 | 81.2 | 0 | 61 | 244 | 522 | 2.53 |
| incidence per 100k | 5.66 | 5.63 | 0 | 3.97 | 16.5 | 36.2 | 2.63 |
| tave (°C) | 26.53 | 0.64 | 24.54 | 26.52 | 27.64 | 28.73 | 0.06 |
| tmin (°C) | 23.77 | 0.49 | 21.86 | 23.77 | 24.58 | 25.41 | −0.22 |
| tmax (°C) | 30.09 | 0.97 | 26.93 | 30.08 | 31.72 | 33.15 | −0.01 |
| pr_sum (mm/wk) | 46.0 | 29.3 | 0 | 43.3 | 96.8 | 172.0 | 0.57 |
| rain_days | 4.4 | 1.9 | 0 | 5 | 7 | 7 | −0.52 |
| rh (%) | 80.3 | 3.6 | 67.7 | 80.9 | 85.1 | 87.6 | −0.85 |
| wind_speed (m/s) | 1.26 | 0.54 | 0.28 | 1.13 | 2.31 | 3.26 | 0.99 |
| solar_rad (W/m²) | 201.7 | 31.3 | 108.9 | 202.7 | 251.4 | 286.6 | −0.09 |
| ndvi | 0.61 | 0.03 | 0.48 | 0.61 | 0.64 | 0.66 | −1.42 |
| spi3 | 0.24 | 0.92 | −2.42 | 0.36 | 1.55 | 1.94 | −0.51 |

![Weekly cases](outputs/figures/01_weekly_cases.png)
![Case distribution](outputs/figures/02_case_distribution.png)

- **Target is right-skewed.** Skew is 2.53 and the variance is about 78 times the mean, so counts are overdispersed. After the log(1+cases) transform, the distribution is close to symmetric.
- **Zero weeks are rare.** The median week has 61 cases, and zero-case weeks almost never occur.
- **Temperature barely varies.** The weekly standard deviation is 0.5–1 °C, so temperature can explain only small changes.
- **Rainfall varies most.** Weekly totals range from 0 to 172 mm.

Annual totals:

| Year | Cases | Peak week | Median week | Incidence per 100k |
|---|---|---|---|---|
| 2008 | 2,619 | 97 | 45 | 197 |
| 2009 | 3,164 | 93 | 60 | 233 |
| 2010 | 6,985 | 441 | 77 | 505 |
| 2011 | 3,369 | 126 | 58 | 239 |
| **2012** | **13,387** | **522** | **223** | **929** |
| 2013 | 6,765 | 239 | 124 | 457 |
| 2014 | 5,560 | 264 | 83 | 371 |
| 2015 | 2,191 | 88 | 40 | 143 |
| 2016 | 5,664 | 384 | 81 | 361 |
| 2017 | 1,827 | 70 | 29 | 114 |
| 2018 | 2,686 | 112 | 54 | 164 |
| 2019 | 4,184 | 245 | 65 | 251 |
| 2020 | 1,121 | 66 | 19 | 66 |
| 2021 | 2,589 | 110 | 43 | 152 |
| 2022 | 4,081 | 126 | 85 | 239 |

![Annual cases](outputs/figures/03_annual_cases.png)
![Climate distributions](outputs/figures/04_climate_distributions.png)

### 4.2 Categorical variables

| Variable | Frequencies |
|---|---|
| `freq` (PIDSR, Davao) | W: 6,240 rows, all weekly |
| `source_name` | PIDSR-DOH: 6,240 |
| `disease_common_name` (Davao PIDSR rows) | 780 weeks each for dengue, typhoid, leptospirosis, cholera, hepatitis A, rabies and acute bloody diarrhea. Rotaviral enteritis has 416 weeks and chikungunya 364, because their reporting starts later. |
| `season` (analysis table) | Jun–Nov: 393 weeks, Dec–May: 387 weeks |
| `period` (analysis table) | Pre-COVID (2008–19): 624 weeks, COVID (2020–22): 156 weeks |

Mean weekly cases by month:

| Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 67 | 65 | 53 | 56 | 74 | 115 | **165** | 133 | 99 | 71 | 62 | 56 |

![Cases by month](outputs/figures/05_cases_by_month.png)

---

## 5. Bivariate and Multivariate Analysis

### 5.1 Correlation analysis

![Spearman matrix](outputs/figures/06_spearman_matrix.png)

Pairs of climate features with |Spearman ρ| ≥ 0.7, which are redundant for modeling:

| Pair | ρ |
|---|---|
| solar_rad ~ uv_rad | 0.99 |
| tave ~ heat_index | 0.95 |
| tave ~ tmax | 0.91 |
| pr_sum ~ pr_max_day | 0.84 |
| tmin ~ heat_index | 0.81 |
| spi3 ~ spi6 | 0.81 |
| tmax ~ heat_index | 0.81 |
| pr_sum ~ rain_days | 0.76 |
| tmax ~ solar_rad | 0.76 |
| tave ~ tmin | 0.74 |

**Autocorrelation of log cases:**

| Lag (weeks) | 1 | 2 | 4 | 8 | 13 | 26 | 52 |
|---|---|---|---|---|---|---|---|
| ρ | 0.90 | 0.85 | 0.77 | 0.61 | 0.42 | 0.25 | 0.27 |

Recent case counts carry a lot of information even 4–8 weeks back. Case counts a year earlier carry little.

### 5.2 Feature vs. target relationships

Lagged Spearman correlation between each climate variable at week t−L and log cases at week t, for L = 0 to 16 weeks. Two versions:

- **Raw:** the series as they are.
- **Seasonal anomaly:** each series minus its average for that week of the year. This removes the shared seasonal cycle, which makes any two seasonal series look correlated.

![Lag correlations](outputs/figures/07_lag_correlations.png)

| Variable | Best lag (raw) | ρ raw | Best lag (anomaly) | ρ anomaly |
|---|---|---|---|---|
| ndvi | 3 | 0.33 | 2 | 0.24 |
| wind_speed | 7 | −0.25 | 7 | −0.05 |
| tmin | 9 | 0.23 | 0 | −0.07 |
| rh | 4 | 0.22 | 4 | 0.15 |
| heat_index | 10 | 0.21 | 1 | −0.09 |
| pr_sum | 7 | 0.20 | 6 | 0.08 |
| rain_days | 7 | 0.19 | 0 | −0.08 |
| pr_max_day | 6 | 0.18 | 6 | 0.11 |
| solar_rad | 16 | 0.17 | 4 | −0.10 |
| tave | 10 | 0.15 | 4 | −0.12 |
| tmax | 3 | −0.11 | 4 | −0.15 |
| pnp | 7 | 0.14 | 6 | 0.13 |
| spi3 | 3 | 0.14 | 2 | 0.09 |

![Seasonal profile](outputs/figures/09_seasonal_profile.png)
![Feature vs target scatter](outputs/figures/08_feature_vs_target_scatter.png)

- **All relationships are weak.** No climate variable reaches |ρ| = 0.35 with log cases at any lag.
- **Rainfall leads cases by 6–7 weeks.** Rainfall's raw correlation peaks at lags 6–7 weeks. In the seasonal profile, rain rises first (it peaks in May at 64 mm/week) and cases peak in July. This fits the time mosquitoes need to breed and the virus needs to incubate.
- **The seasonal cycle explains most of the raw correlations.** After removing it, rainfall's correlation falls from 0.20 to 0.08 and wind's from −0.25 to −0.05.
- **What survives the seasonal correction:**
  - relative humidity at a 4-week lag (ρ = 0.15)
  - the precipitation index `pnp` at a 6-week lag (0.13)
  - extreme daily rainfall at a 6-week lag (0.11)
  - a weak negative effect of temperature at a 4-week lag (`tmax` −0.15, `tave` −0.12). Weeks warmer than usual come before slightly fewer cases. This fits Seposo et al. (2023), who found that dengue risk in the Philippines rises with mean temperature up to about 27.5 °C and falls beyond it, with large differences between provinces. Davao's weekly mean temperature (about 26.5 °C) sits near the top of that curve, where extra warmth adds little.
- **NDVI's correlation is suspicious.** NDVI correlates at about 0.23 at every lag, even after the seasonal correction. A flat lag profile like this suggests a slow trend shared by NDVI and cases, not a mechanism with a delay. NDVI should be checked for long-term trend before using it as a feature.

### 5.3 Group comparisons

![Group comparisons](outputs/figures/10_group_comparisons.png)

| Comparison | Result | Test |
|---|---|---|
| Jun–Nov vs Dec–May weekly cases | median 78 vs 47 | Mann–Whitney p < 0.001 |
| Pre-COVID (2008–19) vs COVID (2020–22) weekly cases | median 65 vs 41.5 | Mann–Whitney p < 0.001 |
| Case anomaly by rainfall tercile 4 weeks earlier (dry, normal, wet) | median log anomaly −0.023, −0.002, +0.041 | Kruskal–Wallis p = 0.037 |
| Jan–Jun climate in high-case years vs low-case years | `spi3` −0.05 vs +0.32 (p = 0.025). `tave` 26.65 vs 26.48 °C (p = 0.058). Rainfall, rain days and humidity show no significant difference (p > 0.2). | Mann–Whitney |

- **How years were grouped:** high and low years are the top and bottom thirds of annual totals.
  - High: 2010, 2012, 2013, 2014, 2016
  - Low: 2008, 2015, 2017, 2020, 2021
- **High years followed drier, slightly warmer first halves.** This is a hypothesis to test, not a finding. Several high years (2010, 2016) followed El Niño events, which fits the ENSO link reported by Tian et al. (2025). Testing it properly needs an ENSO index, which isn't in this dataset.
- **Static and yearly features:** population rose every year, while annual cases moved up and down (Spearman ρ = −0.37 between them). Nighttime lights stayed between 8.8 and 11.7. Neither feature explains when outbreaks happen.

---

## 6. Key Findings and Insights

### 6.1 About the target

1. **Davao's weekly series is complete and usable.**
   - 780 of 782 weeks have data, and the two missing weeks are known.
   - There are no duplicates and almost no zero-case weeks.
   - The median week has 61 cases.
2. **Cases move in multi-year cycles.**
   - Annual totals range from 1,121 (2020) to 13,387 (2012), about a 12-fold spread.
   - Large drops after high years have happened several times, and each was followed by a rebound: 2012 → 2015 (−84%), 2016 → 2017 (−68%), 2019 → 2020 (−73%). 2021–2022 then rose again (2,589 → 4,081).
   - The recent fall from 7,157 (2024) to 3,335 (2025) fits this pattern (City Government of Davao, 2026a).
3. **Seasonality is real but mild.**
   - Cases peak in July, with an average of 165 per week against 53 in March.
   - The Jun–Nov median is about 1.7 times the Dec–May median.
4. **The 2012 epidemic shapes the data.** It produced the six largest weeks and 37 of the 86 raw-scale outlier weeks. It falls in the early, training-side years, so test-period peaks (at most 245 in 2019) stay inside the training range.

### 6.2 About the features

5. **Past cases are the strongest signal.** Log-case autocorrelation is 0.77 at a 4-week lag and 0.61 at 8 weeks.
6. **Climate signals are weak and need lags.**
   - Rainfall leads cases by about 6–7 weeks, and humidity by about 4 weeks.
   - Most of the raw correlation is shared seasonality.
   - Beyond what the calendar explains, the independent signals are about |ρ| 0.10–0.15: humidity, extreme rainfall, the precipitation index, and a negative temperature effect.
7. **Many climate features are redundant**, for example solar and UV radiation (0.99) and mean temperature and heat index (0.95).
8. **Static features carry no information for this setup.** In a single-city model, hazard, land cover, buildings and facilities are the same in every week.

---

## 7. Implications and Next Steps

### 7.1 Feature selection

| Keep (candidate) | Lags to test | Reason |
|---|---|---|
| Lagged log cases | h … h+8 weeks (h = forecast horizon) | Strongest signal (ρ 0.61–0.77) |
| `pr_sum` or `pr_max_day` (pick one) | 4–10 weeks, plus rolling 4-week sums | Rainfall leads cases. Extreme rainfall survives the seasonal correction. |
| `rh` | 2–6 weeks | Strongest climate anomaly signal (0.15 at lag 4) |
| `tave` or `tmin` (pick one, drop `heat_index` and `tmax`) | 2–10 weeks | Weak negative anomaly effect. Collinear with the others. |
| `pnp` or `spi3` (pick one) | 4–8 weeks | Captures wetness over the month, not just one week |
| Week-of-year (sine and cosine) | none | Captures the seasonal cycle explicitly, so climate features are judged on what they add beyond it |
| `uv_rad` | drop | Duplicates `solar_rad` (ρ 0.99) |
| `ndvi` | hold back | Flat lag profile points to a trend. Check before using. |
| Static features | drop for the single-city model | Constant across weeks |

### 7.2 Modeling recommendations

1. **Target:** weekly cases at week t+h, with h chosen by the team (for example 2 or 4 weeks). Use a count objective (Poisson or Tweedie) or predict log(1+cases), because the counts are overdispersed and skewed.
2. **Validation:** walk-forward by year. For example, train through 2015 and test 2016, then train through 2016 and test 2017, and so on. Report 2020–2022 (COVID) separately.
3. **Baselines that must be beaten:**
   - **Persistence:** cases at week t+h equal cases at week t.
   - **Seasonal mean:** the average for that week of the year.
   - **Cases-only model:** the same model without climate features.

   The gap between the cases-only model and the model with climate is the measured value of climate.
4. **Models:** a regularized count GLM as the interpretable baseline, and gradient boosting (for example LightGBM with a Poisson objective) with SHAP for explanations. This is consistent with the methodology in the project context.
5. **Leakage control:** build every feature only from weeks up to t. Calculate week-of-year means and any outbreak thresholds from training folds only.
6. **Error metrics:** MAE and RMSE on counts, plus error during peak weeks (for example weeks above the training-fold 75th percentile), so that quiet years don't hide poor peak performance.
7. **Possible extensions:** weight barangays by population when averaging climate, add an ENSO index from outside the dataset, and compare against Cagayan de Oro dengue.
8. **Make the output usable for early warning:**
   - **Choose the horizon to fit the response.** The forecast horizon should match how long the city needs to organize clean-up and search-and-destroy drives. The EDA shows rainfall leading cases by about 6–7 weeks, so horizons of 2–8 weeks are realistic.
   - **Turn forecasts into alerts.** Compare each forecast with an alert level set from the training data, for example the training-period 75th percentile for that week of the year. That gives the city a simple "prepare" signal alongside the predicted count.
   - **Measure lead time.** Report how many weeks before each actual rise the forecast crossed the alert level. That shows how much preparation time the model gives in practice.

---

## 8. Conclusion and Limitations

Davao City's weekly dengue data shows that the city can't treat a low year as the end of the problem. Over 2008–2022, annual cases ranged from 1,121 to 13,387. Every major drop was followed by a rebound within one to three years. The recent fall from 7,157 cases in 2024 to 3,335 in 2025 matches that pattern. Cases follow a predictable seasonal rise: rainfall peaks in May and cases peak in July, a gap of about 6–7 weeks. That gap is enough time to prepare if the city knows a rise is coming.

The EDA shows that the data can support an early-warning forecast:
- The PIDSR series is complete apart from two known missing weeks, with no duplicates and very few zero weeks.
- Recent case counts are strongly related to cases weeks later.
- Climate contributes smaller but real signals once the seasonal cycle is removed: humidity about 4 weeks earlier, heavy-rain days about 6 weeks earlier, and a weak negative effect of temperature.

These findings shape the next step for *Amping*. The model should be a count-based regression on lagged cases and lagged climate. It should be validated year by year against simple baselines, and judged on whether it predicts rises early enough for the city to act. A forecast that does this would let Davao City and its barangay task forces schedule clean-up and search-and-destroy drives before cases climb, and prepare health facilities, instead of waiting until cases have risen for two weeks.

Limitations:

- **City-level label.** No within-city variation is available, and climate is averaged over 183 barangays with equal weights.
- **Reported cases.** Counts reflect PIDSR reporting, not true infections. 2020–2022 are affected by COVID-19.
- **Data ends in 2022.** The model can't be tested on the 2023–2026 swing.
- **Weak, mostly seasonal climate correlations.** Climate's added value over past cases may be small. That would still be a valid result.
- **Group tests are descriptive.** They aren't adjusted for multiple comparisons or for autocorrelation, so their p-values overstate certainty.

---

## 9. References

ASEAN BioDiaspora Virtual Center. (2026, August 5). *Media monitoring for infectious and emerging diseases in the ASEAN region*. ASEAN Centre for Public Health Emergencies and Emerging Diseases. https://asean-phe.org/asean/data-publications/abvc/download/media-monitoring-for-infectious-and-emerging-diseases-in-the-asean-region-5-august-2026-1785905389

Baharom, M., Ahmad, N., Hod, R., & Abdul Manaf, M. R. (2022). Dengue early warning system as outbreak prediction tool: A systematic review. *Risk Management and Healthcare Policy, 15*, 871–886. https://doi.org/10.2147/RMHP.S361106

Chen, Y., Li, N., Lourenço, J., Wang, L., Cazelles, B., Dong, L., Li, B., Liu, Y., Jit, M., Bosse, N. I., Abbott, S., Velayudhan, R., Wilder-Smith, A., Tian, H., Brady, O. J., & CMMID COVID-19 Working Group. (2022). Measuring the effects of COVID-19-related disruption on dengue transmission in southeast Asia and Latin America: A statistical modelling study. *The Lancet Infectious Diseases, 22*(5), 657–667. https://doi.org/10.1016/S1473-3099(22)00025-1

City Government of Davao. (2023). *Executive Order No. 25, Series of 2023: An order promulgating and adopting the implementing rules and regulations of City Ordinance No. 0401-20, Series of 2020, otherwise known as the Davao City Mosquito-Borne Diseases Prevention and Control Program*. https://davaocity.gov.ph/wp-content/uploads/2023/09/Signed_RCD-2023-90847_ASD092523-17-EO-25-23_compressed.pdf

City Government of Davao. (2026a, January 29). *Davao City 2025 dengue figure down vs 2024*. https://davaocity.gov.ph/health/davao-city-2025-dengue-figure-down-vs-2024/

City Government of Davao. (2026b, June 15). *DCHO report: Dengue drops 61.53%*. https://davaocity.gov.ph/health/dcho-report-dengue-drops-61-53/

Colón-González, F. J., Gibb, R., Khan, K., Watts, A., Lowe, R., & Brady, O. J. (2023). Projecting the future incidence and burden of dengue in Southeast Asia. *Nature Communications, 14*, Article 5439. https://doi.org/10.1038/s41467-023-41017-y

Dengue cases in Davao go up in first half of 2024. (2024, July 3). *GMA Regional TV*. https://www.gmanetwork.com/regionaltv/news/102718/dengue-cases-in-davao-go-up-in-first-half-of-2024/story/

Dengue cases surge by 3% as DOH flags 35 areas for heightened surveillance. (2026, December 6). *Daily Tribune*. https://tribune.net.ph/2026/12/06/dengue-cases-rise-by-3-doh-flags-35-areas-for-heightened-surveillance

Eligado, A. A., Hasegawa, T., Hattori, Y., & Nakamura, K. (2026). Advancing outbreak detection: Hybridizing machine learning with wavelets for weekly dengue case forecasting. *PLOS Neglected Tropical Diseases, 20*(7), Article e0014444. https://doi.org/10.1371/journal.pntd.0014444

Fang, L., Hu, W., & Pan, G. (2024). Meteorological factors cannot be ignored in machine learning-based methods for predicting dengue, a systematic review. *International Journal of Biometeorology, 68*(3), 401–410. https://doi.org/10.1007/s00484-023-02605-1

Hinay, A. A., Jr., Reyes, J. A. H., & Plaza, G. C. G. (2026). Temporal trends in dengue incidence and mortality across surveillance case classifications: A 13-year analysis from Davao City, Philippines. *Frontiers in Tropical Diseases, 7*, Article 1899788. https://doi.org/10.3389/fitd.2026.1899788

Leung, X. Y., Islam, R. M., Adhami, M., Ilic, D., McDonald, L., Palawaththa, S., Diug, B., Munshi, S. U., & Karim, M. N. (2023). A systematic review of dengue outbreak prediction models: Current scenario and future directions. *PLOS Neglected Tropical Diseases, 17*(2), Article e0010631. https://doi.org/10.1371/journal.pntd.0010631

Ombay, G. (2025, April 2). DOH expecting a big dengue outbreak in 2025. *GMA News Online*. https://www.gmanetwork.com/news/topstories/nation/941335/doh-expecting-a-big-dengue-outbreak-in-2025/story/

Seposo, X., Valenzuela, S., & Apostol, G. L. (2023). Socio-economic factors and its influence on the association between temperature and dengue incidence in 61 provinces of the Philippines, 2010?2019. *PLOS Neglected Tropical Diseases, 17*(10), Article e0011700. https://doi.org/10.1371/journal.pntd.0011700

Thinking Machines Data Science. (n.d.-a). *Project CCHAIN: Linking village-level data on climatic impact-drivers, socioeconomic vulnerability, and environmental conditions to health impacts across 12 Philippine cities*. https://thinkingmachines.github.io/project-cchain/

Thinking Machines Data Science. (n.d.-b). *project-cchain* [Computer software]. GitHub. https://github.com/thinkingmachines/project-cchain

Thinking Machines Data Science. (2024). *Project CCHAIN dataset: Open validated health, climate, environment, and socioeconomic data in 12 Philippine cities* (Version 4) [Data set]. Kaggle. https://doi.org/10.34740/kaggle/ds/4918229

Tian, Y., Xu, Y., Liang, Y., Zhou, Z., Susong, K. M., Chen, Y., Joshi, K., Campbell, A. M., Lim, A., Lin, Q., Ma, Z., Wei, Y., Yang, Y., Sun, C., Feng, J., He, Q., Wang, Z., Cazelles, B., Guo, Y., . . . Tian, H. (2025). Rising dengue risk with increasing El Niño–Southern Oscillation amplitude and teleconnections. *Nature Communications, 16*, Article 8629. https://doi.org/10.1038/s41467-025-63655-0

World Health Organization. (2024, October 3). *WHO launches global strategic plan to fight rising dengue and other Aedes-borne arboviral diseases* [News release]. https://www.who.int/news/item/03-10-2024-who-launches-global-strategic-plan-to-fight-rising-dengue-and-other-aedes-borne-arboviral-diseases

World Health Organization. (2025). Dengue: Global situation, surveillance and progress – 2024 update. *Weekly Epidemiological Record, 100*(52), 665–678. https://www.who.int/publications/i/item/who-wer10052-665-678

World Health Organization. (2026). Global dengue update. *Weekly Epidemiological Record, 101*(40), 285–289. https://www.who.int/publications/i/item/who-wer10140-285-289


---

## Appendix

### A. Reproducing the analysis

```powershell
# from the repository root
python eda/davao_dengue_eda.py
```

- **Inputs:** `datasets/*.csv`.
- **Outputs:**
  - `eda/outputs/results.json`: every number in this paper
  - `eda/outputs/summary_stats.csv`, `spearman_matrix.csv`, `lag_corr_raw.csv`, `lag_corr_anomaly.csv`
  - `eda/outputs/figures/*.png`
  - cached Parquet subsets in `data/processed/`
- **Run time:** the first run reads the large climate CSVs in chunks (about 1–2 minutes). Later runs use the Parquet cache.
- **Other cities or diseases:** change `city_pcode` and `disease_code` in `CONFIG` at the top of the script.
- **Packages:** pandas, numpy, scipy, matplotlib, seaborn, pyarrow.

### B. Figure index

| Figure | File |
|---|---|
| Weekly cases, 2008–2022 | `outputs/figures/01_weekly_cases.png` |
| Case distribution (raw and log) | `outputs/figures/02_case_distribution.png` |
| Annual cases | `outputs/figures/03_annual_cases.png` |
| Climate distributions | `outputs/figures/04_climate_distributions.png` |
| Cases by month | `outputs/figures/05_cases_by_month.png` |
| Spearman correlation matrix | `outputs/figures/06_spearman_matrix.png` |
| Lagged correlations (raw and anomaly) | `outputs/figures/07_lag_correlations.png` |
| Feature vs target scatter at best lag | `outputs/figures/08_feature_vs_target_scatter.png` |
| Seasonal profile: rainfall vs cases | `outputs/figures/09_seasonal_profile.png` |
| Group comparisons | `outputs/figures/10_group_comparisons.png` |

### C. Not yet examined

- **Air quality:** `climate_air_quality.csv`.
- **Downscaled climate:** `climate_atmosphere_downscaled.csv` could replace or check the standard temperature and rainfall values.
- **Other static tables:** hazards, land cover, buildings, points of interest and internet speed. These only matter for a multi-city or barangay-level model.

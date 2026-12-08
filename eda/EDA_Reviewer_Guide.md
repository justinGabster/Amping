# Reviewer Guide: *Amping* EDA

This guide explains `EDA_Davao_Dengue.md` section by section, for team members who will present or defend it. For each section it covers:

- **What it says:** the content in plain terms.
- **How it was made:** where the numbers came from and what the script (`eda/davao_dengue_eda.py`) did.
- **What it means:** why it matters for the planned model.

A glossary of the statistical terms is at the end, followed by questions a panel is likely to ask.

---

## The big picture first

The EDA answers one question: **is Davao City's dengue data good enough to build a model that forecasts cases weeks ahead, and what should that model look like?**

The whole analysis was produced by one Python script. In order, it:

1. reads the dataset's CSV files from `datasets/`
2. keeps only Davao City (code `PH112402000`) and dengue (code `A90-A91`)
3. checks the data for problems (missing values, duplicates, impossible values)
4. converts the daily barangay climate data into one weekly city-level series, so it matches the weekly dengue counts
5. computes the statistics and draws the figures
6. saves every number to `eda/outputs/results.json` and the figures to `eda/outputs/figures/`

Every number in the paper can be traced to `results.json`. If someone asks "where did this number come from?", the answer is that file, produced by that script.

---

## Abstract

**What it says:** a summary of the problem (Davao's cases swing up and down, and the city's response is reactive), the goal (forecast cases weeks ahead so the city can prepare), the data used, and the main findings.

**How it was made:** written last, from the findings in Sections 4–6.

**What it means:** this is the version of the study most people will read. The key message is that a low year doesn't mean dengue is gone, and that the data shows about 6–7 weeks between the rainfall peak and the case peak, which is time the city could use to prepare.

---

## 1. Introduction

### 1.1 Background and problem context

**What it says:** the argument for why the study matters, especially now that Davao's cases are falling.

The argument runs in this order:
1. Dengue hit record levels worldwide in 2024 (WHO, 2025).
2. The Philippines has big outbreaks every 3–5 years (Ombay, 2025).
3. Low years don't last. Zamboanga had a low 2025, then declared an epidemic in 2026.
4. Climate swings such as El Niño make outbreaks bigger (Tian et al., 2025).
5. Davao's own data shows the same pattern: big drops, then rebounds.
6. Davao already has task forces and the DOH "4S" strategy, but its trigger for action looks backward (cases must rise for two weeks first).
7. A forecast would let the city act before cases rise.
8. *Amping* differs from the dataset creators' Zamboanga model.

**How it was made:** from a web search of sources published from 2022 to 2026 (see Section 9). The Davao percentages (−84%, −68%, −73%) were computed from the dataset's annual totals.

**What it means:** this section answers the obvious objection, "Davao's cases are going down, so why study this?" The answer is that drops are part of the dengue cycle, and the next rise is when a warning matters.

### 1.2 Objectives and guiding questions

**What it says:** the general objective (build an early-warning forecasting model), five objectives for this EDA, and five questions the EDA answers.

**How it was made:** written to match what the analysis actually does. Each guiding question is answered somewhere later in the paper:

| Guiding question | Answered in |
|---|---|
| 1. How are cases distributed by year and season? | 4.1, 4.2 |
| 2. Is the series complete enough to model? | 3.1–3.4 |
| 3. Which climate variables move with cases, and how far ahead? | 5.2 |
| 4. How much of that is just shared rainy-season timing? | 5.2 (seasonal anomalies) |
| 5. Which features are redundant, and what model design fits? | 5.1, 7.1, 7.2 |

**What it means:** this EDA doesn't build the model. It prepares for it.

---

## 2. Dataset Description

### 2.1 Source and collection method

**What it says:** where each piece of data comes from.

- **Dengue cases:** the Department of Health's surveillance system (PIDSR). Hospitals and clinics report cases every week. The dataset gives one total per week for the whole city.
- **Climate:** gridded climate products (modeled values on a map grid, not weather station readings), which the dataset creators turned into daily values per barangay.
- **Population and nighttime lights:** satellite-based yearly values per barangay.
- **Linking:** `location.csv` lists which barangays belong to which city. That's how barangay climate is connected to city cases.

**What it means:** the target (cases) is only at city level, so everything else had to be brought to city level too.

### 2.2 Size, variables, and data dictionary

**What it says:** the size of each input table and a list of every column in the final analysis table.

**How it was made:**
- **Filtering:** each table was filtered to Davao's 183 barangays. The two largest climate files were read 1 million rows at a time so they wouldn't exhaust memory, and the filtered results were saved as Parquet files for quick reloading.
- **Analysis table:** the result has 782 rows (one per week) and 29 columns.

How each climate column was built:

| Step | What happened | Example |
|---|---|---|
| 1. Barangay → city | For each day, average the 183 barangay values | Davao's average temperature on 2012-07-16 |
| 2. Day → week | Group days into Monday-to-Sunday weeks, matching PIDSR weeks | |
| 3. Weekly summary | Temperature, humidity, wind, radiation: **average** of the 7 days | `tave` |
| | Rainfall: **total** of the 7 days | `pr_sum` (mm per week) |
| | Wettest day: **maximum** | `pr_max_day` |
| | Rainy days: **count** of days with at least 1 mm | `rain_days` |
| 4. Monthly indices | Drought indices (`spi3`, `spi6`, `pnp`, `pr_norm`) are monthly. Each week takes the value for the month its Monday falls in. | |
| 5. Yearly values | Population: sum over barangays. Night lights: average over barangays. Each week gets its year's value. | |

Derived columns:
- `log_cases` = log(1 + cases). This compresses big values so the epidemic weeks don't dominate.
- `incidence_100k` = cases ÷ population × 100,000. This adjusts for the city's growing population.
- `season`: Jun–Nov vs Dec–May.
- `period`: pre-COVID (2008–19) vs COVID (2020–22).

**What it means:** "climate in a given week" always means the city-wide average for that Monday-to-Sunday week. That's important when explaining any climate result.

### 2.3 Limitations

**What it says:** what the data can't do.

The main points to remember:
- **No within-city detail.** There's one case count for the whole city. We can't say which barangays drive outbreaks.
- **Equal weights.** Each barangay counts equally in the climate average, whether it's a dense urban barangay or a rural mountain one.
- **Ends in 2022.** The model can't be tested on 2023–2026.
- **Reported cases.** Counts depend on who seeks care and gets reported. COVID-19 lowered 2020–2022 counts.
- **Modeled climate.** The values are grid estimates, not station readings.

**What it means:** stating these openly protects the study. A panel will ask about them, and the answer is already in the paper.

---

## 3. Data Cleaning and Preprocessing

### 3.1 Missing values

**What it says:** what was missing and what we did about it.

| Finding | What we did | Why |
|---|---|---|
| 2 weeks missing from the dengue series (2012-12-31 and 2018-01-01) | Added them back as empty rows; didn't fill in a value | Lagged features need every week present. If a week is skipped, "4 weeks earlier" points to the wrong week. Filling a guess would add made-up data. |
| 712 missing vegetation (NDVI) values out of 1.3 million | Ignored when averaging | Too few to matter. No week ended up missing. |
| Population ends in 2020 | Copied the 2020 value into 2021–2022 | Population changes slowly. |
| Night lights start in 2012 | Left empty before 2012 | No data exists for those years. |

**How it was made:** the script counted missing values in every table, and compared the dengue dates against a full list of Mondays from 2008-01-07 to 2022-12-26 to find gaps.

**What it means:** the data is in very good shape. Only 2 of 782 weeks are missing.

### 3.2 Duplicates

**What it says:** no duplicate rows in the dengue or climate data.

**How it was made:** the script checked whether any (date, city, disease) or (barangay, date) combination appeared twice.

**What it means:** each week is counted once, so totals and averages are correct.

### 3.3 Outliers

**What it says:** some weeks have extremely high case counts. These were kept.

**How it was made:** the IQR rule (see glossary).
- On raw counts, anything above 179.5 cases is flagged, which gives 86 weeks, mostly in 2012.
- On log counts, only 15 weeks are flagged (above about 375 cases).

**What it means:**
- **The extreme weeks are real.** They're the 2010 and 2012 epidemics, not data errors. Removing them would remove the very events an early-warning model must catch.
- **The log scale handles them.** The drop from 86 to 15 flagged weeks shows that log(1 + cases) makes the extreme weeks much less extreme. That's why the paper recommends a log or count-based target instead of deleting outliers.
- **Climate values passed a sanity check.** None fell outside physically possible ranges (for example humidity between 0 and 100%).

### 3.4 Type and format corrections

**What it says:** dates were converted from text to real dates, and all tables were aligned to Monday-start weeks.

**What it means:** routine, but necessary so the weeks in every table line up.

---

## 4. Univariate Analysis

"Univariate" means looking at one variable at a time.

### 4.1 Numerical variables

**What it says:** summary statistics (mean, spread, minimum, median, 95th percentile, maximum, skew) for cases and each climate variable, plus a table of annual totals.

**How it was made:** the pandas `describe()` function plus a skewness calculation, run on the 782-week table. Annual totals are sums of weekly cases per year. Figures 01–04 are a time plot, histograms and a bar chart.

**What it means:**
- **Cases are right-skewed (skew 2.53).** Most weeks are moderate (median 61), but a few are very high (max 522). The mean (85) is pulled above the median by those spikes.
- **The spread is far larger than a simple count model expects.** The variance is about 78 times the mean. A plain Poisson model assumes they're equal, so we need a model that allows extra spread (negative binomial or Tweedie) or a log target.
- **Zero weeks are almost absent**, so no special zero handling is needed.
- **Temperature barely changes week to week** (standard deviation 0.5–1 °C). It can't explain big swings in cases on its own.
- **Rainfall varies the most** (0 to 172 mm per week), so it has the most room to matter.
- **Annual totals swing about 12-fold** (1,121 in 2020 to 13,387 in 2012). This table supports the "drops followed by rebounds" argument in the introduction.

### 4.2 Categorical variables

**What it says:** counts of the category columns.

**How it was made:** value counts.

**What it means:**
- **All rows are weekly and from one source** (PIDSR-DOH), so there are no mixed sources to reconcile.
- **Cases by month:** the monthly table shows the seasonal shape, lowest in March (about 53 per week) and highest in July (about 165). Figure 05 shows it as box plots.

---

## 5. Bivariate and Multivariate Analysis

"Bivariate" means looking at two variables together. Most of this section is about how climate relates to cases.

### 5.1 Correlation analysis

**What it says:** which climate variables carry the same information, and how strongly cases relate to their own past.

**How it was made:**
- **Feature–feature correlations:** Spearman correlation between every pair of climate variables in the same week (Figure 06). Pairs at 0.7 or above are listed.
- **Autocorrelation:** the correlation of log cases with log cases 1, 2, 4, 8, 13, 26 and 52 weeks earlier.

**What it means:**
- **Redundant pairs.** Solar and UV radiation (0.99), and average temperature and heat index (0.95), are almost the same variable. Putting both in a model adds nothing and makes it harder to interpret. Keep one of each pair.
- **Past cases are powerful.** The correlation with cases 4 weeks earlier is 0.77, and still 0.61 at 8 weeks. Any model must be compared against "just use past cases" to show what climate adds.
- **Last year says little.** The correlation with cases 52 weeks earlier is only 0.27, so last year's level doesn't predict this year's.

### 5.2 Feature vs. target relationships

This is the most important section, and the one most likely to get questions.

**What it says:** how strongly each climate variable relates to cases some weeks later, and how much of that link is real once the rainy season is accounted for.

**How it was made:**
1. **Lagging.** For each climate variable and each lag L from 0 to 16 weeks, the script paired climate in week t−L with log cases in week t and computed the Spearman correlation. Lag 4 means "rain four weeks ago vs cases this week".
2. **Two versions** (Figure 07):
   - **Raw:** the series as they are.
   - **Seasonal anomaly:** the script subtracted each variable's average for that week of the year from every value, for both climate and cases. What remains is "wetter or drier than usual for this time of year" and "more or fewer cases than usual for this time of year". Correlating those removes the effect of the calendar.
3. **Best lag:** for each variable, the lag with the strongest correlation was reported.

**Why the anomaly version matters:** rain and dengue both follow the calendar. Any two things that rise in the same season will look correlated even if one doesn't cause the other. The anomaly version asks a stricter question: in a year when rain was unusually high for that time of year, were cases unusually high a few weeks later? That's the signal a forecast can use beyond "it's July, so cases are high".

**What it means:**
- **All links are weak.** No variable passes |ρ| = 0.35.
- **Rain leads cases by about 6–7 weeks.** Raw rainfall correlation peaks at a lag of 6–7 weeks. Figure 09 shows it directly: rain peaks in May and cases peak in July. This matches the biology: mosquitoes breed in water, the virus incubates in the mosquito and then in the person, and the person is reported.
- **Much of that drops out after the seasonal correction.** Rainfall falls from 0.20 to 0.08. Most of the raw link was shared seasonality.
- **What survives** (about 0.10–0.15):
  - humidity 4 weeks earlier
  - heavy-rain days 6 weeks earlier
  - the precipitation index 6 weeks earlier
  - a small negative temperature effect. Unusually warm weeks come before slightly fewer cases, which fits Seposo et al. (2023): nationally, dengue risk peaks at about 27.5 ?C, and Davao's weekly mean (about 26.5 ?C) sits near that peak.
- **NDVI is flagged.** Its correlation is about the same at every lag. A real cause-and-effect link would peak at a specific delay, so a flat line suggests NDVI and cases both drift over the years. It's held back until checked.

**How to say it in one sentence:** climate adds a small, delayed signal beyond the season, and past cases carry most of the information.

### 5.3 Group comparisons

**What it says:** tests of whether cases (or climate) differ between groups.

**How it was made:**

| Comparison | Groups | Test | Result |
|---|---|---|---|
| Season | Jun–Nov vs Dec–May weeks | Mann–Whitney U | median 78 vs 47, p < 0.001 |
| COVID | 2008–19 vs 2020–22 weeks | Mann–Whitney U | median 65 vs 41.5, p < 0.001 |
| Rain 4 weeks earlier | Weeks split into dry, normal, wet thirds by rain 4 weeks before. Compared on case anomalies. | Kruskal–Wallis | wet thirds had slightly more cases than usual, p = 0.037 |
| High vs low years | The 5 highest-case years vs the 5 lowest. Compared on their January–June climate. | Mann–Whitney U | only `spi3` differed (high years were drier), p = 0.025 |

**What it means:**
- **The rainy season clearly has more cases.** This confirms the seasonal pattern statistically.
- **COVID years are clearly lower**, so 2020–2022 must be reported separately in the model results.
- **Wetter-than-usual weeks come before slightly more cases.** This is a small but significant effect that agrees with 5.2.
- **High years followed drier first halves.** This is only a hypothesis. Several high years (2010, 2016) followed El Niño events, which bring dry conditions, so an ENSO index would be worth adding later.
- **Population and night lights don't explain outbreaks.** Population rose every year while cases went up and down.

**Caution:** these tests treat weeks as independent, but neighboring weeks are similar (autocorrelation), so the p-values are overconfident. The paper says this in its limitations. The tests describe patterns; they don't prove effects.

---

## 6. Key Findings and Insights

**What it says:** the eight main takeaways, in two groups: about the target (cases) and about the features (climate and others).

**How it was made:** summarized from Sections 3–5.

**What it means:** this is the list to memorize. In short:
1. The data is complete and clean.
2. Cases move in multi-year cycles, with drops followed by rebounds.
3. Seasonality is real but mild (July peak).
4. The 2012 epidemic is the biggest event and falls in the early (training) years, which is good for modeling.
5. Past cases are the strongest signal.
6. Climate signals are weak and delayed; humidity and heavy rain survive the seasonal check.
7. Several climate variables are duplicates.
8. Static features are useless in a one-city model.

On point 4: when the model is tested on later years, those years' peaks (at most 245 in 2019) are smaller than peaks it has already seen in training. Tree-based models can't predict values above what they saw in training, so this avoids a problem that cities like Iloilo would have.

---

## 7. Implications and Next Steps

### 7.1 Feature selection

**What it says:** which variables to keep, which lags to try, and which to drop.

**How it was made:** each decision follows from a finding:
- **Keep:** variables with a signal that survives the seasonal check.
- **Pick one of each redundant pair:** from 5.1.
- **Add week-of-year:** as sine and cosine terms, so the model knows the season directly and climate has to add something beyond it.
- **Hold back NDVI:** because of its flat lag profile.
- **Drop static features:** they're the same in every week.

**What it means:** it's a starting feature list, chosen for reasons the data supports, not a final one.

### 7.2 Modeling recommendations

**What it says:** how to build and test the model.

The reasons behind each recommendation:

| Recommendation | Why |
|---|---|
| Predict cases h weeks ahead | The point is early warning. The forecast must be available before the week happens. |
| Count objective or log target | Cases are skewed and overdispersed (4.1). |
| Walk-forward validation by year | Train on the past, test on the next year, repeat. A random split would let the model see the future. |
| Report 2020–22 separately | COVID distorted those years (5.3). |
| Beat three baselines | With 0.77 autocorrelation, "same as before" is already decent. The model has to beat it to be useful. |
| Leakage control | Every feature must use only data up to week t. Otherwise test scores look better than real use. |
| Measure peak-week error and warning lead time | Average error can look fine while the model misses outbreaks, which are what the city cares about. |

**What it means:** this section is the bridge to the modeling phase. The last item, alerts and lead time, ties the model back to the purpose: telling the city when to prepare clean-up drives.

---

## 8. Conclusion and Limitations

**What it says:** the data can support an early-warning forecast. The case peak comes about 6–7 weeks after the rainfall peak, which gives the city time to act. Past cases drive the forecast and climate adds a smaller signal. The section ends with the limitations.

**What it means:** the conclusion promises only what the data showed. It doesn't claim climate drives dengue in Davao, which is why the title says "Data-Driven".

---

## 9. References

**What it says:** every source cited in the text, in APA 7 format, sorted alphabetically.

**How it was made:** each source was found through web search and checked on PubMed or the publisher's page for authors, volume, pages and DOI.

**Before submission:** the two City Government of Davao 2026 entries need their own page URLs.

---

## Appendix

- **A. Reproducing the analysis:** how to rerun the script. Changing the city or disease code at the top of the script reruns the whole EDA for another combination.
- **B. Figure index:** what each figure file shows.
- **C. Not yet examined:** tables we didn't use (air quality, downscaled climate, static tables), so nobody assumes they were checked.

---

## Glossary

| Term | Plain meaning | Where it's used |
|---|---|---|
| **PIDSR** | Philippine Integrated Disease Surveillance and Response, the DOH system that collects weekly reports of notifiable diseases | 2.1 |
| **Barangay / city level** | Village-level vs whole-city data. Our cases are city level only. | 2.3 |
| **Lag** | A time delay. "Rain at lag 6" means rain six weeks before the case week. | 5.2 |
| **Forecast horizon (h)** | How many weeks ahead the model predicts | 7.2 |
| **log(1 + cases)** | A transform that shrinks large values. The "+1" avoids taking the log of zero. 10 becomes 2.4 and 500 becomes 6.2. | 3.3, 4.1 |
| **Skew** | How lopsided a distribution is. Positive skew means a long tail of high values. | 4.1 |
| **Overdispersion** | When counts vary much more than a simple Poisson model expects (variance much larger than the mean). Ours is about 78 times. | 4.1 |
| **Incidence per 100,000** | Cases per 100,000 people, so years with different populations can be compared | 2.2 |
| **IQR rule** | IQR is the range of the middle 50% of values (Q3 − Q1). Values above Q3 + 1.5 × IQR are flagged as outliers. | 3.3 |
| **Spearman correlation (ρ)** | A correlation based on ranks, from −1 to +1. It handles skewed data and curved relationships better than the usual (Pearson) correlation. 0 means no relationship; 0.1–0.3 is weak. | 5.1, 5.2 |
| **Autocorrelation** | How much a series is correlated with its own past values | 5.1 |
| **Seasonal anomaly** | A value minus its usual value for that week of the year. It shows whether a week was unusual for its season. | 5.2 |
| **Collinearity** | Two features carrying nearly the same information | 5.1, 7.1 |
| **Mann–Whitney U test** | Tests whether two groups differ, using ranks. It doesn't assume a normal distribution. | 5.3 |
| **Kruskal–Wallis test** | The same idea as Mann–Whitney, for three or more groups | 5.3 |
| **p-value** | The chance of seeing a difference this large if there were really none. Below 0.05 is usually called significant. | 5.3 |
| **Tercile** | One of three equal-sized groups (bottom, middle, top third) | 5.3 |
| **Baseline** | A simple forecast a real model must beat, such as "same as last week" | 7.2 |
| **Walk-forward validation** | Train on years up to Y, test on year Y+1, then move forward a year and repeat | 7.2 |
| **Leakage** | When a model accidentally uses information it wouldn't have at prediction time, making it look better than it is | 7.2 |
| **ENSO / El Niño** | A Pacific Ocean climate cycle that shifts rainfall and temperature across Asia. El Niño years tend to be drier in the Philippines. | 1.1, 5.3 |
| **NDVI** | Normalized Difference Vegetation Index, a satellite measure of how green the land is (0 to 1) | 5.2 |
| **SPI3 / SPI6** | Standardized Precipitation Index over 3 or 6 months. Negative means drier than normal. | 5.3 |

---

## Likely panel questions

**"Davao's cases are going down. Why build this?"**
Drops are part of the dengue cycle. In our data, Davao fell 84% from 2012 to 2015, 68% from 2016 to 2017 and 73% from 2019 to 2020, and rebounded each time. Zamboanga had a low 2025 and declared an epidemic in 2026. The forecast matters most in the years before the next rise.

**"How is this different from the dataset creators' model?"**
Theirs classifies whether the current week in Zamboanga is an outbreak, using same-week weather. Ours predicts the number of cases in Davao several weeks ahead, using only past data, so the city can act before a rise.

**"Climate correlations are only around 0.1–0.2. Is climate even useful?"**
That's why the title says "Data-Driven", not "Climate-Driven". Past cases carry most of the information. Climate adds a small, delayed signal beyond the season, mainly humidity and heavy rain. The model will measure that added value by comparing against a cases-only version. If climate adds little, that's still a valid result.

**"Why didn't you remove the outliers?"**
They're real epidemic weeks, not errors, and they're what an early-warning model most needs to learn. Their influence is handled with a log or count-based target instead.

**"Why remove seasonality before correlating?"**
Rain and dengue both peak in the rainy season, so they'd look related even with no real link. Removing the usual seasonal values tests whether unusual rain leads to unusual case counts.

**"Why not split the data randomly for training and testing?"**
Neighboring weeks are very similar. A random split would let the model learn from weeks right next to the ones it's tested on, including future weeks. Walk-forward testing mimics real use: predict the future from the past only.

**"Why city level and not barangay level?"**
The dataset has no barangay-level dengue counts for Davao. It's stated as a limitation.

**"What about 2023 to 2026?"**
The dataset ends in 2022. Testing on later years would need weekly data from the City Health Office. It's listed as a limitation and as future work.

**"Your p-values are very small. Are the effects strong?"**
Small p-values with 780 weeks can come from small effects. The tests also assume weeks are independent, which they aren't. The size of the effect matters more, and the paper treats these tests as descriptive.

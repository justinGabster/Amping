# Colab code-placement guide for the new `EDA_Davao_Dengue.pdf`

## Read this before inserting code

The new PDF is a **15-page forecasting paper**, not only the earlier EDA. It contains six figures:

1. CRISP-DM pipeline
2. STL decomposition
3. Lagged climate-case correlations
4. Four-week-ahead forecasts
5. Hyperparameter sensitivity
6. Negative-binomial coefficients and LightGBM SHAP importance

The repository does **not contain the original modeling code** that created Figures 2–6 and Tables 2–4. The file `notebooks/amping_reproduction.ipynb` is a reconstruction made from the Methods text. Its first cell explicitly says this. Do not call its modeling code the “original code.” Use this wording instead:

> The following listing is an abridged excerpt from the authors’ Colab reproduction notebook.

Before the paper is submitted or defended, run the notebook from top to bottom and reconcile every item marked `MISMATCH`, `ASSUMPTION`, or `CODE NOT FOUND`.

### Issues that must be resolved

- Section 3.2 reports **442** lagged correlations, but the available variable list has 15 variables × 17 lags = **255**, not 442.
- The paper says no single climate correlation survives the autocorrelation and multiple-testing corrections, but later says several variables are significant beyond past cases and season. These can both be true only if the second result comes from a separate model-based test. The paper currently does not define that test. The notebook reconstructs it as negative-binomial likelihood-ratio tests.
- The exact STL settings are absent from the paper. The notebook uses `period=52, robust=True` because that reproduces the reported 0.60 and 0.43 strengths.
- Figure 5 does not state which LightGBM feature set or `min_child_samples` value was used. The notebook assumes cases-only features and `min_child_samples=10`.
- Figure 6 does not say whether SHAP refers to LightGBM with climate or without climate. The notebook assumes LightGBM with climate.
- The alert detection window, sensitivity/PPV unit, false-alarm counting, and exact implementation of the current two-week rule are not fully defined. The notebook reconstructs them.

These are methodology issues, not formatting issues. Adding code listings will make them more visible to a panel, so they should be settled first.

---

## Recommended paper format

Do not paste whole Colab cells into the 15-page body. Use short, readable excerpts and put the complete notebook link in **Data and code availability**. In the paper:

1. Introduce the listing in the paragraph before it: “Code Snippet 2 shows the robust STL decomposition used to separate trend and seasonality.”
2. Paste the code as editable text, not a screenshot.
3. Use Consolas or Courier New, 8–9 pt, single spacing, with a light gray background or thin border.
4. Put the caption **below** the code.
5. Keep the figure caption below the figure as it is now.
6. Refer to both objects in the discussion, for example: “Code Snippet 2 produced the decomposition shown in Figure 2.”

“Listing 1” is the normal academic label, but use “Code Snippet 1” if that is the instructor’s required term.

---

# Placement map

| Code snippet | Put it in | Exact position | Supports |
|---|---|---|---|
| Optional A | 3.1 Research Design | After Figure 1, only if the instructor requires code for every figure | Figure 1, conceptual workflow |
| 1 | 3.2 Data Understanding | After the Source and license paragraph, before “Exploration” | Data filtering, completeness and duplicates |
| 2 | 3.2 Data Understanding | Immediately before Figure 2 | Figure 2, STL decomposition |
| 3 | 3.2 Data Understanding | Immediately before Figure 3 | Figure 3, anomaly lag correlations and corrected band |
| 4 | 3.3 Data Preparation | After the Feature engineering bullet | Forecast target and lagged features |
| 5 | 3.4 Modelling | After the nested tuning paragraph, before Table 2 | Walk-forward split and tuning |
| 6 | 4.1 Results | Immediately before Figure 4 | Figure 4, observed vs forecast cases |
| 7 | 4.2 Analysis | Immediately before Figure 5 | Figure 5, sensitivity analysis |
| 8 | 4.2 Analysis | Immediately before Figure 6 | Figure 6, coefficients and SHAP |
| 9 | 4.3 Real-World Application | After the alert definition and before Table 4 | Alert levels, episodes and lead time |

---

# Code snippets and captions

The snippets below assume the setup and data-loading cells of `notebooks/amping_reproduction.ipynb` have already run. They are deliberately abridged for the paper. The full functions and tuning loops belong in the Colab notebook or an appendix.

## Optional A — Figure 1: CRISP-DM workflow

**Recommendation:** do not add code for Figure 1. It is a conceptual process diagram, not a data-generated result. If the instructor insists on code for every figure, use pseudocode rather than implying that it performed the analysis by itself:

```python
# CRISP-DM workflow used by the study
business_question = define_early_warning_problem(horizon=4)
data = understand_cchain_data(city="Davao City", disease="dengue")
weekly = prepare_weekly_features(data, leakage_control=True)
models = tune_negbin_and_lightgbm(weekly, validation="walk-forward")
results = evaluate_forecasts_and_alerts(models)
deployment_plan = define_monitoring_and_retraining(results)
```

**Caption below the listing:**

> **Code Snippet A: High-level CRISP-DM workflow used to organize the dengue forecasting study.** The listing summarizes the six study phases; the executable implementations appear in the succeeding Colab sections.

---

## Code Snippet 1 — Data filtering, completeness and duplicates

**Placement:** Section 3.2, after the Source and license paragraph and before the Exploration paragraph.

```python
pidsr = pd.read_csv(DATA_DIR / "disease_pidsr_totals.csv",
                    parse_dates=["date"])

dengue = (pidsr
    .query("adm3_pcode == 'PH112402000' and "
           "disease_icd10_code == 'A90-A91'")
    .sort_values("date"))

expected = pd.date_range(dengue.date.min(), dengue.date.max(),
                         freq="W-MON")
missing = expected.difference(dengue.date)
duplicates = dengue.duplicated(
    ["date", "adm3_pcode", "disease_icd10_code"]
).sum()

print(f"Present: {len(dengue)}/{len(expected)} weeks")
print("Missing weeks:", missing.date.tolist())
print("Duplicate records:", duplicates)
```

**Caption below the listing:**

> **Code Snippet 1: Filtering and validating the weekly Davao City dengue series.** The PIDSR table was restricted to Davao City and ICD-10 A90–A91, aligned to a complete Monday-start calendar, and checked for missing and duplicate records.

**Sentence to add after the caption:**

> The check returned 780 of 782 weeks (99.7%), two missing year-boundary weeks, and no duplicate records.

---

## Code Snippet 2 — STL decomposition for Figure 2

**Placement:** Section 3.2, immediately before Figure 2.

```python
from statsmodels.tsa.seasonal import STL

log_cases = np.log1p(weekly["cases"].interpolate("linear"))
stl = STL(log_cases, period=52, robust=True).fit()

fig, axes = plt.subplots(4, 1, figsize=(12, 8), sharex=True)
parts = [log_cases, stl.trend, stl.seasonal, stl.resid]
labels = ["log(1 + cases)", "trend", "seasonal", "remainder"]

for ax, values, label in zip(axes, parts, labels):
    ax.plot(values.index, values, linewidth=0.9)
    ax.set_ylabel(label)

fig.tight_layout()
plt.show()
```

**Caption below the listing:**

> **Code Snippet 2: Robust STL decomposition of weekly log dengue cases.** The log-transformed series was decomposed with a 52-week seasonal period into observed, trend, seasonal, and remainder components, producing Figure 2.

**Required method clarification:** add `period = 52` and `robust = True` to Section 3.2 if this is the setting the team adopts. Do not choose it only because it matches the reported strengths; confirm it by rerunning the analysis.

---

## Code Snippet 3 — Lagged climate correlations for Figure 3

**Placement:** Section 3.2, immediately before Figure 3.

This is an abridged excerpt. The full `bartlett_test()` helper must remain in the Colab notebook.

```python
def seasonal_anomaly(series):
    weekly_mean = series.groupby(weekly["weekofyear"]).transform("mean")
    return series - weekly_mean

case_anomaly = seasonal_anomaly(weekly["log_cases"])
rows = []

for variable in CLIMATE_VARS:
    climate_anomaly = seasonal_anomaly(weekly[variable])
    for lag in range(17):
        pair = pd.concat(
            [climate_anomaly.shift(lag), case_anomaly], axis=1
        ).dropna()
        rho, p_naive, n_eff, p_corrected = bartlett_test(
            pair.iloc[:, 0].to_numpy(), pair.iloc[:, 1].to_numpy()
        )
        rows.append([variable, lag, rho, n_eff, p_corrected])

lag_tests = pd.DataFrame(
    rows, columns=["variable", "lag", "rho", "n_eff", "p"]
)
lag_tests["q"] = stats.false_discovery_control(
    lag_tests["p"], method="bh"
)
```

Use this short plotting excerpt directly after it if space permits:

```python
for variable in FIG3_VARS:
    values = lag_tests.query("variable == @variable")
    plt.plot(values.lag, values.rho, marker="o", ms=3,
             label=variable)

humidity = lag_tests.query("variable == 'rh'")
band = 1.96 / np.sqrt(humidity.n_eff - 2)
plt.fill_between(humidity.lag, -band, band,
                 color="gray", alpha=0.2)
plt.axhline(0, color="black", linewidth=0.6)
plt.xlabel("Climate lag (weeks)")
plt.ylabel("Spearman rho of seasonal anomalies")
plt.legend(ncol=3, fontsize=8)
plt.show()
```

**Caption below the listing:**

> **Code Snippet 3: Computing autocorrelation-adjusted lagged climate–case correlations.** Seasonal anomalies were correlated at lags 0–16 weeks, effective sample sizes adjusted for serial dependence, and p-values controlled using the Benjamini–Hochberg procedure before plotting Figure 3.

**Do not insert this until the 442-versus-255 discrepancy is fixed.** The caption must state the final number of variables and tests actually run.

---

## Code Snippet 4 — Four-week forecast features

**Placement:** Section 3.3, immediately after the Feature engineering bullet.

```python
HORIZON = 4
F = pd.DataFrame(index=weekly.index)

# Forecast target: cases four weeks after the information date t
F["target"] = weekly["cases"].shift(-HORIZON)
F["target_week"] = weekly.index + pd.Timedelta(weeks=HORIZON)

# Case history available at t
log_cases = np.log1p(weekly["cases"].interpolate("linear"))
for lag in range(4):
    F[f"logc_l{lag}"] = log_cases.shift(lag)
F["logc_mean4"] = F[[f"logc_l{k}" for k in range(4)]].mean(axis=1)
F["logc_l52"] = log_cases.shift(52 - HORIZON)

# Climate summaries available at t
F["rh_m4"] = weekly["rh"].rolling(4).mean()
F["tmax_m4"] = weekly["tmax"].rolling(4).mean()
F["rain_m4"] = weekly["pr_max_day"].rolling(4).mean()
F["raindays_m4"] = weekly["rain_days"].rolling(4).mean()
F["solar_m4"] = weekly["solar_rad"].rolling(4).mean()
```

**Caption below the listing:**

> **Code Snippet 4: Leakage-controlled feature engineering for a four-week forecast.** Each row uses only information available by week t, while the target is the dengue count in week t + 4.

**Important correction to discuss:** interpolation at week t may use week t + 1 and therefore leak future information. The reconstruction notebook carries the last observation forward for `logc_l0` and uses interpolation only for historical lag features. Keep that stricter implementation in the full Colab and explain it in Section 3.3.

---

## Code Snippet 5 — Walk-forward split and inner tuning

**Placement:** Section 3.4, after the paragraph explaining inner time-series tuning and before Table 2.

```python
def temporal_split(frame, test_year):
    train = frame[frame["target_year"] < test_year]
    test = frame[frame["target_year"] == test_year]
    return train, test

outer_predictions = []
for test_year in range(2015, 2020):
    train, test = temporal_split(data, test_year)

    # Tune only on the final three years inside the training period
    best_params = tune(
        train,
        model_kind="negbin",
        features=FEATS_CLIM,
        validation_years=range(test_year - 3, test_year)
    )
    forecast, fitted = fit_predict(
        "negbin", train, test, FEATS_CLIM, best_params
    )
    outer_predictions.append(
        pd.DataFrame({"target_week": test.target_week,
                      "observed": test.target,
                      "forecast": forecast})
    )
```

**Caption below the listing:**

> **Code Snippet 5: Nested walk-forward validation.** Each test year was forecast from earlier years only, while hyperparameters were selected on the final three years within the corresponding training period.

Use the actual function signatures from the completed Colab. The excerpt above communicates the logic; it is not a replacement for the full tuning functions.

---

## Code Snippet 6 — Forecast plot for Figure 4

**Placement:** Section 4.1, immediately before Figure 4.

```python
models_to_show = ["Persistence", "NegBin + climate",
                  "LightGBM cases"]
fig, axes = plt.subplots(2, 1, figsize=(13, 8))

panels = [
    (main, "Walk-forward test years 2015–2019"),
    (late, "Trained on 2008–2020; tested on 2021–2022")
]

for ax, subset, title in panels:
    observed = (subset.drop_duplicates("target_week")
                .set_index("target_week").obs.sort_index())
    ax.plot(observed.index, observed, color="black",
            linewidth=1.5, label="observed")

    for model in models_to_show:
        forecast = (subset[subset.model == model]
                    .set_index("target_week").pred.sort_index())
        ax.plot(forecast.index, forecast, linewidth=1, label=model)

    interval = (subset[subset.model == "NegBin + climate"]
                .set_index("target_week").sort_index())
    ax.fill_between(interval.index, interval.lo, interval.hi,
                    alpha=0.15, label="80% prediction interval")
    ax.set(title=title, ylabel="cases per week")
    ax.legend(fontsize=8)

fig.tight_layout()
plt.show()
```

**Caption below the listing:**

> **Code Snippet 6: Plotting observed and four-week-ahead forecast cases.** Walk-forward predictions for 2015–2019 and the separate 2021–2022 test were aligned by target week, with the negative-binomial 80% prediction interval shown as a shaded band.

---

## Code Snippet 7 — Sensitivity analysis for Figure 5

**Placement:** Section 4.2, immediately before Figure 5.

```python
lgb_sensitivity = pd.DataFrame({
    lr: {
        leaves: fixed_walk_forward_mae(
            "lgb", FEATS_CASES,
            {"num_leaves": leaves, "learning_rate": lr,
             "n_estimators": 400, "min_child_samples": 10}
        )
        for leaves in [3, 7, 15]
    }
    for lr in [0.01, 0.03, 0.10]
})

negbin_sensitivity = pd.Series({
    penalty: fixed_walk_forward_mae(
        "negbin", FEATS_CLIM, {"penalty": penalty}
    )
    for penalty in [0, 0.1, 0.5, 1, 2, 5]
})

fig, axes = plt.subplots(1, 2, figsize=(12, 4))
for leaves in lgb_sensitivity.index:
    axes[0].plot(lgb_sensitivity.columns,
                 lgb_sensitivity.loc[leaves], marker="o",
                 label=f"{leaves} leaves")
axes[1].plot(negbin_sensitivity.index,
             negbin_sensitivity.values, marker="o")
plt.show()
```

**Caption below the listing:**

> **Code Snippet 7: Sensitivity of walk-forward MAE to key hyperparameters.** LightGBM learning rates and leaf counts and negative-binomial L1 penalties were varied while retaining the same temporal evaluation design, producing Figure 5.

**Required clarification:** state in the paper that this Figure 5 analysis used LightGBM cases-only features, 400 estimators, and `min_child_samples = 10`, if those are the final adopted settings.

---

## Code Snippet 8 — Coefficients and SHAP for Figure 6

**Placement:** Section 4.2, immediately before Figure 6.

```python
negbin_2019 = fitted_models[("2019", "NegBin + climate")]
coefficients = pd.Series(
    negbin_2019["beta"][1:], index=negbin_2019["features"]
)

_, test_2019 = split(data, [2019])
features = MODELS["LightGBM + climate"][1]
contributions = fitted_models[
    ("2019", "LightGBM + climate")
].predict(test_2019[features], pred_contrib=True)[:, :-1]
mean_abs_shap = pd.Series(
    np.abs(contributions).mean(axis=0), index=features
)

fig, axes = plt.subplots(1, 2, figsize=(12, 5))
coefficients.sort_values().plot.barh(ax=axes[0])
mean_abs_shap.sort_values().plot.barh(ax=axes[1])
axes[0].set_title("Standardised NegBin coefficients")
axes[1].set_title("LightGBM mean absolute SHAP")
fig.tight_layout()
plt.show()
```

**Caption below the listing:**

> **Code Snippet 8: Extracting model drivers for the 2019 fold.** Standardized negative-binomial coefficients and mean absolute LightGBM SHAP contributions were calculated for the same held-out year and plotted in Figure 6.

**Required clarification:** say explicitly whether Figure 6 uses LightGBM with climate. Also note that `pred_contrib=True` returns LightGBM’s SHAP-style feature contributions; the final bias column is intentionally removed with `[:, :-1]`.

---

## Code Snippet 9 — Alert evaluation for Table 4

**Placement:** Section 4.3, after the paragraph that defines the alert level and before Table 4.

```python
def alert_level(training):
    return training.groupby("target_woy")["target"].quantile(0.75)

alert_rows = []
for test_year in range(2015, 2020):
    train, test = split(data, [test_year])
    level = alert_level(train)

    fold = predictions.query("period == @test_year")
    fold = fold.assign(
        threshold=fold.target_woy.map(level),
        alert=lambda d: d.pred > d.threshold,
        observed_high=lambda d: d.obs > d.threshold
    )
    alert_rows.append(fold)

alerts = pd.concat(alert_rows).sort_values("target_week")
```

The full Colab should then identify runs of at least two high weeks, match model alerts to each rise episode, and calculate the first issue date, lead time, sensitivity, PPV, and false alarms per year.

**Caption below the listing:**

> **Code Snippet 9: Creating fold-specific forecast alerts.** For each walk-forward fold, the 75th-percentile threshold was estimated from training years only and applied to forecasts for the held-out year.

**Do not claim Table 4 is reproduced until the team defines and verifies:**

- the look-back/detection window around each episode;
- whether sensitivity and PPV are week-level or episode-level;
- whether consecutive false-alert weeks count once or separately;
- exactly how the current two-week rule is calculated;
- whether a forecast issued at week `w − 4` counts lead time from its issue week or its target week.

---

# Suggested transition text for the paper

Use short transitions so that listings do not appear without context.

### Before Code Snippet 1

> The weekly label was first filtered and checked against a complete Monday-start calendar. Code Snippet 1 shows the data-quality checks used before exploration.

### Before Code Snippet 2

> To separate multi-year movement from within-year seasonality, the log-transformed case series was decomposed with robust STL (Code Snippet 2).

### Before Code Snippet 3

> Seasonal anomalies were then correlated across lags while accounting for serial dependence and multiple comparisons (Code Snippet 3).

### Before Code Snippet 4

> The forecast table was constructed so that every predictor was available by the information date t, while the label belonged to t + 4 (Code Snippet 4).

### Before Code Snippet 5

> Model selection was nested inside each expanding training window to prevent future test years from influencing hyperparameters (Code Snippet 5).

### Before Figures 4–6

> The plotting excerpts in Code Snippets 6–8 show how the stored out-of-sample predictions, sensitivity results, coefficients, and feature contributions were converted into Figures 4–6.

### Before Table 4

> Fold-specific alert thresholds were estimated from training data only, as shown in Code Snippet 9.

---

# What should stay out of the main paper

Keep these in the Colab notebook or an appendix, not between the figures:

- package installation;
- Kaggle download and Google Drive mounting;
- chunked reading of the 570 MB climate files;
- full model class and optimizer implementations;
- all 24 LightGBM grid combinations;
- all bootstrap resamples;
- long diagnostic tables and reproduction checks;
- helper functions such as `check()` and `flag()`.

In **Data and code availability**, replace the current dataset-only sentence with something like:

> **Data and code availability.** The Project CCHAIN dataset is available at https://doi.org/10.34740/kaggle/ds/4918229. The complete Google Colab reproduction notebook, including data preparation, walk-forward tuning, evaluation, and figure generation, is available at [PUBLIC NOTEBOOK OR REPOSITORY URL].

Do not call the notebook “complete” or “reproducible” until it runs from top to bottom and its final report has no unexplained mismatches.

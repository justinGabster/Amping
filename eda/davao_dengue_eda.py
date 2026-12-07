"""Exploratory data analysis: weekly dengue cases in Davao City (Project CCHAIN).

Builds a weekly city-level table (PIDSR dengue cases + barangay climate averaged
to city level), runs the EDA checks, and writes figures and tables to eda/outputs/.

City and disease are parameters (CONFIG below), so the same script can be rerun
for another city or disease. Large climate CSVs are read in chunks with only the
needed columns, filtered to the city's barangays, and cached as Parquet.

Run from the repository root:
    python eda/davao_dengue_eda.py
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from scipy import stats

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #
ROOT = Path(__file__).resolve().parents[1]
CONFIG = {
    "data_dir": ROOT / "datasets",
    "cache_dir": ROOT / "data" / "processed",
    "out_dir": ROOT / "eda" / "outputs",
    "city_pcode": "PH112402000",  # Davao City
    "city_name": "Davao City",
    "disease_code": "A90-A91",  # Dengue fever
    "disease_name": "Dengue",
    "max_lag_weeks": 16,
    "chunksize": 1_000_000,
}

DATA = CONFIG["data_dir"]
CACHE = CONFIG["cache_dir"]
OUT = CONFIG["out_dir"]
FIG = OUT / "figures"
for d in (CACHE, OUT, FIG):
    d.mkdir(parents=True, exist_ok=True)

sns.set_theme(style="whitegrid", context="notebook")
RESULTS: dict = {}


def save(fig, name: str) -> None:
    fig.tight_layout()
    fig.savefig(FIG / f"{name}.png", dpi=130)
    plt.close(fig)


# --------------------------------------------------------------------------- #
# 1. Load and filter
# --------------------------------------------------------------------------- #
location = pd.read_csv(DATA / "location.csv")
city_brgys = location.loc[location.adm3_pcode == CONFIG["city_pcode"], "adm4_pcode"]
city_brgys = set(city_brgys)
RESULTS["n_barangays"] = len(city_brgys)


def load_filtered(name: str, usecols: list[str]) -> pd.DataFrame:
    """Read a (possibly large) barangay table in chunks, keep this city only."""
    cache = CACHE / f"{name}_{CONFIG['city_pcode']}.parquet"
    if cache.exists():
        return pd.read_parquet(cache)
    parts = []
    for chunk in pd.read_csv(
        DATA / f"{name}.csv", usecols=usecols, chunksize=CONFIG["chunksize"]
    ):
        parts.append(chunk[chunk.adm4_pcode.isin(city_brgys)])
    df = pd.concat(parts, ignore_index=True)
    df.to_parquet(cache, index=False)
    return df


# Disease label (raw rows, kept for cleaning checks)
pidsr_raw = pd.read_csv(DATA / "disease_pidsr_totals.csv")
RESULTS["pidsr_all_rows"] = len(pidsr_raw)
d = pidsr_raw[
    (pidsr_raw.adm3_pcode == CONFIG["city_pcode"])
    & (pidsr_raw.disease_icd10_code == CONFIG["disease_code"])
].copy()

# Categorical frequencies in the city's PIDSR rows (all diseases)
city_pidsr = pidsr_raw[pidsr_raw.adm3_pcode == CONFIG["city_pcode"]]
RESULTS["cat_freq"] = {
    c: city_pidsr[c].value_counts().to_dict()
    for c in ["freq", "source_name", "source_filename", "disease_common_name"]
}

# Climate tables
atm = load_filtered(
    "climate_atmosphere",
    ["adm4_pcode", "date", "tave", "tmin", "tmax", "heat_index", "pr",
     "wind_speed", "rh", "solar_rad", "uv_rad"],
)
land = load_filtered("climate_land", ["adm4_pcode", "date", "ndvi"])
idx = pd.read_csv(DATA / "climate_indices.csv")
idx = idx[idx.adm4_pcode.isin(city_brgys)]
pop = pd.read_csv(DATA / "worldpop_population.csv",
                  usecols=["adm4_pcode", "date", "pop_count_total"])
pop = pop[pop.adm4_pcode.isin(city_brgys)]
ntl = pd.read_csv(DATA / "nighttime_lights.csv",
                  usecols=["adm4_pcode", "date", "avg_rad_mean"])
ntl = ntl[ntl.adm4_pcode.isin(city_brgys)]

# --------------------------------------------------------------------------- #
# 2. Cleaning checks (before aggregation)
# --------------------------------------------------------------------------- #
clean = {}
clean["label_rows"] = len(d)
clean["label_missing"] = d.isna().sum()[lambda s: s > 0].to_dict()
clean["label_dup_keys"] = int(d.duplicated(["date", "adm3_pcode", "disease_icd10_code"]).sum())
clean["label_negative"] = int((d.case_total < 0).sum())
clean["label_dtypes_raw"] = d.dtypes.astype(str).to_dict()

for name, df in {"climate_atmosphere": atm, "climate_land": land,
                 "climate_indices": idx}.items():
    num = df.select_dtypes("number")
    clean[name] = {
        "rows": len(df),
        "barangays": int(df.adm4_pcode.nunique()),
        "date_min": str(df.date.min()),
        "date_max": str(df.date.max()),
        "missing": df.isna().sum()[lambda s: s > 0].to_dict(),
        "inf": {c: int(np.isinf(num[c]).sum()) for c in num if np.isinf(num[c]).any()},
        "dup_keys": int(df.duplicated(["adm4_pcode", "date"]).sum()),
    }
clean["pop_years"] = sorted(pd.to_datetime(pop.date).dt.year.unique().tolist())
clean["ntl_years"] = sorted(pd.to_datetime(ntl.date).dt.year.unique().tolist())
clean["ntl_missing"] = int(ntl.avg_rad_mean.isna().sum())

# Type and format corrections
d["date"] = pd.to_datetime(d["date"])
for df in (atm, land, idx, pop, ntl):
    df["date"] = pd.to_datetime(df["date"])
clean["label_weekday"] = d.date.dt.day_name().value_counts().to_dict()

# Continuity of the weekly label series
d = d.sort_values("date")
gaps = d.date.diff().dt.days.dropna().value_counts().to_dict()
clean["label_week_gaps_days"] = {int(k): int(v) for k, v in gaps.items()}
full_weeks = pd.date_range(d.date.min(), d.date.max(), freq="W-MON")
clean["label_missing_weeks"] = [str(w.date()) for w in full_weeks.difference(d.date)]

# Plausibility ranges for daily climate (flag physically implausible values)
ranges = {"tave": (10, 40), "tmin": (5, 40), "tmax": (10, 45), "rh": (0, 100),
          "pr": (0, 500), "wind_speed": (0, 60)}
clean["implausible_daily"] = {
    c: int(((atm[c] < lo) | (atm[c] > hi)).sum()) for c, (lo, hi) in ranges.items()
}
RESULTS["cleaning"] = clean

# --------------------------------------------------------------------------- #
# 3. Aggregate to the label grain: city level, weeks starting Monday
# --------------------------------------------------------------------------- #
# Barangay -> city: unweighted mean across barangays per day.
atm_city = atm.groupby("date").mean(numeric_only=True)
land_city = land.groupby("date").ndvi.mean()

week_start = lambda s: s - pd.to_timedelta(s.dt.weekday, unit="D")  # noqa: E731
atm_city = atm_city.reset_index()
atm_city["week"] = week_start(atm_city["date"])
weekly_clim = atm_city.groupby("week").agg(
    tave=("tave", "mean"), tmin=("tmin", "mean"), tmax=("tmax", "mean"),
    tmax_max=("tmax", "max"), heat_index=("heat_index", "mean"),
    pr_sum=("pr", "sum"), pr_max_day=("pr", "max"),
    rain_days=("pr", lambda x: int((x >= 1).sum())),
    rh=("rh", "mean"), wind_speed=("wind_speed", "mean"),
    solar_rad=("solar_rad", "mean"), uv_rad=("uv_rad", "mean"),
    n_days=("pr", "size"),
)
land_city = land_city.reset_index()
land_city["week"] = week_start(land_city["date"])
weekly_clim["ndvi"] = land_city.groupby("week").ndvi.mean()

# Monthly drought indices -> week via the month of the week start.
idx_city = idx.replace([np.inf, -np.inf], np.nan).groupby("date")[
    ["pr_norm", "spi3", "spi6", "pnp"]].mean()
weekly_clim["month_key"] = weekly_clim.index.to_period("M").to_timestamp()
weekly_clim = weekly_clim.join(idx_city, on="month_key").drop(columns="month_key")

# Yearly population and night lights (city totals / means).
pop_y = pop.groupby(pop.date.dt.year).pop_count_total.sum()
ntl_y = ntl.groupby(ntl.date.dt.year).avg_rad_mean.mean()

# Reindex to a complete Monday-week calendar so shift(L) means "L weeks earlier".
# Missing label weeks stay NaN (not imputed); climate is still available for them.
df = (d.set_index("date")[["case_total"]]
        .rename(columns={"case_total": "cases"})
        .reindex(full_weeks)
        .join(weekly_clim, how="left"))
df.index.name = "date"
df["year"] = df.index.year
df["month"] = df.index.month
df["weekofyear"] = df.index.isocalendar().week.astype(int).clip(upper=52)
df["population"] = df.year.map(pop_y)
df["pop_filled"] = df.population.isna()
df["population"] = df.population.ffill()  # WorldPop ends 2020; carry forward
df["ntl_mean"] = df.year.map(ntl_y)  # starts 2012; earlier years stay NaN
df["incidence_100k"] = df.cases / df.population * 1e5
df["log_cases"] = np.log1p(df.cases)
df["season"] = np.where(df.month.isin([6, 7, 8, 9, 10, 11]), "Jun-Nov", "Dec-May")
df["period"] = np.where(df.year >= 2020, "COVID (2020-22)", "Pre-COVID (2008-19)")
df.to_parquet(CACHE / f"weekly_{CONFIG['city_pcode']}_{CONFIG['disease_code']}.parquet")

RESULTS["weekly_shape"] = list(df.shape)
RESULTS["weekly_missing"] = df.isna().sum()[lambda s: s > 0].to_dict()
RESULTS["incomplete_climate_weeks"] = int((df.n_days < 7).sum())
RESULTS["pop_filled_years"] = sorted(df.loc[df.pop_filled, "year"].unique().tolist())

# --------------------------------------------------------------------------- #
# 4. Outliers (target)
# --------------------------------------------------------------------------- #
q1, q3 = df.cases.quantile([0.25, 0.75])
iqr_hi = q3 + 1.5 * (q3 - q1)
lq1, lq3 = df.log_cases.quantile([0.25, 0.75])
log_hi = lq3 + 1.5 * (lq3 - lq1)
RESULTS["outliers"] = {
    "iqr_upper_raw": float(iqr_hi),
    "n_above_iqr_raw": int((df.cases > iqr_hi).sum()),
    "years_above_iqr_raw": df.loc[df.cases > iqr_hi, "year"].value_counts().sort_index().to_dict(),
    "iqr_upper_log": float(np.expm1(log_hi)),
    "n_above_iqr_log": int((df.log_cases > log_hi).sum()),
    "top_weeks": {str(k.date()): int(v) for k, v in df.cases.nlargest(8).items()},
}

# --------------------------------------------------------------------------- #
# 5. Univariate
# --------------------------------------------------------------------------- #
num_cols = ["cases", "incidence_100k", "tave", "tmin", "tmax", "heat_index",
            "pr_sum", "pr_max_day", "rain_days", "rh", "wind_speed",
            "solar_rad", "uv_rad", "ndvi", "spi3", "spi6", "pnp"]
summ = df[num_cols].describe(percentiles=[0.25, 0.5, 0.75, 0.95]).T
summ["skew"] = df[num_cols].skew()
summ["missing"] = df[num_cols].isna().sum()
summ.round(2).to_csv(OUT / "summary_stats.csv")
RESULTS["summary_stats"] = summ.round(2).to_dict(orient="index")

yearly = df.groupby("year").agg(cases=("cases", "sum"), peak_week=("cases", "max"),
                                median_week=("cases", "median"),
                                population=("population", "first"))
yearly["incidence_100k"] = yearly.cases / yearly.population * 1e5
RESULTS["yearly"] = yearly.round(1).to_dict(orient="index")
monthly = df.groupby("month").cases.agg(["mean", "median"])
RESULTS["monthly_mean"] = monthly.round(1).to_dict(orient="index")
RESULTS["season_freq"] = df.season.value_counts().to_dict()
RESULTS["period_freq"] = df.period.value_counts().to_dict()

fig, ax = plt.subplots(figsize=(12, 4))
ax.plot(df.index, df.cases, lw=0.8, color="#c0392b")
ax.set(title=f"Weekly {CONFIG['disease_name']} cases, {CONFIG['city_name']} (PIDSR)",
       ylabel="Cases per week")
save(fig, "01_weekly_cases")

fig, axes = plt.subplots(1, 2, figsize=(11, 4))
sns.histplot(df.cases, bins=50, ax=axes[0], color="#c0392b")
axes[0].set(title="Weekly cases (raw)", xlabel="Cases")
sns.histplot(df.log_cases, bins=40, ax=axes[1], color="#2c7fb8")
axes[1].set(title="Weekly cases, log(1 + cases)", xlabel="log1p(cases)")
save(fig, "02_case_distribution")

fig, ax = plt.subplots(figsize=(10, 4))
ax.bar(yearly.index, yearly.cases, color="#c0392b")
ax.set(title="Annual cases", xlabel="Year", ylabel="Cases")
save(fig, "03_annual_cases")

clim_plot = ["tave", "tmax", "pr_sum", "rh", "heat_index", "solar_rad",
             "wind_speed", "ndvi", "spi3"]
fig, axes = plt.subplots(3, 3, figsize=(12, 9))
for ax, c in zip(axes.flat, clim_plot):
    sns.histplot(df[c].dropna(), bins=40, ax=ax, color="#2c7fb8")
    ax.set_title(c)
    ax.set_xlabel("")
save(fig, "04_climate_distributions")

fig, ax = plt.subplots(figsize=(10, 4))
sns.boxplot(data=df, x="month", y="cases", ax=ax, color="#f4a582", fliersize=2)
ax.set(title="Weekly cases by month", ylabel="Cases per week")
save(fig, "05_cases_by_month")

# --------------------------------------------------------------------------- #
# 6. Bivariate and multivariate
# --------------------------------------------------------------------------- #
feat = ["tave", "tmin", "tmax", "heat_index", "pr_sum", "pr_max_day",
        "rain_days", "rh", "wind_speed", "solar_rad", "uv_rad", "ndvi",
        "spi3", "spi6", "pnp"]

corr = df[feat + ["log_cases"]].corr(method="spearman")
corr.round(2).to_csv(OUT / "spearman_matrix.csv")
fig, ax = plt.subplots(figsize=(11, 9))
sns.heatmap(corr, cmap="RdBu_r", center=0, vmin=-1, vmax=1, annot=True,
            fmt=".2f", annot_kws={"size": 7}, ax=ax)
ax.set_title("Spearman correlation, same week (climate and log cases)")
save(fig, "06_spearman_matrix")
high_pairs = (corr.where(np.triu(np.ones(corr.shape, bool), 1)).stack()
              .loc[lambda s: s.abs() >= 0.7].sort_values(key=abs, ascending=False))
RESULTS["collinear_pairs"] = {f"{a} ~ {b}": round(v, 2) for (a, b), v in high_pairs.items()}

# Autocorrelation of the target
RESULTS["autocorr_log_cases"] = {k: round(df.log_cases.autocorr(k), 3)
                                 for k in [1, 2, 4, 8, 13, 26, 52]}

# Lagged correlation: climate at week t-L vs log cases at week t.
# (a) raw series; (b) anomalies = value minus its week-of-year mean, which
# removes the shared seasonal cycle that inflates raw correlations.
def anomalies(s: pd.Series) -> pd.Series:
    return s - s.groupby(df.weekofyear).transform("mean")


lags = range(0, CONFIG["max_lag_weeks"] + 1)
lag_raw, lag_anom = {}, {}
y_anom = anomalies(df.log_cases)
for c in feat:
    x_anom = anomalies(df[c])
    lag_raw[c] = [stats.spearmanr(df[c].shift(L), df.log_cases, nan_policy="omit")[0]
                  for L in lags]
    lag_anom[c] = [stats.spearmanr(x_anom.shift(L), y_anom, nan_policy="omit")[0]
                   for L in lags]
lag_raw = pd.DataFrame(lag_raw, index=list(lags))
lag_anom = pd.DataFrame(lag_anom, index=list(lags))
lag_raw.round(3).to_csv(OUT / "lag_corr_raw.csv")
lag_anom.round(3).to_csv(OUT / "lag_corr_anomaly.csv")


def best_lag(tbl: pd.DataFrame) -> dict:
    out = {}
    for c in tbl:
        L = int(tbl[c].abs().idxmax())
        out[c] = {"lag": L, "rho": round(float(tbl.loc[L, c]), 3),
                  "rho_lag0": round(float(tbl.loc[0, c]), 3)}
    return out


RESULTS["best_lag_raw"] = best_lag(lag_raw)
RESULTS["best_lag_anomaly"] = best_lag(lag_anom)

key = ["pr_sum", "rain_days", "rh", "tave", "tmin", "tmax", "solar_rad", "spi3", "ndvi"]
fig, axes = plt.subplots(1, 2, figsize=(13, 4.5), sharey=True)
for c in key:
    axes[0].plot(lag_raw.index, lag_raw[c], marker="o", ms=3, label=c)
    axes[1].plot(lag_anom.index, lag_anom[c], marker="o", ms=3, label=c)
axes[0].set(title="Raw series", xlabel="Lag (weeks)", ylabel="Spearman rho")
axes[1].set(title="Seasonal anomalies", xlabel="Lag (weeks)")
for ax in axes:
    ax.axhline(0, color="k", lw=0.6)
axes[1].legend(fontsize=8, ncol=2)
fig.suptitle("Climate at week t-L vs log cases at week t")
save(fig, "07_lag_correlations")

# Scatter of a few features at their best raw lag
fig, axes = plt.subplots(2, 3, figsize=(13, 7))
for ax, c in zip(axes.flat, ["pr_sum", "rain_days", "rh", "tave", "tmin", "solar_rad"]):
    L = RESULTS["best_lag_raw"][c]["lag"]
    ax.scatter(df[c].shift(L), df.log_cases, s=6, alpha=0.4)
    ax.set(title=f"{c} (lag {L} wk)", xlabel=c, ylabel="log1p(cases)")
save(fig, "08_feature_vs_target_scatter")

# Monthly climatology vs monthly mean cases
clim_month = df.groupby("month")[["cases", "pr_sum", "tave", "rh"]].mean()
RESULTS["monthly_climatology"] = clim_month.round(2).to_dict(orient="index")
fig, ax1 = plt.subplots(figsize=(10, 4))
ax1.bar(clim_month.index, clim_month.pr_sum, color="#9ecae1", label="Rain (mm/week)")
ax1.set(xlabel="Month", ylabel="Mean weekly rainfall (mm)")
ax2 = ax1.twinx()
ax2.plot(clim_month.index, clim_month.cases, color="#c0392b", marker="o", label="Cases")
ax2.set_ylabel("Mean weekly cases")
ax2.grid(False)
ax1.set_title("Seasonal profile: rainfall vs cases")
save(fig, "09_seasonal_profile")

# Group comparisons
groups = {}
a = df.loc[df.season == "Jun-Nov", "cases"].dropna()
b = df.loc[df.season == "Dec-May", "cases"].dropna()
groups["season_mwu"] = {"median_jun_nov": float(a.median()), "median_dec_may": float(b.median()),
                        "p": float(stats.mannwhitneyu(a, b).pvalue)}

a = df.loc[df.period.str.startswith("Pre"), "cases"].dropna()
b = df.loc[df.period.str.startswith("COVID"), "cases"].dropna()
groups["covid_mwu"] = {"median_pre": float(a.median()), "median_covid": float(b.median()),
                       "p": float(stats.mannwhitneyu(a, b).pvalue)}

# High vs low years (top third of annual totals) - climate in Jan-Jun of that year
terc = pd.qcut(yearly.cases, 3, labels=["low", "mid", "high"])
df["year_group"] = df.year.map(terc)
groups["year_terciles"] = {str(k): sorted(v) for k, v in
                           terc.groupby(terc, observed=True).groups.items()}
pre = df[df.month <= 6]
comp = {}
for c in ["pr_sum", "rain_days", "rh", "tave", "tmin", "tmax", "spi3"]:
    hi = pre.loc[pre.year_group == "high", c].dropna()
    lo = pre.loc[pre.year_group == "low", c].dropna()
    comp[c] = {"mean_high": round(hi.mean(), 2), "mean_low": round(lo.mean(), 2),
               "p": round(float(stats.mannwhitneyu(hi, lo).pvalue), 4)}
groups["jan_jun_climate_high_vs_low_years"] = comp

# Rainfall terciles (4-week lag) vs cases, within-season anomalies
df["pr_lag4"] = df.pr_sum.shift(4)
df["pr_lag4_tercile"] = pd.qcut(df.pr_lag4, 3, labels=["dry", "normal", "wet"])
kw = [g.dropna().values for _, g in y_anom.groupby(df.pr_lag4_tercile, observed=True)]
groups["rain_lag4_tercile"] = {
    "median_log_case_anomaly": y_anom.groupby(df.pr_lag4_tercile, observed=True)
                                     .median().round(3).to_dict(),
    "kruskal_p": float(stats.kruskal(*kw).pvalue),
}
RESULTS["groups"] = groups

fig, axes = plt.subplots(1, 3, figsize=(14, 4))
sns.boxplot(data=df, x="season", y="cases", ax=axes[0], color="#f4a582", fliersize=2)
axes[0].set_title("Cases by season")
sns.boxplot(data=df, x="period", y="cases", ax=axes[1], color="#92c5de", fliersize=2)
axes[1].set_title("Cases: pre-COVID vs COVID years")
sns.boxplot(x=df.pr_lag4_tercile, y=y_anom, ax=axes[2], color="#a6dba0", fliersize=2)
axes[2].set(title="Case anomaly by rainfall 4 wk earlier", xlabel="Rain tercile",
            ylabel="log-case anomaly")
save(fig, "10_group_comparisons")

# Yearly drivers: population and night lights vs annual incidence
RESULTS["yearly_static"] = {
    "spearman_pop_vs_annual_cases": round(stats.spearmanr(yearly.population, yearly.cases)[0], 3),
    "ntl_by_year": ntl_y.round(3).to_dict(),
}

(OUT / "results.json").write_text(json.dumps(RESULTS, indent=2, default=str))
print(json.dumps(RESULTS, indent=1, default=str))

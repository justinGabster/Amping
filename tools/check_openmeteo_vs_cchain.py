"""Check whether Open-Meteo's ERA5 archive reproduces CCHAIN climate for Davao City.

Downloads daily ERA5 values for every Davao barangay centroid for an overlap
period (default 2021-2022), averages them to city level the same way the EDA
does, and compares the weekly series with CCHAIN's climate_atmosphere values.

If they match closely, Open-Meteo/ERA5 can extend the climate features past
CCHAIN's 2022-12-31 cut-off without a break in the series.

Run from the repository root:
    python tools/check_openmeteo_vs_cchain.py
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
CITY = "PH112402000"
START, END = "2021-01-01", "2022-12-31"
OUT = ROOT / "eda" / "outputs" / "openmeteo_vs_cchain.json"
VARS = {  # Open-Meteo daily variable -> CCHAIN column
    "temperature_2m_mean": "tave",
    "temperature_2m_min": "tmin",
    "temperature_2m_max": "tmax",
    "precipitation_sum": "pr",
    "relative_humidity_2m_mean": "rh",
}


def centroid(wkt: str) -> tuple[float, float]:
    nums = np.array(re.findall(r"-?\d+\.\d+", wkt), dtype=float).reshape(-1, 2)
    return float(nums[:, 1].mean()), float(nums[:, 0].mean())  # lat, lon


def fetch(lats, lons) -> list[dict]:
    q = urllib.parse.urlencode({
        "latitude": ",".join(f"{x:.4f}" for x in lats),
        "longitude": ",".join(f"{x:.4f}" for x in lons),
        "start_date": START, "end_date": END,
        "daily": ",".join(VARS), "timezone": "Asia/Manila", "models": "era5",
    })
    url = f"https://archive-api.open-meteo.com/v1/archive?{q}"
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                data = json.loads(r.read())
            return data if isinstance(data, list) else [data]
        except Exception as e:  # rate limit or transient error
            wait = 30 * (attempt + 1)
            print(f"  retry in {wait}s ({e})", flush=True)
            time.sleep(wait)
    raise RuntimeError("Open-Meteo request failed")


def main() -> None:
    loc = pd.read_csv(ROOT / "datasets" / "location.csv")
    brgys = set(loc.loc[loc.adm3_pcode == CITY, "adm4_pcode"])
    geo = pd.read_csv(ROOT / "datasets" / "brgy_geography.csv", usecols=["adm4_pcode", "geometry"])
    geo = geo[geo.adm4_pcode.isin(brgys)].drop_duplicates("adm4_pcode")
    pts = [centroid(g) for g in geo.geometry]
    print(f"{len(pts)} barangay centroids", flush=True)

    frames = []
    for i in range(0, len(pts), 25):
        batch = pts[i:i + 25]
        print(f"fetching {i + 1}-{i + len(batch)}", flush=True)
        for res in fetch([p[0] for p in batch], [p[1] for p in batch]):
            frames.append(pd.DataFrame(res["daily"]))
        time.sleep(5)
    om = pd.concat(frames)
    om["time"] = pd.to_datetime(om["time"])
    om_city = om.groupby("time").mean(numeric_only=True).rename(columns=VARS)

    atm = pd.read_parquet(ROOT / "data" / "processed" / f"climate_atmosphere_{CITY}.parquet")
    atm["date"] = pd.to_datetime(atm["date"])
    cc_city = atm[(atm.date >= START) & (atm.date <= END)].groupby("date")[list(VARS.values())].mean()

    def weekly(df):
        df = df.copy()
        df.index = df.index - pd.to_timedelta(df.index.weekday, unit="D")
        agg = {c: ("sum" if c == "pr" else "mean") for c in df.columns}
        return df.groupby(level=0).agg(agg)

    a, b = weekly(cc_city), weekly(om_city)
    a, b = a.align(b, join="inner")
    result = {}
    for c in VARS.values():
        d = (b[c] - a[c])
        result[c] = {
            "pearson_r_weekly": round(float(a[c].corr(b[c])), 3),
            "mean_cchain": round(float(a[c].mean()), 2),
            "mean_openmeteo": round(float(b[c].mean()), 2),
            "mean_diff": round(float(d.mean()), 2),
            "mae": round(float(d.abs().mean()), 2),
        }
    result["_meta"] = {"period": [START, END], "weeks": int(len(a)), "points": len(pts),
                       "source": "Open-Meteo Historical Weather API, models=era5"}
    OUT.write_text(json.dumps(result, indent=2))
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()

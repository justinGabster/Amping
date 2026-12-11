"""Export the EDA outputs into small JSON files the Remotion scenes read.

Reads only what the paper already produced (eda/outputs and the cached weekly
table in data/processed), so every number on screen matches the paper.
"""
import json
import shutil
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
VIDEO = ROOT / "video"
OUT = VIDEO / "src" / "data"
FIG_OUT = VIDEO / "public" / "figures"
EDA = ROOT / "eda" / "outputs"
WEEKLY = ROOT / "data" / "processed" / "weekly_PH112402000_A90-A91.parquet"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    FIG_OUT.mkdir(parents=True, exist_ok=True)

    results = json.loads((EDA / "results.json").read_text(encoding="utf-8"))
    (OUT / "results.json").write_text(json.dumps(results), encoding="utf-8")

    w = pd.read_parquet(WEEKLY)
    w.index = pd.to_datetime(w.index)
    weekly = [
        {
            "date": d.strftime("%Y-%m-%d"),
            "cases": None if pd.isna(r.cases) else int(r.cases),
            "pr_sum": round(float(r.pr_sum), 2),
            "rh": round(float(r.rh), 2),
            "tave": round(float(r.tave), 3),
        }
        for d, r in w.iterrows()
    ]
    (OUT / "weekly.json").write_text(json.dumps(weekly), encoding="utf-8")

    cases = w["cases"].dropna()
    raw_counts, raw_edges = np.histogram(cases, bins=30)
    log_counts, log_edges = np.histogram(np.log1p(cases), bins=30)
    hist = {
        "raw": {"counts": raw_counts.tolist(), "edges": raw_edges.round(2).tolist()},
        "log": {"counts": log_counts.tolist(), "edges": log_edges.round(3).tolist()},
        "variance_to_mean": round(float(cases.var() / cases.mean()), 1),
    }
    (OUT / "histogram.json").write_text(json.dumps(hist), encoding="utf-8")

    def lag_table(name: str) -> dict:
        df = pd.read_csv(EDA / name, index_col=0)
        return {col: df[col].round(3).tolist() for col in df.columns}

    (OUT / "lag_raw.json").write_text(json.dumps(lag_table("lag_corr_raw.csv")), encoding="utf-8")
    (OUT / "lag_anomaly.json").write_text(json.dumps(lag_table("lag_corr_anomaly.csv")), encoding="utf-8")

    sp = pd.read_csv(EDA / "spearman_matrix.csv", index_col=0)
    (OUT / "spearman.json").write_text(
        json.dumps({"labels": sp.columns.tolist(), "values": sp.round(2).values.tolist()}),
        encoding="utf-8",
    )

    for png in (EDA / "figures").glob("*.png"):
        shutil.copy2(png, FIG_OUT / png.name)

    print(f"Wrote data to {OUT} and {len(list(FIG_OUT.glob('*.png')))} figures to {FIG_OUT}")


if __name__ == "__main__":
    main()

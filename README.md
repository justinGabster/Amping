# Amping

**Amping: Exploring Weekly Dengue Cases in Davao City Toward a Data-Driven Early Warning Model**

*Amping* is Bisaya for "take care." The project aims to forecast weekly dengue cases in Davao City several weeks ahead, so the city and its barangay task forces can schedule clean-up and search-and-destroy drives and prepare health facilities before cases rise.

The current stage is the exploratory data analysis (EDA). No model has been built yet.

## Contents

| Path | What it is |
|---|---|
| `eda/EDA_Davao_Dengue.md` / `.docx` | EDA paper |
| `eda/EDA_Reviewer_Guide.md` | Section-by-section guide to the EDA, with a glossary and likely panel questions |
| `eda/davao_dengue_eda.py` | Script that produces every number and figure in the paper |
| `eda/md_to_docx.py` | Converts the Markdown paper to Word |
| `eda/outputs/` | Results (`results.json`, CSV tables) and figures |
| `tools/` | Scripts to pack and restore the large climate CSVs |
| `video/` | Narrated Remotion walkthrough of the EDA paper (see `video/README.md`) |

## Data

The analysis uses the Project CCHAIN dataset.

- **`datasets/`** holds 25 of the 30 CSVs, including all disease tables, `location.csv`, `calendar.csv` and the socioeconomic tables.
- **`data/processed/`** holds the Davao City subsets of the climate data plus the weekly analysis table. With these, `eda/davao_dengue_eda.py` runs straight after cloning.
- **The five climate CSVs over GitHub's 100 MB file limit** are stored compressed and split in `datasets/large/`:
  - `climate_atmosphere.csv`
  - `climate_air_quality.csv`
  - `climate_timestep_check.csv`
  - `climate_land.csv`
  - `climate_atmosphere_downscaled.csv`

  After cloning, rebuild them with:

  ```bash
  python tools/restore_large_data.py
  ```

  This writes the original CSVs into `datasets/` and checks each one against its SHA-256 checksum. You only need them for another city or for climate tables the EDA didn't use. To repack after changing them, run `python tools/pack_large_data.py`.

Cite as: Thinking Machines Data Science (2024). *Project CCHAIN Dataset: Open validated health, climate, environment, and socioeconomic data in 12 Philippine cities.* Kaggle. https://doi.org/10.34740/kaggle/ds/4918229 (CC BY 4.0)

## Running the EDA

```bash
pip install pandas numpy scipy matplotlib seaborn pyarrow python-docx
python eda/davao_dengue_eda.py   # writes eda/outputs/ and caches filtered data in data/processed/
python eda/md_to_docx.py         # rebuilds the Word version of the paper
```

For Davao City the script reads the cached Parquet files in `data/processed/`. For a new city it needs the large climate CSVs, which it reads in chunks (about 1–2 minutes).

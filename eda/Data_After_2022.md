# Data sources for extending the Davao dengue study past 2022

Project CCHAIN ends on 2022-12-31. This note lists what is available after that date, for the two things the model needs:

- **Cases:** weekly dengue counts for Davao City.
- **Climate:** daily weather for Davao City.

Findings are from a web search and from tests run on the data. The results of the climate test are saved in `eda/outputs/openmeteo_vs_cchain.json`.

## Summary

| Need | Public data after 2022? | Best option |
|---|---|---|
| Weekly dengue cases, Davao City | **No.** Public sources are national, regional or yearly. | Request the weekly data from the Davao City Epidemiology and Surveillance Unit (CESU) or the DOH Davao Regional Epidemiology and Surveillance Unit (RESU XI). |
| Daily climate, Davao City | **Yes.** | ERA5 reanalysis through Open-Meteo (free, no account). Temperature and humidity match CCHAIN closely. Rainfall matches only moderately. |

## 1. Dengue cases

| Source | What it covers after 2022 | Usable for Davao City weekly? |
|---|---|---|
| **OpenDengue** V1.3.1 (Clarke et al., 2024), https://opendengue.org | Philippines: **national** weekly counts up to 2023-12-02 only. Davao Region provinces appear only as monthly data for 1994–2010, plus yearly regional totals to 2021. Davao City isn't listed separately. (Checked by downloading the spatial extract.) | No |
| **Mendeley Data**, "Philippine Epidemiological Data" (Parreño, 2023), https://doi.org/10.17632/v98325dpxv.1 | Weekly cases of 19 diseases from DOH Epidemiology Bureau surveillance reports, 2019 to week 43 of 2023, with gaps in 2020. The file is 36 KB, which fits national totals only. The download was blocked by a bot check, so I couldn't open it. | Almost certainly no (national) |
| **Humanitarian Data Exchange**, "Philippine dengue cases and deaths" | Regional daily counts (32,701 rows, according to the `denguedatahub` R package). I couldn't open the page to confirm the end date. | No (regional) |
| **WHO Western Pacific** dengue situation updates | National counts, every two weeks | No |
| **City Government of Davao** news, City Health Office (CHO) | Yearly or part-year totals: 7,157 (2024), 3,335 (2025), 644 (Jan–May 2026) | No (not weekly) |
| **Hinay et al. (2026)**, Frontiers in Tropical Diseases | Davao City PIDSR data for 2012–2024, but published only as totals, rates and trend tests. The underlying data is held by the CESU. | No |

### Warning: the City Health Office counts don't match CCHAIN's PIDSR counts

| Period | City Health Office figure | CCHAIN PIDSR file |
|---|---|---|
| Jan–Aug 2022 | 1,052 (as quoted by Mindanews, September 2023) | **2,564** |

The CCHAIN file shows about 2.4 times as many cases for the same months. The two sources count different things; the City Health Office may count only confirmed or admitted cases. **Never append CHO figures to the CCHAIN series.** Any data added after 2022 must use the same counting rules as the 2008–2022 data.

### How to get weekly data after 2022

Send a request letter, or a request through the eFOI portal (https://www.foi.gov.ph), to:
- **Davao City Epidemiology and Surveillance Unit (CESU)**, City Health Office, or
- **DOH Davao Center for Health Development, RESU XI.**

Ask for:
- weekly PIDSR/EDCS dengue counts for Davao City, by morbidity week
- **2008 to the latest available year**, not only 2023 onward. The overlap with 2008–2022 lets you check that the new counts match CCHAIN before combining them.
- all case classifications (suspected, probable, confirmed), shown separately
- deaths, if available

State that the data is for academic research and will be used as aggregated weekly totals with no personal information.

## 2. Climate

### What CCHAIN used

CCHAIN's documentation says its climate tables come from "publicly available gridded reanalysis datasets" at a 0.25° grid, averaged over each barangay. It doesn't name the product. A grid of 0.25° with hourly time steps matches ERA5, the European reanalysis from ECMWF and Copernicus.

### Test: ERA5 through Open-Meteo vs CCHAIN, 2021–2022

`tools/check_openmeteo_vs_cchain.py` downloaded daily ERA5 values for all 183 Davao barangay centroids from the Open-Meteo Historical Weather API. It averaged them to city level and weekly totals the same way the EDA does, then compared the result with CCHAIN over 105 weeks.

| Variable | Weekly correlation (r) | CCHAIN mean | Open-Meteo mean | Difference |
|---|---|---|---|---|
| Mean temperature | 1.000 | 26.39 °C | 27.16 °C | +0.78 °C |
| Min temperature | 0.997 | 23.64 °C | 24.28 °C | +0.64 °C |
| Max temperature | 1.000 | 29.83 °C | 30.73 °C | +0.89 °C |
| Relative humidity | 0.955 | 80.6% | 82.1% | +1.5 points |
| Rainfall (weekly total) | **0.66** | 50.7 mm | 46.6 mm | −4.2 mm |

What this means:
- **Temperature matches almost perfectly** apart from a constant offset of about 0.6–0.9 °C, which is easy to correct by subtracting it. CCHAIN's temperature is almost certainly ERA5.
- **Humidity matches well** (r = 0.955).
- **Rainfall doesn't match closely** (r ≈ 0.66–0.68 in every version tried, including ERA5-Land and a different time zone). CCHAIN's rainfall probably comes from a different product or different processing. Rainfall is one of the model's main features, so this matters.

### Recommended approach

Don't add new climate data onto the end of the CCHAIN series. Instead:

1. **Rebuild all climate features from one source for the whole period** (2008 to the latest year), for example ERA5 through Open-Meteo. The training and test data then come from the same source, with no break at 2022.
2. **Check that the EDA findings still hold** with the rebuilt features: rerun the lag correlations for 2008–2022 and compare them with the CCHAIN-based results.
3. **For rainfall**, consider CHIRPS (a satellite-and-station rainfall product at 0.05°, daily, 1981 to present) as an alternative, and compare which one tracks dengue better.

### Climate sources available after 2022

| Source | Variables | Resolution | Access |
|---|---|---|---|
| **Open-Meteo Historical Weather API** (ERA5 / ERA5-Land), https://open-meteo.com/en/docs/historical-weather-api | temperature, humidity, rainfall, wind, radiation | 0.25° / 0.1°, daily, 1940 to about 5 days ago | Free, no account. Limits request rates (the test hit HTTP 429 errors and had to retry). |
| **Copernicus Climate Data Store**: ERA5 and ERA5-Land daily statistics, https://cds.climate.copernicus.eu | Same as above | 0.25° / 0.1° | Free account. This is the official source to cite. |
| **AgERA5** (Copernicus) | Daily surface weather corrected for local terrain | 0.1° | Free account |
| **CHIRPS** v2/v3 (Climate Hazards Center) | Rainfall only | 0.05°, daily | Free, no account |
| **NASA POWER**, https://power.larc.nasa.gov | Temperature, humidity, rainfall, radiation | 0.5° (coarse) | Free, no account |
| **PAGASA** Davao synoptic station, or the CliMap gridded dataset | Station rainfall and temperature | One point / gridded | Request through PAGASA. Free for academic use, according to PAGASA's terms of use. |

## Bottom line

- **Climate is solved.** ERA5 can be downloaded for any period, and it matches CCHAIN's temperature and humidity closely.
- **Cases are the bottleneck.** No public source has weekly Davao City dengue counts after 2022. Getting them requires a formal request to the CESU or RESU XI.
- **Until that data arrives,** the study should train, validate and test within 2008–2022, and list 2023 onward as future validation.

"""Experimental future competition-PR model. No training-plan or gym outcomes are inferred."""
import argparse
import hashlib
import io
import json
import urllib.request
import zipfile
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error
from portable import train_portable

SOURCE = "https://openpowerlifting.gitlab.io/opl-csv/files/openpowerlifting-latest.zip"
LIFTS = ["Best3SquatKg", "Best3BenchKg", "Best3DeadliftKg"]
FEATURES = ["squat", "bench", "deadlift", "months"]


def make_pairs(frame):
    frame = frame.copy()
    frame["Date"] = pd.to_datetime(frame["Date"], errors="coerce")
    for lift in LIFTS:
        frame[lift] = pd.to_numeric(frame[lift], errors="coerce")
    frame = frame.dropna(subset=["Name", "Sex", "Date"] + LIFTS)
    frame = frame[(frame[LIFTS] > 0).all(axis=1)]
    rows = []
    for (name, sex), group in frame.groupby(["Name", "Sex"], sort=False):
        # A meet contributes only information available on its date.
        group = group.sort_values("Date").drop_duplicates("Date", keep="last")
        values = group[LIFTS].cummax().to_numpy(dtype=float)
        dates = group.Date.to_numpy(dtype="datetime64[D]")
        group_id = hashlib.sha256(f"{name}|{sex}".encode()).hexdigest()
        for horizon in [1, 2, 3, 4, 5, 6, 9, 12]:
            days = horizon * 365.25 / 12
            indices = np.searchsorted(dates, dates + np.timedelta64(round(days), "D"))
            for index, future in enumerate(indices):
                candidates = [j for j in [future - 1, future] if index < j < len(dates)]
                if not candidates:
                    continue
                future = min(candidates, key=lambda j: abs(float((dates[j] - dates[index]) / np.timedelta64(1, "D")) - days))
                elapsed = float((dates[future] - dates[index]) / np.timedelta64(1, "D"))
                # Avoid pretending a remote competition is a 1-month observation.
                if abs(elapsed - days) > min(45, days * .35):
                    continue
                rows.append({
                    "group": group_id, "start": str(dates[index]), "end": str(dates[future]),
                    "squat": values[index, 0], "bench": values[index, 1], "deadlift": values[index, 2],
                    "months": elapsed / (365.25 / 12), "horizon": horizon,
                    "target_squat": values[future, 0], "target_bench": values[future, 1], "target_deadlift": values[future, 2],
                })
    return pd.DataFrame(rows)


def split_pairs(pairs):
    if pairs.empty:
        raise ValueError("No repeated-lifter observations at the requested horizons.")
    dates = pd.to_datetime(pairs.end)
    first, second = dates.quantile([.65, .82]).tolist()
    groups = pairs.group.map(lambda value: int(value[:8], 16) % 100)
    train = pairs[(groups < 70) & (dates < first)]
    validation = pairs[(groups >= 70) & (groups < 85) & (pd.to_datetime(pairs.start) >= first) & (dates < second)]
    test = pairs[(groups >= 85) & (pd.to_datetime(pairs.start) >= second)]
    if min(len(train), len(validation), len(test)) < 100:
        raise ValueError("Not enough lifter-separated, time-separated observations to evaluate reliably.")
    return train, validation, test


def train(csv, output, source_sha):
    columns = ["Name", "Sex", "Equipment", "Event", "Date"] + LIFTS
    chunks = []
    for chunk in pd.read_csv(csv, usecols=columns, chunksize=100000, low_memory=False):
        chunks.append(chunk[(chunk.Equipment == "Raw") & (chunk.Event == "SBD")])
    pairs = make_pairs(pd.concat(chunks, ignore_index=True))
    training, validation, testing = split_pairs(pairs)
    training = training.sample(min(30000, len(training)), random_state=42)
    targets = ["target_squat", "target_bench", "target_deadlift"]
    X, y = training[FEATURES].to_numpy(), training[targets].to_numpy()
    candidates = {
        "no_change": None,
        "extra_trees": ExtraTreesRegressor(n_estimators=128, min_samples_leaf=8, max_depth=18, random_state=42, n_jobs=-1),
        "random_forest": RandomForestRegressor(n_estimators=128, min_samples_leaf=8, max_depth=18, random_state=42, n_jobs=-1),
    }
    report = {
        "source": SOURCE, "source_sha256": source_sha,
        "outcome": "future_observed_raw_competition_personal_best",
        "limitations": ["Not a gym-PR or training-plan model", "Same-name identities may be imperfect", "Competitor selection bias", "Missing training, injury, and recovery information"],
        "splits": {"train": len(training), "validation": len(validation), "test": len(testing)},
        "validation_mae_kg": {}, "test_by_horizon": {},
    }
    for name, estimator in candidates.items():
        if estimator is not None:
            estimator.fit(X, y - X[:, :3])
        base = validation[FEATURES].to_numpy()
        prediction = base[:, :3] if estimator is None else base[:, :3] + estimator.predict(base)
        report["validation_mae_kg"][name] = float(mean_absolute_error(validation[targets], prediction))
    selected = min(report["validation_mae_kg"], key=report["validation_mae_kg"].get)
    estimator = candidates[selected]
    report["selected"] = selected
    for horizon, subset in testing.groupby("horizon"):
        base = subset[FEATURES].to_numpy()
        prediction = base[:, :3] if estimator is None else base[:, :3] + estimator.predict(base)
        report["test_by_horizon"][int(horizon)] = {
            "count": len(subset),
            "mae_kg": mean_absolute_error(subset[targets], prediction, multioutput="raw_values").tolist(),
            "no_change_mae_kg": mean_absolute_error(subset[targets], base[:, :3], multioutput="raw_values").tolist(),
        }
    validation_X = validation[FEATURES].to_numpy()
    validation_prediction = validation_X[:, :3] if estimator is None else validation_X[:, :3] + estimator.predict(validation_X)
    residuals = np.abs(validation[targets].to_numpy() - validation_prediction)
    # Empirical validation error bands, not guaranteed personal confidence intervals.
    error_band = np.quantile(residuals, .8, axis=0).tolist()
    output.mkdir(parents=True, exist_ok=True)
    report["browser_test_by_horizon"] = train_portable(training, validation, testing, output)
    joblib.dump({"estimator": estimator, "report": report, "error_band": error_band, "feature_names": FEATURES}, output / "forecast.joblib")
    (output / "evaluation.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).parent / "artifacts")
    arguments = parser.parse_args()
    if arguments.csv:
        with arguments.csv.open("rb") as source:
            digest = hashlib.file_digest(source, "sha256").hexdigest()
        train(arguments.csv, arguments.output, digest)
    else:
        # Keep the published archive in memory; do not extract archive paths.
        with urllib.request.urlopen(SOURCE, timeout=120) as response:
            archive = response.read()
        digest = hashlib.sha256(archive).hexdigest()
        with zipfile.ZipFile(io.BytesIO(archive)) as zipped:
            names = [name for name in zipped.namelist() if name.lower().endswith(".csv")]
            if len(names) != 1:
                raise ValueError("Expected one CSV in the published archive.")
            with zipped.open(names[0]) as csv:
                train(csv, arguments.output, digest)

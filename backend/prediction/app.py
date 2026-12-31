import os
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI(title="Wellnex experimental strength forecast")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:8081").split(","), allow_methods=["POST", "GET"], allow_headers=["Content-Type"])


class ForecastInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    squat: float = Field(gt=0, allow_inf_nan=False)
    bench: float = Field(gt=0, allow_inf_nan=False)
    deadlift: float = Field(gt=0, allow_inf_nan=False)
    months: int = Field(ge=1, le=12, strict=True)


@lru_cache(maxsize=1)
def artifact():
    path = Path(os.getenv("FORECAST_MODEL_PATH", str(Path(__file__).parent / "artifacts" / "forecast.joblib")))
    if not path.is_file():
        raise HTTPException(503, "Forecast model has not been trained and deployed.")
    # Load only an artifact produced by this repository's trusted training workflow.
    return joblib.load(path)


@app.get("/health")
def health():
    model = artifact()
    return {"status": "ready", "model": model["report"]["selected"]}


@app.post("/forecast")
def forecast(data: ForecastInput):
    model = artifact()
    reports = model["report"]["test_by_horizon"]
    supported = sorted(int(key) for key, value in reports.items() if value["count"] >= 30)
    if data.months not in supported:
        raise HTTPException(422, {"message": "This timeline has insufficient held-out evaluation data.", "supported_months": supported})
    current = np.array([[data.squat, data.bench, data.deadlift, data.months]])
    estimate = current[0, :3] if model["estimator"] is None else current[0, :3] + model["estimator"].predict(current)[0]
    if not np.isfinite(estimate).all() or (estimate <= 0).any():
        raise HTTPException(503, "The model returned an invalid forecast.")
    horizon_report = reports.get(data.months, reports.get(str(data.months)))
    return {
        "months": data.months,
        "predicted": dict(zip(["squat", "bench", "deadlift"], estimate.tolist())),
        "validation_error_band_kg": model["error_band"],
        "test_mae_kg": horizon_report["mae_kg"],
        "outcome": model["report"]["outcome"],
        "model": model["report"]["selected"],
        "limitations": model["report"]["limitations"],
    }

# Experimental strength forecasts

This service estimates later observed competition personal bests from earlier records. It does not yet predict gym PRs, prescribe a personalized training program, or recommend a next load from video speed.

The old saved model in the separate wellnex-backend repository predicts best competition attempts from first attempts. That outcome is different from a time-based forecast, so its outputs are no longer presented as future PRs in the new UI.

## Train and evaluate

Use Python 3.11 or newer and install requirements.txt. Run train.py to download the published OpenPowerlifting CSV archive and build repeated-lifter observations. Alternatively, provide a CSV using --csv.

The pipeline filters raw full-power competition entries, computes cumulative personal bests using only information available at each date, and finds later meets near the requested horizons. Lifter groups and dates are separated between training, validation, and test sets. Exact same-name identities may still be imperfect.

Extra Trees and Random Forest models are compared against a no-change baseline on validation MAE. The selected candidate is evaluated on the untouched test set with per-lift and per-horizon errors. Training can select the baseline when candidate models do not improve validation error. No accuracy is claimed before that report exists.

The GitHub Actions workflow runs tests on second. A push with [train] in the commit message, or a manual workflow run, also trains and publishes the model and evaluation report as an Actions artifact. This does not deploy the API.

The same job trains compact forests for the browser. For each lift and month, it chooses a candidate using validation error. The browser uses the current PR as the reference if the chosen candidate fails to beat it on the held-out test. The report records separate browser results under `browser_test_by_horizon`. The workflow checks that the exported browser model matches Python before building the preview.

The [evaluated model from run 52915280486](https://github.com/yeager209904/Wellnex-Fitness-Tracking-App/actions/runs/52915280486) is included in `frontend/lib/bundled-forecast.json`. Browser and Android builds can forecast on-device without a separate API. Set `EXPO_PUBLIC_FORECAST_API_URL` only when intentionally testing a hosted API. At one and six months this model uses the current PR as the reference for all three lifts. At twelve months it supplies estimates for all three lifts.

Training uses data from the [OpenPowerlifting project](https://www.openpowerlifting.org/), available through its [bulk downloads](https://openpowerlifting.gitlab.io/opl-csv/bulk-csv.html). The archive SHA-256 is recorded for provenance.

## Run the API

Download the trusted training artifact into backend/prediction/artifacts, then run the following commands from the repository root.

```sh
python -m pip install -r backend/prediction/requirements.txt
python -m uvicorn backend.prediction.app:app --host 0.0.0.0 --port 8000
```

Set CORS_ORIGINS to the allowed browser origins. Set EXPO_PUBLIC_FORECAST_API_URL in frontend/.env.local to the full reachable URL ending in /forecast. Mobile devices need an address reachable from the device, not the computer's localhost address. Restart Expo after changing public environment variables.

The API returns 503 until a trained artifact is present, and 422 for horizons with fewer than 30 held-out observations. Error bands reflect validation residuals and do not guarantee personalized coverage. API access control and rate limits are required before public production deployment.

## Product work still needed

Collect dated gym PRs, completed sets, loads, reps, effort, training experience, equipment, and recovery information. Those outcomes are needed to evaluate gym progress and build adaptive programming. Competition records alone do not establish the effects of a particular training plan.

Browser video analysis processes a local clip and uses normalized patch correlation after the user selects the bar center. It is a tracking prototype. Real-video validation, automatic rep segmentation, native mobile uploads, and a calibrated per-lifter load–velocity model are still needed before technique grading or next-load suggestions.

import unittest
from unittest.mock import patch

import pandas as pd
from fastapi.testclient import TestClient

from app import app
from train import make_pairs, split_pairs


class PredictionTests(unittest.TestCase):
    def test_pairs_use_current_and_later_competition_personal_bests(self):
        frame = pd.DataFrame([
            {"Name": "Example", "Sex": "M", "Date": date, "Best3SquatKg": squat, "Best3BenchKg": 60, "Best3DeadliftKg": 150}
            for date, squat in [("2020-01-01", 100), ("2020-02-01", 110), ("2020-03-01", 105)]
        ])
        pairs = make_pairs(frame)
        self.assertGreater(len(pairs), 0)
        first = pairs[(pairs.start == "2020-01-01") & (pairs.horizon == 1)].iloc[0]
        self.assertEqual(first.squat, 100)
        self.assertEqual(first.target_squat, 110)
        self.assertTrue((pairs.start < pairs.end).all())

    def test_empty_data_cannot_be_trained(self):
        with self.assertRaises(ValueError):
            split_pairs(pd.DataFrame())

    def test_invalid_requests_are_rejected(self):
        with TestClient(app) as client:
            for bad in [0, -1, "not-a-weight"]:
                self.assertEqual(client.post("/forecast", json={"squat": bad, "bench": 60, "deadlift": 100, "months": 3}).status_code, 422)
            self.assertEqual(client.post("/forecast", json={"squat": 100, "bench": 60, "deadlift": 150, "months": 13}).status_code, 422)

    def test_forecast_contract_uses_evaluated_horizons(self):
        artifact = {"estimator": None, "error_band": [5, 2, 5], "report": {"selected": "no_change", "outcome": "test", "limitations": [], "test_by_horizon": {3: {"count": 100, "mae_kg": [5, 2, 5]}}}}
        with patch("app.artifact", return_value=artifact), TestClient(app) as client:
            response = client.post("/forecast", json={"squat": 100, "bench": 60, "deadlift": 150, "months": 3})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["predicted"]["squat"], 100)
            self.assertEqual(client.post("/forecast", json={"squat": 100, "bench": 60, "deadlift": 150, "months": 1}).status_code, 422)


if __name__ == "__main__":
    unittest.main()

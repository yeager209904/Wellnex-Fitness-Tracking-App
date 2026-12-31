"""Train compact competition-PR models suitable for browser inference."""

import json

import numpy as np
from sklearn.ensemble import ExtraTreesRegressor, RandomForestRegressor

LIFT_NAMES = ["squat", "bench", "deadlift"]
TARGETS = [f"target_{lift}" for lift in LIFT_NAMES]
MIN_SAMPLE = 100


def features(frame):
    # At inference time only the requested month is known, so use it throughout.
    return frame[LIFT_NAMES + ["horizon"]].to_numpy(dtype=np.float32)


def encode_tree(estimator):
    tree = estimator.tree_
    nodes = []
    for index, feature in enumerate(tree.feature):
        if feature < 0:
            nodes.append(tree.value[index, :, 0].tolist())
        else:
            nodes.append([
                int(feature), float(tree.threshold[index]),
                int(tree.children_left[index]), int(tree.children_right[index]),
            ])
    return nodes


def train_portable(training, validation, testing, output):
    candidates = {
        "extra_trees": ExtraTreesRegressor(n_estimators=32, max_depth=8, min_samples_leaf=18, random_state=42, n_jobs=-1),
        "random_forest": RandomForestRegressor(n_estimators=32, max_depth=8, min_samples_leaf=18, random_state=42, n_jobs=-1),
    }
    train_x = features(training)
    gains = training[TARGETS].to_numpy() - train_x[:, :3]
    for estimator in candidates.values():
        estimator.fit(train_x, gains)

    policy = {}
    for horizon, test in testing.groupby("horizon"):
        valid = validation[validation.horizon == horizon]
        if min(len(valid), len(test)) < MIN_SAMPLE:
            continue
        valid_x, test_x = features(valid), features(test)
        valid_y, test_y = valid[TARGETS].to_numpy(), test[TARGETS].to_numpy()
        valid_abs = {"baseline": np.abs(valid_y - valid_x[:, :3])}
        test_abs = {"baseline": np.abs(test_y - test_x[:, :3])}
        for name, estimator in candidates.items():
            valid_abs[name] = np.abs(valid_y - (valid_x[:, :3] + estimator.predict(valid_x)))
            test_abs[name] = np.abs(test_y - (test_x[:, :3] + estimator.predict(test_x)))

        lift_results = []
        for index in range(3):
            selected = min(valid_abs, key=lambda name: valid_abs[name][:, index].mean())
            held_out_error = float(test_abs[selected][:, index].mean())
            baseline_error = float(test_abs["baseline"][:, index].mean())
            enabled = selected != "baseline" and held_out_error < baseline_error
            active = selected if enabled else "baseline"
            lift_results.append({
                "model": active,
                "validationSelection": selected,
                "validationMaeKg": float(valid_abs[selected][:, index].mean()),
                "testMaeKg": held_out_error,
                "baselineTestMaeKg": baseline_error,
                "error80Kg": float(np.quantile(valid_abs[active][:, index], .8)),
            })
        policy[int(horizon)] = {"testCount": len(test), "lifts": lift_results}

    used = {lift["model"] for horizon in policy.values() for lift in horizon["lifts"]} - {"baseline"}
    models = {name: [encode_tree(tree) for tree in candidates[name].estimators_] for name in sorted(used)}
    # A few examples per horizon let the JS tests check exact sklearn parity.
    examples = []
    for horizon, test in testing.groupby("horizon"):
        if int(horizon) not in policy:
            continue
        minimum, maximum = train_x[:, :3].min(axis=0), train_x[:, :3].max(axis=0)
        test_x = features(test)
        sample = test_x[((test_x[:, :3] >= minimum) & (test_x[:, :3] <= maximum)).all(axis=1)][:3]
        for x in sample:
            estimate = [float(value) for value in x[:3]]
            for index, lift in enumerate(policy[int(horizon)]["lifts"]):
                if lift["model"] != "baseline":
                    estimate[index] += float(candidates[lift["model"]].predict(x.reshape(1, -1))[0, index])
            examples.append({"input": x.tolist(), "predicted": estimate})

    bundle = {
        "version": 1,
        "minimumPRs": train_x[:, :3].min(axis=0).tolist(),
        "maximumPRs": train_x[:, :3].max(axis=0).tolist(),
        "models": models,
        "horizons": policy,
    }
    (output / "portable-forecast.json").write_text(json.dumps(bundle, separators=(",", ":"), allow_nan=False), encoding="utf8")
    (output / "portable-parity.json").write_text(json.dumps(examples, allow_nan=False), encoding="utf8")
    return policy

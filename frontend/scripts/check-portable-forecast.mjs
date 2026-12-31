import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estimateWithPortableModel } from "../lib/portable-forecast.ts";

const bundle = JSON.parse(readFileSync(process.argv[2], "utf8"));
const cases = JSON.parse(readFileSync(process.argv[3], "utf8"));
assert.equal(bundle.version, 1);
for (const months of [1, 6, 12]) assert.ok(bundle.horizons[months]);
assert.ok(Object.keys(bundle.models).length, "Expected at least one model to beat the baseline");
assert.ok(cases.length >= 9, "Expected examples covering multiple timelines");
for (const { input: [squat, bench, deadlift, months], predicted } of cases) {
  const actual = estimateWithPortableModel(bundle, { squat, bench, deadlift }, months).predicted;
  for (const [index, key] of ["squat", "bench", "deadlift"].entries()) {
    assert.ok(Math.abs(actual[key] - predicted[index]) < 1e-7, key + " differs from sklearn at month " + months);
  }
}
console.log("Browser and sklearn predictions matched across " + cases.length + " cases.");

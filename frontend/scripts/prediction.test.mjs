import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePRs, parsePrediction, requestPrediction } from '../lib/prediction.ts';
import { buildGoalPlan } from '../lib/training-plan.ts';
import { trackBar, measurePath } from '../lib/bar-tracking.ts';
import { estimateWithPortableModel } from '../lib/portable-forecast.ts';

const current = { squat: 100, bench: 60, deadlift: 140 };
const response = { Best3SquatKg: 110, Best3BenchKg: 65, Best3DeadliftKg: 130 };
test('accept positive decimal PRs and trim spaces', () => {
  assert.deepEqual(parsePRs({ squat: ' 100.5 ', bench: '60', deadlift: '140' }), { ...current, squat: 100.5 });
});
test('reject blank, negative, zero, nonfinite, and partial numeric values', () => {
  for (const squat of ['', '0', '-1', 'Infinity', '12kg', 'NaN', '1,000', '1e999']) {
    assert.throws(() => parsePRs({ squat, bench: '60', deadlift: '140' }));
  }
});
test('keep lower model outputs unchanged', () => {
  assert.deepEqual(parsePrediction(response), { squat: 110, bench: 65, deadlift: 130 });
});
test('reject incomplete and malformed model results', () => {
  for (const data of [null, [], {}, { ...response, Best3SquatKg: '110' }, { ...response, Best3BenchKg: NaN }, { ...response, Best3DeadliftKg: 0 }]) {
    assert.throws(() => parsePrediction(data));
  }
});
test('send the exact input contract', async () => {
  const predicted = await requestPrediction(current, { endpoint: 'https://example.com/predict', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://example.com/predict');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { Squat1Kg: 100, Bench1Kg: 60, Deadlift1Kg: 140 });
    return { ok: true, json: async () => response };
  } });
  assert.equal(predicted.deadlift, 130);
});
test('expose HTTP failures and unreadable responses', async () => {
  for (const status of [422, 429, 500]) {
    await assert.rejects(requestPrediction(current, { endpoint: 'https://example.com/predict', fetchImpl: async () => ({ ok: false, status }) }));
  }
  await assert.rejects(requestPrediction(current, { endpoint: 'https://example.com/predict', fetchImpl: async () => ({ ok: true, json: async () => { throw new SyntaxError(); } }) }), /unreadable/);
});
test('timeouts abort pending requests', async () => {
  await assert.rejects(requestPrediction(current, { endpoint: 'https://example.com/predict', timeoutMs: 5, fetchImpl: async (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('aborted')));
  }) }), /too long/);
});
test('invalid endpoints fail before making requests', async () => {
  await assert.rejects(requestPrediction(current, { endpoint: 'file:///local' }), /HTTP or HTTPS/);
});
test('goal milestones end at the user-selected target for supported horizons', () => {
  const target = { squat: 120, bench: 70, deadlift: 160 };
  for (const months of [1, 3, 6, 12]) {
    const plan = buildGoalPlan(current, target, months, 3);
    assert.deepEqual(plan.milestones.at(-1).lifts, target);
    assert.equal(plan.milestones.length, months);
    assert.equal(plan.sessions.length, 3);
  }
});
test('invalid and unchanged goals are rejected', () => {
  assert.throws(() => buildGoalPlan(current, current, 3, 3));
  assert.throws(() => buildGoalPlan(current, { ...current, squat: 50 }, 3, 3));
  assert.throws(() => buildGoalPlan(current, { ...current, squat: 120 }, 0, 3));
  assert.throws(() => buildGoalPlan(current, { ...current, squat: 120 }, 3, 7));
});
test('forecasts send the horizon and validate the returned timeline', async () => {
  const predicted = { squat: 110, bench: 65, deadlift: 150 };
  assert.deepEqual(await requestPrediction(current, { endpoint: 'https://example.com/forecast', months: 6, fetchImpl: async (_url, options) => {
    assert.deepEqual(JSON.parse(options.body), { ...current, months: 6 });
    return { ok: true, json: async () => ({ months: 6, predicted }) };
  } }), predicted);
  await assert.rejects(requestPrediction(current, { endpoint: 'https://example.com/forecast', months: 6, fetchImpl: async () => ({ ok: true, json: async () => ({ months: 12, predicted }) }) }), /timeline/);
});
test('bar tracker follows a translated textured patch', () => {
  const previous = { width: 60, height: 60, data: new Uint8ClampedArray(3600).fill(100) };
  const next = { width: 60, height: 60, data: new Uint8ClampedArray(3600).fill(100) };
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
    const value = ((x + 9) * 37 + (y + 7) * 71 + x * y * 19) % 255;
    previous.data[(25 + y) * 60 + 25 + x] = value;
    next.data[(21 + y) * 60 + 28 + x] = value;
  }
  const tracked = trackBar(previous, next, { x: 25, y: 25 }, 10);
  assert.equal(tracked.x, 28); assert.equal(tracked.y, 21);
  assert.ok(tracked.confidence > .99);
});
test('bar tracker rejects flat regions and incompatible frames', () => {
  const flat = { width: 30, height: 30, data: new Uint8ClampedArray(900).fill(80) };
  assert.equal(trackBar(flat, flat, { x: 15, y: 15 }), null);
  assert.throws(() => trackBar(flat, { ...flat, width: 40 }, { x: 15, y: 15 }));
});
test('speed is only reported with calibration and valid timestamps', () => {
  const points = [{ x: 10, y: 100, time: 0, confidence: 1 }, { x: 15, y: 0, time: 1, confidence: 1 }];
  assert.equal(measurePath(points).peakVerticalSpeed, null);
  assert.deepEqual(measurePath(points, .01), { horizontalPixels: 5, peakVerticalSpeed: 1 });
});
test('on-device forecasts apply tree gains only to lifts that pass the baseline comparison', () => {
  const result = (model) => ({ model, testMaeKg: 3, baselineTestMaeKg: 4, error80Kg: 6 });
  const bundle = {
    version: 1,
    minimumPRs: [20, 20, 20], maximumPRs: [400, 300, 450],
    models: { trees: [[[0, 99, 1, 2], [2, 2, 2], [4, 4, 4]], [[8, 8, 8]]] },
    horizons: { 12: { testCount: 150, lifts: [result('trees'), result('baseline'), result('trees')] } },
  };
  assert.deepEqual(estimateWithPortableModel(bundle, current, 12).predicted, { squat: 106, bench: 60, deadlift: 146 });
  assert.throws(() => estimateWithPortableModel(bundle, current, 1), /insufficient/);
  assert.throws(() => estimateWithPortableModel(bundle, { ...current, squat: 401 }, 12), /outside/);
});

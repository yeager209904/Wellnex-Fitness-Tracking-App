import type { Lifts } from "./prediction";

export const liftKeys = ["squat", "bench", "deadlift"] as const;
type Triplet = [number, number, number];
type Node = Triplet | [feature: number, threshold: number, left: number, right: number];
export type LiftEvaluation = {
  model: string;
  testMaeKg: number;
  baselineTestMaeKg: number;
  error80Kg: number;
};

export type PortableForecast = {
  version: 1;
  minimumPRs: Triplet;
  maximumPRs: Triplet;
  models: Record<string, Node[][]>;
  horizons: Record<string, { testCount: number; lifts: LiftEvaluation[] }>;
};

function getLeaf(tree: Node[], inputs: number[]): Triplet {
  let index = 0;
  for (let depth = 0; depth < 64; depth++) {
    const node = tree[index];
    if (!node) break;
    if (node.length === 3) return node;
    const [feature, threshold, left, right] = node;
    index = inputs[feature] <= threshold ? left : right;
  }
  throw new Error("The forecast model contains an invalid tree.");
}

export function estimateWithPortableModel(model: PortableForecast, current: Lifts, months: number) {
  const horizon = model.horizons[months];
  if (!horizon || horizon.lifts.length !== liftKeys.length) {
    throw new Error("There is insufficient evaluation data for that timeline.");
  }
  const inputs = [...liftKeys.map((key, index) => {
    const value = current[key];
    const min = model.minimumPRs[index];
    const max = model.maximumPRs[index];
    if (!Number.isFinite(value) || value < min || value > max) {
      const name = key === "bench" ? "Bench press" : key[0].toUpperCase() + key.slice(1);
      throw new Error(`${name} is outside the forecast range of ${min}–${max} kg. Check the weight and units.`);
    }
    // The training library routes tree inputs using single-precision floats.
    return Math.fround(value);
  }), months];
  const estimatedGains = new Map<string, Triplet>();
  const predicted = { ...current };
  for (const [index, lift] of horizon.lifts.entries()) {
    if (lift.model === "baseline") continue;
    let gains = estimatedGains.get(lift.model);
    if (!gains) {
      const forest = model.models[lift.model];
      if (!forest?.length) throw new Error("The forecast model is incomplete.");
      const sums: Triplet = [0, 0, 0];
      for (const tree of forest) {
        getLeaf(tree, inputs).forEach((gain, i) => { sums[i] += gain; });
      }
      gains = [sums[0] / forest.length, sums[1] / forest.length, sums[2] / forest.length];
      estimatedGains.set(lift.model, gains);
    }
    predicted[liftKeys[index]] += gains[index];
  }
  return { predicted, evaluation: horizon.lifts };
}

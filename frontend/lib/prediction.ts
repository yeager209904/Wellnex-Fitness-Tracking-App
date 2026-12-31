export type Lifts = { squat: number; bench: number; deadlift: number };
export type LiftFields = { squat: string; bench: string; deadlift: string };

export function parsePRs(fields: LiftFields): Lifts {
  const result = {} as Lifts;
  for (const key of ["squat", "bench", "deadlift"] as const) {
    const value = fields[key].trim();
    if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(Number(value)) || Number(value) <= 0) {
      throw new Error(`Enter a positive ${key} PR in kilograms, using a decimal point if needed.`);
    }
    result[key] = Number(value);
  }
  return result;
}

export function parsePrediction(value: unknown): Lifts {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The prediction service returned an invalid result.");
  }
  const data = value as Record<string, unknown>;
  const keys = { squat: "Best3SquatKg", bench: "Best3BenchKg", deadlift: "Best3DeadliftKg" } as const;
  const result = {} as Lifts;
  for (const lift of ["squat", "bench", "deadlift"] as const) {
    const number = data[keys[lift]];
    if (typeof number !== "number" || !Number.isFinite(number) || number <= 0) {
      throw new Error(`The prediction service returned an invalid ${lift} result.`);
    }
    result[lift] = number;
  }
  return result;
}

export async function requestPrediction(
  current: Lifts,
  options: { endpoint: string; months?: number; signal?: AbortSignal; timeoutMs?: number; fetchImpl?: typeof fetch },
): Promise<Lifts> {
  // Validate callers as well as text fields before sending a request.
  parsePRs({ squat: String(current.squat), bench: String(current.bench), deadlift: String(current.deadlift) });
  if (options.months !== undefined && (!Number.isInteger(options.months) || options.months < 1 || options.months > 12)) {
    throw new Error("Choose a timeline between 1 and 12 months.");
  }
  let url: URL;
  try { url = new URL(options.endpoint); } catch { throw new Error("The prediction API URL is not configured correctly."); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("The prediction API URL must use HTTP or HTTPS without credentials.");
  }
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort);
  if (options.signal?.aborted) controller.abort();
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? 60000);
  try {
    const response = await (options.fetchImpl ?? fetch)(url.toString(), {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(options.months === undefined
        ? { Squat1Kg: current.squat, Bench1Kg: current.bench, Deadlift1Kg: current.deadlift }
        : { ...current, months: options.months }),
    });
    if (!response.ok) {
      if (response.status === 422) throw new Error("The prediction service rejected these PRs. Check the inputs and API version.");
      if (response.status === 429) throw new Error("The prediction service is busy. Please try again shortly.");
      throw new Error(`The prediction service is unavailable (HTTP ${response.status}). Please try again.`);
    }
    let data: unknown;
    try { data = await response.json(); } catch { throw new Error("The prediction service returned unreadable data."); }
    if (options.months !== undefined) {
      const forecast = data as { months?: unknown; predicted?: Record<string, unknown> } | null;
      if (forecast?.months !== options.months || !forecast.predicted) throw new Error("The forecast service returned an invalid timeline.");
      return parsePrediction({ Best3SquatKg: forecast.predicted.squat, Best3BenchKg: forecast.predicted.bench, Best3DeadliftKg: forecast.predicted.deadlift });
    }
    return parsePrediction(data);
  } catch (error) {
    if (timedOut) throw new Error("The prediction service took too long to respond. Please try again.");
    if (options.signal?.aborted) throw new Error("Prediction cancelled.");
    if (error instanceof TypeError) throw new Error("Could not connect to the prediction service. Check your connection and API URL.");
    throw error;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}

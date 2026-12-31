import type { Lifts } from "./prediction";

export type GoalPlan = ReturnType<typeof buildGoalPlan>;

export function buildGoalPlan(current: Lifts, target: Lifts, months: number, daysPerWeek: number) {
  if (!Number.isInteger(months) || months < 1 || months > 12) throw new Error("Choose a timeline between 1 and 12 months.");
  if (![2, 3, 4].includes(daysPerWeek)) throw new Error("Choose 2, 3, or 4 training days per week.");
  for (const key of ["squat", "bench", "deadlift"] as const) {
    if (![current[key], target[key]].every((value) => Number.isFinite(value) && value > 0)) throw new Error("All PRs and targets must be positive numbers.");
    if (target[key] < current[key]) throw new Error("Choose targets at or above your current PRs.");
  }
  if (Object.keys(current).every((key) => target[key as keyof Lifts] === current[key as keyof Lifts])) {
    throw new Error("Choose a higher target for at least one lift.");
  }
  const milestones = Array.from({ length: months }, (_, index) => {
    const progress = (index + 1) / months;
    const lifts = {} as Lifts;
    for (const key of ["squat", "bench", "deadlift"] as const) {
      lifts[key] = Math.round((current[key] + (target[key] - current[key]) * progress) * 100) / 100;
    }
    return { month: index + 1, lifts };
  });
  const sessions = [
    { name: "Session A", lifts: ["squat", "bench"] },
    { name: "Session B", lifts: ["deadlift", "bench"] },
    { name: "Session C", lifts: ["squat", "bench"] },
    { name: "Session D", lifts: ["deadlift", "bench"] },
  ].slice(0, daysPerWeek);
  return { current, target, months, daysPerWeek, milestones, sessions };
}

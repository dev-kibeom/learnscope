import { arrows, move, original as world } from "./grid.ts";
import { defaults, random } from "./qLearning.ts";
import { normalizeWeights, pick } from "./walk.ts";

// Only the fixed introductory map is evaluated. Cache transitions, never returns.
const transitions = Array.from({ length: world.size ** 2 }, (_, s) =>
  arrows.map((_, a) => move(world, s, a)),
);
export const origins = transitions
  .map((_, s) => s)
  .filter((s) => s !== world.goal && !world.risks.includes(s) && !world.walls.includes(s));

type Totals = { sum: number; steps: number; goals: number; risks: number };
export type Estimate = {
  n: number;
  policy: Totals;
  actions: Totals[];
  probabilities: number[];
  trend: { direct: number; weighted: number }[];
};
export type Estimates = Partial<Record<number, Estimate>>;
const empty = (): Totals => ({ sum: 0, steps: 0, goals: 0, risks: 0 });

export function sampleValues(
  previous: Estimates,
  starts: number[],
  weights: number[],
  local: Record<number, number[]>,
  gamma: number,
  seed: number,
) {
  const rows = transitions.map((_, s) => normalizeWeights(local[s] ?? weights));
  const rng = { rng: seed };
  const cells = { ...previous };
  const discounts = Array.from({ length: defaults.limit }, (_, i) => gamma ** i);
  // A fixed first action consumes one step of the same horizon as a policy draw.
  function episode(start: number, totals: Totals, first?: number) {
    let s = start;
    let score = 0;
    for (let i = 0; i < defaults.limit; i++) {
      const row = rows[s];
      if (!row) return s;
      const action = i === 0 && first !== undefined ? first : pick(row, random(rng));
      const event = transitions[s][action];
      totals.steps++;
      score += discounts[i] * event.reward;
      if (event.terminal) {
        if (event.success) totals.goals++;
        else totals.risks++;
        break;
      }
      s = event.next;
    }
    totals.sum += score;
  }
  for (const s of starts) {
    const probabilities = rows[s];
    if (!probabilities) return { invalid: s };
    const prior = previous[s];
    const policy = prior ? { ...prior.policy } : empty();
    const actions = prior ? prior.actions.map((t) => ({ ...t })) : arrows.map(empty);
    const trend: Estimate["trend"] = [];
    let n = prior?.n ?? 0;
    for (let i = 0; i < 100; i++) {
      const invalid = episode(s, policy);
      if (invalid !== undefined) return { invalid };
      for (const [a, totals] of actions.entries()) {
        const invalid = episode(s, totals, a);
        if (invalid !== undefined) return { invalid };
      }
      n++;
      const weighted = actions.reduce((sum, t, a) => sum + (probabilities[a] * t.sum) / n, 0);
      trend.push({ direct: policy.sum / n, weighted });
    }
    cells[s] = { n, policy, actions, probabilities, trend };
  }
  return { cells, rng: rng.rng };
}

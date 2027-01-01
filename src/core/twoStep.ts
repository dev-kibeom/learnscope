import { best, defaults, random } from "./qLearning.ts";

export const rewards = [6, -6];
export const discount = 0.9;
export const rate = 0.2;
export const finish = 2;
export const methods = ["MC", "SARSA", "Q-Learning"] as const;

export function train(method: (typeof methods)[number], epsilon: number, episodes: number) {
  const seed = { rng: defaults.seed };
  const start = [0, 0],
    next = [0, 0];
  const visits = [0, 0],
    nextVisits = [0, 0];
  function choose(row: number[]) {
    const options = random(seed) < epsilon ? [0, 1] : best(row);
    return options[Math.floor(random(seed) * options.length)];
  }
  function learn(row: number[], counts: number[], action: number, target: number) {
    counts[action]++;
    const alpha = method === "MC" ? 1 / counts[action] : rate;
    row[action] += alpha * (target - row[action]);
  }
  for (let i = 0; i < episodes; i++) {
    const action = choose(start);
    if (action === 0) {
      learn(start, visits, action, finish);
      continue;
    }
    const choice = choose(next);
    const reward = rewards[choice];
    const future = method === "MC" ? reward : method === "SARSA" ? next[choice] : Math.max(...next);
    learn(start, visits, action, discount * future);
    learn(next, nextVisits, choice, reward);
  }
  return { start, visits, next };
}

import { move, original } from "./grid.ts";
import { defaults, random } from "./qLearning.ts";

export type WalkStep = ReturnType<typeof move> & {
  from: number;
  action: number;
  step: number;
  total: number;
  draw?: number;
  probabilities?: number[];
};
export type WalkState = {
  start: number;
  position: number;
  last?: WalkStep;
  history: WalkStep[];
  rng: number;
};

export function begin(start: number): WalkState {
  return { start, position: start, history: [], rng: defaults.seed };
}

export function pick(probabilities: number[], draw: number) {
  let upper = 0;
  const index = probabilities.findIndex((p) => {
    upper += p;
    return upper > draw;
  });
  return index < 0 ? probabilities.findLastIndex((p) => p > 0) : index;
}

export function takeStep(prev: WalkState, choice: number | number[], limited: boolean): WalkState {
  if (prev.last?.terminal || (limited && prev.history.length >= defaults.limit)) return prev;
  const next = { ...prev };
  const probabilities = typeof choice === "number" ? undefined : choice;
  let draw: number | undefined;
  let action: number;
  if (typeof choice === "number") action = choice;
  else {
    draw = random(next);
    action = pick(choice, draw);
  }
  const result = move(original, prev.position, action);
  const last = {
    ...result,
    from: prev.position,
    action,
    draw,
    probabilities,
    step: (prev.last?.step ?? 0) + 1,
    total: (prev.last?.total ?? 0) + result.reward,
  };
  // Later lessons can replay the first episode up to the standard step limit.
  if (last.step <= defaults.limit) next.history = [...prev.history, last];
  return { ...next, position: result.next, last };
}

export function contributions(history: WalkStep[], gamma: number) {
  return history.map(({ reward, step }) => reward * gamma ** (step - 1));
}

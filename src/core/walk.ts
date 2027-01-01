import { move, original, type World } from "./grid.ts";
import { defaults, random } from "./qLearning.ts";

export type WalkStep = ReturnType<typeof move> & {
  from: number;
  action: number;
  step: number;
  total: number;
  draw?: number;
  rngBefore: number;
  probabilities?: number[];
  wall?: { cell: number; chance: number; draw: number };
};
export type WalkState = {
  world: World;
  attempts: number;
  broken: number;
  start: number;
  position: number;
  last?: WalkStep;
  history: WalkStep[];
  rng: number;
};

export function begin(start: number, world = original): WalkState {
  return {
    world,
    attempts: 0,
    broken: 0,
    start,
    position: start,
    history: [],
    rng: defaults.seed,
  };
}

export function pick(probabilities: number[], draw: number) {
  let upper = 0;
  const index = probabilities.findIndex((p) => {
    upper += p;
    return upper > draw;
  });
  return index < 0 ? probabilities.findLastIndex((p) => p > 0) : index;
}

export function previewMove(world: World, from: number, action: number) {
  const normal = move(world, from, action);
  if (!normal.blocked) return { normal };
  const open = move({ ...world, walls: [] }, from, action);
  return { normal, open: open.blocked ? undefined : open };
}

export function tryWall(rng: { rng: number }, chance: number) {
  const draw = random(rng);
  return { draw, broken: draw < chance };
}

export function takeStep(
  prev: WalkState,
  choice: number | number[],
  limited: boolean,
  chance?: number,
): WalkState {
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
  const { normal, open } = previewMove(prev.world, prev.position, action);
  let wall: WalkStep["wall"];
  let result = normal;
  if (open && chance !== undefined) {
    const trial = tryWall(next, chance);
    wall = { cell: open.next, chance, draw: trial.draw };
    next.attempts++;
    if (trial.broken) {
      next.broken++;
      result = open;
      next.world = { ...prev.world, walls: prev.world.walls.filter((i) => i !== open.next) };
    }
  }
  const last = {
    ...result,
    wall,
    from: prev.position,
    rngBefore: prev.rng,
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

// Work back from the terminal state on A → B → C → goal.
export function bellmanPath(prize: number, gamma: number) {
  const rewards = [prize, original.cost, original.cost];
  const values = [0];
  for (const reward of rewards) values.push(reward + gamma * values[values.length - 1]);
  return { rewards, values };
}

export function weightFor(step: number, gamma: number) {
  return gamma ** (step - 1);
}

export function contributions(history: WalkStep[], gamma: number) {
  return history.map((step) => step.reward * weightFor(step.step, gamma));
}

// The fixed map has reversible moves between traversable cells. Count backwards from the goal.
function distancesToGoal(map: World, goal: number, avoidRisk = false) {
  const distances = Array(map.size ** 2).fill(Infinity) as number[];
  const queue = [goal];
  distances[goal] = 0;
  for (const cell of queue) {
    if (avoidRisk && map.risks.includes(cell)) continue;
    for (const action of [0, 1, 2, 3]) {
      const { next, terminal } = move(map, cell, action);
      if (terminal || Number.isFinite(distances[next])) continue;
      distances[next] = distances[cell] + 1;
      queue.push(next);
    }
  }
  return distances;
}
const distances = distancesToGoal(original, original.goal);

export const choiceWorld = {
  ...original,
  start: 2,
  prize: 50,
  cost: 0,
  extraGoal: { cell: original.start, prize: original.prize },
};
// Work backwards along routes that avoid entering a risk or ending at the other goal.
const choices = [{ cell: choiceWorld.goal, prize: choiceWorld.prize }, choiceWorld.extraGoal].map(
  ({ cell, prize }) => ({ cell, prize, steps: distancesToGoal(choiceWorld, cell, true) }),
);
export function compareGoals(start: number, gamma: number) {
  return choices.map(({ cell, prize, steps }) => ({
    cell,
    prize,
    steps: steps[start],
    value: prize * weightFor(steps[start], gamma),
  }));
}

export function replay(route: WalkState, map: World) {
  return route.history.reduce(
    (walk, step) => takeStep(walk, step.action, true),
    begin(route.start, map),
  );
}

export function goalTiming(state: WalkState, gamma: number) {
  const earliest = distances[state.start];
  const arrival = state.history.length + distances[state.position];
  if (arrival > defaults.limit) return;
  const value = (step: number) => original.prize * weightFor(step, gamma);
  return { earliest, arrival, direct: value(earliest), current: value(arrival) };
}

export function rewindPolicy(state: WalkState): WalkState {
  if (!state.last) return state;
  const history = state.history.slice(0, -1);
  return {
    ...state,
    position: state.last.from,
    rng: state.last.rngBefore,
    history,
    last: history.at(-1),
  };
}

export function normalizeWeights(row: number[]) {
  const sum = row.reduce((a, b) => a + b, 0);
  return sum ? row.map((v) => v / sum) : undefined;
}

export function evaluatePolicy(
  start: number,
  weights: number[],
  local: Record<number, number[]>,
  gamma: number,
  rng = defaults.seed,
) {
  const rows = Array.from({ length: original.size ** 2 }, (_, i) =>
    normalizeWeights(local[i] ?? weights),
  );
  const counts = [0, 0, 0, 0];
  let goals = 0,
    risks = 0,
    moves = 0,
    score = 0;
  const episodes = 100;
  for (let i = 0; i < episodes; i++) {
    let state = begin(start);
    state.rng = rng;
    while (!state.last?.terminal && state.history.length < defaults.limit) {
      const row = rows[state.position];
      if (!row) return { invalid: state.position };
      state = takeStep(state, row, true);
    }
    rng = state.rng;
    if (state.last?.success) goals++;
    if (state.history.some((step) => step.danger)) risks++;
    moves += state.history.length;
    for (const step of state.history) counts[step.action]++;
    score += contributions(state.history, gamma).reduce((a, b) => a + b, 0);
  }
  return { rng, episodes, goals, risks, moves, score, counts };
}

import { useEffect, useRef, useState } from "react";
import { defaults } from "../core/qLearning";
import { type Estimates, origins, sampleValues } from "../core/valueExperiment";
import { evaluatePolicy } from "../core/walk";
import type { GridMemory } from "./demoControls";

export function usePolicyBatch(
  values: boolean,
  memory: GridMemory,
  start: number,
  weights: number[],
  local: Record<number, number[]>,
  gamma: number,
) {
  const saved = values ? memory.values : undefined;
  const [cells, setCells] = useState<Estimates>(saved?.cells ?? {});
  const [invalid, setInvalid] = useState<number>();
  const batchRng = useRef(saved?.rng ?? defaults.seed);
  useEffect(() => {
    if (values) memory.values = { start, cells, weights, local, gamma, rng: batchRng.current };
  }, [values, memory, start, cells, weights, local, gamma]);
  const [batch, setBatch] = useState<ReturnType<typeof evaluatePolicy>>();
  function clearBatch() {
    batchRng.current = defaults.seed;
    if (values) {
      setCells({});
      setInvalid(undefined);
    }
    setBatch(undefined);
  }
  function resetBatch(restarting: boolean) {
    if (values) {
      setInvalid(undefined);
      if (restarting) setCells({});
    } else if (restarting) setBatch(undefined);
    else clearBatch();
  }
  const valuePanel = useRef<HTMLDivElement>(null);
  function estimate(all: boolean) {
    if (!values) {
      const result = evaluatePolicy(start, weights, local, gamma, batchRng.current);
      if (result.rng !== undefined) batchRng.current = result.rng;
      setBatch(result);
      return;
    }
    const next = sampleValues(
      cells,
      all ? origins : [start],
      weights,
      local,
      gamma,
      batchRng.current,
    );
    setInvalid(next.invalid);
    if (next.cells) {
      batchRng.current = next.rng;
      setCells(next.cells);
      if (!all)
        requestAnimationFrame(() => valuePanel.current?.scrollIntoView({ block: "nearest" }));
    }
  }
  return { cells, batch, invalid, valuePanel, estimate, clearBatch, resetBatch };
}

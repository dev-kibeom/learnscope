import { Fragment, type ReactNode, useState } from "react";
import type { ReadingPart, Slot } from "../core/content";
import { original } from "../core/grid";
import { evaluatePolicy } from "../core/walk";
import { GridDemo, type GridMemory } from "./gridDemo";
import { Article } from "./text";
import { ActionComparison, compareStarts, FirstChoice, StartComparison } from "./valueFigures";

function PolicyComparison({ caption }: { caption: string }) {
  const [runs, setRuns] = useState<ReturnType<typeof evaluatePolicy>[]>([]);
  function compare() {
    setRuns(
      [
        [1, 1, 1, 1],
        [4, 4, 1, 1],
      ].map((weights, i) => evaluatePolicy(original.start, weights, {}, 0.9, runs[i]?.rng)),
    );
  }
  return (
    <figure className="value-figure">
      <figcaption>
        <small>직접 해 보기</small>
        {caption}
      </figcaption>
      <div className="row">
        <button type="button" onClick={compare}>
          두 정책 100회씩 비교
        </button>
        <small>(5, 1)에서 출발 · γ = 0.9 · 최근 100회</small>
      </div>
      {runs.length > 0 && (
        <table className="article-table" aria-live="polite">
          <thead>
            <tr>
              <th>정책</th>
              <th>목표 도달</th>
              <th>위험 진입</th>
              <th>평균 리턴</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run, i) => {
              const name = i === 0 ? "균등 무작위" : "위·오른쪽 선호";
              return (
                run.score !== undefined && (
                  <tr key={name}>
                    <th>{name}</th>
                    <td>{run.goals}%</td>
                    <td>{run.risks}%</td>
                    <td>{(run.score / run.episodes).toFixed(2)}점</td>
                  </tr>
                )
              );
            })}
          </tbody>
        </table>
      )}
    </figure>
  );
}

export function PracticeSequence({
  parts,
  materials,
  go,
  memory,
}: {
  parts: ReadingPart[];
  materials: Record<Slot, ReactNode>;
  go: (id: string) => void;
  memory: GridMemory;
}) {
  const [study, choose] = useState(() =>
    parts.some((p) => p.type === "practice" && (p.name === "starts" || p.name === "actions"))
      ? compareStarts()
      : undefined,
  );
  return parts.map((part) => {
    if (part.type === "slot") return <Fragment key={part.name}>{materials[part.name]}</Fragment>;
    if (part.type === "markdown") return <Article key={part.offset} text={part.tokens} go={go} />;
    const props = { caption: part.title };
    switch (part.name) {
      case "compare-policies":
        return <PolicyComparison key={part.offset} {...props} />;
      case "starts":
        if (part.repeated) return <StartComparison key={part.offset} {...props} />;
        return <StartComparison key={part.offset} {...props} study={study} onChange={choose} />;
      case "actions":
        return study && <ActionComparison key={part.offset} {...props} study={study} />;
      case "first-choice":
        return <FirstChoice key={part.offset} {...props} />;
      default:
        return (
          <GridDemo
            key={part.offset}
            kind={part.name}
            title={part.title}
            memory={part.repeated ? undefined : memory}
          />
        );
    }
  });
}

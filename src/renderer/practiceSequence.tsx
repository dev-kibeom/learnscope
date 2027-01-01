import { Fragment, type ReactNode, useState } from "react";
import type { ReadingPart, Slot } from "../core/content";
import { Delivery } from "./delivery";
import { EstimateFilm, JourneyFilm, RouteFilm } from "./gridAnimations";
import { GridDemo, type GridMemory } from "./gridDemo";
import { PolicyComparison } from "./policyComparison";
import { StateAction, StatePolicy } from "./policyControls";
import { Article } from "./text";
import { CompareLearning, Iteration, NextAction, Planning, Samples } from "./twoStep";
import { ActionComparison, compareStarts, FirstChoice, StartComparison } from "./valueFigures";

const figures = {
  "grid:discount": RouteFilm,
  "grid:journey": JourneyFilm,
  "grid:estimates": EstimateFilm,
  "grid:bellman": ({ caption }: { caption: string }) => <RouteFilm caption={caption} reverse />,
  "grid:starts": StartComparison,
  "grid:first-choice": FirstChoice,
};
export function PracticeSequence({
  terms,
  parts,
  materials,
  go,
  memory,
}: {
  terms: (text: string) => ReactNode;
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
    if (part.type === "markdown")
      return <Article terms={terms} key={part.offset} text={part.tokens} go={go} />;
    const props = { caption: part.title };
    if (part.type === "illustration") {
      const Figure = figures[part.name];
      return <Figure key={part.offset} {...props} />;
    }
    switch (part.name) {
      case "routes":
      case "learn-routes":
      case "verify-routes":
        return <Delivery key={part.offset} {...props} mode={part.name} />;
      case "iteration":
        return <Iteration key={part.offset} {...props} />;
      case "planning":
        return <Planning key={part.offset} {...props} />;
      case "returns-sample":
        return <Samples key={part.offset} {...props} />;
      case "next-action":
        return <NextAction key={part.offset} {...props} />;
      case "compare-learning":
        return <CompareLearning key={part.offset} {...props} />;
      case "design-policy":
        return <StatePolicy key={part.offset} {...props} compare />;
      case "state-action":
        return <StateAction key={part.offset} {...props} />;
      case "state-policy":
        return <StatePolicy key={part.offset} {...props} />;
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

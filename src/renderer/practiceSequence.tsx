import { Fragment, type ReactNode, useState } from "react";
import type { Lesson, ReadingPart, Slot } from "../core/content";
import { Delivery } from "./delivery";
import { GridDemo, type GridMemory } from "./gridDemo";
import { PolicyComparison } from "./policyComparison";
import { StateAction, StatePolicy } from "./policyControls";
import { Article } from "./text";
import { CompareLearning, Iteration, NextAction, Planning, Samples } from "./twoStep";
import { ActionComparison, compareStarts, FirstChoice, StartComparison } from "./valueFigures";

export function PracticeSequence({
  glossary,
  parts,
  materials,
  go,
  memory,
}: {
  glossary: Lesson["glossary"];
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
      return <Article glossary={glossary} key={part.offset} text={part.tokens} go={go} />;
    const props = { caption: part.title };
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

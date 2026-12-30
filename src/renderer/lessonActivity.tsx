import type { Block, Lesson } from "../core/content";
import type { Timeline } from "../core/playback";
import { type Experiment, inspect, type Position } from "../core/session";
import { GridLab } from "./gridLab";
import { Lab } from "./lab";

type Props = {
  lesson: Lesson;
  block: Block;
  position: Position;
  reading: boolean;
  line?: Timeline;
  update: (change: Partial<Experiment>) => void;
  playing: boolean;
  play: (v: boolean) => void;
  choose?: string;
  clear: () => void;
  save: () => void;
  restore?: () => void;
};
export function LessonActivity({
  lesson,
  block,
  position,
  reading,
  line,
  update,
  playing,
  play,
  ...controls
}: Props) {
  const shared = { state: position.exp, mode: position.mode, update, playing, play };
  if (lesson.grid && (!reading || block.scene))
    return <GridLab {...shared} scene={lesson.grid} movementOnly={reading && block.movementOnly} />;
  if (lesson.lab && (!reading || block.scene === lesson.lab.sceneId))
    return (
      <Lab
        {...shared}
        {...controls}
        lab={lesson.lab}
        vectorOnly={reading && block.vectorOnly}
        compareFrom={block.compareFrom}
        routeFrom={block.routeFrom}
        combination={reading ? block.combination : undefined}
        line={line}
        view={line && inspect(lesson.key, position, line)}
      />
    );
  return null;
}

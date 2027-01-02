import { Lexer, type Token, walkTokens } from "marked";
import { parse } from "yaml";
import { moduleId } from "./matrix.ts";
import { matrixCues } from "./matrixScene.ts";
import { identifier, z } from "./schema.ts";

const str = z.string().min(1);
const ids = z.array(str).default([]);
const dict = <T extends z.ZodType>(schema: T) => z.record(str, schema);
const gridScene = z.object({
  module: z.literal("tabular-q"),
  cues: z.array(z.object({ text: str, durationMs: z.number().positive() })).length(10),
});
const unit = z.object({
  format: z.literal(1),
  id: identifier,
  edition: z.int().positive(),
  title: str,
  goal: str,
  concepts: ids,
  prerequisites: ids,
  blocks: z.array(z.unknown()).min(1),
  experiment: z.unknown().optional(),
  scenes: dict(z.unknown()).default({}),
});
const historyNote = z.object({
  title: str,
  text: str,
  sources: z.array(z.object({ title: str, url: z.url() })).min(1),
});
const point = z.tuple([z.number(), z.number()]);
const demo = z.enum([
  "interaction",
  "markov",
  "return",
  "cost",
  "policy",
  "values",
  "table",
  "bellman",
  "td",
  "exploration",
  "update",
  "convergence",
]);
export const roles = {
  teach: "설명",
  review: "복습",
  apply: "응용",
  prerequisite: "선수",
  reference: "참고",
} as const;
export type Role = keyof typeof roles;
const block = z.object({
  meaning: str.optional(),
  compareFrom: point.optional(),
  routeFrom: point.optional(),
  combination: z.enum(["compare", "sum", "parallel"]).optional(),
  part: str.optional(),
  subsection: z.boolean().optional(),
  focus: str.optional(),
  gridDemo: demo.optional(),
  python: z
    .object({
      source: str,
      task: str,
      note: str.optional(),
      symbols: dict(str),
      bars: z.object({ variable: str, labels: z.array(str).min(1) }).optional(),
    })
    .optional(),
  movementOnly: z.boolean().optional(),
  vectorOnly: z.boolean().optional(),
  vectorTable: dict(point).optional(),
  id: str,
  title: str.optional(),
  text: str.optional(),
  markdown: str.optional(),
  concept: identifier.optional(),
  knowledge: z.record(identifier, z.enum(Object.keys(roles) as Role[])).default({}),
  scene: str.optional(),
  experiment: str.optional(),
  steps: z
    .array(
      z.object({
        latex: str,
        text: str.optional(),
        event: z.number().int().min(1).optional(),
      }),
    )
    .default([]),
  question: str.optional(),
  choices: ids,
  answer: z.number().int().optional(),
  explanation: str.optional(),
  cases: ids,
});
export type Block = z.infer<typeof block>;
const slot = z.enum([
  "vectorTable",
  "steps",
  "focus",
  "history",
  "cases",
  "question",
  "python",
  "meaning",
  "scene",
]);
export const illustration = z.enum([
  "grid:discount",
  "grid:journey",
  "grid:estimates",
  "grid:bellman",
  "grid:starts",
  "grid:first-choice",
]);
const practice = z.enum([
  ...demo.options,
  "iteration",
  "routes",
  "learn-routes",
  "verify-routes",
  "planning",
  "returns-sample",
  "next-action",
  "compare-learning",
  "design-policy",
  "state-action",
  "state-policy",
  "compare-policies",
  "starts",
  "actions",
  "first-choice",
]);
export type Slot = z.infer<typeof slot>;
export type ReadingPart =
  | { type: "illustration"; name: z.infer<typeof illustration>; title: string; offset: number }
  | { type: "markdown"; offset: number; tokens: Token[] }
  | { type: "slot"; name: Slot }
  | {
      type: "practice";
      offset: number;
      name: z.infer<typeof practice>;
      title: string;
      repeated: boolean;
    };

// Only a standalone Markdown image places an activity. Keep examples in code and tables intact.
function readingParts(b: Block, hasHistory: boolean, errors: string[]) {
  const parts: ReadingPart[] = [];
  const placed = new Set<Slot>();
  const used = new Set<string>();
  function available(name: Slot) {
    if (name === "history") return hasHistory;
    const value = b[name];
    return Array.isArray(value) ? value.length > 0 : !!value;
  }
  let offset = 0;
  for (const token of Lexer.lex(b.text ?? "")) {
    offset += token.raw.length;
    const image =
      token.type === "paragraph" && token.tokens?.length === 1 ? token.tokens[0] : undefined;
    if (image?.type === "image" && image.href.startsWith("grid:")) {
      const name = illustration.safeParse(image.href).data;
      if (name) parts.push({ type: "illustration", name, title: image.text, offset });
      else errors.push(`${b.id} · 그림 없음 ${image.href}`);
    } else if (image?.type === "image" && image.href.startsWith("practice:")) {
      const name = practice.safeParse(image.href.slice("practice:".length)).data;
      if (!name) errors.push(`${b.id} · 실습 없음 ${image.href}`);
      else {
        parts.push({ type: "practice", offset, name, title: image.text, repeated: used.has(name) });
        used.add(name);
      }
    } else if (image?.type === "image" && image.href.startsWith("part:")) {
      const name = slot.safeParse(image.href.slice("part:".length)).data;
      if (!name || !available(name)) errors.push(`${b.id} · 자료 없음 ${image.href}`);
      else if (placed.has(name)) errors.push(`${b.id} · 중복 배치 ${image.href}`);
      else {
        placed.add(name);
        parts.push({ type: "slot", name });
      }
    } else {
      const last = parts.at(-1);
      if (last?.type === "markdown") last.tokens.push(token);
      else parts.push({ type: "markdown", offset, tokens: [token] });
    }
  }
  for (const name of slot.options) {
    if (name !== "scene" && !placed.has(name)) parts.push({ type: "slot", name });
  }
  return {
    parts,
    inlineScene: placed.has("scene"),
    gridDemo: b.gridDemo && !used.has(b.gridDemo) ? b.gridDemo : undefined,
  };
}
const matrix = z.tuple([point, point]);
const inputs = z.object({ p: point, S: matrix, R: matrix, sequence: z.enum(["RS", "SR"]) });
const example = z.object({
  name: str,
  set: inputs.partial().strict().optional(),
  expect: z.object({ middle: point.optional(), final: point }).optional(),
});
const experiment = z.object({
  id: str,
  module: z.literal(moduleId),
  inputs: dict(z.object({ initial: z.unknown() })),
  cases: dict(z.unknown()),
});
const object = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("point"), bind: z.enum(["p", "middle", "final"]), label: str }),
  z.object({ kind: z.literal("grid") }),
  z.object({
    kind: z.literal("polygon"),
    vertices: z.array(z.union([point, z.literal("p")])).min(3),
  }),
  z.object({ kind: z.literal("axisProjection"), bind: z.literal("accumulate.sum") }),
]);
const target = z.enum([
  "coefficient",
  "component",
  "before",
  "product",
  "sum",
  "projection",
  "grid",
]);
const targets = {
  highlight: ["coefficient", "component"],
  copyToTerm: ["coefficient", "component"],
  reveal: ["product"],
  write: ["sum"],
  transform: ["grid"],
};
const scene = z.object({
  objects: dict(object),
  trace: z.object({
    terms: z.tuple([str, str]),
    cues: z
      .array(
        z.object({
          id: str,
          text: str,
          durationMs: z.number().positive().optional(),
          focus: z.array(target),
          effects: z
            .array(
              z
                .object({
                  id: str,
                  kind: z.enum(["highlight", "copyToTerm", "reveal", "write", "transform"]),
                  target,
                  durationMs: z.number().positive(),
                  delayMs: z.number().nonnegative().default(0),
                  at: z.object({ effect: str, progress: z.number().min(0).max(1) }).optional(),
                })
                .refine(
                  (e) => targets[e.kind].includes(e.target),
                  "효과 종류와 대상의 연결을 확인하세요",
                ),
            )
            .min(1),
        }),
      )
      .min(1),
  }),
});
function activity(raw: z.infer<typeof unit>, sceneId: string, errors: string[]) {
  const exp = experiment.parse(raw.experiment);
  const initial = inputs.parse(
    Object.fromEntries(Object.entries(exp.inputs).map(([k, v]) => [k, v.initial])),
  );
  const definition = scene.parse(raw.scenes[sceneId]);
  const cases: Record<string, z.infer<typeof example>> = {};
  for (const [key, value] of Object.entries(exp.cases)) {
    const item = example.safeParse(value);
    if (item.success) cases[key] = item.data;
    else errors.push(`experiment.cases.${key} · ${item.error.message}`);
  }

  return {
    ...exp,
    cases,
    terms: definition.trace.terms,
    initial,
    sceneId,
    objects: definition.objects,
    cues: matrixCues(definition.trace.cues),
  };
}
export type Activity = ReturnType<typeof activity>;
export type Definition = { block: string; section: string; tokens: Token[] };

export function readUnit(files: Record<string, string>, file: string) {
  const raw = unit.parse(parse(files[file]));
  const errors: string[] = [];
  for (const key of ["concepts", "prerequisites"] as const)
    if (new Set(raw[key]).size !== raw[key].length) errors.push(`${key} · 중복 지식 참조`);
  const blockIds = new Set<string>();
  const blocks: (Block & { number: string })[] = [];
  let part = 0;
  let sub = 0;
  let section = 0;
  for (const [i, value] of raw.blocks.entries()) {
    const result = block.safeParse(value);
    if (!result.success) {
      errors.push(`blocks[${i}] ${result.error.message}`);
      continue;
    }
    const b = result.data;
    if (b.concept) {
      if (Object.hasOwn(b.knowledge, b.concept))
        errors.push(`${b.id} · 중복 지식 참조 ${b.concept}`);
      b.knowledge = { [b.concept]: "teach", ...b.knowledge };
    }
    if (blockIds.has(b.id)) {
      errors.push(`${b.id} 중복 블록`);
      continue;
    }
    blockIds.add(b.id);
    if (b.markdown && b.text) errors.push(`${b.id} · 본문 중복 text / markdown`);
    if (b.choices.length && (!b.question || b.answer === undefined))
      errors.push(`${b.id} · 선택 문제 또는 정답 누락`);
    if (b.markdown) {
      const path = file.slice(0, file.lastIndexOf("/") + 1) + b.markdown;
      if (files[path]) b.text = files[path];
      else errors.push(`${b.id} · 파일 없음 ${path}`);
    }
    if (b.scene && !Object.hasOwn(raw.scenes, b.scene))
      errors.push(`${b.id} · 장면 없음 ${b.scene}`);
    if (b.answer !== undefined && !b.choices[b.answer]) errors.push(`${b.id} · 정답 번호 오류`);
    if (b.part) {
      part++;
      section = 0;
    }
    if (b.subsection) sub++;
    else {
      section++;
      sub = 0;
    }
    blocks.push({
      ...b,
      number: part ? `${part}.${section}${sub ? `.${sub}` : ""}` : String(section).padStart(2, "0"),
    });
  }
  const historyFile = file.replace(/unit\.yaml$/, "history.yaml");
  const history: Record<string, z.infer<typeof historyNote>> = Object.create(null);
  if (files[historyFile]) {
    try {
      const notes = dict(z.unknown()).parse(parse(files[historyFile]));
      for (const [id, note] of Object.entries(notes)) {
        const result = historyNote.safeParse(note);
        if (!blockIds.has(id)) errors.push(`${historyFile} · 블록 없음 ${id}`);
        else if (!result.success) errors.push(`${historyFile} · ${id} · ${result.error.message}`);
        else history[id] = result.data;
      }
    } catch (e) {
      errors.push(`${historyFile} · ${String(e)}`);
    }
  }
  let lab: Activity | undefined;
  let grid: z.infer<typeof gridScene> | undefined;
  const sceneId = blocks.find((b) => b.scene && Object.hasOwn(raw.scenes, b.scene))?.scene;
  if (
    sceneId &&
    !raw.experiment &&
    z.object({ module: str }).safeParse(raw.scenes[sceneId]).success
  ) {
    const scene = gridScene.safeParse(raw.scenes[sceneId]);
    if (scene.success) grid = scene.data;
    else errors.push(`scenes.${sceneId} · ${scene.error.message}`);
  }
  if (raw.experiment && sceneId) {
    try {
      lab = activity(raw, sceneId, errors);
    } catch (e) {
      errors.push(`experiment / scenes.${sceneId} · ${String(e)}`);
    }
  }
  for (const b of blocks) {
    if (b.experiment && b.experiment !== lab?.id)
      errors.push(`${b.id} · 실험 없음 ${b.experiment}`);
    for (const id of b.cases) if (!lab?.cases[id]) errors.push(`${b.id} · 예제 없음 ${id}`);
    for (const match of [b.text, history[b.id]?.text]
      .join("\n")
      .matchAll(/\]\(unit\.yaml#([^)]+)\)/g))
      if (!blockIds.has(match[1])) errors.push(`${b.id} · 블록 없음 ${match[1]}`);
  }
  if (!blocks.length) throw Error(errors.join("\n"));
  const ordered = blocks.map((b) => ({ ...b, ...readingParts(b, !!history[b.id], errors) }));
  const glossary = new Map<string, Definition>();
  for (const b of ordered) {
    for (const part of b.parts) {
      if (part.type !== "markdown") continue;
      walkTokens(part.tokens, (token) => {
        if (token.type !== "link") return;
        if (token.href === "define") {
          const tokens = token.tokens ?? [];
          const term = tokens[0];
          if (term?.type !== "strong") errors.push(`${b.id} · 정의할 용어 없음`);
          else if (glossary.has(term.text)) errors.push(`${b.id} · 중복 정의 ${term.text}`);
          else
            glossary.set(term.text, {
              block: b.id,
              section: [b.number, b.title].join(" ").trim(),
              tokens,
            });
        }
        if (token.href === "term" && !glossary.has(token.text))
          errors.push(`${b.id} · 앞서 정의한 용어 없음 ${token.text}`);
      });
    }
  }
  return {
    ...raw,
    glossary,
    knowledgeIds: [
      ...new Set([
        ...raw.prerequisites,
        ...raw.concepts,
        ...ordered.flatMap((b) => Object.keys(b.knowledge)),
      ]),
    ],
    blocks: ordered,
    history,
    lab,
    grid,
    errors,
    file,
    key: `${raw.id}@${raw.edition}`,
  };
}
export type Lesson = ReturnType<typeof readUnit>;

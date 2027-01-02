import { library } from "../src/core/library.ts";
import { files } from "../tests/content.ts";

const { knowledge: k, errors } = library(files);
if (errors.length) throw new Error(errors.join("\n"));
const entries = Object.entries(k.nodes);
const subjects = new Map(entries.filter(([, n]) => n.kind === "subject").map(([id]) => [id, []]));
for (const [id, n] of entries) {
  if (n.kind !== "subject") for (const owner of k.subjectsOf(id)) subjects.get(owner).push(id);
}
console.log(`고유 지식 ${entries.length}개, 과목 ${subjects.size}개, 관계 ${k.links.length}개`);
for (const [field, f] of Object.entries(k.fields)) {
  const count = entries.filter(([, n]) => n.fields.includes(field)).length;
  console.log(`\n### ${f.name} 소속 ${count}개\n`);
  console.log(
    "|대표 소속 과목|하위 지식|수식 포함|역사적 사건|주제와 개념|\n|---|---:|---:|---:|---|",
  );
  for (const [id, children] of subjects) {
    const n = k.nodes[id];
    if (n.fields[0] !== field) continue;
    const ids = [id, ...children];
    const formulas = ids.filter((i) => k.nodes[i].detail?.includes("$")).length;
    const events = new Set(ids.flatMap((i) => k.history[i].map((e) => e.id)));
    console.log(
      `|${n.name}|${children.length}|${formulas}|${events.size}|${children.map((i) => k.nodes[i].name).join(", ")}|`,
    );
  }
}

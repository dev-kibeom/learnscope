import { type Knowledge, natures, normalize } from "./knowledge.ts";

export function knowledgeSearch(k: Knowledge) {
  const names = (id: string) => {
    const item = k.nodes[id];
    return item ? [item.name, item.english ?? "", ...item.aliases] : [];
  };
  const index = Object.entries(k.nodes).map((entry) => {
    const [id, n] = entry;
    const primary = [n.name, n.english ?? ""].map(normalize);
    const aliases = n.aliases.map(normalize);
    const related = [
      ...n.keywords,
      ...k.adjacent[id].flatMap((link) => names(link.from === id ? link.to : link.from)),
    ];
    const context = [
      n.summary,
      n.detail,
      n.nature && natures[n.nature],
      ...n.fields.flatMap((f) => {
        const field = k.fields[f];
        return field
          ? [
              field.name,
              field.english,
              ...field.aliases,
              ...k.subfieldsOf(id, f).map((key) => field.subfields[key].name),
              ...field.areas.flatMap((a) => [k.areas[a]?.name, k.areas[a]?.english]),
            ]
          : [];
      }),
      ...k.history[id].map((e) => e.text),
      ...k.reading[id].map((r) => r.text),
    ];
    const partial = [...primary, ...aliases].join("\n");
    const associated = related.map(normalize).join("\n");
    const rest = context.map((t) => normalize(t ?? "")).join("\n");
    return {
      entry,
      rank(q: string) {
        if (primary.includes(q)) return 1;
        if (aliases.includes(q)) return 2;
        if (partial.includes(q)) return 3;
        if (associated.includes(q)) return 4;
        if (rest.includes(q)) return 5;
        return 0;
      },
    };
  });
  return (query: string) => {
    const q = normalize(query.trim());
    if (!q) return [];
    return index
      .map(({ entry, rank }) => ({ entry, score: rank(q) }))
      .filter((r) => r.score)
      .sort((a, b) => a.score - b.score)
      .map((r) => r.entry);
  };
}

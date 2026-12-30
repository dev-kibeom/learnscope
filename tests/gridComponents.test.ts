import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("격자 실습은 이동 점수판과 정책 제어를 구분해서 표시한다", async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const { GridDemo } = (await vite.ssrLoadModule(
    "/src/renderer/gridDemo.tsx",
  )) as typeof import("../src/renderer/gridDemo");
  const render = (kind: "interaction" | "policy") =>
    renderToStaticMarkup(createElement(GridDemo, { kind, memory: { routes: new Map() } }));
  const manual = render("interaction");
  assert.match(manual, /이동 횟수/);
  assert.match(manual, /오른쪽으로 이동/);
  assert.doesNotMatch(manual, /100회 실행/);
  const policy = render("policy");
  assert.match(policy, /100회 실행/);
  assert.doesNotMatch(policy, /오른쪽으로 이동/);
});

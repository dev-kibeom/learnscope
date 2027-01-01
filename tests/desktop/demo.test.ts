import assert from "node:assert/strict";
import { evaluatePolicy } from "../../src/core/walk.ts";
import { type Desktop, desktop } from "./app.ts";

function demoTest(id: string, run: (ui: ReturnType<typeof controls>) => Promise<void>) {
  desktop(`실습 ${id}`, async (app) => {
    const { open, section, click } = app;
    await open("AI / 강화학습");
    if (id === "cost") {
      await section("interaction");
      await click("오른쪽으로 이동");
    }
    if (id === "policy") {
      await section("cost");
      await click("오른쪽으로 이동");
      await click("오른쪽으로 이동");
    }
    await section(id);
    const ui = controls(app);
    assert.ok(await ui.demo.isVisible());
    await run(ui);
  });
}
function controls(app: Desktop) {
  const { page } = app;
  const demo = page.locator(".demo");
  const slide = (name: string, value: string) => demo.getByLabel(name, { exact: true }).fill(value);
  const result = () =>
    demo
      .locator("output")
      .allInnerTexts()
      .then((t) => t.join(" "));
  const scores = () => demo.locator(".scoreboard b").allInnerTexts();
  const code = page.locator(".code-reading > summary");
  const editor = page.getByLabel("Python 코드");
  return { ...app, slide, demo, result, scores, editor, code };
}
demoTest("interaction", async ({ page, click, demo, result, scores, editor, code }) => {
  assert.equal(await demo.locator("[data-cell]").count(), 25);
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");
  assert.deepEqual(await scores(), ["1회", "0점"]);
  assert.match(await result(), /5, 2/);
  assert.equal(await demo.locator(".walk-reward").count(), 0);
  await page.keyboard.press("ArrowUp");
  assert.match(await result(), /제자리/);
  assert.deepEqual(await scores(), ["2회", "0점"]);
  await click("다시 시작");
  assert.deepEqual(await scores(), ["0회", "0점"]);
  for (const d of ["오른쪽으로 이동", "오른쪽으로 이동", "위로 이동", "위로 이동"]) await click(d);
  assert.match(await result(), /위험 진입/);
  assert.deepEqual(await scores(), ["4회", "-10점"]);
  for (const key of ["ArrowRight", "ArrowRight", "ArrowUp", "ArrowUp"])
    await page.keyboard.press(key);
  assert.deepEqual(await scores(), ["8회", "90점"]);
  assert.match(await result(), /목표 도착/);
  await click("다시 시작");
  for (const key of ["ArrowUp", "ArrowRight"])
    for (let n = 0; n < 4; n++) await page.keyboard.press(key);
  assert.match(await result(), /목표 도착/);
  assert.deepEqual(await scores(), ["8회", "100점"]);
  assert.equal(await demo.locator(".walk-reward").textContent(), "+100");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowLeft");
  await click("오른쪽으로 이동");
  assert.deepEqual(await scores(), ["2회", "0점"]);
  assert.deepEqual(await demo.locator(".walk-log tbody tr").first().locator("td").allInnerTexts(), [
    "2",
    "(5, 1)",
    "→",
    "0",
    "(5, 2)",
    "0",
  ]);
  assert.match(await demo.locator(".walk-log tbody tr").last().innerText(), /충돌/);
  for (let n = 2; n < 100; n++) await page.keyboard.press("ArrowUp");
  assert.match(await result(), /이동 한도/);
  assert.deepEqual(await scores(), ["100회", "0점"]);
  await click("다시 시작");
  assert.equal(await demo.locator(".walk-log tbody tr").count(), 0);
  await code.click();
  await editor.press("ArrowUp");
  await click("메모");
  await page.getByLabel(/개인 메모/).press("ArrowRight");
  await click("메모");
  assert.deepEqual(await scores(), ["0회", "0점"]);
  await click("오른쪽으로 이동");
});
demoTest("return", async ({ page, click, demo, slide, result, scores }) => {
  const predictions = () => demo.locator(".goal-bar b").allInnerTexts();
  const preferred = demo.locator('.demo-map [data-preferred="true"]');
  assert.deepEqual(await predictions(), ["45", "59.05"]);
  assert.equal(await preferred.getAttribute("data-cell"), "20");
  for (const direction of ["Left", "Left", "Down", "Down", "Down", "Down"])
    await page.keyboard.press(`Arrow${direction}`);
  assert.match(await result(), /목표 도착/);
  assert.deepEqual(await scores(), ["6회", "0점", "+59.05점", "59.05점"]);
  await slide("할인율 γ", "0.8");
  assert.deepEqual(await predictions(), ["40", "32.77"]);
  assert.equal(await preferred.getAttribute("data-cell"), "4");
  assert.deepEqual(await scores(), ["6회", "0점", "+32.77점", "32.77점"]);
  await click("다시 시작");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  assert.match(await result(), /목표 도착/);
  assert.deepEqual(await scores(), ["2회", "0점", "+40점", "40점"]);
  await slide("할인율 γ", "0");
  assert.equal(await preferred.count(), 0);
  assert.deepEqual(await predictions(), ["0", "0"]);
  await slide("할인율 γ", "1");
  assert.deepEqual(await predictions(), ["50", "100"]);
  await demo.getByRole("button", { name: "칸 (1, 4)" }).click();
  await slide("할인율 γ", "0");
  assert.deepEqual(await predictions(), ["50", "0"]);
});
demoTest("cost", async ({ page, click, demo, slide, result, scores, editor, code }) => {
  assert.deepEqual(await demo.locator(".walk .goal-bar b").allInnerTexts(), ["90", "90"]);
  await click("↑ 부딪혀 한 걸음 늦추기");
  assert.deepEqual(await demo.locator(".walk .goal-bar b").allInnerTexts(), ["90", "81"]);
  assert.deepEqual(await scores(), ["1회", "-1점", "0점", "-1점"]);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  assert.match(await result(), /79\.1$/);
  assert.deepEqual(await scores(), ["3회", "-1.9점", "+81점", "79.1점"]);
  assert.match(await demo.locator(".timeline > div").nth(1).innerText(), /-1 × 0.9/);
  await slide("할인율 γ", "1");
  assert.deepEqual(await scores(), ["3회", "-2점", "+100점", "98점"]);
  assert.deepEqual(await demo.locator(".walk .goal-bar b").allInnerTexts(), ["100", "100"]);
  await slide("이동 비용", "0");
  assert.deepEqual(await scores(), ["3회", "0점", "+100점", "100점"]);
  await slide("이동 비용", "3");
  assert.deepEqual(await scores(), ["3회", "-6점", "+100점", "94점"]);
  await slide("이동 비용", "1");
  await slide("할인율 γ", "0.9");
  await demo.getByLabel("할인율 γ").press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await scores(), ["2회", "-1점", "+90점", "89점"]);
  assert.match(await result(), /89$/);
  await page.keyboard.press("Space");
  assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
  await click("앞 절 경로 가져오기");
  assert.deepEqual(await scores(), ["1회", "-1점", "0점", "-1점"]);
  await demo.getByRole("button", { name: "칸 (1, 3)" }).click();
  await click("오른쪽으로 이동");
  await click("오른쪽으로 이동");
  await slide("할인율 γ", "0");
  assert.match(await result(), /-1$/);
  await demo.getByLabel("할인율 γ").press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await scores(), ["2회", "-1점", "0점", "-1점"]);
  assert.match(await result(), /-1$/);
  await code.click();
  await editor.press("End");
  await editor.press("Space");
  await editor.press("Backspace");
  assert.deepEqual(await scores(), ["2회", "-1점", "0점", "-1점"]);
  await code.click();
  await editor.waitFor({ state: "detached" });
  assert.match(await result(), /-1$/);
});
demoTest("markov", async ({ page, click, demo, slide, result, scores }) => {
  assert.match(await result(), /파괴 성공 · 50% → .4, 2.*파괴 실패 · 50% → .5, 2/);
  await click("100회 반복 실험");
  assert.match(await demo.locator(".wall-trials").innerText(), /시도 100회/);
  assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
  await slide("벽 파괴 확률 (%)", "0");
  await click("위로 이동");
  assert.match(await result(), /벽 파괴 실패/);
  assert.deepEqual(await scores(), ["1회", "-1점", "0점", "-1점"]);
  await slide("벽 파괴 확률 (%)", "100");
  await click("100회 반복 실험");
  assert.match(await demo.locator(".wall-trials").innerText(), /시도 100회 · 성공 100회/);
  await click("위로 이동");
  assert.match(await result(), /벽 파괴 성공/);
  assert.equal(await demo.locator('[data-kind="벽"]').count(), 2);
  await page.keyboard.press("ArrowDown");
  await demo.locator(".preview-actions button").first().click();
  assert.match(await result(), /이동 · 100% → .4, 2/);
  await page.keyboard.press("ArrowUp");
  assert.match(await result(), /이동 성공/);
  assert.match(await demo.innerText(), /1회 시도 · 1회 성공/);
  await page.keyboard.press("Space");
  assert.equal(await demo.locator('[data-kind="벽"]').count(), 3);
  assert.match(await demo.locator(".wall-trials").innerText(), /시도 0회/);
  await page.keyboard.press("ArrowRight");
  assert.match(await demo.locator(".branches b").innerText(), /5, 3/);
  assert.match(await result(), /100% → .5, 4/);
  await demo.getByRole("button", { name: "칸 (1, 4)" }).click();
  await demo.locator(".preview-actions button").nth(1).click();
  assert.match(await result(), /1, 5.*100/);
  assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
  await click("오른쪽으로 이동");
  assert.deepEqual(await scores(), ["1회", "0점", "+100점", "100점"]);
  assert.equal(await demo.locator(".branches").count(), 0);
});
demoTest("policy", async ({ page, click, demo, slide, result, scores }) => {
  const guide = page.locator(".state-policy");
  const cell = (index: number) => guide.locator(`[data-cell="${index}"]`);
  assert.equal(await cell(11).innerText(), "←");
  await guide.getByRole("button", { name: "오른쪽으로" }).click();
  assert.match(await guide.locator("output").innerText(), /-10점/);
  await cell(3).click();
  assert.match(await guide.locator("output").innerText(), /[+]100점/);
  await guide.getByRole("button", { name: "왼쪽으로" }).click();
  assert.equal(await cell(11).innerText(), "→");
  assert.equal(await cell(3).innerText(), "←");
  await guide.getByText("처음 화살표로 복원").click();
  assert.equal(await cell(11).innerText(), "←");
  assert.equal(await cell(3).innerText(), "→");
  const summary = demo.locator(".policy-results");
  assert.equal(await demo.locator(".walk-directions").count(), 0);
  await page.keyboard.press("ArrowRight");
  const first = await result();
  assert.match(first, /정책 · u/);
  await page.keyboard.press("ArrowLeft");
  assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
  await page.keyboard.press("ArrowRight");
  assert.equal(await result(), first);
  await page.keyboard.press("ArrowDown");
  assert.match(await summary.innerText(), /100개 에피소드/);
  assert.equal(await result(), first);
  const draw = async () => (await result()).match(/정책 · u = ([0-9.]+)/)?.[1];
  await page.keyboard.press("ArrowRight");
  const secondDraw = await draw();
  assert.ok(secondDraw);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
  assert.equal(await summary.count(), 0);
  await page.keyboard.press("ArrowRight");
  assert.equal(await draw(), secondDraw);
  await page.keyboard.press("ArrowDown");
  const uniform = [1, 1, 1, 1];
  const previous = evaluatePolicy(20, uniform, {}, 0.9);
  const next = evaluatePolicy(20, uniform, {}, 0.9, previous.rng);
  assert.deepEqual(
    (await summary.locator(".frequency b").allInnerTexts()).map((t) => Number(t.match(/\d+/)?.[0])),
    next.counts,
  );
  await slide("↑ 비중", "3");
  assert.equal(await summary.count(), 0);
  assert.match(await demo.innerText(), /↑ 50%/);
  await click("다시 시작");
  await click("위쪽만 이동");
  await demo.getByRole("checkbox").check();
  await slide("↑ 비중", "0");
  assert.ok(await demo.getByRole("button", { name: /한 스텝/ }).isDisabled());
  await slide("→ 비중", "1");
  await click("→ 한 스텝");
  assert.match(await result(), /정책 .*→ 100%/);
  await page.keyboard.press("ArrowRight");
  assert.match(await result(), /↑ 100%.*제자리/s);
  await page.keyboard.press("ArrowUp");
  await demo.locator(".scoreboard").getByText("3회").waitFor();
  await page.keyboard.press("ArrowUp");
  assert.ok(await demo.getByRole("button", { name: "↑ 재생" }).isVisible());
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  assert.deepEqual(await scores(), ["2회", "-1.9점", "0점", "-1.9점"]);
  await page.keyboard.press("ArrowDown");
  assert.match(await summary.innerText(), /한도 도달 100%/);
  assert.match(await summary.innerText(), /평균 이동 100회/);
  assert.match(await summary.innerText(), /평균 리턴 -10점/);
  await page.keyboard.press("Space");
  assert.equal(await summary.count(), 0);
  assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
  await click("앞 절 경로 가져오기");
  assert.deepEqual(await scores(), ["2회", "-1점", "+90점", "89점"]);
  await page.keyboard.press("ArrowLeft");
  assert.deepEqual(await scores(), ["1회", "-1점", "0점", "-1점"]);
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await scores(), ["2회", "-1.9점", "0점", "-1.9점"]);
  await slide("↑ 비중", "0");
  await slide("→ 비중", "1");
  await click("→ 한 스텝");
  assert.deepEqual(await scores(), ["3회", "-1.9점", "+81점", "79.1점"]);
  assert.equal(await demo.locator(".walk-reward").textContent(), "+100");
  await click("↓ 100회 실행");
  assert.match(await summary.innerText(), /목표 도달 100%/);
  assert.match(await summary.innerText(), /평균 리턴 89점/);
  await slide("할인율 γ", "1");
  assert.deepEqual(await scores(), ["3회", "-2점", "+100점", "98점"]);
});
demoTest("values", async ({ page, click, demo, slide, result, scores, section }) => {
  const estimates = demo.locator(".value-results");
  await page.keyboard.press("ArrowDown");
  assert.match(await estimates.innerText(), /상태 가치 V · 100회/);
  assert.equal(await estimates.locator("tbody tr").count(), 4);
  assert.equal(await estimates.locator("tbody tr").nth(1).locator("td").nth(2).innerText(), "100");
  const rightGap = estimates.locator("tbody tr").nth(1).locator("td").last();
  assert.ok(Number(await rightGap.innerText()) > 0);
  await click("행동 가치 Q");
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await scores(), ["1회", "0점", "+100점", "100점"]);
  assert.match(await result(), /첫 행동 고정/);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  assert.match(await estimates.innerText(), /첫 행동 → · 200회/);
  assert.match(await estimates.innerText(), /평균 리턴 100점/);
  await click("전체 지도 평가");
  assert.equal(await demo.locator(".demo-map strong").count(), 21);
  await demo.locator('.demo-map [data-cell="11"]').click();
  assert.match(await estimates.innerText(), /3, 2.*100회/);
  assert.match(await estimates.innerText(), /위험 진입 100%/);
  assert.ok(Number(await rightGap.innerText()) < 0);
  await slide("할인율 γ", "0.5");
  assert.equal(await estimates.count(), 0);
  assert.equal(await demo.locator(".demo-map strong").count(), 0);
  await click("위쪽만 이동");
  await demo.locator('.demo-map [data-cell="2"]').click();
  await click("→ 한 스텝");
  await page.keyboard.press("ArrowRight");
  assert.match(await result(), /정책 .*↑ 100%/);
  assert.deepEqual(await scores(), ["2회", "-1.5점", "0점", "-1.5점"]);
  assert.deepEqual(
    (await demo.locator(".walk-log tbody tr").first().locator("td").allInnerTexts()).slice(3, 6),
    ["-1", "0.5", "-0.5"],
  );
  await page.keyboard.press("Space");
  await click("상태 가치 V");
  await page.keyboard.press("ArrowUp");
  await demo.locator(".scoreboard").getByText("1회").waitFor();
  await page.keyboard.press("ArrowUp");
  assert.ok(await demo.getByRole("button", { name: "↑ 재생" }).isVisible());
  for (const d of "↑→↓←") await slide(`${d} 비중`, "0");
  assert.match(await demo.getByRole("alert").innerText(), /합이 0/);
  await slide("→ 비중", "1");
  await click("↓ 100회 실행");
  assert.match(await estimates.innerText(), /평균 리턴 49점/);
  assert.match(await estimates.innerText(), /차이 ≈ 0/);
  await section("table");
  assert.match(await result(), /정책 가중평균 ≈ 49\s*최댓값 49\s*최대 행동 →/);
  const imported = demo.locator("tr[data-selected=true]");
  assert.equal(await imported.getAttribute("data-cell"), "2");
  assert.deepEqual((await imported.locator("td").allInnerTexts()).slice(1, 4), [
    "23.5",
    "49",
    "23.5",
  ]);
  await click("네 방향 동률 만들기");
  assert.match(await result(), /최대 행동 ↑→↓←/);
  await slide("↑ Q", "80");
  assert.match(await result(), /정책 가중평균 ≈ 49\s*최댓값 80\s*최대 행동 ↑/);
  await click("추정값 복원");
  assert.match(await result(), /최대 행동 →/);
  await demo.locator(".demo-map [data-cell='1']").click();
  assert.equal(await demo.locator("tr[data-selected=true]").getAttribute("data-cell"), "1");
  assert.equal(await imported.locator("td").nth(1).innerText(), "—");
  await click("이 칸 100회 평가");
  assert.match(await result(), /정책 가중평균 ≈ 23.5/);
  await slide("→ Q", "9");
  await section("values");
  assert.match(await page.locator(".value-results").innerText(), /평균 리턴 49점/);
  await section("table");
  assert.match(await result(), /최대 행동 →/);
});
desktop("상태별 정책 변경 후 행동 가치와 다시 비교", async (app) => {
  await app.open("AI / 강화학습");
  await app.section("values");
  const { demo, slide, click } = controls(app);
  const estimates = demo.locator(".value-results");
  await click("전체 지도 평가");
  await demo.getByRole("checkbox").check();
  for (const direction of "↑↓←") await slide(`${direction} 비중`, "0");
  assert.equal(await estimates.count(), 0);
  await click("↓ 100회 실행");
  assert.match(await estimates.innerText(), /직접 추정 V ≈ 100/);
  assert.equal(await estimates.locator("tbody tr").nth(1).locator("td").last().innerText(), "0");
});
desktop(
  "정책 변경 전후에는 선택한 평가 칸과 첫 행동에 관계없이 (5, 1)에서 비교한다",
  async (app) => {
    await app.open("AI / 강화학습");
    await app.section("values");
    const { demo, slide, click } = controls(app);
    const review = demo.locator("figure:has-text('출발점에서 100회씩 비교')");
    const compare = () => click("출발점에서 100회씩 비교");
    await click("행동 가치 Q");
    await demo.getByRole("checkbox").check();
    await slide("→ 비중", "10");
    await demo.locator('.demo-map [data-cell="11"]').click();
    await compare();
    const policies: Record<number, number[]>[] = [{}, { 3: [1, 10, 1, 1] }];
    const expected = policies.map((local) => {
      const batch = evaluatePolicy(20, [1, 1, 1, 1], local, 0.9);
      return `${((batch.score ?? NaN) / 100).toFixed(2)}점`;
    });
    assert.deepEqual(await review.locator("tbody td:last-child").allInnerTexts(), expected);
    assert.match(await review.innerText(), /더 높습니다/);
    await click("현재 정책을 기준으로 지정");
    assert.equal(await review.locator("table").count(), 0);
    await compare();
    assert.match(await review.innerText(), /평균 리턴이 같습니다/);
    await click("균등 무작위");
    await compare();
    assert.deepEqual(
      await review.locator("tbody td:last-child").allInnerTexts(),
      expected.toReversed(),
    );
    await slide("할인율 γ", "0");
    assert.equal(await review.locator("table").count(), 0);
    await compare();
    assert.deepEqual(await review.locator("tbody td:last-child").allInnerTexts(), [
      "-1.00점",
      "-1.00점",
    ]);
  },
);

demoTest("bellman", async ({ slide, result, click, demo }) => {
  const path = () => demo.locator(".value-path strong").allInnerTexts();
  assert.deepEqual(await path(), ["?", "?", "?", "0"]);
  for (const value of ["100", "89", "79.1"]) {
    await click("한 칸씩 계산");
    assert.ok((await path()).includes(value));
  }
  await slide("경로 할인율 γ", "0.5");
  assert.deepEqual(await path(), ["23.5", "49", "100", "0"]);
  await slide("목표 보상", "6");
  assert.deepEqual(await path(), ["0", "2", "6", "0"]);
  await click("계산 다시 보기");
  assert.deepEqual(await path(), ["?", "?", "?", "0"]);
  await slide("← Q", "-6");
  assert.match(await result(), /평균 0[\s\S]*2.6$/);
});
demoTest("td", async ({ slide, result }) => {
  await slide("학습률 α", "1");
  assert.match(await result(), /2.6$/);
});
demoTest("exploration", async ({ click, demo, slide, result }) => {
  assert.match(await demo.innerText(), /→ 85%/);
  await slide("탐험 확률 ε", "1");
  await click("한 번 뽑기");
  assert.match(await result(), /탐험/);
});
demoTest("update", async ({ click, demo }) => {
  for (let k = 0; k < 9; k++) await click("다음 계산");
  assert.match(await demo.innerText(), /0 → 30/);
  await click("위험 ↑");
  await click("끝까지 계산");
  assert.match(await demo.innerText(), /0 → -3/);
});
demoTest("convergence", async ({ slide, result }) => {
  await slide("학습률 α", "1");
  assert.match(await result(), /1 → 100/);
});

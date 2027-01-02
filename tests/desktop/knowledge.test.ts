import assert from "node:assert/strict";
import { advanceGrid, create } from "../../src/core/qLearning.ts";
import { type Desktop, desktop } from "./app.ts";
import { python } from "./python.ts";

function knowledge(page: Desktop["page"]) {
  const dialog = page.getByRole("dialog");
  const inspect = async (id: string) => {
    await page.getByLabel("단원 지식", { exact: true }).selectOption(id);
    await dialog.waitFor();
  };
  const close = async () => {
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  };
  const enter = async (name: RegExp) => {
    await dialog.getByRole("button", { name }).click();
    await dialog.waitFor({ state: "hidden" });
  };
  return { dialog, inspect, close, enter };
}

desktop(
  "행렬 자동 재생은 지식 탐색 중 위치를 고정하고 명시적으로 재개한다",
  async ({ open, page, click }) => {
    const { dialog, inspect, close, enter } = knowledge(page);
    await open("수학 / 선형대수");
    await click("원리 관찰");
    await click("처음");
    const range = page.getByLabel("재생 위치", { exact: true });
    await click("▶ 재생");
    await page.waitForFunction(
      () => Number(document.querySelector<HTMLInputElement>('[aria-label="재생 위치"]')?.value) > 0,
    );
    await inspect("math.dot");
    const stopped = await range.inputValue();
    await dialog.getByRole("button", { name: "벡터와 좌표", exact: true }).click();
    await dialog.getByRole("button", { name: "내적", exact: true }).click();
    // 대화상자 바깥의 홈 버튼과 배경 스크롤에 입력이 닿지 않는다.
    const scroll = await page.evaluate(() => window.scrollY);
    await page.mouse.click(65, 24);
    await page.mouse.wheel(0, 450);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    assert.equal(await page.evaluate(() => window.scrollY), scroll);
    await close();
    assert.equal(await range.inputValue(), stopped);
    await click("▶ 재생");
    await page.waitForFunction(
      (t) =>
        Number(document.querySelector<HTMLInputElement>('[aria-label="재생 위치"]')?.value) >
        Number(t),
      stopped,
    );
    await click("Ⅱ 정지");
    const paused = await range.inputValue();
    await inspect("math.dot");
    await close();
    assert.equal(await range.inputValue(), paused);
    await inspect("math.dot");
    await enter(/설명 · 이미지의 기하 · .*→/);
    await page.locator("article").waitFor();
    assert.match(await page.locator(".body h1").innerText(), /내적/);
    assert.match(await page.locator("nav small").first().innerText(), /이미지의 기하/);
    await inspect("math.dot");
    await enter(/선형대수 .*과목 로드맵 보기/);
    await page.locator(".roadmap").waitFor();
    await click("이어보기 →");
    assert.equal(await range.inputValue(), paused);
  },
);

desktop(
  "Q-Learning 계산 재생과 고속 학습은 지식 열람 시 다르게 동작한다",
  async ({ open, page, click }) => {
    const { inspect, close } = knowledge(page);
    await open("AI / 강화학습");
    await click("원리 관찰");
    const lab = page.locator(".q-lab");
    const phase = lab.locator(".q-math");
    await click("재생");
    await phase.getByText(/계산 1 \/ 10/).waitFor();
    await inspect("rl.q");
    const snapshot = () =>
      Promise.all(
        [phase, lab.locator(".q-grid"), lab.locator(".q-scroll tbody")].map((e) => e.textContent()),
      );
    const before = await snapshot();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(950);
    await close();
    assert.deepEqual(await snapshot(), before);
    await click("재생");
    await phase.getByText(/계산 2 \/ 10/).waitFor();
    await click("일시정지");
    await click("자유 실험");
    await page.getByLabel("실행 횟수").fill("3000");
    await click("고속 학습");
    await inspect("rl.q");
    await lab.getByText("학습 · 에피소드 3000", { exact: true }).waitFor();
    const trained = await snapshot();
    await close();
    await page.getByText("로컬 저장됨").waitFor();
    const saved = await page.evaluate(async () => {
      const book = await window.records.read();
      const run = book.last && book.sessions[book.last].exp.grid;
      if (!run) return;
      return { q: run.q, visits: run.visits, rng: run.rng, p: run.p };
    });
    const { q, visits, rng, p } = advanceGrid(create(), "episode", 3000);
    assert.deepEqual(saved, { q, visits, rng, p });
    assert.deepEqual(await snapshot(), trained);
  },
);

desktop(
  "본문 연출과 정책 자동 이동도 상세를 닫은 뒤 정지해 있다",
  async ({ open, page, section }) => {
    const { inspect, close } = knowledge(page);
    await open("AI / 강화학습");
    await section("policy");
    const demo = page.locator('[data-demo="policy"]');
    const film = page.locator("article .lesson-film").first();
    await film.getByRole("button", { name: "재생", exact: true }).click();
    await demo.getByRole("button", { name: "↑ 재생" }).click();
    await inspect("rl.action");
    const position = film.getByLabel("설명 재생 위치");
    const frame = await position.inputValue();
    const score = demo.locator(".scoreboard");
    const before = await score.textContent();
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(750);
    await close();
    assert.equal(await score.textContent(), before);
    assert.equal(await position.inputValue(), frame);
    await film.getByRole("button", { name: "재생", exact: true }).click();
    await demo.getByRole("button", { name: "↑ 재생" }).click();
    await demo.getByText("1회", { exact: true }).first().waitFor();
  },
);

desktop(
  "현재 절 설명은 두 실험 모드에서 본문으로 이동하며 복귀 이력을 남긴다",
  async ({ open, page, click, section }) => {
    const { inspect, enter } = knowledge(page);
    await open("AI / 강화학습");
    await section("expectation");
    await click("메모");
    const note = page.getByLabel(/개인 메모/);
    await note.fill("가치 비교");
    for (const mode of ["원리 관찰", "자유 실험"]) {
      await click(mode);
      await click("계산 단계");
      const phase = page.locator(".q-math");
      const before = await phase.textContent();
      await inspect("rl.bellman");
      await enter(/설명 .*→ 벨만 기대 방정식/);
      await page.locator("article").waitFor();
      assert.equal(await note.inputValue(), "가치 비교");
      await click("‹ 이전 위치");
      assert.equal(
        await page.getByRole("button", { name: mode }).getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(await phase.textContent(), before);
      await click("개념 학습");
    }
    await inspect("rl.bellman");
    await enter(/설명 .*→ 벨만 최적 방정식/);
    await page.getByRole("heading", { name: "벨만 최적 방정식", exact: true }).waitFor();
    await click("‹ 이전 위치");
    assert.equal(await note.inputValue(), "가치 비교");
  },
);

desktop("Python 실행 중 지식을 보고 같은 본문을 선택해도 결과와 초안이 유지된다", async (app) => {
  const { page, open, click } = app;
  const { inspect, enter } = knowledge(page);
  await open("AI / 강화학습");
  const { editor, output, code } = python(app);
  await code.click();
  const draft = "print(6 * 7)";
  await editor.fill(draft);
  await click("실행");
  await inspect("rl.reward");
  await page
    .locator(".python [role=status]")
    .filter({ hasText: "실행 완료" })
    .waitFor({ timeout: 15000 });
  await enter(/설명 .*→ 강화학습의 기본 개념/);
  assert.equal(await editor.inputValue(), draft);
  assert.match(await output.innerText(), /42/);
  assert.equal(await page.getByRole("button", { name: "‹ 이전 위치" }).count(), 0);
});

desktop("생성 공간의 설명 절을 열고 공유 개념을 탐색한 뒤 같은 절로 돌아온다", async ({ page }) => {
  const { dialog, inspect, close, enter } = knowledge(page);
  await page.getByRole("searchbox").fill("span");
  await page.locator(".results button").first().click();
  await enter(/설명 · 선형대수 · .*생성 공간/);
  const title = page.getByRole("heading", { name: "생성 공간(Span)", exact: true });
  await title.waitFor();
  await inspect("math.projection");
  await dialog.locator(".knowledge-detail .katex").first().waitFor();
  await dialog.getByRole("button", { name: "최소제곱법", exact: true }).click();
  await dialog
    .locator(".other-links")
    .filter({ hasText: "상위 분류" })
    .getByRole("button", { name: "회귀분석", exact: true })
    .waitFor();
  const sources = dialog.getByText("지식 참고 자료", { exact: true });
  await sources.click();
  await dialog
    .getByText(/18.06SC/)
    .first()
    .waitFor();
  await close();
  await title.waitFor();
});

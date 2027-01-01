import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { desktop } from "./app.ts";

async function checkQuestions(page: Page) {
  const first = page.locator("article > blockquote:first-child");
  assert.equal(await first.count(), 0);
  for (const question of await page.locator("article > blockquote").all()) {
    assert.match(await question.innerText(), /^Q\s/);
  }
}

desktop("선형대수 본문과 표, 벡터 입력", async ({ page, click, shot, section, open }) => {
  const plane = page.locator("svg.plane").first();
  await page.getByText("학습 경로").waitFor();
  const math = page.locator(".cards section").filter({ hasText: "수학 / 선형대수" });
  assert.equal(await math.locator("h2").innerText(), "01. 벡터, 행렬과 선형변환");
  await shot("-home");
  if (process.env.CHECK_STATIC) {
    await page
      .locator(".cards section")
      .filter({ hasText: "결제 구현" })
      .getByRole("button")
      .click();
    await page.getByText(/주문 서비스가 카드/).waitFor();
    assert.equal(await plane.count(), 0);
    await click("LearnScope");
  }
  await open("수학 / 선형대수");
  await plane.waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await plane.getAttribute("aria-label"), "벡터 P (1, 1)");
  await page.getByLabel("x", { exact: true }).fill("2");
  await page.getByText("B　(3, 1) → (5, 2) · 변위 (2, 1)").waitFor();
  const intro = await page.locator("article").innerText();
  assert.match(intro, /지도 위에 자동차 두 대[\s\S]+Q 자동차 두 대[\s\S]+둘에게/);
  await shot("-move");
  await click("같은 목적지");
  await page.getByText("B　(3, 1) → (2, 1) · 변위 (-1, 0)").waitFor();
  await click("같은 변위");
  await page.getByLabel("x", { exact: true }).fill("0");
  await page.getByLabel("y", { exact: true }).fill("0");
  await page.getByText("B　(3, 1) → (3, 1)").waitFor();
  await section("vector");
  assert.equal(await page.locator("article .lab").count(), 1);
  assert.equal(await page.locator(".lab").count(), 1);
  await click("예제 경로");
  await page.getByText("변위 (-2, 3) · 변위의 크기 3.60555칸").waitFor();
  await page.getByText("점선 · 가로 후 세로 이동 거리 5칸").waitFor();
  await shot("-route");
  await page.getByLabel("x", { exact: true }).fill("3");
  await page.getByText("실선 · 직선 이동 거리 3칸").waitFor();
  await page.getByText("점선 · 가로 후 세로 이동 거리 3칸").waitFor();
  await click("변위 (0, 0), 이동 거리 4칸");
  await page.getByText("맞습니다.").waitFor();
  await section("magnitude");
  await click("축소");
  await page.getByLabel("x", { exact: true }).fill("3");
  await page.getByLabel("y", { exact: true }).fill("4");
  await page.getByText("벡터의 길이 5", { exact: true }).waitFor();
  await section("intro");
  await page.getByRole("heading", { name: "벡터의 정의", exact: true }).waitFor();
  await shot("-read");
  const history = page.locator(".history");
  await history.locator("summary").first().click();
  await history.getByText(/윌리엄 로언 해밀턴/).waitFor();
  await shot("-history");
  await history.locator("summary").last().click();
  await history.getByText(/Miller\/mathword\/v/).waitFor();
  await click("힘과 전기장을 계산한 이야기");
  assert.equal(await history.getAttribute("open"), null);
  await page.getByRole("heading", { name: "벡터의 덧셈과 뺄셈", exact: true }).waitFor();
  await section("matrix");
  const goods = page.locator("article table");
  assert.deepEqual(
    await goods
      .locator("tr")
      .evaluateAll((rows) =>
        rows.map((row) => Array.from(row.children, (cell) => cell.textContent)),
      ),
    [
      ["한 개 기준", "사과", "배"],
      ["가격 (천 원)", "2", "1"],
      ["무게 (100g)", "1", "3"],
    ],
  );
  await shot("-matrix");
  await click("3, 2");
  await page.getByText("맞습니다.").waitFor();
  await section("rows");
  assert.equal(await plane.count(), 0);
  assert.equal(await page.locator("article > blockquote + .vector-table").count(), 1);
  const table = page.getByRole("table", { name: "벡터의 행과 열" });
  for (const [button, values, caption] of [
    ["1행 · x", ["2", "3", "-1"], "가로 · x성분 = (2, 3, -1)"],
    ["2행 · y", ["1", "4", "2"], "세로 · y성분 = (1, 4, 2)"],
    ["1열 · a", ["2", "1"], "벡터 a = (2, 1)"],
    ["2열 · b", ["3", "4"], "벡터 b = (3, 4)"],
    ["3열 · c", ["-1", "2"], "벡터 c = (-1, 2)"],
  ] as const) {
    await click(button);
    assert.deepEqual(await table.locator("td.highlight").allTextContents(), values);
    await page.getByRole("img", { name: caption }).waitFor();
    if (button === "1행 · x") await shot("-rows");
    if (button === "2열 · b") await shot("-column");
  }
  await click("2행 3열");
  await page.getByText("맞습니다.").waitFor();
  await section("nonlinear");
  await click("a = b = 1");
  await page.getByText("점선 N = (2, 1)").waitFor();
  await click("입력 2배");
  await page.getByText("실선 L = (4, 2)").waitFor();
  await page.getByText("점선 N = (6, 2)").waitFor();
  await shot("-linearity");
  await section("combination");
  await page.getByText("합 = (4, 2)", { exact: true }).waitFor();
  await section("combination-geometry");
  await page.getByLabel("a", { exact: true }).fill("3");
  await page.getByText("합 = (5, 2)", { exact: true }).waitFor();
  await shot("-sum");
  await section("independence");
  await page.getByLabel("a", { exact: true }).fill("2");
  await page.getByLabel("b", { exact: true }).fill("-1");
  await page.getByText("합 = (0, 0)", { exact: true }).waitFor();
  await section("product");
  await click("상품 표");
  await page.locator('[aria-label*="도착 (8, 9)"]').waitFor();
  await page.getByLabel("변환 예제").selectOption("base");
  await page.locator('[aria-label*="도착 (-1, 2)"]').waitFor();
});
desktop("선형대수 전체 절 표시와 진도", async ({ page, click, open, section, shot }) => {
  await open("수학 / 선형대수");
  const sections = page.locator("nav button[data-block]");
  const count = await sections.count();
  assert.ok(count > 0);
  for (const section of await sections.all()) {
    await section.click();
    await checkQuestions(page);
    assert.equal(await page.locator("article mark, .body > pre").count(), 0);
  }
  await section("predict");
  await click("둘 다 (−2, 2)");
  await page.getByText("맞습니다.").waitFor();
  await click("균일 확대 후 회전");
  await page.locator('[aria-label*="도착 (-2, 2)"]').waitFor();
  await page.setViewportSize({ width: 760, height: 700 });
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await shot("-review");
  await click("학습 완료 표시");
  await click("LearnScope");
  await page.getByText(`1 / ${count} 절 완료`).waitFor();
});
desktop("강화학습 전체 절 표시와 실습 연결", async ({ page, click }) => {
  const ai = page.locator(".cards section").filter({ hasText: "AI / 강화학습" });
  assert.equal(await ai.locator("h2").innerText(), "01. 강화학습의 기초");
  await ai.getByRole("button").click();
  assert.equal(await page.locator("nav h3").first().innerText(), "01. 강화학습의 기초");
  assert.match(await page.locator("nav small").first().innerText(), /AI \/ 강화학습/);
  const blocks = page.locator("nav button[data-block]");
  assert.equal(await page.locator("article > p .term").first().innerText(), "강화학습");
  assert.equal(await page.locator("article .lesson-film").count(), 0);
  assert.equal(await page.locator("article > table + .demo[data-demo=interaction]").count(), 1);
  assert.match(
    await page.locator("article").innerText(),
    /^강화학습\(Reinforcement Learning\).*배달.*에이전트\(Agent\).*환경\(Environment\).*보상\(Reward\).*격자 지도.*직접 해 보기.*출발점.*벽에 막혀.*상태\(State\).*행동\(Action\).*행동은 →로 고정.*상태 전이.*에피소드/s,
  );
  await click("(5, 2)에서 2스텝, 0점");
  await page.getByText("맞습니다.").waitFor();
  assert.ok(await blocks.count());
  for (const block of await blocks.all()) {
    await block.click();
    assert.equal(await page.getByText("외부 AI에 질문할 학습 맥락").count(), 0);
    assert.equal(await page.getByLabel(/공유 미리보기/).count(), 0);
    const id = await block.getAttribute("data-block");
    const labs = [
      "learning-practice",
      "zero",
      "high",
      "rate",
      "greedy",
      "random",
      "penalty",
      "wave",
      "obstacle",
      "relocate",
    ];
    assert.equal(await page.locator(".q-lab").count(), Number(labs.includes(id ?? "")), id ?? "");
    assert.deepEqual(await page.locator(".body mark, .body > pre").allInnerTexts(), []);
    await checkQuestions(page);
    assert.equal(await page.locator('article > [data-note="정의"]').count(), 0);
    assert.doesNotMatch(await page.locator("article > p:first-child").innerText(), /[?]$/);
    if (id === "interaction") {
      assert.equal(await page.locator("article > h3:not(:has(+ .row))").count(), 0);
      assert.doesNotMatch(
        await page.locator("article").innerText(),
        /같은 행동을 선택하면 항상 같은 보상/,
      );
      const figure = page.locator(".state-action");
      const result = figure.locator("output");
      assert.equal(await result.innerText(), "다음 상태 (1, 5) · 보상 +100점");
      await figure.locator('[data-cell="11"]').click();
      assert.equal(await result.innerText(), "다음 상태 (3, 3) · 보상 -10점");
      await figure.locator('[data-cell="0"]').click();
      assert.equal(await result.innerText(), "다음 상태 (1, 2) · 보상 0점");
      await figure.locator('[data-cell="5"]').click();
      assert.equal(await result.innerText(), "다음 상태 (2, 1) · 보상 0점");
    }
    for (const formula of await page.locator('article [data-note="수식"]').all()) {
      assert.equal(await formula.locator("p:nth-child(2) .katex").count(), 1);
    }
    if (id === "cost") {
      const text = await page.locator("article").innerText();
      assert.match(
        text,
        /보상 함수.*스텝 비용.*실습 안내.*직접 해 보기.*리턴\(Return\).*가중치.*할인\(Discounting\).*할인율.*실습 안내.*γ = 1/s,
      );
      assert.doesNotMatch(text.split("할인(Discounting)")[0], /할인|γ/);
      assert.equal(await page.locator("article > table").count(), 0);
      assert.match(
        await page.locator('article [data-note="실습 안내"]').last().innerText(),
        /γ = 1/,
      );
    }
    if (id === "policy") {
      assert.match(
        await page.locator("article").innerText(),
        /정책\(Policy\).*상태 가치\(State Value\).*행동 가치\(Action Value\)/s,
      );
      assert.match(
        await page.locator('article [data-note="핵심"]').first().innerText(),
        /기대 리턴/,
      );
      const value = page
        .locator('article [data-note="수식"]')
        .filter({ hasText: "상태 가치 함수" });
      assert.match(await value.innerText(), /상태 가치 함수/);
      assert.match(await value.locator("p:last-child").innerText(), /기댓값/);
      assert.match(
        await page.locator("article").innerText(),
        /정책 평가.*그렇다면 정책을 어떻게 개선할 수 있을까요\?.*정책 개선.*상태 가치.*행동 가치/s,
      );
    }
    assert.doesNotMatch(await page.locator("article").innerText(), /\*\*/);
  }
});

desktop(
  "같은 출발점에서 정책을 비교한 뒤 현재 위치와 첫 행동의 영향을 살핀다",
  async ({ page, open, section, click }) => {
    await open("AI / 강화학습");
    await section("policy");
    const compare = page.locator("article figure:has-text('두 정책 100회씩 비교')");
    await click("두 정책 100회씩 비교");
    const results = compare.locator("tbody tr");
    assert.equal(await results.count(), 2);
    const before = await results.allInnerTexts();
    await click("두 정책 100회씩 비교");
    assert.notDeepEqual(await results.allInnerTexts(), before);
    const actions = page.locator("article figure:has-text('첫 방향을 정하면')");
    assert.equal(await page.locator("article .code-reading").count(), 1);
    assert.equal(await page.locator("article .demo + blockquote + .meaning").count(), 1);
    const diagram = page.locator("article figure:has-text('A와 B에 도착한 뒤')");
    const cells = diagram.locator(".start-grid span");
    assert.equal(await cells.count(), 25);
    for (const [cell, name] of [
      [3, "A"],
      [4, "목표"],
      [11, "B"],
      [12, "위험"],
      [20, "출발"],
    ] as const)
      assert.equal(await cells.nth(cell).innerText(), name);
    const scores = () => diagram.locator(".start-score b").allInnerTexts();
    const uniform = await scores();
    assert.ok(Number.parseFloat(uniform[0]) > Number.parseFloat(uniform[1]));
    await click("항상 오른쪽");
    assert.deepEqual(await scores(), ["100점", "-109점"]);
    assert.match(await actions.innerText(), /V ≈ 100점.*Q ≈ 100점/);
    await actions.locator("select").selectOption("11");
    assert.match(await actions.innerText(), /V ≈ -109점.*Q ≈ -109점/);
    await click("첫 걸음 ↑");
    assert.match(await actions.innerText(), /Q ≈ -109점/);
    await click("항상 위쪽");
    assert.deepEqual(await scores(), ["-100점", "-100점"]);
    assert.match(await actions.innerText(), /V ≈ -100점.*Q ≈ -100점/);
    await click("네 방향 균등");
    assert.deepEqual(await scores(), uniform);
    const mean = page.locator("article figure:has(.choice-bars) output");
    assert.equal(await mean.innerText(), "기대 리턴 1점");
    await click("←의 25%를 ↑로 옮기기");
    assert.equal(await mean.innerText(), "기대 리턴 2.5점");
    await click("네 방향 25%씩");
    assert.equal(await mean.innerText(), "기대 리턴 1점");
    assert.equal(await page.locator(".value-results").count(), 0);
  },
);

desktop(
  "본문 애니메이션 재생과 할인, 표본 평균, 역순 가치 계산",
  async ({ page, open, section }) => {
    await open("AI / 강화학습");
    const film = page.locator("article .lesson-film").last();
    const position = film.getByLabel("설명 재생 위치");
    const button = (name: string) => film.getByRole("button", { name, exact: true });
    const result = () => film.locator("output").innerText();
    await section("cost");
    assert.equal(await position.inputValue(), "0");
    assert.equal(await film.getByLabel("설명 할인율").inputValue(), "1");
    await film.getByLabel("설명 할인율").fill("0.9");
    await film.getByLabel("설명 재생 속도").selectOption("2");
    await button("재생").click();
    await film.getByText("1 / 5", { exact: true }).waitFor();
    await button("일시정지").click();
    await button("다음 단계").click();
    assert.match(await result(), /81점/);
    await button("이전 단계").click();
    assert.match(await result(), /90점/);
    await film.getByLabel("설명 할인율").fill("0.5");
    assert.match(await result(), /50점/);
    await button("처음으로").click();
    assert.equal(await position.inputValue(), "0");
    await section("policy");
    const journey = page.locator("article .lesson-film").first();
    assert.match(await journey.innerText(), /현재 위치 \(5, 1\) · 0걸음/);
    await journey.getByLabel("설명 재생 위치").fill("3");
    assert.match(await journey.innerText(), /현재 위치 \(3, 2\) · 3걸음/);
    assert.match(await journey.innerText(), /보상의 합 -3점/);
    await journey.getByRole("button", { name: "처음으로" }).click();
    assert.match(await journey.innerText(), /현재 위치 \(5, 1\)/);
    await button("다음 단계").click();
    const first = await result();
    await button("다음 단계").click();
    const numbers = (s: string) => s.match(/-?\d+(?:\.\d+)?점/g)?.map(Number.parseFloat) ?? [];
    const [score, mean] = numbers(await result());
    assert.ok(Math.abs(mean - (numbers(first)[0] + score) / 2) < 0.001);
    await film.getByLabel("설명 첫 행동").selectOption("1");
    assert.equal(await position.inputValue(), "0");
    await position.fill("100");
    assert.match(await result(), /100번째 리턴 100점 · Q\(→\) ≈ 100점/);
    assert.equal(await page.locator(".value-results").count(), 0);
    await section("recursion");
    await position.fill("3");
    assert.match(await result(), /V\(목표\) = 0/);
    await position.fill("5");
    await button("재생").click();
    await film.getByText("6 / 6", { exact: true }).waitFor();
    assert.match(await result(), /79\.1/);
    await film.getByLabel("설명 목표 보상").fill("6");
    await film.getByLabel("설명 할인율").fill("0.5");
    assert.match(await result(), /≈ 0$/);
    await section("bellman");
    assert.deepEqual(await page.locator(".value-path strong").allInnerTexts(), [
      "?",
      "?",
      "?",
      "0",
    ]);
  },
);

desktop(
  "설계한 정책을 평가하고 두 갈래 길에서 학습 방법을 비교한다",
  async ({ open, section, click, page }) => {
    await open("AI / 강화학습");
    await section("world-practice");
    await click("현재 정책을 기준으로 지정");
    await page
      .locator(".state-policy")
      .getByRole("button", { name: "오른쪽으로", exact: true })
      .click();
    await click("출발점에서 100회씩 비교");
    const rows = page.locator("article tbody tr");
    assert.match(await rows.nth(0).innerText(), /100%/);
    assert.match(await rows.nth(1).innerText(), /현재 정책\s+0%/);
    for (const index of [21, 22]) {
      await page.locator(`.state-policy [data-cell="${index}"]`).click();
      await page
        .locator(".state-policy")
        .getByRole("button", { name: "오른쪽으로", exact: true })
        .click();
    }
    await click("출발점에서 100회씩 비교");
    assert.match(await rows.nth(1).innerText(), /현재 정책\s+100%/);
    await section("dp");
    await page.getByLabel("B에서 왼쪽을 고를 확률").fill("1");
    assert.match(await page.locator("article output").innerText(), /B로 이동/);
    await section("mc");
    await click("B에서 왼쪽 · 6점");
    await click("B에서 오른쪽 · -6점");
    await click("B에서 왼쪽 · 6점");
    assert.match(await page.locator("article output").innerText(), /1\.8점/);
    await section("sarsa");
    assert.match(await page.locator("article output").first().innerText(), /-1\.08/);
    await click("B에서 왼쪽 선택 · Q = 6");
    assert.deepEqual(await page.locator("article output").allInnerTexts(), [
      "새 값 1.08",
      "새 값 1.08",
    ]);
    await section("compare-learning");
    await page.getByLabel("탐험 확률 ε").fill("1");
    await click("1000회 추가 학습");
    assert.match(await rows.last().innerText(), /5\.400.*B로 이동/);
    await page.getByLabel("탐험 확률 ε").fill("0.2");
    assert.match(await rows.last().innerText(), /동률/);
    await section("iteration");
    await click("한 회차 계산");
    assert.match(await page.locator("article output").innerText(), /V\(A\) = 2 · V\(B\) = 6/);
    await click("한 회차 계산");
    assert.match(await page.locator("article output").innerText(), /V\(A\) = 5.4/);
  },
);

desktop(
  "두 최적 경로와 할인 없는 학습 평가, 벨만 계산을 93점으로 연결한다",
  async ({ open, section, page, click }) => {
    await open("AI / 강화학습");
    await section("cost");
    const figure = page.locator("article figure:has-text('최고 점수를 얻는 두 경로')");
    await click("아래쪽 경로");
    assert.match(await figure.innerText(), /→ → → → ↑ ↑ ↑ ↑/);
    await click("위쪽 경로");
    assert.match(await figure.innerText(), /↑ ↑ ↑ ↑ → → → →/);
    await section("update");
    const learning = page.locator("article figure:has-text('학습한 정책으로')");
    await learning.getByRole("button", { name: "100회 학습", exact: true }).click();
    assert.match(await learning.innerText(), /평균 93점 · 93점 달성 100회/);
    await learning.getByRole("button", { name: "10회 학습", exact: true }).click();
    assert.match(await learning.innerText(), /총 110회 학습/);
    await learning.getByRole("button", { name: "학습 초기화" }).click();
    assert.match(await learning.innerText(), /총 0회 학습/);
    await section("bellman");
    const check = page.locator("article figure:has-text('벨만 최적 방정식으로')");
    for (let i = 0; i < 8; i++) await check.getByRole("button", { name: "한 단계 계산" }).click();
    assert.match(await check.innerText(), /8단계 · 출발점 가치 93점/);
  },
);

desktop(
  "용어 복습은 마우스와 키보드로 열고 고정하거나 처음 배운 절로 이동한다",
  async ({ page, open, section }) => {
    await open("AI / 강화학습");
    const card = page.locator(".term-card:popover-open");
    const first = page.getByRole("button", { name: "강화학습 정의", exact: true }).first();
    assert.equal(await first.evaluate((el) => getComputedStyle(el).textDecorationLine), "none");
    await first.hover();
    await card.waitFor();
    assert.match(await card.innerText(), /강화학습\(Reinforcement Learning\)/);
    assert.equal(await card.locator(".term").count(), 0);
    await section("cost");
    const rewards = page.getByRole("button", { name: "보상 정의", exact: true });
    assert.ok((await rewards.count()) > 1);
    const term = rewards.first();
    const compound = page.getByRole("button", { name: "스텝 비용 정의", exact: true });
    await compound.nth(1).hover();
    await card.waitFor();
    assert.match(await card.innerText(), /스텝 비용\(Step Cost\)/);
    await term.hover();
    await card.waitFor();
    assert.match(await card.innerText(), /정의.*보상\(Reward\).*환경에서 받는 수치/s);
    await card.hover();
    assert.ok(await card.isVisible());
    await page.mouse.move(0, 0);
    await card.waitFor({ state: "hidden" });
    await term.click();
    await page.mouse.move(0, 0);
    assert.ok(await card.isVisible());
    await term.click();
    await card.waitFor({ state: "hidden" });
    await term.click();
    await page.locator(".body h1").first().click();
    await card.waitFor({ state: "hidden" });
    await page.keyboard.press("Tab");
    await term.focus();
    await card.waitFor();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await card.waitFor({ state: "hidden" });
    await page.setViewportSize({ width: 760, height: 700 });
    await term.click();
    await card.getByRole("button", { name: "처음 배운 곳 → 1.1 강화학습의 기본 개념" }).click();
    assert.match(
      await page.locator("article > p").first().innerText(),
      /^강화학습\(Reinforcement Learning\)/,
    );
    await section("policy");
    await rewards.nth(1).hover();
    assert.match(await card.innerText(), /보상\(Reward\).*1.1 강화학습의 기본 개념/s);
    const value = page.getByRole("button", { name: "상태 가치 정의", exact: true }).first();
    await value.click();
    await page.keyboard.press("Tab");
    assert.equal(await card.locator("button:focus").count(), 1);
    await page.keyboard.press("Enter");
    await card.waitFor({ state: "hidden" });
    assert.match(await page.locator("article > p").first().innerText(), /로봇이 매번/);
  },
);

desktop(
  "용어 학습 완료는 모든 절에 반영되며 재실행 후에도 복습하고 해제할 수 있다",
  async ({ page, open, section }) => {
    await open("AI / 강화학습");
    const reward = page.getByRole("button", { name: "보상 정의", exact: true }).first();
    const card = page.locator(".term-card:popover-open");
    const blue = await reward.evaluate((el) => getComputedStyle(el).color);
    await reward.hover();
    await card.getByRole("button", { name: "학습 완료", exact: true }).click();
    await card.waitFor({ state: "hidden" });
    const ink = await page.locator("article").evaluate((el) => getComputedStyle(el).color);
    assert.notEqual(blue, ink);
    assert.equal(await reward.evaluate((el) => getComputedStyle(el).color), ink);
    await section("cost");
    const rewards = page.getByRole("button", { name: "보상 정의", exact: true });
    assert.ok((await rewards.count()) > 1);
    assert.ok(
      await rewards.evaluateAll((xs) =>
        xs.every(
          (x) =>
            x.parentElement &&
            getComputedStyle(x).color === getComputedStyle(x.parentElement).color,
        ),
      ),
    );
    const compound = page.getByRole("button", { name: "보상 함수 정의", exact: true }).first();
    assert.equal(await compound.evaluate((el) => getComputedStyle(el).color), blue);
    await page.getByText("로컬 저장됨").waitFor();
  },
  async ({ page, click }) => {
    await click("최근 학습 이어보기 →");
    const reward = page.getByRole("button", { name: "보상 정의", exact: true }).first();
    const ink = await page.locator("article").evaluate((el) => getComputedStyle(el).color);
    assert.equal(await reward.evaluate((el) => getComputedStyle(el).color), ink);
    await reward.hover();
    const card = page.locator(".term-card:popover-open");
    await card.getByText(/처음 배운 곳 → 1.1/).waitFor();
    await card.getByRole("button", { name: /학습 완료 해제/ }).click();
    assert.notEqual(await reward.evaluate((el) => getComputedStyle(el).color), ink);
    await click("LearnScope");
    await page.getByText("0 / 31 절 완료").waitFor();
  },
);

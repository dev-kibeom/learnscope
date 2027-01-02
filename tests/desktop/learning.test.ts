import assert from "node:assert/strict";
import { type Desktop, desktop } from "./app.ts";

function labControls(page: Desktop["page"]) {
  const lab = page.locator(".q-lab");
  const formula = lab.locator(".q-math");
  const grid = lab.locator(".q-grid");
  const status = lab.locator(":scope > .row").first();
  const stepCount = async (step: number) =>
    assert.ok((await status.innerText()).includes(`이동 ${step} /`));
  const phaseIs = async (phase: number) =>
    assert.ok((await formula.innerText()).includes(`계산 ${phase} / 10`));
  const snapshot = async () =>
    Promise.all(
      [status, formula, grid, lab.locator(".q-scroll tbody")].map((el) => el.textContent()),
    );
  return { lab, formula, grid, status, stepCount, phaseIs, snapshot };
}
desktop("수동 학습과 단계별 계산 표시", async ({ open, page, click, section, shot }) => {
  await open("AI / 강화학습");
  await section("learning-practice");
  const { lab, formula, grid, status, stepCount, phaseIs, snapshot } = labControls(page);
  assert.match(await status.innerText(), /학습 · 에피소드 1/);
  await click("원리 관찰");
  await click("수동 학습");
  await click("행동 가치");
  const actionCells = lab.locator(".q-four [data-active=true]");
  const tableCells = lab.locator(".q-scroll table [data-active=true]");
  for (let phase = 1; phase <= 10; phase++) {
    if (phase === 3) {
      assert.ok(await page.getByRole("button", { name: "계산 단계", exact: true }).isDisabled());
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowLeft");
    } else await click("계산 단계");
    await phaseIs(phase);
    assert.equal(
      await lab.locator("tr[data-current=true]").getAttribute("data-cell"),
      phase < 4 ? "20" : "21",
    );
    assert.ok((await status.innerText()).includes(phase < 5 ? "누적 0" : "누적 -1"));
    assert.equal(
      await grid.locator("[aria-pressed=true]").getAttribute("data-cell"),
      phase >= 4 && phase <= 7 ? "21" : "20",
    );
    assert.equal(await formula.locator("mark").count(), 0);
    const detail = await formula.locator("h3").innerText();
    assert.match(
      detail,
      [
        /^$/,
        /^s =/,
        /^Q\(/,
        /직접 선택한 방향 →/,
        /→ s′/,
        /r = -1/,
        /^max /,
        /^y =/,
        /^δ =/,
        /αδ =/,
        /⇒/,
      ][phase],
    );
    const display = await formula.innerText();
    for (const [index, token] of [
      "선택한 칸",
      "(5, 1) →",
      "s′ (5, 2)",
      "r -1",
      "갱신 전 max 0",
      "y = -1",
      "δ = -1",
      "Q 이전 → 이후",
      "⇒",
    ].entries()) {
      assert.equal(display.includes(token), phase >= index + 2, token);
    }
    assert.equal(await lab.locator(".q-grid [data-next=true]").count(), Number(phase >= 4));
    assert.equal(
      await lab
        .locator(".q-grid [data-cell='21']")
        .innerText()
        .then((v) => v.includes("-1")),
      phase >= 5,
    );
    const expected = [0, 0, 4, 1, 0, 0, 4, 4, 1, 1, 3][phase];
    assert.equal(await actionCells.count(), expected);
    assert.equal(await tableCells.count(), expected);
    if (expected) {
      const cell = phase === 6 || phase === 7 ? 21 : 20;
      assert.equal(
        await lab.locator(`.q-grid [data-cell="${cell}"] [data-active=true]`).count(),
        expected,
      );
      assert.equal(
        await lab.locator(`tr[data-cell="${cell}"] [data-active=true]`).count(),
        expected,
      );
    }
    if (phase === 6) await shot("-manual");
    if (phase === 6) {
      const data = await snapshot();
      await click("자동 학습");
      assert.match(await lab.locator(".q-panels").innerText(), /수동/);
      await click("수동 학습");
      await click("정책 평가");
      await click("한 행동");
      assert.match(await formula.innerText(), /평가 Q 유지/);
      await click("학습 복귀");
      assert.deepEqual(await snapshot(), data);
      await click("A로 저장");
      await click("에피소드 재시작");
      await phaseIs(0);
      await page.getByText("학습 지표 · A와 비교", { exact: true }).click();
      await click("A 열기");
      assert.deepEqual(await snapshot(), data);
    }
    if (phase >= 9) {
      assert.match(display, /Q 이전 → 이후 · 0 → -0.3/);
      await click("정책");
      const text = await lab.locator(".q-grid [data-cell='20']").innerText();
      assert.equal(text.includes("↑→↓←"), phase === 9);
      await click("행동 가치");
    }
  }
  await page.getByLabel("재생 단위").selectOption("action");
  await click("위로");
  await stepCount(2);
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowUp");
  await page.keyboard.up("ArrowUp");
  await stepCount(3);
  await page.getByLabel("재생 단위").selectOption("phase");
  await click("전체 학습 초기화");
  await click("재생");
  await formula.getByText(/계산 2 \/ 10/).waitFor();
  await phaseIs(2);
  await click("왼쪽으로");
  await click("재생");
  await click("일시정지");
  await phaseIs(3);
  await page.getByLabel("재생 단위").selectOption("action");
  await click("한 행동");
  assert.equal(await grid.locator("[data-cell='20'][data-next=true]").count(), 1);
  assert.match(await formula.innerText(), /갱신 전 max 0/);
  assert.match(await formula.innerText(), /Q 이전 → 이후 · 0 → -0.3/);
});
desktop(
  "자동 학습, 설정, 평가와 저장 복원",
  async ({ open, page, click, section, shot }) => {
    await open("AI / 강화학습");
    await section("learning-practice");
    await click("원리 관찰");
    const { lab, formula, grid, status, stepCount, phaseIs, snapshot } = labControls(page);
    const tableCells = lab.locator(".q-scroll table [data-active=true]");
    await click("전체 학습 초기화");
    await click("경로");
    for (let i = 1; i <= 10; i++) {
      await click("계산 단계");
      await phaseIs(i);
      if (i === 9) {
        assert.match(await formula.innerText(), /0 \+ 0.3 × \(-1\) ≈ -0.3/);
        assert.equal(await tableCells.getAttribute("title"), "-0.3");
      }
    }
    await shot("-grid");
    await page.getByRole("button", { name: "칸 (1, 2)" }).click();
    assert.equal(await lab.locator("tr[data-selected=true]").getAttribute("data-cell"), "1");
    await page.locator(".q-lab tbody tr").nth(3).locator("td button").nth(2).click();
    assert.equal(await grid.locator("[aria-pressed=true]").getAttribute("data-cell"), "3");
    assert.match(await formula.locator("button[title][aria-pressed=true]").innerText(), /^→/);
    await click("자유 실험");
    await page.getByLabel("최대 이동").fill("100000");
    await click("설정 적용 · 새로 시작");
    await page.getByLabel("격자 편집").selectOption("벽");
    for (const name of ["칸 (5, 2)", "칸 (4, 1)"]) await click(name);
    await page.getByLabel("격자 편집").selectOption("선택");
    await page.getByLabel("실행 횟수").fill("100000");
    await click("고속 학습");
    await click("수동 학습");
    await page.getByLabel("최대 이동").press("ArrowDown");
    await stepCount(0);
    await click("위로");
    await stepCount(1);
    await click("자동 학습");
    await click("기본값으로 초기화");
    await click("A로 저장");
    await page.getByLabel("실행 횟수").fill("300");
    await click("고속 학습");
    await page.getByText("학습 · 에피소드 300", { exact: true }).waitFor();
    assert.equal(
      await page.locator(".q-agent").evaluate((el) => getComputedStyle(el).transitionDuration),
      "0s",
    );
    for (const layer of ["행동 가치", "정책", "가치", "방문", "경로"]) {
      await click(layer);
      assert.equal(
        await lab.getByRole("button", { name: layer, exact: true }).getAttribute("aria-pressed"),
        "true",
      );
    }
    await click("성공률");
    assert.equal(await page.locator(".q-lab input[type=range]").inputValue(), "300");
    await shot("-metrics");
    const trained = await snapshot();
    await click("A 교체");
    await click("정책 평가");
    await click("한 행동");
    assert.match(await status.innerText(), /ε 0/);
    await click("재생");
    await click("일시정지");
    await click("학습 복귀");
    assert.deepEqual(await snapshot(), trained);
    await page.getByLabel("한 변의 칸 수").fill("65536");
    await click("설정 적용 · 새로 시작");
    await page.getByText(/격자 한 변은/).waitFor();
    assert.deepEqual(await snapshot(), trained);
    await page.getByLabel("한 변의 칸 수").fill("5");
    await page.getByLabel("실행 횟수").fill("100000");
    await click("고속 학습");
    await page.getByText(/남은 횟수/).waitFor();
    assert.deepEqual(await snapshot(), trained);
    await page.getByLabel("초기 ε").fill("0");
    await click("설정 적용 · 새로 시작");
    await page.getByText("최소 ε를 초기 ε 이하로 설정하세요.").waitFor();
    assert.deepEqual(await snapshot(), trained);
    await page.getByLabel("최소 ε").fill("0");
    await page.getByLabel("이동 보상").fill("-1");
    await page.getByLabel("할인율 γ").fill("0");
    await page.getByLabel("한 변의 칸 수").fill("4");
    await click("설정 적용 · 새로 시작");
    assert.match(await formula.innerText(), /γ = 0\s/);
    await click("한 행동");
    assert.match(await status.innerText(), /누적 -1/);
    await click("한 에피소드");
    await page.getByText(/다음 ε 0$/).waitFor();
    assert.equal(await page.locator(".q-lab svg[role=img] polyline").count(), 3);
    await page.getByLabel("격자 편집").selectOption("위험");
    await page.getByRole("button", { name: "칸 (1, 2)" }).click();
    assert.equal(await grid.locator("[data-cell='1']").getAttribute("data-kind"), "위험");
    await page.getByText("로컬 저장됨").waitFor();
  },
  async ({ page, click }) => {
    const { grid, status } = labControls(page);
    await page.locator(".gallery button").first().click();
    await page.getByText("A · 300회 저장됨").waitFor();
    assert.equal(await grid.locator("[data-cell]").count(), 16);
    await click("A 열기");
    assert.match(await status.innerText(), /학습 · 에피소드 300/);
    assert.equal(await grid.locator("[data-cell]").count(), 25);
  },
);

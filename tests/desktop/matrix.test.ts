import assert from "node:assert/strict";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { desktop } from "./app.ts";

desktop("행렬 연출 재생과 반복", async ({ page, open, click, shot }) => {
  await open("수학 / 선형대수");
  await page.locator("svg.plane").first().waitFor();
  const range = page.getByLabel("재생 위치");
  await click("원리 관찰");
  await click("처음");
  await click("결과 1행 2열");
  await click("다음 계산");
  await page.locator(".stage button:has(math)").first().click();
  await page.getByText(/항 1 ·/).waitFor();
  await click("다음 계산");
  await click("실행 코드");
  await page.locator(".source").nth(1).click();
  await page.getByText(/곱이 이번 항/).waitFor();
  await click("이전 연출");
  await page.getByLabel("재생 속도").selectOption("0.5");
  await click("▶ 재생");
  await page.locator('[data-flight="coefficient"]').waitFor();
  await shot("-copy", 360);
  await page.locator('[data-flight="product"]').waitFor();
  await shot("-product", 660);
  await page.locator('[data-flight="sum"]').waitFor();
  await shot("-write", 400);
  await click("Ⅱ 정지");
  const stopped = await range.inputValue();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  assert.equal(await range.inputValue(), stopped);
  await click("처음");
  await click("연출 반복");
  await page.waitForFunction(
    () => Number(document.querySelector<HTMLInputElement>('[aria-label="재생 위치"]')?.value) > 350,
  );
  await page.waitForFunction(
    () => Number(document.querySelector<HTMLInputElement>('[aria-label="재생 위치"]')?.value) < 300,
  );
  await click("Ⅱ 정지");
  assert.ok(Number(await range.inputValue()) < 680);
  await click("반복 해제");
  await click("14");
  await click("다음 연출");
  await click("다음 연출");
  const reason = page.locator(".reason");
  assert.match(await reason.innerText(), /실제 합 -1.*표시 0/);
  await click("연출 반복");
  // 2배속에서 짧게 나타나는 완료 장면도 매 프레임 확인한다.
  const waitForSum = (value: number) =>
    page.waitForFunction((expected) => {
      const reason = document.querySelector<HTMLElement>(".reason");
      if (!reason?.checkVisibility()) return false;
      const text = reason.textContent;
      return text.includes("실제 합 -1") && text.includes(`표시 ${expected}`);
    }, value);
  await waitForSum(-1);
  await shot("-loop");
  await waitForSum(0);
  await waitForSum(-1);
  await click("Ⅱ 정지");
  assert.match(await reason.innerText(), /표시 -1/);
  await click("반복 해제");
  await click("이전 연출");
  assert.match(await reason.innerText(), /표시 0/);
  await page.getByLabel("재생 속도").selectOption("2");
  await click("계산 반복");
  await waitForSum(-1);
  await click("Ⅱ 정지");
  await click("반복 해제");
  await page.getByLabel("재생 속도").selectOption("0.5");
  await click("끝");
  await click("이전 연출");
  await click("다음 연출");
  const start = await range.inputValue();
  await click("▶ 재생");
  await page.waitForFunction(
    (before) =>
      document.querySelector<HTMLInputElement>('[aria-label="재생 위치"]')?.value !== before,
    start,
  );
  if (process.env.SHOT) await page.waitForTimeout(1450);
  await click("Ⅱ 정지");
  await shot("");
});
let saved = "";
desktop(
  "행렬 편집과 비교, 저장 충돌 및 재시작",
  async ({ page, click, profile, shot, open }) => {
    await open("수학 / 선형대수");
    const range = page.getByLabel("재생 위치");
    const plane = page.locator("svg.plane").first();
    await plane.waitFor();
    await click("자유 실험");
    await click("끝");
    const preset = page.getByLabel("변환 예제");
    await preset.selectOption("identity");
    await page.locator('[aria-label*="도착 (1, 1)"]').waitFor();
    const handle = await page.locator("[data-start]").boundingBox();
    assert.ok(handle);
    const x = handle.x + handle.width / 2,
      y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 36, y - 24, { steps: 8 });
    await page.mouse.up();
    assert.ok(Number(await page.getByLabel("x", { exact: true }).inputValue()) > 1);
    await click("실행 취소");
    await page.locator('[aria-label*="도착 (1, 1)"]').waitFor();
    await page.getByLabel("S11").fill("7");
    await click("실행 취소");
    await page.locator('[aria-label*="도착 (1, 1)"]').waitFor();
    await page.getByLabel("S11").fill("7");
    await page.getByLabel("S11").fill("3");
    await page.locator('[aria-label*="도착 (3, 1)"]').waitFor();

    await click("초기 조건");
    await page.locator('[aria-label*="도착 (-1, 2)"]').waitFor();
    await click("A 고정 · 비교 시작");
    await click("순서 교환");
    await page.locator('[aria-label*="도착 (-2, 1)"]').waitFor();
    await click("나란히 보기");
    await shot("-compare");
    await click("A 독립 탐색");
    await page.getByLabel("A 위치").press("Home");
    await click("단계 동기화");
    await click("메모");
    await page.getByText("로컬 저장됨").waitFor();
    const lock = new DatabaseSync(join(profile, "learning.sqlite"));
    try {
      lock.exec("BEGIN IMMEDIATE");
      await page.locator("textarea").fill("기저");
      await page.getByText(/database is locked/).waitFor();
    } finally {
      lock.close();
    }
    await click("저장 재시도");
    await page.getByText("로컬 저장됨").waitFor();
    await click("메모");
    await click("☆ 북마크");
    await click("이전 계산");
    await click("실험 저장");
    saved = await range.inputValue();
    await click("☰ 목차");
    await click("관련　내적");
    await page.locator("math").first().waitFor();
    await click("‹ 이전 위치");
    assert.equal(await range.inputValue(), saved);
    await click("메모");
    for (const note of ["기저를", "기저를 비", "기저를 비교"])
      await page.locator("textarea").fill(note);
    await range.press("Home");
    await range.press("End");
    await range.press("Home");
    await click("다음 연출");
    saved = await range.inputValue();
  },
  async ({ page, click }) => {
    const range = page.getByLabel("재생 위치");
    const plane = page.locator("svg.plane").first();
    await page.locator(".gallery button").first().click();
    await plane.waitFor();
    assert.equal(await range.inputValue(), saved);
    assert.equal(await page.locator(".plane").count(), 2);
    await click("메모");
    assert.equal(await page.locator("textarea").inputValue(), "기저를 비교");
    await click("A로 복귀");
    await page.locator('[aria-label*="도착 (-1, 2)"]').waitFor();
    await click("저장본 열기");
    assert.notEqual(await range.inputValue(), saved);
    await page.getByText(/도착 차이 B/).waitFor();
    await click("B 유지 · 비교 종료");
    await click("재계산");
    await page.locator('[aria-label*="도착 (-2, 1)"]').waitFor();
  },
);

import assert from "node:assert/strict";
import { desktop } from "./app.ts";

desktop("오프라인 홈에서 행렬과 강화학습을 연다", async ({ page, open, click, section }) => {
  await page.reload();
  await open("수학 / 선형대수");
  await page.locator("svg.plane").first().waitFor();
  await click("LearnScope");
  await open("AI / 강화학습");
  await section("interaction");
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await page.locator(".scoreboard b").allInnerTexts(), ["1회", "0점"]);
});

desktop(
  "종이로 시작하고 학습 중 고른 야간 테마를 다음 실행에도 유지한다",
  async ({ page, open }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    const toggle = page.getByRole("switch", { name: "야간 모드" });
    const card = page.locator(".roadmap").first();
    assert.equal(
      await card.evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(250, 247, 239)",
    );
    await open("수학 / 선형대수");
    await toggle.click();
    assert.equal(await toggle.isChecked(), true);
    await page.getByRole("button", { name: "LearnScope" }).click();
    assert.equal(
      await card.evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(25, 46, 68)",
    );
  },
  async ({ page }) => {
    const toggle = page.getByRole("switch", { name: "야간 모드" });
    assert.equal(await toggle.isChecked(), true);
    await toggle.click();
    assert.equal(await toggle.isChecked(), false);
    assert.equal(
      await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme),
      "light",
    );
  },
);

desktop(
  "로드맵의 연결 과목과 검색, 최근 열람 순서와 복귀",
  async ({ page, click, shot }) => {
    assert.equal(await page.locator(".gallery").count(), 0);
    await click("연결 과목 · 컴퓨터 비전 / 이미지의 기하 →");
    await click("학습 시작 →");
    await page.getByRole("heading", { name: "컴퓨터 비전과 축척 보정", exact: true }).waitFor();
    await click("LearnScope");
    const search = page.getByRole("searchbox");
    await search.fill("없는검색어");
    await page.getByText("검색 결과가 없습니다.").waitFor();
    await search.fill("Q-Learning");
    await page.locator(".results button").filter({ hasText: "2.8 " }).first().click();
    await click("LearnScope");
    await click("수학");
    await click("전체 절 보기");
    await page.locator(".topic").first().click();
    await click("LearnScope");
    await shot("-gallery");
    await page.locator(".gallery button").last().click();
    await page.getByRole("heading", { name: "컴퓨터 비전과 축척 보정", exact: true }).waitFor();
  },
  async ({ page, shot }) => {
    assert.deepEqual(await page.locator(".gallery strong").allInnerTexts(), [
      "이미지의 기하",
      "선형대수",
      "강화학습",
    ]);
    await page.setViewportSize({ width: 760, height: 700 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    await shot("-narrow");
  },
);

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
  assert.deepEqual(await page.locator(".scoreboard b").allInnerTexts(), [
    "1회",
    "-0.1점",
    "0점",
    "-0.1점",
  ]);
});

desktop(
  "종이로 시작하고 학습 중 고른 야간 테마를 다음 실행에도 유지한다",
  async ({ page, open }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    const toggle = page.getByRole("switch", { name: "야간 모드" });
    const card = page.locator(".cards section").first();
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

import assert from "node:assert/strict";
import { desktop } from "./app.ts";

desktop("오프라인 홈에서 행렬과 강화학습을 연다", async ({ page, open, click, section }) => {
  await page.reload();
  await open("수학 / 선형대수");
  await page.locator("svg.plane").first().waitFor();
  await click("◈ LearnScope");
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

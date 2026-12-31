import assert from "node:assert/strict";
import type { Desktop } from "./app.ts";
export const outputs: Record<string, string> = {
  interaction: "오른쪽 (1, 5) 10",
  return: "8.9",
  markov: "시도 100 성공",
  policy: "↑ → ↓ ←",
  values: "↑ 평균과의 차이 3.0",
  table: "4 ['↑']",
  bellman: "최대 선택 3.5",
  td: "3.5 1.5 2.3",
  exploration: "활용 →",
  update: "10.0 10.0 [0, 3.0, 0, 0]",
  convergence: "1 10.0 0.297",
};
export function python({ page, click }: Desktop) {
  const code = page.locator(".code-reading > summary");
  const editor = page.getByLabel("Python 코드");
  const output = page.locator(".python pre");
  const variables = page.locator(".python dl");
  const run = async (expected = "실행 완료") => {
    await click("실행");
    await page
      .locator(".python [role=status]")
      .filter({ hasText: /실행 완료|오류/ })
      .waitFor({ timeout: 15000 });
    assert.ok((await page.locator(".python [role=status]").innerText()).startsWith(expected));
    return output.innerText();
  };
  return { editor, output, variables, run, code };
}

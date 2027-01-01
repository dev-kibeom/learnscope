import assert from "node:assert/strict";
import type { Desktop } from "./app.ts";
export const outputs: Record<string, string> = {
  interaction: "오른쪽 (1, 5) 100",
  return: "여섯 걸음 59.049",
  cost: "89",
  state: "(3, 2) → (3, 3) -10",
  policy: "↑ → ↓ ←",
  values: "↑ 평균과의 차이 3.0",
  table: "4 ['↑']",
  markov: "시도 100 성공",
  bellman: "최대 선택 2.6",
  td: "2.6 0.6 2.12",
  exploration: "활용 →",
  update: "100.0 100.0 [0, 30.0, 0, 0]",
  convergence: "1 100.0 0.297",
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

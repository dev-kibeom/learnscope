import assert from "node:assert/strict";
import { desktop } from "./app.ts";
import { outputs, python } from "./python.ts";

for (const [id, expected] of Object.entries(outputs)) {
  desktop(`Python 예제 ${id}`, async (app) => {
    const { open, section, page } = app;
    await open("AI / 강화학습");
    await section(id);
    const { editor, code, run } = python(app);
    assert.equal(await editor.count(), 0);
    await code.click();
    const text = await run();
    assert.ok(text.includes(expected), text);
    if (id === "interaction") {
      await editor.fill((await editor.inputValue()).replace('action = "오른쪽"', 'action = "위"'));
      assert.match(await run(), /위 \(1, 4\) 0/);
    }
    if (id === "policy") assert.equal(await page.locator(".python meter").count(), 4);
  });
}
desktop(
  "Python 단계 실행, 오류, 중지와 편집 복원",
  async (app) => {
    const { page, open, click, section } = app;
    await open("AI / 강화학습");
    const { editor, output, variables, run, code } = python(app);
    await section("return");
    await code.click();
    const original = await editor.inputValue();
    await click("한 줄 실행");
    await page.getByText(/일시정지 · 1행/).waitFor({ timeout: 15000 });
    assert.deepEqual(await variables.locator("dd").allInnerTexts(), [
      "—",
      "—",
      "—",
      "—",
      "—",
      "[-0.1, 10]",
    ]);
    await click("한 줄 실행");
    await page.getByText(/일시정지 · 2행/).waitFor();
    assert.equal(await variables.locator("[data-active=true] dd").innerText(), "0.9");
    assert.equal(await page.locator(".python [data-active=true]").count(), 1);
    await click("끝까지 실행");
    await page.getByText(/실행 완료/).waitFor();
    assert.match(await output.innerText(), /8.9/);
    assert.equal(await variables.locator("[data-active=true]").count(), 0);
    await editor.fill(original.replace("[-0.1, 10]", "[-0.1, -0.1, 10]"));
    assert.match(await run(), /7\.91\s*$/);
    await editor.fill("print(missing)");
    assert.match(await output.innerText(), /실행하면/);
    await run("오류");
    assert.match(await page.getByRole("alert").innerText(), /변수 이름.*NameError/);
    await editor.fill("i = 0\nwhile True:\n    i += 1");
    await click("한 줄 실행");
    await page.getByText(/일시정지 · 1행/).waitFor({ timeout: 15000 });
    await click("끝까지 실행");
    await click("중지");
    await click("예제 초기화");
    assert.equal(await editor.inputValue(), original);
    await editor.fill(original.replace("gamma = 0.9", "gamma = 0"));
    assert.match(await run(), /10 0 -0.1/);
    await section("learning-practice");
    await code.click();
    assert.match(await run(), /출발 행 ↑ → ↓ ←/);
    await page.getByText("로컬 저장됨").waitFor();
  },
  async (app) => {
    const { page, click, section } = app;
    const { code } = python(app);
    await click("최근 학습 이어보기 →");
    await section("return");
    await code.click();
    assert.match(await page.getByLabel("Python 코드").inputValue(), /gamma = 0\n/);
  },
);

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { _electron, type Page } from "playwright-core";
import { evaluatePolicy } from "../src/core/walk.ts";

async function checkQuestions(page: Page) {
  for (const question of await page.locator("article > blockquote").all()) {
    assert.match(await question.innerText(), /^Q\s/);
    assert.ok(await question.evaluate((q) => q.previousElementSibling !== null));
  }
}

test("오프라인 학습, 연출, 비교 및 재시작", async (t) => {
  const profile = await mkdtemp(join(tmpdir(), "learnscope-"));
  t.after(() => rm(profile, { recursive: true, force: true }));
  const executablePath = process.env.LEARNSCOPE_BINARY;
  const errors: string[] = [];
  let saved = "";
  for (const restart of [false, true]) {
    const app = await _electron.launch({
      executablePath,
      chromiumSandbox: true,
      args: [`--user-data-dir=${profile}`, ...(executablePath ? [] : ["."])],
    });
    try {
      const page = await app.firstWindow();
      page.setDefaultTimeout(5000);
      page.on("pageerror", (e) => {
        errors.push(String(e));
        console.error(e);
      });
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.context().setOffline(true);
      await page.getByText("학습 경로").waitFor();
      await page.reload();
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).first().click();
      const shot = async (name: string) => {
        if (process.env.SHOT)
          await page.screenshot({
            path: process.env.SHOT.replace(".png", `${name}.png`),
            fullPage: true,
          });
      };
      const range = page.getByLabel("재생 위치");
      const plane = page.locator("svg.plane").first();
      try {
        if (restart) {
          await click("최근 학습 이어보기 →");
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
          await click("개념 학습");
          const sections = page.locator("nav button[aria-pressed]");
          assert.equal(await sections.count(), 50);
          for (const section of await sections.all()) {
            await section.click();
            await checkQuestions(page);
            assert.equal(await page.locator("article mark, .body > pre").count(), 0);
          }
          await click("7.8　비가환성과 교환 조건");
          await click("둘 다 (−2, 2)");
          await page.getByText("맞습니다.").waitFor();
          await click("균일 확대 후 회전");
          await page.locator('[aria-label*="도착 (-2, 2)"]').waitFor();
          await page.setViewportSize({ width: 760, height: 700 });
          await page.emulateMedia({ colorScheme: "dark" });
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true,
          );
          await shot("-review");
          await click("학습 완료 표시");
          await click("◈ LearnScope");
          await page.getByText("1 / 50 절 완료").waitFor();
        } else {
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
            await click("◈ LearnScope");
          }
          await page.evaluate(() => {
            const original = Worker.prototype.postMessage;
            Worker.prototype.postMessage = function (this: Worker, msg) {
              if (msg.input.S[0][0] === 7) setTimeout(() => original.call(this, msg), 250);
              else original.call(this, msg);
            } as Worker["postMessage"];
          });
          await click("학습 시작 →");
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
          await click("1.2　좌표계와 벡터의 성분");
          await click("예제 경로");
          await page.getByText("변위 (-2, 3) · 변위의 크기 3.60555칸").waitFor();
          await page.getByText("점선 · 가로 후 세로 이동 거리 5칸").waitFor();
          await shot("-route");
          await page.getByLabel("x", { exact: true }).fill("3");
          await page.getByText("실선 · 직선 이동 거리 3칸").waitFor();
          await page.getByText("점선 · 가로 후 세로 이동 거리 3칸").waitFor();
          await click("변위 (0, 0), 이동 거리 4칸");
          await page.getByText("맞습니다.").waitFor();
          await click("1.3　벡터의 크기와 방향");
          await click("축소");
          await page.getByLabel("x", { exact: true }).fill("3");
          await page.getByLabel("y", { exact: true }).fill("4");
          await page.getByText("벡터의 길이 5", { exact: true }).waitFor();
          await click("1.1　벡터의 정의");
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
          await click("2.1　행렬의 정의");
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
          await click("2.2　행과 열");
          assert.equal(await plane.count(), 0);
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
          await click("3.2　선형과 비선형");
          await click("a = b = 1");
          await page.getByText("점선 N = (2, 1)").waitFor();
          await click("입력 2배");
          await page.getByText("실선 L = (4, 2)").waitFor();
          await page.getByText("점선 N = (6, 2)").waitFor();
          await shot("-linearity");
          await click("3.3　선형결합의 정의");
          await page.getByText("합 = (4, 2)", { exact: true }).waitFor();
          await click("3.4　선형결합의 기하학적 의미");
          await page.getByLabel("a", { exact: true }).fill("3");
          await page.getByText("합 = (5, 2)", { exact: true }).waitFor();
          await shot("-sum");
          await click("3.6　선형독립과 선형종속");
          await page.getByLabel("a", { exact: true }).fill("2");
          await page.getByLabel("b", { exact: true }).fill("-1");
          await page.getByText("합 = (0, 0)", { exact: true }).waitFor();
          await click("4.4　행렬-벡터 곱의 정의");
          await click("상품 표");
          await page.locator('[aria-label*="도착 (8, 9)"]').waitFor();
          await page.getByLabel("변환 예제").selectOption("base");
          await page.locator('[aria-label*="도착 (-1, 2)"]').waitFor();
          await click("1.1　벡터의 정의");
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
          await page.waitForTimeout(360);
          await shot("-copy");
          await page.locator('[data-flight="product"]').waitFor();
          await page.waitForTimeout(660);
          await shot("-product");
          await page.locator('[data-flight="sum"]').waitFor();
          await page.waitForTimeout(400);
          await shot("-write");
          await click("Ⅱ 정지");
          const stopped = await range.inputValue();
          await page.waitForTimeout(100);
          assert.equal(await range.inputValue(), stopped);
          await click("처음");
          await click("연출 반복");
          await page.waitForTimeout(1550);
          await click("Ⅱ 정지");
          assert.ok(Number(await range.inputValue()) < 680);
          await click("반복 해제");
          await click("14");
          await click("다음 연출");
          await click("다음 연출");
          const reason = page.locator(".reason");
          assert.match(await reason.innerText(), /실제 합 -1.*표시 0/);
          await click("연출 반복");
          const completed = reason.filter({ hasText: /실제 합 -1.*표시 -1/ });
          await completed.waitFor();
          await shot("-loop");
          await reason.filter({ hasText: /실제 합 -1.*표시 0/ }).waitFor();
          await completed.waitFor();
          await click("Ⅱ 정지");
          assert.match(await reason.innerText(), /표시 -1/);
          await click("반복 해제");
          await click("이전 연출");
          assert.match(await reason.innerText(), /표시 0/);
          await page.getByLabel("재생 속도").selectOption("2");
          await click("계산 반복");
          await completed.waitFor();
          await click("Ⅱ 정지");
          await click("반복 해제");
          await page.getByLabel("재생 속도").selectOption("0.5");
          await click("끝");
          await click("이전 연출");
          await click("다음 연출");
          await click("▶ 재생");
          await page.waitForTimeout(1450);
          await click("Ⅱ 정지");
          await shot("");
          await click("실행 코드");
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
          await page.waitForTimeout(350);
          assert.match((await plane.getAttribute("aria-label")) ?? "", /도착 \(1, 1\)/);
          await page.getByLabel("S11").fill("7");
          await page.getByLabel("S11").fill("3");
          await page.locator('[aria-label*="도착 (3, 1)"]').waitFor();
          await page.waitForTimeout(350);
          assert.match((await plane.getAttribute("aria-label")) ?? "", /도착 \(3, 1\)/);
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
        }
        assert.deepEqual(errors, []);
      } catch (e) {
        console.error((await page.locator("body").innerText()).slice(0, 1600));
        throw e;
      }
      const exited = new Promise((resolve) => app.process().once("exit", resolve));
      if (restart) await page.close();
      else await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      assert.equal(await exited, 0);
    } finally {
      await app.close();
    }
  }
});

test("Grid World의 계산, 표, 실험, 평가와 저장 복원", async (t) => {
  const profile = await mkdtemp(join(tmpdir(), "learnscope-grid-"));
  t.after(() => rm(profile, { recursive: true, force: true }));
  const executablePath = process.env.LEARNSCOPE_BINARY;
  for (const reopen of [false, true]) {
    const app = await _electron.launch({
      executablePath,
      chromiumSandbox: true,
      args: [`--user-data-dir=${profile}`, ...(executablePath ? [] : ["."])],
    });
    try {
      const page = await app.firstWindow();
      page.setDefaultTimeout(5000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.context().setOffline(true);
      const click = (name: string) =>
        page.getByRole("button", { name, exact: true }).first().click();
      const code = page.locator(".code-reading > summary");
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
      if (reopen) {
        await click("최근 학습 이어보기 →");
        await page.getByText("A · 300회 저장됨").waitFor();
        assert.equal(await grid.locator("[data-cell]").count(), 16);
        await click("A 열기");
        assert.match(await status.innerText(), /학습 · 에피소드 300/);
        assert.equal(await grid.locator("[data-cell]").count(), 25);
        await click("개념 학습");
        await page.locator("nav button[aria-pressed]").nth(1).click();
        await code.click();
        assert.match(await page.getByLabel("Python 코드").inputValue(), /gamma = 0\n/);
      } else {
        const ai = page.locator(".cards section").filter({ hasText: "AI / 강화학습" });
        assert.equal(await ai.locator("h2").innerText(), "01. 강화학습의 기초");
        await ai.getByRole("button").click();
        assert.equal(await page.locator("nav h3").first().innerText(), "01. 강화학습의 기초");
        assert.match(await page.locator("nav small").first().innerText(), /AI \/ 강화학습/);
        const blocks = page.locator("nav button[aria-pressed]");
        assert.equal(await blocks.count(), 22);
        assert.equal(await page.locator("article p b").first().innerText(), "강화학습");
        assert.equal(await page.locator("article tbody tr").count(), 4);
        await click("(5, 2)에서 2스텝, −0.2점");
        await page.getByText("맞습니다.").waitFor();
        const outputs = [
          "오른쪽 (1, 5) 10",
          "8.9",
          "시도 100 성공",
          "↑ → ↓ ←",
          "← 1.0",
          "4 ['↑']",
          null,
          "최대 선택 3.5",
          "3.5 1.5 2.3",
          "활용 →",
          "10.0 10.0 [0, 3.0, 0, 0]",
          "1 10.0 0.297",
        ];
        const editor = page.getByLabel("Python 코드");
        const output = page.locator(".python pre");
        const variables = page.locator(".python dl");
        const run = async () => {
          await click("실행");
          await page
            .locator(".python [role=status]")
            .filter({ hasText: /실행 완료|오류/ })
            .waitFor({ timeout: 15000 });
          return output.innerText();
        };
        for (const [i, section] of (await blocks.all()).entries()) {
          await section.click();
          assert.equal(await page.getByText("외부 AI에 질문할 학습 맥락").count(), 0);
          assert.equal(await page.getByLabel(/공유 미리보기/).count(), 0);
          const expected = outputs[i];
          assert.equal(await page.locator(".q-lab").count(), expected ? 0 : 1);
          if (expected) {
            assert.equal(await editor.count(), 0);
            const demo = page.locator(".demo");
            assert.ok(await demo.isVisible());
            const slide = (name: string, value: string) =>
              demo.getByLabel(name, { exact: true }).fill(value);
            const result = () =>
              demo
                .locator("output")
                .allInnerTexts()
                .then((t) => t.join(" "));
            const scores = () => demo.locator(".scoreboard b").allInnerTexts();
            switch (i) {
              case 0:
                assert.equal(await demo.locator("[data-cell]").count(), 25);
                await page.keyboard.down("ArrowRight");
                await page.keyboard.down("ArrowRight");
                await page.keyboard.up("ArrowRight");
                assert.deepEqual(await scores(), ["1회", "-0.1점", "0점", "-0.1점"]);
                assert.match(await result(), /5, 2/);
                await page.keyboard.press("ArrowUp");
                assert.match(await result(), /제자리/);
                assert.deepEqual(await scores(), ["2회", "-0.2점", "0점", "-0.2점"]);
                await click("다시 시작");
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                for (const d of ["오른쪽으로 이동", "오른쪽으로 이동", "위로 이동", "위로 이동"])
                  await click(d);
                assert.match(await result(), /위험 도착/);
                await page.keyboard.press("ArrowRight");
                assert.deepEqual(await scores(), ["4회", "-10.3점", "0점", "-10.3점"]);
                await click("다시 시작");
                for (const key of ["ArrowUp", "ArrowRight"])
                  for (let n = 0; n < 4; n++) await page.keyboard.press(key);
                assert.match(await result(), /목표 도착/);
                assert.deepEqual(await scores(), ["8회", "-0.7점", "+10점", "9.3점"]);
                assert.equal(await demo.locator(".walk-reward").textContent(), "+10");
                await page.keyboard.press("Space");
                await page.keyboard.press("ArrowLeft");
                await click("오른쪽으로 이동");
                assert.deepEqual(await scores(), ["2회", "-0.2점", "0점", "-0.2점"]);
                assert.deepEqual(
                  await demo.locator(".walk-log tbody tr").first().locator("td").allInnerTexts(),
                  ["2", "(5, 1)", "→", "-0.1", "(5, 2)", "-0.2"],
                );
                assert.match(await demo.locator(".walk-log tbody tr").last().innerText(), /충돌/);
                for (let n = 2; n < 100; n++) await page.keyboard.press("ArrowUp");
                assert.match(await result(), /이동 한도/);
                assert.deepEqual(await scores(), ["100회", "-10점", "0점", "-10점"]);
                await click("다시 시작");
                assert.equal(await demo.locator(".walk-log tbody tr").count(), 0);
                break;
              case 1:
                assert.deepEqual(await demo.locator(".goal-bar b").allInnerTexts(), ["9", "9"]);
                await click("↑ 부딪혀 한 걸음 늦추기");
                assert.deepEqual(await demo.locator(".goal-bar b").allInnerTexts(), ["9", "8.1"]);
                assert.deepEqual(await scores(), ["1회", "-0.1점", "0점", "-0.1점"]);
                await page.keyboard.press("ArrowRight");
                await page.keyboard.press("ArrowRight");
                assert.match(await result(), /7\.9$/);
                assert.deepEqual(await scores(), ["3회", "-0.2점", "+8.1점", "7.9점"]);
                assert.match(await demo.locator(".timeline > div").nth(1).innerText(), /-0.1 × 1/);
                await slide("할인율 γ", "1");
                assert.deepEqual(await scores(), ["3회", "-0.2점", "+10점", "9.8점"]);
                assert.deepEqual(await demo.locator(".goal-bar b").allInnerTexts(), ["10", "10"]);
                await slide("할인율 γ", "0.9");
                await demo.getByLabel("할인율 γ").press("Space");
                await page.keyboard.press("ArrowRight");
                await page.keyboard.press("ArrowRight");
                assert.deepEqual(await scores(), ["2회", "-0.1점", "+9점", "8.9점"]);
                assert.match(await result(), /8.9$/);
                await page.keyboard.press("Space");
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                await click("앞 절 경로 가져오기");
                assert.deepEqual(await scores(), ["1회", "-0.1점", "0점", "-0.1점"]);
                await demo.getByRole("button", { name: "칸 (1, 3)" }).click();
                await click("오른쪽으로 이동");
                await click("오른쪽으로 이동");
                await slide("할인율 γ", "0");
                assert.match(await result(), /-0.1$/);
                await demo.getByLabel("할인율 γ").press("Space");
                await page.keyboard.press("ArrowRight");
                await page.keyboard.press("ArrowRight");
                assert.deepEqual(await scores(), ["2회", "-0.1점", "0점", "-0.1점"]);
                assert.match(await result(), /-0.1$/);
                break;
              case 2:
                assert.match(await result(), /파괴 성공 · 50% → .4, 2.*파괴 실패 · 50% → .5, 2/);
                await click("100회 반복 실험");
                assert.match(await demo.locator(".wall-trials").innerText(), /시도 100회/);
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                await slide("벽 파괴 확률 (%)", "0");
                await click("위로 이동");
                assert.match(await result(), /벽 파괴 실패/);
                assert.deepEqual(await scores(), ["1회", "-0.1점", "0점", "-0.1점"]);
                await slide("벽 파괴 확률 (%)", "100");
                await click("100회 반복 실험");
                assert.match(
                  await demo.locator(".wall-trials").innerText(),
                  /시도 100회 · 성공 100회/,
                );
                await click("위로 이동");
                assert.match(await result(), /벽 파괴 성공/);
                assert.equal(await demo.locator('[data-kind="벽"]').count(), 2);
                await page.keyboard.press("ArrowDown");
                await demo.locator(".preview-actions button").first().click();
                assert.match(await result(), /이동 · 100% → .4, 2/);
                await page.keyboard.press("ArrowUp");
                assert.match(await result(), /이동 성공/);
                assert.match(await demo.innerText(), /1회 시도 · 1회 성공/);
                await page.keyboard.press("Space");
                assert.equal(await demo.locator('[data-kind="벽"]').count(), 3);
                assert.match(await demo.locator(".wall-trials").innerText(), /시도 0회/);
                await page.keyboard.press("ArrowRight");
                assert.match(await demo.locator(".branches b").innerText(), /5, 3/);
                assert.match(await result(), /100% → .5, 4/);
                await demo.getByRole("button", { name: "칸 (1, 4)" }).click();
                await demo.locator(".preview-actions button").nth(1).click();
                assert.match(await result(), /1, 5.*10/);
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                await click("오른쪽으로 이동");
                assert.deepEqual(await scores(), ["1회", "0점", "+10점", "10점"]);
                assert.equal(await demo.locator(".branches").count(), 0);
                break;
              case 3: {
                const summary = demo.locator(".policy-results");
                assert.equal(await demo.locator(".walk-directions").count(), 0);
                await page.keyboard.press("ArrowRight");
                const first = await result();
                assert.match(first, /정책 · u/);
                await page.keyboard.press("ArrowLeft");
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                await page.keyboard.press("ArrowRight");
                assert.equal(await result(), first);
                await page.keyboard.press("ArrowDown");
                assert.match(await summary.innerText(), /100개 에피소드/);
                assert.equal(await result(), first);
                const draw = async () => (await result()).match(/정책 · u = ([0-9.]+)/)?.[1];
                await page.keyboard.press("ArrowRight");
                const secondDraw = await draw();
                assert.ok(secondDraw);
                await page.keyboard.press("ArrowLeft");
                await page.keyboard.press("Space");
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                assert.equal(await summary.count(), 0);
                await page.keyboard.press("ArrowRight");
                assert.equal(await draw(), secondDraw);
                await page.keyboard.press("ArrowDown");
                const uniform = [1, 1, 1, 1];
                const previous = evaluatePolicy(20, uniform, {}, 0.9);
                const next = evaluatePolicy(20, uniform, {}, 0.9, previous.rng);
                assert.deepEqual(
                  (await summary.locator(".frequency b").allInnerTexts()).map((t) =>
                    Number(t.match(/\d+/)?.[0]),
                  ),
                  next.counts,
                );
                await slide("↑ 비중", "3");
                assert.equal(await summary.count(), 0);
                assert.match(await demo.innerText(), /↑ 50%/);
                await click("다시 시작");
                await click("위쪽만 이동");
                await demo.getByRole("checkbox").check();
                await slide("↑ 비중", "0");
                assert.ok(await demo.getByRole("button", { name: /한 스텝/ }).isDisabled());
                await slide("→ 비중", "1");
                await click("→ 한 스텝");
                assert.match(await result(), /정책 .*→ 100%/);
                await page.keyboard.press("ArrowRight");
                assert.match(await result(), /↑ 100%.*제자리/s);
                await page.keyboard.press("ArrowUp");
                await demo.locator(".scoreboard").getByText("3회").waitFor();
                await page.keyboard.press("ArrowUp");
                assert.ok(await demo.getByRole("button", { name: "↑ 재생" }).isVisible());
                await page.keyboard.press("ArrowUp");
                await page.keyboard.press("ArrowLeft");
                assert.deepEqual(await scores(), ["2회", "-0.2점", "0점", "-0.2점"]);
                await page.keyboard.press("ArrowDown");
                assert.match(await summary.innerText(), /한도 도달 100%/);
                assert.match(await summary.innerText(), /평균 이동 100회/);
                assert.match(await summary.innerText(), /평균 리턴 -10점/);
                await page.keyboard.press("Space");
                assert.equal(await summary.count(), 0);
                assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
                await click("앞 절 경로 가져오기");
                assert.deepEqual(await scores(), ["2회", "-0.1점", "+9점", "8.9점"]);
                await page.keyboard.press("ArrowLeft");
                assert.deepEqual(await scores(), ["1회", "-0.1점", "0점", "-0.1점"]);
                await page.keyboard.press("ArrowRight");
                assert.deepEqual(await scores(), ["2회", "-0.2점", "0점", "-0.2점"]);
                await slide("↑ 비중", "0");
                await slide("→ 비중", "1");
                await click("→ 한 스텝");
                assert.deepEqual(await scores(), ["3회", "-0.2점", "+8.1점", "7.9점"]);
                assert.equal(await demo.locator(".walk-reward").textContent(), "+10");
                await click("↓ 100회 실행");
                assert.match(await summary.innerText(), /목표 도달 100%/);
                assert.match(await summary.innerText(), /평균 리턴 8.9점/);
                await slide("할인율 γ", "1");
                assert.deepEqual(await scores(), ["3회", "-0.2점", "+10점", "9.8점"]);
                break;
              }
              case 4: {
                const estimates = demo.locator(".value-results");
                await page.keyboard.press("ArrowDown");
                assert.match(await estimates.innerText(), /상태 가치 V · 100회/);
                assert.equal(await estimates.locator("tbody tr").count(), 4);
                assert.equal(
                  await estimates.locator("tbody tr").nth(1).locator("td").nth(2).innerText(),
                  "10",
                );
                await click("행동 가치 Q");
                await page.keyboard.press("ArrowRight");
                assert.deepEqual(await scores(), ["1회", "0점", "+10점", "10점"]);
                assert.match(await result(), /첫 행동 고정/);
                await page.keyboard.press("ArrowLeft");
                await page.keyboard.press("ArrowDown");
                assert.match(await estimates.innerText(), /첫 행동 → · 200회/);
                assert.match(await estimates.innerText(), /평균 리턴 10점/);
                await click("전체 지도 평가");
                assert.equal(await demo.locator(".demo-map strong").count(), 19);
                await demo.locator('.demo-map [data-cell="11"]').click();
                assert.match(await estimates.innerText(), /3, 2.*100회/);
                assert.match(await estimates.innerText(), /평균 리턴 -10점/);
                await slide("할인율 γ", "0.5");
                assert.equal(await estimates.count(), 0);
                assert.equal(await demo.locator(".demo-map strong").count(), 0);
                await click("위쪽만 이동");
                await demo.locator('.demo-map [data-cell="2"]').click();
                await click("→ 한 스텝");
                await page.keyboard.press("ArrowRight");
                assert.match(await result(), /정책 .*↑ 100%/);
                assert.deepEqual(await scores(), ["2회", "-0.2점", "0점", "-0.2점"]);
                assert.deepEqual(
                  (
                    await demo.locator(".walk-log tbody tr").first().locator("td").allInnerTexts()
                  ).slice(3, 6),
                  ["-0.1", "1", "-0.1"],
                );
                await page.keyboard.press("Space");
                await click("상태 가치 V");
                await page.keyboard.press("ArrowUp");
                await demo.locator(".scoreboard").getByText("1회").waitFor();
                await page.keyboard.press("ArrowUp");
                assert.ok(await demo.getByRole("button", { name: "↑ 재생" }).isVisible());
                for (const d of "↑→↓←") await slide(`${d} 비중`, "0");
                assert.match(await demo.getByRole("alert").innerText(), /합이 0/);
                await slide("→ 비중", "1");
                await click("↓ 100회 실행");
                assert.match(await estimates.innerText(), /평균 리턴 4.9점/);
                assert.match(await estimates.innerText(), /차이 ≈ 0/);
                break;
              }
              case 5: {
                assert.match(await result(), /정책 가중평균 ≈ 4.9\s*최댓값 4.9\s*최대 행동 →/);
                const imported = demo.locator("tr[data-selected=true]");
                assert.equal(await imported.getAttribute("data-cell"), "2");
                assert.deepEqual((await imported.locator("td").allInnerTexts()).slice(1, 4), [
                  "2.3",
                  "4.9",
                  "2.3",
                ]);
                await click("네 방향 동률 만들기");
                assert.match(await result(), /최대 행동 ↑→↓←/);
                await slide("↑ Q", "8");
                assert.match(await result(), /정책 가중평균 ≈ 4.9\s*최댓값 8\s*최대 행동 ↑/);
                await click("추정값 복원");
                assert.match(await result(), /최대 행동 →/);
                await demo.locator(".demo-map [data-cell='1']").click();
                assert.equal(
                  await demo.locator("tr[data-selected=true]").getAttribute("data-cell"),
                  "1",
                );
                assert.equal(await imported.locator("td").nth(1).innerText(), "—");
                await click("이 칸 100회 평가");
                assert.match(await result(), /정책 가중평균 ≈ 2.3/);
                await slide("→ Q", "9");
                await blocks.nth(4).click();
                assert.match(await page.locator(".value-results").innerText(), /평균 리턴 4.9점/);
                await section.click();
                assert.match(await result(), /최대 행동 →/);
                break;
              }
              case 7:
                await slide("← Q", "-6");
                assert.match(await result(), /평균 0[\s\S]*3.5$/);
                break;
              case 8:
                await slide("학습률 α", "1");
                assert.match(await result(), /3.5$/);
                break;
              case 9:
                assert.match(await demo.innerText(), /→ 85%/);
                await slide("탐험 확률 ε", "1");
                await click("한 번 뽑기");
                assert.match(await result(), /탐험/);
                break;
              case 10:
                for (let k = 0; k < 9; k++) await click("다음 계산");
                assert.match(await demo.innerText(), /0 → 3/);
                await click("위험 ↑");
                await click("끝까지 계산");
                assert.match(await demo.innerText(), /0 → -3/);
                break;
              case 11:
                await slide("학습률 α", "1");
                assert.match(await result(), /1 → 10/);
                break;
            }
            await code.click();
            if (i === 0) {
              await editor.press("ArrowUp");
              await click("메모");
              await page.getByLabel(/개인 메모/).press("ArrowRight");
              await click("메모");
              assert.deepEqual(await scores(), ["0회", "0점", "0점", "0점"]);
            }
            if (i === 1) {
              await editor.press("End");
              await editor.press("Space");
              await editor.press("Backspace");
              assert.deepEqual(await scores(), ["2회", "-0.1점", "0점", "-0.1점"]);
            }
            if (i === 0) await click("오른쪽으로 이동");
            const text = await run();
            assert.ok(text.includes(expected), text);
            if (i === 3) assert.equal(await page.locator(".python meter").count(), 4);
            if (i === 1) {
              await code.click();
              await editor.waitFor({ state: "detached" });
              assert.match(await result(), /-0.1$/);
            }
          }
          assert.deepEqual(await page.locator(".body mark, .body > pre").allInnerTexts(), []);
          await checkQuestions(page);
          assert.ok((await page.locator("article p:first-child b").count()) > 0);
          assert.doesNotMatch(await page.locator("article").innerText(), /\*\*/);
        }
        await blocks.nth(1).click();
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
        assert.match(await run(), /7\.9\s*$/);
        await editor.fill("print(missing)");
        assert.match(await output.innerText(), /실행하면/);
        await run();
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
        await blocks.nth(12).click();
        await code.click();
        assert.match(await run(), /출발 행 ↑ → ↓ ←/);
        assert.match(await status.innerText(), /학습 · 에피소드 1/);
        await click("원리 관찰");
        await click("수동 학습");
        await click("행동 가치");
        const actionCells = lab.locator(".q-four [data-active=true]");
        const tableCells = lab.locator(".q-scroll table [data-active=true]");
        for (let phase = 1; phase <= 10; phase++) {
          if (phase === 3) {
            assert.ok(
              await page.getByRole("button", { name: "계산 단계", exact: true }).isDisabled(),
            );
            await page.keyboard.press("ArrowRight");
            await page.keyboard.press("ArrowLeft");
          } else await click("계산 단계");
          await phaseIs(phase);
          assert.equal(
            await lab.locator("tr[data-current=true]").getAttribute("data-cell"),
            phase < 4 ? "20" : "21",
          );
          assert.ok((await status.innerText()).includes(phase < 5 ? "누적 0" : "누적 -0.1"));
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
              /r = -0.1/,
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
            "r -0.1",
            "갱신 전 max 0",
            "y = -0.1",
            "δ = -0.1",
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
              .then((v) => v.includes("-0.1")),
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
          if (phase === 6 && process.env.SHOT)
            await page.screenshot({
              path: process.env.SHOT.replace(".png", "-manual.png"),
              fullPage: true,
            });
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
            assert.match(display, /Q 이전 → 이후 · 0 → -0.03/);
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
        assert.match(await formula.innerText(), /Q 이전 → 이후 · 0 → -0.03/);
        await click("자동 학습");
        await click("전체 학습 초기화");
        await click("경로");
        for (let i = 1; i <= 10; i++) {
          await click("계산 단계");
          await phaseIs(i);
          if (i === 9) {
            assert.match(await formula.innerText(), /0 \+ 0.3 × \(-0.1\) ≈ -0.03/);
            assert.equal(await tableCells.getAttribute("title"), "-0.03");
          }
        }
        if (process.env.SHOT)
          await page.screenshot({
            path: process.env.SHOT.replace(".png", "-grid.png"),
            fullPage: true,
          });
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
            await lab
              .getByRole("button", { name: layer, exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );
        }
        await click("성공률");
        assert.equal(await page.locator(".q-lab input[type=range]").inputValue(), "300");
        if (process.env.SHOT)
          await page.screenshot({
            path: process.env.SHOT.replace(".png", "-metrics.png"),
            fullPage: true,
          });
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
      }
      assert.deepEqual(errors, []);
    } finally {
      await app.close();
    }
  }
});

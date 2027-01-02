import assert from "node:assert/strict";
import { join } from "node:path";
import { openRecords } from "../../src/main/records.ts";
import oldGrid from "../fixtures/grid-risk-main.json" with { type: "json" };
import { desktop } from "./app.ts";

const id = "learning/tabular/grid/rl.grid@1";

desktop(
  "이전 위험 종료 기록은 재실행과 북마크에서 초기화하고 응답과 개인 기록은 보존한다",
  async ({ profile, open, page }) => {
    await open("AI / 강화학습");
    assert.equal(await page.getByText(/적용된 규칙을 확인/).count(), 0);
    await page.getByText("로컬 저장됨").waitFor();
    const db = openRecords(join(profile, "learning.sqlite"));
    db.read();
    db.save([
      { path: [id, "block"], value: "state" },
      { path: [id, "notes", "interaction"], value: "처음" },
      { path: [id, "notes", "state"], value: "나중" },
      { path: [id, "answers", "interaction"], value: 0 },
      { path: [id, "learnedTerms", "보상"], value: true },
      { path: [id, "exp", "grid"], value: oldGrid.ended },
      { path: [id, "exp", "evaluation"], value: oldGrid.evaluation },
      { path: [id, "exp", "baseline"], value: oldGrid.middle },
      ...["interaction", "state"].map((block) => ({
        path: [id, "marks", block],
        value: {
          block,
          mode: "원리 관찰",
          exp: { time: 0, selected: "", grid: oldGrid.middle, baseline: oldGrid.ended },
        },
      })),
    ]);
    db.close();
  },
  async ({ profile, click, page }) => {
    await page.locator(".gallery button").first().click();
    await page.getByText(/적용된 규칙을 확인/).waitFor();
    await click("확인");
    await page.getByText("이전 확인 문제 응답").click();
    await page.getByText(/이전 문항에서 1번 선택/).waitFor();
    const choice = page.getByRole("button", { name: "(5, 2)에서 1스텝, 0점" });
    assert.equal(await choice.getAttribute("aria-pressed"), "false");
    await click("(5, 2)에서 2스텝, 0점");
    await page
      .locator("nav button")
      .filter({ hasText: /★.*이전 상태와 행동/ })
      .click();
    await page
      .locator(".q-lab")
      .getByText(/학습 · 에피소드 1/)
      .first()
      .waitFor();
    assert.equal(await page.getByText("A 교체").count(), 0);
    await page.getByText("로컬 저장됨").waitFor();
    await page.reload();
    await page.locator(".gallery button").first().click();
    assert.equal(await page.getByText(/적용된 규칙을 확인/).count(), 0);
    const db = openRecords(join(profile, "learning.sqlite"));
    const session = db.read().sessions[id];
    db.close();
    assert.equal(session.block, "interaction");
    assert.deepEqual(session.answers, { interaction: 0, "interaction/risk-continues": 1 });
    assert.deepEqual(session.notes, { interaction: "처음\n\n상태와 행동\n나중" });
    assert.deepEqual(session.learnedTerms, ["보상"]);
    assert.deepEqual(session.exp, { time: 0, selected: "" });
    for (const key of ["state", "interaction"]) {
      assert.deepEqual(session.marks[key].exp, session.exp);
      assert.equal(session.marks[key].block, "interaction");
    }
  },
);

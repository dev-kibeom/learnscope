import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { _electron } from "playwright-core";

test("오프라인에서 수식과 그림을 함께 갱신하고 마지막 창을 닫으면 종료한다", async (t) => {
  const profile = await mkdtemp(join(tmpdir(), "learnscope-"));
  t.after(() => rm(profile, { recursive: true, force: true }));
  const executablePath = process.env.LEARNSCOPE_BINARY;
  const app = await _electron.launch({
    executablePath,
    chromiumSandbox: true,
    args: [`--user-data-dir=${profile}`, ...(executablePath ? [] : ["."])],
  });
  try {
    const page = await app.firstWindow();
    page.on("console", (message) => {
      if (message.type() === "error") console.error(message.text());
    });
    await page.context().setOffline(true);
    await page.reload();
    await page.getByRole("heading", { name: /확대.*회전/ }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole("img", { name: /도착 \(-1, 2\)/ }).waitFor();
    const math = page.locator("math");
    assert.match((await math.textContent()) ?? "", /RS/);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    await page.getByRole("button", { name: /회전.*확대/ }).click();
    await page.getByRole("img", { name: /도착 \(-2, 1\)/ }).waitFor();
    assert.match((await math.textContent()) ?? "", /SR/);
    const exited = new Promise((resolve) => app.process().once("exit", resolve));
    await page.close();
    assert.equal(await exited, 0);
  } finally {
    await app.close();
  }
});

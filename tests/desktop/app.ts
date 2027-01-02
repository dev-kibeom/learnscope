import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { _electron, type Page } from "playwright-core";

function controls(page: Page, profile: string) {
  const click = (name: string) => page.getByRole("button", { name, exact: true }).first().click();
  const section = (id: string) => page.locator(`nav button[data-block="${id}"]`).click();
  const open = async (category: string) => {
    const [field, subject] = category.split(" / ");
    await click(field);
    await page.getByRole("heading", { name: subject, exact: true }).waitFor();
    await page.locator(".roadmap .primary").click();
  };
  const shot = async (name: string, delay = 0) => {
    if (!process.env.SHOT) return;
    if (delay) await page.waitForTimeout(delay);
    await page.screenshot({
      path: process.env.SHOT.replace(".png", `${name}.png`),
      fullPage: true,
    });
  };
  return { page, profile, click, section, open, shot };
}
export type Desktop = ReturnType<typeof controls>;
type Scenario = (app: Desktop) => Promise<void>;

export function desktop(name: string, run: Scenario, reopen?: Scenario) {
  test(name, async (t) => {
    const profile = await mkdtemp(join(tmpdir(), "learnscope-"));
    t.after(() => rm(profile, { recursive: true, force: true }));
    const executablePath = process.env.LEARNSCOPE_BINARY;
    const headless = process.platform === "linux" && !process.env.HEADED;
    for (const scenario of reopen ? [run, reopen] : [run]) {
      const app = await _electron.launch({
        executablePath,
        chromiumSandbox: true,
        args: [
          `--user-data-dir=${profile}`,
          ...(headless ? ["--ozone-platform=headless"] : []),
          ...(executablePath ? [] : ["."]),
        ],
      });
      try {
        const page = await app.firstWindow();
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(String(e)));
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        try {
          page.setDefaultTimeout(5000);
          if (headless) await page.setViewportSize({ width: 1340, height: 920 });
          await page.context().setOffline(true);
          await page.getByRole("searchbox", { name: "전체 학습 검색" }).waitFor();
          await scenario(controls(page, profile));
          assert.deepEqual(errors, []);
          if (reopen) {
            const exited = new Promise((resolve) => app.process().once("exit", resolve));
            if (scenario === reopen) await page.close();
            else
              await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
            assert.equal(await exited, 0);
          }
        } catch (error) {
          const dir = await mkdtemp(join(tmpdir(), "learnscope-failure-"));
          t.diagnostic(dir);
          await Promise.allSettled([
            page.screenshot({ path: join(dir, "screen.png") }),
            page.content().then((html) => writeFile(join(dir, "page.html"), html)),
            writeFile(
              join(dir, "error.log"),
              [error instanceof Error ? error.stack : String(error), ...errors].join("\n"),
            ),
          ]);
          throw error;
        }
      } finally {
        await app.close();
      }
    }
  });
}

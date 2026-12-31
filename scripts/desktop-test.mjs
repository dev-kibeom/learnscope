import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import manifest from "../package.json" with { type: "json" };

const mode = process.argv[2];
let tests;
if (mode === "headed") {
  process.env.HEADED = "1";
  tests = "tests/desktop/*.test.ts";
} else if (mode === "packaged") {
  const { productName } = manifest;
  const executable = {
    win32: `${productName}.exe`,
    linux: productName,
    darwin: `${productName}.app/Contents/MacOS/${productName}`,
  }[process.platform];
  if (!executable) throw new Error(`Unsupported platform: ${process.platform}`);
  process.env.LEARNSCOPE_BINARY = resolve(
    "release",
    `${productName}-${process.platform}-${process.arch}`,
    executable,
  );
  tests = "tests/desktop/smoke.test.ts";
} else {
  throw new Error(`Unknown test mode: ${mode}`);
}

const result = spawnSync(process.execPath, ["--test", tests], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

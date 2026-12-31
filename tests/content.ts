import { globSync, readFileSync } from "node:fs";
export const files = Object.fromEntries(
  globSync("**/*.{yaml,md}", { cwd: "content" }).map((p) => [
    p,
    readFileSync(`content/${p}`, "utf8"),
  ]),
);

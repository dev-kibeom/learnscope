import { globSync, readFileSync } from "node:fs";
import { sep } from "node:path";
export const files = Object.fromEntries(
  globSync("**/*.{yaml,md}", { cwd: "content" }).map((p) => [
    p.replaceAll(sep, "/"),
    readFileSync(`content/${p}`, "utf8"),
  ]),
);

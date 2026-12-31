import { writeFile } from "node:fs/promises";
import { packager } from "@electron/packager";
import manifest from "../package.json" with { type: "json" };

const { name, productName, version, devDependencies } = manifest;
await writeFile(
  "out/package.json",
  JSON.stringify({ name, productName, version, type: manifest.type, main: "main/index.js" }),
);
console.log(
  await packager({
    dir: "out",
    out: "release",
    name: productName,
    icon: process.platform === "win32" ? "assets/LearnScope.ico" : undefined,
    electronVersion: devDependencies.electron,
    overwrite: true,
    prune: false,
  }),
);

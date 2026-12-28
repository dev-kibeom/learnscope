import assert from "node:assert/strict";
import test from "node:test";
import { transform } from "../src/transform.ts";

test("가로 확대 후 반시계 방향으로 직각 회전하면 확대된 성분이 y가 된다", () => {
  assert.deepEqual(transform([1, 1], "RS"), { middle: [2, 1], end: [-1, 2] });
});

test("먼저 회전하면 원래 y가 음의 x 방향으로 확대된다", () => {
  assert.deepEqual(transform([1, 3], "SR"), { middle: [-3, 1], end: [-6, 1] });
});

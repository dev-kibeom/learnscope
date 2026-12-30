import assert from "node:assert/strict";
import test from "node:test";
import { calculate, type Inputs, identity } from "../src/core/matrix.ts";
import { matrixRequests } from "../src/renderer/matrixRequests.ts";

test("행렬 Worker는 역순으로 도착한 이전 결과와 취소한 요청을 버린다", () => {
  const sent: string[] = [];
  const received: string[] = [];
  const port: Pick<Worker, "onmessage" | "onerror" | "postMessage" | "terminate"> = {
    onmessage: null,
    onerror: null,
    postMessage: ({ id }) => sent.push(id),
    terminate: () => {},
  };
  const requests = matrixRequests(
    () => port,
    (result) => received.push(result.id),
    assert.fail,
  );
  const input: Inputs = { p: [1, 1], R: identity, S: identity, sequence: "RS" };
  const respond = (id: string) =>
    port.onmessage?.call(
      port as Worker,
      new MessageEvent("message", { data: { id, run: calculate(input, id) } }),
    );
  requests.send({ id: "A", input });
  requests.send({ id: "B", input });
  respond("B");
  respond("A");
  requests.send({ id: "C", input });
  requests.cancel();
  respond("C");
  assert.deepEqual(sent, ["A", "B", "C"]);
  assert.deepEqual(received, ["B"]);
});

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import handler, { check } from "../api/replay.js";

process.env.SESSION_KEY = "session key";

function ask(body, method = "POST") {
  const answer = {};
  const response = { status(code) { answer.status = code; return this; }, json(content) { answer.content = content; } };
  handler({ method, body }, response);
  return answer;
}

test("only what the server signed is played again", () => {
  const text = JSON.stringify({ seed: 1, log: [] });
  const signature = createHmac("sha256", "session key").update(`replay:${text}`).digest("hex");
  assert.deepEqual(ask({ text, signature }), { status: 200, content: null });
  for (const body of [undefined, {}, { text }, { text, signature: "x" }, { text: `${text} `, signature }]) {
    assert.equal(ask(body).status, 403);
  }
  assert.equal(ask({ text, signature }, "GET").status, 403);
});

test("a run that never ends is refused without playing it", () => {
  assert.equal(check(1, [[1e9, 0, 0]]), null);
  assert.equal(check(-1, []), null);
  assert.equal(check(1, [[0]]), null);
});

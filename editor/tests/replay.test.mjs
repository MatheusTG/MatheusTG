import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import handler, { check } from "../api/replay.js";
import { ORDER } from "./pilot.mjs";
import { autopilot, choose, newRun, step, throwBomb } from "../public/play/rules.js";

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

test("the server throws the same bombs, and refuses the ones nobody could throw", () => {
  const run = newRun(10);
  while (!run.over) {
    if (run.choices) choose(run, run.choices.map((id, i) => [ORDER.indexOf(id), i]).sort((a, b) => a[0] - b[0])[0][1]);
    const near = run.enemies.find((enemy) => Math.hypot(enemy.x - run.x, enemy.y - run.y) < 300);
    if (near && run.bomb) throwBomb(run, Math.round(near.x - run.x), Math.round(near.y - run.y)); // refused while it loads
    step(run, ...autopilot(run));
    run.events = [];
  }
  assert.ok(run.holes.length);
  const log = JSON.parse(JSON.stringify(run.log));
  assert.equal(check(10, log).score, run.score);
  const first = log.findIndex((entry) => entry.length === 2);
  assert.equal(check(10, [[5, 0, 0], [10, 10]]), null); // before winning it
  assert.equal(check(10, log.toSpliced(first, 0, log[first])), null); // twice in a row
  assert.equal(check(10, log.with(first, [9999, 0])), null);
  assert.equal(check(10, log.with(first, [0.5, 0])), null);
});

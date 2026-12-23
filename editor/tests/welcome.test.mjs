import assert from "node:assert/strict";
import test from "node:test";

import { allowed, whatToChange, whenItShows } from "../public/welcome.js";

const pieces = {
  banner: { designs: { threads: {} } },
  title: { designs: { bars: {}, centered: {} } },
};
const readme = (access, more) => ({
  access: { order: "blocked", ...access }, items: { order: ["banner"] }, pieces, visitors: true, minutes: 60, ...more,
});
const items = (readme) => Object.values(allowed(readme)).flat();

test("nothing is allowed while editing is closed", () => {
  assert.deepEqual(items(readme({ "banner.name": "free" }, { visitors: false })), []);
});

test("a piece outside the README only counts for who can add it", () => {
  const access = { "title.text": "free", "title.design": "free" };
  assert.deepEqual(items(readme(access)), []);
  assert.deepEqual(items(readme({ ...access, order: "free" })), ["order", "title.text", "title.design"]);
});

test("a piece with a single design has nothing to swap", () => {
  assert.deepEqual(items(readme({ "banner.design": "free" })), []);
});

test("says what can change", () => {
  const text = whatToChange(allowed(readme({ "banner.name": "free", order: "free" })));
  assert.match(text, /^You can rewrite the banner name and add, move or remove pieces\./);
});

test("says what waits for approval", () => {
  const say = (access) => whenItShows(readme(access), Object.keys(access));
  assert.match(say({ "banner.name": "review" }), /takes a look first/);
  assert.match(say({ "banner.name": "review", order: "free" }), /right away.*Some changes wait/);
  assert.doesNotMatch(say({ order: "free" }), /wait|look first/);
});

import assert from "node:assert/strict";
import test from "node:test";

import { listed, moved, toggled, waiting } from "../public/repos.js";

const choices = { a: "a", b: "b", c: "c" };
const shown = { choices, orders: { commits: ["c", "a", "b"] } };

test("the list follows the order of the table", () => {
  assert.deepEqual(listed(shown, ["b"], "commits"), ["c", "a", "b"]);
  assert.deepEqual(listed(shown, ["c", "b"], "manual"), ["c", "b", "a"]);
});

test("choosing again brings the same list back, except by hand", () => {
  const without = toggled(choices, ["a", "b"], "a", "commits");
  assert.deepEqual(without, ["b"]);
  assert.deepEqual(toggled(choices, without, "a", "commits"), ["a", "b"]);
  assert.deepEqual(toggled(choices, without, "a", "manual"), ["b", "a"]);
  assert.deepEqual(toggled(choices, ["b", "a"], "b", "manual"), ["a"]);
});

test("moves one place", () => {
  assert.deepEqual(moved(["a", "b", "c"], "a", 1), ["b", "a", "c"]);
  assert.deepEqual(moved(["a", "b", "c"], "c", -1), ["a", "c", "b"]);
});

test("one that arrived no longer waits", () => {
  assert.deepEqual(waiting(["New-One", "other"], ["new-one", "a"]), ["other"]);
});

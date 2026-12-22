import assert from "node:assert/strict";
import { test } from "node:test";

import { Draft } from "../public/draft.js";

const PIECES = { card: { color: { default: "blue", limit: 10 } } };

test("reads the default until there is a value", () => {
  const draft = new Draft({}, PIECES);
  assert.deepEqual(draft.get("order"), []);
  assert.equal(draft.get("card.color"), "blue");
  assert.equal(draft.get("card.link"), "");
});

test("lists only what is different from the saved version", () => {
  const draft = new Draft({ order: ["card"] }, PIECES);
  draft.set("card.color", "green");
  draft.set("order", ["card"]);
  assert.deepEqual(draft.changes, { "card.color": "green" });
  draft.set("card.color", "blue");
  assert.deepEqual(draft.changes, {});
});

test("undoes a whole word, and each move", () => {
  const draft = new Draft({}, PIECES);
  draft.set("card.color", "r");
  draft.set("card.color", "red");
  draft.set("order", ["card"]);
  draft.set("order", ["card", "card"]);
  draft.undo();
  assert.deepEqual(draft.get("order"), ["card"]);
  draft.undo();
  assert.equal(draft.get("card.color"), "red");
  draft.undo();
  assert.equal(draft.get("card.color"), "blue");
  assert.equal(draft.canUndo, false);
});

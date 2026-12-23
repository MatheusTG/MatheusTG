import assert from "node:assert/strict";
import { test } from "node:test";

import { Draft } from "../public/draft.js";

const PIECES = {
  card: {
    designs: { full: {}, plain: {} },
    options: { color: { default: "blue", limit: 10 }, design: { default: "full" } },
  },
};

test("reads the default until there is a value", () => {
  const draft = new Draft({}, PIECES);
  assert.deepEqual(draft.get("order"), []);
  assert.equal(draft.get("card.color"), "blue");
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

test("adds a piece with its design in one step", () => {
  const draft = new Draft({}, PIECES);
  draft.change({ order: ["card"], "card.design": "plain" });
  assert.equal(draft.design("card"), "plain");
  draft.undo();
  assert.equal(draft.design("card"), "full");
  assert.deepEqual(draft.get("order"), []);
});

test("goes back to the default when the design no longer exists", () => {
  const draft = new Draft({ "card.design": "deleted" }, PIECES);
  assert.equal(draft.design("card"), "full");
});

const TABLE = {
  table: {
    options: {
      shown: { default: ["a", "b"], choices: { a: "a", b: "b", c: "c" } },
      sort: { default: "newest", choices: { newest: "Newest", manual: "By hand" } },
      status: { default: { a: "Live", b: "Live" }, choices: { Live: "Live", Source: "Source" } },
    },
  },
};

test("leaves out saved choices that no longer exist", () => {
  const saved = {
    "table.shown": ["deleted", "c"], "table.sort": "deleted",
    "table.status": { deleted: "Live", b: "Source" },
  };
  const draft = new Draft(saved, TABLE);
  assert.deepEqual(draft.get("table.shown"), ["c"]);
  assert.equal(draft.get("table.sort"), "newest");
  assert.deepEqual(draft.get("table.status"), { a: "Live", b: "Source" });
  assert.deepEqual(draft.changes, {});
});

test("the order of the names in an object is not a change, and in a list it is", () => {
  const draft = new Draft({ "table.status": { b: "Live", a: "Source" } }, TABLE);
  draft.change({ "table.status": { a: "Source", b: "Live" } });
  assert.deepEqual(draft.changes, {});
  draft.change({ "table.shown": ["b", "a"] });
  assert.deepEqual(draft.changes, { "table.shown": ["b", "a"] });
});

test("each text of an object is a step to undo", () => {
  const draft = new Draft({}, { table: { options: { texts: { default: { a: "", b: "" }, limit: 9 } } } });
  draft.set("table.texts", { a: "o", b: "" }, "a");
  draft.set("table.texts", { a: "one", b: "" }, "a");
  draft.set("table.texts", { a: "one", b: "two" }, "b");
  draft.undo();
  assert.deepEqual(draft.get("table.texts"), { a: "one", b: "" });
  draft.undo();
  assert.deepEqual(draft.changes, {});
});

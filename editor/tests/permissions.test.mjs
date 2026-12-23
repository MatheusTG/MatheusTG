import assert from "node:assert/strict";
import test from "node:test";

import { byKind, byPiece, levelOf, summary } from "../public/permissions.js";

const readme = {
  access: {
    order: "blocked", "banner.design": "free", "banner.name": "free", "banner.link": "blocked",
    "title.text": "review", "title.design": "blocked", "title.link": "blocked",
  },
  pieces: { banner: {}, title: {} },
};

test("every permission belongs to one kind", () => {
  const kinds = byKind(readme.access);
  assert.deepEqual(kinds.texts, ["banner.name", "title.text"]);
  assert.deepEqual(kinds.order, ["order"]);
  assert.deepEqual(Object.values(kinds).flat().sort(), Object.keys(readme.access).sort());
});

test("what the table shows is apart from the texts", () => {
  const items = ["shown", "sort", "columns", "status", "title"].map((option) => `repos.${option}`);
  const kinds = byKind(Object.fromEntries(items.map((item) => [item, "blocked"])));
  assert.deepEqual(kinds.choices, items.slice(0, 4));
  assert.deepEqual(kinds.texts, ["repos.title"]);
});

test("items with different levels have no level in common", () => {
  assert.equal(levelOf(readme.access, ["banner.name", "banner.design"]), "free");
  assert.equal(levelOf(readme.access, ["banner.name", "title.text"]), null);
});

test("filters by what is open and by what is in the README", () => {
  const items = (filter) => byPiece(readme, ["title"], filter).map(({ items }) => items);
  assert.deepEqual(items("all")[0], ["banner.name", "banner.design", "banner.link"]);
  assert.deepEqual(items("open"), [["banner.name", "banner.design"], ["title.text"]]);
  assert.deepEqual(items("used"), [["title.text", "title.design", "title.link"]]);
});

test("counts how many are in each level", () => {
  assert.equal(summary(readme), "2 right away · 1 with your approval · 4 only you");
  assert.match(summary({ access: { order: "blocked" } }), /closed/);
});

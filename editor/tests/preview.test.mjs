import assert from "node:assert/strict";
import test from "node:test";

import { withEdit } from "../public/preview.js";

const readme = {
  visitors: true,
  items: { order: ["banner", "about"], "banner.name": "Matheus" },
  access: { order: "review", "banner.name": "review", "banner.link": "review", "about.intro": "blocked", "now.research": "free" },
  pieces: { banner: {}, about: {}, now: {} },
};

test("puts the edit over what is on air", () => {
  const { items, changed, notes } = withEdit(readme, { "banner.name": "Ana" });
  assert.deepEqual(items, { order: ["banner", "about"], "banner.name": "Ana" });
  assert.deepEqual(changed, ["banner"]);
  assert.deepEqual(notes, []);
  assert.equal(readme.items["banner.name"], "Matheus");
});

test("leaves out what is closed now and pieces that no longer exist", () => {
  const { items, changed, notes } = withEdit(readme, { "about.intro": "x", order: ["deleted", "now", "banner"] });
  assert.equal(items["about.intro"], undefined);
  assert.deepEqual(items.order, ["now", "banner"]);
  assert.deepEqual(changed, ["now"]);
  assert.match(notes.join(" "), /closed to visitors now.*Removes About/);
});

test("says what the picture can't show", () => {
  const { notes } = withEdit(readme, { "banner.link": "https://example.com", "now.research": "x" });
  assert.match(notes.join(" "), /Now, which is not in the README.*Banner would lead to https:\/\/example.com/);
  assert.match(withEdit({ ...readme, visitors: false }, {}).notes[0], /Editing is closed/);
});

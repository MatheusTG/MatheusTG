import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { addressWith } from "../public/moved.js";

const GAME = "https://game.example/";
const shelf = (saved) => ({ getItem: (key) => saved[key] ?? null });

test("the progress goes along, and nothing else of this site", () => {
  const saved = { "data-keeper-campaign": '{"skin":"mint"}', "data-keeper-pending": "x", draft: "y" };
  const [address, moved] = addressWith(GAME, shelf(saved)).split("#moved=");
  assert.equal(address, GAME);
  assert.deepEqual(JSON.parse(decodeURIComponent(moved)), { "data-keeper-campaign": '{"skin":"mint"}' });
});

test("who never played just goes to the game", () => {
  assert.equal(addressWith(GAME, shelf({})), GAME);
  assert.equal(addressWith(GAME, null), GAME);
});

test("the old address sends to the same place as the profile", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const [, address] = read("../game.py").match(/GAME_URL = "([^"]+)"/);
  assert.ok(read("../public/play.html").includes(`href="${address}/"`));
});

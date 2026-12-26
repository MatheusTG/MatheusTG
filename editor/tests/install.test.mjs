import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const site = new URL("../public/", import.meta.url);
const read = (path) => readFileSync(new URL(path, site), "utf8");

test("the game keeps every file it needs to open without internet", () => {
  const kept = [...read("play-worker.js").match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map(([, path]) => path);
  for (const path of kept) assert.ok(existsSync(new URL(path, site)), path);
  const needed = readdirSync(new URL("play/", site)).filter((name) => /\.(js|css)$/.test(name)).map((name) => `play/${name}`);
  for (const path of ["play.html", "space-grotesk.woff2", ...needed]) assert.ok(kept.includes(path), path);
});

test("the app opens the game, has its icons and never changes its identity", () => {
  const manifest = JSON.parse(read("play/manifest.json"));
  // whoever installed the game would be left with another app
  assert.deepEqual([manifest.id, manifest.start_url, manifest.scope], ["/play.html", "/play.html", "/play"]);
  for (const { src, sizes } of manifest.icons) {
    const image = readFileSync(new URL(`play/${src}`, site));
    assert.equal(`${image.readUInt32BE(16)}x${image.readUInt32BE(20)}`, sizes, src);
  }
  assert.ok(manifest.icons.some(({ purpose }) => purpose === "maskable"));
});

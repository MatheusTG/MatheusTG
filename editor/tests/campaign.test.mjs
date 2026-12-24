import assert from "node:assert/strict";
import test from "node:test";
import { STAGES, WORLDS, newStage, patchesIn, progress as partOf, starsOf, target } from "../public/play/campaign.js";
import * as map from "../public/play/map.js";
import * as journey from "../public/play/progress.js";
import { KINDS, addEnemy, choose, replay, step } from "../public/play/rules.js";
import { TEXTS, speak } from "../public/play/texts.js";
import { playStage } from "./pilot.mjs";

const storageWith = (saved = {}) => ({ getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; } });
const empty = () => journey.read(storageWith());

/** A stage without anyone arriving, after its first choice. */
function quiet(id, isHard) {
  const run = newStage(id, 1, isHard);
  if (run.choices) choose(run, 0);
  run.plan.call = () => {};
  run.untilShot = 1e9;
  return run;
}

function wait(run, seconds, move = [0, 0]) {
  for (let i = 0; i < seconds * 60; i++) step(run, ...move);
}

test("there are five worlds with five stages, each ending in a different boss", () => {
  assert.deepEqual(STAGES.map(({ id }) => id), [1, 2, 3, 4, 5].flatMap((world) => [1, 2, 3, 4, 5].map((stage) => `${world}-${stage}`)));
  assert.deepEqual(WORLDS.map(({ stages }) => stages.at(-1).goal.kind), ["boss", "loop", "lock", "fork", "legacy"]);
  for (const { id, mix, goal, star } of STAGES) {
    for (const [kind] of mix) assert.ok(kind in KINDS, id);
    assert.ok(!(star.type === "hits" && star.most > 1), `${id}: the third star asks for more than the second`);
    if (goal.type === "clean") assert.ok([...mix.map(([kind]) => kind), id === "5-2" && "zero"].includes(goal.kind), id);
  }
});

test("every stage can be passed", () => {
  for (const { id } of STAGES) assert.ok([3, 7, 14, 21, 28, 35, 42, 49].some((seed) => playStage(newStage(id, seed), 260).won), id);
});

test("a recorded stage goes the same way when it is played again", () => {
  const run = playStage(newStage("2-4", 5));
  const again = replay(5, JSON.parse(JSON.stringify(run.log)), null, newStage("2-4", 5));
  for (const key of ["ticks", "won", "over", "hits", "picked", "x", "y"]) assert.equal(again[key], run[key], key);
});

test("the puddles are always in the same places, and never where the robot starts", () => {
  const found = patchesIn(-2000, -2000, 4000, 4000);
  assert.ok(found.length > 20);
  assert.deepEqual(patchesIn(-2000, -2000, 4000, 4000), found);
  for (const { x, y, r } of found) assert.ok(Math.hypot(x, y) > r + 100);
  const [patch] = found, run = quiet("2-1");
  const speedAt = (x, y) => { Object.assign(run, { x, y }); step(run, 0, 0); const from = run.x; step(run, 16, 0); return run.x - from; };
  assert.ok(speedAt(patch.x, patch.y) < speedAt(0, 0) * 0.6);
});

test("packets hurt the robot and the enemies on their way, after a warning", () => {
  const run = quiet("3-1");
  run.scene.untilLane = 1e9;
  const enemy = addEnemy(run, "null", 300, 0);
  run.scene.lanes.push({ isHorizontal: true, at: 0, left: 1.85, way: 1 });
  wait(run, 1.3);
  assert.equal(run.hits, 0);
  assert.ok(!enemy.dead);
  wait(run, 0.4);
  assert.equal(run.hits, 1);
  assert.ok(enemy.dead);
});

test("outside the safe floor, the robot is hurt after a second", () => {
  const run = quiet("4-1");
  run.x = 900;
  wait(run, 0.8);
  assert.equal(run.hits, 0);
  wait(run, 0.5);
  assert.equal(run.hits, 1);
});

test("the antennas turn on with the robot inside, and the last one wins", () => {
  const run = quiet("3-4");
  run.scene.untilLane = 1e9;
  for (let i = 0; i < 5; i++) {
    const node = target(run);
    Object.assign(run, { x: node.x, y: node.y, choices: null, xp: 0 });
    wait(run, 6.2);
    assert.ok(node.isDone);
  }
  assert.ok(run.won);
});

test("the server falls when too many enemies get to it", () => {
  const run = quiet("3-3"), { server } = run.scene;
  run.x = 300;
  for (let i = 0; i < 40; i++) addEnemy(run, "null", server.x, server.y).prey = server;
  step(run, 0, 0);
  assert.ok(run.over);
  assert.equal(run.lost, "server");
});

test("the wall reaches who stands still, and the way out wins", () => {
  const run = quiet("2-4");
  wait(run, 8);
  assert.ok(run.hits > 0);
  run.x = 8300;
  run.scene.wall.x = 8000;
  step(run, 0, 0);
  assert.ok(run.won);
  const { ticks } = run;
  step(run, 16, 0);
  assert.equal(run.ticks, ticks);
});

test("a Zero-Day comes back weaker after getting away", () => {
  const healths = [0, 3].map((escaped) => {
    const run = newStage("5-2", 1);
    choose(run, 0);
    Object.assign(run.scene, { untilGuest: 0, guests: escaped });
    step(run, 0, 0);
    return run.enemies.find(({ kind }) => kind === "zero").full;
  });
  assert.ok(healths[1] < healths[0] * 0.5);
});

test("the stars: passed, few hearts lost, and the challenge", () => {
  const run = quiet("1-3");
  assert.deepEqual(starsOf(run), [false, false, false]);
  Object.assign(run, { won: true, hits: 2 });
  assert.deepEqual(starsOf(run), [true, true, false]);
  run.hits = 1;
  assert.deepEqual(starsOf(run), [true, true, true]);
  const hard = quiet("1-3", true);
  assert.equal(hard.hearts, 3);
  Object.assign(hard, { won: true, hits: 1 });
  assert.deepEqual(starsOf(hard), [true, true, false]);
});

test("each stage opens the next one, and the stars of several tries add up", () => {
  const won = (id, hits, isHard) => Object.assign(quiet(id, isHard), { won: true, hits, time: 50 });
  let progress = empty();
  assert.ok(journey.isOpen(progress, "1-1", false));
  assert.ok(!journey.isOpen(progress, "1-2", false));
  ({ progress } = journey.record(progress, won("1-1", 4)));
  assert.deepEqual(progress.stars["1-1"], [true, false, false]);
  assert.equal(journey.nextStage(progress, false), "1-2");
  const second = journey.record(progress, won("1-1", 0));
  assert.deepEqual(second.fresh, [false, true, true]);
  progress = second.progress;
  assert.ok(!journey.isOpen(progress, "1-1", true));
  const last = journey.record(progress, won("5-5", 0));
  assert.ok(last.isEnd && last.progress.ended);
  assert.ok(journey.isOpen(last.progress, "1-1", true));
  const lost = journey.record(progress, Object.assign(quiet("1-2"), { over: true }));
  assert.equal(lost.progress.stars["1-2"], undefined);
  assert.equal(lost.progress.tries, 3);
});

test("the progress survives closing the page, and what can't be read", () => {
  const saved = {}, progress = { ...empty(), stars: { "1-1": [true, true, false] }, cleaned: 30, skin: "mint" };
  journey.save(storageWith(saved), progress);
  assert.deepEqual(journey.read(storageWith(saved)), progress);
  for (const text of ["{oops", "[]", "3", '{"stars":{"1-1":"x","9-9":[true]},"skin":"none"}']) {
    const read = journey.read(storageWith({ "data-keeper-campaign": text }));
    assert.equal(journey.total(read), 0);
    assert.equal(read.skin, "classic");
  }
  assert.deepEqual(journey.read(null), empty());
});

test("the panels show every stage in each language", () => {
  const ended = { ...empty(), ended: true, stars: Object.fromEntries(STAGES.map(({ id }) => [id, [true, true, true]])), best: { "1-1": 30 } };
  for (const language of Object.keys(TEXTS)) {
    speak(language);
    for (const progress of [empty(), ended]) {
      for (const { id } of STAGES) {
        for (const isHard of [false, true]) {
          const run = Object.assign(newStage(id, 1, isHard), { won: true });
          const panels = [map.mapScreen(progress, { id, isHard }), map.cleared(run, journey.record(progress, run)), map.failed(run), map.counter(run), map.goalText(run.plan.stage)];
          for (const html of panels) assert.doesNotMatch(String(html), /undefined|NaN|=>|\[object/, `${language} ${id}`);
          assert.ok(partOf(run) >= 0);
        }
      }
    }
    assert.doesNotMatch(map.ending(ended), /undefined|NaN/);
  }
  speak("en");
  assert.match(map.mapScreen(empty(), { id: "5-5", isHard: false }), /\?\?\?/); // the last boss is a secret
});

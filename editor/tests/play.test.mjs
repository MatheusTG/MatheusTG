import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { newStage } from "../public/play/campaign.js";
import { ENTRIES, maxOf } from "../public/play/guide.js";
import { BOMB, BOSSES, CHARGE, COMBOS, DEAL, HEARTS, KINDS, SUPERS, TWISTS, UPGRADES, addEnemy, autopilot, choose, holdOf, newRun, replay, pending, step, throwBomb, timesOf } from "../public/play/rules.js";
import * as scores from "../public/play/scores.js";
import * as screens from "../public/play/screens.js";
import { TEXTS, bossName, speak } from "../public/play/texts.js";

function play(seed, limit = 1200) {
  const run = newRun(seed);
  let turn = 0;
  while (!run.over && run.time < limit) {
    if (run.choices) choose(run, turn++ % run.choices.length);
    step(run, ...autopilot(run));
    run.events = [];
  }
  return run;
}

test("a recorded run gives the same score when it is played again", () => {
  const run = play(77);
  const again = replay(77, JSON.parse(JSON.stringify(run.log)));
  for (const key of ["score", "ticks", "level", "cleaned", "over", "x", "y"]) assert.equal(again[key], run[key], key);
});

test("the rules avoid math that browsers may round differently", () => {
  const code = readFileSync(new URL("../public/play/rules.js", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  assert.doesNotMatch(code, /Math\.(sin|cos|tan|atan2?|pow|exp|log|hypot|random)\b|\*\*|Date|performance/);
});

test("a run ends and no upgrade passes its maximum", () => {
  const runs = [11, 23].map((seed) => play(seed));
  for (const run of runs) {
    assert.ok(run.over, `seed ${run.seed} ended`);
    for (const [id, { max }] of Object.entries(UPGRADES)) assert.ok(run.upgrades[id] <= max, id);
    for (const [id, { max }] of Object.entries(SUPERS)) assert.ok(run.supers[id] <= max, id);
  }
});

test("the game waits for an upgrade, and ignores a choice that is not there", () => {
  const run = newRun(1);
  run.xp = run.need;
  step(run, 0, 0);
  const { ticks } = run;
  step(run, 16, 0);
  assert.equal(run.ticks, ticks);
  assert.equal(choose(run, 9), false);
  assert.equal(choose(run, 0), true);
  assert.equal(run.choices, null);
});

test("ROLLBACK gives back two hearts, never more than the maximum", () => {
  for (const [before, after] of [[1, 3], [4, HEARTS]]) {
    const run = newRun(1);
    run.hearts = before;
    run.choices = ["heal"];
    choose(run, 0);
    assert.equal(run.hearts, after);
  }
});

/** A run where the boss of this number has just arrived. */
function facing(number) {
  const run = newRun(5);
  run.bosses = number;
  run.untilBoss = 0;
  run.untilEnemy = 1e9;
  step(run, 0, 0);
  return run;
}

test("the bosses come in order and start again as a new version", () => {
  const titles = [0, 1, 2, 3, 4].map((number) => {
    const [{ kind, lap }] = facing(number).enemies;
    return bossName(kind, lap);
  });
  assert.deepEqual(titles, ["Corrupted Table", "Infinite Loop", "Deadlock", "Fork Bomb", "Corrupted Table v2"]);
});

test("only the open padlock of Deadlock takes damage, and the chest comes after both", () => {
  const run = facing(2);
  const [closed, open] = run.enemies;
  run.supers.collector = 1;
  Object.assign(run, { x: open.x, y: open.y, safe: 99 });
  closed.hp = open.hp = 1;
  step(run, 0, 0);
  assert.ok(open.dead);
  assert.ok(!closed.dead);
  assert.equal(run.chests.length, 0);
  run.untilBlast = 0;
  step(run, 0, 0);
  assert.ok(closed.dead);
  assert.equal(run.chests.length, 1);
});

/** A run that has just won the bomb, with nobody around. */
function armed() {
  const run = facing(3);
  Object.assign(run.enemies[0], { hp: 1, x: 300, y: 0 });
  run.shots.push({ x: 300, y: 0, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
  step(run, 0, 0);
  Object.assign(run, { enemies: [], chests: [], cells: [], untilShot: 1e9, untilBoss: 1e9 });
  return run;
}
const waitFor = (run, seconds) => { for (let i = 0; i < seconds * 60; i++) step(run, 0, 0); };

test("only the fourth boss gives the bomb, and it is ready right away", () => {
  assert.equal(throwBomb(facing(3), 0, 0), false);
  const run = armed();
  assert.equal(run.bomb.left, 0);
  assert.equal(throwBomb(run, BOMB.reach + 1, 0), false);
  assert.ok(throwBomb(run, 100, 0));
  assert.equal(throwBomb(run, 100, 0), false);
  waitFor(run, BOMB.wait - 1);
  assert.equal(throwBomb(run, 100, 0), false);
  waitFor(run, 1.1);
  assert.ok(throwBomb(run, 100, 0));
});

test("the bomb cleans what is around it, copies too, and leaves a hole without hurting the robot", () => {
  const run = armed();
  for (const [kind, x] of [["null", 90], ["dup", 120], ["null", 400]]) addEnemy(run, kind, x, 0);
  run.bullets.push({ x: 60, y: 60, dx: 0, dy: 0, left: 9 });
  throwBomb(run, 60, 0);
  waitFor(run, BOMB.fuse + 0.1);
  assert.deepEqual(run.enemies.map(({ kind }) => kind), ["null"]);
  assert.equal(run.bullets.length, 0);
  assert.equal(run.hearts, HEARTS);
  waitFor(run, 5);
  assert.deepEqual(run.holes, [{ x: 60, y: 0 }]);
});

/** A run with nobody around and points in its transaction. */
function dealing(streak = 0) {
  const run = newRun(1);
  Object.assign(run, { untilEnemy: 1e9, untilBoss: 1e9 });
  Object.assign(run.deal, { pot: 100, streak });
  return run;
}

test("cleaning many enemies in a row makes the transaction count more times", () => {
  assert.deepEqual([0, ...DEAL.steps].map((streak) => timesOf({ streak })), [1, 2, 3, 4, 5]);
  const run = dealing(DEAL.steps[0] - 1);
  addEnemy(run, "null", 90, 0).hp = 1;
  waitFor(run, 1.5);
  assert.deepEqual([run.score, run.deal.pot, pending(run.deal)], [KINDS.null.points + 2, 100 + KINDS.null.points, 2 * (100 + KINDS.null.points)]);
});

test("a COMMIT opens away from the robot, and only staying in it keeps the points", () => {
  const run = dealing(DEAL.steps[1]);
  waitFor(run, DEAL.gap + 0.1);
  const { spot } = run.deal;
  assert.ok(Math.abs(Math.hypot(spot.x, spot.y) - DEAL.far) < 1);
  assert.equal(run.score, 0);
  [run.x, run.y] = [spot.x, spot.y];
  const { left } = spot;
  waitFor(run, DEAL.hold / 2);
  assert.deepEqual([run.score, run.deal.pot, spot.left], [0, 100, left]); // it doesn't close while it loads
  run.x += DEAL.radius * 2;
  waitFor(run, DEAL.hold / 2);
  assert.equal(spot.held, 0);
  assert.ok(spot.left < left);
  run.x = spot.x;
  waitFor(run, DEAL.hold + 0.1);
  assert.deepEqual([run.score, run.deal.pot, run.deal.streak, run.deal.spot], [300, 0, 0, null]);
});

test("each COMMIT makes the next one take longer to load, up to a limit", () => {
  assert.deepEqual([0, 1, 5, 15, 40].map((commits) => holdOf({ commits }).toFixed(1)), ["1.0", "1.2", "2.0", "4.0", "4.0"]);
  const run = dealing();
  run.deal.commits = 5;
  waitFor(run, DEAL.gap + 0.1);
  [run.x, run.y] = [run.deal.spot.x, run.deal.spot.y];
  waitFor(run, 1.9);
  assert.equal(run.score, 0);
  waitFor(run, 0.2);
  assert.deepEqual([run.score, run.deal.commits], [100, 6]);
});

test("a COMMIT that nobody reaches closes, and the points stay at risk", () => {
  const run = dealing();
  waitFor(run, DEAL.gap + DEAL.open + 0.2);
  assert.deepEqual([run.deal.spot, run.deal.pot, run.score], [null, 100, 0]);
});

test("losing a heart undoes the transaction, but not the score nor what FIREWALL stops", () => {
  for (const [firewall, pot, lost] of [[0, 0, 200], [1, 100, 0]]) {
    const run = dealing(DEAL.steps[0]);
    run.score = 50;
    run.untilShot = 1e9;
    run.supers.firewall = firewall;
    addEnemy(run, "null", 5, 0);
    step(run, 0, 0);
    assert.deepEqual([run.score, run.deal.pot, run.deal.lost], [50, pot, lost]);
  }
});

test("the guide says when each enemy really arrives, at the pace of an endless run", () => {
  speak("en");
  assert.match(screens.guide({ tab: "enemies", id: "zero", level: 0 }), /From 6:40/);
});

test("the guide says how many enemies each time more takes", () => {
  for (const { basics } of Object.values(TEXTS)) assert.deepEqual(basics.deal[1].match(/\d\d+/g).map(Number), DEAL.steps);
});

test("only endless runs have a transaction", () => {
  assert.ok(newRun(1).deal);
  assert.equal(newStage("1-1", 1).deal, null);
  for (const twist of TWISTS) assert.equal(newRun(1, twist).deal, null);
});

test("the bomb takes only a part of the health of a boss", () => {
  const run = armed();
  run.untilBoss = 0;
  step(run, 0, 0);
  const [boss] = run.enemies;
  throwBomb(run, 0, 0);
  Object.assign(run.drops[0], { y: boss.y, x: boss.x, left: 0 });
  step(run, 0, 0);
  assert.equal(boss.hp, boss.full - Math.ceil(boss.full * BOMB.bossShare));
});

test("a chest offers super bonuses", () => {
  const run = newRun(1);
  run.chests.push({ x: 0, y: 0 });
  step(run, 0, 0);
  assert.equal(run.choices.length, 3);
  const [id] = run.choices;
  assert.ok(id in SUPERS);
  choose(run, 0);
  assert.equal(run.supers[id], 1);
});

test("FIREWALL blocks a hit and BACKUP brings the robot back once", () => {
  const run = newRun(1);
  run.untilEnemy = 1e9;
  Object.assign(run.supers, { firewall: 1, backup: 1 });
  run.hearts = 1;
  const explode = () => { run.safe = 0; run.zones.push({ x: run.x, y: run.y, r: 64, left: 0 }); step(run, 0, 0); };
  explode();
  assert.equal(run.hearts, 1);
  explode();
  assert.equal(run.hearts, 3);
  run.hearts = 1;
  explode();
  assert.ok(run.over);
});

/** The path of every text, with what it is. */
const shape = (value, path = "") =>
  value && typeof value === "object" ? Object.entries(value).flatMap(([key, inner]) => shape(inner, `${path}.${key}`)) : [`${path}: ${typeof value}`];

test("both languages have the same texts", () => {
  assert.deepEqual(shape(TEXTS.pt), shape(TEXTS.en));
});

test("the guide shows everything in the game, in each language and at each level", () => {
  const { basics, enemies, bosses, upgrades, combos, supers } = ENTRIES;
  assert.deepEqual([...enemies, ...bosses, "mini", "legacy"].sort(), Object.keys(KINDS).sort());
  assert.deepEqual([...upgrades, ...supers].sort(), [...Object.keys(UPGRADES), ...Object.keys(SUPERS), "heal"].sort());
  assert.deepEqual(combos, Object.keys(COMBOS));
  assert.ok(basics.length);
  for (const language of Object.keys(TEXTS)) {
    speak(language);
    for (const [tab, ids] of Object.entries(ENTRIES)) {
      for (const id of ids) {
        for (let level = Math.min(1, maxOf(id)); level <= maxOf(id); level++) {
          assert.doesNotMatch(screens.guide({ tab, id, level }), /undefined|NaN|=>/, `${language} ${id} ${level}`);
        }
      }
    }
  }
  speak("en");
});

const storageWith = (saved) => ({ getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; } });

test("the scores keep the ten best runs, from the best to the worst", () => {
  const saved = {};
  let runs = [];
  for (const score of [50, 120, 10, 90, 70, 30, 60, 80, 20, 40, 110, 100]) runs = scores.add(runs, { score, time: 61, level: 2, cleaned: 5, date: 1 });
  scores.save(storageWith(saved), runs);
  assert.deepEqual(scores.read(storageWith(saved)), runs);
  assert.deepEqual(runs.map((run) => run.score), [120, 110, 100, 90, 80, 70, 60, 50, 40, 30]);
});

test("the scores start from the record of the previous version, and survive what can't be read", () => {
  assert.equal(scores.read(storageWith({ "data-keeper-best": "900" }))[0].score, 900);
  assert.deepEqual(scores.read(storageWith({ "data-keeper-runs": "{oops" })), []);
  assert.deepEqual(scores.read(null), []);
});

test("each boss has more health than the one before, also when they come back", () => {
  const health = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((number) => facing(number).enemies.reduce((sum, { hp }) => sum + hp, 0));
  assert.deepEqual(health, [...health].sort((a, b) => a - b));
  assert.equal(new Set(health).size, health.length);
});

test("no shot is strong enough to skip the stages of a boss", () => {
  for (const [number, kind] of BOSSES.entries()) {
    const run = facing(number);
    const [, open] = kind === "lock" ? run.enemies : [null, run.enemies[0]];
    let stages = 0;
    for (let i = 0; i < 2000 && !open.dead; i++) {
      if (kind === "lock") open.pair.untilSwap = 9;
      Object.assign(run, { safe: 99, untilShot: 9, choices: null });
      if (open.guard <= 0) run.shots = [{ x: open.x, y: open.y, dx: 0, dy: 0, left: 1, hits: 1, met: [] }];
      run.upgrades.dmg = 9999;
      const { anger } = open;
      step(run, 0, 0);
      if (open.anger > anger) stages++;
      if (stages < KINDS[kind].stages) assert.ok(!open.dead, kind);
    }
    assert.equal(stages, KINDS[kind].stages, kind);
    assert.ok(open.dead, kind);
  }
});

test("the next boss waits until this one is defeated", () => {
  const run = facing(0);
  const { untilBoss } = run;
  for (let i = 0; i < 60; i++) { run.safe = 9; run.untilShot = 9; step(run, 0, 0); }
  assert.equal(run.untilBoss, untilBoss);
  run.enemies = [];
  step(run, 0, 0);
  assert.ok(run.untilBoss < untilBoss);
});

test("with the same seed, the enemies and the choices are the same however someone plays", () => {
  const [still, moving] = [[0, 0], [16, 0]].map((move) => {
    const run = newRun(8), met = [];
    let last = 0;
    while (run.time < 60) {
      Object.assign(run, { hearts: HEARTS, xp: 0 });
      // one of them clears the field and the other doesn't
      if (move[0]) run.enemies = run.enemies.filter((enemy) => enemy.id > last);
      step(run, ...move);
      for (const enemy of run.enemies) if (enemy.id > last && enemy.kind !== "mini") met.push(enemy.kind);
      last = run.nextId - 1;
      run.events = [];
    }
    run.xp = run.need;
    step(run, 0, 0);
    return { met, choices: run.choices };
  });
  assert.ok(still.met.length > 40);
  assert.deepEqual(still, moving);
});

test("the challenge of each day follows its rule", () => {
  const after = (twist, seconds) => {
    const run = newRun(6, twist), kinds = [];
    let last = 0;
    if (run.choices) choose(run, 0);
    while (run.time < seconds) {
      Object.assign(run, { hearts: HEARTS, xp: 0, untilShot: 9, x: run.x });
      step(run, 16, 0);
      for (const enemy of run.enemies) if (enemy.id > last) kinds.push(enemy.kind);
      last = run.nextId - 1;
      run.enemies = [];
      run.events = [];
    }
    return { run, kinds, bosses: run.bosses };
  };
  const normal = after(null, 40);
  assert.equal(TWISTS.length, 7);
  const rain = after("rain", 40);
  assert.deepEqual([...new Set(rain.kinds)], ["null"]);
  assert.ok(rain.kinds.length > normal.kinds.length * 1.8);
  assert.ok(!normal.kinds.includes("out") && after("outliers", 40).kinds.filter((kind) => kind === "out").length > 10);
  assert.ok(after("slow", 40).run.x < normal.run.x * 0.8);
  assert.ok(after("friday", 15).kinds.includes("out"));
  assert.ok(after("double", 40).kinds.length > normal.kinds.length * 1.8);
  assert.equal(normal.bosses, 0);
  assert.equal(after("queue", 40).bosses, 1);
  const fragile = newRun(6, "fragile");
  assert.equal(fragile.hearts, 1);
  assert.equal(fragile.choices.length, 3);
  assert.ok(!fragile.choices.includes("backup"));
});

/** A quiet run with this combination and enemies in these places, each with this much health. */
function combined(id, places, hp, kind = "null") {
  const run = newRun(1);
  Object.assign(run, { untilEnemy: 1e9, untilBoss: 1e9, untilShot: 1e9 });
  if (id) run.combos[id] = 1;
  for (const [x, y] of places) {
    const enemy = addEnemy(run, kind, x, y);
    enemy.hp = enemy.full = hp;
  }
  return run;
}

test("two upgrades at the maximum offer their combination at the next level, only once", () => {
  for (const [id, { of }] of Object.entries(COMBOS)) {
    const run = newRun(1);
    const levelUp = () => { run.xp = run.need; step(run, 0, 0); return run.choices; };
    run.upgrades[of[0]] = UPGRADES[of[0]].max;
    assert.ok(!levelUp().includes(id), id);
    run.choices = null;
    run.upgrades[of[1]] = UPGRADES[of[1]].max;
    const choices = levelUp();
    assert.equal(choices[0], id);
    assert.equal(choices.length, 3);
    assert.match(screens.upgrade(run), new RegExp(COMBOS[id].name));
    choose(run, 0);
    assert.equal(run.combos[id], 1);
    assert.match(screens.paused(run, {}), new RegExp(COMBOS[id].name));
    assert.ok(!levelUp().includes(id), id);
  }
});

test("JOIN jumps from the enemy that was hit to two others", () => {
  for (const [id, hurt] of [[null, 1], ["join", 3]]) {
    const run = combined(id, [[200, 0], [280, 0], [360, 0], [440, 0]], 50);
    run.shots.push({ x: 195, y: 0, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
    step(run, 0, 0);
    assert.equal(run.enemies.filter((enemy) => enemy.hp < 50).length, hurt);
  }
});

test("PARALLEL QUERY shoots at a second enemy", () => {
  for (const [id, shots] of [[null, 1], ["parallel", 2]]) {
    const run = combined(id, [[200, 0], [-250, 0]], 50);
    run.untilShot = 0;
    step(run, 0, 0);
    assert.equal(run.shots.length, shots);
  }
});

test("VACUUM hurts what is near when its cells are complete", () => {
  const run = combined("vacuum", [[150, 0], [400, 0]], 50);
  run.charge = CHARGE - 1;
  run.cells.push({ x: 0, y: 0, pulled: true });
  step(run, 0, 0);
  assert.deepEqual(run.enemies.map((enemy) => enemy.hp), [45, 50]);
  assert.equal(run.charge, 0);
});

test("TRUNCATE goes from one cleaned enemy to the next, but not to the far ones", () => {
  const run = combined("truncate", [[200, 0], [270, 0], [340, 0], [600, 0]], 1);
  run.shots.push({ x: 200, y: 0, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
  step(run, 0, 0);
  assert.equal(run.cleaned, 3);
  assert.equal(run.enemies.length, 1);
});

/** Runs for this long without shots, keeping the robot alive. */
function wait(run, seconds, move = [0, 0]) {
  for (let i = 0; i < seconds * 60; i++) { run.untilShot = 9; step(run, ...move); }
}

test("the difficulty of an endless run grows a little slower than its time", () => {
  const speedAt = (time, twist) => addEnemy(Object.assign(newRun(1, twist), { time }), "null", 0, 0).speed / KINDS.null.speed;
  assert.ok(Math.abs(speedAt(420) - 1.9) < 1e-9);
  assert.ok(Math.abs(speedAt(0, "friday") - (1 + 120 / 420)) < 1e-9);
});

test("the rarer enemies only arrive after their time, each with its share", () => {
  const met = {};
  for (let seed = 1; seed <= 12; seed++) {
    const run = newRun(seed);
    run.untilBoss = 1e9;
    while (run.time < 600) {
      Object.assign(run, { hearts: HEARTS, xp: 0, untilShot: 9, enemies: [], bullets: [], events: [] });
      const { arrivals, time } = run;
      step(run, 0, 0);
      for (const { kind } of run.arrivals > arrivals ? run.enemies : []) {
        assert.ok(time >= KINDS[kind].from - 0.1, kind);
        met[kind] = (met[kind] ?? 0) + 1;
      }
    }
  }
  for (const kind of ENTRIES.enemies) assert.ok(met[kind] > 0, kind);
  assert.ok(met.null > met.cache && met.cache > met.leak && met.leak > met.mimic && met.mimic > met.thief && met.thief > met.zero);
});

test("Stale Cache goes to where the robot was", () => {
  const run = combined(null, [[0, 60]], 5, "cache");
  run.safe = 99;
  wait(run, 3, [16, 0]);
  assert.ok(run.enemies[0].x < run.x - 200);
  assert.ok(Math.abs(run.enemies[0].y) < 20);
  wait(run, 18);
  assert.equal(run.enemies.length, 0); // it expires
  assert.equal(run.score, 0);
});

test("Broken Encoding changes place when a hit doesn't clean it", () => {
  const run = combined(null, [[200, 0]], 5, "code");
  run.shots.push({ x: 200, y: 0, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
  step(run, 0, 0);
  const [{ x, y, hp }] = run.enemies;
  assert.equal(hp, 4);
  assert.ok(Math.hypot(x - 200, y) > 5);
  assert.ok(Math.abs(Math.hypot(x, y) - 190) < 2);
});

test("Memory Leak grows, and is worth more when it is big", () => {
  const cleanedAfter = (seconds) => {
    const run = combined(null, [[700, 0]], 2, "leak");
    wait(run, seconds);
    const [leak] = run.enemies;
    leak.hp = 0.5;
    run.shots.push({ x: leak.x, y: leak.y, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
    step(run, 0, 0);
    return { size: leak.r, score: run.score };
  };
  const [small, big] = [cleanedAfter(0), cleanedAfter(10.5)];
  assert.ok(big.size > small.size * 2);
  assert.deepEqual([small.score, big.score], [20, 80]);
});

test("the Scraper never hurts, runs away with five cells and gives back twice as many", () => {
  const run = combined(null, [[0, 0]], 5, "thief");
  for (let i = 0; i < 8; i++) run.cells.push({ x: 160 + i * 12, y: 0, pulled: false });
  wait(run, 3.6);
  const [thief] = run.enemies;
  assert.equal(run.hearts, HEARTS);
  assert.equal(thief.loot, 5);
  assert.equal(run.cells.length, 3);
  thief.hp = 1;
  run.shots.push({ x: thief.x, y: thief.y, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
  step(run, 0, 0);
  assert.equal(run.cells.length, 3 + 10 + 1);

  const free = combined(null, [[100, 0]], 5, "thief");
  wait(free, 30);
  assert.equal(free.enemies.length, 0);
  assert.equal(free.cleaned, 0);
});

test("Wrong Type stays still and isn't a target until the robot gets close", () => {
  const run = combined(null, [[200, 0]], 5, "mimic");
  run.untilShot = 0;
  step(run, 0, 0);
  assert.equal(run.shots.length, 0);
  wait(run, 1);
  assert.equal(run.enemies[0].x, 200);
  wait(run, 0.9, [16, 0]);
  assert.ok(run.enemies[0].awake);
});

test("Wrong Type breaks when it touches the robot, takes one heart at most and gives nothing", () => {
  const run = combined(null, [[60, 0]], 5, "mimic");
  wait(run, 5);
  assert.equal(run.hearts, HEARTS - 1);
  assert.equal(run.enemies.length, 0);
  assert.deepEqual([run.score, run.cleaned, run.cells.length], [0, 0, 0]);

  const safe = combined(null, [[60, 0]], 5, "mimic");
  safe.safe = 3;
  wait(safe, 5);
  assert.equal(safe.hearts, HEARTS);
  assert.equal(safe.enemies.length, 0);
});

test("Zero-Day crosses the field once, and leaves a chest only when it is cleaned", () => {
  const run = combined(null, [[400, 0]], 5, "zero");
  run.y = 0;
  wait(run, 1);
  assert.ok(run.bullets.some((bullet) => bullet.isSpark));
  const [zero] = run.enemies;
  run.safe = 99;
  wait(run, 8);
  assert.ok(zero.dead);
  assert.equal(run.chests.length, 0);
  const other = combined(null, [[400, 0]], 1, "zero");
  other.shots.push({ x: 400, y: 0, dx: 0, dy: 0, left: 1, hits: 1, met: [] });
  step(other, 0, 0);
  assert.equal(other.chests.length, 1);
});

test("the pause screen leads back to the main menu", () => {
  assert.match(screens.paused(newRun(1), {}), /data-do="title"/);
});

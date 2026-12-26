// The small scenes of the guide. They are real runs, set up to show one thing at a time.
import { createField } from "./draw.js";
import { BOSSES, CHARGE, COMBOS, HEARTS, KINDS, SUPERS, TWISTS, UPGRADES, addEnemy, autopilot, choose, newRun, step, throwBomb } from "./rules.js";

export const ENTRIES = {
  basics: ["move", "cells", "hearts", "chest", "deal", "bomb"],
  enemies: Object.keys(KINDS).filter((kind) => kind !== "mini" && !KINDS[kind].isBoss),
  bosses: BOSSES,
  upgrades: [...Object.keys(UPGRADES), "heal"],
  combos: Object.keys(COMBOS),
  supers: Object.keys(SUPERS),
  daily: TWISTS,
};
export const maxOf = (id) => (UPGRADES[id] ?? SUPERS[id])?.max ?? 0;

const NEVER = 1e9;
const STILL = [0, 0];
const around = (run) => [[16, 0], [0, 16], [-16, 0], [0, -16]][Math.floor(run.time / 0.9) % 4];

/** Keeps this many enemies coming from all sides. */
function crowd(run, count, { kind = "null", distance = 230, hp } = {}) {
  while (run.enemies.length < count) {
    const angle = run.nextId * 2.4;
    const enemy = addEnemy(run, kind, run.x + Math.cos(angle) * distance, run.y + Math.sin(angle) * distance * 0.7);
    if (hp) enemy.hp = enemy.full = hp;
  }
}

function boss(run, kind) {
  run.bosses = BOSSES.indexOf(kind);
  run.untilBoss = 0;
  run.upgrades.rate = 4;
  run.upgrades.dmg = kind === "fork" ? 6 : 2;
  step(run, 0, 0);
  run.events = [];
  for (const enemy of run.enemies) {
    // much closer than in a real run, where it arrives from out of sight
    const place = enemy.pair ?? enemy;
    [place.x, place.y] = [run.x + 230, run.y];
    [enemy.x, enemy.y] = [place.x, place.y];
    enemy.wait = 1;
  }
}

/** A group of enemies on one side, and the bomb on its way to them. */
function gather(run, side) {
  for (let i = 0; i < 9; i++) addEnemy(run, i % 4 ? "null" : "dup", run.x + side * (270 + (i % 3) * 38), run.y - 45 + Math.floor(i / 3) * 42);
}
const aimed = (run) => {
  const side = run.ticks < 200 ? 1 : -1, part = Math.min(1, (run.ticks % 210) / 80);
  return [Math.round(240 + (side * 165 - 240) * part), Math.round(110 * (1 - part))]; // from the corner of its button
};

/** `view` is how much of the field fits in the width, and `each` runs before every step. */
const enemyScene = (kind, count, options) => ({ view: 440, seconds: 14, move: autopilot, each: (run) => { run.hearts = HEARTS; crowd(run, count, { kind, ...options }); } });
const bossScene = (kind) => ({ view: 680, seconds: 18, move: autopilot, start: (run) => boss(run, kind), each: (run) => { run.hearts = HEARTS; } });
const shooting = (options, count = 6) => ({ view: 480, seconds: 9, each: (run) => { run.hearts = HEARTS; crowd(run, count, options); } });

const SCENES = {
  move: { view: 440, seconds: 14.4, move: around, each: (run) => crowd(run, 2) },
  cells: {
    view: 440, seconds: 7.2, move: around,
    start: (run) => { for (let i = 0; i < 14; i++) run.cells.push({ x: 65 + Math.cos(i * 0.45) * 110, y: 65 + Math.sin(i * 0.45) * 100, pulled: false }); },
  },
  hearts: { view: 360, seconds: 8, hearts: true, start: (run) => { run.untilShot = NEVER; }, each: (run) => crowd(run, 2, { distance: 150 }) },
  chest: { view: 440, seconds: 4, move: () => [14, 0], start: (run) => run.chests.push({ x: 240, y: 0 }) },
  deal: {
    view: 520, seconds: 9, move: (run) => (run.time > 3 && run.x < 186 ? [16, 0] : STILL),
    start: (run) => { Object.assign(run.deal, { pot: 130, streak: 12, spot: { x: 190, y: 0, left: 8, held: 0 } }); run.upgrades.rate = 3; },
    each: (run) => { run.safe = 1; crowd(run, run.deal.commits ? 0 : 5); },
  },
  bomb: {
    view: 560, seconds: 8, aim: (run) => (run.bomb.left > 0 ? null : aimed(run)),
    start: (run) => { run.untilShot = NEVER; run.bomb = { left: 0, since: 0 }; gather(run, 1); },
    each: (run) => {
      if (run.ticks === 100 || run.ticks === 320) throwBomb(run, ...aimed(run));
      if (run.ticks === 210) {
        run.bomb.left = 0; // a real one takes 30 seconds
        gather(run, -1);
      }
    },
  },
  null: enemyScene("null", 4),
  dup: enemyScene("dup", 2),
  out: enemyScene("out", 2),
  cache: { ...enemyScene("cache", 2), move: around },
  code: enemyScene("code", 2, { hp: 4 }),
  leak: { ...enemyScene("leak", 2), seconds: 12, move: around, start: (run) => { run.untilShot = 7; } },
  thief: {
    ...enemyScene("thief", 1, { distance: 200 }), move: undefined, seconds: 9,
    start: (run) => { run.untilShot = 4.5; for (let i = 0; i < 9; i++) run.cells.push({ x: Math.cos(i * 2.4) * 150, y: Math.sin(i * 2.4) * 85, pulled: false }); },
  },
  mimic: {
    ...enemyScene("mimic", 0), move: around, seconds: 9,
    start: (run) => { for (const [x, y] of [[200, 60], [60, 210]]) addEnemy(run, "mimic", x, y); for (const [x, y] of [[90, -20], [-40, 90], [180, 170]]) run.cells.push({ x, y, pulled: false }); },
  },
  zero: { ...enemyScene("zero", 0), view: 560, seconds: 7, move: () => [0, 6], start: (run) => { const zero = addEnemy(run, "zero", 300, -40); zero.hp = zero.full = 9; run.untilShot = 1.5; } },
  ...Object.fromEntries(BOSSES.map((kind) => [kind, bossScene(kind)])),
  rate: shooting(),
  multi: shooting(),
  pierce: {
    view: 480, seconds: 6,
    each: (run) => { if (!run.enemies.length) for (let i = 0; i < 6; i++) addEnemy(run, "null", run.x + 150 + i * 34, run.y); },
  },
  dmg: shooting({ hp: 9 }, 4),
  speed: { view: 440, seconds: 14.4, move: around },
  orbit: { ...shooting({ distance: 200 }, 7), start: (run) => { run.untilShot = NEVER; } },
  magnet: {
    view: 480, seconds: 3.5,
    start: (run) => { for (let i = 0; i < 26; i++) run.cells.push({ x: Math.cos(i * 2.4) * (40 + i * 7), y: Math.sin(i * 2.4) * (30 + i * 4), pulled: false }); },
  },
  heal: { view: 300, seconds: 4, hearts: true, start: (run) => { run.hearts = 2; }, each: (run) => { if (run.ticks === 90) { run.choices = ["heal"]; choose(run, 0); run.events.push({ type: "level", x: run.x, y: run.y }); } } },
  join: { ...shooting({ hp: 14 }, 9), start: (run) => { run.upgrades.multi = 0; run.upgrades.pierce = 0; } },
  parallel: { ...shooting({ hp: 4 }, 8), start: (run) => { run.upgrades.rate = 2; } },
  vacuum: {
    ...shooting({ distance: 190, hp: 5 }, 9), seconds: 5,
    start: (run) => { run.untilShot = NEVER; run.upgrades.orbit = 2; run.charge = CHARGE - 14; for (let i = 0; i < 14; i++) run.cells.push({ x: 150 + i * 32, y: 0, pulled: true }); },
  },
  truncate: {
    view: 480, seconds: 5,
    start: (run) => { run.upgrades.pierce = 0; run.upgrades.dmg = 1; },
    each: (run) => { if (!run.enemies.length) for (let i = 0; i < 12; i++) { const enemy = addEnemy(run, "null", run.x + 105 + (i % 4) * 34, run.y - 40 + Math.floor(i / 4) * 40); enemy.hp = enemy.full = 2; } },
  },
  replica: shooting({}, 8),
  collector: { ...shooting({ distance: 190 }, 10), seconds: 5, start: (run) => { run.untilShot = NEVER; run.untilBlast = 2.2; } },
  firewall: { view: 360, seconds: 5, hearts: true, start: (run) => { run.untilShot = NEVER; crowd(run, 1, { distance: 130 }); }, each: (run) => { if (run.untilFirewall > 0) run.enemies = []; } },
  turbo: { ...shooting({}, 8), start: (run) => { run.untilTurbo = 2; } },
  rain: { ...enemyScene("null", 12), view: 560 },
  outliers: enemyScene("out", 4),
  slow: { ...shooting({}, 7), move: around },
  fragile: { view: 440, seconds: 7, hearts: true, start: (run) => { run.choices = null; run.supers.replica = 1; }, each: (run) => crowd(run, 7) },
  friday: { view: 560, seconds: 14, move: autopilot, each: (run) => { run.hearts = HEARTS; crowd(run, 11, { kind: ["null", "dup", "out"][run.nextId % 3], distance: 260 }); } },
  double: { ...shooting({}, 12), move: around },
  queue: {
    ...bossScene("boss"), view: 760,
    start: (run) => {
      boss(run, "loop");
      const [loop] = run.enemies;
      boss(run, "boss");
      const table = run.enemies.find((enemy) => enemy !== loop);
      [table.x, loop.x] = [run.x + 250, run.x - 230];
    },
  },
  backup: { view: 520, seconds: 6, hearts: true, start: (run) => { run.untilShot = NEVER; run.hearts = 1; crowd(run, 7, { distance: 170 }); } },
};

/** Returns what advances and draws the scene. Without motion, it is one picture of it. */
export function createDemo(canvas, id, level, isStill) {
  const field = createField(canvas), scene = SCENES[id];
  let run, age, rest = 0;

  function restart() {
    run = newRun(4, TWISTS.includes(id) ? id : null);
    Object.assign(run, { untilEnemy: NEVER, untilBoss: NEVER, need: NEVER });
    if (id !== "deal") run.deal = null;
    if (id in UPGRADES) run.upgrades[id] = level;
    if (id in SUPERS) run.supers[id] = level;
    if (id in COMBOS) {
      run.combos[id] = 1;
      for (const one of COMBOS[id].of) run.upgrades[one] = UPGRADES[one].max;
    }
    scene.start?.(run);
    age = 0;
  }

  function advance() {
    age += 1 / 60;
    if (age > scene.seconds) restart();
    if (run.over || run.choices) return; // stands still until the scene starts again
    scene.each?.(run);
    step(run, ...(scene.move?.(run) ?? STILL));
  }

  restart();
  if (isStill) for (let i = 0; i < 100; i++) advance();
  return (passed) => {
    if (!isStill) for (rest += passed; rest >= 1 / 60; rest -= 1 / 60) advance();
    field.draw(run, isStill ? 0 : passed, { view: scene.view, hearts: scene.hearts, aim: scene.aim?.(run) });
  };
}

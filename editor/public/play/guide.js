// The small scenes of the guide. They are real runs, set up to show one thing at a time.
import { createField } from "./draw.js";
import { BETWEEN_BOSSES, BOSSES, HEARTS, KINDS, SUPERS, UPGRADES, addEnemy, autopilot, choose, newRun, step } from "./rules.js";

export const ENTRIES = {
  basics: ["move", "cells", "hearts", "chest"],
  enemies: ["null", "dup", "out"],
  bosses: BOSSES,
  upgrades: [...Object.keys(UPGRADES), "heal"],
  supers: Object.keys(SUPERS),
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

/** `view` is how much of the field fits in the width, and `each` runs before every step. */
const enemyScene = (kind, count) => ({ view: 440, seconds: 14, move: autopilot, each: (run) => { run.hearts = HEARTS; crowd(run, count, { kind }); } });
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
  null: enemyScene("null", 4),
  dup: enemyScene("dup", 2),
  out: enemyScene("out", 2),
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
  replica: shooting({}, 8),
  collector: { ...shooting({ distance: 190 }, 10), seconds: 5, start: (run) => { run.untilShot = NEVER; run.untilBlast = 2.2; } },
  firewall: { view: 360, seconds: 5, hearts: true, start: (run) => { run.untilShot = NEVER; crowd(run, 1, { distance: 130 }); }, each: (run) => { if (run.untilFirewall > 0) run.enemies = []; } },
  turbo: { ...shooting({}, 8), start: (run) => { run.untilTurbo = 2; } },
  backup: { view: 520, seconds: 6, hearts: true, start: (run) => { run.untilShot = NEVER; run.hearts = 1; crowd(run, 7, { distance: 170 }); } },
};

/** Returns what advances and draws the scene. Without motion, it is one picture of it. */
export function createDemo(canvas, id, level, isStill) {
  const field = createField(canvas), scene = SCENES[id];
  let run, age, rest = 0;

  function restart() {
    run = newRun(4);
    Object.assign(run, { untilEnemy: NEVER, untilBoss: NEVER, need: NEVER });
    if (id in UPGRADES) run.upgrades[id] = level;
    if (id in SUPERS) run.supers[id] = level;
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
    field.draw(run, isStill ? 0 : passed, { view: scene.view, hearts: scene.hearts });
  };
}

export const arrival = (id) => KINDS[id].from ?? (BOSSES.indexOf(id) + 1) * BETWEEN_BOSSES;

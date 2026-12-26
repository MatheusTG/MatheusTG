// The campaign: what each stage has, and what makes it different from the endless run. No screen here.
import { DT, addCell, addEnemy, addFarAway, blast, callBoss, cos, damage, fire, fury, hurt, length, newRun, random, sin, superChoices, KINDS } from "./rules.js";

const TAU = 6.283185307179586;

/**
 * goal: what wins the stage. star: the challenge that gives the third star.
 * mix: who arrives, as [kind, weight, from which second]. every: seconds between arrivals, at the start and at the end.
 * start and pace: how many seconds of an endless run the enemies seem to have, and how fast that grows.
 * waves: a closed ring around the robot, as [second, kind, how many]. litter: loose cells, as [every, how many].
 * lag: slow puddles. lanes: seconds between two bursts of packets. arena: the size of the safe floor, from and to.
 */
const stage = (id, goal, star, options) => ({ id, goal, star, start: 0, pace: 0.75, every: [1, 0.6], length: 120, ...options });

export const WORLDS = [
  { id: "sheet", stages: [
    stage("1-1", { type: "clean", kind: "null", count: 30 }, { type: "hits", most: 0 }, { mix: [["null", 1]], every: [0.95, 0.5], length: 60 }),
    stage("1-2", { type: "clean", kind: "dup", count: 25 }, { type: "time", most: 80 }, { mix: [["null", 1], ["dup", 2]], every: [0.85, 0.45], length: 80, waves: [[35, "null", 9]] }),
    stage("1-3", { type: "cells", count: 80 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["dup", 2], ["out", 1, 25]], every: [0.75, 0.42], length: 90, litter: [7, 4], waves: [[30, "null", 10], [65, "dup", 7]] }),
    stage("1-4", { type: "survive", seconds: 105 }, { type: "cleaned", least: 170 }, { mix: [["null", 3], ["dup", 2], ["out", 1.5, 20]], every: [0.7, 0.32], start: 15, waves: [[25, "null", 10], [55, "out", 5], [80, "null", 16]] }),
    stage("1-5", { type: "boss", kind: "boss", after: 40 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["dup", 1.5]], every: [0.6, 0.5], length: 60, start: 15 }),
  ] },
  { id: "server", stages: [
    stage("2-1", { type: "survive", seconds: 100 }, { type: "lag", most: 10 }, { mix: [["null", 3], ["dup", 1], ["out", 1, 40]], every: [0.62, 0.33], start: 30, lag: true, waves: [[40, "null", 12], [75, "dup", 9]] }),
    stage("2-2", { type: "clean", kind: "cache", count: 55 }, { type: "time", most: 90 }, { mix: [["cache", 3], ["null", 2]], every: [0.6, 0.4], length: 90, start: 45, lag: true, waves: [[45, "cache", 7]] }),
    stage("2-3", { type: "clean", kind: "code", count: 35 }, { type: "hits", most: 1 }, { mix: [["code", 2], ["null", 2], ["dup", 1]], every: [0.62, 0.4], length: 90, start: 45, waves: [[30, "code", 5], [65, "null", 14]] }),
    stage("2-4", { type: "escape", distance: 8200, speed: 104 }, { type: "cells", least: 90 }, { mix: [["null", 3], ["cache", 1], ["out", 1]], every: [0.48, 0.3], length: 70, start: 60, lag: true, litter: [2.2, 3] }),
    stage("2-5", { type: "boss", kind: "loop", after: 42 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["cache", 1], ["code", 1]], every: [0.55, 0.5], length: 60, start: 50, lag: true }),
  ] },
  { id: "network", stages: [
    stage("3-1", { type: "survive", seconds: 110 }, { type: "hits", most: 0 }, { mix: [["null", 3], ["out", 1.5], ["dup", 1.5]], every: [0.58, 0.3], start: 80, lanes: [7, 3.4], waves: [[50, "out", 6], [85, "null", 18]] }),
    stage("3-2", { type: "cells", count: 170 }, { type: "clean", kind: "thief", least: 6 }, { mix: [["null", 3], ["dup", 1], ["thief", 0.9]], every: [0.5, 0.32], length: 100, start: 90, litter: [4, 5] }),
    stage("3-3", { type: "protect", seconds: 90 }, { type: "server", least: 0.5 }, { mix: [["null", 4], ["dup", 1.5], ["out", 1, 30]], every: [0.68, 0.42], start: 30, hunters: 0.42, waves: [[60, "null", 12]] }),
    stage("3-4", { type: "connect", nodes: 5, seconds: 6 }, { type: "time", most: 125 }, { mix: [["null", 3], ["code", 1], ["out", 1]], every: [0.46, 0.3], length: 90, start: 80, lanes: [7, 4.5] }),
    stage("3-5", { type: "boss", kind: "lock", after: 42 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["dup", 1], ["out", 1]], every: [0.5, 0.45], length: 60, start: 80, lanes: [10, 9] }),
  ] },
  { id: "memory", stages: [
    stage("4-1", { type: "survive", seconds: 95 }, { type: "cleaned", least: 160 }, { mix: [["null", 3], ["dup", 1.5], ["leak", 1]], every: [0.66, 0.46], start: 50, arena: [500, 340], waves: [[60, "null", 14]] }),
    stage("4-2", { type: "clean", kind: "leak", count: 28 }, { type: "level", least: 7 }, { mix: [["leak", 2.4], ["null", 3]], every: [0.48, 0.34], length: 100, start: 60, waves: [[35, "leak", 5], [75, "leak", 7]] }),
    stage("4-3", { type: "cells", count: 190 }, { type: "clean", kind: "mimic", least: 15 }, { mix: [["null", 3], ["mimic", 1.3], ["thief", 0.3, 30], ["dup", 1]], every: [0.42, 0.28], length: 100, start: 115, litter: [3.2, 5] }),
    stage("4-4", { type: "connect", nodes: 5, seconds: 4 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["leak", 1], ["cache", 1], ["mimic", 0.6]], every: [0.58, 0.38], length: 100, start: 85, arena: [470, 350] }),
    stage("4-5", { type: "boss", kind: "fork", after: 45 }, { type: "time", most: 115 }, { mix: [["null", 3], ["dup", 1], ["leak", 0.7]], every: [0.45, 0.5], length: 70, start: 85, gift: true, bossHealth: 0.95 }),
  ] },
  { id: "production", stages: [
    stage("5-1", { type: "survive", seconds: 130 }, { type: "level", least: 12 }, { mix: [["null", 3], ["dup", 1.5], ["out", 1.2], ["cache", 1], ["code", 1, 30], ["leak", 0.7, 50]], every: [0.42, 0.2], start: 150, pace: 1, gift: true, lanes: [12, 7], waves: [[40, "null", 14], [80, "out", 8], [110, "null", 20]] }),
    stage("5-2", { type: "clean", kind: "zero", count: 4 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["code", 1], ["dup", 1]], every: [0.45, 0.28], length: 110, start: 105, gift: true, guests: ["zero", 25, 9] }),
    stage("5-3", { type: "escape", distance: 11500, speed: 116 }, { type: "hits", most: 1 }, { mix: [["null", 3], ["out", 1.4], ["cache", 0.8], ["mimic", 0.5]], every: [0.55, 0.24], length: 95, start: 135, pace: 1, gift: true, lag: true, lanes: [8, 5], litter: [2.2, 3] }),
    stage("5-4", { type: "protect", seconds: 110 }, { type: "server", least: 0.45 }, { mix: [["null", 4], ["dup", 1.5], ["out", 1.2], ["leak", 0.7, 30], ["code", 0.7, 50]], every: [0.55, 0.34], start: 85, gift: true, hunters: 0.5, lanes: [12, 8], waves: [[45, "null", 14], [90, "null", 20]] }),
    stage("5-5", { type: "boss", kind: "legacy", after: 45 }, { type: "time", most: 110 }, { mix: [["null", 3], ["dup", 1], ["out", 0.6], ["code", 0.5]], every: [0.42, 0.5], length: 60, start: 115, gift: true, arena: [560, 560], isStill: true, bossHealth: 1.6 }),
  ] },
];
export const STAGES = WORLDS.flatMap(({ id, stages }, world) => stages.map((one) => ({ ...one, world, theme: id })));
export const stageOf = (id) => STAGES.find((one) => one.id === id);

const between = ([from, to], part) => from + (to - from) * Math.min(1, part);

// ---------- the floor

const PATCH = 430; // one place for a puddle in each square of this size

/** The slow puddles inside this rectangle. They depend only on the place, so the floor never changes. */
export function patchesIn(left, top, width, height) {
  const found = [];
  for (let row = Math.floor(top / PATCH) - 1; row * PATCH < top + height + PATCH; row++) {
    for (let column = Math.floor(left / PATCH) - 1; column * PATCH < left + width + PATCH; column++) {
      const mix = Math.imul((column * 73856093) ^ (row * 19349663) ^ 0x5bd1e995, 2654435761) >>> 0;
      if (mix % 5 > 2) continue;
      const patch = { x: (column + 0.2 + ((mix >>> 8) % 60) / 100) * PATCH, y: (row + 0.2 + ((mix >>> 16) % 60) / 100) * PATCH, r: 82 + ((mix >>> 4) % 50) };
      if (length(patch.x, patch.y) > patch.r + 130) found.push(patch);
    }
  }
  return found;
}
const patchAt = ({ x, y }) => patchesIn(x - 1, y - 1, 2, 2).some((patch) => length(patch.x - x, patch.y - y) < patch.r);

function moveLag(run) {
  const isIn = patchAt(run);
  run.drag = isIn ? 0.55 : 1;
  if (isIn && run.moving) run.scene.lagged += DT;
  for (const enemy of run.enemies) {
    if (enemy.oldX !== undefined && !KINDS[enemy.kind].isBoss && patchAt(enemy)) {
      enemy.x = enemy.oldX + (enemy.x - enemy.oldX) * 0.55;
      enemy.y = enemy.oldY + (enemy.y - enemy.oldY) * 0.55;
    }
    [enemy.oldX, enemy.oldY] = [enemy.x, enemy.y];
  }
}

const WARNING = 1.35, BURST = 0.5; // seconds
export const LANE = 24; // half of its width

function openLane(run, isHorizontal = random(run) < 0.5) {
  const at = (isHorizontal ? run.y : run.x) + random(run) * 60 - 30;
  run.scene.lanes.push({ isHorizontal, at, left: WARNING + BURST, way: random(run) < 0.5 ? 1 : -1 });
  run.events.push({ type: "lane" });
}

/** Packets that cross the whole field in a line, after a warning. They hurt anyone, so they are also a weapon. */
function moveLanes(run, every) {
  const { scene } = run;
  if (every) {
    scene.untilLane -= DT;
    if (scene.untilLane <= 0) {
      scene.untilLane = between(every, run.time / run.plan.stage.length);
      openLane(run);
    }
  }
  for (const lane of scene.lanes) {
    lane.left -= DT;
    if (lane.left > BURST) continue;
    if (!lane.isLive) {
      lane.isLive = true;
      run.events.push({ type: "burstlane" });
    }
    const away = (one) => Math.abs((lane.isHorizontal ? one.y : one.x) - lane.at);
    if (away(run) < LANE + 6) hurt(run);
    for (const enemy of [...run.enemies]) {
      if (enemy.dead || enemy.lane === lane || away(enemy) > LANE + enemy.r) continue;
      enemy.lane = lane;
      damage(run, enemy, 4 * (1 + run.upgrades.dmg));
    }
  }
  scene.lanes = scene.lanes.filter((lane) => lane.left > 0);
}

/** The safe floor gets smaller and walks around. Outside, the robot has one second. */
function moveArena(run, sizes, isStill) {
  const { arena } = run.scene;
  if (!isStill) {
    arena.r = between(sizes, run.time / run.plan.stage.length);
    const dx = arena.toX - arena.x, dy = arena.toY - arena.y, distance = length(dx, dy);
    if (distance < 6) {
      const angle = random(run) * TAU;
      [arena.toX, arena.toY] = [arena.x + cos(angle) * 260, arena.y + sin(angle) * 260];
    } else {
      arena.x += (dx / distance) * 26 * DT;
      arena.y += (dy / distance) * 26 * DT;
    }
  }
  const isOut = length(run.x - arena.x, run.y - arena.y) > arena.r;
  arena.out = isOut ? arena.out + DT : 0;
  if (arena.out > 1) hurt(run);
}

// ---------- the goals

const NEAR_NODE = 74;
export const CORRIDOR = 250; // half of the height of the way out
const HARM = { null: 3, dup: 4, mini: 2, out: 6, leak: 8 };

const GOALS = {
  survive: { part: (run, { seconds }) => run.time / seconds },
  clean: { part: (run, { kind, count }) => (run.kills[kind] ?? 0) / count },
  cells: { part: (run, { count }) => run.picked / count },
  boss: {
    part: (run) => {
      if (!run.bosses) return 0;
      const alive = run.enemies.filter((enemy) => enemy.lap && !enemy.dead);
      return alive.length ? Math.min(0.99, 1 - alive.reduce((sum, { hp, full }) => sum + hp / full, 0) / (alive[0].pair ? 2 : 1)) : 1;
    },
    move(run, { kind, after }) {
      if (run.bosses || run.time < after) return;
      callBoss(run, kind);
      run.calm = 9999;
    },
  },
  connect: {
    start(run, { nodes }) {
      const turn = random(run) * TAU;
      run.scene.nodes = Array.from({ length: nodes }, (_, i) => {
        const angle = turn + (i * TAU * 2) / nodes + (nodes % 2 ? 0 : (i % 2) * 0.6);
        const far = run.plan.stage.arena ? 260 : 430;
        return { x: cos(angle) * far, y: sin(angle) * far, r: NEAR_NODE, part: 0, isDone: false };
      });
    },
    part: (run) => run.scene.nodes.reduce((sum, { part }) => sum + part, 0) / run.scene.nodes.length,
    move(run, { seconds }) {
      const { nodes, arena } = run.scene;
      for (const node of nodes) {
        if (node.isDone) continue;
        const isIn = length(run.x - node.x, run.y - node.y) < node.r;
        node.part = Math.max(0, Math.min(1, node.part + (isIn ? DT / seconds : -DT / (seconds * 4))));
        if (node.part < 1) continue;
        node.isDone = true;
        run.events.push({ type: "node", x: node.x, y: node.y });
        blast(run, 240, 8 * (1 + run.upgrades.dmg));
        for (let i = 0; i < 6; i++) addCell(run, node.x + cos(i) * 40, node.y + sin(i) * 40);
      }
      // the safe floor goes to the next node, so there is always a way
      const next = nodes.find((node) => !node.isDone);
      if (arena && next) [arena.toX, arena.toY] = [next.x, next.y];
    },
  },
  protect: {
    start(run) { run.scene.server = { x: 0, y: -70, r: 42, hp: 100, full: 100, flash: 0 }; },
    part: (run, { seconds }) => run.time / seconds,
    move(run) {
      const { server } = run.scene;
      server.flash -= DT;
      const away = length(run.x - server.x, run.y - server.y);
      if (away > 460) { // the robot does not leave its post
        run.x = server.x + ((run.x - server.x) / away) * 460;
        run.y = server.y + ((run.y - server.y) / away) * 460;
      }
      for (const enemy of run.enemies) {
        if (enemy.dead || !enemy.prey || length(enemy.x - server.x, enemy.y - server.y) > enemy.r + server.r) continue;
        enemy.dead = true;
        server.hp = Math.max(0, server.hp - (HARM[enemy.kind] ?? 5));
        server.flash = 0.2;
        run.events.push({ type: "serverhit", x: enemy.x, y: enemy.y });
      }
      if (server.hp > 0) return;
      run.over = true;
      run.lost = "server";
      run.events.push({ type: "crash", x: server.x, y: server.y });
    },
  },
  escape: {
    start(run) { run.scene.wall = { x: -430 }; },
    part: (run, { distance }) => run.x / distance,
    move(run, { speed, distance }) {
      const { wall } = run.scene;
      run.y = Math.max(-CORRIDOR, Math.min(CORRIDOR, run.y));
      const gap = run.x - wall.x;
      wall.x += speed * (0.75 + 0.35 * Math.min(1, run.x / distance)) * (gap > 620 ? 1.9 : 1) * DT;
      for (const enemy of run.enemies) {
        enemy.y = Math.max(-CORRIDOR - 20, Math.min(CORRIDOR + 20, enemy.y));
        if (enemy.x < wall.x) enemy.dead = true;
      }
      run.cells = run.cells.filter((cell) => cell.x > wall.x);
      if (gap > 14) return;
      hurt(run);
      run.x = wall.x + 120; // thrown forward, with the time to run
      run.events.push({ type: "thrown", x: run.x, y: run.y });
    },
  },
};

/** From 0 to 1. */
export const progress = (run) => Math.max(0, Math.min(1, GOALS[run.plan.stage.goal.type].part(run, run.plan.stage.goal)));

/** Where the arrow should point: the closest node that is still missing. */
export function target(run) {
  const { nodes, server } = run.scene;
  if (nodes) {
    const missing = nodes.filter((node) => !node.isDone);
    return missing.sort((a, b) => length(a.x - run.x, a.y - run.y) - length(b.x - run.x, b.y - run.y))[0] ?? null;
  }
  return server ?? null;
}

// ---------- the last boss

function spiral(run, enemy, arms) {
  for (let i = 0; i < arms; i++) {
    const angle = enemy.angle + (i * TAU) / arms;
    run.bullets.push({ x: enemy.x, y: enemy.y, dx: cos(angle) * 0.9, dy: sin(angle) * 0.9, left: 4.4 });
  }
}

/** The system nobody dares to touch. It uses a part of each boss that came before, one per stage of its anger. */
export function moveLegacy(run, enemy) {
  const { arena } = run.scene;
  const dx = run.x - enemy.x, dy = run.y - enemy.y, distance = length(dx, dy) || 1;
  enemy.wait -= DT;
  enemy.clock = (enemy.clock ?? 0) + DT;
  const isRushing = enemy.anger === 3 && enemy.clock % 7 > 5.4;
  if (isRushing) {
    if (enemy.clock % 7 < 6.1) [enemy.dx, enemy.dy] = [dx / distance, dy / distance]; // aims
    else {
      enemy.x += enemy.dx * 400 * DT;
      enemy.y += enemy.dy * 400 * DT;
    }
  } else if (distance > 130) {
    enemy.x += (dx / distance) * enemy.speed * DT;
    enemy.y += (dy / distance) * enemy.speed * DT;
  }
  enemy.isAiming = isRushing && enemy.clock % 7 < 6.1;
  const away = length(enemy.x - arena.x, enemy.y - arena.y), most = arena.r - 30;
  if (away > most) {
    enemy.x = arena.x + ((enemy.x - arena.x) / away) * most;
    enemy.y = arena.y + ((enemy.y - arena.y) / away) * most;
  }
  if (enemy.anger === 3) arena.r = Math.max(370, arena.r - 18 * DT);
  if (enemy.guard > 0 || isRushing) return;
  if (enemy.anger === 2) {
    enemy.angle += 1.05 * DT;
    if (enemy.clock % 6 < 4 && enemy.wait <= 0) {
      enemy.wait = 0.24;
      spiral(run, enemy, 3);
    }
    return;
  }
  if (enemy.wait > 0) return;
  enemy.turn++;
  enemy.wait = [2.2, 2.5, 0, 2][enemy.anger];
  if (enemy.anger === 0) fire(run, enemy, enemy.turn % 2 ? 5 : 11, enemy.turn % 2 ? 0.24 : 0);
  if (enemy.anger === 1) {
    if (enemy.turn % 3 === 0) openLane(run);
    for (let i = 0; i < 3; i++) {
      const angle = random(run) * TAU, far = i ? 70 + random(run) * 110 : 0;
      run.zones.push({ x: run.x + cos(angle) * far, y: run.y + sin(angle) * far, r: 60, left: 1.15 + i * 0.13 });
    }
  }
  if (enemy.anger === 3) {
    fire(run, enemy, 12);
    if (enemy.turn % 3 === 0) openLane(run);
  }
}

// ---------- a run of a stage

function pick(run, mix) {
  const open = mix.filter(([, , from = 0]) => run.time >= from);
  let luck = random(run) * open.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [kind, weight] of open) {
    luck -= weight;
    if (luck <= 0) return kind;
  }
  return open[0][0];
}

/** Farther than the screen, and ahead of the robot when there is a wall behind it. */
function arrive(run, kind) {
  const { wall, server } = run.scene;
  const enemy = addFarAway(run, kind, 455, run);
  if (wall) {
    enemy.x = run.x + 420 + random(run) * 120;
    enemy.y = (random(run) * 2 - 1) * CORRIDOR;
  }
  if (server && HARM[kind] && random(run) < run.plan.stage.hunters) enemy.prey = server;
  return enemy;
}

function call(run) {
  const { stage: own, isHard } = run.plan, { scene } = run, part = run.time / own.length;
  run.untilEnemy -= DT;
  if (run.untilEnemy <= 0) {
    run.untilEnemy = between(own.every, part) * (run.bosses ? 1.7 : 1) * (isHard ? 0.92 : 1);
    if (run.enemies.length < 90) arrive(run, pick(run, own.mix));
  }
  while (own.waves?.[scene.waves] && run.time >= own.waves[scene.waves][0]) {
    const [, kind, count] = own.waves[scene.waves++];
    for (let i = 0; i < count; i++) addEnemy(run, kind, run.x + cos((i * TAU) / count) * 390, run.y + sin((i * TAU) / count) * 390);
    run.events.push({ type: "ring" });
  }
  if (own.guests) {
    const [kind, first, every] = own.guests;
    scene.untilGuest = (scene.untilGuest ?? first) - DT;
    if (scene.untilGuest <= 0 && !run.enemies.some((enemy) => enemy.kind === kind)) {
      scene.untilGuest = every;
      addFarAway(run, kind, 400, run);
      // each one that got away makes the next one weaker, so nobody is stuck here
      const guest = run.enemies.findLast((enemy) => enemy.kind === kind), escaped = scene.guests - (run.kills[kind] ?? 0);
      scene.guests++;
      if (guest) guest.hp = guest.full = guest.hp * Math.max(0.2, 1 - escaped * 0.2);
    }
  }
  if (own.litter) {
    scene.untilLitter -= DT;
    if (scene.untilLitter <= 0) {
      scene.untilLitter = own.litter[0];
      const angle = random(run) * TAU, far = 230 + random(run) * 170;
      let x = run.x + cos(angle) * far, y = run.y + sin(angle) * far;
      if (scene.wall) [x, y] = [run.x + 380, (random(run) * 2 - 1) * (CORRIDOR - 50)];
      for (let i = 0; i < own.litter[1]; i++) addCell(run, x + (i % 3) * 26, y + Math.floor(i / 3) * 26);
    }
  }
}

function before(run) {
  const { stage: own } = run.plan;
  if (own.lag) moveLag(run);
  if (own.arena) moveArena(run, own.arena, own.isStill);
  moveLanes(run, own.lanes);
}

function after(run) {
  const { goal } = run.plan.stage;
  GOALS[goal.type].move?.(run, goal);
  if (run.over || progress(run) < 1) return;
  run.won = true;
  for (const enemy of run.enemies) run.events.push({ type: "burst", x: enemy.x, y: enemy.y, radius: enemy.r + 14 });
  Object.assign(run, { enemies: [], bullets: [], zones: [] });
  run.scene.lanes = [];
  run.events.push({ type: "won", x: run.x, y: run.y });
}

/** A run of this stage, always from zero. The hard mode has fewer hearts, tougher bosses and more enemies. */
export function newStage(id, seed, isHard = false) {
  const own = stageOf(id), run = newRun(seed);
  run.plan = {
    stage: own, isHard, call, before, after, moveBoss: moveLegacy,
    // it stops growing some time after the stage should have ended, so a slow run is not lost
    difficulty: ({ time }) => own.start + Math.min(time, own.length * 1.3) * own.pace,
    bossHealth: (own.bossHealth ?? 1) * (isHard ? 1.15 : 1),
  };
  run.scene = { lanes: [], waves: 0, lagged: 0, guests: 0, untilLane: own.lanes?.[0] ?? 0, untilLitter: 2 };
  if (own.arena) run.scene.arena = { x: 0, y: 0, r: own.arena[0], toX: 0, toY: 0, out: 0 };
  run.deal = null; // only in endless runs
  run.need = 2; // the first upgrade comes right away
  if (isHard) run.hearts = 3;
  GOALS[own.goal.type].start?.(run, own.goal);
  if (own.gift) run.choices = superChoices(run);
  return run;
}

// ---------- the stars

const STARS = {
  hits: (run, { most }) => run.hits <= most,
  time: (run, { most }) => run.time <= most,
  cells: (run, { least }) => run.picked >= least,
  cleaned: (run, { least }) => run.cleaned >= least,
  clean: (run, { kind, least }) => (run.kills[kind] ?? 0) >= least,
  server: ({ scene: { server } }, { least }) => server.hp >= server.full * least,
  level: (run, { least }) => run.level >= least,
  lag: ({ scene }, { most }) => scene.lagged <= most,
};

/** The challenge of the stage. In the hard mode the ones about hearts ask for one less. */
export const challengeOf = ({ star }, isHard) => (isHard && star.type === "hits" ? { ...star, most: Math.max(0, star.most - 1) } : star);

/** The three stars, in the order of the texts: passed, lost at most two hearts, and the challenge of the stage. */
export function starsOf(run) {
  const { stage: own, isHard } = run.plan, star = challengeOf(own, isHard);
  return [run.won, run.hits <= (isHard ? 1 : 2), STARS[star.type](run, star)].map((isOn) => run.won && isOn);
}

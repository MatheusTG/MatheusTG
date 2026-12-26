// The whole game without a screen: a seed plus the player's inputs always give the same run.
// Sine and powers are written here because browsers may round Math.sin and Math.pow differently,
// and the server must be able to repeat a run to check its score.

export const HEARTS = 5;
export const DT = 1 / 60;
const TAU = 6.283185307179586;

// `from` is the second when a kind starts to show up, `share` how many of the
// arrivals are of this kind from then on, and `stages` how many times a boss gets angrier.
export const KINDS = {
  null: { r: 15, hp: 1, speed: 58, points: 10, from: 0 },
  dup: { r: 17, hp: 2, speed: 52, points: 15, from: 20 },
  mini: { r: 10, hp: 1, speed: 86, points: 5 },
  out: { r: 13, hp: 2, speed: 64, points: 25, from: 45 },
  cache: { r: 15, hp: 2, speed: 78, points: 15, from: 90, share: 0.12 },
  code: { r: 15, hp: 3, speed: 56, points: 20, from: 150, share: 0.1 },
  leak: { r: 11, hp: 2, speed: 62, points: 20, grown: 80, from: 210, share: 0.05 },
  thief: { r: 14, hp: 3, speed: 72, points: 60, from: 240, share: 0.015 },
  mimic: { r: 13, hp: 3, speed: 70, points: 40, from: 300, share: 0.03 },
  zero: { r: 17, hp: 4, speed: 0, points: 300, from: 360, share: 0.003 },
  boss: { r: 42, hp: 24, speed: 44, points: 300, isBoss: true, stages: 1 },
  loop: { r: 34, hp: 28, speed: 190, points: 600, isBoss: true, stages: 2 },
  lock: { r: 27, hp: 48, speed: 46, points: 400, isBoss: true, stages: 1 },
  fork: { r: 40, hp: 310, speed: 52, points: 1000, isBoss: true, stages: 3 },
  legacy: { r: 54, hp: 420, speed: 34, points: 5000, isBoss: true, stages: 3 }, // only at the end of the campaign
};

// From the weakest to the strongest. Then they start again as a stronger version.
export const BOSSES = ["boss", "loop", "lock", "fork"];
const BEFORE_BOSS = [75, 75, 80, 90]; // seconds without a boss before each one, and the last for the others
const LATE = Object.keys(KINDS).filter((kind) => KINDS[kind].share);
const BEHIND = 120; // steps between the robot and who follows its path
const FULL = 5; // cells that a scraper carries
const GUARD = 1.4; // seconds that nothing hurts a boss when it gets angrier

const cooldown = (level) => 0.46 * power(0.86, level);
const pace = (level) => 1 + 0.1 * level;
const reach = (level) => 62 + 38 * level;

// `amount` is the number the player reads on the upgrade cards; the words are in texts.js.
export const UPGRADES = {
  rate: { name: "FAST QUERY", max: 6, amount: (n) => 1 / cooldown(n) },
  multi: { name: "UNION", max: 4, amount: (n) => n + 1 },
  pierce: { name: "CASCADE", max: 4, amount: (n) => n + 1 },
  dmg: { name: "DELETE", max: 8, amount: (n) => n + 1 },
  speed: { name: "INDEX", max: 5, amount: (n) => Math.round(pace(n) * 100) },
  orbit: { name: "TRIGGER", max: 5, amount: (n) => n },
  magnet: { name: "FETCH", max: 4, amount: (n) => Math.round((reach(n) / 62) * 100) },
};

const WAITS = { collector: [0, 14, 11, 8], firewall: [0, 22, 16, 11], turbo: [0, 18, 14, 10] };
const TURBO_TIME = 5;

// What the chest of a boss offers.
export const SUPERS = {
  replica: { name: "REPLICA", max: 2, amount: (n) => n },
  collector: { name: "GARBAGE COLLECTOR", max: 3, amount: (n) => WAITS.collector[n] },
  firewall: { name: "FIREWALL", max: 3, amount: (n) => WAITS.firewall[n] },
  turbo: { name: "OVERCLOCK", max: 3, amount: (n) => WAITS.turbo[n] },
  backup: { name: "BACKUP", max: 1, amount: (n) => n },
};

// Two upgrades at their maximum open a new power.
export const COMBOS = {
  join: { name: "JOIN", of: ["multi", "pierce"] },
  parallel: { name: "PARALLEL QUERY", of: ["rate", "speed"] },
  vacuum: { name: "VACUUM", of: ["orbit", "magnet"] },
  truncate: { name: "TRUNCATE", of: ["dmg", "pierce"] },
};
const JUMPS = 2; // enemies that a hit reaches with JOIN
/** Won with the first four bosses, once in a run: the player chooses where it falls. */
export const BOMB = { name: "DROP TABLE", wait: 30, fuse: 0.5, radius: 130, reach: 450, bossShare: 0.12 };
// The transaction of an endless run: points that only count at a COMMIT. `steps` are the enemies cleaned for each time more.
// A COMMIT takes `hold` seconds to load, and each one makes the next take `more`, up to `most`.
export const DEAL = { steps: [15, 40, 80, 140], gap: 26, open: 8, hold: 1, more: 0.2, most: 4, far: 330, radius: 44 };
export const CHARGE = 30; // cells that VACUUM needs for each wave

function power(base, times) {
  let result = 1;
  for (let i = 0; i < times; i++) result *= base;
  return result;
}

export function sin(angle) {
  let a = angle - Math.floor(angle / TAU) * TAU;
  if (a > TAU / 2) a -= TAU;
  if (a > TAU / 4) a = TAU / 2 - a;
  if (a < -TAU / 4) a = -TAU / 2 - a;
  const s = a * a;
  return a * (1 - (s / 6) * (1 - (s / 20) * (1 - (s / 42) * (1 - (s / 72) * (1 - s / 110)))));
}
export const cos = (angle) => sin(angle + TAU / 4);
export const length = (x, y) => Math.sqrt(x * x + y * y);

function doubling(x) {
  const whole = Math.floor(x);
  const part = (x - whole) * 0.6931471805599453;
  return power(2, whole) * (1 + part * (1 + (part / 2) * (1 + (part / 3) * (1 + (part / 4) * (1 + part / 5)))));
}

export function random(run) {
  run.dice = (run.dice + 0x6d2b79f5) >>> 0;
  let t = Math.imul(run.dice ^ (run.dice >>> 15), run.dice | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// What changes in the challenge of each day, from Monday to Sunday.
export const TWISTS = ["rain", "outliers", "slow", "fragile", "friday", "double", "queue"];
export const CLOCK = 0.9; // the difficulty of an endless run grows this much slower than the time
const HEAD_START = 120; // seconds of difficulty that the run of Friday starts with

/** Draws that depend only on the seed and on what they are for, whatever the player has done until then. */
const drawsFor = (run, purpose, number) => ({ dice: Math.imul(run.seed ^ Math.imul(number * 8 + purpose, 0x9e3779b1), 0x85ebca6b) >>> 0 });
const ENEMY = 1, BOSS = 2, LEVEL = 3, CHEST = 4, SPOT = 5;

/**
 * `twist` is one of TWISTS, only in the challenge of the day. A stage of the campaign sets `plan`, with what is
 * different there: who arrives, what the floor does and when it is won. See campaign.js.
 */
export function newRun(seed, twist = null) {
  const run = {
    seed, twist, dice: seed >>> 0, log: [], events: [],
    ticks: 0, time: 0, score: 0, cleaned: 0, over: false,
    x: 0, y: 0, face: 1, moving: false, hearts: HEARTS, safe: 0,
    level: 1, xp: 0, need: 4, choices: null,
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map((id) => [id, 0])),
    trail: [], enemies: [], shots: [], cells: [], nextId: 1, arrivals: 0, opened: 0,
    untilShot: 0.4, untilEnemy: 0.5, untilBoss: BEFORE_BOSS[0],
    bosses: 0, calm: 0, bullets: [], zones: [], chests: [], replicas: [],
    supers: Object.fromEntries(Object.keys(SUPERS).map((id) => [id, 0])),
    untilBlast: 0, untilFirewall: 0, untilTurbo: 0, turbo: 0,
    plan: null, won: false, drag: 1, picked: 0, hits: 0, kills: {},
    bomb: null, drops: [], holes: [],
    deal: twist ? null : { pot: 0, streak: 0, spot: null, wait: DEAL.gap, spots: 0, commits: 0, lost: 0 },
    combos: Object.fromEntries(Object.keys(COMBOS).map((id) => [id, 0])), charge: 0,
  };
  if (twist === "fragile") {
    run.hearts = 1;
    run.choices = superChoices(run);
  }
  if (twist === "friday") Object.assign(run.upgrades, { rate: 2, multi: 1, dmg: 2 });
  if (twist === "queue") run.untilBoss /= 2;
  return run;
}

/** How long the run seems to have lasted, for the enemies: how often they arrive, which ones, their health and speed. */
const difficulty = (run) => run.plan ? run.plan.difficulty(run) : run.time * CLOCK + (run.twist === "friday" ? HEAD_START : 0);

export const superChoices = (run) => pickThree(drawsFor(run, CHEST, run.opened++), Object.keys(SUPERS).filter((id) =>
  run.supers[id] < SUPERS[id].max && !(id === "backup" && run.twist === "fragile")));

// Enemies double their health every 75 seconds after the third minute, so every run ends.
const toughness = (time) => (1 + (time / 100) * Math.sqrt(time / 100)) * doubling(Math.max(0, time - 180) / 75);

/** Grows with the square root of the firepower: upgrades always help, but no boss melts. After the first four, each has a tenth more. */
function bossHealth(run, kind, lap) {
  const { dmg, multi, rate } = run.upgrades;
  const firepower = (1 + dmg) * (1 + multi) * (cooldown(0) / cooldown(rate));
  const base = lap === 1 ? KINDS[kind].hp : (KINDS.fork.hp * power(1.1, run.bosses - BOSSES.length)) / (kind === "lock" ? 2 : 1);
  return Math.ceil(base * Math.sqrt(firepower));
}

export function addEnemy(run, kind, x, y) {
  const base = KINDS[kind];
  const hp = Math.ceil(base.hp * (base.isBoss ? 1 : toughness(difficulty(run))));
  const enemy = {
    id: run.nextId++, kind, x, y, r: base.r, hp, full: hp,
    speed: base.speed * (run.twist === "rain" && kind === "null" ? 1.6 : 1) * (1 + Math.min(1.6, difficulty(run) / 420)),
    flash: 0, shielded: 0, dash: random(run) * 2, dx: 0, dy: 0,
  };
  run.enemies.push(enemy);
  return enemy;
}

export function addFarAway(run, kind, distance, draws) {
  const angle = random(draws) * TAU;
  return addEnemy(run, kind, run.x + cos(angle) * distance, run.y + sin(angle) * distance);
}

/** Pretends to be a clean cell until something gets close or hits it. */
export const isHidden = (enemy) => enemy.kind === "mimic" && !enemy.awake;

function wake(run, enemy) {
  enemy.awake = true;
  enemy.wait = 0.4;
  run.events.push({ type: "reveal", x: enemy.x, y: enemy.y });
}

const isClosed = (enemy) => Boolean(enemy.pair && enemy.pair.alive === 2 && enemy.pair.open !== enemy.side);

export function damage(run, enemy, amount = 1 + run.upgrades.dmg) {
  if (enemy.dead) return;
  if (isClosed(enemy)) {
    run.events.push({ type: "blocked", x: enemy.x, y: enemy.y });
    return;
  }
  if (enemy.guard > 0) return;
  const before = enemy.hp;
  enemy.hp -= amount;
  enemy.flash = 0.12;
  if (enemy.lap && getAngrier(run, enemy, before)) return;
  if (enemy.hp > 0) {
    if (isHidden(enemy)) wake(run, enemy);
    if (enemy.kind === "code" && !(enemy.wait > 0)) hop(run, enemy);
    return;
  }
  enemy.dead = true;
  run.cleaned++;
  run.kills[enemy.kind] = (run.kills[enemy.kind] ?? 0) + 1;
  const near = run.combos.truncate ? run.enemies.filter((other) => !other.dead && !isClosed(other) && length(other.x - enemy.x, other.y - enemy.y) < 80 + other.r) : [];
  const { points: base, grown = base } = KINDS[enemy.kind];
  const points = Math.round(base + (grown - base) * (enemy.growth ?? 0)) * (enemy.lap ?? 1) * (run.twist === "outliers" && enemy.kind === "out" ? 2 : 1);
  run.score += points;
  run.events.push({ type: enemy.kind, x: enemy.x, y: enemy.y, points });
  if (run.deal) addToDeal(run, points);
  if (enemy.kind === "dup") for (const side of [-14, 14]) addEnemy(run, "mini", enemy.x + side, enemy.y);
  if (enemy.kind === "zero") run.chests.push({ x: enemy.x, y: enemy.y });
  for (let i = 2 * (enemy.loot ?? 0); i > 0; i--) addCell(run, enemy.x + random(run) * 70 - 35, enemy.y + random(run) * 70 - 35);
  if (enemy.pair) enemy.pair.alive--;
  if (KINDS[enemy.kind].isBoss) {
    if (!enemy.pair?.alive && !run.plan) run.chests.push({ x: enemy.x, y: enemy.y });
    for (let i = 0; i < 12; i++) addCell(run, enemy.x + random(run) * 80 - 40, enemy.y + random(run) * 80 - 40);
  } else if (enemy.kind !== "mini") {
    addCell(run, enemy.x, enemy.y);
    if (run.twist === "double") addCell(run, enemy.x + 18, enemy.y + 6);
  }
  if (enemy.kind === "fork" && !run.plan) run.bomb ??= { left: 0, since: run.time };
  if (!run.combos.truncate) return;
  run.events.push({ type: "burst", x: enemy.x, y: enemy.y, radius: 80 });
  for (const other of near) damage(run, other);
}

/** How many times the points of the transaction count. */
export const timesOf = (deal) => 1 + DEAL.steps.filter((step) => deal.streak >= step).length;
export const holdOf = (deal) => Math.min(DEAL.most, DEAL.hold + DEAL.more * deal.commits);
export const pending = (deal) => deal.pot * timesOf(deal);

function addToDeal(run, points) {
  const before = timesOf(run.deal);
  run.deal.pot += points;
  run.deal.streak++;
  if (timesOf(run.deal) > before) run.events.push({ type: "times", x: run.x, y: run.y, times: timesOf(run.deal) });
}

/** Ends the transaction, and says how much was in it. */
function closeDeal({ deal }) {
  const points = pending(deal);
  deal.pot = deal.streak = 0;
  return points;
}

/** Opens a COMMIT from time to time, away from the robot, and keeps the points when it stays there for a moment. */
function moveDeal(run) {
  const { deal } = run;
  if (!deal.spot) {
    deal.wait -= DT;
    if (deal.wait > 0 || !deal.pot) return;
    const angle = random(drawsFor(run, SPOT, deal.spots++)) * TAU;
    deal.spot = { x: run.x + cos(angle) * DEAL.far, y: run.y + sin(angle) * DEAL.far, left: DEAL.open, held: 0 };
    run.events.push({ type: "spot", x: deal.spot.x, y: deal.spot.y });
    return;
  }
  const { spot } = deal, { x, y } = spot;
  if (deal.pot > 0 && length(x - run.x, y - run.y) < DEAL.radius) {
    const before = spot.held;
    spot.held += DT; // it doesn't close meanwhile
    if (!before || Math.floor(spot.held) > Math.floor(before)) run.events.push({ type: "holding", x, y });
  } else {
    spot.held = deal.pot ? Math.max(0, spot.held - 2 * DT) : 0;
    spot.left -= DT;
  }
  const isKept = spot.held >= holdOf(deal);
  if (isKept) {
    const points = closeDeal(run);
    run.score += points;
    deal.commits++;
    run.events.push({ type: "commit", x, y, points, radius: 120 });
  }
  if (isKept || spot.left <= 0) [deal.spot, deal.wait] = [null, DEAL.gap];
}

/** Disappears and comes back somewhere else around the robot. */
function hop(run, enemy) {
  run.events.push({ type: "hop", x: enemy.x, y: enemy.y });
  const angle = random(run) * TAU;
  enemy.x = run.x + cos(angle) * 190;
  enemy.y = run.y + sin(angle) * 190;
  enemy.wait = 0.5;
}

/** With JOIN, a hit goes on to the closest enemies, one after the other. */
function jump(run, from, met) {
  const reached = [...met];
  for (let i = 0; i < JUMPS; i++) {
    let next = null, nearest = 150;
    for (const enemy of run.enemies) {
      const distance = length(enemy.x - from.x, enemy.y - from.y) - enemy.r;
      if (!enemy.dead && distance < nearest && !isClosed(enemy) && !isHidden(enemy) && !reached.includes(enemy.id)) [nearest, next] = [distance, enemy];
    }
    if (!next) return;
    reached.push(next.id);
    run.events.push({ type: "link", x: from.x, y: from.y, to: { x: next.x, y: next.y } });
    damage(run, next);
    from = next;
  }
}

/** At each part of its health a boss stops taking damage for a moment and calls for help. Says whether it did. */
function getAngrier(run, enemy, before) {
  const { stages } = KINDS[enemy.kind];
  const limit = Math.ceil(enemy.full * (1 - (enemy.anger + 1) / (stages + 1)));
  if (enemy.anger === stages || before <= limit || enemy.hp > limit) return false;
  enemy.hp = limit;
  enemy.anger++;
  enemy.guard = GUARD;
  const [kind, count] = { boss: ["null", 6], loop: ["out", 2], lock: ["dup", 2], fork: ["mini", [0, 2, 4, 8][enemy.anger]], legacy: ["code", 3] }[enemy.kind];
  const total = count + 2 * (enemy.lap - 1);
  for (let i = 0; i < total; i++) {
    const angle = (i * TAU) / total;
    addEnemy(run, kind, enemy.x + cos(angle) * (enemy.r + 24), enemy.y + sin(angle) * (enemy.r + 24));
  }
  run.events.push({ type: "angry", x: enemy.x, y: enemy.y });
  return true;
}

/** How much faster a boss attacks. */
export const fury = (enemy) => 1 + 0.2 * enemy.anger + 0.2 * Math.min(3, enemy.lap - 1);

export const addCell = (run, x, y) => run.cells.push({ x, y, pulled: false });

// One sixtieth of a second. moveX and moveY are whole numbers from -16 to 16.
export function step(run, moveX, moveY) {
  if (run.over || run.won || run.choices) return;
  const last = run.log.at(-1);
  if (last?.length === 3 && last[1] === moveX && last[2] === moveY) last[0]++;
  else run.log.push([1, moveX, moveY]);
  run.ticks++;
  run.time = run.ticks * DT;

  walk(run, moveX / 16, moveY / 16);
  run.plan?.before(run);
  if (run.over) return;
  run.trail.push({ x: run.x, y: run.y });
  if (run.trail.length > BEHIND) run.trail.shift();
  callEnemies(run);
  moveEnemies(run);
  if (run.over) return;
  spreadEnemies(run.enemies);
  spinShields(run);
  useSupers(run);
  shoot(run);
  fallBombs(run);
  if (moveDangers(run)) return;
  run.enemies = run.enemies.filter((enemy) => !enemy.dead);
  collect(run);
  openChests(run);
  if (run.deal) moveDeal(run);
  run.plan?.after(run);
  if (run.over || run.won) return;
  if (run.xp >= run.need && !run.choices) levelUp(run);
}

function walk(run, x, y) {
  const size = length(x, y);
  run.moving = size > 0.1;
  run.safe -= DT;
  if (!run.moving) return;
  const speed = (150 * (run.twist === "slow" ? 0.75 : 1) * run.drag * pace(run.upgrades.speed) * Math.min(1, size)) / size;
  run.x += x * speed * DT;
  run.y += y * speed * DT;
  if (Math.abs(x) > 0.1) run.face = x > 0 ? 1 : -1;
}

function callEnemies(run) {
  if (run.plan) {
    run.plan.call(run);
    return;
  }
  run.untilEnemy -= DT;
  if (run.untilEnemy <= 0) {
    const time = difficulty(run);
    run.untilEnemy = Math.max(0.2, 1.15 - time * 0.0038) * (run.calm > 0 ? 1.6 : 1) * (run.twist === "rain" ? 0.5 : 1);
    const draws = drawsFor(run, ENEMY, run.arrivals++);
    const luck = random(draws);
    let kind = time > KINDS.out.from && luck < 0.2 ? "out" : time > KINDS.dup.from && luck < 0.48 ? "dup" : "null";
    let rare = random(draws);
    for (const late of LATE) {
      if (time <= KINDS[late].from) continue;
      if (rare >= 0 && rare < KINDS[late].share) kind = late;
      rare -= KINDS[late].share;
    }
    if (run.twist === "rain") kind = "null";
    if (run.twist === "outliers" && luck > 0.5) kind = "out";
    for (let i = run.twist === "double" ? 2 : 1; i > 0; i--) {
      if (run.enemies.length < 130) addFarAway(run, kind, 455, draws);
    }
  }
  if (!run.enemies.some((enemy) => enemy.lap)) run.untilBoss -= DT;
  if (run.untilBoss <= 0) {
    run.untilBoss = BEFORE_BOSS[Math.min(run.bosses + 1, BEFORE_BOSS.length - 1)] / (run.twist === "queue" ? 2 : 1);
    run.calm = 25; // fewer enemies while the boss is new
    callBoss(run);
  }
  run.calm -= DT;
}

export function callBoss(run, kind = BOSSES[run.bosses % BOSSES.length]) {
  const lap = Math.floor(run.bosses / BOSSES.length) + 1;
  run.bosses++;
  const angle = random(drawsFor(run, BOSS, run.bosses)) * TAU;
  const x = run.x + cos(angle) * 480, y = run.y + sin(angle) * 480;
  const parts = [addEnemy(run, kind, x, y)];
  if (kind === "lock") {
    parts.push(addEnemy(run, kind, x, y));
    const pair = { x, y, angle, open: 1, untilSwap: 3, alive: 2, tick: 0 };
    parts.forEach((part, i) => Object.assign(part, { pair, side: i ? 1 : -1 }));
  }
  const hp = Math.ceil(bossHealth(run, kind, lap) * (run.plan?.bossHealth ?? 1));
  for (const part of parts) Object.assign(part, { lap, hp, full: hp, anger: 0, guard: 0, wait: 2, angle: angle + TAU / 2, turn: 0 });
  run.events.push({ type: "warning", kind, lap });
}

/** Walks to the robot. Once angry, it also stops, aims and rushes in a straight line. */
function moveTable(run, enemy) {
  if (enemy.anger) enemy.wait -= DT * fury(enemy);
  if (enemy.wait < -0.5) enemy.wait = 3.4;
  const isAiming = enemy.wait >= 0 && enemy.wait < 0.7;
  if (enemy.wait >= 0) {
    const dx = run.x - enemy.x, dy = run.y - enemy.y, distance = length(dx, dy) || 1;
    enemy.dx = dx / distance;
    enemy.dy = dy / distance;
  }
  const speed = enemy.wait < 0 ? 430 : isAiming ? 0 : enemy.speed;
  enemy.x += enemy.dx * speed * DT;
  enemy.y += enemy.dy * speed * DT;
}

export function fire(run, enemy, count, spread) {
  const tx = run.x - enemy.x, ty = run.y - enemy.y, far = length(tx, ty) || 1;
  for (let i = 0; i < count; i++) {
    const turn = spread ? (i - (count - 1) / 2) * spread : (i * TAU) / count;
    const c = cos(turn), s = sin(turn);
    run.bullets.push({ x: enemy.x, y: enemy.y, dx: (tx * c - ty * s) / far, dy: (tx * s + ty * c) / far, left: 3.6 });
  }
  run.events.push({ type: "volley", x: enemy.x, y: enemy.y });
}

/** More bullets as it gets angrier and in each version, always with room to pass between them. */
const extra = (enemy) => enemy.anger + Math.min(3, enemy.lap - 1);

/** Circles around the robot and shoots, one time at it and the next time everywhere. */
function moveLoop(run, enemy) {
  enemy.angle += (enemy.anger % 2 ? -0.75 : 0.75) * fury(enemy) * DT;
  const dx = run.x + cos(enemy.angle) * 215 - enemy.x, dy = run.y + sin(enemy.angle) * 215 - enemy.y;
  const distance = length(dx, dy) || 1, pace = Math.min(enemy.speed * DT, distance);
  enemy.x += (dx / distance) * pace;
  enemy.y += (dy / distance) * pace;
  enemy.wait -= DT;
  if (enemy.wait > 0) return;
  enemy.wait = 2.3 / fury(enemy);
  enemy.turn++;
  if (enemy.turn % 2) fire(run, enemy, 5 + Math.min(4, extra(enemy)), 0.22);
  else fire(run, enemy, 12 + 2 * Math.min(3, extra(enemy)));
}

/** Two padlocks tied by a chain that hurts. Only the open one can be damaged, and the last one starts to shoot. */
function moveLock(run, enemy) {
  const { pair } = enemy;
  if (pair.tick !== run.ticks) {
    pair.tick = run.ticks;
    const dx = run.x - pair.x, dy = run.y - pair.y, distance = length(dx, dy) || 1;
    const speed = enemy.speed * (pair.alive === 1 ? 1.7 : fury(enemy));
    pair.x += (dx / distance) * speed * DT;
    pair.y += (dy / distance) * speed * DT;
    pair.angle += 0.65 * fury(enemy) * DT;
    pair.untilSwap -= DT;
    if (pair.untilSwap <= 0) {
      pair.untilSwap = 3;
      pair.open = -pair.open;
      if (pair.alive === 2) run.events.push({ type: "swap", x: pair.x, y: pair.y });
    }
  }
  const reach = pair.alive === 2 ? 112 : 0;
  const x = pair.x + cos(pair.angle) * reach * enemy.side, y = pair.y + sin(pair.angle) * reach * enemy.side;
  enemy.x += (x - enemy.x) * 0.15;
  enemy.y += (y - enemy.y) * 0.15;
  if (pair.alive === 2) return;
  enemy.wait -= DT;
  if (enemy.wait > 0) return;
  enemy.wait = 2.2 / fury(enemy);
  fire(run, enemy, 8 + 2 * Math.min(3, extra(enemy)));
}

/** Marks the floor before each explosion. */
function moveFork(run, enemy) {
  const dx = run.x - enemy.x, dy = run.y - enemy.y, distance = length(dx, dy) || 1;
  enemy.x += (dx / distance) * enemy.speed * DT;
  enemy.y += (dy / distance) * enemy.speed * DT;
  enemy.wait -= DT;
  if (enemy.wait > 0) return;
  enemy.wait = 2.6 / fury(enemy);
  run.zones.push({ x: run.x, y: run.y, r: 64, left: 1.15 });
  for (let i = 2 + Math.min(4, extra(enemy)); i > 0; i--) {
    const angle = random(run) * TAU, away = 90 + random(run) * 90;
    run.zones.push({ x: run.x + cos(angle) * away, y: run.y + sin(angle) * away, r: 64, left: 1.15 + i * 0.12 });
  }
}

const BOSS_MOVES = { boss: moveTable, loop: moveLoop, lock: moveLock, fork: moveFork };

/** Takes a heart, unless something protects the robot. */
export function hurt(run) {
  if (run.safe > 0 || run.over) return;
  run.safe = 1.2;
  if (run.supers.firewall && run.untilFirewall <= 0) {
    run.untilFirewall = WAITS.firewall[run.supers.firewall];
    run.events.push({ type: "absorbed", x: run.x, y: run.y });
    return;
  }
  run.hearts--;
  run.hits++;
  run.events.push({ type: "hurt", x: run.x, y: run.y });
  if (run.deal) {
    run.deal.lost = closeDeal(run);
    if (run.deal.lost) run.events.push({ type: "undone", x: run.x, y: run.y, points: run.deal.lost });
  }
  if (run.hearts > 0) return;
  if (run.supers.backup) {
    run.supers.backup = 0;
    run.hearts = 3;
    run.safe = 3;
    blast(run, 260);
    run.events.push({ type: "revive", x: run.x, y: run.y });
  } else run.over = true;
}

/** Wipes out what is near, or only hurts it when there is an `amount`. */
export function blast(run, radius, amount = 0) {
  run.events.push({ type: "wave", x: run.x, y: run.y, radius });
  run.bullets = run.bullets.filter((bullet) => length(bullet.x - run.x, bullet.y - run.y) > radius);
  for (const enemy of [...run.enemies]) {
    if (length(enemy.x - run.x, enemy.y - run.y) > radius + enemy.r) continue;
    damage(run, enemy, amount || (KINDS[enemy.kind].isBoss ? 5 * (1 + run.upgrades.dmg) : enemy.hp));
  }
}

function useSupers(run) {
  const { collector, turbo, replica } = run.supers;
  run.untilFirewall -= DT;
  run.turbo -= DT;
  if (collector) {
    run.untilBlast -= DT;
    if (run.untilBlast <= 0) {
      run.untilBlast = WAITS.collector[collector];
      blast(run, 180);
    }
  }
  if (turbo) {
    run.untilTurbo -= DT;
    if (run.untilTurbo <= 0) {
      run.untilTurbo = WAITS.turbo[turbo];
      run.turbo = TURBO_TIME;
      run.events.push({ type: "turbo", x: run.x, y: run.y });
    }
  }
  while (run.replicas.length < replica) run.replicas.push({ x: run.x, y: run.y });
  run.replicas.forEach((other, i) => {
    other.x += (run.x + (i ? 46 : -46) - other.x) * 0.09;
    other.y += (run.y + 16 - other.y) * 0.09;
  });
}

/** Throws the bomb at a place given from the robot, in whole numbers. Says whether it could. */
export function throwBomb(run, dx, dy) {
  if (run.over || run.choices || !run.bomb || run.bomb.left > 0) return false;
  if (Math.abs(dx) > BOMB.reach || Math.abs(dy) > BOMB.reach) return false;
  run.bomb.left = BOMB.wait;
  run.drops.push({ x: run.x + dx, y: run.y + dy, left: BOMB.fuse });
  run.events.push({ type: "thrownbomb", x: run.x, y: run.y });
  run.log.push([dx, dy]);
  return true;
}

function fallBombs(run) {
  if (run.bomb?.left > 0) {
    run.bomb.left -= DT;
    if (run.bomb.left <= 0) run.events.push({ type: "loaded" });
  }
  for (const drop of run.drops) {
    drop.left -= DT;
    if (drop.left > 0) continue;
    const { x, y } = drop, isNear = (one, size = 0) => length(one.x - x, one.y - y) < BOMB.radius + size;
    run.holes.push({ x, y });
    run.events.push({ type: "drop", x, y, radius: BOMB.radius });
    run.bullets = run.bullets.filter((bullet) => !isNear(bullet));
    // the copies that a duplicate leaves are at the end of the same list, so they go too
    for (const enemy of run.enemies) {
      if (isNear(enemy, enemy.r)) damage(run, enemy, KINDS[enemy.kind].isBoss ? Math.ceil(enemy.full * BOMB.bossShare) : enemy.hp);
    }
  }
  run.drops = run.drops.filter((drop) => drop.left > 0);
}

/** Bullets, explosions and the chain. Says whether the run ended. */
function moveDangers(run) {
  for (const bullet of run.bullets) {
    bullet.x += bullet.dx * 135 * DT;
    bullet.y += bullet.dy * 135 * DT;
    bullet.left -= DT;
    if (run.safe <= 0 && length(bullet.x - run.x, bullet.y - run.y) < 17) {
      bullet.left = 0;
      hurt(run);
    }
  }
  run.bullets = run.bullets.filter((bullet) => bullet.left > 0);
  for (const zone of run.zones) {
    zone.left -= DT;
    if (zone.left > 0) continue;
    run.events.push({ type: "explosion", x: zone.x, y: zone.y, radius: zone.r });
    if (length(zone.x - run.x, zone.y - run.y) < zone.r + 6) hurt(run);
  }
  run.zones = run.zones.filter((zone) => zone.left > 0);
  for (const [a, b] of chains(run)) {
    const dx = b.x - a.x, dy = b.y - a.y, size = dx * dx + dy * dy || 1;
    const along = Math.max(0, Math.min(1, ((run.x - a.x) * dx + (run.y - a.y) * dy) / size));
    if (length(a.x + dx * along - run.x, a.y + dy * along - run.y) < 16) hurt(run);
  }
  return run.over;
}

/** The two ends of each chain still whole. */
export function chains(run) {
  const locks = run.enemies.filter((enemy) => enemy.pair?.alive === 2 && !enemy.dead);
  return locks.filter((lock) => lock.side < 0).map((lock) => [lock, locks.find((other) => other.pair === lock.pair && other.side > 0)]).filter(([, b]) => b);
}

function openChests(run) {
  const chest = run.chests.find((one) => length(one.x - run.x, one.y - run.y) < 36);
  if (!chest || run.choices) return;
  run.chests = run.chests.filter((one) => one !== chest);
  run.score += 100;
  run.events.push({ type: "chest", x: chest.x, y: chest.y });
  const choices = superChoices(run);
  if (choices.length) run.choices = choices;
  else {
    run.hearts = HEARTS;
    run.score += 500;
  }
}

function pickThree(draws, open) {
  const choices = [];
  while (choices.length < 3 && open.length) choices.push(open.splice(Math.floor(random(draws) * open.length), 1)[0]);
  return choices;
}

/** Goes to where the robot was two seconds ago, and expires: left behind, it would take the place of the others. */
function moveCache(run, enemy) {
  enemy.left = (enemy.left ?? 20) - DT;
  if (enemy.left <= 0) enemy.dead = true;
  const [past] = run.trail, dx = past.x - enemy.x, dy = past.y - enemy.y, distance = length(dx, dy);
  if (distance < 4) return;
  enemy.x += (dx / distance) * enemy.speed * DT;
  enemy.y += (dy / distance) * enemy.speed * DT;
}

/** Usually after the robot, or after its `prey` in some stages of the campaign. */
function chase(run, enemy, speed) {
  const { x, y } = enemy.prey ?? run;
  const dx = x - enemy.x, dy = y - enemy.y, distance = length(dx, dy) || 1;
  enemy.x += (dx / distance) * speed * DT;
  enemy.y += (dy / distance) * speed * DT;
}

function moveCode(run, enemy) {
  enemy.wait = (enemy.wait ?? 0) - DT;
  if (enemy.wait <= 0) chase(run, enemy, enemy.speed);
}

/** Grows for ten seconds: bigger, slower, tougher and worth more. */
function moveLeak(run, enemy) {
  enemy.start ??= enemy.full;
  enemy.growth ??= 0;
  if (enemy.growth < 1) {
    enemy.growth = Math.min(1, enemy.growth + DT / 10);
    enemy.r = KINDS.leak.r + 24 * enemy.growth;
    enemy.hp += enemy.start * 3 * (DT / 10);
    enemy.full += enemy.start * 3 * (DT / 10);
  }
  chase(run, enemy, enemy.speed * (1 - 0.45 * enemy.growth));
}

/** Takes the clean cells and runs away with them, without attacking. */
function moveThief(run, enemy) {
  enemy.loot ??= 0;
  enemy.stay = (enemy.stay ?? 14) - DT;
  const away = length(run.x - enemy.x, run.y - enemy.y);
  if (enemy.loot >= FULL || enemy.stay <= 0) {
    chase(run, enemy, -enemy.speed);
    if (away > 560) enemy.dead = true;
    return;
  }
  let next = null, nearest = 600;
  for (const cell of run.cells) {
    const distance = length(cell.x - enemy.x, cell.y - enemy.y);
    if (!cell.pulled && distance < nearest) [nearest, next] = [distance, cell];
  }
  if (!next) {
    if (away > 170) chase(run, enemy, enemy.speed);
    return;
  }
  enemy.x += ((next.x - enemy.x) / (nearest || 1)) * enemy.speed * DT;
  enemy.y += ((next.y - enemy.y) / (nearest || 1)) * enemy.speed * DT;
  if (nearest > 9) return;
  run.cells = run.cells.filter((cell) => cell !== next);
  enemy.loot++;
}

/** Waits in disguise, then jumps on the robot until it touches it, and breaks. */
function moveMimic(run, enemy) {
  if (!enemy.awake) {
    if (length(run.x - enemy.x, run.y - enemy.y) < 95) wake(run, enemy);
    return;
  }
  enemy.wait -= DT;
  if (enemy.wait < -1.6) enemy.wait = 0.4;
  if (enemy.wait <= 0) chase(run, enemy, enemy.wait > -0.45 ? 250 : enemy.speed);
}

/** Crosses the field once in zigzag, leaving sparks that hurt. */
function moveZero(run, enemy) {
  if (enemy.left === undefined) {
    const dx = run.x - enemy.x, dy = run.y - enemy.y, distance = length(dx, dy) || 1;
    Object.assign(enemy, { dx: dx / distance, dy: dy / distance, left: 7.5, wait: 0 });
    run.events.push({ type: "rare", kind: "zero" });
  }
  const side = cos((7.5 - enemy.left) * 4) * 210;
  enemy.x += (enemy.dx * 125 - enemy.dy * side) * DT;
  enemy.y += (enemy.dy * 125 + enemy.dx * side) * DT;
  enemy.left -= DT;
  enemy.wait -= DT;
  if (enemy.wait <= 0) {
    enemy.wait = 0.2;
    run.bullets.push({ x: enemy.x, y: enemy.y, dx: 0, dy: 0, left: 1.5, isSpark: true });
  }
  if (enemy.left <= 0) enemy.dead = true;
}

const LATE_MOVES = { cache: moveCache, code: moveCode, leak: moveLeak, thief: moveThief, mimic: moveMimic, zero: moveZero };

function moveEnemies(run) {
  for (const enemy of run.enemies) {
    const dx = run.x - enemy.x, dy = run.y - enemy.y;
    const distance = length(dx, dy) || 1;
    let speed = enemy.speed;
    enemy.flash -= DT;
    enemy.shielded -= DT;
    if (enemy.guard > 0) enemy.guard -= DT;
    const moveBoss = BOSS_MOVES[enemy.kind] ?? (KINDS[enemy.kind].isBoss && run.plan?.moveBoss);
    if (moveBoss) {
      moveBoss(run, enemy);
      if (distance < enemy.r + 11) hurt(run);
      if (run.over) return;
      continue;
    }
    if (enemy.kind === "out") {
      // walks, stops for a moment, then rushes in a straight line
      enemy.dash -= DT;
      if (enemy.dash < -0.55) enemy.dash = 1.9;
      speed *= enemy.dash < 0 ? 4 : enemy.dash < 0.35 ? 0 : 0.8;
    }
    if (LATE_MOVES[enemy.kind]) LATE_MOVES[enemy.kind](run, enemy);
    else {
      if (enemy.kind !== "out" || enemy.dash >= 0) {
        const { x, y } = enemy.prey ?? run, far = length(x - enemy.x, y - enemy.y) || 1;
        enemy.dx = (x - enemy.x) / far;
        enemy.dy = (y - enemy.y) / far;
      }
      enemy.x += enemy.dx * speed * DT;
      enemy.y += enemy.dy * speed * DT;
    }
    if (distance > 800) {
      const angle = random(run) * TAU;
      enemy.x = run.x + cos(angle) * 455;
      enemy.y = run.y + sin(angle) * 455;
    } else if (distance < enemy.r + 11 && enemy.kind !== "thief" && !isHidden(enemy)) {
      if (enemy.kind === "mimic") {
        enemy.dead = true; // without points: it wasn't cleaned
        run.events.push({ type: "mimic", x: enemy.x, y: enemy.y });
      }
      hurt(run);
      if (run.over) return;
    }
  }
}

function spreadEnemies(enemies) {
  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i], b = enemies[j];
      if (isHidden(a) || isHidden(b)) continue; // a cell that moves would give it away
      const dx = b.x - a.x, dy = b.y - a.y, room = (a.r + b.r) * 0.85;
      if (dx > room || dx < -room || dy > room || dy < -room) continue;
      const distance = length(dx, dy) || 1;
      if (distance >= room) continue;
      const push = ((room - distance) / distance) * 0.25;
      const share = KINDS[a.kind].isBoss ? 0 : KINDS[b.kind].isBoss ? 1 : 0.5;
      a.x -= dx * push * share;
      a.y -= dy * push * share;
      b.x += dx * push * (1 - share);
      b.y += dy * push * (1 - share);
    }
  }
}

export function shields(run) {
  const count = run.upgrades.orbit;
  return Array.from({ length: count }, (_, i) => {
    const angle = run.time * 3 + (i * TAU) / count;
    return { x: run.x + cos(angle) * 66, y: run.y + sin(angle) * 66 };
  });
}

function spinShields(run) {
  for (const shield of shields(run)) {
    for (const enemy of run.enemies) {
      if (enemy.dead || enemy.shielded > 0 || length(enemy.x - shield.x, enemy.y - shield.y) >= enemy.r + 11) continue;
      enemy.shielded = 0.4;
      damage(run, enemy);
    }
  }
}

function nearestTo(run, { x, y }, except = null) {
  let target = null, nearest = 330;
  for (const enemy of run.enemies) {
    const distance = length(enemy.x - x, enemy.y - y) - enemy.r;
    if (enemy !== except && !enemy.dead && distance < nearest && !isClosed(enemy) && !isHidden(enemy)) [nearest, target] = [distance, enemy];
  }
  return target;
}

function shoot(run) {
  const { rate, multi, pierce } = run.upgrades;
  run.untilShot -= DT;
  if (run.untilShot <= 0) {
    const target = nearestTo(run, run);
    if (target) {
      run.untilShot = cooldown(rate) * (run.turbo > 0 ? 0.5 : 1) * (run.twist === "slow" ? 0.6 : 1);
      run.events.push({ type: "shot" });
      const targets = [target, run.combos.parallel && nearestTo(run, run, target)].filter(Boolean);
      for (const { x, y } of targets) {
        const dx = x - run.x, dy = y - run.y, distance = length(dx, dy) || 1;
        for (let i = 0; i <= multi; i++) {
          const turn = (i - multi / 2) * 0.17, c = cos(turn), s = sin(turn);
          run.shots.push({
            x: run.x, y: run.y, left: 0.85, hits: 1 + pierce, met: [],
            dx: (dx * c - dy * s) / distance, dy: (dx * s + dy * c) / distance,
          });
        }
      }
      for (const { x, y } of run.replicas) {
        const other = nearestTo(run, { x, y });
        if (!other) continue;
        const ox = other.x - x, oy = other.y - y, far = length(ox, oy) || 1;
        run.shots.push({ x, y, left: 0.85, hits: 1 + pierce, met: [], dx: ox / far, dy: oy / far });
      }
    }
  }
  for (const shot of run.shots) {
    shot.x += shot.dx * 430 * DT;
    shot.y += shot.dy * 430 * DT;
    shot.left -= DT;
    for (const enemy of run.enemies) {
      if (shot.hits <= 0) break;
      if (enemy.dead || length(enemy.x - shot.x, enemy.y - shot.y) >= enemy.r + 6 || shot.met.includes(enemy.id)) continue;
      shot.met.push(enemy.id);
      shot.hits--;
      damage(run, enemy);
      if (run.combos.join) jump(run, enemy, shot.met);
    }
  }
  run.shots = run.shots.filter((shot) => shot.left > 0 && shot.hits > 0);
}

function collect(run) {
  for (const cell of run.cells) {
    const dx = run.x - cell.x, dy = run.y - cell.y, distance = length(dx, dy) || 1;
    if (distance < reach(run.upgrades.magnet)) cell.pulled = true;
    if (!cell.pulled) continue;
    cell.x += (dx / distance) * 380 * DT;
    cell.y += (dy / distance) * 380 * DT;
    if (distance < 14) {
      cell.taken = true;
      run.xp++;
      run.picked++;
      run.charge += run.combos.vacuum;
      run.score += 2;
      run.events.push({ type: "cell" });
    }
  }
  run.cells = run.cells.filter((cell) => !cell.taken).slice(-160);
  if (run.charge < CHARGE) return;
  run.charge = 0;
  blast(run, 210, 5 * (1 + run.upgrades.dmg));
}

const readyCombos = (run) => Object.keys(COMBOS).filter((id) => !run.combos[id] && COMBOS[id].of.every((one) => run.upgrades[one] === UPGRADES[one].max));

function levelUp(run) {
  run.xp -= run.need;
  run.level++;
  run.need = run.plan ? 1 + run.level : 3 + Math.floor(run.level * 1.7); // stages are short
  run.events.push({ type: "level", x: run.x, y: run.y });
  const open = Object.keys(UPGRADES).filter((id) => run.upgrades[id] < UPGRADES[id].max);
  if (run.hearts < HEARTS - 1) open.push("heal");
  // a combination that is ready always comes first
  const choices = [...readyCombos(run).slice(0, 1), ...pickThree(drawsFor(run, LEVEL, run.level), open)].slice(0, 3);
  if (choices.length) run.choices = choices;
}

export function choose(run, index) {
  const id = run.choices?.[index];
  if (!id) return false;
  if (id === "heal") run.hearts = Math.min(HEARTS, run.hearts + 2);
  else if (id in SUPERS) run.supers[id]++;
  else if (id in COMBOS) run.combos[id] = 1;
  else run.upgrades[id]++;
  run.log.push([index]);
  run.choices = null;
  run.safe = Math.max(run.safe, 0.8);
  return true;
}

// Plays a recorded run again, from the start or from `run`, a stage of the campaign that has just begun.
export function replay(seed, log, twist, run = newRun(seed, twist)) {
  for (const [first, x, y] of log) {
    if (x === undefined) choose(run, first);
    else if (y === undefined) throwBomb(run, first, x);
    else for (let i = 0; i < first && !run.over; i++) step(run, x, y);
    run.events = [];
  }
  return run;
}

// A simple player that keeps away from enemies: the scene behind the title, and the tests.
export function autopilot(run) {
  let x = 0, y = 0, cell = null, nearest = 260;
  for (const enemy of run.enemies) {
    const dx = run.x - enemy.x, dy = run.y - enemy.y;
    const distance = Math.max(8, length(dx, dy) - enemy.r);
    if (distance < 170) {
      x += (dx / distance / distance) * 90;
      y += (dy / distance / distance) * 90;
    }
  }
  for (const { x: bx, y: by } of run.bullets) {
    const dx = run.x - bx, dy = run.y - by, distance = Math.max(8, length(dx, dy));
    if (distance < 80) {
      x += (dx / distance / distance) * 60;
      y += (dy / distance / distance) * 60;
    }
  }
  for (const zone of run.zones) {
    const dx = run.x - zone.x + 0.1, dy = run.y - zone.y, distance = length(dx, dy) || 1;
    if (distance < zone.r + 20) {
      x += (dx / distance) * 2.5;
      y += (dy / distance) * 2.5;
    }
  }
  if (run.chests.length) {
    const [chest] = run.chests, distance = length(chest.x - run.x, chest.y - run.y) || 1;
    x += ((chest.x - run.x) / distance) * 1.2;
    y += ((chest.y - run.y) / distance) * 1.2;
  }
  for (const other of run.cells) {
    const distance = length(other.x - run.x, other.y - run.y);
    if (distance < nearest) [nearest, cell] = [distance, other];
  }
  if (cell) {
    x += ((cell.x - run.x) / nearest) * 0.8;
    y += ((cell.y - run.y) / nearest) * 0.8;
  }
  const size = length(x, y);
  return size > 0.15 ? [Math.round((x / size) * 16), Math.round((y / size) * 16)] : [0, 0];
}

// The whole game without a screen: a seed plus the player's inputs always give the same run.
// Sine and powers are written here because browsers may round Math.sin and Math.pow differently,
// and the server must be able to repeat a run to check its score.

export const HEARTS = 5;
const DT = 1 / 60;
const TAU = 6.283185307179586;

export const KINDS = {
  null: { r: 15, hp: 1, speed: 58, points: 10 },
  dup: { r: 17, hp: 2, speed: 52, points: 15 },
  mini: { r: 10, hp: 1, speed: 86, points: 5 },
  out: { r: 13, hp: 2, speed: 64, points: 25 },
  boss: { r: 42, hp: 24, speed: 44, points: 300, isBoss: true },
  loop: { r: 34, hp: 26, speed: 190, points: 600, isBoss: true },
  lock: { r: 27, hp: 17, speed: 46, points: 400, isBoss: true },
  fork: { r: 40, hp: 30, speed: 52, points: 1000, isBoss: true },
};

// They come in this order, one every 75 seconds, and then start again with more health.
export const BOSSES = [["boss", "Corrupted Table"], ["loop", "Infinite Loop"], ["lock", "Deadlock"], ["fork", "Fork Bomb"]];
const BETWEEN_BOSSES = 75;

const cooldown = (level) => 0.46 * power(0.86, level);
const pace = (level) => 1 + 0.1 * level;
const reach = (level) => 62 + 38 * level;

// `value` is what the player reads on the upgrade cards and on the pause screen.
export const UPGRADES = {
  rate: { name: "FAST QUERY", text: "Shoot faster", max: 6, value: (n) => `${(1 / cooldown(n)).toFixed(1)} shots/s` },
  multi: { name: "UNION", text: "More shots at once", max: 4, value: (n) => `${n + 1} at once` },
  pierce: { name: "CASCADE", text: "Shots go through enemies", max: 4, value: (n) => `hits ${n + 1}` },
  dmg: { name: "DELETE", text: "Stronger shots", max: 8, value: (n) => `${n + 1} damage` },
  speed: { name: "INDEX", text: "Move faster", max: 5, value: (n) => `${Math.round(pace(n) * 100)}% speed` },
  orbit: { name: "TRIGGER", text: "Spinning shields", max: 5, value: (n) => (n === 1 ? "1 shield" : `${n} shields`) },
  magnet: { name: "FETCH", text: "Collect from farther away", max: 4, value: (n) => `${Math.round((reach(n) / 62) * 100)}% reach` },
};

const WAITS = { collector: [0, 14, 11, 8], firewall: [0, 22, 16, 11], turbo: [0, 18, 14, 10] };
const TURBO_TIME = 5;

// What the chest of a boss offers.
export const SUPERS = {
  replica: { name: "REPLICA", text: "Another robot shoots with you", max: 2, value: (n) => (n === 1 ? "1 robot" : `${n} robots`) },
  collector: { name: "GARBAGE COLLECTOR", text: "A blast wipes out what is near you", max: 3, value: (n) => (n ? `every ${WAITS.collector[n]} s` : "none") },
  firewall: { name: "FIREWALL", text: "Blocks a hit, then charges again", max: 3, value: (n) => (n ? `charges in ${WAITS.firewall[n]} s` : "none") },
  turbo: { name: "OVERCLOCK", text: `${TURBO_TIME} seconds of double fire`, max: 3, value: (n) => (n ? `every ${WAITS.turbo[n]} s` : "none") },
  backup: { name: "BACKUP", text: "Brings you back once, with 3 hearts", max: 1, value: (n) => (n ? "ready" : "none") },
};

function power(base, times) {
  let result = 1;
  for (let i = 0; i < times; i++) result *= base;
  return result;
}

function sin(angle) {
  let a = angle - Math.floor(angle / TAU) * TAU;
  if (a > TAU / 2) a -= TAU;
  if (a > TAU / 4) a = TAU / 2 - a;
  if (a < -TAU / 4) a = -TAU / 2 - a;
  const s = a * a;
  return a * (1 - (s / 6) * (1 - (s / 20) * (1 - (s / 42) * (1 - (s / 72) * (1 - s / 110)))));
}
const cos = (angle) => sin(angle + TAU / 4);
const length = (x, y) => Math.sqrt(x * x + y * y);

function doubling(x) {
  const whole = Math.floor(x);
  const part = (x - whole) * 0.6931471805599453;
  return power(2, whole) * (1 + part * (1 + (part / 2) * (1 + (part / 3) * (1 + (part / 4) * (1 + part / 5)))));
}

function random(run) {
  run.dice = (run.dice + 0x6d2b79f5) >>> 0;
  let t = Math.imul(run.dice ^ (run.dice >>> 15), run.dice | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newRun(seed) {
  return {
    seed, dice: seed >>> 0, log: [], events: [],
    ticks: 0, time: 0, score: 0, cleaned: 0, over: false,
    x: 0, y: 0, face: 1, moving: false, hearts: HEARTS, safe: 0,
    level: 1, xp: 0, need: 4, choices: null,
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map((id) => [id, 0])),
    enemies: [], shots: [], cells: [], nextId: 1,
    untilShot: 0.4, untilEnemy: 0.5, untilBoss: BETWEEN_BOSSES,
    bosses: 0, calm: 0, bullets: [], zones: [], chests: [], replicas: [],
    supers: Object.fromEntries(Object.keys(SUPERS).map((id) => [id, 0])),
    untilBlast: 0, untilFirewall: 0, untilTurbo: 0, turbo: 0,
  };
}

// Enemies double their health every 75 seconds after the third minute, and bosses every 150, so every run ends.
const toughness = (time, isBoss) =>
  (1 + (time / 100) * Math.sqrt(time / 100)) * doubling(Math.max(0, time - 180) / (isBoss ? 150 : 75));

function addEnemy(run, kind, x, y) {
  const base = KINDS[kind];
  const hp = Math.ceil(base.hp * toughness(run.time, base.isBoss));
  const enemy = {
    id: run.nextId++, kind, x, y, r: base.r, hp, full: hp,
    speed: base.speed * (1 + Math.min(1.6, run.time / 420)),
    flash: 0, shielded: 0, dash: random(run) * 2, dx: 0, dy: 0,
  };
  run.enemies.push(enemy);
  return enemy;
}

function addFarAway(run, kind, distance) {
  const angle = random(run) * TAU;
  addEnemy(run, kind, run.x + cos(angle) * distance, run.y + sin(angle) * distance);
}

const isClosed = (enemy) => Boolean(enemy.pair && enemy.pair.alive === 2 && enemy.pair.open !== enemy.side);

function damage(run, enemy, amount = 1 + run.upgrades.dmg) {
  if (enemy.dead) return;
  if (isClosed(enemy)) {
    run.events.push({ type: "blocked", x: enemy.x, y: enemy.y });
    return;
  }
  enemy.hp -= amount;
  enemy.flash = 0.12;
  if (enemy.hp > 0) return;
  enemy.dead = true;
  run.cleaned++;
  run.score += KINDS[enemy.kind].points;
  run.events.push({ type: enemy.kind, x: enemy.x, y: enemy.y });
  if (enemy.kind === "dup") for (const side of [-14, 14]) addEnemy(run, "mini", enemy.x + side, enemy.y);
  if (enemy.pair) enemy.pair.alive--;
  if (KINDS[enemy.kind].isBoss) {
    if (!enemy.pair?.alive) run.chests.push({ x: enemy.x, y: enemy.y });
    for (let i = 0; i < 12; i++) addCell(run, enemy.x + random(run) * 80 - 40, enemy.y + random(run) * 80 - 40);
  } else if (enemy.kind !== "mini") addCell(run, enemy.x, enemy.y);
}

const addCell = (run, x, y) => run.cells.push({ x, y, pulled: false });

// One sixtieth of a second. moveX and moveY are whole numbers from -16 to 16.
export function step(run, moveX, moveY) {
  if (run.over || run.choices) return;
  const last = run.log.at(-1);
  if (last?.length === 3 && last[1] === moveX && last[2] === moveY) last[0]++;
  else run.log.push([1, moveX, moveY]);
  run.ticks++;
  run.time = run.ticks * DT;

  walk(run, moveX / 16, moveY / 16);
  callEnemies(run);
  moveEnemies(run);
  if (run.over) return;
  spreadEnemies(run.enemies);
  spinShields(run);
  useSupers(run);
  shoot(run);
  if (moveDangers(run)) return;
  run.enemies = run.enemies.filter((enemy) => !enemy.dead);
  collect(run);
  openChests(run);
  if (run.xp >= run.need && !run.choices) levelUp(run);
}

function walk(run, x, y) {
  const size = length(x, y);
  run.moving = size > 0.1;
  run.safe -= DT;
  if (!run.moving) return;
  const speed = (150 * pace(run.upgrades.speed) * Math.min(1, size)) / size;
  run.x += x * speed * DT;
  run.y += y * speed * DT;
  if (Math.abs(x) > 0.1) run.face = x > 0 ? 1 : -1;
}

function callEnemies(run) {
  run.untilEnemy -= DT;
  if (run.untilEnemy <= 0) {
    run.untilEnemy = Math.max(0.2, 1.15 - run.time * 0.0038) * (run.calm > 0 ? 1.6 : 1);
    const luck = random(run);
    const kind = run.time > 45 && luck < 0.2 ? "out" : run.time > 20 && luck < 0.48 ? "dup" : "null";
    if (run.enemies.length < 130) addFarAway(run, kind, 455);
  }
  run.untilBoss -= DT;
  if (run.untilBoss <= 0) {
    run.untilBoss = BETWEEN_BOSSES;
    run.calm = 25; // fewer enemies while the boss is new
    callBoss(run);
  }
  run.calm -= DT;
}

function callBoss(run) {
  const [kind, name] = BOSSES[run.bosses % BOSSES.length];
  const lap = Math.floor(run.bosses / BOSSES.length) + 1;
  run.bosses++;
  const title = lap > 1 ? `${name} v${lap}` : name;
  const angle = random(run) * TAU;
  const x = run.x + cos(angle) * 480, y = run.y + sin(angle) * 480;
  const parts = [addEnemy(run, kind, x, y)];
  if (kind === "lock") {
    parts.push(addEnemy(run, kind, x, y));
    const pair = { x, y, angle, open: 1, untilSwap: 3, alive: 2, tick: 0 };
    parts.forEach((part, i) => Object.assign(part, { pair, side: i ? 1 : -1 }));
  }
  for (const part of parts) Object.assign(part, { title, wait: 2, angle: angle + TAU / 2, turn: 0, waves: 0 });
  run.events.push({ type: "warning", text: title });
}

/** Circles around the robot and shoots, one time at it and the next time everywhere. */
function moveLoop(run, enemy) {
  enemy.angle += 0.75 * DT;
  const dx = run.x + cos(enemy.angle) * 215 - enemy.x, dy = run.y + sin(enemy.angle) * 215 - enemy.y;
  const distance = length(dx, dy) || 1, pace = Math.min(enemy.speed * DT, distance);
  enemy.x += (dx / distance) * pace;
  enemy.y += (dy / distance) * pace;
  enemy.wait -= DT;
  if (enemy.wait > 0) return;
  enemy.wait = 2.3;
  enemy.turn++;
  const tx = run.x - enemy.x, ty = run.y - enemy.y, far = length(tx, ty) || 1;
  const count = enemy.turn % 2 ? 5 : 12;
  for (let i = 0; i < count; i++) {
    const turn = enemy.turn % 2 ? (i - 2) * 0.22 : (i * TAU) / count;
    const c = cos(turn), s = sin(turn);
    run.bullets.push({ x: enemy.x, y: enemy.y, dx: (tx * c - ty * s) / far, dy: (tx * s + ty * c) / far, left: 3.6 });
  }
  run.events.push({ type: "volley", x: enemy.x, y: enemy.y });
}

/** Two padlocks tied by a chain that hurts. Only the open one can be damaged. */
function moveLock(run, enemy) {
  const { pair } = enemy;
  if (pair.tick !== run.ticks) {
    pair.tick = run.ticks;
    const dx = run.x - pair.x, dy = run.y - pair.y, distance = length(dx, dy) || 1;
    const speed = enemy.speed * (pair.alive === 1 ? 1.7 : 1);
    pair.x += (dx / distance) * speed * DT;
    pair.y += (dy / distance) * speed * DT;
    pair.angle += 0.65 * DT;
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
}

/** Marks the floor before each explosion, and lets out more and more copies as it is damaged. */
function moveFork(run, enemy) {
  const dx = run.x - enemy.x, dy = run.y - enemy.y, distance = length(dx, dy) || 1;
  enemy.x += (dx / distance) * enemy.speed * DT;
  enemy.y += (dy / distance) * enemy.speed * DT;
  if (enemy.waves < 3 && enemy.hp < enemy.full * (0.75 - enemy.waves * 0.25)) {
    enemy.waves++;
    const count = [0, 2, 4, 8][enemy.waves];
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count;
      addEnemy(run, "mini", enemy.x + cos(angle) * 60, enemy.y + sin(angle) * 60);
    }
  }
  enemy.wait -= DT;
  if (enemy.wait > 0) return;
  enemy.wait = 2.6;
  run.zones.push({ x: run.x, y: run.y, r: 64, left: 1.15 });
  for (let i = enemy.hp < enemy.full / 2 ? 4 : 2; i > 0; i--) {
    const angle = random(run) * TAU, away = 90 + random(run) * 90;
    run.zones.push({ x: run.x + cos(angle) * away, y: run.y + sin(angle) * away, r: 64, left: 1.15 + i * 0.12 });
  }
}

const BOSS_MOVES = { loop: moveLoop, lock: moveLock, fork: moveFork };

/** Takes a heart, unless something protects the robot. */
function hurt(run) {
  if (run.safe > 0 || run.over) return;
  run.safe = 1.2;
  if (run.supers.firewall && run.untilFirewall <= 0) {
    run.untilFirewall = WAITS.firewall[run.supers.firewall];
    run.events.push({ type: "absorbed", x: run.x, y: run.y });
    return;
  }
  run.hearts--;
  run.events.push({ type: "hurt", x: run.x, y: run.y });
  if (run.hearts > 0) return;
  if (run.supers.backup) {
    run.supers.backup = 0;
    run.hearts = 3;
    run.safe = 3;
    blast(run, 260);
    run.events.push({ type: "revive", x: run.x, y: run.y });
  } else run.over = true;
}

function blast(run, radius) {
  run.events.push({ type: "wave", x: run.x, y: run.y, radius });
  run.bullets = run.bullets.filter((bullet) => length(bullet.x - run.x, bullet.y - run.y) > radius);
  for (const enemy of [...run.enemies]) {
    if (length(enemy.x - run.x, enemy.y - run.y) > radius + enemy.r) continue;
    damage(run, enemy, KINDS[enemy.kind].isBoss ? 5 * (1 + run.upgrades.dmg) : enemy.hp);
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
  const choices = pickThree(run, Object.keys(SUPERS).filter((id) => run.supers[id] < SUPERS[id].max));
  if (choices.length) run.choices = choices;
  else {
    run.hearts = HEARTS;
    run.score += 500;
  }
}

function pickThree(run, open) {
  const choices = [];
  while (choices.length < 3 && open.length) choices.push(open.splice(Math.floor(random(run) * open.length), 1)[0]);
  return choices;
}

function moveEnemies(run) {
  for (const enemy of run.enemies) {
    const dx = run.x - enemy.x, dy = run.y - enemy.y;
    const distance = length(dx, dy) || 1;
    let speed = enemy.speed;
    enemy.flash -= DT;
    enemy.shielded -= DT;
    if (BOSS_MOVES[enemy.kind]) {
      BOSS_MOVES[enemy.kind](run, enemy);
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
    if (enemy.kind !== "out" || enemy.dash >= 0) {
      enemy.dx = dx / distance;
      enemy.dy = dy / distance;
    }
    enemy.x += enemy.dx * speed * DT;
    enemy.y += enemy.dy * speed * DT;
    if (distance > 800) {
      const angle = random(run) * TAU;
      enemy.x = run.x + cos(angle) * 455;
      enemy.y = run.y + sin(angle) * 455;
    } else if (distance < enemy.r + 11) {
      hurt(run);
      if (run.over) return;
    }
  }
}

function spreadEnemies(enemies) {
  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i], b = enemies[j];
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

function nearestTo(run, { x, y }) {
  let target = null, nearest = 330;
  for (const enemy of run.enemies) {
    const distance = length(enemy.x - x, enemy.y - y) - enemy.r;
    if (!enemy.dead && distance < nearest && !isClosed(enemy)) [nearest, target] = [distance, enemy];
  }
  return target;
}

function shoot(run) {
  const { rate, multi, pierce } = run.upgrades;
  run.untilShot -= DT;
  if (run.untilShot <= 0) {
    const target = nearestTo(run, run);
    if (target) {
      run.untilShot = cooldown(rate) * (run.turbo > 0 ? 0.5 : 1);
      run.events.push({ type: "shot" });
      const dx = target.x - run.x, dy = target.y - run.y, distance = length(dx, dy) || 1;
      for (let i = 0; i <= multi; i++) {
        const turn = (i - multi / 2) * 0.17, c = cos(turn), s = sin(turn);
        run.shots.push({
          x: run.x, y: run.y, left: 0.85, hits: 1 + pierce, met: [],
          dx: (dx * c - dy * s) / distance, dy: (dx * s + dy * c) / distance,
        });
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
      run.score += 2;
      run.events.push({ type: "cell" });
    }
  }
  run.cells = run.cells.filter((cell) => !cell.taken).slice(-160);
}

function levelUp(run) {
  run.xp -= run.need;
  run.level++;
  run.need = 3 + Math.floor(run.level * 1.7);
  run.events.push({ type: "level", x: run.x, y: run.y });
  const open = Object.keys(UPGRADES).filter((id) => run.upgrades[id] < UPGRADES[id].max);
  if (run.hearts < HEARTS - 1) open.push("heal");
  const choices = pickThree(run, open);
  if (choices.length) run.choices = choices;
}

export function choose(run, index) {
  const id = run.choices?.[index];
  if (!id) return false;
  if (id === "heal") run.hearts = Math.min(HEARTS, run.hearts + 2);
  else if (id in SUPERS) run.supers[id]++;
  else run.upgrades[id]++;
  run.log.push([index]);
  run.choices = null;
  run.safe = Math.max(run.safe, 0.8);
  return true;
}

// Plays a recorded run again; this is what the server will use to check a score.
export function replay(seed, log) {
  const run = newRun(seed);
  for (const [first, x, y] of log) {
    if (x === undefined) choose(run, first);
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

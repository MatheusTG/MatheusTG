// Draws a run on the canvas. It only reads the run, apart from taking its events.
import { target } from "./campaign.js";
import { SKINS } from "./progress.js";
import { BOMB, CHARGE, DEAL, HEARTS, KINDS, chains, holdOf, isHidden, pending, shields } from "./rules.js";
import { drawFloor, drawLegacy, drawOver, drawUnder } from "./scenery.js";
import { CORAL, INK, MINT, YELLOW, box, dot, eyes, line, shadow } from "./shapes.js";
import { bossName, t } from "./texts.js";

const SPARKS = { null: "#d8324a", dup: "#ef7cc0", mini: "#ef7cc0", out: YELLOW, cache: "#c9a26b", code: "#4fc38a", hop: "#4fc38a", leak: "#5b8def", thief: "#f29b38", mimic: "#e5533d", reveal: CORAL, zero: YELLOW, legacy: "#6dff8f", node: MINT, serverhit: CORAL, thrown: CORAL, crash: CORAL, boss: CORAL, hurt: "#fff", level: MINT,
  loop: "#4fc3f7", lock: YELLOW, fork: CORAL, explosion: YELLOW, drop: CORAL, angry: CORAL, chest: YELLOW, revive: MINT, absorbed: MINT, turbo: YELLOW, commit: MINT, undone: CORAL };
const PARTY = [MINT, CORAL, YELLOW, "#fff", "#a48bff", "#ef7cc0"];
const BIG = ["drop", "legacy", "node", "crash", "zero", "boss", "loop", "lock", "fork", "angry", "level", "chest", "revive", "commit"];
const FONT = '"Space Grotesk", system-ui, sans-serif';

export function createField(canvas) {
  const x = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let look = SKINS[0];
  let sparks = [], rings = [], links = [], shake = 0, warning = 0, warningText = "", shown = null;

  /** Every screen sees the same area, so a bigger one is no advantage. */
  function fit(view) {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const zoom = view ? width / view : Math.max(Math.sqrt((width * height) / 330000), width / 900, height / 900);
    return { ratio, width, height, zoom };
  }

  function take({ events, plan }) {
    for (const { type, x: ex, y: ey, kind, lap, points, radius, to, times } of events) {
      if (type === "warning") [warning, warningText] = [2.4, t.incoming(bossName(kind, lap))];
      if (type === "rare") [warning, warningText] = [2.4, t.incoming(t.enemies[kind][0])];
      if (radius) rings.push({ x: ex, y: ey, radius, left: 0.4, color: ["wave", "commit"].includes(type) ? MINT : YELLOW });
      if (to) links.push({ x: ex, y: ey, to, left: 0.18 });
      if (type === "explosion") shake = Math.max(shake, 4);
      if (type === "angry" || type === "thrown") shake = 9;
      if (type === "crash" || type === "drop") shake = 16;
      if (type === "node") rings.push({ x: ex, y: ey, radius: 240, left: 0.4, color: MINT });
      if (type === "won") {
        rings.push({ x: ex, y: ey, radius: 420, left: 0.4, color: MINT });
        for (let i = 0; i < 130; i++) {
          const angle = Math.random() * 7, speed = 60 + Math.random() * 380;
          sparks.push({ x: ex, y: ey - 10, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, left: 0.8 + Math.random() * 0.9, color: PARTY[i % 6] });
        }
      }
      if (type === "times") say(ex, ey - 34, `×${times}`, YELLOW);
      if (!SPARKS[type]) continue;
      if (type === "hurt") shake = 9;
      if (KINDS[type]?.isBoss) shake = 12;
      for (let i = BIG.includes(type) ? 26 : 7; i > 0; i--) {
        const angle = Math.random() * 7, speed = 50 + Math.random() * 140;
        sparks.push({ x: ex, y: ey, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, left: 0.5, color: SPARKS[type] });
      }
      if (KINDS[type] && points && !plan) sparks.push({ x: ex, y: ey - 14, dx: 0, dy: -40, left: 0.6, color: "#fff", text: `+${points}` });
      if (type === "commit") say(ex, ey - 34, `COMMIT +${points}`, MINT);
      if (type === "undone") say(ex, ey - 34, `${t.deal.undone} −${points}`, "#ffb3a6");
    }
    events.length = 0;
    sparks = sparks.slice(-220);
    rings = rings.slice(-40);
    links = links.slice(-60);
  }

  /** Bigger words, that stay longer than the points of an enemy. */
  function say(ex, ey, text, color) {
    sparks.push({ x: ex, y: ey, dx: 0, dy: -26, left: 1.5, color, text, isBig: true });
  }

  function drawSparks(passed) {
    x.textAlign = "center";
    for (const spark of sparks) {
      x.font = spark.isBig ? `700 20px ${FONT}` : "700 13px monospace";
      spark.left -= passed;
      spark.x += spark.dx * passed;
      spark.y += spark.dy * passed;
      x.globalAlpha = Math.max(0, Math.min(1, spark.left * 2.5));
      x.fillStyle = spark.color;
      if (spark.isBig) {
        x.lineWidth = 4;
        x.strokeStyle = INK;
        x.lineJoin = "round";
        x.strokeText(spark.text, spark.x, spark.y);
      }
      if (spark.text) x.fillText(spark.text, spark.x, spark.y);
      else x.fillRect(spark.x - 2.5, spark.y - 2.5, 5, 5);
    }
    x.globalAlpha = 1;
    sparks = sparks.filter((spark) => spark.left > 0);
  }

  function drawRings(passed) {
    for (const ring of rings) {
      ring.left -= passed;
      const part = Math.max(0, ring.left / 0.4);
      x.globalAlpha = part * 0.8;
      x.lineWidth = 3 + part * 12;
      x.strokeStyle = ring.color;
      x.beginPath();
      x.arc(ring.x, ring.y, ring.radius * (1 - part * part * 0.8), 0, 7);
      x.stroke();
    }
    x.globalAlpha = 1;
    rings = rings.filter((ring) => ring.left > 0);
  }

  /** The jumps of JOIN. */
  function drawLinks(passed) {
    for (const { x: ax, y: ay, to, left } of links) {
      const bend = Math.sin(ax + ay) * 12;
      x.globalAlpha = Math.max(0, left / 0.18);
      x.beginPath();
      x.moveTo(ax, ay);
      x.quadraticCurveTo((ax + to.x) / 2 + bend, (ay + to.y) / 2 - bend, to.x, to.y);
      for (const [width, color] of [[7, INK], [3.5, MINT]]) {
        x.lineWidth = width;
        x.strokeStyle = color;
        x.stroke();
      }
    }
    x.globalAlpha = 1;
    for (const link of links) link.left -= passed;
    links = links.filter((link) => link.left > 0);
  }

  function draw(run, passed, { stick, hud, isTitle, view, hearts, aim }) {
    const { ratio, width, height, zoom } = fit(view);
    if (run !== shown) [shown, sparks, rings, links, shake, warning] = [run, [], [], [], 0, 0]; // nothing is left from the run before
    const viewWidth = width / zoom, viewHeight = height / zoom;
    take(run);
    shake = Math.max(0, shake - passed * 30);
    const tremor = calm.matches ? 0 : shake;
    // on the title screen the robot stands above the name, or beside it when there is no room above
    const isBeside = isTitle && !run.finale && height <= 500 && width > height;
    const left = run.x - viewWidth * (isBeside ? 0.06 : 0.5) - Math.sin(run.time * 90) * tremor;
    const top = run.y - viewHeight * (isBeside ? 0.55 : isTitle ? 0.24 : 0.5) - Math.cos(run.time * 70) * tremor;

    x.setTransform(ratio * zoom, 0, 0, ratio * zoom, -left * ratio * zoom, -top * ratio * zoom);
    drawFloor(x, run.finale ? "production" : run.plan?.stage.theme ?? "endless", left, top, viewWidth, viewHeight);
    if (run.finale) drawCured(x, run, left, top, viewWidth, viewHeight);
    if (run.plan) drawUnder(x, run, left, top, viewWidth, viewHeight);
    for (const hole of run.holes) {
      if (Math.abs(hole.x - left - viewWidth / 2) < viewWidth / 2 + BOMB.radius && Math.abs(hole.y - top - viewHeight / 2) < viewHeight / 2 + BOMB.radius) drawHole(x, hole);
    }
    for (const zone of run.zones) drawZone(x, zone);
    if (run.deal?.spot) drawSpot(x, run.deal.spot, run.time, pending(run.deal), holdOf(run.deal));
    for (const drop of run.drops) drawTarget(x, drop.x, drop.y, 1);
    for (const cell of run.cells) drawCell(x, cell, run.time);
    for (const chest of run.chests) drawChest(x, chest, run.time);
    for (const [a, b] of chains(run)) drawChain(x, a, b);
    for (const enemy of [...run.enemies].sort((a, b) => a.y - b.y)) drawEnemy(x, enemy, run.time);
    for (const shot of run.shots) drawShot(x, shot);
    x.lineWidth = 2;
    for (const shield of shields(run)) box(x, shield.x - 9, shield.y - 9, 18, 18, 5, MINT, "#0b3b40");
    for (const { x: rx, y: ry } of run.replicas) drawRobot(x, { ...run, x: rx, y: ry, safe: 0 }, { ...look, body: "#bff7ef" }, 0.72);
    if (run.combos.vacuum) drawCharge(x, run);
    if (run.turbo > 0) drawGlow(x, run);
    drawRobot(x, run, look);
    if (run.supers.firewall && run.untilFirewall <= 0) drawBubble(x, run);
    for (const bullet of run.bullets) drawBullet(x, bullet);
    for (const drop of run.drops) drawBomb(x, drop.x, drop.y - (drop.left / BOMB.fuse) * 300);
    if (aim) {
      drawTarget(x, run.x + aim[0], run.y + aim[1], 0.35);
      drawBomb(x, run.x + aim[0], run.y + aim[1]);
    }
    if (run.plan) drawOver(x, run, left, top, viewWidth, viewHeight);
    drawLinks(passed);
    drawRings(passed);
    drawSparks(passed);

    x.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (hud) {
      drawHud(x, run, width, height);
      for (const chest of run.chests) drawArrow(x, (chest.x - left) * zoom, (chest.y - top) * zoom, width, height);
      const place = run.plan ? target(run) : run.deal?.spot;
      if (place) drawArrow(x, (place.x - left) * zoom, (place.y - top) * zoom, width, height, MINT);
    }
    if (hearts) drawHearts(x, run);
    if (warning > 0) {
      warning -= passed;
      if (hud) {
        x.textAlign = "center";
        x.font = `700 22px ${FONT}`;
        x.fillStyle = YELLOW;
        x.fillText(warningText, width / 2, Math.min(130, height * 0.27));
      }
    }
    if (stick) drawStick(x, stick);
  }
  /** How much of the field is in sight, from the robot to each edge, and how big it is on the screen. */
  function reach() {
    const { width, height, zoom } = fit();
    return { zoom, x: width / zoom / 2, y: height / zoom / 2 };
  }
  return { draw, reach, wear(skin) { look = skin; } };
}

function drawCell(x, cell, time) {
  const y = cell.y + Math.sin(time * 5 + cell.x) * 2;
  x.lineWidth = 2;
  box(x, cell.x - 7, y - 7, 14, 14, 4, MINT, "#0b3b40");
  x.beginPath();
  x.moveTo(cell.x - 3, y);
  x.lineTo(cell.x - 0.5, y + 3);
  x.lineTo(cell.x + 4, y - 3);
  x.stroke();
}

function drawShot(x, shot) {
  x.save();
  x.translate(shot.x, shot.y);
  x.rotate(Math.atan2(shot.dy, shot.dx));
  x.lineWidth = 2;
  box(x, -16, -2, 14, 4, 2, "#ffe48a88");
  box(x, -6, -4.5, 13, 9, 4, "#ffe48a", INK);
  x.restore();
}

/** Where the bomb will fall. */
function drawTarget(x, cx, cy, strength) {
  x.save();
  x.globalAlpha = strength;
  dot(x, cx, cy, BOMB.radius, "#ffd84d38");
  x.globalAlpha = Math.max(strength, 0.85);
  x.lineWidth = 3;
  x.strokeStyle = YELLOW;
  x.setLineDash([14, 9]);
  x.beginPath();
  x.arc(cx, cy, BOMB.radius, 0, 7);
  x.stroke();
  x.setLineDash([]);
  x.beginPath();
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    x.moveTo(cx + dx * 5, cy + dy * 5);
    x.lineTo(cx + dx * 15, cy + dy * 15);
  }
  x.stroke();
  x.restore();
}

function drawBomb(x, cx, cy) {
  line(x, [[cx + 8, cy - 12], [cx + 15, cy - 21]], INK, 6);
  line(x, [[cx + 8, cy - 12], [cx + 15, cy - 21]], "#fff", 2.5);
  dot(x, cx + 16, cy - 22, 5, YELLOW);
  dot(x, cx, cy, 17, INK);
  dot(x, cx, cy, 14, "#4a3a44");
  dot(x, cx - 5, cy - 5, 4, "#ffffffb0");
}

/** What a bomb leaves on the floor for the rest of the run: a piece of the table that isn't there any more. */
function drawHole(x, { x: cx, y: cy }) {
  const odd = (i) => { const n = Math.sin(cx * 0.37 + cy * 0.71 + i * 12.9) * 43758.5; return n - Math.floor(n); };
  const edge = (size, shift) => Array.from({ length: 15 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2, far = size * (0.8 + odd((i % 14) + shift) * 0.3);
    return [cx + Math.cos(angle) * far, cy + Math.sin(angle) * far * 0.86];
  });
  dot(x, cx, cy, BOMB.radius * 0.94, "#00000026");
  for (let i = 0; i < 7; i++) {
    const angle = ((i + odd(i + 40)) / 7) * Math.PI * 2, near = BOMB.radius * 0.55, far = BOMB.radius * (0.8 + odd(i + 50) * 0.2), bend = angle + 0.16;
    line(x, [[angle, near], [bend, (near + far) / 2], [angle, far]].map(([turn, away]) => [cx + Math.cos(turn) * away, cy + Math.sin(turn) * away * 0.86]), "#04181bb0", 3);
  }
  for (const [size, shift, color] of [[84, 0, "#071d21"], [66, 0, "#030d0f"]]) {
    x.beginPath();
    for (const [px, py] of edge(size, shift)) x.lineTo(px, py);
    x.closePath();
    x.fillStyle = color;
    x.fill();
    if (size > 80) {
      x.lineWidth = 2;
      x.strokeStyle = "#ffffff30";
      x.stroke();
    }
  }
  x.fillStyle = "#ffffff30";
  x.font = "500 13px monospace";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText("0 rows", cx, cy);
}

/** Fills up until the moment it explodes. */
function drawZone(x, zone) {
  const part = 1 - Math.max(0, Math.min(1, zone.left / 1.15));
  dot(x, zone.x, zone.y, zone.r, "#ff6b5733");
  dot(x, zone.x, zone.y, zone.r * part, "#ff6b5770");
  x.lineWidth = 2.5;
  x.strokeStyle = YELLOW;
  x.beginPath();
  x.arc(zone.x, zone.y, zone.r, 0, 7);
  x.stroke();
}

function drawBullet(x, bullet) {
  if (bullet.isSpark) {
    x.globalAlpha = Math.min(1, bullet.left * 2);
    x.beginPath();
    for (let i = 0; i < 8; i++) x.lineTo(bullet.x + Math.cos((i * Math.PI) / 4) * (i % 2 ? 4 : 10), bullet.y + Math.sin((i * Math.PI) / 4) * (i % 2 ? 4 : 10));
    x.closePath();
    x.fillStyle = YELLOW;
    x.fill();
    x.lineWidth = 2;
    x.strokeStyle = INK;
    x.stroke();
    x.globalAlpha = 1;
    return;
  }
  dot(x, bullet.x, bullet.y, 8, INK);
  dot(x, bullet.x, bullet.y, 6, "#4fc3f7");
  dot(x, bullet.x - 1.5, bullet.y - 1.5, 2.5, "#fff");
}

function drawChest(x, chest, time) {
  x.save();
  x.translate(chest.x, chest.y + Math.sin(time * 4) * 3);
  dot(x, 0, 0, 30 + Math.sin(time * 6) * 3, "#ffd84d40");
  x.lineWidth = 2;
  box(x, -19, -4, 38, 19, 4, "#e0a92e", INK);
  box(x, -19, -16, 38, 14, 7, YELLOW, INK);
  box(x, -5, -7, 10, 11, 3, "#fff", INK);
  x.restore();
}

/** Where the `points` of the transaction are kept. It takes `hold` seconds to load, and the ring shows how much time is left to get there. */
function drawSpot(x, spot, time, points, hold) {
  const isLate = spot.left < 4 && Math.sin(time * 14) > 0;
  dot(x, spot.x, spot.y, DEAL.radius, isLate ? "#7ff0e222" : "#7ff0e24d");
  if (spot.held) dot(x, spot.x, spot.y, DEAL.radius * Math.min(1, spot.held / hold), "#7ff0e2b3"); // how much of the load is done
  x.lineWidth = 6;
  for (const [part, color] of [[1, "#0006"], [Math.max(0, spot.left / DEAL.open), MINT]]) {
    x.strokeStyle = color;
    x.beginPath();
    x.arc(spot.x, spot.y, DEAL.radius, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2);
    x.stroke();
  }
  x.font = "700 15px monospace";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.lineWidth = 4;
  x.strokeStyle = INK;
  x.lineJoin = "round";
  // the robot covers the middle while it loads, so the seconds go above
  for (const [text, y, color] of [["COMMIT", points ? -17 : 0, "#fff"], [points ? `+${points}` : "", 1, YELLOW], [points ? t.deal.seconds(Math.max(0, hold - spot.held)) : "", spot.held ? -DEAL.radius - 15 : 19, "#fff"]]) {
    x.strokeText(text, spot.x, spot.y + y);
    x.fillStyle = color;
    x.fillText(text, spot.x, spot.y + y);
  }
}

function drawChain(x, a, b) {
  x.save();
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(a.x, a.y);
  x.lineTo(b.x, b.y);
  x.lineWidth = 11;
  x.strokeStyle = INK;
  x.stroke();
  x.setLineDash([9, 8]);
  x.lineWidth = 6;
  x.strokeStyle = CORAL;
  x.stroke();
  x.restore();
}

function drawGlow(x, run) {
  dot(x, run.x, run.y - 6, 32 + Math.sin(run.time * 20) * 3, "#ffd84d55");
}

/** How close VACUUM is to its next wave. */
function drawCharge(x, run) {
  x.lineWidth = 4;
  for (const [part, color] of [[1, "#ffffff22"], [run.charge / CHARGE, MINT]]) {
    x.strokeStyle = color;
    x.beginPath();
    x.arc(run.x, run.y - 4, 40, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2);
    x.stroke();
  }
}

function drawBubble(x, run) {
  dot(x, run.x, run.y - 6, 33, "#7ff0e226");
  x.lineWidth = 2;
  x.strokeStyle = MINT;
  x.stroke();
}

/** Points to a chest that is out of sight. */
function drawArrow(x, cx, cy, width, height, color = YELLOW) {
  if (cx > 0 && cx < width && cy > 0 && cy < height) return;
  x.save();
  x.translate(Math.max(34, Math.min(width - 34, cx)), Math.max(90, Math.min(height - 150, cy)));
  x.rotate(Math.atan2(cy - height / 2, cx - width / 2));
  x.beginPath();
  x.moveTo(18, 0);
  x.lineTo(-10, -14);
  x.lineTo(-4, 0);
  x.lineTo(-10, 14);
  x.closePath();
  x.fillStyle = color;
  x.fill();
  x.lineWidth = 2;
  x.strokeStyle = INK;
  x.stroke();
  x.restore();
}

/** At the end of the campaign, the clean floor grows from the robot. */
function drawCured(x, run, left, top, width, height) {
  const radius = run.finale * 170;
  x.save();
  x.beginPath();
  x.arc(run.x, run.y, radius, 0, 7);
  x.clip();
  drawFloor(x, "clean", left, top, width, height);
  x.restore();
  x.beginPath();
  x.arc(run.x, run.y, radius, 0, 7);
  x.lineWidth = 10;
  x.strokeStyle = MINT;
  x.stroke();
}

/** `look` is one of the SKINS; the one without a body goes through all the colors. */
export function drawRobot(x, run, look = SKINS[0], size = 1) {
  const body = look.body ?? `hsl(${(run.time * 90) % 360} 90% 70%)`;
  const stride = run.moving ? Math.sin(run.time * 16) : 0;
  x.save();
  x.translate(run.x, run.y);
  if (run.safe > 0 && !run.over && Math.sin(run.time * 40) > 0) x.globalAlpha = 0.4;
  x.scale(size, size);
  shadow(x, 20, 15, 5);
  x.scale(run.face, 1);
  x.lineWidth = 2;
  box(x, -10, 11 - Math.max(0, stride) * 4, 7, 9, 3, "#f3c64e", INK);
  box(x, 3, 11 - Math.max(0, -stride) * 4, 7, 9, 3, "#f3c64e", INK);
  x.translate(0, -Math.abs(stride) * 1.5);

  x.save(); // the broom
  x.translate(14, 5);
  x.rotate(0.5 + stride * 0.15);
  box(x, -1.5, -18, 3, 28, 1, "#f1e3da", INK);
  box(x, -6, 8, 12, 8, 2, CORAL, INK);
  x.restore();

  box(x, -12, -2, 24, 16, 5, body, INK);
  box(x, -5, 3, 10, 6, 2, "#0f8a86");
  box(x, -15, -23, 30, 22, 8, body, INK);
  box(x, -10, -18, 23, 12, 5, look.visor);
  x.fillStyle = look.eyes;
  x.fillRect(-3, -15, 4, 6);
  x.fillRect(6, -15, 4, 6);
  x.beginPath();
  x.moveTo(0, -23);
  x.lineTo(-2, -31);
  x.strokeStyle = INK;
  x.stroke();
  dot(x, -2, -32, 3.5, look.tip);
  x.stroke();
  x.restore();
}

const DRAWINGS = {
  null(x, enemy, wave, paint) {
    x.scale(1 + wave * 0.05, 1 - wave * 0.05);
    x.beginPath();
    x.moveTo(-17, 15);
    x.lineTo(-17, -3);
    x.arc(0, -3, 17, Math.PI, 0);
    x.lineTo(17, 15);
    for (let i = 0; i < 4; i++) x.quadraticCurveTo(12.8 - i * 8.5, i % 2 ? 19 : 9, 8.5 - i * 8.5, 15);
    x.fillStyle = paint("#d8324a");
    x.fill();
    x.strokeStyle = INK;
    x.stroke();
    eyes(x, -7, 4.5, 6);
    x.fillStyle = enemy.flash > 0 ? INK : "#fff";
    x.fillText("NULL", 0, 6);
  },
  dup(x, enemy, wave, paint) {
    box(x, -9, -17, 26, 26, 6, paint("#c94b9a"), INK);
    box(x, -17, -9 + wave, 26, 26, 6, paint("#ef7cc0"), INK);
    eyes(x, wave, 4, 5.5, -4);
    x.fillStyle = INK;
    x.fillText("×2", -4, 10 + wave);
  },
  mini(x, enemy, wave, paint) {
    box(x, -10, -10 + wave, 20, 20, 5, paint("#ef7cc0"), INK);
    eyes(x, wave - 1, 3.4, 4.5);
  },
  out(x, enemy, wave, paint, time) {
    const aiming = enemy.dash > 0 && enemy.dash < 0.35;
    x.save();
    x.rotate(time * (enemy.dash < 0 ? 14 : 1.5));
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 ? 10 : aiming ? 22 : 18;
      x.lineTo(Math.cos((i * Math.PI) / 8) * radius, Math.sin((i * Math.PI) / 8) * radius);
    }
    x.closePath();
    x.fillStyle = paint(enemy.dash < 0.35 ? YELLOW : "#8f6bf0");
    x.fill();
    x.strokeStyle = INK;
    x.stroke();
    x.restore();
    eyes(x, 0, 3.6, 4.6);
  },
  cache(x, enemy, wave, paint) {
    if (enemy.left < 2) x.globalAlpha = Math.max(0, enemy.left / 2);
    box(x, -11, -21 + wave, 22, 10, 3, paint("#e6cfa4"), INK);
    box(x, -15, -15, 30, 30, 5, paint("#c9a26b"), INK);
    eyes(x, -3, 4.5, 6);
    x.beginPath(); // the hand of an old clock
    x.arc(0, 8, 4, 0, 5);
    x.stroke();
  },
  code(x, enemy, wave, paint) {
    const isBack = !(enemy.wait > 0);
    if (!isBack) x.globalAlpha = 0.55;
    box(x, -19, -14 + wave, 38, 28, 7, paint("#4fc38a"), INK);
    eyes(x, -5 + wave, 3.8, 7);
    x.fillStyle = INK;
    x.font = "700 12px monospace";
    x.fillText(isBack ? "Ã©" : "?#¿", 0, 7 + wave);
    x.globalAlpha = 1;
  },
  leak(x, enemy, wave, paint) {
    const { r } = enemy;
    x.scale(1 + wave * 0.03, 1 - wave * 0.03);
    x.beginPath();
    x.moveTo(0, -r * 1.35);
    x.bezierCurveTo(r * 0.5, -r * 0.7, r, -r * 0.3, r, r * 0.15);
    x.arc(0, r * 0.1, r, 0, Math.PI);
    x.bezierCurveTo(-r, -r * 0.3, -r * 0.5, -r * 0.7, 0, -r * 1.35);
    x.fillStyle = paint("#5b8def");
    x.fill();
    x.strokeStyle = INK;
    x.stroke();
    eyes(x, 0, r * 0.27, r * 0.38);
    if (r < 18) return;
    x.fillStyle = enemy.flash > 0 ? INK : "#fff";
    x.font = `700 ${Math.min(12, r * 0.4)}px monospace`;
    x.fillText(`${Math.round((r * r) / 3)} MB`, 0, r * 0.6);
  },
  thief(x, enemy, wave, paint) {
    box(x, 4, -9, 20, 22, 7, paint("#a8692a"), INK);
    if (enemy.loot) {
      x.fillStyle = "#fff";
      x.font = "700 12px monospace";
      x.fillText(enemy.loot, 17, 2);
    }
    for (const side of [-9, 3]) box(x, side, 12, 6, 6 + wave * 2, 2, INK);
    box(x, -15, -15, 27, 28, 8, paint("#f29b38"), INK);
    box(x, -15, -10, 27, 10, 2, INK);
    eyes(x, -5, 3.6, 5.5, -2);
  },
  mimic(x, enemy, wave, paint) {
    x.scale(1 + wave * 0.05, 1 - wave * 0.05);
    box(x, -15, -16, 30, 30, 6, paint("#e5533d"), INK);
    eyes(x, -6, 4.5, 6.5);
    x.beginPath();
    for (let i = 0; i <= 6; i++) x.lineTo(-11 + i * 3.7, i % 2 ? 9 : 3);
    x.lineTo(11, 12);
    x.lineTo(-11, 12);
    x.closePath();
    x.fillStyle = "#fff";
    x.fill();
    x.lineWidth = 1.5;
    x.stroke();
  },
  zero(x, enemy, wave, paint, time) {
    dot(x, 0, 0, 26 + wave * 3, "#ffd84d44");
    x.save();
    x.rotate(Math.sin(time * 9) * 0.12);
    for (const [size, color] of [[1, INK], [0.78, paint(YELLOW)]]) {
      x.beginPath();
      for (const [px, py] of [[0, -22], [17, -9], [17, 9], [0, 22], [-17, 9], [-17, -9]]) x.lineTo(px * size, py * size);
      x.closePath();
      x.fillStyle = color;
      x.fill();
    }
    x.restore();
    eyes(x, -4, 4, 5.5);
    x.fillStyle = INK;
    x.font = "700 12px monospace";
    x.fillText("0", 0, 8);
  },
  boss(x, enemy, wave, paint, time) {
    const isAiming = enemy.anger && enemy.wait < 0.7;
    x.translate(isAiming ? Math.sin(time * 70) * 3 : 0, wave * 2);
    box(x, -44, -40, 88, 80, 10, paint(isAiming ? YELLOW : "#7a1f35"), INK);
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 4; row++) {
        const color = (column * 3 + row * 5) % 7 === 1 ? CORAL : row ? "#f6d9d2" : "#c4203a";
        box(x, -39 + column * 20, -35 + row * 19, 17, 15, 3, color);
      }
    }
    eyes(x, -4, 11, 15);
    x.fillStyle = INK;
    x.beginPath();
    for (let i = 0; i <= 6; i++) x.lineTo(-18 + i * 6, i % 2 ? 26 : 18);
    x.lineTo(18, 31);
    x.lineTo(-18, 31);
    x.fill();
  },
  loop(x, enemy, wave, paint, time) {
    x.save(); // two arrows that chase each other
    x.rotate(time * 3);
    for (const turn of [0, Math.PI]) {
      x.save();
      x.rotate(turn);
      for (const [width, color] of [[17, INK], [12, paint("#2196d8")]]) {
        x.beginPath();
        x.arc(0, 0, 29, 0.25, 2.6);
        x.lineWidth = width;
        x.strokeStyle = color;
        x.stroke();
      }
      x.beginPath();
      x.moveTo(44, 8);
      x.lineTo(13, 8);
      x.lineTo(30, -14);
      x.closePath();
      x.fillStyle = paint("#4fc3f7");
      x.fill();
      x.lineWidth = 2.5;
      x.strokeStyle = INK;
      x.stroke();
      x.restore();
    }
    x.restore();
    dot(x, 0, 0, 17, INK);
    eyes(x, -1, 6.5, 7);
  },
  lock(x, enemy, wave, paint) {
    const isOpen = enemy.pair.alive === 1 || enemy.pair.open === enemy.side;
    x.save();
    x.translate(isOpen ? 9 : 0, isOpen ? -9 : 0);
    for (const [width, color] of [[12, INK], [7, "#d5dee0"]]) {
      x.beginPath();
      x.arc(0, -12, 14, Math.PI, 0);
      x.lineTo(14, -2);
      x.moveTo(-14, -12);
      x.lineTo(-14, isOpen ? -8 : -2);
      x.lineWidth = width;
      x.strokeStyle = color;
      x.stroke();
    }
    x.restore();
    x.lineWidth = 2.5;
    box(x, -25, -7, 50, 38, 9, paint(isOpen ? YELLOW : "#7c8b93"), INK);
    eyes(x, 7, 6.5, 9);
    box(x, -8, 19, 16, 5, 2, INK);
  },
  fork(x, enemy, wave, paint, time) {
    const isAngry = enemy.hp < enemy.full / 2;
    x.scale(1 + wave * 0.03, 1 - wave * 0.03);
    dot(x, 0, 0, 39, paint(isAngry ? "#8c1c2f" : "#2b2438"));
    x.lineWidth = 3;
    x.strokeStyle = INK;
    x.stroke();
    x.beginPath(); // the fuse splits in two, like a fork
    x.moveTo(0, -38);
    x.lineTo(0, -48);
    x.lineTo(-13, -60);
    x.moveTo(0, -48);
    x.lineTo(13, -60);
    x.lineWidth = 5;
    x.strokeStyle = "#e8cfa5";
    x.stroke();
    for (const side of [-13, 13]) {
      dot(x, side, -62, 7 + Math.sin(time * 22 + side) * 2, CORAL);
      dot(x, side, -62, 3.5, YELLOW);
    }
    eyes(x, -5, 10, 14);
    x.fillStyle = "#fff";
    x.font = "700 17px monospace";
    x.fillText("fork()", 0, 21);
  },
  legacy: drawLegacy,
};

function drawEnemy(x, enemy, time) {
  if (isHidden(enemy)) {
    drawCell(x, enemy, time);
    if (Math.sin(time * 3 + enemy.id) > 0.93) dot(x, enemy.x, enemy.y, 3.5, CORAL); // what gives it away
    return;
  }
  x.save();
  x.translate(enemy.x, enemy.y);
  shadow(x, enemy.r + 3, enemy.r * 0.9, enemy.r * 0.28);
  x.lineWidth = 2;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = "700 10px monospace";
  const paint = (color) => (enemy.flash > 0 ? "#fff" : color);
  if (enemy.anger) dot(x, 0, 0, enemy.r * 1.35 + Math.sin(time * 9) * 4, "#ff6b5740");
  DRAWINGS[enemy.kind](x, enemy, Math.sin(time * 7 + enemy.id), paint, time);
  if (enemy.guard > 0) {
    dot(x, 0, 0, enemy.r * 1.5, "#ffffff26");
    x.lineWidth = 4;
    x.strokeStyle = "#fff";
    x.stroke();
  }
  x.restore();
}

const PORTRAIT = { null: 23, dup: 23, out: 23, cache: 25, code: 23, leak: 23, thief: 26, mimic: 22, zero: 28, boss: 50, loop: 50, lock: 42, fork: 58, legacy: 84 };

/** An enemy standing still, to fill a small square canvas. */
export function drawPortrait(canvas, kind) {
  const x = canvas.getContext("2d"), zoom = canvas.width / 2 / PORTRAIT[kind];
  x.scale(zoom, zoom);
  const enemy = { kind, id: 0, x: PORTRAIT[kind], y: PORTRAIT[kind] + (kind === "fork" ? 14 : 0), r: KINDS[kind].r, hp: 1, full: 1, flash: 0, dash: 1, awake: true, pair: { alive: 1 } };
  drawEnemy(x, enemy, 0);
}

function drawHearts(x, run) {
  x.lineWidth = 2;
  for (let i = 0; i < HEARTS; i++) {
    x.save();
    x.translate(24 + i * 25, 28);
    x.beginPath();
    x.moveTo(0, 8);
    x.bezierCurveTo(-16, -3, -8, -14, 0, -5);
    x.bezierCurveTo(8, -14, 16, -3, 0, 8);
    x.fillStyle = i < run.hearts ? CORAL : "#00000055";
    x.fill();
    x.strokeStyle = INK;
    x.stroke();
    x.restore();
  }
}

function drawHud(x, run, width, height) {
  drawHearts(x, run);
  x.fillStyle = "#fff";
  x.font = `700 15px ${FONT}`;
  x.textAlign = "left";
  x.textBaseline = "middle";
  x.fillText(t.level(run.level), 14, 54);
  box(x, 0, height - 9, width, 9, 0, "#00000066");
  box(x, 0, height - 9, width * Math.min(1, run.xp / run.need), 9, 0, MINT);
}

function drawStick(x, stick) {
  x.globalAlpha = 0.35;
  dot(x, stick.x, stick.y, 56, "#fff");
  x.globalAlpha = 0.8;
  dot(x, stick.x + stick.dx * 34, stick.y + stick.dy * 34, 26, "#fff");
  x.globalAlpha = 1;
}

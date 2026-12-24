// The floor of each world, and what the stages of the campaign put on it.
import { CORRIDOR, LANE, patchesIn } from "./campaign.js";
import { CORAL, INK, MINT, YELLOW, box, dot, line } from "./shapes.js";

const THEMES = {
  endless: { floor: "#123f45", values: ["id", "42", "true", "Ana", "3.14", "2026", "SP", "ok"] },
  sheet: { floor: "#1d5a3e", values: ["=SUM", "A1", "#REF!", "R$ 10", "Ana", "42", "10%", "B7"] },
  server: { floor: "#51402d", values: ["1998", ".bak", "ERR", "C:\\", "sys", "old", "tmp", "v0.1"] },
  network: { floor: "#1f2f6b", values: [":443", "ACK", "GET", "10.0.0.1", "ping", "DNS", "404", "SYN"] },
  memory: { floor: "#47235c", values: ["0x00", "heap", "0xFF", "free", "64K", "0x7F", "null", "swap"] },
  production: { floor: "#2b2f3a", values: ["200 OK", "500", "deploy", "LIVE", "v5.0", "logs", "on-call", "hotfix"] },
  clean: { floor: "#1c8a80", values: ["ok", "✓", "100%", "ok", "Ana", "✓", "2026", "ok"] },
};
export const floorOf = (theme) => THEMES[theme].floor;

/** What tells one world from the other, in a few cells of the floor. */
const MOTIFS = {
  sheet(x, left, top) {
    x.strokeStyle = "#ffffff2e";
    x.lineWidth = 2;
    x.strokeRect(left + 2, top + 2, 92, 44);
    x.fillRect(left + 89, top + 41, 7, 7);
  },
  server(x, left, top) {
    for (let i = 0; i < 4; i++) x.fillRect(left + 14, top + 10 + i * 8, 52, 3);
    x.fillStyle = "#ffd84d55";
    x.fillRect(left + 76, top + 12, 6, 6);
  },
  network(x, left, top) {
    line(x, [[left + 14, top + 34], [left + 46, top + 12], [left + 82, top + 32]], "#ffffff24", 2);
    for (const [px, py] of [[14, 34], [46, 12], [82, 32]]) dot(x, left + px, top + py, 5, "#ffffff30");
  },
  memory(x, left, top) {
    for (let i = 0; i < 8; i++) if ((left / 96 + i * 5) % 3) x.fillRect(left + 8 + (i % 4) * 21, top + 7 + Math.floor(i / 4) * 18, 17, 14);
  },
  production(x, left, top) {
    x.save();
    x.beginPath();
    x.rect(left, top + 34, 96, 10);
    x.clip();
    for (let i = -1; i < 9; i++) line(x, [[left + i * 13, top + 46], [left + i * 13 + 12, top + 32]], "#ffd84d2e", 6);
    x.restore();
  },
};

/** An endless table, with a few values that are always in the same cells. */
export function drawFloor(x, theme, left, top, width, height) {
  const w = 96, h = 48, { floor, values } = THEMES[theme], motif = MOTIFS[theme];
  x.fillStyle = floor;
  x.fillRect(left - 1, top - 1, width + 2, height + 2);
  x.font = "500 13px monospace";
  x.textAlign = "left";
  x.textBaseline = "middle";
  for (let row = Math.floor(top / h); row * h < top + height; row++) {
    if (row % 2 === 0) {
      x.fillStyle = "#ffffff08";
      x.fillRect(left, row * h, width, h);
    }
    for (let column = Math.floor(left / w); column * w < left + width; column++) {
      const mix = Math.imul((column * 73856093) ^ (row * 19349663), 2654435761) >>> 8;
      x.fillStyle = "#ffffff1c";
      if (mix % 3 === 0) x.fillText(values[mix % 8], column * w + 10, row * h + h / 2);
      else if (motif && mix % 7 === 1) {
        x.fillStyle = "#ffffff14";
        motif(x, column * w, row * h);
      }
    }
  }
  x.strokeStyle = "#ffffff14";
  x.lineWidth = 1;
  x.beginPath();
  for (let i = Math.ceil(left / w); i * w < left + width; i++) { x.moveTo(i * w, top); x.lineTo(i * w, top + height); }
  for (let i = Math.ceil(top / h); i * h < top + height; i++) { x.moveTo(left, i * h); x.lineTo(left + width, i * h); }
  x.stroke();
}

function drawPatch(x, patch, time) {
  x.beginPath();
  for (let i = 0; i <= 24; i++) {
    const angle = (i * Math.PI) / 12, r = patch.r * (1 + 0.07 * Math.sin(angle * 3 + patch.x) + 0.04 * Math.sin(angle * 5 + time));
    x.lineTo(patch.x + Math.cos(angle) * r, patch.y + Math.sin(angle) * r * 0.86);
  }
  x.closePath();
  x.fillStyle = "#1a1009a8";
  x.fill();
  x.lineWidth = 3;
  x.strokeStyle = "#e0a92e66";
  x.stroke();
  // the wheel of something that is still loading
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    dot(x, patch.x + Math.cos(angle) * 17, patch.y + Math.sin(angle) * 17, 3.4, `rgba(255,216,77,${0.15 + 0.6 * (((i / 8 - time * 0.9) % 1 + 1) % 1)})`);
  }
}

function drawNode(x, node, time) {
  dot(x, node.x, node.y, node.r, node.isDone ? "#7ff0e233" : "#ffffff17");
  x.lineWidth = 3;
  x.setLineDash([12, 9]);
  x.lineDashOffset = -time * 24;
  x.strokeStyle = node.isDone ? MINT : "#ffffff80";
  x.stroke();
  x.setLineDash([]);
  if (node.part > 0 && !node.isDone) {
    x.beginPath();
    x.arc(node.x, node.y, node.r, -Math.PI / 2, -Math.PI / 2 + node.part * Math.PI * 2);
    x.lineWidth = 8;
    x.strokeStyle = MINT;
    x.stroke();
  }
  // a small tower, with waves when it is on
  x.lineWidth = 2;
  line(x, [[node.x - 14, node.y + 18], [node.x, node.y - 18], [node.x + 14, node.y + 18]], INK, 8);
  line(x, [[node.x - 14, node.y + 18], [node.x, node.y - 18], [node.x + 14, node.y + 18]], "#d5dee0", 4);
  dot(x, node.x, node.y - 22, 8, INK);
  dot(x, node.x, node.y - 22, 6, node.isDone ? MINT : node.part ? YELLOW : CORAL);
  if (!node.isDone) return;
  for (const i of [0, 1]) {
    const wave = (time * 0.7 + i / 2) % 1;
    x.globalAlpha = 1 - wave;
    x.beginPath();
    x.arc(node.x, node.y - 22, 10 + wave * 34, 0, 7);
    x.lineWidth = 3;
    x.strokeStyle = MINT;
    x.stroke();
    x.globalAlpha = 1;
  }
}

function drawServer(x, server, time) {
  const { x: sx, y: sy } = server, part = server.hp / server.full;
  x.save();
  x.translate(sx + (server.flash > 0 ? Math.sin(time * 90) * 3 : 0), sy);
  x.fillStyle = "#0005";
  x.beginPath();
  x.ellipse(0, 48, 46, 13, 0, 0, 7);
  x.fill();
  x.lineWidth = 2.5;
  box(x, -36, -52, 72, 100, 9, server.flash > 0 ? "#fff" : "#d5dee0", INK);
  for (let i = 0; i < 3; i++) {
    box(x, -28, -8 + i * 17, 56, 12, 3, "#33424f", INK);
    dot(x, 20, -2 + i * 17, 2.6, Math.sin(time * 6 + i * 2) > 0 ? MINT : "#0b3b40");
  }
  box(x, -28, -44, 56, 30, 6, "#0b3b40", INK);
  // its face tells how it is
  x.lineCap = "round";
  if (part > 0.35) {
    for (const side of [-11, 11]) box(x, side - 2.5, -37, 5, 8, 2, MINT);
    x.beginPath();
    x.arc(0, part > 0.7 ? -27 : -19, 6, part > 0.7 ? 0.3 : Math.PI + 0.3, part > 0.7 ? Math.PI - 0.3 : -0.3);
    x.lineWidth = 2.5;
    x.strokeStyle = MINT;
    x.stroke();
  } else {
    for (const side of [-11, 11]) {
      line(x, [[side - 4, -38], [side + 4, -30]], CORAL, 2.5);
      line(x, [[side + 4, -38], [side - 4, -30]], CORAL, 2.5);
    }
    line(x, [[-6, -20], [6, -20]], CORAL, 2.5);
  }
  x.lineCap = "butt";
  x.lineWidth = 2;
  box(x, -44, -70, 88, 11, 5, "#0009", INK);
  box(x, -42, -68, Math.max(6, 84 * part), 7, 3, part > 0.35 ? MINT : CORAL);
  x.restore();
}

/** Drawn before the robot and the enemies. */
export function drawUnder(x, run, left, top, width, height) {
  const { scene, plan: { stage }, time } = run;
  if (stage.lag) for (const patch of patchesIn(left, top, width, height)) drawPatch(x, patch, time);
  for (const node of scene.nodes ?? []) drawNode(x, node, time);
  if (scene.server) drawServer(x, scene.server, time);
  for (const lane of scene.lanes) {
    if (lane.isLive) continue;
    const part = 1 - (lane.left - 0.5) / 1.35;
    x.fillStyle = `rgba(255,107,87,${0.16 + 0.2 * Math.abs(Math.sin(time * 12))})`;
    if (lane.isHorizontal) x.fillRect(left, lane.at - LANE, width * part, LANE * 2);
    else x.fillRect(lane.at - LANE, top, LANE * 2, height * part);
    x.setLineDash([16, 12]);
    for (const side of [-LANE, LANE]) {
      line(x, lane.isHorizontal ? [[left, lane.at + side], [left + width, lane.at + side]] : [[lane.at + side, top], [lane.at + side, top + height]], YELLOW, 2.5);
    }
    x.setLineDash([]);
  }
  if (!scene.wall) return;
  const end = stage.goal.distance;
  x.fillStyle = "#0a0408b8"; // out of the corridor
  x.fillRect(left, top, width, Math.max(0, -CORRIDOR - 34 - top));
  x.fillRect(left, CORRIDOR + 34, width, Math.max(0, top + height - CORRIDOR - 34));
  for (const y of [-CORRIDOR - 34, CORRIDOR + 34]) {
    x.setLineDash([26, 20]);
    line(x, [[Math.floor(left / 46) * 46, y], [left + width, y]], YELLOW, 5);
    x.setLineDash([]);
  }
  if (end < left + width + 100) drawGate(x, end + 20, time);
}

/** The way out, at the end of the corridor. */
function drawGate(x, at, time) {
  for (let i = 4; i >= 0; i--) {
    x.beginPath();
    x.ellipse(at + 30, 0, 46 + i * 15 + Math.sin(time * 4 + i) * 5, 150 + i * 26, 0, 0, 7);
    x.fillStyle = i ? `rgba(127,240,226,${0.1 + (4 - i) * 0.07})` : "#eafffb";
    x.fill();
  }
}

/** Drawn over the robot and the enemies. */
export function drawOver(x, run, left, top, width, height) {
  const { scene, time } = run;
  for (const lane of scene.lanes) {
    if (!lane.isLive) continue;
    const part = 1 - lane.left / 0.5, far = lane.isHorizontal ? width : height, start = lane.isHorizontal ? left : top;
    x.fillStyle = "#7fd3ff55";
    if (lane.isHorizontal) x.fillRect(left, lane.at - LANE, width, LANE * 2);
    else x.fillRect(lane.at - LANE, top, LANE * 2, height);
    x.lineWidth = 2.5;
    for (let i = 0; i < 7; i++) {
      const along = start + far * (lane.way > 0 ? part * 1.7 - i * 0.13 : 1 - part * 1.7 + i * 0.13);
      const [px, py] = lane.isHorizontal ? [along, lane.at] : [lane.at, along];
      box(x, px - 19, py - 14, 38, 28, 5, i % 2 ? "#eafffb" : "#7fd3ff", INK);
      line(x, [[px - 17, py - 11], [px, py + 3], [px + 17, py - 11]], INK, 2.5);
    }
  }
  if (scene.arena) {
    const { arena } = scene;
    x.beginPath();
    x.rect(left - 2, top - 2, width + 4, height + 4);
    x.arc(arena.x, arena.y, arena.r, 0, Math.PI * 2, true);
    x.fillStyle = arena.out > 0 ? `rgba(120,8,30,${0.62 + 0.2 * Math.sin(time * 26)})` : "#1a0512b8";
    x.fill();
    x.beginPath();
    x.arc(arena.x, arena.y, arena.r, 0, 7);
    x.setLineDash([18, 12]);
    x.lineDashOffset = time * 30;
    x.lineWidth = 5;
    x.strokeStyle = CORAL;
    x.stroke();
    x.setLineDash([]);
    x.lineDashOffset = 0;
  }
  if (scene.wall && scene.wall.x > left) drawWall(x, scene.wall.x, left, top, height, time);
}

const GLYPHS = "01#%&$!?/\\<>[]{}";

/** What is behind is being deleted. */
function drawWall(x, at, left, top, height, time) {
  x.fillStyle = "#08030a";
  x.fillRect(left - 4, top, at - left + 4, height);
  x.font = "700 15px monospace";
  x.textAlign = "center";
  const beat = Math.floor(time * 9);
  for (let column = 0; column < Math.min(12, (at - left) / 22); column++) {
    x.fillStyle = `rgba(255,107,87,${0.75 - column * 0.06})`;
    for (let row = 0; row * 24 < height; row++) {
      const mix = Math.imul((column + beat) * 7919 ^ row * 104729, 2654435761) >>> 9;
      if (mix % 3) x.fillText(GLYPHS[mix % GLYPHS.length], at - 14 - column * 22, top + row * 24);
    }
  }
  for (let row = 0; row * 18 < height; row++) {
    const mix = Math.imul((row + 3) * 7919 ^ beat * 31, 2654435761) >>> 10;
    x.fillStyle = mix % 3 ? CORAL : YELLOW;
    x.fillRect(at - 6, top + row * 18, 6 + (mix % 30), 18);
  }
}

// ---------- the map

/** One big thing for each world. The middle of the drawing is at 0, 0 and it is about 220 wide. */
export const LANDMARKS = {
  sheet(x, time) {
    x.rotate(-0.06);
    x.lineWidth = 3;
    box(x, -110, -78, 220, 156, 12, "#eafff4", INK);
    box(x, -110, -78, 220, 28, 12, "#2fa36b", INK);
    for (const i of [0, 1, 2]) dot(x, -94 + i * 14, -64, 4, "#eafff4");
    for (let i = 0; i < 20; i++) {
      const isBad = Math.sin(i * 7.3 + Math.floor(time * 1.2)) > 0.72;
      box(x, -100 + (i % 5) * 40, -42 + Math.floor(i / 5) * 28, 36, 24, 3, isBad ? CORAL : i % 3 ? "#bfe9d3" : "#8fd6b1");
    }
  },
  server(x, time) {
    x.lineWidth = 3;
    box(x, -66, -104, 132, 208, 10, "#8d7a63", INK);
    for (let i = 0; i < 6; i++) {
      box(x, -54, -92 + i * 32, 108, 25, 4, "#4b3e30", INK);
      for (let k = 0; k < 5; k++) box(x, -46 + k * 11, -84 + i * 32, 7, 9, 2, "#2a2118");
      dot(x, 30, -79 + i * 32, 4, Math.sin(time * 3 + i * 1.9) > 0.2 ? "#6dff8f" : "#2a2118");
      dot(x, 43, -79 + i * 32, 4, Math.sin(time * 5 + i) > 0.5 ? YELLOW : "#2a2118");
    }
    for (const r of [14, 26, 38]) { // a cobweb
      x.beginPath();
      x.arc(66, -104, r, Math.PI / 2, Math.PI);
      x.lineWidth = 1.5;
      x.strokeStyle = "#fff9";
      x.stroke();
    }
  },
  network(x, time) {
    x.lineWidth = 3;
    dot(x, 0, 0, 84, "#3f6ae0");
    x.strokeStyle = INK;
    x.stroke();
    x.lineWidth = 2.5;
    x.strokeStyle = "#a9c4ff";
    for (const part of [0.25, 0.62, 0.95]) {
      x.beginPath();
      x.ellipse(0, 0, 84 * Math.abs(Math.sin(part * 3 + time * 0.3)), 84, 0, 0, 7);
      x.stroke();
    }
    for (const y of [-42, 0, 42]) line(x, [[-Math.sqrt(84 * 84 - y * y), y], [Math.sqrt(84 * 84 - y * y), y]], "#a9c4ff", 2.5);
    for (let i = 0; i < 4; i++) {
      const angle = time * 0.6 + (i * Math.PI) / 2, px = Math.cos(angle) * 112, py = Math.sin(angle) * 74;
      box(x, px - 15, py - 11, 30, 22, 4, i % 2 ? "#eafffb" : MINT, INK);
      line(x, [[px - 13, py - 8], [px, py + 3], [px + 13, py - 8]], INK, 2);
    }
  },
  memory(x, time) {
    x.rotate(0.07);
    x.lineWidth = 3;
    box(x, -124, -46, 248, 84, 8, "#2f8f5d", INK);
    for (let i = 0; i < 5; i++) {
      const part = (Math.sin(time * 0.9 + i) + 1) / 2;
      box(x, -112 + i * 46, -34, 38, 46, 4, INK);
      box(x, -109 + i * 46, 9 - 40 * part, 32, 40 * part, 2, part > 0.8 ? CORAL : "#b47bdc");
    }
    for (let i = 0; i < 18; i++) if (i !== 8) box(x, -116 + i * 13, 26, 8, 20, 1, YELLOW);
  },
  production(x, time) {
    x.lineWidth = 3;
    x.fillStyle = "#0006";
    x.beginPath();
    x.ellipse(0, 72, 110, 22, 0, 0, 7);
    x.fill();
    box(x, -96, 10, 192, 62, 14, "#59606f", INK);
    const press = Math.max(0, Math.sin(time * 1.6)) * 12;
    x.beginPath();
    x.ellipse(0, 12, 66, 22, 0, 0, 7);
    x.fillStyle = "#8c1c2f";
    x.fill();
    box(x, -60, -34 + press, 120, 46 - press, 10, "#c4203a", INK);
    x.beginPath();
    x.ellipse(0, -34 + press, 60, 21, 0, 0, 7);
    x.fillStyle = CORAL;
    x.fill();
    x.strokeStyle = INK;
    x.stroke();
    x.fillStyle = "#fff";
    x.font = '700 24px "Space Grotesk", sans-serif';
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText("DEPLOY", 0, 46);
  },
};

/** The body of the last boss: an old monitor with cables. */
export function drawLegacy(x, enemy, wave, paint, time) {
  const mad = enemy.anger ?? 0, isHurt = enemy.guard > 0;
  x.lineCap = "round";
  for (let i = 0; i < 6; i++) { // cables
    const side = i - 2.5, sway = Math.sin(time * 2.6 + i) * 9;
    for (const [width, color] of [[11, INK], [6, ["#c94b3f", "#3f6ae0", "#e0a92e"][i % 3]]]) {
      x.beginPath();
      x.moveTo(side * 14, 40);
      x.bezierCurveTo(side * 20, 58, side * 30 + sway, 56, side * 31 + sway, 78);
      x.lineWidth = width;
      x.strokeStyle = color;
      x.stroke();
    }
  }
  x.lineCap = "butt";
  x.translate(enemy.isAiming ? Math.sin(time * 80) * 4 : 0, wave * 3);
  x.lineWidth = 3;
  box(x, -64, -56, 128, 104, 14, paint(["#cfc3a4", "#c2ab86", "#ad8878", "#93545c"][mad]), INK);
  box(x, -52, -46, 104, 72, 12, enemy.isAiming ? "#6b4a00" : mad === 3 ? "#3a0610" : "#07130d", INK);
  const glow = enemy.isAiming ? YELLOW : ["#6dff8f", "#ffd84d", "#7fd3ff", "#ff6b57"][mad];
  x.save();
  x.beginPath();
  x.roundRect(-52, -46, 104, 72, 12);
  x.clip();
  x.fillStyle = `${glow}22`;
  for (let i = 0; i < 9; i++) x.fillRect(-52, -46 + ((i * 9 + time * 14) % 81), 104, 3);
  x.fillStyle = glow;
  if (isHurt) {
    x.font = "700 15px monospace";
    x.fillText("REBOOT", 0, -18);
    x.fillText(".".repeat(1 + (Math.floor(time * 6) % 3)), 0, 2);
  } else {
    for (const side of [-1, 1]) { // the eyelids fall as it gets angry
      x.beginPath();
      x.moveTo(side * 38, -34 - mad * 1.5);
      x.lineTo(side * 11, -34 + mad * 6);
      x.lineTo(side * 11, -10);
      x.lineTo(side * 38, -10);
      x.fill();
      x.fillStyle = INK;
      x.fillRect(side * 24 - 4 + Math.sin(time * 1.7) * 5, -24 + mad * 1.5, 8, 11);
      x.fillStyle = glow;
    }
    x.beginPath();
    for (let i = 0; i <= 8; i++) x.lineTo(-28 + i * 7, (i % 2 ? 14 : 4) + mad);
    x.lineWidth = 4;
    x.strokeStyle = glow;
    x.stroke();
  }
  x.restore();
  for (let i = 0; i < 3; i++) box(x, -46 + i * 13, 33, 9, 7, 2, i <= mad ? CORAL : "#5b5140");
  box(x, 14, 34, 36, 5, 2, INK);
  if (mad >= 2) line(x, [[22, -56], [30, -40], [18, -30], [32, -14]], INK, 3); // it is breaking
}

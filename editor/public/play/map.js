// The map of the campaign and the panels before and after each stage.
import { STAGES, WORLDS, challengeOf, progress as partOf, stageOf } from "./campaign.js";
import { drawPortrait, drawRobot } from "./draw.js";
import { SKINS, isOpen, starsIn, total } from "./progress.js";
import { LANDMARKS, drawFloor } from "./scenery.js";
import { INK, MINT, line } from "./shapes.js";
import { clock } from "./screens.js";
import { language, t } from "./texts.js";

/** Where each stage is, in parts of the width and of the height of the map. */
const PLACES = [[0.1, 0.72], [0.29, 0.36], [0.5, 0.74], [0.7, 0.4], [0.89, 0.66]];
const BIGGEST = STAGES.length * 3;

const star = (isOn, isFresh = false) => `<svg class="star${isOn ? " on" : ""}${isFresh ? " fresh" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z"/></svg>`;
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>';

const enemyName = (kind) => (t.enemies[kind] ?? t.bosses[kind])[0];
const goalOf = ({ goal }, isSecret) => t.campaign.goals[goal.type](goal, goal.kind && (isSecret ? "???" : enemyName(goal.kind)));
function challengeText(stage, isHard) {
  const own = challengeOf(stage, isHard);
  return t.campaign.challenges[own.type](own, own.kind && enemyName(own.kind));
}
const conditions = (stage, isHard) => [t.campaign.star[0], t.campaign.star[1](isHard ? 1 : 2), challengeText(stage, isHard)];
export const goalText = (stage) => goalOf(stage, false);

const list = (stage, isHard, stars, fresh = []) => `<ul class="stars">${conditions(stage, isHard).map((text, i) => `<li${stars[i] ? ' class="on"' : ""}>${star(stars[i], fresh[i])}<span>${text}</span></li>`).join("")}</ul>`;

/** Whether the first stage of this world is open. */
const isWorldOpen = (progress, world, isHard) => isOpen(progress, WORLDS[world].stages[0].id, isHard);

function card(progress, stage, isHard) {
  const [name, tip] = t.campaign.stages[stage.id], open = isOpen(progress, stage.id, isHard), best = !isHard && progress.best[stage.id];
  const isSecret = stage.goal.kind === "legacy" && !progress.ended;
  const kinds = [...new Set([...stage.mix.map(([kind]) => kind), stage.guests?.[0], stage.goal.type === "boss" && !isSecret && stage.goal.kind].filter(Boolean))];
  return `<div class="about-stage"><div class="head"><p class="tip">${t.campaign.stage(stage.id)}</p><h3>${name}</h3>
    <p class="goal">${goalOf(stage, isSecret)}</p></div>
    <button type="button" class="main" data-do="stage"${open ? "" : ` disabled aria-label="${t.campaign.locked}"`}>${open ? t.play : LOCK}</button>
    <div class="more"><p>${open ? tip : t.campaign.locked}</p>
    <div class="faces">${kinds.map((kind) => `<canvas width="80" height="80" data-portrait="${kind}" role="img" aria-label="${enemyName(kind)}"></canvas>`).join("")}</div></div>
    <div class="earned">${list(stage, isHard, starsIn(progress, stage.id, isHard))}${best ? `<p>${t.campaign.best(clock(best))}</p>` : ""}</div></div>`;
}

export function mapScreen(progress, { id, isHard }) {
  const stage = stageOf(id), { world } = stage, { campaign } = t;
  return `<button type="button" class="back" data-do="menu">${t.back}</button>
  <h2>${campaign.title}</h2>
  <div class="worlds" role="group">${WORLDS.map((one, i) => {
    const open = isWorldOpen(progress, i, isHard), stars = one.stages.reduce((sum, { id: own }) => sum + starsIn(progress, own, isHard).filter(Boolean).length, 0);
    return `<button type="button" data-world="${i}" aria-pressed="${i === world}" aria-label="${campaign.worlds[one.id][0]}"><b>${i + 1}</b><span>${campaign.worlds[one.id][0]}</span><small>${open ? `${star(true)}${stars}/15` : LOCK}</small></button>`;
  }).join("")}</div>
  <div class="map" data-theme="${stage.theme}"><canvas id="map" aria-hidden="true"></canvas>${WORLDS[world].stages.map((one, i) => {
    const open = isOpen(progress, one.id, isHard), stars = starsIn(progress, one.id, isHard), isBoss = one.goal.type === "boss";
    return `<button type="button" class="node${open ? "" : " locked"}${stars[0] ? " done" : ""}${isBoss ? " boss" : ""}" style="left:${PLACES[i][0] * 100}%;top:${PLACES[i][1] * 100}%" data-stage="${one.id}" aria-pressed="${one.id === id}" aria-label="${campaign.stage(one.id)}: ${campaign.stages[one.id][0]}">${open ? i + 1 : LOCK}<i>${stars.map((on) => star(on)).join("")}</i></button>`;
  }).join("")}</div>
  <p class="story">${isWorldOpen(progress, world, isHard) ? campaign.worlds[stage.theme][1] : campaign.lockedWorld}</p>
  ${card(progress, stage, isHard)}
  <div class="extras"><p><b>${campaign.stars(total(progress), progress.ended ? BIGGEST * 2 : BIGGEST)}</b></p>
    <div class="skins" role="group" aria-label="${campaign.look}">${SKINS.map((skin) => {
      const open = total(progress) >= skin.stars;
      return `<button type="button" data-skin="${skin.id}" aria-pressed="${progress.skin === skin.id}"${open ? "" : " disabled"} title="${campaign.skins[skin.id]}" aria-label="${campaign.skins[skin.id]}${open ? "" : `, ${campaign.lookLocked(skin.stars)}`}"><canvas width="96" height="108" data-robot="${skin.id}"></canvas>${open ? "" : `<small>${star(true)}${skin.stars}</small>`}</button>`;
    }).join("")}</div>
    ${progress.ended ? `<div class="tabs">${[false, true].map((hard) => `<button type="button" data-hard="${hard}" aria-pressed="${hard === isHard}">${hard ? campaign.hard : campaign.normal}</button>`).join("")}<button type="button" data-do="ending">${campaign.seeEnd}</button></div>${isHard ? `<p>${campaign.hardNote}</p>` : ""}` : ""}
  </div>`;
}

/** The robots and the enemies of the panel, which are small canvases. */
export function paintPanel(panel) {
  for (const canvas of panel.querySelectorAll("[data-portrait]")) drawPortrait(canvas, canvas.dataset.portrait);
  for (const canvas of panel.querySelectorAll("[data-robot]")) {
    const x = canvas.getContext("2d");
    x.scale(1.7, 1.7);
    drawRobot(x, { x: 27, y: 38, face: 1, time: 0.6, moving: false, safe: 0 }, SKINS.find(({ id }) => id === canvas.dataset.robot));
  }
}

/** Draws the world behind the stages, with the robot on its way to the chosen one. */
export function createMap(canvas, { from, id, skin, isStill }) {
  const x = canvas.getContext("2d"), stage = stageOf(id), { stages } = WORLDS[stage.world];
  const indexOf = (own) => stages.findIndex((one) => one.id === own);
  const goal = indexOf(id);
  let place = Math.max(0, indexOf(from) < 0 ? goal : indexOf(from)), time = 0;
  return (passed) => {
    time += isStill ? 0 : passed;
    const step = passed * 3.4, isWalking = Math.abs(goal - place) > 0.001, way = Math.sign(goal - place);
    place = isStill || Math.abs(goal - place) <= step ? goal : place + way * step;
    const ratio = Math.min(2, devicePixelRatio || 1), width = canvas.clientWidth, height = canvas.clientHeight;
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    x.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawFloor(x, stage.theme, time * 6, 0, width, height + 1);
    x.setTransform(ratio, 0, 0, ratio, 0, 0);
    // the big thing of this world, half behind the path
    x.save();
    x.translate(width * 0.5, height * 0.4);
    const size = Math.min(1.25, height / 250);
    x.scale(size, size);
    x.globalAlpha = 0.92;
    LANDMARKS[stage.theme](x, time);
    x.restore();
    const points = [];
    for (let i = 0; i <= 80; i++) points.push(along(i / 20, width, height));
    x.lineJoin = x.lineCap = "round";
    line(x, points, INK, 17);
    line(x, points, "#fff5", 10);
    x.setLineDash([2, 15]);
    line(x, points, MINT, 7);
    x.setLineDash([]);
    x.lineCap = "butt";
    const [rx, ry] = along(place, width, height);
    drawRobot(x, { x: rx, y: ry - 45, face: isWalking ? way : 1, time, moving: isWalking && !isStill, safe: 0 }, skin, 1.25);
  };
}

/** A smooth path through the places; `part` goes from 0 to 4. */
function along(part, width, height) {
  const i = Math.min(3, Math.floor(part)), rest = part - i, ease = rest * rest * (3 - 2 * rest);
  const [ax, ay] = PLACES[i], [bx, by] = PLACES[i + 1];
  return [(ax + (bx - ax) * rest) * width, (ay + (by - ay) * ease) * height];
}

// ---------- after a stage

export function cleared(run, result) {
  const { stage, isHard } = run.plan, { campaign } = t;
  const isLast = stage.id === STAGES.at(-1).id;
  return `<div class="sides"><div><p class="tip">${campaign.stage(stage.id)}: ${campaign.stages[stage.id][0]}</p><h2>${campaign.passed}</h2>
  <div class="prize">${result.stars.map((on) => star(on, on)).join("")}</div>
  </div><div>${list(stage, isHard, result.stars)}
  <p>${t.summary(run.level, run.cleaned, clock(run.time))}${result.isRecord ? ` <b class="tip">${campaign.newBest}</b>` : ""}</p>
  ${result.skins.map(({ id }) => `<p class="gift"><canvas width="96" height="108" data-robot="${id}"></canvas><b>${campaign.newSkin(campaign.skins[id])}</b></p>`).join("")}
  <div class="row"><button type="button" class="main" data-do="${isLast ? (isHard ? "map" : "ending") : "next"}">${isLast ? (isHard ? campaign.map : campaign.seeEnd) : campaign.next}</button><button type="button" data-do="retry">${t.again}</button>${isLast && isHard ? "" : `<button type="button" data-do="map">${campaign.map}</button>`}</div></div></div>`;
}

export function failed(run) {
  const { stage } = run.plan, { campaign } = t, percent = Math.floor(partOf(run) * 100);
  return `<p class="tip">${campaign.stage(stage.id)}: ${campaign.stages[stage.id][0]}</p><h2>${run.lost ? campaign.failedServer : campaign.failed}</h2>
  <div class="meter" style="--part:${percent}%"></div><p>${campaign.reached(percent)}</p>
  <p class="tip">${campaign.tip(campaign.stages[stage.id][1])}</p>
  <div class="row"><button type="button" class="main" data-do="retry">${campaign.retry}</button><button type="button" data-do="map">${campaign.map}</button></div>`;
}

export function ending(progress) {
  const { end } = t.campaign, number = (value) => value.toLocaleString(language);
  const facts = [[clock(progress.time), end.facts.time], [number(progress.cleaned), end.facts.cleaned], [number(progress.tries), end.facts.tries], [total(progress), end.facts.stars]];
  return `<h2>${end.title}</h2><p>${end.text}</p>
  <dl>${facts.map(([value, name]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>
  <p><b>${end.credits}</b><br>${end.thanks}</p><p class="tip">${end.hard}</p>
  <div class="row"><button type="button" class="main" data-do="map">${t.campaign.map}</button><button type="button" data-do="menu">${t.menu}</button></div>`;
}

/** The big number at the top while playing a stage. */
export function counter(run) {
  const { goal } = run.plan.stage, { campaign } = t;
  if (goal.type === "survive" || goal.type === "protect") return clock(Math.max(0, Math.ceil(goal.seconds - run.time)));
  if (goal.type === "clean") return `${Math.min(goal.count, run.kills[goal.kind] ?? 0)}/${goal.count}`;
  if (goal.type === "cells") return `${Math.min(goal.count, run.picked)}/${goal.count}`;
  if (goal.type === "connect") return `${run.scene.nodes.filter((node) => node.isDone).length}/${goal.nodes}`;
  if (goal.type === "escape") return `${Math.floor(partOf(run) * 100)}%`;
  return run.bosses ? campaign.bossNow : campaign.bossIn(Math.max(0, Math.ceil(goal.after - run.time)));
}

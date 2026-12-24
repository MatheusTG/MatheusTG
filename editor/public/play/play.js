import { createField } from "./draw.js";
import { KINDS, autopilot, choose, newRun, replay, step } from "./rules.js";
import * as screens from "./screens.js";
import { createControls } from "./controls.js";
import { createSound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const panel = $("panel");
const field = createField($("field"));
const controls = createControls($("field"), { pause: togglePause, full: toggleFull, pick, mute: toggleSound });
const sound = createSound();

let run = opening();
let state = "title"; // title, playing, choosing, paused, over
let shownAt = 0;
let shownBuild = "";
let rest = 0;
let before = performance.now();
let best = readBest();

function readBest() {
  try { return Number(localStorage.getItem("data-keeper-best")) || 0; } catch { return 0; }
}

function saveBest(score) {
  best = score;
  try { localStorage.setItem("data-keeper-best", score); } catch { /* the record lasts while the page is open */ }
}

/** A run already in progress, to be the scene behind the title. */
function opening() {
  const scene = newRun(11);
  for (let i = 0; i < 60 * 50 && !scene.over; i++) {
    if (scene.choices) choose(scene, 0);
    step(scene, ...autopilot(scene));
  }
  scene.events = [];
  return scene;
}

function show(next, html = "") {
  state = next;
  shownAt = performance.now();
  panel.innerHTML = html;
  panel.hidden = !html;
  panel.dataset.state = state;
  $("hud").hidden = state === "title" || state === "over";
  $("pause").hidden = state !== "playing";
  controls.release();
  document.body.dataset.state = state;
  sound.muffle(state !== "playing");
  if (html) {
    panel.scrollTop = 0;
    panel.focus({ preventScroll: true });
  }
}

function start() {
  run = newRun(crypto.getRandomValues(new Uint32Array(1))[0]);
  rest = 0;
  show("playing");
  sound.start();
}

function showPaused() {
  show("paused", screens.paused(run, sound.wanted));
}

function togglePause() {
  if (state === "playing") showPaused();
  else if (state === "paused") {
    show("playing");
    sound.carryOn();
  }
}

function pick(index) {
  // a click meant for the field must not choose by accident
  if (state !== "choosing" || performance.now() - shownAt < 300) return;
  if (!choose(run, index)) return;
  show("playing");
  sound.carryOn();
  sound.effect("pick");
}

function toggleSound() {
  const isOn = !(sound.wanted.music || sound.wanted.effects);
  setSound({ music: isOn, effects: isOn });
}

function setSound(changes) {
  for (const [name, isOn] of Object.entries(changes)) sound.set(name, isOn);
  if (state === "paused") showPaused();
  showSound();
}

function showSound() {
  const isOn = sound.wanted.music || sound.wanted.effects;
  $("sound").classList.toggle("off", !isOn);
  $("sound").ariaLabel = isOn ? "Turn the sound off (M)" : "Turn the sound on (M)";
}

const root = document.documentElement;
const canFill = Boolean((document.fullscreenEnabled && root.requestFullscreen) || root.webkitRequestFullscreen);
const isFull = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

async function toggleFull() {
  try {
    if (isFull()) await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root);
  } catch {
    $("notice").textContent = "Full screen is not available here.";
    setTimeout(() => { $("notice").textContent = ""; }, 3000);
  }
}

function frame(now) {
  const passed = Math.min(0.05, Math.max(0, now - before) / 1000);
  before = now;
  if (state === "playing") {
    rest += passed;
    for (; rest >= 1 / 60 && !run.choices && !run.over; rest -= 1 / 60) step(run, ...controls.move());
    sound.follow(run);
    if (run.over) {
      const isRecord = run.score > best;
      if (isRecord) saveBest(run.score);
      sound.stop();
      sound.effect(isRecord ? "record" : "over");
      show("over", screens.over(run, best, isRecord));
    } else if (run.choices) {
      rest = 0;
      show("choosing", screens.upgrade(run));
    }
    updateHud();
  }
  field.draw(run, state === "playing" || state === "over" ? passed : 0, { stick: controls.stick(), hud: state !== "title" && state !== "over", isTitle: state === "title" });
  requestAnimationFrame(frame);
}

function updateHud() {
  $("score").textContent = run.score;
  $("clock").textContent = screens.clock(run.time);
  const levels = Object.values({ ...run.upgrades, ...run.supers }).join();
  if (levels !== shownBuild) {
    $("build").innerHTML = screens.build(run.upgrades);
    $("supers").innerHTML = screens.supers(run.supers);
  }
  shownBuild = levels;
  const boss = run.enemies.find((enemy) => KINDS[enemy.kind].isBoss);
  $("boss").hidden = !boss;
  if (!boss) return;
  const parts = boss.pair ? run.enemies.filter((enemy) => enemy.pair === boss.pair) : [boss];
  const health = parts.reduce((sum, part) => sum + part.hp / part.full, 0) / (boss.pair ? 2 : 1);
  $("boss").firstChild.textContent = boss.title;
  $("boss").style.setProperty("--health", `${Math.max(0, health * 100)}%`);
}

panel.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.pick) pick(Number(button.dataset.pick));
  else if (button.dataset.sound) setSound({ [button.dataset.sound]: !sound.wanted[button.dataset.sound] });
  else if (button.dataset.do === "continue") togglePause();
  else {
    if (button.dataset.do === "full" && canFill && !isFull()) toggleFull();
    start();
  }
});
$("pause").addEventListener("click", togglePause);
$("full").addEventListener("click", () => { toggleFull(); $("full").blur(); });
$("full").hidden = !canFill;
$("sound").addEventListener("click", () => { toggleSound(); $("sound").blur(); });
showSound();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (state === "playing") togglePause();
  sound.sleep();
});
for (const name of ["fullscreenchange", "webkitfullscreenchange"]) {
  document.addEventListener(name, () => { if (!isFull() && state === "playing") togglePause(); });
}

/** Goes back to a run after the page reloads by itself, as it does inside a Claude artifact. */
function resume(saved) {
  if (saved?.log?.length) {
    run = replay(saved.seed, saved.log);
    if (run.choices) show("choosing", screens.upgrade(run));
    else showPaused();
    updateHud();
  } else {
    show("title", screens.title(best));
    if (!canFill) panel.querySelector("[data-do=full]").hidden = true;
  }
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => (["playing", "paused", "choosing"].includes(state) ? { seed: run.seed, log: run.log } : {}));
if (hot?.ready) hot.ready(resume);
else resume(hot?.data);

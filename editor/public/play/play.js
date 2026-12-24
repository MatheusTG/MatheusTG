import { createField, drawPortrait } from "./draw.js";
import { ENTRIES, createDemo, maxOf } from "./guide.js";
import { COMBOS, KINDS, TWISTS, autopilot, choose, newRun, replay, step } from "./rules.js";
import { SIGN_IN, createRanking, isWorthSending } from "./ranking.js";
import * as scores from "./scores.js";
import * as screens from "./screens.js";
import { createControls } from "./controls.js";
import { createSound } from "./sound.js";
import { bossName, language, speak, t } from "./texts.js";

const $ = (id) => document.getElementById(id);
const panel = $("panel");
const field = createField($("field"));
const controls = createControls($("field"), { pause: pauseOrGoBack, full: toggleFull, pick, mute: toggleSound });
const sound = createSound();

const calm = matchMedia("(prefers-reduced-motion: reduce)");
// some browsers don't even let the page look at what is saved
const storage = (() => { try { return localStorage; } catch { return null; } })();

let run = opening();
let state = "title"; // title, playing, choosing, paused, over, guide, scores, daily
let from = "title"; // the screen that opened the guide, the scores or the challenge
let shownAt = 0;
let shownBuild = "";
let rest = 0;
let before = performance.now();
let runs = scores.read(storage);
let latest = null;
let page = { tab: "basics", id: "move", level: 0 }; // what the guide shows
let demo = null;
const ranking = createRanking(storage);
let list = "all"; // which scores to show
let ticket = null; // of this run
let isDaily = false; // whether this run is the challenge of the day
let entry = null; // what goes to the ranking when this run ends
let status = "none"; // how sending it is going

function savedLanguage() {
  try { return storage.getItem("data-keeper-language"); } catch { return null; }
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
  $("hud").hidden = !["playing", "choosing", "paused"].includes(state);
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
  ticket = isDaily ? ranking.daily : ranking.takeTicket();
  const twist = isDaily ? TWISTS[ticket.twist] : null;
  $("mode").textContent = isDaily ? t.twists[twist][0] : "";
  run = newRun(ticket?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0], twist);
  entry = null;
  status = "none";
  ranking.load(); // the ticket of the next run
  rest = 0;
  show("playing");
  sound.start();
}

/** Shows the rule of today. */
async function openDaily() {
  if (!ranking.daily) await ranking.load(); // a new day has started since the page opened
  if (!ranking.daily) return;
  from = "title";
  show("daily", screens.challenge(todaysTwist(), ranking.left));
}

const todaysTwist = () => TWISTS[ranking.board?.daily.twist];

async function startDaily() {
  if (!ranking.daily) await ranking.load();
  if (!ranking.daily || state === "playing") return;
  isDaily = true;
  start();
}

function showPaused() {
  show("paused", screens.paused(run, sound.wanted));
}

const best = () => runs[0]?.score ?? 0;

function showTitle() {
  show("title", screens.title(best(), todaysTwist()));
  if (!canFill) panel.querySelector("[data-do=full]").hidden = true;
}

function showOver() {
  show("over", screens.over(run, best(), latest !== null && latest === runs[0]));
  showSending();
}

function showSending() {
  if (state === "over") $("sending").innerHTML = screens.sending(status, ranking.board, isDaily);
}

function showScores(note = "") {
  show("scores", screens.scores({ list, runs, latest: from === "over" ? latest : null, board: ranking.board, note, left: ranking.left }));
}

/** After a run ends, or when the player comes back from GitHub. */
async function send() {
  const sent = entry;
  if (!sent || !ranking.board) return;
  if (!ranking.board.me) status = "offer";
  else if (!isWorthSending(ranking.board, sent)) status = "notBest";
  else {
    status = "sending";
    showSending();
    const result = await ranking.send(sent);
    if (entry !== sent) return; // another run has already started
    status = result === "failed" && !ranking.board.me ? "offer" : result;
  }
  showSending();
}

function signIn() {
  if (entry) ranking.keep(entry);
  location.href = SIGN_IN;
}

/** What can't be undone asks for a second tap. */
function isSure(button, question) {
  if (button.dataset.sure) return true;
  button.dataset.sure = "yes";
  button.textContent = question;
  return false;
}

async function tell(request) {
  const worked = await ranking.tell(request);
  if (state === "scores") showScores(worked ? "" : t.failed);
}

function goTo(next) {
  from = state;
  if (next === "guide") {
    show("guide", screens.guide(page));
    showEntry();
  } else {
    showScores();
    ranking.load().then(() => { if (state === "scores") showScores(); });
  }
}

function goBack() {
  demo = null;
  ({ title: showTitle, over: showOver, paused: showPaused })[from]();
}

function pauseOrGoBack() {
  if (["guide", "scores", "daily"].includes(state)) goBack();
  else togglePause();
}

/** Starts the scene of the guide and draws the enemies of the list. */
function showEntry() {
  for (const canvas of panel.querySelectorAll("[data-portrait]")) drawPortrait(canvas, canvas.dataset.portrait);
  demo = createDemo($("demo"), page.id, page.level, calm.matches);
}

function turnTo(changes, button) {
  page = { ...page, ...changes };
  const { scrollTop } = panel;
  panel.innerHTML = screens.guide(page);
  panel.scrollTop = scrollTop;
  const [[name, value]] = Object.entries(button.dataset);
  panel.querySelector(`[data-${name}="${value}"]`).focus({ preventScroll: true });
  showEntry();
}

// halfway to the maximum, where the difference is already easy to see
const opened = (id) => ({ id, level: Math.ceil(maxOf(id) / 2) });

function setLanguage(chosen) {
  speak(chosen);
  try { storage.setItem("data-keeper-language", language); } catch { /* it lasts while the page is open */ }
  translatePage();
}

/** What is in the page itself, outside the panels. */
function translatePage() {
  document.documentElement.lang = language;
  $("profile").textContent = t.profile;
  $("profile").ariaLabel = t.profileLabel;
  $("field").ariaLabel = t.field;
  $("pause").ariaLabel = t.pauseLabel;
  $("full").ariaLabel = t.fullLabel;
  $("build").ariaLabel = t.upgradesLabel;
  $("supers").ariaLabel = t.supersLabel;
  showSound();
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
  const isCombo = run.choices[index] in COMBOS;
  if (!choose(run, index)) return;
  show("playing");
  sound.carryOn();
  sound.effect(isCombo ? "chest" : "pick");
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
  $("sound").ariaLabel = isOn ? t.soundOff : t.soundOn;
}

const root = document.documentElement;
const canFill = Boolean((document.fullscreenEnabled && root.requestFullscreen) || root.webkitRequestFullscreen);
const isFull = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

async function toggleFull() {
  try {
    if (isFull()) await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root);
  } catch {
    $("notice").textContent = t.noFull;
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
      const isRecord = run.score > best();
      latest = { score: run.score, time: run.time, level: run.level, cleaned: run.cleaned, date: Date.now() };
      runs = scores.add(runs, latest);
      scores.save(storage, runs);
      sound.stop();
      sound.effect(isRecord ? "record" : "over");
      entry = ticket && { [isDaily ? "daily" : "ticket"]: ticket.signed, log: run.log, score: run.score };
      showOver();
      send();
    } else if (run.choices) {
      rest = 0;
      show("choosing", screens.upgrade(run));
    }
    updateHud();
  }
  if (state === "guide") demo(passed);
  else if (state !== "scores" && state !== "daily") field.draw(run, state === "playing" || state === "over" ? passed : 0, { stick: controls.stick(), hud: state !== "title" && state !== "over", isTitle: state === "title" });
  requestAnimationFrame(frame);
}

function updateHud() {
  $("score").textContent = run.score;
  $("clock").textContent = screens.clock(run.time);
  const levels = Object.values({ ...run.upgrades, ...run.supers, ...run.combos }).join();
  if (levels !== shownBuild) {
    $("build").innerHTML = screens.build(run.upgrades);
    $("supers").innerHTML = screens.supers(run);
  }
  shownBuild = levels;
  const boss = run.enemies.find((enemy) => KINDS[enemy.kind].isBoss);
  $("boss").hidden = !boss;
  if (!boss) return;
  const parts = boss.pair ? run.enemies.filter((enemy) => enemy.pair === boss.pair) : [boss];
  const health = parts.reduce((sum, part) => sum + part.hp / part.full, 0) / (boss.pair ? 2 : 1);
  $("boss").firstChild.textContent = bossName(boss.kind, boss.lap);
  $("boss").style.setProperty("--health", `${Math.max(0, health * 100)}%`);
}

panel.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.pick) pick(Number(button.dataset.pick));
  else if (button.dataset.sound) setSound({ [button.dataset.sound]: !sound.wanted[button.dataset.sound] });
  else if (button.dataset.language) {
    setLanguage(button.dataset.language);
    showTitle();
    panel.querySelector(`[data-language=${language}]`).focus({ preventScroll: true });
  } else if (button.dataset.tab) turnTo({ tab: button.dataset.tab, ...opened(ENTRIES[button.dataset.tab][0]) }, button);
  else if (button.dataset.entry) turnTo(opened(button.dataset.entry), button);
  else if (button.dataset.level) turnTo({ level: Number(button.dataset.level) }, button);
  else if (button.dataset.do === "continue") togglePause();
  else if (button.dataset.do === "back") goBack();
  else if (button.dataset.list) {
    ({ list } = button.dataset);
    showScores();
    panel.querySelector(`[data-list=${list}]`).focus({ preventScroll: true });
  } else if (button.dataset.block) {
    if (isSure(button, t.blockSure)) tell({ block: Number(button.dataset.block) });
  } else if (button.dataset.do === "sign-in") signIn();
  else if (button.dataset.do === "save") {
    if (ranking.board.me) send();
    else signIn();
  } else if (button.dataset.do === "sign-out") tell({ sign_out: true });
  else if (button.dataset.do === "forget") {
    if (isSure(button, t.forgetSure)) tell({ forget: true });
  }
  else if (button.dataset.do === "guide" || button.dataset.do === "scores") goTo(button.dataset.do);
  else if (button.dataset.do === "title") {
    if (state === "paused" && !isSure(button, t.leaveSure)) return;
    sound.stop();
    run = opening();
    showTitle();
  }
  else if (button.dataset.do === "daily") openDaily();
  else if (button.dataset.do === "start-daily") startDaily();
  else if (button.dataset.do === "today") {
    list = "today";
    showScores();
  }
  else {
    // playing again and restarting keep the kind of run
    if (state === "title" || state === "scores") isDaily = false;
    if (isDaily) {
      startDaily();
      return;
    }
    if (button.dataset.do === "full" && canFill && !isFull()) toggleFull();
    start();
  }
});
$("pause").addEventListener("click", togglePause);
$("full").addEventListener("click", () => { toggleFull(); $("full").blur(); });
$("full").hidden = !canFill;
$("sound").addEventListener("click", () => { toggleSound(); $("sound").blur(); });
speak(savedLanguage() ?? (navigator.language.startsWith("pt") ? "pt" : "en"));
translatePage();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (state === "playing") togglePause();
  sound.sleep();
});
for (const name of ["fullscreenchange", "webkitfullscreenchange"]) {
  document.addEventListener(name, () => { if (!isFull() && state === "playing") togglePause(); });
}

/** Loads the ranking and, when the player has just signed in, sends the run that was waiting. */
async function openRanking() {
  const answer = new URLSearchParams(location.search).get("ranking");
  if (answer) history.replaceState(null, "", location.pathname);
  await ranking.load();
  if (state === "title" && ranking.board) {
    const button = panel.querySelector("[data-do=daily]");
    button.querySelector("small").textContent = t.twists[todaysTwist()][0];
    button.hidden = false;
  }
  if (!answer || state !== "title") return;
  const kept = ranking.takeKept();
  if (answer === "refused") {
    if (kept) ranking.keep(kept);
    from = "title";
    showScores(t.loginRefused);
    return;
  }
  let note = "";
  if (kept?.daily) list = "today";
  if (kept && ranking.board?.me && isWorthSending(ranking.board, kept)) {
    const result = await ranking.send(kept);
    if (result === "failed") ranking.keep(kept);
    note = screens.sending(result, ranking.board, Boolean(kept.daily)).replace(/ <button.*/, "");
  }
  if (state !== "title") return;
  from = "title";
  showScores(note);
}

/** Goes back to a run after the page reloads by itself, as it does inside a Claude artifact. */
function resume(saved) {
  if (saved?.log?.length) {
    run = replay(saved.seed, saved.log, saved.twist);
    if (run.choices) show("choosing", screens.upgrade(run));
    else showPaused();
    updateHud();
  } else {
    showTitle();
    openRanking();
  }
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => (["playing", "paused", "choosing"].includes(state === "guide" ? from : state) ? { seed: run.seed, log: run.log, twist: run.twist } : {}));
if (hot?.ready) hot.ready(resume);
else resume(hot?.data);

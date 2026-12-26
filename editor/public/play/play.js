import { createField, drawPortrait } from "./draw.js";
import { ENTRIES, createDemo, maxOf } from "./guide.js";
import { BOMB, COMBOS, KINDS, TWISTS, autopilot, choose, newRun, pending, replay, step, throwBomb, timesOf } from "./rules.js";
import { STAGES, WORLDS, newStage, progress as partOf } from "./campaign.js";
import * as map from "./map.js";
import * as journey from "./progress.js";
import { SIGN_IN, createRanking, isWorthSending } from "./ranking.js";
import * as scores from "./scores.js";
import * as screens from "./screens.js";
import { createAim } from "./aim.js";
import { createControls } from "./controls.js";
import { createBack, createInstall, isInstalled } from "./install.js";
import { createSound } from "./sound.js";
import { bossName, language, speak, t } from "./texts.js";

const $ = (id) => document.getElementById(id);
const panel = $("panel");
const field = createField($("field"));
const controls = createControls($("field"), { pause: pauseOrGoBack, full: toggleFull, pick, mute: toggleSound, turn: turnMap });
const aim = createAim($("field"), $("bomb"), { reach: field.reach, isReady, isStick: controls.isStick, drop });
const sound = createSound();
const install = createInstall(() => {
  const button = panel.querySelector("[data-do=install]");
  if (button) button.hidden = !install.isOffered();
});
const enterApp = createBack(() => state === "title", () => {
  if (state === "over") toTitle();
  else if (state !== "paused") pauseOrGoBack();
});

const calm = matchMedia("(prefers-reduced-motion: reduce)");
// some browsers don't even let the page look at what is saved
const storage = (() => { try { return localStorage; } catch { return null; } })();

let run = opening();
let state = "title"; // title, playing, choosing, gift, paused, over, guide, scores, daily, map, cleared, failed, ending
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
let campaign = journey.read(storage);
let trip = null; // the stage of the campaign being played, as { id, isHard }
let place = { id: journey.nextStage(campaign, false), isHard: false }; // the one chosen on the map
let drawMap = null;
let wonFor = 0; // seconds since the stage was won
let sayUntil = 0;
let knowsCommit = false; // whether a COMMIT was already explained
let isExplaining = false; // whether that explanation may still be over the field
let hasSeenGift = false; // whether the bomb of this run was already explained

function savedLanguage() {
  try { return storage.getItem("data-keeper-language"); } catch { return null; }
}

/** A run already in progress, to be the scene behind the title. */
function opening() {
  const scene = newRun(11);
  scene.deal = null;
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
  $("hud").hidden = !["playing", "choosing", "gift", "paused"].includes(state);
  $("pause").hidden = state !== "playing";
  controls.release();
  aim.release();
  showBomb();
  document.body.dataset.state = state;
  enterApp();
  sound.muffle(state !== "playing");
  if (html) {
    panel.scrollTop = 0;
    panel.focus({ preventScroll: true });
  }
}

function start() {
  trip = null;
  ticket = isDaily ? ranking.daily : ranking.takeTicket();
  const twist = isDaily ? TWISTS[ticket.twist] : null;
  say("");
  $("goal").hidden = true;
  $("mode").textContent = isDaily ? t.twists[twist][0] : "";
  run = newRun(ticket?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0], twist);
  hasSeenGift = false;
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

// ---------- the campaign

const wear = () => field.wear(journey.SKINS.find(({ id }) => id === campaign.skin));

function showMap(changes = {}) {
  const from = place.id;
  place = { ...place, ...changes };
  trip = null;
  const { scrollTop } = panel, isSame = state === "map";
  show("map", map.mapScreen(campaign, place));
  if (isSame) panel.scrollTop = scrollTop;
  map.paintPanel(panel);
  drawMap = map.createMap($("map"), { from, id: place.id, skin: journey.SKINS.find(({ id }) => id === campaign.skin), isStill: calm.matches });
}

/** Goes through the stages of the map with the arrows. */
function turnMap(x) {
  if (state !== "map" || !x) return;
  const next = STAGES[STAGES.findIndex(({ id }) => id === place.id) + x];
  if (!next) return;
  showMap({ id: next.id });
  panel.querySelector("[data-do=stage]").focus({ preventScroll: true });
}

function startStage({ id, isHard }) {
  if (!journey.isOpen(campaign, id, isHard)) return;
  isDaily = false;
  ticket = null;
  entry = null;
  trip = { id, isHard };
  place = trip;
  run = newStage(id, crypto.getRandomValues(new Uint32Array(1))[0], isHard);
  readyStage();
  show("playing");
  sound.start(run.plan.stage.theme);
}

/** What the field shows around a stage, new or brought back. */
function readyStage() {
  const { stage } = run.plan;
  rest = 0;
  wonFor = 0;
  shownBuild = "";
  $("mode").textContent = t.campaign.short[stage.goal.type];
  $("goal").hidden = false;
  say(`${map.goalText(stage)}|${t.campaign.stages[stage.id][1]}`);
}

/** A short message over the field; what comes after the bar is its second line. */
function say(text) {
  const [first, second = ""] = text.split("|");
  $("say").replaceChildren(...[first && Object.assign(document.createElement("b"), { textContent: first }), second && Object.assign(document.createElement("span"), { textContent: second })].filter(Boolean));
  sayUntil = run.time + 6;
}

function endStage() {
  const result = journey.record(campaign, run);
  campaign = result.progress;
  journey.save(storage, campaign);
  sound.stop();
  if (run.won) {
    show("cleared", map.cleared(run, result));
    result.stars.filter(Boolean).forEach((_, i) => setTimeout(() => { if (state === "cleared") sound.effect("star"); }, 250 + i * 320));
  } else {
    show("failed", map.failed(run));
    sound.effect("over");
  }
  map.paintPanel(panel);
  panel.querySelector(".main").focus({ preventScroll: true });
}

const PARADE = ["null", "dup", "out", "cache", "code", "leak", "thief", "mimic", "zero", "boss", "loop", "lock", "fork"];

/** The robot walks over the floor that becomes clean, followed by everyone it met. */
function showEnding() {
  trip = null;
  run = newRun(1);
  Object.assign(run, { finale: 0.01, moving: true });
  run.enemies = PARADE.map((kind, id) => ({ kind, id, x: 0, y: 0, r: KINDS[kind].r, hp: 1, full: 1, flash: 0, dash: 1, awake: true, anger: 0, guard: 0, wait: 0, loot: 0, pair: { alive: 1 } }));
  moveParade(0);
  show("ending", map.ending(campaign));
  sound.start("sheet");
  sound.muffle(false);
}

function moveParade(passed) {
  const seconds = Math.floor(run.finale / 1.7);
  run.finale += passed;
  run.time += passed;
  run.x += 80 * passed;
  let far = 40;
  for (const enemy of run.enemies) {
    far += enemy.r * 2 + 14;
    enemy.x = run.x - far;
    enemy.y = run.y + 12 - enemy.r * 0.6 - Math.abs(Math.sin(run.time * 5 + enemy.id)) * 9;
    if (enemy.x < run.x - 1500) enemy.x += 3000;
  }
  if (passed && Math.floor(run.finale / 1.7) > seconds) run.events.push({ type: "won", x: run.x + Math.sin(run.finale * 7) * 260, y: run.y - 60 });
}

function showPaused() {
  show("paused", screens.paused(run, sound.wanted));
}

const best = () => runs[0]?.score ?? 0;

function showTitle() {
  trip = null;
  const { stars } = campaign;
  show("title", screens.title(best(), campaign.ended ? t.campaign.finished : Object.keys(stars).length ? t.campaign.continueAt(journey.nextStage(campaign, false)) : "", todaysTwist(), install.isOffered()));
}

/** Leaves the run for the title screen. */
function toTitle() {
  sound.stop();
  run = opening();
  showTitle();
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
  else if (state === "map") showTitle();
  else if (["cleared", "failed", "ending"].includes(state)) showMap();
  else if (state === "gift") takeGift();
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

// a function, because the controls are created before there is a run
function isReady() {
  return state === "playing" && run.bomb?.left <= 0;
}

/** Throws the bomb at a place given from the robot. */
function drop(place) {
  if (isReady()) throwBomb(run, ...place.map((one) => Math.max(-BOMB.reach, Math.min(BOMB.reach, Math.round(one)))));
}

function showBomb() {
  const button = $("bomb");
  button.hidden = state !== "playing" || !run.bomb;
  $("field").classList.toggle("aiming", aim.isChosen());
  button.classList.toggle("chosen", aim.isChosen());
  if (button.hidden) return;
  const seconds = Math.max(0, Math.ceil(run.bomb.left));
  button.classList.toggle("ready", isReady());
  button.style.setProperty("--part", `${(1 - Math.max(0, run.bomb.left) / BOMB.wait) * 100}%`);
  if (button.lastElementChild.textContent === String(seconds || "")) return;
  button.lastElementChild.textContent = seconds || "";
  button.ariaLabel = t.bomb.label(seconds);
}

/** Explains the bomb, a moment after the boss that gives it is gone. */
function showGift() {
  hasSeenGift = true;
  rest = 0;
  show("gift", screens.gift(matchMedia("(pointer: coarse)").matches));
  demo = createDemo($("demo"), "bomb", 0, calm.matches);
  sound.effect("won");
}

function takeGift() {
  // a key or a click meant for the field must not close it by accident
  if (performance.now() - shownAt < 600) return;
  demo = null;
  show("playing");
  sound.carryOn();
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
    notify(t.noFull, 3000);
  }
}

function notify(text, wait) {
  $("notice").textContent = text;
  setTimeout(() => { if ($("notice").textContent === text) $("notice").textContent = ""; }, wait);
}

function frame(now) {
  const passed = Math.min(0.05, Math.max(0, now - before) / 1000);
  before = now;
  if (state === "playing") {
    rest += passed;
    for (; rest >= 1 / 60 && !run.choices && !run.over; rest -= 1 / 60) step(run, ...controls.move());
    sound.follow(run);
    if (run.won) wonFor += passed;
    if (trip && (run.over || wonFor > 1.7)) endStage();
    else if (run.over) {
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
    } else if (run.bomb && !hasSeenGift && run.time > run.bomb.since + 0.8) showGift();
    updateHud();
  }
  if (state === "ending") moveParade(calm.matches ? 0 : passed);
  if (state === "guide" || state === "gift") demo(passed);
  else if (state === "map") drawMap(passed);
  else if (state !== "scores" && state !== "daily") field.draw(run, ["playing", "over", "failed", "ending"].includes(state) ? passed : 0, { stick: state === "playing" ? controls.stick() : null, hud: ["playing", "choosing", "paused"].includes(state), isTitle: state === "title" || state === "ending", aim: isReady() ? aim.place() : null });
  requestAnimationFrame(frame);
}

/** The points still at risk, and the first COMMIT explained. */
function showDeal() {
  const { deal } = run;
  $("deal").textContent = deal?.pot ? t.deal.bonus(pending(deal), timesOf(deal)) : "";
  const isFacing = run.enemies.some(({ kind }) => KINDS[kind].isBoss); // the bar of a boss takes the place of the explanation
  if (isExplaining && (!deal?.spot || isFacing)) {
    isExplaining = false;
    if (deal) say("");
  }
  if (!deal?.spot || knowsCommit || isFacing) return;
  knowsCommit = isExplaining = true;
  say(`${t.deal.open}|${t.deal.how}`);
}

function updateHud() {
  $("score").textContent = run.plan ? map.counter(run) : run.score;
  showDeal();
  if (run.plan) $("goal").style.setProperty("--part", `${partOf(run) * 100}%`);
  if (run.time > sayUntil && $("say").firstChild) $("say").replaceChildren();
  $("clock").textContent = screens.clock(run.time);
  showBomb();
  const levels = Object.values({ ...run.upgrades, ...run.supers, ...run.combos }).join();
  if (levels !== shownBuild) {
    $("build").innerHTML = screens.build(run.upgrades);
    $("supers").innerHTML = screens.supers(run);
  }
  shownBuild = levels;
  const boss = run.enemies.find((enemy) => KINDS[enemy.kind].isBoss);
  $("boss").hidden = !boss;
  $("hud").classList.toggle("facing", Boolean(boss && run.plan));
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
  else if (button.dataset.world) {
    const { stages } = WORLDS[button.dataset.world];
    const open = stages.filter(({ id }) => journey.isOpen(campaign, id, place.isHard));
    showMap({ id: (open.find(({ id }) => !journey.starsIn(campaign, id, place.isHard)[0]) ?? open.at(-1) ?? stages[0]).id });
    focusOn(`[data-world="${button.dataset.world}"]`);
  } else if (button.dataset.stage) {
    showMap({ id: button.dataset.stage });
    focusOn(`[data-stage="${button.dataset.stage}"]`);
  } else if (button.dataset.hard) {
    const isHard = button.dataset.hard === "true";
    showMap({ isHard, id: journey.nextStage(campaign, isHard) });
    focusOn(`[data-hard="${isHard}"]`);
  } else if (button.dataset.skin) {
    campaign = { ...campaign, skin: button.dataset.skin };
    journey.save(storage, campaign);
    wear();
    showMap();
    focusOn(`[data-skin="${button.dataset.skin}"]`);
  } else if (button.dataset.do === "map") {
    if (state === "paused" && !isSure(button, t.campaign.leaveSure)) return;
    sound.stop();
    showMap();
  } else if (button.dataset.do === "menu") toTitle();
  else if (button.dataset.do === "stage") startStage(place);
  else if (button.dataset.do === "retry") startStage({ id: run.plan.stage.id, isHard: run.plan.isHard });
  else if (button.dataset.do === "next") showMap({ id: STAGES[STAGES.findIndex(({ id }) => id === place.id) + 1].id });
  else if (button.dataset.do === "ending") showEnding();
  else if (button.dataset.do === "continue") togglePause();
  else if (button.dataset.do === "take") takeGift();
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
    toTitle();
  }
  else if (button.dataset.do === "install") install.ask().then((asked) => { if (!asked) notify(t.installApple, 9000); });
  else if (button.dataset.do === "daily") openDaily();
  else if (button.dataset.do === "start-daily") startDaily();
  else if (button.dataset.do === "today") {
    list = "today";
    showScores();
  }
  else {
    // playing again and restarting keep the kind of run
    if (trip) {
      startStage(trip);
      return;
    }
    if (state === "title" || state === "scores") isDaily = false;
    if (isDaily) {
      startDaily();
      return;
    }
    start();
  }
});
const focusOn = (query) => panel.querySelector(query).focus({ preventScroll: true });
$("pause").addEventListener("click", togglePause);
$("full").addEventListener("click", () => { toggleFull(); $("full").blur(); });
$("full").hidden = !canFill || isInstalled;
$("profile").hidden = isInstalled;
$("sound").addEventListener("click", () => { toggleSound(); $("sound").blur(); });
speak(savedLanguage() ?? (navigator.language.startsWith("pt") ? "pt" : "en"));
translatePage();
wear();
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
    trip = saved.trip ?? null;
    if (trip) place = trip;
    run = replay(saved.seed, saved.log, saved.twist, trip ? newStage(trip.id, saved.seed, trip.isHard) : undefined);
    if (trip) readyStage();
    hasSeenGift = Boolean(run.bomb);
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
hot?.snapshot?.(() => (["playing", "paused", "choosing", "gift"].includes(state === "guide" ? from : state) ? { seed: run.seed, log: run.log, twist: run.twist, trip } : {}));
if (hot?.ready) hot.ready(resume);
else resume(hot?.data);

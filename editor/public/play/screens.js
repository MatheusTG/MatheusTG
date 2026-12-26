// The panels over the field, written as HTML. Only the names of the ranking come from other people.
import { ENTRIES, maxOf } from "./guide.js";
import { BOMB, BOSSES, CLOCK, COMBOS, HEARTS, KINDS, SUPERS, TWISTS, UPGRADES } from "./rules.js";
import { mine } from "./ranking.js";
import { TEXTS, language, t } from "./texts.js";

const ICONS = {
  rate: "M13 3 5 14h6l-1 7 8-11h-6z",
  multi: "M4 12h15M5 7l12-3M5 17l12 3",
  pierce: "M3 12h18M16 7l5 5-5 5M9 5v14",
  dmg: "M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3",
  speed: "M5 5l7 7-7 7M12 5l7 7-7 7",
  orbit: "M12 4a8 8 0 1 0 8 8M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M18 4h3v3h-3z",
  magnet: "M5 4v8a7 7 0 0 0 14 0V4h-5v8a2 2 0 0 1-4 0V4zM5 8h5M14 8h5",
  replica: "M4 9h9v8H4zM8 9V6M11 5h9v8h-4M15 5V2M7 13h.01M10 13h.01",
  collector: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  firewall: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
  turbo: "M4 17a9 9 0 1 1 16 0M12 14l4-5",
  backup: "M4 12a8 8 0 1 0 3-6M7 2v4h4M12 8v4l3 2",
  join: "M9 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12M15 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12",
  parallel: "M4 12h4l4-6h8M8 12l4 6h8M17 3l3 3-3 3M17 15l3 3-3 3",
  vacuum: "M12 12a2 2 0 1 1 2 2 5 5 0 1 1 3-6 8 8 0 1 1-9-4",
  truncate: "M4 6h16M4 11h6M14 11h6M4 16h3M17 16h3M12 9v11M9 17l3 3 3-3",
  move: "M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  cells: "M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5",
  deal: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12.5l3 3 5.5-6.5",
  bomb: "M10 8a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M6.8 14.5a3.2 3.2 0 0 1 3.2-3.2M14 9c1-3 2.5-4 4.5-3.5M20.5 2v1M22.5 6h-1M22 3l-.6.6",
  chest: "M4 11h16v8H4zM4 11V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2M12 10v4",
  scores: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 14v5M8 20h8",
  daily: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4",
  rain: "M5 14a4 4 0 0 1 1-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 1 7M8 17v3M12 16v5M16 17v3",
  outliers: "M12 3l2 6 6-2-4 5 4 5-6-2-2 6-2-6-6 2 4-5-4-5 6 2z",
  slow: "M7 3h10M7 21h10M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9s8 3 8 9",
  fragile: "M12 20C2 13 4 5 9 5c2 0 3 2 3 2s1-2 3-2c5 0 7 8-3 15zM12 7l-2 4 4 2-2 4",
  friday: "M12 3c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 3 2 3 4 2-3 1-7 1-10z",
  double: "M4 8h11v12H4zM9 8V4h11v12h-5",
  queue: "M4 5h16v4H4zM4 11h16v4H4zM4 17h16v4H4z",
  install: "M12 3v12M7 10l5 5 5-5M4 20h16",
  guide: "M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14",
  heal: "M12 20C2 13 4 5 9 5c2 0 3 2 3 2s1-2 3-2c5 0 7 8-3 15z",
};
ICONS.hearts = ICONS.heal;
const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;

const pips = (level, max, next = false) =>
  `<span class="pips" role="img" aria-label="${t.levelOf(level, max)}">${Array.from({ length: max }, (_, i) =>
    `<i class="${i < level ? "on" : next && i === level ? "next" : ""}"></i>`).join("")}</span>`;

const value = (id, level) => (id in SUPERS ? t.supers[id][1](SUPERS[id].amount(level)) : t.upgrades[id][1](UPGRADES[id].amount(level)));
const atMax = (id, level) => (level === maxOf(id) ? ` (${t.max})` : "");

export const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;

export const build = (levels) => Object.entries(UPGRADES).map(([id, { name, max }]) =>
  `<li class="${levels[id] === 0 ? "none" : levels[id] === max ? "full" : ""}">${icon(id)}<span>${name}</span><div class="pips">${
    Array.from({ length: max }, (_, i) => `<i class="${i < levels[id] ? "on" : ""}"></i>`).join("")}</div></li>`).join("");

const owned = (run) => Object.keys(COMBOS).filter((id) => run.combos[id]);

/** Only the super bonuses and the combinations the player already has. */
export const supers = (run) => Object.entries(SUPERS).filter(([id]) => run.supers[id]).map(([id, { name, max }]) =>
  `<li class="super">${icon(id)}<span>${name}</span><div class="pips">${
    Array.from({ length: max }, (_, i) => `<i class="${i < run.supers[id] ? "on" : ""}"></i>`).join("")}</div></li>`).join("")
  + owned(run).map((id) => `<li class="combo">${icon(id)}<span>${COMBOS[id].name}</span></li>`).join("");

const superLevels = (run) => Object.entries(SUPERS).filter(([id]) => run.supers[id]).map(([id, { name, max }]) =>
  `<li class="super">${icon(id)}<b>${name}</b>${pips(run.supers[id], max)}<em>${value(id, run.supers[id])}</em></li>`).join("");

const levels = (run) => `<ul class="levels">${run.bomb ? `<li class="combo">${icon("bomb")}<b>${BOMB.name}</b><small>${t.bomb.every(BOMB.wait)}</small></li>` : ""}${owned(run).map((id) => `<li class="combo">${icon(id)}<b>${COMBOS[id].name}</b><small>${t.combos[id]}</small></li>`).join("")}${superLevels(run)}${Object.entries(UPGRADES).map(([id, { name, max }]) =>
  `<li>${icon(id)}<b>${name}</b>${pips(run.upgrades[id], max)}<em>${value(id, run.upgrades[id])}${atMax(id, run.upgrades[id])}</em></li>`).join("")}</ul>`;

const sounds = ({ music, effects }) => `<button type="button" data-sound="music" aria-pressed="${music}">${t.music(music)}</button>
  <button type="button" data-sound="effects" aria-pressed="${effects}">${t.effects(effects)}</button>`;

/** The rule of today, before the challenge starts. */
export const challenge = (twist, left) => `${back()}<p class="tip"><b>${t.daily}</b></p><h2 class="twist">${icon(twist)}${t.twists[twist][0]}</h2>
  <p>${t.twists[twist][1]}</p><p>${t.scoresNote.today}<br>${countdown(left)}</p>
  <div class="row"><button type="button" class="main" data-do="start-daily">${t.play}</button><button type="button" data-do="today">${t.seeToday}</button></div>`;

const countdown = (left) => t.nextDaily(Math.floor(left / 3600), Math.floor((left % 3600) / 60));

/** `campaign` is how far the player is in it, and `twist` the rule of today, or nothing where there is no ranking. */
export const title = (best, campaign, twist, canInstall) => `<h1>Data Keeper</h1>
  <p>${t.slogan}</p>
  <div class="row"><button type="button" class="main" data-do="map">${t.campaign.title}<small>${campaign}</small></button><button type="button" data-do="play">${t.campaign.endless}</button></div>
  <p>${t.help}</p>
  <p class="sideways">${t.sideways}</p>
  ${best ? `<p><b>${t.yourBest(best)}</b></p>` : ""}
  <div class="menu"><button type="button" data-do="daily"${twist ? "" : " hidden"}>${icon("daily")}<span>${t.daily}<small>${twist ? t.twists[twist][0] : ""}</small></span></button><button type="button" data-do="scores">${icon("scores")}${t.scores}</button><button type="button" data-do="guide">${icon("guide")}${t.guide}</button><button type="button" data-do="install"${canInstall ? "" : " hidden"}>${icon("install")}${t.install}</button>
  <div role="group" aria-label="${t.language}">${Object.keys(TEXTS).map((one) =>
    `<button type="button" data-language="${one}" lang="${one}" aria-label="${{ en: "English", pt: "Português" }[one]}" aria-pressed="${one === language}">${one.toUpperCase()}</button>`).join("")}</div></div>
  <p class="credit">${t.credit}</p>`;

const back = () => `<button type="button" class="back" data-do="back">${t.back}</button>`;

const safe = (text) => String(text).replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt()};`);

const table = (columns, rows) => `<table><thead><tr><th>#</th>${columns.map((column) => `<th class="${column}">${t.columns[column]}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;

/** `latest` is the run that has just ended, if there is one. */
const deviceTable = (runs, latest) => table(["score", "time", "level", "cleaned", "date"], runs.map((run, i) =>
  `<tr${run === latest ? ' class="latest"' : ""}><td>${i + 1}</td><td class="score">${run.score}</td><td>${run.time ? clock(run.time) : "–"}</td><td>${run.level || "–"}</td><td class="cleaned">${run.cleaned || "–"}</td><td>${
    run.date ? new Date(run.date).toLocaleDateString(language, { day: "numeric", month: "short" }) : "–"}</td></tr>`));

/** The owner also gets the number of each account, and a button to remove it. */
const rankingTable = (rows) => table(["name", "score", "time", "level"], rows.map((row) => {
  const name = safe(row.name);
  const remove = row.account === undefined ? "" : `<button type="button" class="remove" data-block="${Number(row.account)}" aria-label="${t.block(name)}">✕</button> `;
  return `<tr${row.mine ? ' class="latest"' : ""}><td>${Number(row.place)}</td><td class="name">${remove}<a href="https://github.com/${name}" target="_blank" rel="noopener">${name}</a></td><td class="score">${Number(row.score)}</td><td>${clock(Number(row.seconds))}</td><td>${Number(row.level)}</td></tr>`;
}));

const account = ({ me }) => (me
  ? `<p>${t.signedIn(safe(me))}</p><div class="row small"><button type="button" data-do="sign-out">${t.signOut}</button><button type="button" data-do="forget">${t.forget}</button></div>`
  : `<p>${t.signInNote}</p><div class="row small"><button type="button" data-do="sign-in">${t.signIn}</button></div>`);

/** Without a board, there is no server to have a ranking, only the runs of this device. */
export const scores = ({ list, runs, latest, board, note, left }) => {
  const twist = TWISTS[board?.daily.twist];
  const isDevice = !board || list === "device";
  const rows = isDevice ? runs : board[list];
  return `${back()}<h2>${t.scores}</h2>${note ? `<p class="tip">${note}</p>` : ""}
  ${board ? `<div class="tabs">${["today", "all", "week", "device"].map((one) => `<button type="button" data-list="${one}" aria-pressed="${one === list}">${t.lists[one]}</button>`).join("")}</div>` : ""}
  ${isDevice || list !== "today" ? "" : `<h3 class="twist">${icon(twist)}${t.twists[twist][0]}</h3>`}
  <p>${rows.length ? t.scoresNote[isDevice ? "device" : list] : isDevice ? t.noScores : t.noRanking}${isDevice || list !== "today" ? "" : `<br>${countdown(left)}`}</p>
  ${rows.length ? (isDevice ? deviceTable(rows, latest) : rankingTable(rows)) : ""}
  <div class="row"><button type="button" class="main" data-do="${!isDevice && list === "today" ? "daily" : "play"}">${t.play}</button></div>
  ${isDevice ? "" : account(board)}`;
};

/** What happened to the run that has just ended, on its way to the ranking. */
export const sending = (status, board, isDaily) => ({
  none: "",
  offer: () => `<button type="button" data-do="save">${t.saveRun}</button><small>${t.signInNote}</small>`,
  sending: () => t.sending,
  sent: () => (isDaily ? (mine(board, "today") ? t.sentToday(mine(board, "today").place) : t.sentYesterday) : t.sent(mine(board, "all")?.place)),
  notBest: () => (isDaily ? t.notBestToday(mine(board, "today")?.score) : t.notBest(mine(board, "week")?.score)),
  failed: () => `${t.failed} <button type="button" data-do="save">${t.tryAgain}</button>`,
  changed: () => t.changed,
  refused: () => t.refused,
}[status] || String)();

const nameOf = (id) => (id === "heal" ? "ROLLBACK" : (UPGRADES[id] ?? SUPERS[id] ?? COMBOS[id])?.name ?? (t.basics[id] ?? t.enemies[id] ?? t.bosses[id] ?? t.twists[id])[0]);
const picture = (id) => (id in KINDS ? `<canvas width="88" height="88" data-portrait="${id}"></canvas>` : icon(id));

function details(id, level) {
  if (id in t.basics) return `<p>${t.basics[id][1]}</p>`;
  if (id in t.twists) return `<p>${t.twists[id][1]}</p><p class="facts"><span>${t.days[TWISTS.indexOf(id)]}</span></p>`;
  if (id in KINDS) {
    const [, text, tip] = t.enemies[id] ?? t.bosses[id], { points, grown, from } = KINDS[id];
    return `<p>${text}</p><p class="tip">${tip}</p><p class="facts"><span>${id in t.bosses ? t.bossOf(BOSSES.indexOf(id) + 1, BOSSES.length) : from ? t.from(clock(Math.round(from / CLOCK))) : t.start}</span><span>${grown ? t.pointsGrown(points, grown) : (id === "lock" ? t.pointsEach : t.points)(points)}</span></p>`;
  }
  if (id in COMBOS) return `<p>${t.combos[id]}.</p><p class="facts"><span>${t.needs(COMBOS[id].of.map(nameOf))}</span></p><p class="origin">${t.origins[id]}</p>`;
  const max = maxOf(id);
  return `<p>${(t.upgrades[id] ?? t.supers[id])[0]}.</p>
    ${max > 1 ? `<div class="steps">${Array.from({ length: max }, (_, i) => `<button type="button" data-level="${i + 1}" aria-label="${t.seeLevel(i + 1)}" aria-pressed="${i + 1 === level}">${i + 1}</button>`).join("")}</div>` : ""}
    <p class="facts"><span>${max ? `${value(id, level)}${max > 1 ? atMax(id, level) : ""}` : t.upgrades.heal[1]()}</span></p><p class="origin">${t.origins[id]}</p>`;
}

export const guide = ({ tab, id, level }) => `${back()}<h2>${t.guide}</h2>
  <div class="tabs">${Object.keys(ENTRIES).map((one) => `<button type="button" data-tab="${one}" aria-pressed="${one === tab}">${t.tabs[one]}</button>`).join("")}</div>
  <p>${t.about[tab]}</p>
  <div class="guide ${tab}"><div class="entries">${ENTRIES[tab].map((one) =>
    `<button type="button" data-entry="${one}" aria-pressed="${one === id}">${picture(one)}<span>${nameOf(one)}</span></button>`).join("")}</div>
  <section><canvas id="demo" aria-hidden="true"></canvas><div class="about"><h3>${nameOf(id)}</h3>${details(id, level)}</div></section></div>`;

const isSuper = (run) => run.choices[0] in SUPERS;

export const upgrade = (run) => `<h2>${isSuper(run) ? (run.time ? t.pickSuper : t.pickStart) : t.pickUpgrade(run.level)}</h2>
  <div class="cards${isSuper(run) ? " gold" : ""}">${run.choices.map((id, i) => {
    if (id === "heal") {
      return card(i, id, "ROLLBACK", t.upgrades.heal[0], t.hearts(run.hearts, Math.min(HEARTS, run.hearts + 2), HEARTS));
    }
    if (id in COMBOS) return card(i, id, COMBOS[id].name, t.combos[id], `${t.combo}: ${COMBOS[id].of.map(nameOf).join(" + ")}`, "combo");
    const { name, max } = UPGRADES[id] ?? SUPERS[id], level = run.upgrades[id] ?? run.supers[id];
    return card(i, id, name, (t.upgrades[id] ?? t.supers[id])[0], `${pips(level, max, true)} ${level || id in UPGRADES ? `${value(id, level)} → ` : ""}${value(id, level + 1)}${atMax(id, level + 1)}${hints(run, id)}`);
  }).join("")}</div>`;

/** The combinations this upgrade leads to, once the player has the other half. */
const hints = (run, id) => Object.entries(COMBOS).filter(([combo, { of }]) => of.includes(id) && !run.combos[combo] && run.upgrades[of.find((one) => one !== id)])
  .map(([, { name, of }]) => `<em>${t.leadsTo(nameOf(of.find((one) => one !== id)), name)}</em>`).join("");

const card = (i, id, name, text, now, look = "") => `<button type="button" class="${look}" data-pick="${i}"><kbd>${i + 1}</kbd>${icon(id)}
  <span><b>${name}</b><small>${text}</small><span class="now">${now}</span></span></button>`;

/** What the player wins with the fourth boss. */
export const gift = (isTouch) => `<p class="tip"><b>${t.bomb.won}</b></p><h2 class="twist">${icon("bomb")}${BOMB.name}</h2>
  <div class="won"><canvas id="demo" aria-hidden="true"></canvas>
  <div><p>${t.bomb.text(BOMB.wait)}</p><p><b>${isTouch ? t.bomb.touch : t.bomb.mouse}</b></p>
  <div class="row"><button type="button" class="main" data-do="take">${t.bomb.take}</button></div></div></div>`;

export const paused = (run, wanted) => `<h2>${t.paused}</h2>
  <div class="choices"><div class="row"><button type="button" class="main" data-do="continue">${t.resume}</button><button type="button" data-do="play">${t.restart}</button><button type="button" data-do="guide">${t.guide}</button><button type="button" data-do="${run.plan ? "map" : "title"}">${run.plan ? t.campaign.map : t.menu}</button></div>
  <div class="row">${sounds(wanted)}</div></div>${levels(run)}`;

export const over = (run, best, isRecord) => `<div class="sides"><div><h2>${isRecord ? t.record : t.over}</h2>
  <p class="big">${run.score}</p>
  <p>${t.summary(run.level, run.cleaned, clock(run.time))}${isRecord ? "" : ` ${t.bestIs(best)}`}</p>
  ${run.deal?.lost ? `<p class="lost">${t.deal.lost(run.deal.lost)}</p>` : ""}
  <div id="sending" role="status"></div>
  <div class="row"><button type="button" class="main" data-do="play">${t.again}</button><button type="button" data-do="scores">${t.scores}</button><button type="button" data-do="title">${t.menu}</button></div></div>
  <div>${levels(run)}</div></div>`;

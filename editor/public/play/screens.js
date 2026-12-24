// The panels over the field, written as HTML. Nothing here comes from other people.
import { HEARTS, SUPERS, UPGRADES } from "./rules.js";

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
  heal: "M12 20C2 13 4 5 9 5c2 0 3 2 3 2s1-2 3-2c5 0 7 8-3 15z",
};
const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;

const pips = (level, max, next = false) =>
  `<span class="pips" role="img" aria-label="Level ${level} of ${max}">${Array.from({ length: max }, (_, i) =>
    `<i class="${i < level ? "on" : next && i === level ? "next" : ""}"></i>`).join("")}</span>`;

export const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;

export const build = (levels) => Object.entries(UPGRADES).map(([id, { name, max }]) =>
  `<li class="${levels[id] === 0 ? "none" : levels[id] === max ? "full" : ""}">${icon(id)}<span>${name}</span><div class="pips">${
    Array.from({ length: max }, (_, i) => `<i class="${i < levels[id] ? "on" : ""}"></i>`).join("")}</div></li>`).join("");

/** Only the super bonuses the player already has. */
export const supers = (owned) => Object.entries(SUPERS).filter(([id]) => owned[id]).map(([id, { name, max }]) =>
  `<li class="super">${icon(id)}<span>${name}</span><div class="pips">${
    Array.from({ length: max }, (_, i) => `<i class="${i < owned[id] ? "on" : ""}"></i>`).join("")}</div></li>`).join("");

const superLevels = (run) => Object.entries(SUPERS).filter(([id]) => run.supers[id]).map(([id, { name, max, value }]) =>
  `<li class="super">${icon(id)}<b>${name}</b>${pips(run.supers[id], max)}<em>${value(run.supers[id])}</em></li>`).join("");

const levels = (run) => `<ul class="levels">${superLevels(run)}${Object.entries(UPGRADES).map(([id, { name, max, value }]) =>
  `<li>${icon(id)}<b>${name}</b>${pips(run.upgrades[id], max)}<em>${value(run.upgrades[id])}${
    run.upgrades[id] === max ? " (max)" : ""}</em></li>`).join("")}</ul>`;

const sounds = ({ music, effects }) => `<button type="button" data-sound="music" aria-pressed="${music}">Music: ${music ? "on" : "off"}</button>
  <button type="button" data-sound="effects" aria-pressed="${effects}">Effects: ${effects ? "on" : "off"}</button>`;

export const title = (best) => `<h1>Data Keeper</h1>
  <p>Clean the dirty data. Survive as long as you can.</p>
  <div class="row"><button type="button" class="main" data-do="play">Play</button><button type="button" data-do="full">Play full screen</button></div>
  <p>Walk with WASD or the arrows, or drag your finger. The robot shoots by itself. Pick up clean cells to level up.</p>
  ${best ? `<p><b>Your best: ${best}</b></p>` : ""}`;

const isSuper = (run) => run.choices[0] in SUPERS;

export const upgrade = (run) => `<h2>${isSuper(run) ? "Boss chest: pick a super bonus" : `Level ${run.level}: pick an upgrade`}</h2>
  <div class="cards${isSuper(run) ? " gold" : ""}">${run.choices.map((id, i) => {
    if (id === "heal") {
      return card(i, id, "ROLLBACK", "Recover hearts", `${run.hearts} → ${Math.min(HEARTS, run.hearts + 2)} of ${HEARTS} hearts`);
    }
    const { name, text, max, value } = UPGRADES[id] ?? SUPERS[id], level = run.upgrades[id] ?? run.supers[id];
    return card(i, id, name, text, `${pips(level, max, true)} ${level || id in UPGRADES ? `${value(level)} → ` : ""}${value(level + 1)}${level + 1 === max ? " (max)" : ""}`);
  }).join("")}</div>`;

const card = (i, id, name, text, now) => `<button type="button" data-pick="${i}"><kbd>${i + 1}</kbd>${icon(id)}
  <span><b>${name}</b><small>${text}</small><span class="now">${now}</span></span></button>`;

export const paused = (run, wanted) => `<h2>Paused</h2>${levels(run)}
  <div class="row"><button type="button" class="main" data-do="continue">Continue</button><button type="button" data-do="play">Restart</button></div>
  <div class="row">${sounds(wanted)}</div>`;

export const over = (run, best, isRecord) => `<h2>${isRecord ? "New best!" : "The data got you"}</h2>
  <p class="big">${run.score}</p>
  <p>Level ${run.level}, ${run.cleaned} dirty values cleaned in ${clock(run.time)}.${isRecord ? "" : ` Your best is ${best}.`}</p>
  <div class="row"><button type="button" class="main" data-do="play">Play again</button></div>${levels(run)}`;

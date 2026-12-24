// How far the player went in the campaign, kept in this browser.
import { STAGES, starsOf } from "./campaign.js";

const KEY = "data-keeper-campaign";

/** The colors of the robot, by how many stars open them. */
export const SKINS = [
  { id: "classic", stars: 0, body: "#fff", visor: "#0b3b40", eyes: "#7ff0e2", tip: "#ff6b57" },
  { id: "mint", stars: 8, body: "#7ff0e2", visor: "#0b3b40", eyes: "#fff", tip: "#ffd84d" },
  { id: "coral", stars: 18, body: "#ff8a76", visor: "#3a0f14", eyes: "#ffe48a", tip: "#fff" },
  { id: "gold", stars: 32, body: "#ffd84d", visor: "#4a2c00", eyes: "#fff", tip: "#ff6b57" },
  { id: "violet", stars: 48, body: "#a48bff", visor: "#1c1440", eyes: "#7ff0e2", tip: "#ffd84d" },
  { id: "terminal", stars: 62, body: "#5d7468", visor: "#07130d", eyes: "#6dff8f", tip: "#6dff8f" },
  { id: "rainbow", stars: 75, body: null, visor: "#1c0810", eyes: "#fff", tip: "#fff" },
];

const NEW = { stars: {}, hard: {}, best: {}, cleaned: 0, time: 0, tries: 0, skin: "classic", ended: false };
const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
const known = (value, clean) => Object.fromEntries(STAGES.filter(({ id }) => isObject(value) && value[id]).map(({ id }) => [id, clean(value[id])]));
const three = (stars) => [0, 1, 2].map((i) => Boolean(Array.isArray(stars) && stars[i]));

export function read(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!isObject(saved)) return { ...NEW };
    return {
      stars: known(saved.stars, three), hard: known(saved.hard, three), best: known(saved.best, (time) => Number(time) || 0),
      cleaned: Number(saved.cleaned) || 0, time: Number(saved.time) || 0, tries: Number(saved.tries) || 0,
      skin: SKINS.some(({ id }) => id === saved.skin) ? saved.skin : "classic", ended: saved.ended === true,
    };
  } catch {
    return { ...NEW }; // nothing saved, or it can't be read
  }
}

export function save(storage, progress) {
  try { storage.setItem(KEY, JSON.stringify(progress)); } catch { /* it lasts while the page is open */ }
}

const listOf = (progress, isHard) => progress[isHard ? "hard" : "stars"];
export const starsIn = (progress, id, isHard) => listOf(progress, isHard)[id] ?? [false, false, false];
const count = (list) => Object.values(list).flat().filter(Boolean).length;
export const total = (progress) => count(progress.stars) + count(progress.hard);

/** The first stage, and each one after a stage that was passed. */
export function isOpen(progress, id, isHard) {
  const index = STAGES.findIndex((stage) => stage.id === id);
  return (!isHard || progress.ended) && (index === 0 || starsIn(progress, STAGES[index - 1].id, isHard)[0]);
}

/** The first open stage that is still to pass, or the last one. */
export const nextStage = (progress, isHard) => (STAGES.find(({ id }) => !starsIn(progress, id, isHard)[0]) ?? STAGES.at(-1)).id;

export const skinsOpen = (progress) => SKINS.filter(({ stars }) => total(progress) >= stars);

/** The progress after this run, and what it brought. */
export function record(progress, run) {
  const { stage: { id }, isHard } = run.plan, list = isHard ? "hard" : "stars";
  const next = { ...progress, cleaned: progress.cleaned + run.cleaned, time: progress.time + run.time, tries: progress.tries + 1 };
  if (!run.won) return { progress: next, stars: [false, false, false], fresh: [false, false, false], skins: [], isRecord: false, isEnd: false };
  const before = starsIn(progress, id, isHard), stars = starsOf(run);
  next[list] = { ...progress[list], [id]: stars.map((star, i) => star || before[i]) };
  const best = progress.best[id], isRecord = !isHard && (!best || run.time < best);
  if (isRecord) next.best = { ...progress.best, [id]: Math.round(run.time * 10) / 10 };
  const isEnd = id === STAGES.at(-1).id;
  if (isEnd) next.ended = true;
  return { progress: next, stars, fresh: stars.map((star, i) => star && !before[i]), skins: skinsOpen(next).filter((skin) => total(progress) < skin.stars), isRecord: isRecord && Boolean(best), isEnd };
}

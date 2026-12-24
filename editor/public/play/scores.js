// The best runs, kept in this browser.
const KEY = "data-keeper-runs", OLD_KEY = "data-keeper-best"; // the old one had only the best score
const LIMIT = 10;

const clean = (run) => ({
  score: Number(run.score) || 0, time: Number(run.time) || 0, level: Number(run.level) || 0,
  cleaned: Number(run.cleaned) || 0, date: Number(run.date) || 0,
});

/** The best runs with this one, if it is among them. */
export const add = (runs, run) => [...runs, run].sort((a, b) => b.score - a.score).slice(0, LIMIT);

export function read(storage) {
  let runs = [];
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (Array.isArray(saved)) runs = saved.map(clean);
  } catch { /* nothing saved, or it can't be read */ }
  try {
    const old = Number(storage.getItem(OLD_KEY)) || 0;
    if (old > (runs[0]?.score ?? 0)) runs = add(runs, clean({ score: old }));
  } catch { /* no access to what is saved */ }
  return runs;
}

export function save(storage, runs) {
  try { storage.setItem(KEY, JSON.stringify(runs)); } catch { /* they last while the page is open */ }
}

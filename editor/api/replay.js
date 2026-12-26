// Plays a run of the game again to find out its real score. Only api/scores.py can ask for it.
import { createHmac, timingSafeEqual } from "node:crypto";
import { BOMB, TWISTS, choose, newRun, step, throwBomb } from "../public/play/rules.js";

const LONGEST = 40 * 60 * 60; // steps in 40 minutes, much more than anyone survives
const isWhole = (number, lowest, highest) => Number.isInteger(number) && number >= lowest && number <= highest;

/** The result of a run that ended, or null if nobody could have played it. */
export function check(seed, log, twist = null) {
  if (!isWhole(seed, 0, 0xffffffff) || !Array.isArray(log)) return null;
  const run = newRun(seed, twist === null ? null : TWISTS[twist]);
  for (const entry of log) {
    if (!Array.isArray(entry) || run.over) return null;
    const [first, x, y] = entry;
    if (entry.length === 1) {
      if (!isWhole(first, 0, 2) || !choose(run, first)) return null;
    } else if (entry.length === 2) {
      if (!isWhole(first, -BOMB.reach, BOMB.reach) || !isWhole(x, -BOMB.reach, BOMB.reach) || !throwBomb(run, first, x)) return null;
    } else {
      if (entry.length !== 3 || !isWhole(first, 1, LONGEST - run.ticks) || !isWhole(x, -16, 16) || !isWhole(y, -16, 16)) return null;
      for (let i = 0; i < first; i++) {
        if (run.over || run.choices) return null;
        step(run, x, y);
        run.events = [];
      }
    }
  }
  return run.over ? { score: run.score, seconds: Math.floor(run.time), level: run.level, cleaned: run.cleaned } : null;
}

export function isSigned(text, signature) {
  if (!process.env.SESSION_KEY || typeof text !== "string" || typeof signature !== "string") return false;
  const right = createHmac("sha256", process.env.SESSION_KEY).update(`replay:${text}`).digest("hex");
  return signature.length === right.length && timingSafeEqual(Buffer.from(signature), Buffer.from(right));
}

export default function handler(request, response) {
  const { text, signature } = request.body ?? {};
  if (request.method !== "POST" || !isSigned(text, signature)) {
    response.status(403).json({ error: "only the server can ask for this" });
    return;
  }
  const { seed, log, twist } = JSON.parse(text);
  response.status(200).json(check(seed, log, twist));
}

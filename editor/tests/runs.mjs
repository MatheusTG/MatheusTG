// Prints complete runs for the tests of the ranking. After the seed goes the day of the week, for a
// run of the daily challenge: node tests/runs.mjs 1 2:0
import { TWISTS, autopilot, choose, newRun, step } from "../public/play/rules.js";

const runs = process.argv.slice(2).map((argument) => {
  const [seed, day] = argument.split(":");
  const run = newRun(Number(seed), TWISTS[day] ?? null);
  let move = [0, 0];
  while (!run.over) {
    if (run.choices) choose(run, 0);
    if (run.ticks % 6 === 0) move = autopilot(run);
    step(run, ...(run.time > 30 ? [0, 0] : move)); // stops after a while, to end soon
    run.events = [];
  }
  return { seed: run.seed, log: run.log, score: run.score, seconds: Math.floor(run.time) };
});
console.log(JSON.stringify(runs));

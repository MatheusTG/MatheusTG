// A simple player that also looks at the goal of the stage. It is for the tests and to measure the difficulty.
import { patchesIn, target } from "../public/play/campaign.js";
import { SUPERS, UPGRADES, autopilot, choose, step } from "../public/play/rules.js";

const ORDER = ["join", "truncate", "parallel", "vacuum", "heal", "dmg", "rate", "multi", "pierce", "orbit", "speed", "magnet", "replica", "collector", "turbo", "firewall", "backup"];

function pilot(run) {
  let [x, y] = autopilot(run).map((part) => part / 16);
  const { scene } = run;
  const pull = (tx, ty, weight) => {
    const dx = tx - run.x, dy = ty - run.y, far = Math.hypot(dx, dy) || 1;
    x += (dx / far) * weight;
    y += (dy / far) * weight;
  };
  const place = target(run);
  if (scene.nodes && place) pull(place.x, place.y, Math.hypot(place.x - run.x, place.y - run.y) > 45 ? 0.9 : 0);
  if (scene.server) pull(scene.server.x, scene.server.y, Math.hypot(place.x - run.x, place.y - run.y) > 130 ? 1 : 0);
  if (scene.wall) {
    x += 1.3;
    y += -run.y / 500;
  }
  if (scene.arena) {
    const { arena } = scene, near = Math.hypot(run.x - arena.x, run.y - arena.y) / arena.r;
    if (near > 0.7) pull(arena.x, arena.y, near > 0.88 ? 3 : 1);
  }
  for (const lane of scene.lanes) {
    const away = (lane.isHorizontal ? run.y : run.x) - lane.at;
    if (Math.abs(away) < 60) lane.isHorizontal ? y += away < 0 ? -1.6 : 1.6 : x += away < 0 ? -1.6 : 1.6;
  }
  if (run.plan.stage.lag) for (const patch of patchesIn(run.x - 60, run.y - 60, 120, 120)) if (Math.hypot(patch.x - run.x, patch.y - run.y) < patch.r + 30) pull(patch.x, patch.y, -0.5);
  const size = Math.hypot(x, y);
  return size > 0.15 ? [Math.round((x / size) * 16), Math.round((y / size) * 16)] : [0, 0];
}

/** Plays until the stage ends, or gives up after this many seconds. */
export function playStage(run, limit = 400) {
  while (!run.over && !run.won && run.time < limit) {
    if (run.choices) choose(run, run.choices.map((id, i) => [ORDER.indexOf(id), i]).sort((a, b) => a[0] - b[0])[0][1]);
    step(run, ...pilot(run));
    run.events = [];
  }
  return run;
}
export { ORDER, SUPERS, UPGRADES, pilot };

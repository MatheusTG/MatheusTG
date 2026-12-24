import assert from "node:assert/strict";
import test from "node:test";
import { createRanking, isWorthSending } from "../public/play/ranking.js";
import * as screens from "../public/play/screens.js";

const row = (more) => ({ place: 1, name: "ana", score: 90, seconds: 61, level: 3, mine: false, ...more });
const board = (more) => ({ me: "ana", ticket: { seed: 5, signed: "5:1.x" }, daily: { seed: 9, signed: "9:1.x", twist: 0, left: 3700 }, today: [], all: [row()], week: [row()], ...more });
const answer = (status, content) => async () => ({ ok: status === 200, status, json: async () => content });

test("each ticket is for one run", async () => {
  const ranking = createRanking(null, answer(200, board()));
  await ranking.load();
  assert.equal(ranking.takeTicket().seed, 5);
  assert.equal(ranking.takeTicket(), null);
});

test("without a server the game goes on without a ranking", async () => {
  for (const ask of [answer(404), async () => { throw new TypeError("offline"); }]) {
    const ranking = createRanking(null, ask);
    await ranking.load();
    assert.equal(ranking.board, null);
    assert.equal(ranking.takeTicket(), null);
    assert.equal(await ranking.tell({ sign_out: true }), false);
  }
  assert.doesNotMatch(screens.scores({ list: "all", runs: [], latest: null, board: null }), /data-list|sign-in/);
});

test("what happens to a run that is sent", async () => {
  const expected = { 200: "sent", 400: "refused", 403: "refused", 409: "changed", 401: "failed", 429: "failed", 500: "failed" };
  for (const [status, result] of Object.entries(expected)) {
    assert.equal(await createRanking(null, answer(Number(status), board())).send({}), result, status);
  }
});

test("a run waits while the player signs in, and only once", () => {
  const saved = {};
  const ranking = createRanking({ getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; }, removeItem: (key) => { delete saved[key]; } });
  ranking.keep({ score: 7 });
  assert.deepEqual(ranking.takeKept(), { score: 7 });
  assert.equal(ranking.takeKept(), null);
});

test("only a run better than the best of the week goes to the ranking", () => {
  const mine = board({ week: [row({ mine: true })] });
  assert.equal(isWorthSending(mine, { score: 90 }), false);
  assert.equal(isWorthSending(mine, { score: 91 }), true);
  assert.equal(isWorthSending(board(), { score: 1 }), true);
});

test("a name can't become part of the page", () => {
  const all = [row({ name: '<img src=x onerror="alert(1)">' })];
  assert.doesNotMatch(screens.scores({ list: "all", runs: [], latest: null, board: board({ all }) }), /<img/);
});

test("only the owner sees the buttons that remove a player", () => {
  const show = (all) => screens.scores({ list: "all", runs: [], latest: null, board: board({ all }) });
  assert.doesNotMatch(show([row()]), /data-block/);
  assert.match(show([row({ account: 12 })]), /data-block="12"/);
});

test("the daily challenge has its own list and ends when the day does", async () => {
  const today = [row({ mine: true, place: 2, score: 40 })];
  assert.equal(isWorthSending(board({ today }), { daily: "x", score: 41 }), true);
  assert.equal(isWorthSending(board({ today }), { daily: "x", score: 40 }), false);
  assert.match(screens.sending("sent", board({ today }), true), /number 2 in today/);
  assert.match(screens.sending("sent", board(), true), /yesterday/);
  assert.match(screens.scores({ list: "today", runs: [], latest: null, board: board({ today }), left: 3700 }), /in 1 h 1 min[^]*data-do="daily"/);
  const ranking = createRanking(null, answer(200, board()));
  assert.equal(ranking.daily, null);
  await ranking.load();
  assert.equal(ranking.daily.seed, 9);
  const late = createRanking(null, answer(200, board({ daily: { seed: 9, signed: "", twist: 0, left: 0 } })));
  await late.load();
  assert.equal(late.daily, null);
});

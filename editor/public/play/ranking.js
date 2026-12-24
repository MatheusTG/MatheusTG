// Talks to the server about the ranking of everyone. Where there is no server, the game goes on without it.
const ADDRESS = "api/scores", PENDING = "data-keeper-pending";
export const SIGN_IN = "api/login?to=game";

export function createRanking(storage, ask = (...request) => fetch(...request)) {
  let board = null; // what the server said last
  let ticket = null; // for the next run
  let endsAt = 0; // when the challenge of today does

  function take(answer) {
    ticket = answer.ticket;
    endsAt = Date.now() + answer.daily.left * 1000;
    board = answer;
  }

  async function post(body) {
    return ask(ADDRESS, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }

  return {
    get board() { return board; },

    async load() {
      try {
        const response = await ask(ADDRESS);
        if (response.ok) take(await response.json());
      } catch { /* no server here, or no connection */ }
    },

    /** The challenge of today, or null if it is not known, as when the page stayed open since yesterday. */
    get daily() { return board && Date.now() < endsAt ? board.daily : null; },

    /** Seconds until the next challenge. */
    get left() { return Math.max(0, (endsAt - Date.now()) / 1000); },

    /** Each ticket is for one run. Without one, the run stays out of the ranking. */
    takeTicket() {
      const taken = ticket;
      ticket = null;
      return taken;
    },

    /** Returns "sent", "changed", "refused" or "failed", when it is worth trying again. */
    async send(entry) {
      try {
        const response = await post(entry);
        if (response.ok) take(await response.json());
        if (response.ok) return "sent";
        if (response.status === 401 && board) board.me = null;
        return response.status === 409 ? "changed" : [400, 403].includes(response.status) ? "refused" : "failed";
      } catch {
        return "failed";
      }
    },

    /** Returns whether it worked. */
    async tell(request) {
      try {
        const { ok } = await post(request);
        await this.load();
        return ok;
      } catch {
        return false;
      }
    },

    /** Keeps the run while the player goes to GitHub and comes back. */
    keep(entry) {
      try { storage.setItem(PENDING, JSON.stringify(entry)); } catch { /* this one won't enter the ranking */ }
    },

    takeKept() {
      try {
        const kept = JSON.parse(storage.getItem(PENDING));
        storage.removeItem(PENDING);
        return kept;
      } catch {
        return null;
      }
    },
  };
}

/** The row of the player in one of the lists. */
export const mine = (board, list) => board[list].find((row) => row.mine);

/** Whether this run changes the place of the player. */
export const isWorthSending = (board, { daily, score }) => score > (mine(board, daily ? "today" : "week")?.score ?? 0);

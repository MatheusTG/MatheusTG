// Talks to the server about the ranking of everyone. Where there is no server, the game goes on without it.
const ADDRESS = "api/scores", PENDING = "data-keeper-pending";
export const SIGN_IN = "api/login?to=game";

export function createRanking(storage, ask = (...request) => fetch(...request)) {
  let board = null; // what the server said last
  let ticket = null; // for the next run

  function take(answer) {
    ticket = answer.ticket;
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

/** Whether this run changes the place of the player in one of the lists. */
export const isWorthSending = (board, score) => score > (board.week.find((row) => row.mine)?.score ?? 0);

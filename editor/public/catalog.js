import { el, label, plural } from "./dom.js";

const places = (draft, piece) => draft.get("order").filter((name) => name === piece).length;

/** Every piece by group, with the design in use: a summary of the whole README. */
export function pieceList(pieces, draft, current, open) {
  const groups = Map.groupBy(Object.keys(pieces), (piece) => pieces[piece].group);
  return [...groups].map(([group, names]) =>
    el("section", {},
      el("h3", { textContent: group }),
      ...names.map((piece) => {
        const added = places(draft, piece) > 0;
        const designs = Object.keys(pieces[piece].designs).length;
        return el("button", {
          type: "button", className: `entry${added ? " added" : ""}`, ariaCurrent: piece === current,
          dataset: { entry: piece }, onclick: () => open(piece),
        },
          el("span", { className: "name", textContent: label(piece) }),
          el("span", { className: "total", textContent: plural(designs, "design") }),
          el("span", {
            className: "state",
            textContent: added ? `Using ${label(draft.design(piece))}` : "Not in the README",
          }),
        );
      }),
    ),
  );
}

/**
 * The designs of one piece. "can" says what this person may do, "picture" draws a design
 * and "act" has what the buttons do.
 */
export function designList(pieces, draft, piece, can, picture, act) {
  const count = places(draft, piece);
  const inUse = draft.design(piece);
  const refusal = count === 0 && can.full ? "No place left" : "Only the owner can use it";
  const cards = Object.keys(pieces[piece].designs).map((design) => {
    const current = count > 0 && design === inUse;
    const allowed = (count > 0 || can.add) && (design === inUse || can.change);
    const action = current ? "In use" : count > 0 ? "Use this one" : "Add to the README";
    return el("button", {
      type: "button", className: "design", ariaPressed: current, disabled: !allowed,
      dataset: { choice: design }, onclick: () => !current && act.choose(piece, design),
    },
      picture(piece, design),
      el("span", { className: "name", textContent: label(design) }),
      el("span", { className: "action", textContent: allowed ? action : refusal }),
    );
  });
  const times = count > 1 ? `In the README ${count} times, always with the same design` : "In the README";
  return [
    el("div", { className: "about" },
      el("div", {},
        el("h3", { textContent: label(piece) }),
        el("p", {
          className: "note",
          textContent: count > 0 ? times : can.full ? "All places are taken: remove a piece first" : "Not in the README yet",
        }),
      ),
      count > 0 && can.add
        ? el("button", { type: "button", id: "add-again", textContent: "Add again", onclick: () => act.add(piece) })
        : null,
      count > 0 && can.remove
        ? el("button", { type: "button", textContent: "Remove", onclick: () => act.remove(piece) })
        : null,
    ),
    el("div", { className: "designs" }, ...cards),
  ];
}

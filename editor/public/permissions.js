import { el, label } from "./dom.js";

const LEVELS = { blocked: "Only me", review: "I approve", free: "Right away" };
const FILTERS = { all: "All", open: "Open to visitors", used: "In the README" };

const CHOICES = ["shown", "sort", "columns", "status", "undescribed", "featured"];

const kindOf = (item) => {
  const option = item.split(".")[1];
  if (CHOICES.includes(option)) return "choices";
  return { undefined: "order", design: "designs", link: "links" }[option] ?? "texts";
};

/** The level all these items share, or null when they differ. */
export function levelOf(access, items) {
  const levels = new Set(items.map((item) => access[item]));
  return levels.size === 1 ? [...levels][0] : null;
}

/** Every item under what it is, for the controls that change many at once. */
export function byKind(access) {
  const kinds = { texts: [], choices: [], designs: [], links: [], order: [] };
  for (const item of Object.keys(access)) kinds[kindOf(item)].push(item);
  return kinds;
}

/** The items of each piece, with the texts first. */
export function byPiece({ access, pieces }, order, filter) {
  return Object.keys(pieces)
    .filter((piece) => filter !== "used" || order.includes(piece))
    .map((piece) => {
      const all = Object.keys(access).filter((item) => item.startsWith(`${piece}.`));
      const items = ["texts", "choices", "designs", "links"]
        .flatMap((kind) => all.filter((item) => kindOf(item) === kind))
        .filter((item) => filter !== "open" || access[item] !== "blocked");
      return { piece, all, items };
    })
    .filter(({ items }) => items.length > 0);
}

export function summary({ access }) {
  const count = (level) => Object.values(access).filter((value) => value === level).length;
  const [free, review] = [count("free"), count("review")];
  if (free + review === 0) return "Everything is closed to visitors";
  return `${free} right away · ${review} with your approval · ${count("blocked")} only you`;
}

function levels(access, items, key, name, set) {
  const current = levelOf(access, items);
  return el("div", { className: "levels", role: "group", ariaLabel: name },
    ...Object.entries(LEVELS).map(([level, textContent]) =>
      el("button", {
        type: "button", textContent, ariaPressed: level === current,
        dataset: { level, key: `${key}-${level}` }, onclick: () => level !== current && set(items, level),
      }),
    ),
  );
}

const mixed = (access, items) =>
  levelOf(access, items) === null ? el("span", { className: "mixed", textContent: "Mixed" }) : null;

/** The controls that change many permissions at once. */
export function globalLevels(readme, set, setVisitors) {
  const { access, visitors } = readme;
  const kinds = byKind(access);
  const rule = (name, note, items) =>
    el("div", { className: "rule" },
      el("div", { className: "top" }, el("strong", { textContent: name }), mixed(access, items)),
      el("p", { className: "note", textContent: note }),
      levels(access, items, name, `${name}: who can change`, set),
    );
  return [
    el("label", { className: "check" },
      el("input", {
        type: "checkbox", checked: visitors, dataset: { key: "visitors" },
        onchange: ({ target }) => setVisitors(target.checked),
      }),
      el("strong", { textContent: "Visitors can edit" }),
    ),
    el("p", {
      className: "note",
      textContent: visitors
        ? "Editing is open. Changes here count at once."
        : "Editing is closed: choose what to open, then turn this on.",
    }),
    rule("Everything", "All the permissions at once.", Object.keys(access)),
    rule("Texts", "What the pieces say.", kinds.texts),
    rule("Choices", "What the list of repositories shows.", kinds.choices),
    rule("Designs", "How they look. No free text, so little can go wrong.", kinds.designs),
    rule("Links", "Where they lead. A visitor could point them to any site.", kinds.links),
    rule("Pieces", "Add, move and remove, even the button that brings visitors here.", kinds.order),
  ];
}

/** One card for each piece, with a control for the whole piece and one for each item. */
export function pieceLevels(readme, order, filter, set) {
  const { access, pieces } = readme;
  const cards = byPiece(readme, order, filter).map(({ piece, all, items }) =>
    el("section", { className: "card" },
      el("div", { className: "card-head" },
        el("div", {},
          el("h3", { textContent: label(piece) }),
          order.includes(piece) ? null : el("p", { className: "note", textContent: "Not in use" }),
        ),
        levels(access, all, piece, `Everything in ${label(piece)}`, set),
      ),
      ...items.map((item) => {
        const option = item.split(".")[1];
        const single = option === "design" && Object.keys(pieces[piece].designs).length === 1;
        return el("div", { className: "item", dataset: { level: access[item] } },
          el("span", { textContent: single ? "Only design" : label(option) }),
          levels(access, [item], item, `${label(piece)}, ${option}`, set),
        );
      }),
    ),
  );
  return cards.length > 0
    ? cards
    : [el("p", { className: "none", textContent: "No piece is open to visitors. Choose “All” to open some." })];
}

export function filterButtons(current, choose) {
  return Object.entries(FILTERS).map(([filter, textContent]) =>
    el("button", {
      type: "button", textContent, ariaPressed: filter === current,
      dataset: { key: `filter-${filter}` }, onclick: () => choose(filter),
    }),
  );
}

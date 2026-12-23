import { el, label, period } from "./dom.js";

const list = (parts) => new Intl.ListFormat("en").format(parts);

/** What visitors can change, by kind, following the permissions the owner chose. */
export function allowed({ access, items, pieces, visitors }) {
  const kinds = { order: [], texts: [], designs: [], links: [] };
  if (!visitors) return kinds;
  const inReach = (piece) => access.order !== "blocked" || (items.order ?? []).includes(piece);
  for (const [item, level] of Object.entries(access)) {
    if (level === "blocked") continue;
    const [piece, option] = item.split(".");
    if (item === "order") kinds.order.push(item);
    else if (!inReach(piece)) continue;
    else if (option === "link") kinds.links.push(item);
    else if (option !== "design") kinds.texts.push(item);
    else if (Object.keys(pieces[piece].designs).length > 1) kinds.designs.push(item);
  }
  return kinds;
}

export function whatToChange({ order, texts, designs, links }) {
  const few = texts.length <= 2;
  const parts = [
    texts.length > 0 &&
      `rewrite the ${few ? list(texts.map((item) => item.replace(".", " "))) : "texts"}`,
    designs.length > 0 && "swap designs",
    order.length > 0 && "add, move or remove pieces",
    links.length > 0 && "change where a piece leads",
  ].filter(Boolean);
  return `You can ${list(parts)}. Nothing is public yet, and you can always undo.`;
}

export function whenItShows({ access, minutes }, items) {
  const time = `for ${period(minutes)}, or until someone else edits it`;
  const waiting = items.filter((item) => access[item] === "review").length;
  if (waiting === items.length) return `Matheus takes a look first. Once approved, it stays on the GitHub profile ${time}.`;
  const live = `Your version goes to Matheus's GitHub profile right away and stays ${time}.`;
  return waiting > 0 ? `${live} Some changes wait for approval first.` : live;
}

/**
 * The first screen for whoever comes from the profile.
 * "picture" draws a piece and "start" opens the editor.
 */
export function welcome(readme, picture, start) {
  const kinds = allowed(readme);
  const items = Object.values(kinds).flat();
  const open = items.length > 0;
  const step = (title, text) =>
    el("li", {}, el("strong", { textContent: title }), el("p", { textContent: text }));
  const pieces = (readme.items.order ?? []).filter((piece) => piece !== "signature").slice(0, 8);
  return [
    el("div", { className: "pitch" },
      el("h1", {
        textContent: open
          ? `For ${period(readme.minutes)}, this README is yours`
          : "This README is resting right now",
      }),
      el("p", {
        className: "lead",
        textContent: open
          ? "This is Matheus's GitHub profile, and the door is open. Make it better or make it weird: when the time is up, it goes back to normal by itself."
          : "Matheus lets visitors edit this GitHub profile from time to time, but not at the moment. You can still look around and try things out later.",
      }),
      open
        ? el("ol", { className: "steps" },
            step("Pick a piece", "Everything on the profile is made of pieces, like the banner. Click one to see its options."),
            step("Change it", whatToChange(kinds)),
            step("Publish", whenItShows(readme, items)),
          )
        : null,
      el("div", { className: "go" },
        el("button", {
          type: "button", id: "start", className: "primary", onclick: start,
          textContent: open ? "Start editing" : "Look around",
        }),
        el("a", { href: "https://github.com/MatheusTG", textContent: "Back to the profile" }),
      ),
      open
        ? el("p", {
            className: "note",
            textContent: "No account needed. Signing your edit is optional, and you can leave Matheus a private message.",
          })
        : null,
    ),
    // only a picture of the README: the real one is in the editor
    el("div", { className: "sample", ariaHidden: true },
      el("div", { className: "sheet" },
        ...pieces.map((piece) => el("div", { className: "piece", dataset: { name: label(piece) } }, picture(piece))),
      ),
    ),
  ];
}

/** Walks through the pieces of the picture, as if someone were choosing one. Returns how to stop. */
export function tour(sample) {
  const pieces = [...sample.querySelectorAll(".piece:not([data-name=Edit])")]; // it is what brought them here
  if (pieces.length === 0) return () => {};
  let current = 0;
  pieces[0].classList.add("chosen");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const timer = setInterval(() => {
    pieces[current].classList.remove("chosen");
    do current = (current + 1) % pieces.length;
    while (current > 0 && pieces[current].offsetTop > sample.clientHeight * 0.75);
    pieces[current].classList.add("chosen");
  }, 1800);
  return () => clearInterval(timer);
}

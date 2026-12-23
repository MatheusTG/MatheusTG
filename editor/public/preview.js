import { el, label } from "./dom.js";

/** How the README would be with this edit over what is on air now, and the pieces it changes. */
export function withEdit(readme, changes) {
  // as on the server, what visitors can't change any more has no effect
  const allowed = Object.entries(changes).filter(([item]) => (readme.access[item] ?? "blocked") !== "blocked");
  const items = { ...readme.items, ...Object.fromEntries(allowed) };
  const order = (items.order ?? []).filter((piece) => piece in readme.pieces);
  const before = readme.items.order ?? [];
  const touched = new Set(allowed.map(([item]) => item.split(".")[0]));
  const isChanged = (piece) => touched.has(piece) || !before.includes(piece);
  return {
    items: { ...items, order },
    changed: order.filter((piece, i) => isChanged(piece) && order.indexOf(piece) === i),
    notes: notes(readme, changes, allowed, order),
  };
}

/** What the picture can't show. */
function notes({ items, visitors }, changes, allowed, order) {
  const names = allowed.map(([item]) => item).filter((item) => item !== "order");
  const absent = new Set(names.map((item) => item.split(".")[0]).filter((piece) => !order.includes(piece)));
  const links = names.filter((item) => item.endsWith(".link") && !absent.has(item.split(".")[0]));
  const removed = new Set((items.order ?? []).filter((piece) => !order.includes(piece)));
  return [
    visitors ? null : "Editing is closed, so it would not show on the profile.",
    allowed.length < Object.keys(changes).length ? "Part of it is closed to visitors now, and has no effect." : null,
    removed.size > 0 ? `Removes ${[...removed].map(label).join(", ")}.` : null,
    "order" in changes && removed.size === 0 ? "Changes which pieces there are, or their order." : null,
    absent.size > 0 ? `Changes ${[...absent].map(label).join(", ")}, which is not in the README.` : null,
    ...links.map((item) => `${label(item.split(".")[0])} would lead to ${changes[item] || "the usual address"}`),
  ].filter(Boolean);
}

/** Stays over the README while an edit is being previewed. */
export function previewBar({ edit, isBefore, notes }, buttons, compare, close) {
  const side = (textContent, value) =>
    el("button", { type: "button", textContent, ariaPressed: isBefore === value, onclick: () => compare(value) });
  return el("div", { className: "preview", role: "region", ariaLabel: "Preview" },
    el("div", { className: "words" },
      el("strong", { textContent: `Preview of the edit by ${edit.author || "someone"}` }),
      el("p", { className: "note", textContent: ["Only you see this.", ...notes].join(" ") }),
    ),
    el("div", { className: "segmented", role: "group", ariaLabel: "Compare" }, side("Before", true), side("After", false)),
    ...buttons,
    el("button", { type: "button", id: "close-preview", textContent: "Close", onclick: close }),
  );
}

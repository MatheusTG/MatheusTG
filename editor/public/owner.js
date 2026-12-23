import { date, el, label } from "./dom.js";
import { summary } from "./permissions.js";

// "save" sends a change to the server and shows the message that comes with it

/** A value of an edit in words. */
function inWords(value) {
  if (value?.constructor === Object) {
    return Object.entries(value).filter(([, content]) => content).map((pair) => pair.join(": ")).join(", ") || "none";
  }
  return [value].flat().map(String).join(", ") || "none";
}

const LEVELS = {
  blocked: "Only me",
  review: "Visitors, after I approve",
  free: "Visitors, right away",
};

export function accessSelect(readme, item, ariaLabel, save) {
  const options = Object.entries(LEVELS).map(([value, textContent]) =>
    el("option", { value, textContent, selected: readme.access[item] === value }),
  );
  return el("select", {
    id: `access-${item}`, ariaLabel,
    onchange: ({ target }) => save({ access: { [item]: target.value } }, "Permission saved"),
  }, ...options);
}

export function accessField(readme, item, name, save) {
  return el("div", { className: "field" },
    el("label", { htmlFor: `access-${item}`, textContent: name }),
    accessSelect(readme, item, name, save),
  );
}

function numberField(name, value, max, onNumber) {
  const input = el("input", {
    id: name, type: "number", min: 1, max, value, required: true,
    onchange: () => input.reportValidity() && onNumber(input.valueAsNumber),
  });
  return el("div", { className: "field" },
    el("label", { htmlFor: name, textContent: name }), input);
}

export function visitorsPanel(readme, owner, save, openPermissions) {
  const words = el("textarea", {
    id: "words", rows: 5, value: owner.blocked_words.join("\n"),
    onchange: () => save({ blocked_words: words.value.split("\n") }, "Words saved"),
  });
  return [
    el("label", { className: "check" },
      el("input", {
        type: "checkbox", checked: readme.visitors,
        onchange: ({ target }) =>
          save({ visitors: target.checked }, target.checked ? "Visitors can edit" : "Editing is closed"),
      }),
      "Visitors can edit",
    ),
    el("div", { className: "field" },
      el("strong", { textContent: "What they can change" }),
      el("p", { className: "note", textContent: summary(readme) }),
      el("button", { type: "button", textContent: "See all permissions", onclick: openPermissions }),
    ),
    numberField("Minutes each edit stays", readme.minutes, 525600, (minutes) =>
      save({ minutes }, "Saved. It counts for the next edits")),
    numberField("Edits per hour from one visitor", owner.hourly_limit, 1000, (hourly_limit) =>
      save({ hourly_limit }, "Limit saved")),
    el("div", { className: "field" },
      el("label", { htmlFor: "words", textContent: "Blocked words, one per line" }), words),
  ];
}

/** "preview" shows an edit in the README, and "previewed" is the id of the one that is there. */
export function editsPanel(edits, save, preview, previewed) {
  if (edits.length === 0) return [el("p", { textContent: "Nobody has edited yet." })];
  return [el("ul", { className: "edits" }, ...edits.map((edit) => editEntry(edit, save, preview, edit.id === previewed)))];
}

/** What the owner can do with an edit. */
export function editActions(edit, save) {
  const action = (textContent, change, done) =>
    el("button", { type: "button", textContent, onclick: () => save(change, done) });
  const remove = { remove: edit.id };
  return {
    pending: [
      action("Approve", { approve: edit.id }, "The edit is on air"),
      action("Reject", remove, "Edit rejected"),
    ],
    live: [action("Remove", remove, "Edit removed")],
    removed: [],
  }[edit.status];
}

function editEntry(edit, save, preview, isPreviewed) {
  const values = Object.entries(edit.changes).map(([item, value]) => {
    const [piece, option] = item.split(".");
    const name = option ? `${label(piece)}, ${option}` : "Pieces";
    return el("p", { textContent: `${name}: ${inWords(value)}` });
  });
  const state = { pending: "Waiting", live: "Published", removed: "Removed" }[edit.status];
  return el("li", {},
    el("h3", { textContent: edit.author || "Someone" }),
    el("p", { className: "note", textContent: `${state} · sent ${date(edit.sent_at)}` }),
    ...values,
    edit.message ? el("blockquote", { textContent: edit.message }) : null,
    el("div", { className: "row" },
      el("button", {
        type: "button", id: `preview-${edit.id}`, textContent: "Preview", ariaPressed: isPreviewed,
        onclick: () => preview(isPreviewed ? null : edit),
      }),
      ...editActions(edit, save),
    ),
  );
}

import { el } from "./dom.js";

/** The names in the order the table has now, with the ones left out in their places, or last by hand. */
export function listed({ choices, orders }, shown, sort) {
  if (sort !== "manual") return orders[sort];
  return [...shown, ...Object.keys(choices).filter((name) => !shown.includes(name))];
}

/** By hand, a new one goes last. In the other orders the table sorts them, so the list has no order. */
export function toggled(choices, chosen, name, sort) {
  if (sort === "manual") {
    return chosen.includes(name) ? chosen.filter((other) => other !== name) : [...chosen, name];
  }
  return Object.keys(choices).filter((other) => chosen.includes(other) !== (other === name));
}

export function moved(shown, name, step) {
  const from = shown.indexOf(name);
  return shown.toSpliced(from, 1).toSpliced(from + step, 0, name);
}

// GitHub doesn't tell upper from lower case
const isSame = (one, other) => one.toLowerCase() === other.toLowerCase();

/** The ones that wait for the daily update. */
export function waiting(added, listedNames) {
  const known = new Set(listedNames.map((name) => name.toLowerCase()));
  return added.filter((name) => !known.has(name.toLowerCase()));
}

const answers = new Map();

/** Asks GitHub without a token, which can't tell a private one from a wrong name. Null: no answer. */
function isPublic(name) {
  if (!answers.has(name)) {
    answers.set(name, fetch(`https://api.github.com/repos/MatheusTG/${name}`).then(
      ({ ok, status }) => (ok ? true : status === 404 ? false : null), () => null,
    ));
  }
  return answers.get(name);
}

const OPTIONS = ["shown", "sort", "columns", "status", "descriptions", "undescribed", "featured", "added"];

/**
 * What the list of repositories shows. "change" gets the new values and the id of what keeps
 * the focus; "type" gets the item, its value and the id of the field; "owned" has the
 * repositories on GitHub, when they are "ready".
 */
export function reposFields(options, draft, can, change, type, owned) {
  const read = (option) => draft.get(`repos.${option}`);
  const [shown, sort, columns, status, descriptions, undescribed, featured, added] = OPTIONS.map(read);
  const open = Object.fromEntries(OPTIONS.map((option) => [option, can(`repos.${option}`)]));
  if (!Object.values(open).includes(true)) {
    return [el("p", { className: "note", textContent: "Only the owner can choose what the list shows" })];
  }

  const select = (id, choices, value, disabled, onchange, props = {}) =>
    el("select", { id, disabled, onchange: ({ target }) => onchange(target.value), ...props },
      ...Object.entries(choices).map(([name, textContent]) =>
        el("option", { value: name, textContent, selected: name === value })));

  const check = (id, textContent, checked, disabled, onchange) =>
    el("label", { className: "check" },
      el("input", { type: "checkbox", id, checked, disabled, onchange }),
      el("span", { textContent }));

  const names = listed(options.shown, shown, sort);

  function sortBy(value) {
    // by hand starts from the order that is on the screen
    const order = names.filter((name) => shown.includes(name));
    change({ "repos.sort": value, ...(value === "manual" && open.shown ? { "repos.shown": order } : {}) }, "repos-sort");
  }

  function arrow(name, step) {
    const place = shown.indexOf(name) + step;
    const id = (way) => `repos-${way < 0 ? "up" : "down"}-${name}`;
    return el("button", {
      type: "button", id: id(step), textContent: step < 0 ? "↑" : "↓",
      ariaLabel: `Move ${name} ${step < 0 ? "up" : "down"}`, disabled: place < 0 || place >= shown.length,
      onclick: () => {
        // at the end of the list this button turns off, and the focus goes to the other one
        const last = place === 0 || place === shown.length - 1;
        change({ "repos.shown": moved(shown, name, step) }, id(last ? -step : step));
      },
    });
  }

  function star(name) {
    const isFeatured = featured.includes(name);
    const id = `repos-star-${name}`;
    return el("button", {
      type: "button", id, className: "star", textContent: isFeatured ? "★" : "☆",
      ariaPressed: isFeatured, ariaLabel: `Feature ${name}`,
      disabled: !open.featured || (!isFeatured && featured.length >= options.featured.at_most),
      onclick: () => change({
        "repos.featured": isFeatured ? featured.filter((other) => other !== name) : [...featured, name],
      }, id),
    });
  }

  function description(name) {
    const id = `repos-description-${name}`;
    const input = el("input", {
      id, className: undescribed.includes(name) ? "off" : "", value: descriptions[name], maxLength: options.descriptions.limit,
      placeholder: "What it is", ariaLabel: `Description of ${name}`, disabled: !open.descriptions,
      // reads the draft again, because typing doesn't draw this panel again
      oninput: () => type("repos.descriptions", { ...read("descriptions"), [name]: input.value }, id),
    });
    return input;
  }

  /** The text stays written, but out of the picture. */
  function visibility(name) {
    const isHidden = undescribed.includes(name);
    const id = `repos-visibility-${name}`;
    return el("button", {
      type: "button", id, textContent: isHidden ? "Show" : "Hide", disabled: !open.undescribed,
      ariaLabel: `${isHidden ? "Show" : "Hide"} the description of ${name}`,
      onclick: () => change({
        "repos.undescribed": isHidden ? undescribed.filter((other) => other !== name) : [...undescribed, name],
      }, id),
    });
  }

  /** Hides or shows every description in one step. */
  function allDescriptions() {
    const isHidden = shown.every((name) => undescribed.includes(name));
    return el("button", {
      type: "button", id: "repos-descriptions", disabled: !open.undescribed,
      textContent: isHidden ? "Show all descriptions" : "Hide all descriptions",
      onclick: () => change({
        "repos.undescribed": isHidden
          ? undescribed.filter((name) => !shown.includes(name))
          : [...new Set([...undescribed, ...shown])],
      }, "repos-descriptions"),
    });
  }

  function show(name, id) {
    const values = { "repos.shown": toggled(options.shown.choices, shown, name, sort) };
    if (featured.includes(name) && open.featured) {
      values["repos.featured"] = featured.filter((other) => other !== name);
    }
    change(values, id);
  }

  function row(name) {
    const isShown = shown.includes(name);
    const isLast = isShown && shown.length <= options.shown.at_least;
    const id = `repos-show-${name}`;
    return el("li", {},
      check(id, name, isShown, !open.shown || isLast, () => show(name, id)),
      ...(isShown
        ? [
            select(`repos-status-${name}`, options.status.choices, status[name], !open.status,
              (value) => change({ "repos.status": { ...status, [name]: value } }, `repos-status-${name}`),
              { ariaLabel: `Status of ${name}` }),
            description(name),
            visibility(name),
            star(name),
          ]
        : []),
      ...(isShown && sort === "manual" && open.shown ? [arrow(name, -1), arrow(name, 1)] : []),
    );
  }

  /** Chosen from a list, or typed when the list can't be read. */
  function addition() {
    const box = el("div", { className: "field" });
    const fill = () => box.replaceChildren(...additionFields(owned.list));
    fill();
    if (owned.list === undefined) owned.ready.then(fill);
    return box;
  }

  function additionFields(list) {
    const pending = waiting(added, names);
    const isFull = pending.length >= options.added.at_most;
    const add = (name) => change({ "repos.added": [...pending, name] }, "repos-add");
    const isPrivate = (name) => list?.some((repo) => repo.private && isSame(repo.name, name));
    const free = list && waiting(list.map(({ name }) => name), [...names, ...pending]);
    return [
      el("label", { htmlFor: "repos-add", textContent: "Add a repository" }),
      el("div", { className: "row" }, ...(list === null
        ? typed(pending, isFull, add)
        : chosen(free, isPrivate, isFull, add))),
      pending.length > 0
        ? el("ul", { className: "repos" }, ...pending.map((name) => {
            const note = el("span", { className: "new", textContent: `${name} · waiting` });
            const missing = (text) => (note.textContent = `${name} · ${text}`);
            if (list && !list.some((repo) => isSame(repo.name, name))) missing("not found on your GitHub");
            if (list === null) {
              isPublic(name).then((answer) => {
                if (answer === false) missing("not found: check the name, or it is private");
              });
            }
            return el("li", {}, note,
              el("button", {
                type: "button", textContent: "✕", ariaLabel: `Don't add ${name}`,
                onclick: () => change({ "repos.added": pending.filter((other) => other !== name) }, "repos-add"),
              }));
          }))
        : null,
      pending.some(isPrivate)
        ? el("p", { textContent: "🔒 Give REPOS_TOKEN access to the private ones, or the daily update can't read them." })
        : null,
      el("p", {
        className: "note",
        textContent: "After you publish, the daily update brings it to the list above, for you to choose. "
          + "The name becomes public."
          + (list === null ? " If it is private, REPOS_TOKEN also needs access to it." : ""),
      }),
    ].filter(Boolean);
  }

  function chosen(free, isPrivate, isFull, add) {
    const first = !free ? "Loading…" : isFull ? "Wait for the next update to add more"
      : free.length === 0 ? "All of them are here" : "Choose one";
    const isOff = !free?.length || isFull;
    const labels = Object.fromEntries((free ?? []).map((name) => [name, `${isPrivate(name) ? "🔒 " : ""}${name}`]));
    const button = el("button", {
      type: "button", textContent: "Add", disabled: true, onclick: () => add(list.value),
    });
    const list = select("repos-add", { "": first, ...labels }, "", isOff, (name) => (button.disabled = !name));
    return [list, button];
  }

  function typed(pending, isFull, add) {
    const input = el("input", {
      id: "repos-add", maxLength: 100, placeholder: "Name on GitHub", ariaLabel: "Name of the repository on GitHub",
      oninput: () => input.setCustomValidity(""),
      onkeydown: (event) => {
        // returning false here would cancel the key
        if (event.key === "Enter") tryToAdd();
      },
    });
    function tryToAdd() {
      const name = input.value.trim();
      if (!name) return input.focus();
      const isKnown = waiting([name], [...names, ...pending]).length === 0;
      input.setCustomValidity(
        isKnown ? "It is already in the list"
          : !/^(?!\.{1,2}$)[\w.-]+$/.test(name) ? "Only the name, without the address"
          : isFull ? "Wait for the next update to add more"
          : "",
      );
      if (input.reportValidity()) add(name);
    }
    return [input, el("button", { type: "button", textContent: "Add", onclick: tryToAdd })];
  }

  return [
    el("div", { className: "field" },
      el("label", { htmlFor: "repos-sort", textContent: "Order" }),
      select("repos-sort", options.sort.choices, sort, !open.sort, sortBy),
    ),
    el("div", { className: "field" },
      el("div", { className: "top" },
        el("strong", { textContent: "Repositories" }),
        el("span", { className: "count", textContent: `${shown.length}/${names.length}` }),
      ),
      el("p", { className: "note", textContent: `★ goes to the top, up to ${options.featured.at_most}` }),
      allDescriptions(),
      el("ul", { className: "repos" }, ...names.map(row)),
    ),
    open.added ? addition() : null,
    el("div", { className: "field" },
      el("div", { className: "top" },
        el("strong", { textContent: "Columns" }),
        el("span", { className: "count", textContent: `${columns.length}/${Object.keys(options.columns.choices).length}` }),
      ),
      el("div", { className: "columns" },
        ...Object.entries(options.columns.choices).map(([name, text]) =>
          check(`repos-column-${name}`, text, columns.includes(name), !open.columns, () =>
            change({ "repos.columns": toggled(options.columns.choices, columns, name) }, `repos-column-${name}`))),
      ),
      el("p", {
        className: "note",
        textContent: "On a phone and in the small cards there is only room for status, language, commits and last commit.",
      }),
    ),
  ].filter(Boolean);
}

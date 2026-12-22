import { $, el, label, period } from "./dom.js";
import { makeSortable } from "./drag.js";
import { Draft } from "./draft.js";
import { accessField, accessSelect, editsPanel, visitorsPanel } from "./owner.js";
import { load, request } from "./server.js";

let readme; // what the server says: what is on air, the pieces and the permissions
let owner = null; // history and settings, only for the owner
let draft;
let selected = null; // position of a piece in the README
let tab = "piece";
let theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
let phone = matchMedia("(max-width: 560px)").matches;

function toast(message) {
  $("toast").textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("toast").textContent = ""), 5000);
}

// server

async function open() {
  readme = await load("/api/readme");
  owner = readme.owner ? await load("/api/owner") : null;
}

async function restart() {
  await open();
  draft = new Draft(owner ? owner.profile : readme.items, readme.pieces);
  if (selected >= draft.get("order").length) selected = null;
  render();
}

/** Settings and approvals take effect at once, and leave the draft alone. */
async function ownerDo(change, done) {
  try {
    await request("/api/owner", change);
    await open();
    toast(done);
  } catch (error) {
    toast(`Not saved: ${error.message}`);
  }
  render();
}

// images

const images = new Map();

function image(piece, phone) {
  const items = { order: [piece] };
  const { link, ...options } = readme.pieces[piece];
  for (const option of Object.keys(options)) {
    items[`${piece}.${option}`] = draft.get(`${piece}.${option}`);
  }
  const body = { items, theme, phone, author: readme.author };
  const key = JSON.stringify(body);
  if (!images.has(key)) {
    const drawing = request("/api/preview", body).then(async (response) =>
      URL.createObjectURL(await response.blob()),
    );
    drawing.catch(() => images.delete(key));
    images.set(key, drawing);
  }
  return images.get(key);
}

async function show(img) {
  const drawing = image(img.dataset.piece, img.dataset.place === "library" || phone);
  img.drawing = drawing;
  try {
    const url = await drawing;
    // a newer version may have been asked for while this one was being drawn
    if (img.drawing === drawing) img.src = url;
  } catch {
    toast("This image could not be drawn");
  }
}

function refreshImages() {
  document.querySelectorAll("img[data-piece]").forEach(show);
}

function picture(piece, place, drawn = []) {
  // a new image has no height until it loads, and the page would jump
  const known = drawn.findIndex((img) => img.dataset.piece === piece);
  const img =
    known === -1
      ? el("img", { alt: label(piece), draggable: false, dataset: { piece, place } })
      : drawn.splice(known, 1)[0];
  show(img);
  return img;
}

// permissions

const accessTo = (item) => (owner ? "free" : readme.visitors ? readme.access[item] : "blocked");
const canArrange = () => accessTo("order") !== "blocked";

// top bar

function renderBar() {
  const changes = Object.keys(draft.changes);
  const waits = changes.some((item) => accessTo(item) === "review");
  $("status").textContent = status();
  $("undo").disabled = !draft.canUndo;
  $("publish").disabled = changes.length === 0;
  $("publish").textContent = owner
    ? "Publish"
    : waits
      ? "Send for approval"
      : `Publish for ${period(readme.minutes)}`;
  for (const button of document.querySelectorAll(".bar [data-theme]")) {
    button.setAttribute("aria-pressed", button.dataset.theme === theme);
  }
  for (const button of document.querySelectorAll(".bar [data-phone]")) {
    button.setAttribute("aria-pressed", Boolean(button.dataset.phone) === phone);
  }
}

function status() {
  const left = Math.ceil((new Date(readme.until) - Date.now()) / 60000);
  if (readme.until && left > 0) {
    const by = readme.author ? `by ${readme.author}` : "from a visitor";
    return `An edit ${by} is on air for ${period(left)} more`;
  }
  if (owner) return readme.visitors ? "Visitors can edit" : "Visitors can't edit";
  return readme.visitors ? "" : "Editing is closed right now";
}

// README

function renderCanvas() {
  const order = draft.get("order");
  const drawn = [...$("canvas").querySelectorAll("img")];
  const page = el("div", { className: `readme${phone ? " phone" : ""}`, dataset: { theme } });
  if (order.length === 0) {
    page.append(
      el("div", { className: "empty" },
        el("h2", { textContent: "This README is empty" }),
        el("p", { textContent: canArrange() ? "Start with the piece that goes on top." : "" }),
      ),
    );
  }
  order.forEach((piece, position) => page.append(pieceAt(piece, position, order, drawn)));
  if (canArrange()) {
    const full = order.length >= readme.slots;
    page.append(
      el("button", {
        type: "button", className: "add", disabled: full, onclick: openLibrary,
        textContent: full ? `All ${readme.slots} places are taken` : "Add a piece",
      }),
    );
  }
  $("canvas").replaceChildren(page);
}

function pieceAt(piece, position, order, drawn) {
  const isSelected = position === selected;
  // Firefox can't drag what is inside a real button
  const pick = el("div", {
    role: "button", tabIndex: 0, className: "pick", ariaPressed: isSelected,
    onclick: () => select(position),
    onkeydown: (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      select(position);
    },
  });
  if (piece === "signature" && !readme.author) {
    pick.append(el("span", {
      className: "missing",
      textContent: "Signature: shows the name of the last editor, and is invisible until then",
    }));
  } else {
    pick.append(picture(piece, "readme", drawn));
  }
  const node = el("div", {
    className: `piece${isSelected ? " selected" : ""}`, draggable: canArrange(),
  }, pick);
  if (isSelected && canArrange()) {
    const tool = (textContent, disabled, onclick) =>
      el("button", { type: "button", textContent, disabled, onclick });
    node.append(
      el("div", { className: "tools", role: "group", ariaLabel: `Place of ${label(piece)}` },
        tool("Up", position === 0, () => move(position, position - 1)),
        tool("Down", position === order.length - 1, () => move(position, position + 1)),
        tool("Remove", false, () => arrange(order.toSpliced(position, 1), null)),
      ),
    );
  }
  return node;
}

function select(position) {
  selected = position;
  tab = "piece";
  render();
  document.querySelector(".piece.selected .pick").focus({ preventScroll: true });
  // on small screens the options are below the README
  if (matchMedia("(max-width: 860px)").matches) $("panel").scrollIntoView({ behavior: "smooth" });
}

function arrange(order, position) {
  draft.set("order", order);
  selected = position;
  render();
}

function move(from, to) {
  const order = draft.get("order").toSpliced(from, 1);
  arrange(order.toSpliced(to, 0, draft.get("order")[from]), to);
  document.querySelector(".piece.selected .pick").scrollIntoView({ block: "nearest" });
}

function openLibrary() {
  const choices = Object.keys(readme.pieces).map((piece) =>
    el("button", {
      type: "button", className: "choice",
      onclick: () => {
        $("library").close();
        const place = selected === null ? draft.get("order").length : selected + 1;
        tab = "piece";
        arrange(draft.get("order").toSpliced(place, 0, piece), place);
        document.querySelector(".piece.selected").scrollIntoView({ block: "center" });
      },
    },
      el("span", { className: "frame", dataset: { theme } },
        piece === "signature" ? "Last edited by…" : picture(piece, "library")),
      label(piece),
    ),
  );
  $("pieces").replaceChildren(...choices);
  $("library").showModal();
}

// options

function renderPanel() {
  const content = {
    piece: piecePanel,
    visitors: () => visitorsPanel(readme, owner, ownerDo),
    edits: () => editsPanel(owner.edits, ownerDo),
  }[tab]();
  $("panel").replaceChildren(
    ...(owner ? [tabs()] : []),
    el("div", { className: "stack" }, ...content),
    ...(owner ? [] : [el("a", { href: "/api/login", textContent: "I'm the owner" })]),
  );
}

function tabs() {
  const waiting = owner.edits.filter((edit) => edit.status === "pending").length;
  const names = { piece: "Piece", visitors: "Visitors", edits: `Edits${waiting ? ` (${waiting})` : ""}` };
  const buttons = Object.entries(names).map(([name, textContent]) =>
    el("button", {
      type: "button", role: "tab", ariaSelected: name === tab, textContent,
      onclick: () => {
        tab = name;
        renderPanel();
      },
    }),
  );
  return el("div", { className: "tabs", role: "tablist" }, ...buttons);
}

function piecePanel() {
  const piece = draft.get("order")[selected];
  if (!piece) return introduction();
  const fields = Object.entries(readme.pieces[piece]).map(([option, { limit }]) =>
    field(`${piece}.${option}`, option === "link" ? "Link when clicked" : label(option), limit),
  );
  return [el("h2", { textContent: label(piece) }), ...fields];
}

function introduction() {
  if (owner) {
    return [
      el("p", { textContent: "Pick a piece to change it. Nothing is public until you publish." }),
      accessField(readme, "order", "Who can add, move and remove pieces", ownerDo),
      el("a", { href: "/api/logout", textContent: "Sign out" }),
    ];
  }
  if (!readme.visitors) {
    return [el("p", { textContent: "Matheus is not taking edits right now. Come back later." })];
  }
  return [
    el("h2", { textContent: "Edit this README" }),
    el("p", { textContent: "Pick a piece to change it, then publish." }),
    el("p", {
      className: "note",
      textContent: `Your version stays on the GitHub profile for ${period(readme.minutes)}, or until someone else edits it.`,
    }),
  ];
}

function field(item, name, limit) {
  const access = accessTo(item);
  const count = el("span", { className: "count" });
  const input = el(limit > 60 ? "textarea" : "input", {
    id: item, value: draft.get(item), maxLength: limit, disabled: access === "blocked",
    oninput: () => {
      input.value = input.value.replaceAll("\n", " ");
      draft.set(item, input.value);
      update();
      clearTimeout(field.timer);
      field.timer = setTimeout(refreshImages, 200);
      renderBar();
    },
  });
  const update = () => (count.textContent = `${input.value.length}/${limit}`);
  update();
  const note = { blocked: "Only the owner can change this", review: "Waits for approval" }[access];
  return el("div", { className: "field" },
    el("div", { className: "top" }, el("label", { htmlFor: item, textContent: name }), count),
    input,
    note ? el("p", { className: "note", textContent: note }) : null,
    owner ? accessSelect(readme, item, `Who can change ${name}`, ownerDo) : null,
  );
}

// publishing

async function publish() {
  if (!owner) {
    const waits = $("publish").textContent === "Send for approval";
    $("sign-note").textContent = waits
      ? `Matheus sees it first. Once approved, it stays for ${period(readme.minutes)}.`
      : `It goes to the GitHub profile now and stays for ${period(readme.minutes)}.`;
    $("sign").showModal();
    return;
  }
  try {
    await request("/api/owner", { items: draft.changes });
    await restart();
    toast("Published");
  } catch (error) {
    toast(`Not published: ${error.message}`);
  }
}

async function sendEdit({ author, show_author, message }) {
  const answer = await request("/api/edit", {
    changes: draft.changes,
    author: author.value.trim(),
    show_author: show_author.checked,
    message: message.value,
  });
  const { status: sent } = await answer.json();
  await restart();
  toast(sent === "live" ? "Your edit is on air" : "Sent. It goes on air when Matheus approves it");
}

$("sign").querySelector("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector(".primary");
  const error = form.querySelector(".error");
  button.disabled = true;
  error.textContent = "";
  try {
    await sendEdit(form.elements);
    $("sign").close();
    form.reset();
  } catch (failure) {
    error.textContent = label(failure.message);
  }
  button.disabled = false;
});

// start

function render() {
  renderBar();
  renderCanvas();
  renderPanel();
}

document.querySelector(".bar").addEventListener("click", ({ target }) => {
  if (target.dataset.theme) theme = target.dataset.theme;
  else if (target.dataset.phone !== undefined) phone = Boolean(target.dataset.phone);
  else return;
  renderBar();
  renderCanvas();
});
makeSortable($("canvas"), move);
$("undo").addEventListener("click", () => {
  draft.undo();
  if (selected >= draft.get("order").length) selected = null;
  render();
});
$("publish").addEventListener("click", publish);
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
addEventListener("beforeunload", (event) => {
  if (draft && Object.keys(draft.changes).length > 0) event.preventDefault();
});
setInterval(() => draft && renderBar(), 30000);

if (location.search === "?login=refused") {
  toast("Only Matheus can sign in as the owner");
  history.replaceState(null, "", "/");
}
restart().catch(() => {
  $("canvas").replaceChildren(
    el("p", { textContent: "The editor could not open. Reload the page to try again." }),
  );
});

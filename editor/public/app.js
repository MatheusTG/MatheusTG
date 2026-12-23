import { designList, pieceList } from "./catalog.js";
import { $, clock, el, label, period, plural } from "./dom.js";
import { makeSortable } from "./drag.js";
import { Draft } from "./draft.js";
import { accessField, accessSelect, editActions, editsPanel, visitorsPanel } from "./owner.js";
import { filterButtons, globalLevels, pieceLevels, summary } from "./permissions.js";
import { previewBar, withEdit } from "./preview.js";
import { reposFields } from "./repos.js";
import { load, request } from "./server.js";
import { tour, welcome } from "./welcome.js";

let readme; // what the server says: what is on air, the pieces and the permissions
let owner = null; // history and settings, only for the owner
let draft;
let preview = null; // the edit of a visitor that the owner is looking at, in place of the draft
let selected = null; // position of a piece in the README
let shelf = null; // the piece open in the catalog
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
  preview = null;
  if (selected >= draft.get("order").length) selected = null;
  render();
}

/** Settings and approvals take effect at once, and leave the draft alone. */
async function ownerDo(change, done) {
  try {
    await request("/api/owner", change);
    await open();
    preview = null;
    toast(done);
  } catch (error) {
    toast(`Not saved: ${error.message}`);
  }
  render();
}

// images

const images = new Map();

/** What the README on the screen is made of. */
const onScreen = () => preview?.draft ?? draft;

function bodyOf(piece, design) {
  const items = { order: [piece] };
  const { link, ...options } = readme.pieces[piece].options;
  for (const option of Object.keys(options)) {
    items[`${piece}.${option}`] = onScreen().get(`${piece}.${option}`);
  }
  items[`${piece}.design`] = design;
  const body = { items, theme, phone, author: preview ? preview.author : readme.author };
  if (piece === "signature") body.until = readme.until;
  return body;
}

function image(body) {
  const key = JSON.stringify(body);
  if (!images.has(key)) {
    const drawing = request("/api/preview", body).then(async (response) =>
      URL.createObjectURL(await response.blob()),
    );
    drawing.catch(() => images.delete(key));
    if (body.until) return drawing; // its clock starts when it is drawn, so it can't be kept
    images.set(key, drawing);
  }
  return images.get(key);
}

async function show(img) {
  const { piece, design } = img.dataset;
  const body = bodyOf(piece, design || onScreen().design(piece));
  const key = JSON.stringify(body);
  if (img.key === key) return;
  img.key = key;
  const drawing = image(body);
  img.drawing = drawing;
  img.ariaBusy = true;
  try {
    const url = await drawing;
    // a newer version may have been asked for while this one was being drawn
    if (img.drawing === drawing) img.src = url;
  } catch {
    if (img.drawing === drawing) img.ariaBusy = img.key = false;
    toast("This image could not be drawn");
  }
}

/** Draws the whole catalog ahead, after what is on the screen, so that it opens ready. */
async function drawAhead() {
  if (!canArrange()) return;
  await Promise.allSettled([...document.querySelectorAll("img[data-piece]")].map((img) => img.drawing));
  for (const [piece, { designs }] of Object.entries(readme.pieces)) {
    if (piece === "signature") continue; // the catalog shows a text in its place
    await Promise.allSettled(Object.keys(designs).map((design) => image(bodyOf(piece, design))));
  }
}

function refreshImages() {
  document.querySelectorAll("img[data-piece]").forEach(show);
}

/** While someone types. */
function redrawSoon() {
  clearTimeout(redrawSoon.timer);
  redrawSoon.timer = setTimeout(refreshImages, 200);
}

function picture(piece, drawn, design = "") {
  // a new image has no height until it loads, and the page would jump
  const known = drawn.findIndex(
    ({ dataset }) => dataset.piece === piece && dataset.design === design,
  );
  const img =
    known === -1
      ? el("img", {
          alt: label(piece), draggable: false,
          dataset: { piece, design, group: readme.pieces[piece].group },
          onload: () => (img.ariaBusy = false),
        })
      : drawn.splice(known, 1)[0];
  show(img);
  return img;
}

// welcome

/** Visitors see it once in each tab, before the editor. */
function greet() {
  if (owner || sessionStorage.getItem("welcomed")) return enter();
  $("welcome").replaceChildren(...welcome(readme, (piece) => picture(piece, []), () => {
    sessionStorage.setItem("welcomed", "yes");
    stopTour();
    $("welcome").replaceChildren();
    enter();
    document.querySelector(".pick")?.focus({ preventScroll: true });
  }));
  document.querySelector(".sheet").dataset.theme = theme;
  document.body.dataset.screen = "welcome";
  const stopTour = tour(document.querySelector(".sample"));
}

function enter() {
  document.body.dataset.screen = "editor";
}

// permissions

const accessTo = (item) => (owner ? "free" : readme.visitors ? (readme.access[item] ?? "blocked") : "blocked");
const canArrange = () => accessTo("order") !== "blocked";

// top bar

function renderBar() {
  const changes = Object.keys(draft.changes);
  const waits = changes.some((item) => accessTo(item) === "review");
  $("status").textContent = status();
  renderClock();
  $("undo").disabled = Boolean(preview) || !draft.canUndo;
  $("publish").disabled = Boolean(preview) || changes.length === 0;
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

const secondsLeft = () => Math.floor((new Date(readme.until) - Date.now()) / 1000);

function renderClock() {
  const left = secondsLeft();
  $("on-air").hidden = !readme.until || left < 0;
  if ($("on-air").hidden) return;
  const mine = localStorage.getItem("my-edit") === String(readme.edit);
  const whose = mine ? "Your edit" : `An edit by ${readme.author || "a visitor"}`;
  const time = left < 86400 ? clock(left) : period(left / 60);
  $("on-air").replaceChildren(`${whose} is on air: `, el("strong", { textContent: time }), " left");
}

/** Every second. When the time is up, what is on air comes back, unless there are changes to lose. */
function tick() {
  if (!draft || !readme.until) return;
  renderClock();
  if (secondsLeft() >= 0) return;
  readme.until = null;
  if (Object.keys(draft.changes).length > 0) return renderBar();
  restart().then(() => toast("The time of the edit is up"), () => {});
}

function status() {
  if (owner) return readme.visitors ? "Visitors can edit" : "Visitors can't edit";
  return readme.visitors ? "" : "Editing is closed right now";
}

// README

function renderCanvas() {
  // the images leave the old page before the new one is in, and without them it is too short to stay scrolled;
  // on small screens what scrolls is the whole page
  const scrolled = [$("canvas"), document.scrollingElement].map((node) => [node, node.scrollTop]);
  const order = onScreen().get("order");
  const canEdit = !preview && canArrange();
  const drawn = [...$("canvas").querySelectorAll("img")];
  const page = el("div", { className: `readme${phone ? " phone" : ""}`, dataset: { theme } });
  if (order.length === 0) {
    page.append(
      el("div", { className: "empty" },
        el("h2", { textContent: "This README is empty" }),
        el("p", { textContent: canEdit ? "Start with the piece that goes on top." : "" }),
      ),
    );
  }
  order.forEach((piece, position) => page.append(
    preview ? previewedPiece(piece, drawn) : pieceAt(piece, position, order, drawn),
  ));
  if (canEdit) {
    page.append(
      el("button", {
        type: "button", className: "add", onclick: () => openCatalog(),
        textContent: order.length === 0 ? "Add a piece" : "Add or change pieces",
      }),
    );
  }
  $("canvas").replaceChildren(...(preview ? [bar()] : []), page);
  for (const [node, top] of scrolled) node.scrollTop = top;
}

// preview of an edit

function openPreview(edit) {
  if (edit) {
    const { items, changed, notes } = withEdit(readme, edit.changes);
    preview = { edit, items, changed, notes };
    compare(false);
    const first = document.querySelector(".piece.changed") ?? $("canvas");
    first.scrollIntoView({ block: changed.length > 0 ? "center" : "start" });
  } else {
    const { id } = preview.edit;
    preview = null;
    render();
    $(`preview-${id}`)?.focus({ preventScroll: true });
  }
}

function compare(isBefore) {
  const { edit, items } = preview;
  preview.isBefore = isBefore;
  preview.draft = new Draft(isBefore ? readme.items : items, readme.pieces);
  preview.author = isBefore ? readme.author : edit.show_author ? edit.author : "";
  render();
}

const bar = () =>
  previewBar(preview, editActions(preview.edit, ownerDo), compare, () => openPreview(null));

function previewedPiece(piece, drawn) {
  const isChanged = preview.changed.includes(piece);
  return el("div", { className: `piece${isChanged ? " changed" : ""}` },
    piece === "signature" && !readme.until
      ? el("span", { className: "missing", textContent: "Signature: shows who edited last and the time left" })
      : picture(piece, drawn));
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
  if (piece === "signature" && !readme.until) {
    pick.append(el("span", {
      className: "missing",
      textContent: "Signature: shows who edited last and the time left. Invisible while no edit is on air",
    }));
  } else {
    pick.append(picture(piece, drawn));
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

// catalog

function openCatalog(piece) {
  const order = draft.get("order");
  const narrow = matchMedia("(max-width: 700px)").matches; // one side at a time
  const missing = Object.keys(readme.pieces).find((name) => !order.includes(name));
  shelf = piece ?? (narrow ? null : (missing ?? order[0]));
  renderCatalog();
  $("catalog").showModal();
  $("designs").scrollTop = 0;
  document.querySelector(".entry[aria-current=true]")?.scrollIntoView({ block: "center" });
}

function renderCatalog() {
  const { pieces, slots } = readme;
  const order = draft.get("order");
  const names = Object.keys(pieces);
  const added = names.filter((name) => order.includes(name)).length;
  const full = order.length >= slots;
  $("catalog-count").textContent =
    `${added} of ${names.length} pieces in the README · ${order.length} of ${slots} places taken`;
  $("catalog").dataset.view = shelf ? "designs" : "pieces";

  const { scrollTop } = $("pieces");
  $("pieces").replaceChildren(...pieceList(pieces, draft, shelf, openShelf));
  $("pieces").scrollTop = scrollTop;
  if (!shelf) return $("designs").replaceChildren();

  const drawn = [...$("designs").querySelectorAll("img")];
  const can = {
    add: canArrange() && !full,
    remove: canArrange(),
    change: accessTo(`${shelf}.design`) !== "blocked",
    full,
  };
  const framed = (piece, design) =>
    el("span", { className: "frame", dataset: { theme } },
      piece === "signature" ? "59:59 left · last edited by…" : picture(piece, drawn, design));
  $("designs").replaceChildren(
    ...designList(pieces, draft, shelf, can, framed, { choose, add: addPiece, remove: removePiece }),
  );
}

function openShelf(piece) {
  shelf = piece;
  renderCatalog();
  $("designs").scrollTop = 0;
  const narrow = $("pieces").offsetParent === null;
  (narrow ? $("back") : document.querySelector(`[data-entry="${piece}"]`)).focus();
}

function choose(piece, design) {
  const isNew = !draft.get("order").includes(piece);
  if (isNew) addPiece(piece, { [`${piece}.design`]: design });
  else changeFromCatalog({ [`${piece}.design`]: design }, draft.get("order").indexOf(piece));
  document.querySelector(`[data-choice="${design}"]`).focus();
}

function addPiece(piece, values = {}) {
  const order = draft.get("order");
  const place = selected === null ? order.length : selected + 1;
  changeFromCatalog({ ...values, order: order.toSpliced(place, 0, piece) }, place);
  $("add-again")?.focus();
}

function removePiece(piece) {
  // the last one, so that a piece used twice loses the copy that was added later
  const order = draft.get("order");
  changeFromCatalog({ order: order.toSpliced(order.lastIndexOf(piece), 1) }, null);
  document.querySelector(`[data-entry="${piece}"]`).focus();
}

function changeFromCatalog(values, position) {
  draft.change(values);
  selected = position;
  tab = "piece";
  render();
  renderCatalog();
}

// permissions of everything, for the owner

let filter = "all";
let saving = Promise.resolve();

/** Shows the change at once and saves in the background, one after the other. */
function setPermissions(change) {
  Object.assign(readme.access, change.access);
  readme.visitors = change.visitors ?? readme.visitors;
  renderPermissions();
  saving = saving.then(async () => {
    try {
      await request("/api/owner", change);
      toast("Permissions saved");
    } catch (error) {
      toast(`Not saved: ${error.message}`);
      await open().catch(() => {}); // back to what the server has
      renderPermissions();
    }
  });
}

function openPermissions() {
  renderPermissions();
  $("permissions").showModal();
  $("each").scrollTop = 0;
}

function renderPermissions() {
  const { key } = document.activeElement.dataset;
  const set = (items, level) =>
    setPermissions({ access: Object.fromEntries(items.map((item) => [item, level])) });
  $("permissions-count").textContent = summary(readme);
  $("global").replaceChildren(
    ...globalLevels(readme, set, (visitors) => setPermissions({ visitors })),
  );
  $("filters").replaceChildren(...filterButtons(filter, (chosen) => {
    filter = chosen;
    renderPermissions();
  }));
  $("cards").replaceChildren(...pieceLevels(readme, draft.get("order"), filter, set));
  if (key) document.querySelector(`#permissions [data-key="${key}"]`)?.focus({ preventScroll: true });
}

// options

function renderPanel() {
  const content = {
    piece: piecePanel,
    visitors: () => visitorsPanel(readme, owner, ownerDo, openPermissions),
    edits: () => editsPanel(owner.edits, ownerDo, openPreview, preview?.edit.id),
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
        if (!preview) return renderPanel();
        preview = null; // the other tabs are about the draft
        render();
      },
    }),
  );
  return el("div", { className: "tabs", role: "tablist" }, ...buttons);
}

function piecePanel() {
  const piece = draft.get("order")[selected];
  if (!piece) return introduction();
  const { options, designs } = readme.pieces[piece];
  const hidden = ["design", ...designs[draft.design(piece)].hides];
  const shown = Object.entries(options).filter(
    ([option, { default: text, limit }]) => limit && typeof text === "string" && !hidden.includes(option),
  );
  const fields = shown.map(([option, { limit }]) =>
    field(`${piece}.${option}`, option === "link" ? "Link when clicked" : label(option), limit),
  );
  return [el("h2", { textContent: label(piece) }), designField(piece), ...fields, ...(piece === "repos" ? repositories() : [])];
}

/** The owner's repositories on GitHub. The list is null when the names must be typed. */
const owned = { list: undefined, ready: null };

function loadOwned() {
  owned.ready ??= load("/api/owned")
    .then(({ repos }) => repos, () => null)
    .then((repos) => (owned.list = repos));
}

function repositories() {
  if (owner) loadOwned();
  const { options } = readme.pieces.repos;
  function change(values, focus) {
    draft.change(values);
    renderBar();
    refreshImages();
    const { scrollTop } = $("panel");
    renderPanel();
    $("panel").scrollTop = scrollTop;
    document.getElementById(focus)?.focus({ preventScroll: true });
  }
  function type(item, value, field) {
    draft.set(item, value, field);
    redrawSoon();
    renderBar();
  }
  return reposFields(options, draft, (item) => accessTo(item) !== "blocked", change, type, owned);
}

function designField(piece) {
  const item = `${piece}.design`;
  const total = Object.keys(readme.pieces[piece].designs).length;
  return el("div", { className: "field" },
    el("div", { className: "top" },
      el("strong", { textContent: "Design" }),
      el("span", { className: "count", textContent: plural(total, "option") }),
    ),
    el("button", {
      type: "button", className: "current", onclick: () => openCatalog(piece),
      ariaLabel: `Design: ${label(draft.design(piece))}. Open the catalog`,
    }, label(draft.design(piece)), el("span", { textContent: "See all" })),
    owner ? accessSelect(readme, item, "Who can change the design", ownerDo) : null,
  );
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
      redrawSoon();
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
    const visitor = readme.until;
    await request("/api/owner", { items: draft.changes });
    await restart();
    toast(visitor && !readme.until ? "Published, in place of the visitor's edit" : "Published");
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
  const { id, status: sent } = await answer.json();
  localStorage.setItem("my-edit", id);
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
  drawAhead();
});
makeSortable($("canvas"), move);
$("canvas").addEventListener("click", ({ target }) => {
  if (preview || selected === null || target.closest(".piece, .add, .preview")) return;
  selected = null;
  render();
});
$("undo").addEventListener("click", () => {
  draft.undo();
  if (selected >= draft.get("order").length) selected = null;
  render();
});
$("publish").addEventListener("click", publish);
$("back").addEventListener("click", () => {
  const piece = shelf;
  shelf = null;
  renderCatalog();
  document.querySelector(`[data-entry="${piece}"]`).focus();
});
$("permissions").addEventListener("close", async () => {
  await saving;
  render();
});
$("catalog").addEventListener("close", () => {
  document.querySelector(".piece.selected")?.scrollIntoView({ block: "center" });
});
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
// a click outside closes these two; the form to publish stays, as it may have a text half written
document.querySelectorAll("dialog.wide").forEach((dialog) => {
  const isOutside = ({ clientX: x, clientY: y }) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return x < left || x > right || y < top || y > bottom;
  };
  let pressed = false; // the press counts too, or dragging from the inside out would close it
  dialog.addEventListener("pointerdown", (event) => (pressed = isOutside(event)));
  dialog.addEventListener("click", (event) => {
    if (pressed && isOutside(event)) dialog.close();
    pressed = false; // the keyboard also clicks, with no position
  });
});
addEventListener("beforeunload", (event) => {
  if (draft && Object.keys(draft.changes).length > 0) event.preventDefault();
});
setInterval(tick, 1000);

if (location.search === "?login=refused") {
  toast("Only Matheus can sign in as the owner");
  history.replaceState(null, "", "/");
}
restart().then(() => {
  greet();
  drawAhead();
}, () => {
  enter();
  $("canvas").replaceChildren(
    el("p", { textContent: "The editor could not open. Reload the page to try again." }),
  );
});

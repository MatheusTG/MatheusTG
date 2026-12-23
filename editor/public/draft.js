/** The same text for the same value: the database changes the order of the names in an object. */
const written = (value) =>
  JSON.stringify(value?.constructor === Object ? Object.entries(value).sort() : value);

/** What is being edited, compared with what is saved. */
export class Draft {
  #past = [];
  #lastItem = null;

  constructor(saved, pieces) {
    this.saved = saved;
    this.items = { ...saved };
    this.pieces = pieces;
  }

  #default(item) {
    if (item === "order") return [];
    const [piece, option] = item.split(".");
    return this.pieces[piece].options[option].default;
  }

  get(item) {
    const value = this.items[item] ?? this.#default(item);
    const [piece, option] = item.split(".");
    const { choices } = this.pieces[piece]?.options[option] ?? {};
    // what was saved may name something that no longer exists
    if (value?.constructor === Object) {
      const names = this.#default(item);
      const known = Object.entries(value).filter(([name]) => name in names);
      return { ...names, ...Object.fromEntries(known) };
    }
    if (!choices) return value;
    if (Array.isArray(value)) return value.filter((name) => name in choices);
    return value in choices ? value : this.#default(item);
  }

  /** "field" tells apart the fields that write in the same item. */
  set(item, value, field = item) {
    // typing in the same field is one step to undo
    if (item === "order" || field !== this.#lastItem) this.#past.push(this.items);
    this.#lastItem = field;
    this.items = { ...this.items, [item]: value };
  }

  /** Changes several items in one step. */
  change(values) {
    this.#past.push(this.items);
    this.#lastItem = null;
    this.items = { ...this.items, ...values };
  }

  /** The design in use, or the default if that one no longer exists. */
  design(piece) {
    const design = this.get(`${piece}.design`);
    return design in this.pieces[piece].designs ? design : this.#default(`${piece}.design`);
  }

  get canUndo() {
    return this.#past.length > 0;
  }

  undo() {
    this.items = this.#past.pop();
    this.#lastItem = null;
  }

  get changes() {
    const changed = Object.keys(this.items).filter((item) => {
      const before = this.saved[item] ?? this.#default(item);
      return written(this.items[item]) !== written(before);
    });
    return Object.fromEntries(changed.map((item) => [item, this.items[item]]));
  }
}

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
    return this.items[item] ?? this.#default(item);
  }

  set(item, value) {
    // typing in the same field is one step to undo
    if (item === "order" || item !== this.#lastItem) this.#past.push(this.items);
    this.#lastItem = item;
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
      return JSON.stringify(this.items[item]) !== JSON.stringify(before);
    });
    return Object.fromEntries(changed.map((item) => [item, this.items[item]]));
  }
}

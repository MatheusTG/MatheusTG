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
    return option === "link" ? "" : this.pieces[piece][option].default;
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

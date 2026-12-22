/** Lets the pieces inside the container be dragged; "move" gets the old and the new position. */
export function makeSortable(container, move) {
  let dragged = null;
  let drop = null;

  const pieces = () => [...container.querySelectorAll(".piece")];

  function clear() {
    drop?.piece.classList.remove("drop-before", "drop-after", "beside");
    drop = null;
  }

  function mark(piece, x, y) {
    const { left, top, width, height } = piece.getBoundingClientRect();
    const beside = width < piece.parentElement.clientWidth / 2;
    const after = beside ? x > left + width / 2 : y > top + height / 2;
    clear();
    drop = { piece, after };
    piece.classList.add(after ? "drop-after" : "drop-before");
    piece.classList.toggle("beside", beside);
  }

  container.addEventListener("dragstart", (event) => {
    dragged = event.target.closest(".piece");
    event.dataTransfer.effectAllowed = "move";
  });
  container.addEventListener("dragover", (event) => {
    if (!dragged) return;
    event.preventDefault();
    // in the space between two pieces, the last mark stays
    const piece = event.target.closest(".piece");
    if (piece) mark(piece, event.clientX, event.clientY);
  });
  container.addEventListener("drop", (event) => {
    event.preventDefault();
    if (!drop) return;
    const from = pieces().indexOf(dragged);
    const to = pieces().indexOf(drop.piece) + (drop.after ? 1 : 0);
    // taking the piece out moves the next ones up
    const place = to > from ? to - 1 : to;
    if (place !== from) move(from, place);
  });
  container.addEventListener("dragend", () => {
    clear();
    dragged = null;
  });
}

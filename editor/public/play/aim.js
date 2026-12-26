// The player chooses where the bomb falls, in the same two ways with a mouse and with a finger:
// a press on its button and another on the place, or dragging it from the button to the place.
const STILL = 12; // pixels that a press may move and still not be a drag

/** `reach` tells how big the field is on the screen, and `drop` takes a place given from the robot. */
export function createAim(canvas, button, { reach, isReady, isStick, drop }) {
  let isChosen = false; // the button was pressed, and the place comes next
  let mouse = null; // where it is, to show the aim before the click
  let held = null; // the press that is taking the bomb to a place

  const under = ({ x, y }) => {
    const { zoom } = reach();
    return [(x - canvas.clientWidth / 2) / zoom, (y - canvas.clientHeight / 2) / zoom];
  };
  const isOverButton = ({ x, y }) => {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    return x > left && x < right && y > top && y < bottom;
  };
  const at = (event) => ({ x: event.clientX, y: event.clientY });
  const release = () => { [held, isChosen] = [null, false]; };

  function press(event, isDrag) {
    held = { id: event.pointerId, from: at(event), ...at(event), isDrag, hasMoved: !isDrag };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    if (event.pointerType === "mouse") mouse = at(event);
    if (held?.id !== event.pointerId) return;
    Object.assign(held, at(event));
    if (Math.hypot(held.x - held.from.x, held.y - held.from.y) > STILL) held.hasMoved = true;
  }

  function lift(event) {
    if (held?.id !== event.pointerId) return;
    const { isDrag, hasMoved, x, y } = held, wasChosen = isChosen;
    release();
    if (!hasMoved) isChosen = !wasChosen; // a second press on the button gives up
    else if (!isDrag || !isOverButton({ x, y })) drop(under({ x, y }));
  }

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (!held && isReady()) press(event, true);
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (isChosen && !held && event.button === 0 && !isStick(event)) press(event, false);
  });
  canvas.addEventListener("pointerleave", () => { mouse = null; });
  for (const one of [button, canvas]) {
    one.addEventListener("pointermove", move);
    one.addEventListener("pointerup", lift);
    one.addEventListener("pointercancel", (event) => { if (held?.id === event.pointerId) held = null; });
  }

  return {
    isChosen: () => isChosen || Boolean(held),
    /** From the robot, or nothing when there is no place to show. */
    place: () => (held?.hasMoved && !(held.isDrag && isOverButton(held)) ? under(held) : isChosen && !held && mouse ? under(mouse) : null),
    release,
  };
}

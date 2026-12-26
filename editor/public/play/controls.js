// Keyboard and touch, both turned into the whole numbers from -16 to 16 that the rules take.
const KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createControls(canvas, { pause, full, pick, mute, turn }) {
  const held = new Set();
  let stick = null, hasTouch = matchMedia("(pointer: coarse)").matches;

  addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (KEYS[event.code]) {
      event.preventDefault();
      held.add(event.code);
      if (!event.repeat) turn(...KEYS[event.code]);
    } else if (event.repeat) return;
    else if (event.code === "KeyP" || event.code === "Escape") pause();
    else if (event.code === "KeyF") full();
    else if (event.code === "KeyM") mute();
    else if (/^(Digit|Numpad)[1-3]$/.test(event.code)) pick(Number(event.code.at(-1)) - 1);
  });
  addEventListener("keyup", (event) => held.delete(event.code));
  addEventListener("blur", () => held.clear());

  /** Always in the same place, at the bottom left, where the thumb already is. */
  const center = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    return { x: 100, y: height - (width > height && height <= 500 ? 112 : 240) };
  };
  const isStick = (event) => event.pointerType !== "mouse" && Math.hypot(event.clientX - center().x, event.clientY - center().y) < 120;

  function follow(event) {
    const { x, y } = center(), dx = (event.clientX - x) / 46, dy = (event.clientY - y) / 46;
    const size = Math.max(1, Math.hypot(dx, dy));
    [stick.dx, stick.dy] = [dx / size, dy / size];
  }

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (event.pointerType !== "mouse") hasTouch = true;
    if (stick || !isStick(event)) return;
    stick = { id: event.pointerId };
    follow(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => { if (stick?.id === event.pointerId) follow(event); });
  for (const name of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(name, (event) => { if (stick?.id === event.pointerId) stick = null; });
  }

  return {
    isStick,
    /** Where to draw it, or nothing without a touch screen. */
    stick: () => (hasTouch ? { dx: 0, dy: 0, ...stick, ...center() } : null),
    // a key still held when a panel closes keeps working; the finger has to touch again
    release: () => { stick = null; },
    move() {
      if (stick) return [Math.round(stick.dx * 16) || 0, Math.round(stick.dy * 16) || 0];
      let x = 0, y = 0;
      for (const code of held) {
        x += KEYS[code][0];
        y += KEYS[code][1];
      }
      return [Math.sign(x) * 16, Math.sign(y) * 16];
    },
  };
}

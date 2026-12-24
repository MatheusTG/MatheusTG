// The colors and the small shapes that every drawing of the game uses.
export const INK = "#1c0810", MINT = "#7ff0e2", CORAL = "#ff6b57", YELLOW = "#ffd84d";

export function box(x, left, top, width, height, radius, fill, line) {
  x.beginPath();
  x.roundRect(left, top, width, height, radius);
  x.fillStyle = fill;
  x.fill();
  if (line) { x.strokeStyle = line; x.stroke(); }
}

export function dot(x, cx, cy, radius, fill) {
  x.beginPath();
  x.arc(cx, cy, radius, 0, 7);
  x.fillStyle = fill;
  x.fill();
}

export function shadow(x, y, width, height) {
  x.fillStyle = "#00000050";
  x.beginPath();
  x.ellipse(0, y, width, height, 0, 0, 7);
  x.fill();
}

export function eyes(x, y, size, apart, middle = 0) {
  for (const side of [-1, 1]) {
    dot(x, middle + side * apart, y, size, "#fff");
    dot(x, middle + side * apart, y + size * 0.2, size * 0.5, INK);
  }
}

export function line(x, points, color, width) {
  x.beginPath();
  for (const [px, py] of points) x.lineTo(px, py);
  x.strokeStyle = color;
  x.lineWidth = width;
  x.stroke();
}

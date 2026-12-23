export const $ = (id) => document.getElementById(id);

export function el(tag, props = {}, ...children) {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, dataset);
  node.append(...children.filter((child) => child !== null));
  return node;
}

export const label = (name) => (name[0].toUpperCase() + name.slice(1)).replaceAll("-", " ");
export const plural = (count, name) => `${count} ${name}${count === 1 ? "" : "s"}`;
export const date = (iso) =>
  new Date(iso).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });

/** Hours only show up when there are any: 59:32 or 1:59:32. */
export function clock(seconds) {
  const two = (number) => String(number).padStart(2, "0");
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  return `${hours ? `${hours}:` : ""}${two(minutes)}:${two(seconds % 60)}`;
}

export function period(minutes) {
  if (minutes < 60) return plural(minutes, "minute");
  if (minutes < 48 * 60) return plural(Math.round((minutes / 60) * 10) / 10, "hour");
  return plural(Math.round(minutes / 60 / 24), "day");
}

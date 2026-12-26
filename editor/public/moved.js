// The game has its own site now. This takes the player there, with the progress kept in this browser,
// which the new address can't see. Nothing is erased here.
const KEYS = ["data-keeper-campaign", "data-keeper-runs", "data-keeper-best", "data-keeper-language", "data-keeper-sound"];

export function addressWith(address, storage) {
  const moved = {};
  try {
    for (const key of KEYS) if (storage.getItem(key) !== null) moved[key] = storage.getItem(key);
  } catch { /* this browser keeps nothing */ }
  // after the #, so it never reaches a server
  return Object.keys(moved).length ? `${address}#moved=${encodeURIComponent(JSON.stringify(moved))}` : address;
}

if (globalThis.document) {
  const link = document.getElementById("game");
  let storage = null;
  try { storage = localStorage; } catch { /* it is blocked */ }
  link.href = addressWith(link.href, storage);
  location.replace(link.href);
}

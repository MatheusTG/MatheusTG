// The game as an app: installing it, playing without internet, and the back button of the phone.

export const isInstalled = ["fullscreen", "standalone"].some((mode) => matchMedia(`(display-mode: ${mode})`).matches) || navigator.standalone === true;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** `onChange` runs when the browser starts or stops offering to install the game. */
export function createInstall(onChange) {
  let offer = null;
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // the button of the title screen asks instead
    offer = event;
    onChange();
  });
  addEventListener("appinstalled", () => {
    offer = null;
    onChange();
  });
  // it fails where the page can't keep files, as inside a Claude artifact; the game works the same
  navigator.serviceWorker?.register("play-worker.js", { scope: "play" }).catch(() => {});
  return {
    isOffered: () => !isInstalled && Boolean(offer || isApple),
    /** Says whether the browser could ask. Safari can't: there the player has to do it. */
    async ask() {
      if (!offer) return false;
      const asked = offer;
      offer = null; // each offer works only once
      await asked.prompt();
      onChange();
      return true;
    },
  };
}

/** In the app, going back would close it in the middle of a run. `onBack` runs instead, except on the title screen. */
export function createBack(isTitle, onBack) {
  const enter = () => { if (isInstalled && !isTitle() && !history.state?.inside) history.pushState({ inside: true }, ""); };
  addEventListener("popstate", () => {
    if (!isInstalled || isTitle()) return;
    onBack();
    enter();
  });
  return enter;
}

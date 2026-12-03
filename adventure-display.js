(() => {
  const button = document.getElementById("adventure-fullscreen");
  const status = document.getElementById("adventure-display-status");
  const embeddedGame = window.frameElement?.id === "kotama-mobile-game";
  const displayDocument = embeddedGame ? window.parent.document : document;
  const root = displayDocument.documentElement;
  if (!button || !displayDocument.fullscreenEnabled || typeof root.requestFullscreen !== "function") return;

  const topbar = document.querySelector(".game > .topbar");
  const game = document.querySelector(".game");
  const icon = button.querySelector("path");
  let pending = false;

  function placeControl() {
    if (document.body.classList.contains("town-shell")) {
      if (button.parentElement !== topbar) topbar.append(button);
    } else if (button.parentElement !== document.body) {
      document.body.insertBefore(button, game);
    }
  }

  function syncControl() {
    const active = displayDocument.fullscreenElement === root;
    const label = active ? "全画面を終了" : "全画面にする";
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(active));
    button.title = label;
    icon.setAttribute("d", active
      ? "M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"
      : "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5");
  }

  button.addEventListener("click", async () => {
    if (pending) return;
    pending = true;
    status.textContent = "";
    try {
      if (displayDocument.fullscreenElement === root) await displayDocument.exitFullscreen();
      else {
        await root.requestFullscreen();
        if (embeddedGame) {
          // Unsupported orientation locks fall back to the rotated viewport.
          try { await window.parent.screen.orientation?.lock?.("landscape"); } catch {}
        }
      }
    } catch {
      status.textContent = "全画面表示を切り替えられませんでした。";
    } finally {
      pending = false;
      syncControl();
    }
  });
  displayDocument.addEventListener("fullscreenchange", syncControl);
  new MutationObserver(placeControl).observe(document.body, {
    attributes: true,
    attributeFilter: ["data-screen"]
  });
  placeControl();
  syncControl();
  button.hidden = false;
})();

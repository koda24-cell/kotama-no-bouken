(() => {
  const button = document.getElementById("adventure-fullscreen");
  const status = document.getElementById("adventure-display-status");
  if (!button || !status) return;
  const embeddedGame = window.frameElement?.id === "kotama-mobile-game";
  const displayWindow = embeddedGame ? window.parent : window;
  const displayDocument = displayWindow.document;
  const root = displayDocument.documentElement;
  const standalone = displayWindow.navigator.standalone === true ||
    displayWindow.matchMedia("(display-mode: standalone)").matches ||
    displayWindow.matchMedia("(display-mode: fullscreen)").matches;
  const ios = /iPhone|iPod|iPad/.test(displayWindow.navigator.userAgent) ||
    (/Mac/.test(displayWindow.navigator.platform) && displayWindow.navigator.maxTouchPoints > 1);
  const insetMode = standalone && embeddedGame;
  const nativeMode = !insetMode && displayDocument.fullscreenEnabled &&
    typeof root.requestFullscreen === "function";
  const helpMode = !insetMode && !nativeMode && ios && !standalone;
  if (!insetMode && !nativeMode && !helpMode) return;

  const topbar = document.querySelector(".game > .topbar");
  const game = document.querySelector(".game");
  const icon = button.querySelector("path");
  let pending = false;

  function placeControl() {
    if (document.body.classList.contains("town-shell") && topbar) {
      if (button.parentElement !== topbar) topbar.append(button);
    } else if (game && button.parentElement !== document.body) {
      document.body.insertBefore(button, game);
    }
  }

  function syncControl() {
    const active = insetMode ? !root.classList.contains("kotama-inset-display")
      : nativeMode && displayDocument.fullscreenElement === root;
    const label = helpMode ? "全画面で遊ぶ方法" : active
      ? (insetMode ? "余白付き表示にする" : "全画面を終了") : "全画面にする";
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(active));
    button.title = label;
    icon?.setAttribute("d", active
      ? "M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"
      : "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5");
  }

  button.addEventListener("click", async () => {
    if (pending) return;
    pending = true;
    status.textContent = "";
    try {
      if (helpMode) {
        const message = "Safariの共有メニューから「ホーム画面に追加」を選び、追加したアイコンから起動するとブラウザバーなしで遊べます。SafariとWebアプリでセーブや認証が別になる場合があります。";
        status.textContent = message;
        window.alert(message);
      } else if (insetMode) {
        root.classList.toggle("kotama-inset-display");
        status.textContent = root.classList.contains("kotama-inset-display")
          ? "余白付き表示に切り替えました。Safariのバーは表示されません。"
          : "全画面表示に切り替えました。";
      } else if (displayDocument.fullscreenElement === root) {
        await displayDocument.exitFullscreen();
      } else {
        await root.requestFullscreen();
        if (embeddedGame) {
          try { await displayWindow.screen.orientation?.lock?.("landscape"); } catch {}
        }
      }
    } catch {
      status.textContent = "全画面表示を切り替えられませんでした。";
      window.alert(status.textContent);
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

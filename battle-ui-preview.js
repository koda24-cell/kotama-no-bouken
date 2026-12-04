"use strict";
/* Updated battle UI is the default on development.
   ?battleUiPreview=0 temporarily disables it for regression comparison.
   Battle rules, saves, party size and command handlers are unchanged. */
(function () {
  let disabled = false;
  try { disabled = new URLSearchParams(location.search).get("battleUiPreview") === "0"; }
  catch (_) { /* Keep the updated UI enabled if URL parsing is unavailable. */ }
  if (disabled) return;
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = "./css/15-battle-ui-refresh.css?v=20261126-asset-organized";
  const mobileSheet=document.getElementById("mobile-landscape-css");
  if(mobileSheet)document.head.insertBefore(sheet,mobileSheet);else document.head.appendChild(sheet);
  function setup() {
    const battle = document.getElementById("battle");
    const party = document.getElementById("battle-party");
    if (!battle || !party) return;
    battle.classList.add("battle-ui-preview");
    // Preview-only rearrangement. Move the existing EVENT node instead of
    // cloning it, preserving aria-live, tutorial selectors and log updates.
    const bottom = document.getElementById("battle-bottom");
    const eventWindow = battle.querySelector(".event-window");
    const infoWindow = bottom?.querySelector(".command-info-window");
    if (bottom && eventWindow && infoWindow) {
      bottom.insertBefore(eventWindow, infoWindow);
      bottom.classList.add("battle-preview-bottom");
    }

    // The old battle-support strip is redundant: COMMAND INFO is the single
    // description surface. Keep its element for game logic but hide visually.
    const support = document.getElementById("battle-support");
    if (support) support.hidden = true;
    const commandHint = document.getElementById("command-hint");
    if (commandHint) commandHint.hidden = true;
    const infoDescription = document.getElementById("command-description");
    if (infoDescription) {
      const initialPrompt = "コマンドを選ぶと説明がここに表示されます。";
      let hasSelectedCommand = false;
      const markSelected = event => {
        if (!event.target.closest("#battle-commands button, .battle-preview-primary-rail button")) return;
        hasSelectedCommand = true;
      };
      battle.addEventListener("click", markSelected, true);
      // Show the guidance only before the first command selection.
      // Later skill/attack descriptions remain under control of game logic.
      requestAnimationFrame(() => {
        if (!hasSelectedCommand && battle.classList.contains("active"))
          infoDescription.textContent = initialPrompt;
      });
    }

    // Both the main command panel and its submenu are anchored to the
    // SAME arena coordinate system, regardless of EVENT/INFO panel height.
    const arenaCommandHost = battle.querySelector(".battle-arena");
    const commandWindow = bottom?.querySelector(".command-window");
    if (arenaCommandHost && commandWindow) {
      arenaCommandHost.appendChild(commandWindow);
      commandWindow.classList.add("battle-preview-arena-command");
    }
    // Legacy 3DS-style key badges are removed in preview, without removing buttons.
    const eventTitle = eventWindow?.querySelector(".window-title");
    if (eventTitle) {
      eventTitle.textContent = "EVENT";
      eventTitle.setAttribute("aria-label", "イベントログ");
    }
    // EVENT belongs only to the log panel. Do not move its title into the
    // action window, which is reused as the skill submenu.
    // Rare slime HP sits above its head; update after enemy changes.
    const enemyDisplay = document.getElementById("battle-enemy");
    const enemyName = document.getElementById("enemy-name");
    if (enemyDisplay && enemyName) {
      const syncRareSlime = () => enemyDisplay.classList.toggle("battle-rare-slime", /はぐれスライム/.test(enemyName.textContent || ""));
      new MutationObserver(syncRareSlime).observe(enemyName, {childList:true,subtree:true,characterData:true});
      syncRareSlime();
    }
    // Move the original LOG / enemy / ally controls to the reference-style top HUD.
    // Moving real nodes preserves their event listeners and dialog behavior.
    const arenaHeader = document.createElement("div");
    arenaHeader.className = "battle-preview-top-hud";
    const tabs = document.createElement("nav");
    tabs.className = "battle-preview-tabs";
    tabs.setAttribute("aria-label", "戦闘情報");
    const logButton = document.getElementById("battle-log-open");
    const analyzeTabs = battle.querySelector(".analyze-tabs");
    if (logButton) { logButton.replaceChildren(document.createTextNode("LOG")); tabs.appendChild(logButton); }
    if (analyzeTabs) {
      const enemyTab = analyzeTabs.querySelector("#analyze-enemy-button");
      const allyTab = analyzeTabs.querySelector("#analyze-party-button") || analyzeTabs.querySelector("#analyze-ally-button") || analyzeTabs.querySelectorAll("button")[1];
      if (enemyTab) enemyTab.replaceChildren(document.createTextNode("敵"));
      if (allyTab) allyTab.replaceChildren(document.createTextNode("味方"));
      tabs.appendChild(analyzeTabs);
    }
    const counter = document.getElementById("turn-counter");
    if (counter) {
      arenaHeader.appendChild(counter);
      const formatTurn = () => {
        const turn = typeof battleState !== "undefined" ? Math.max(1, (Number(battleState.turnCount) || 0) + 1) : 1;
        const label = "TURN " + turn;
        const phase = typeof battleState !== "undefined" && battleState.busy ? "行動中" : "行動選択";
        if (counter.textContent !== label) counter.textContent = label;
        if (counter.dataset.phase !== phase) counter.dataset.phase = phase;
      };
      const turnObserver = new MutationObserver(formatTurn);
      turnObserver.observe(counter, {childList:true,characterData:true,subtree:true});
      formatTurn();
    }
    // The original EVENT heading shares the upper HUD row with TURN.
    // Move, do not clone, so the event panel cannot show a second heading.
    // Move the complete live EVENT panel, including its message, beside TURN.
    // Moving only the heading left an orphaned event message at the bottom.
    if (eventWindow) {
      eventWindow.classList.add("battle-preview-header-event-window");
      arenaHeader.appendChild(eventWindow);
    }
    arenaHeader.appendChild(tabs);
    battle.querySelector(".battle-arena")?.prepend(arenaHeader);

    // On phones the title bar is hidden. Keep the real retreat and menu
    // controls available in the battle HUD and restore them on desktop.
    const compactMedia = matchMedia("(orientation: landscape) and (pointer: coarse) and (max-height: 600px)");
    const hudControls = ["retreat-button", "list-button", "list-menu"].flatMap(id => {
      const control = document.getElementById(id);
      if (!control) return [];
      const anchor = document.createComment(id);
      control.before(anchor);
      return [{ control, anchor }];
    });
    const mapToggle = document.getElementById("battle-field-map-toggle");
    if (mapToggle) {
      const compactMapToggle = document.createElement("button");
      compactMapToggle.type = "button";
      compactMapToggle.className = "battle-compact-map-toggle";
      compactMapToggle.textContent = mapToggle.textContent;
      compactMapToggle.setAttribute("aria-controls", "battle-field-map");
      compactMapToggle.addEventListener("click", () => mapToggle.click());
      const syncMap = () => {
        compactMapToggle.hidden = mapToggle.hidden;
        compactMapToggle.setAttribute("aria-expanded", mapToggle.getAttribute("aria-expanded") || "false");
      };
      new MutationObserver(syncMap).observe(mapToggle, { attributes: true, attributeFilter: ["hidden", "aria-expanded"] });
      tabs.prepend(compactMapToggle);
      syncMap();
    }
    const syncCompactHud = () => {
      const compact = compactMedia.matches && battle.classList.contains("active");
      if (battle.classList.contains("battle-compact-view") === compact) return;
      battle.classList.toggle("battle-compact-view", compact);
      for (const { control, anchor } of hudControls) {
        if (compact && control.parentNode !== tabs) tabs.append(control);
        else if (!compact && control.parentNode !== anchor.parentNode) anchor.after(control);
      }
      if (typeof updateTutorialSpotlight === "function") requestAnimationFrame(updateTutorialSpotlight);
    };
    compactMedia.addEventListener("change", syncCompactHud);
    new MutationObserver(syncCompactHud).observe(battle, { attributes: true, attributeFilter: ["class"] });
    syncCompactHud();
    // Observe the existing renderer; only set CSS order, never replace cards or handlers.
    function updateRows() {
      const cards = Array.from(party.querySelectorAll(".battle-member"));
      const choosingMove = typeof battleState !== "undefined" && battleState.menuMode === "formation-move";
      party.classList.toggle("battle-formation-choosing", choosingMove);
      if (!choosingMove) {
        party.querySelectorAll(".battle-formation-empty-slot").forEach(el => el.remove());
        party.querySelectorAll(".battle-member").forEach(el => el.classList.remove("battle-formation-target"));
      }
      let front = 0, rear = 0;
      const totalFront = cards.filter(card => card.dataset.row !== "rear").length;
      const totalRear = cards.length - totalFront;
      for (const card of cards) {
        const isRear = card.dataset.row === "rear";
        const index = isRear ? rear++ : front++;
        const member = typeof getCharacter === "function" ? getCharacter(card.dataset.partyId) : null;
        const slot = typeof window.kotamaBattleSlotOfParty === "function" && member
          ? window.kotamaBattleSlotOfParty(member) : index;
        const order = String((isRear ? 3 : 0) + slot);
        // Preserve the three fixed positions even when a row has only two members.
        const moving = typeof battleState !== "undefined" && battleState.menuMode === "formation-move";
        const rowCount = isRear ? totalRear : totalFront;
        // Center two-person rows in ordinary battle; reveal fixed 3-slot
        // alignment only while choosing a formation destination.
        const activeActor = typeof currentActor === "function" ? currentActor() : null;
        const destinationRow = activeActor && window.kotamaBattleRowOfParty
          ? (window.kotamaBattleRowOfParty(activeActor) === "front" ? "rear" : "front") : null;
        // Keep the non-target row centered even while choosing a destination.
        const start = rowCount === 2 && (!moving || (isRear ? "rear" : "front") !== destinationRow)
          ? 2 + index * 2 : 1 + slot * 2;
        const column = String(start) + " / span 2";
        const gridRow = isRear ? "2" : "1";
        const row = isRear ? "rear" : "front";
        if (card.style.getPropertyValue("--battle-row-order") !== order) card.style.setProperty("--battle-row-order", order);
        if (card.style.getPropertyValue("--battle-column") !== column) card.style.setProperty("--battle-column", column);
        if (card.style.getPropertyValue("--battle-grid-row") !== gridRow) card.style.setProperty("--battle-grid-row", gridRow);
        if (card.dataset.previewRow !== row) card.dataset.previewRow = row;
      }
      if (choosingMove && typeof window.kotamaBattleRowOfParty === "function") {
        const actor = typeof currentActor === "function" ? currentActor() : null;
        const targetRow = actor && window.kotamaBattleRowOfParty(actor) === "front" ? "rear" : "front";
        const taken = new Set(cards.filter(card => card.dataset.previewRow === targetRow).map(card => {
          const member = typeof getCharacter === "function" ? getCharacter(card.dataset.partyId) : null;
          return member && typeof window.kotamaBattleSlotOfParty === "function" ? window.kotamaBattleSlotOfParty(member) : -1;
        }));
        for (let slot = 0; slot < 3; slot++) {
          const key = targetRow + "-" + slot;
          let placeholder = party.querySelector('.battle-formation-empty-slot[data-slot-key="' + key + '"]');
          if (!taken.has(slot)) {
            if (!placeholder) {
              placeholder = document.createElement("div");
              placeholder.className = "battle-formation-empty-slot";
              placeholder.dataset.slotKey = key;
              placeholder.textContent = "空欄";
              party.appendChild(placeholder);
            }
            placeholder.style.gridColumn = (slot * 2 + 1) + " / span 2";
            placeholder.style.gridRow = targetRow === "rear" ? "2" : "1";
          } else placeholder?.remove();
        }
        party.querySelectorAll(".battle-formation-empty-slot").forEach(el => {
          if (!el.dataset.slotKey.startsWith(targetRow + "-")) el.remove();
        });
      }
      if (party.dataset.frontCount !== String(front)) party.dataset.frontCount = String(front);
      if (party.dataset.rearCount !== String(rear)) party.dataset.rearCount = String(rear);
    }
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; updateRows(); });
    });
    observer.observe(party, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-row"] });
    updateRows();
    window.kotamaBattleRefreshFormationSlots = updateRows;
    // Read-only actor portrait and individual union charge, sourced from existing game state.
    const arena = battle.querySelector(".battle-arena");
    const hud = document.createElement("aside");
    hud.className = "battle-preview-hero";
    hud.setAttribute("aria-label", "行動中のキャラクターとユニオンゲージ");
    const portrait = document.createElement("div");
    portrait.className = "battle-preview-portrait";
    const name = document.createElement("strong");
    const meter = document.createElement("div");
    meter.className = "battle-preview-union";
    const meterLabel = document.createElement("span");
    const meterTrack = document.createElement("div");
    const meterFill = document.createElement("i");
    meterTrack.appendChild(meterFill);
    meter.append(meterLabel, meterTrack);
    const executionLabel = document.createElement("span");
    executionLabel.className = "battle-execution-label";
    executionLabel.textContent = "行動実行中…";
    executionLabel.setAttribute("role","status");
    executionLabel.hidden = true;
    portrait.appendChild(executionLabel);
    hud.append(portrait, name);
    arena?.appendChild(hud);
    // Gauge is arena-anchored, not portrait-anchored: ready effects cannot move it.
    arena?.appendChild(meter);
    function updateHero() {
      if (!battle.classList.contains("active")) return;
      const executing = !!battleState.busy && !battleState.stageFinished && battleState.enemy && document.getElementById("battle-result")?.hidden !== false && !(battleState.tutorialMode && tutorialState.phase === "battle-retreat");
      battle.classList.toggle("battle-execution-view", !!executing);
      executionLabel.hidden = !executing;
      const members = typeof getParty === "function" ? getParty() : [];
      const title = document.getElementById("command-title")?.textContent || "";
      const activeId = typeof battleState !== "undefined" ? (battleState.busy ? battleState.actingIds?.[0] : battleState.turnOrder?.[battleState.currentActorIndex]) : null;
      const actor = members.find(c => c.id === activeId) || members.find(c => title.includes(c.name)) || members[0];
      if (!actor) { hud.hidden = true; return; }
      hud.hidden = false;
      if (hud.dataset.actorId !== actor.id || (actor.image && !portrait.querySelector("img") && portrait.childNodes.length === 1)) {
        hud.dataset.actorId = actor.id;
        portrait.replaceChildren(executionLabel);
        const portraitSrc = actor.image;
        if (portraitSrc) {
          const img = document.createElement("img");
          img.src = portraitSrc;
          img.alt = "";
          img.onerror = () => { img.remove(); portrait.append(document.createTextNode(actor.emblem || "◇")); };
          portrait.appendChild(img);
        } else portrait.append(document.createTextNode(actor.emblem || "◇"));
        name.textContent = actor.name;
      }
      const skill = typeof unionSkills !== "undefined" ? unionSkills[actor.id] : null;
      const required = Math.max(1, Number(skill?.requiredHits) || 1);
      const charge = typeof battleState !== "undefined" ? Math.max(0, Number(battleState.unionGauges?.[actor.id]) || 0) : 0;
      const percent = skill ? Math.min(100, charge / required * 100) : 0;
      meterLabel.textContent = skill ? "UNION " + Math.round(percent) + "%" : "UNION";
      meterLabel.title = skill ? charge + " / " + required : "未設定";
      meter.classList.toggle("battle-union-ready", !!skill && percent >= 100);
      // Ready state is shared by the always-visible command and the submenu rail.
      battle.classList.toggle("battle-preview-union-ready", !!skill && percent >= 100);
      document.querySelectorAll("#battle-commands [data-preview-union-toggle], .battle-preview-primary-rail .battle-preview-rail-button").forEach(button => {
        if (button.matches("[data-preview-union-toggle]") || button.textContent.includes("ユニオンスキル"))
          button.classList.toggle("battle-union-command-ready", !!skill && percent >= 100);
      });
      meter.setAttribute("aria-label", skill ? "ユニオンゲージ " + Math.round(percent) + "パーセント" : "ユニオン未設定");
      meterFill.style.width = percent + "%";
      meterTrack.style.setProperty("--battle-union-percent", percent + "%");
    }
    const title = document.getElementById("command-title");
    const commands = document.getElementById("battle-commands");
    const sync = new MutationObserver(updateHero);
    if (title) sync.observe(title, { childList: true, subtree: true, characterData: true });
    const turnNode = document.getElementById("turn-counter");
    if(turnNode) sync.observe(turnNode,{childList:true,subtree:true,characterData:true});
    const resultNode = document.getElementById("battle-result");
    if(resultNode) sync.observe(resultNode,{attributes:true,attributeFilter:["hidden"]});
    if (commands) sync.observe(commands, { childList: true, subtree: false });
    const partySync = new MutationObserver(updateHero);
    partySync.observe(party, { childList: true });
    updateHero();
    // Keep the game's original Union buttons and click handlers intact.
    // Present them behind a dedicated submenu in main command mode.
    const primaryRail = document.createElement("nav");
    primaryRail.className = "battle-preview-primary-rail";
    primaryRail.setAttribute("aria-label", "戦闘メインコマンド");
    (arena || bottom)?.appendChild(primaryRail);
    const railTitle = document.createElement("strong");
    railTitle.className = "battle-preview-rail-title";
    railTitle.textContent = document.getElementById("command-title")?.textContent || "どうする？";
    primaryRail.appendChild(railTitle);
    let expandedAction = null;
    const railActions = [["攻撃","attack"],["SPスキル","skill"],["防御","guard"],["道具","item"],["編成位置入れ替え","preview-move"],["ユニオンスキル","preview-union-toggle"]];
    // Keep the previous-character action available when the submenu replaces
    // the main command list. Its original handler is invoked, not duplicated.
    const backActorButton = document.createElement("button");
    backActorButton.type = "button";
    backActorButton.className = "battle-preview-rail-button battle-preview-back-actor";
    backActorButton.textContent = "前のキャラへ戻る";
    backActorButton.addEventListener("click", () => {
      if (battleState.busy || !(battleState.currentActorIndex > 0)) return;
      // Restore the original command list and use its existing back handler.
      if (typeof renderActionMenu === "function") {
        renderActionMenu();
        requestAnimationFrame(() => commands?.querySelector('[data-action="back"]')?.click());
      }
    });
    for (const [label,action] of railActions) {
      const button = document.createElement("button");
      button.type = "button"; button.className = "battle-preview-rail-button"; button.textContent = label;
      button.dataset.railAction = action;
      button.addEventListener("click", () => {
        if (battleState.busy || battleState.tutorialMode) return;
        expandedAction = action;
        primaryRail.querySelectorAll(".battle-preview-rail-button").forEach(item => {
          const selected = item.dataset.railAction === expandedAction;
          item.classList.toggle("battle-preview-rail-selected", selected);
          item.setAttribute("aria-pressed", String(selected));
        });
        // Align the submenu first option just below the selected action row.
        const arena = battle.querySelector(".battle-arena");
        if (arena) {
          const selectedTop = button.getBoundingClientRect().top - arena.getBoundingClientRect().top;
          battle.style.setProperty("--battle-submenu-top", Math.max(120, Math.min(325, Math.round(selectedTop - 20))) + "px");
          const bottomPanel = document.getElementById("battle-bottom");
          if (bottomPanel) {
            const relativeTop = button.getBoundingClientRect().top - bottomPanel.getBoundingClientRect().top;
            battle.style.setProperty("--battle-submenu-local-top", Math.max(20, Math.min(180, Math.round(relativeTop + 14))) + "px");
          }
        }
        // renderActionMenu() builds the real buttons synchronously. Dispatch
        // immediately so switching from SP skills to Attack takes one click;
        // deferring a frame lets observers rebuild the menu before dispatch.
        renderActionMenu();
        // The Union toggle is injected by updateCommandLayout. Build it now,
        // before dispatching, rather than waiting for the observer's next frame.
        updateCommandLayout();
        const selector = action === "preview-move" ? "[data-preview-move]" : action === "preview-union-toggle" ? "[data-preview-union-toggle]" : "[data-action="+action+"]";
        const target = commands.querySelector(selector);
        if (target && !target.disabled) target.click();
      });
      primaryRail.appendChild(button);
    }
    // A click on the original main menu (before the replacement rail appears)
    // must also keep the originating command selected in the rail.
    commands?.addEventListener("click", event => {
      const option = event.target.closest("#battle-commands.battle-preview-main-menu [data-action], #battle-commands.battle-preview-main-menu [data-preview-union-toggle], #battle-commands.battle-preview-main-menu [data-preview-move]");
      if (!option) return;
      expandedAction = option.dataset.action || (option.dataset.previewUnionToggle ? "preview-union-toggle" : "preview-move");
    }, true);
    primaryRail.appendChild(backActorButton);
    const railSync = new MutationObserver(() => { primaryRail.hidden = !battle.classList.contains("battle-preview-side-open"); });
    if (commands) railSync.observe(commands, {childList:true});
    primaryRail.hidden = true;
    let unionMenuOpen = false;
    let commandSyncPending = false;
    function updateCommandLayout() {
      if (typeof battleState === "undefined") return;
      const box = document.getElementById("battle-commands");
      if (!box) return;
      const main = battleState.menuMode === "main";
      box.classList.toggle("battle-preview-main-menu", main);
      battle.classList.toggle("battle-preview-side-open", !main);
      primaryRail.hidden = main;
      const firstActor = !(battleState.currentActorIndex > 0);
      backActorButton.hidden = false;
      backActorButton.disabled = firstActor;
      backActorButton.setAttribute("aria-disabled", String(firstActor));
      // Main commands must also reserve the seventh slot for the first actor.
      if (main && firstActor && !box.querySelector(".battle-preview-disabled-back")) {
        const disabledBack = document.createElement("button");
        disabledBack.type = "button";
        disabledBack.className = "command-option back-option battle-preview-disabled-back";
        disabledBack.textContent = "前のキャラへ戻る";
        disabledBack.disabled = true;
        disabledBack.setAttribute("aria-disabled", "true");
        box.appendChild(disabledBack);
      }
      if (main) expandedAction = null;
      primaryRail.querySelectorAll(".battle-preview-rail-button").forEach(item => {
        const selected = !main && item.dataset.railAction === expandedAction;
        item.classList.toggle("battle-preview-rail-selected", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      const actor = typeof currentActor === "function" ? currentActor() : null;
      const union = actor && typeof unionSkills !== "undefined" ? unionSkills[actor.id] : null;
      const ready = !!union && (Number(battleState.unionGauges?.[actor.id]) || 0) >= union.requiredHits;
      primaryRail.querySelectorAll(".battle-preview-rail-button").forEach(button => {
        if (button.textContent.includes("ユニオンスキル")) button.classList.toggle("battle-union-command-ready", ready);
      });
      railTitle.textContent = actor ? actor.name + "　どうする？" : "行動選択";
      const unionPanel = box.querySelector(".union-panel");
      const existingToggle = box.querySelector("[data-preview-union-toggle]");
      if (!main || !unionPanel) {
        unionMenuOpen = false;
        existingToggle?.remove();
        return;
      }
      // Add the formation move command only in the opt-in preview.
      if (!box.querySelector("[data-preview-move]")) {
        const move = document.createElement("button");
        move.type = "button";
        move.className = "command-option battle-preview-move";
        move.dataset.previewMove = "1";
        move.textContent = "編成位置入れ替え";
        move.disabled = typeof window.kotamaBattleSelectMove !== "function" || !!battleState.tutorialMode;
        move.title = "このターンの行動を使って前衛・後衛を移動";
        move.addEventListener("click", () => {
          const id = battleState.turnOrder?.[battleState.currentActorIndex];
          const actor = typeof getCharacter === "function" ? getCharacter(id) : null;
          window.kotamaBattleSelectMove?.(actor);
        });
        box.insertBefore(move, unionPanel);
      }
      if (!existingToggle) {
        unionMenuOpen = false;
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "command-option battle-preview-union-toggle";
        toggle.dataset.previewUnionToggle = "1";
        toggle.textContent = "ユニオンスキル";
        toggle.setAttribute("aria-expanded", "false");
        toggle.addEventListener("click", () => {
          // Move the existing live Union buttons into the right-hand submenu.
          // Moving (not cloning) retains all original click handlers.
          const choices = [...unionPanel.querySelectorAll(".union-list button")];
          battleState.menuMode = "union-preview";
          document.getElementById("command-title").textContent = (typeof currentActor === "function" ? currentActor()?.name : "") + "のユニオンスキル";
          box.replaceChildren(...choices);
          const back = document.createElement("button");
          back.type = "button";
          back.className = "command-option back-option";
          back.textContent = "戻る";
          back.addEventListener("click", () => renderActionMenu());
          box.appendChild(back);
          const info = document.getElementById("command-description");
          if (info) info.textContent = "発動するユニオンスキルを選択してください。";
          updateCommandLayout();
          if(typeof tutorialRefreshBattleGuide==="function") tutorialRefreshBattleGuide();
        });
        box.insertBefore(toggle, unionPanel);
      }
      unionPanel.hidden = !unionMenuOpen;
    }
    const commandObserver = new MutationObserver(() => {
      if (commandSyncPending) return;
      commandSyncPending = true;
      requestAnimationFrame(() => { commandSyncPending = false; updateCommandLayout(); if(typeof tutorialRefreshBattleGuide==="function") tutorialRefreshBattleGuide(); });
    });
    if (commands) commandObserver.observe(commands, {childList:true});
    updateCommandLayout();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
  else setup();
})();

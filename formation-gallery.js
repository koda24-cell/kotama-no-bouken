/* Presentation-only formation gallery. Existing selection/equipment handlers remain authoritative. */
/* Read-only presentation helpers shared by formation and exploration.
   Mirror the battle preview's normal six-column, two-row layout. */
window.kotamaPartyHudLayout = function(party) {
  const rows=window.kotamaBattleExportRows?.();
  const entries=party.map((c,i)=>({c,row:rows?.[c.id]?.row==="rear"||(!rows?.[c.id]&&i>=3)?"rear":"front",slot:rows?.[c.id]?.slot??i%3}));
  return ["front","rear"].flatMap(row=>{
    const members=entries.filter(e=>e.row===row);
    return members.map((e,i)=>({...e,column:members.length===2?2+i*2:1+e.slot*2,gridRow:row==="rear"?2:1}));
  });
};
window.kotamaPartyHudContent = function(c) {
  const stat=effectiveStats(c),hp=Math.max(0,c.hp),sp=Math.max(0,c.sp),maxHp=stat.maxHp,maxSp=c.maxSp;
  const gauge=(label,value,max,kind)=>'<span class="kph-label kph-'+kind+'-label"><span>'+label+'</span><b>'+value+'/'+max+'</b></span><span class="kph-track kph-'+kind+'"><i style="width:'+Math.min(100,Math.max(0,value/Math.max(1,max)*100))+'%"></i></span>';
  return '<span class="kph-portrait">'+getCharacterImage(c)+'</span><span class="kph-name"><strong>'+esc(c.name)+'</strong><small>Lv.'+(typeof levelOf==="function"?levelOf(c):1)+'</small></span>'+gauge("HP",hp,maxHp,"hp")+gauge("SP",sp,maxSp,"sp");
};
(() => {
  "use strict";

  const legacyRender = renderFormation;
  const root = document.getElementById("formation");
  if (!root) return;

  const selected = document.getElementById("selected-party");
  const roster = document.getElementById("character-roster");
  const actions = root.querySelector(".page-actions");
  const retry = document.getElementById("formation-done");
  const labels = { front: "前衛", rear: "後衛" };
  const filters = [
    ["all", "すべて"],
    ["front", "前衛"],
    ["rear", "後衛"],
    ["available", "加入可能"]
  ];
  let focusId = null;
  let changingPosition = false;
  let appointSlot = null;
  let gearId = null;
  let filter = "all";

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(text, className, handler) {
    const node = element("button", className, text);
    node.type = "button";
    node.onclick = handler;
    return node;
  }

  function refresh(focus) {
    const scrollLeft = roster.scrollLeft;
    renderFormation();
    roster.scrollLeft = scrollLeft;
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  }

  function saveFormation() {
    if (!retryContext) persistAutoSave();
  }

  function formationPositions(party) {
    return window.kotamaBattleExportRows?.() ??
      Object.fromEntries(party.map((member, index) => [
        member.id,
        { row: index < 3 ? "front" : "rear", slot: index % 3 }
      ]));
  }

  function formationHeader(party) {
    const bar = element("header", "fg-heading");
    bar.id = "formation-gallery-toolbar";
    bar.append(
      element("h2", "", "パーティ編成"),
      element("p", "fg-count", `${party.length} / ${PARTY_LIMIT} 人`)
    );
    if (retryContext && retry) bar.append(retry);
    return bar;
  }

  function renderProfile(party) {
    const focused = party.find(member => member.id === focusId);
    const card = [...selected.children].find((_, index) => state.party[index] === focusId);
    [...selected.children].forEach(node => { node.hidden = true; });
    if (!card || !focused) {
      selected.append(element("p", "fg-empty", "仲間候補からパーティに加えてください。"));
      return;
    }

    card.hidden = false;
    const art = card.querySelector(".character-art");
    const image = art.querySelector("img");
    if (image) image.loading = "eager";
    const title = card.querySelector("h3");
    const stats = card.querySelector(".character-stats");
    const remove = card.querySelector("[data-remove-character]");
    const panel = element("div", "fg-detail");
    const info = element("div", "fg-identity");
    const vitalStats = effectiveStats(focused);
    info.append(title, element("span", "fg-role", EXT_REAR_IDS.includes(focused.id) ? "後衛職" : "前衛職"));
    const vitals = element("div", "fg-vitals");
    [["HP", focused.hp, vitalStats.maxHp], ["SP", focused.sp, vitalStats.maxSp]].forEach(([label, value, max]) => {
      const gauge = element("div", "fg-vital");
      const meter = element("meter", `fg-meter fg-meter-${label.toLowerCase()}`);
      meter.max = Math.max(1, max);
      meter.value = Math.max(0, Math.min(max, value));
      meter.setAttribute("aria-label", label);
      gauge.append(element("strong", "", label), element("span", "", `${Math.max(0, value)} / ${max}`), meter);
      vitals.append(gauge);
    });

    const equipmentPanel = element("details", "fg-equipment");
    equipmentPanel.open = gearId === focused.id;
    equipmentPanel.addEventListener("toggle", () => {
      if (equipmentPanel.isConnected) gearId = equipmentPanel.open ? focused.id : null;
    });
    const equipmentRows = element("div", "fg-equipment-rows");
    equipmentRows.append(...card.querySelectorAll(".equip-row"));
    for (const select of equipmentRows.querySelectorAll("[data-equip]")) {
      const equip = select.onchange;
      select.onchange = event => {
        const slot = select.dataset.equip;
        const before = equipment[focused.id][slot];
        equip.call(select, event);
        if (equipment[focused.id][slot] !== before) saveFormation();
      };
    }
    equipmentPanel.append(element("summary", "", "装備を変更"), equipmentRows);

    const profileActions = element("div", "fg-profile-actions");
    if (typeof window.kotamaBattleImportRows === "function") {
      const change = button(changingPosition ? "移動を取り消す" : "配置を移動", "fg-move", () => {
        changingPosition = !changingPosition;
        appointSlot = null;
        refresh(".fg-move");
      });
      change.setAttribute("aria-pressed", String(changingPosition));
      profileActions.append(change);
    }
    remove.onclick = () => {
      changingPosition = false;
      appointSlot = null;
      gearId = null;
      removeCharacter(focused.id);
      saveFormation();
    };
    profileActions.append(remove);
    const extra = [...card.children].filter(node => ![art, title, stats, remove].includes(node));
    panel.append(info, vitals, stats, ...extra, equipmentPanel, profileActions);
    card.append(panel);
  }

  function renderBoard(party, positions) {
    const board = element("section", "fg-board");
    board.setAttribute("aria-label", "前衛と後衛の配置");
    board.id = "formation-gallery-rail";
    ["front", "rear"].forEach(row => {
      const band = element("div", "fg-row");
      const heading = element("h3", "fg-row-label", labels[row]);
      const buttons = element("div", "fg-slots");
      for (let slot = 0; slot < 3; slot++) {
        const member = party.find(player => positions[player.id]?.row === row && positions[player.id]?.slot === slot);
        const destination = `.fg-slot[data-row="${row}"][data-slot="${slot}"]`;
        const cell = button("", "fg-slot", () => {
          if (changingPosition) {
            const source = positions[focusId];
            if (!source) return;
            if (member?.id !== focusId) {
              if (member) positions[member.id] = { ...source };
              positions[focusId] = { row, slot };
              window.kotamaBattleImportRows(positions);
              saveFormation();
            }
            changingPosition = false;
            refresh(destination);
            return;
          }
          if (member) {
            focusId = member.id;
            appointSlot = null;
          } else {
            appointSlot = { row, slot };
            filter = "available";
          }
          refresh(destination);
        });
        const interest = !!(member?.id === focusId || (!member && appointSlot?.row === row && appointSlot.slot === slot));
        cell.classList.toggle("fg-slot-empty", !member);
        cell.classList.toggle("fg-slot-destination", changingPosition && member?.id !== focusId);
        cell.setAttribute("aria-pressed", String(interest));
        cell.setAttribute("aria-label", `${labels[row]} ${slot + 1} ${member?.name ?? "空き枠"}`);
        cell.dataset.row = row;
        cell.dataset.slot = String(slot);
        cell.disabled = !member && !changingPosition && party.length >= PARTY_LIMIT;
        if (member) {
          const portrait = element("span", "fg-slot-portrait");
          portrait.innerHTML = getCharacterImage(member);
          cell.append(portrait, element("strong", "", member.name), element("small", "", "Lv." + levelOf(member)));
        } else {
          cell.append(element("span", "fg-slot-plus", "+"), element("small", "", "空き枠"));
        }
        buttons.append(cell);
      }
      band.append(heading, buttons);
      board.append(band);
    });
    const instruction = changingPosition ? "移動先の枠を選択してください。" :
      appointSlot ? `${labels[appointSlot.row]} ${appointSlot.slot + 1} に加える仲間を選択してください。` : "";
    if (instruction) {
      const status = element("p", "fg-board-message", instruction);
      status.setAttribute("role", "status");
      board.append(status);
    }
    return board;
  }

  function renderRoster(positions) {
    const section = element("section", "fg-roster");
    const heading = element("header", "fg-roster-heading");
    const controls = element("div", "fg-filters");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "仲間候補の絞り込み");
    for (const [value, label] of filters) {
      const control = button(label, "", () => {
        filter = value;
        roster.scrollLeft = 0;
        refresh(`.fg-filters [data-filter="${value}"]`);
      });
      control.dataset.filter = value;
      control.setAttribute("aria-pressed", String(filter === value));
      controls.append(control);
    }
    heading.append(element("h3", "", "仲間一覧"), controls);

    [...roster.children].forEach((card, index) => {
      const candidate = characters[index];
      if (!candidate) return;
      const chosen = state.party.includes(candidate.id);
      const unlocked = extIsJobAvailable(candidate);
      const faction = EXT_REAR_IDS.includes(candidate.id) ? "rear" : "front";
      card.hidden = filter !== "all" && (filter === "available" ? chosen || !unlocked : filter !== faction);
      const label = card.querySelector("[data-toggle-character]");
      const eligibility = chosen ? "編成中" : unlocked ? "加える" : "未解放";
      label.textContent = eligibility;
      label.setAttribute("aria-label", `${candidate.name} ${chosen ? "詳細" : eligibility}`);
      if (chosen) {
        label.disabled = false;
        label.onclick = () => {
          focusId = candidate.id;
          changingPosition = false;
          appointSlot = null;
          refresh(`[data-toggle-character="${candidate.id}"]`);
        };
      } else if (unlocked) {
        label.onclick = () => {
          const slot = appointSlot;
          focusId = candidate.id;
          filter = "all";
          changingPosition = false;
          appointSlot = null;
          toggleCharacter(candidate.id);
          if (state.party.includes(candidate.id)) {
            if (slot && window.kotamaBattleImportRows) {
              const rowPositions = { ...positions, [candidate.id]: slot };
              window.kotamaBattleImportRows(rowPositions);
              refresh(`[data-toggle-character="${candidate.id}"]`);
            }
            saveFormation();
          }
        };
      }
    });
    if (![...roster.children].some(card => !card.hidden)) {
      roster.append(element("p", "fg-empty", "該当する仲間はいません。"));
    }
    section.append(heading, roster);
    return section;
  }

  renderFormation = function formationGalleryRender() {
    const oldWorkspace = root.querySelector(".fg-workspace");
    const scrollTop = oldWorkspace?.scrollTop ?? 0;
    if (oldWorkspace) {
      oldWorkspace.before(selected, roster);
      oldWorkspace.remove();
    }
    if (retry && retry.parentElement !== actions) actions.append(retry);
    root.querySelector("#formation-gallery-toolbar")?.remove();
    root.classList.remove("formation-gallery");
    legacyRender();

    const tutorialActive = tutorialState.started && !tutorialState.completed;
    actions.hidden = !tutorialActive;
    if (retry) retry.textContent = tutorialActive ? "決定" : "同じステージに再挑戦";
    if (tutorialActive) return;

    const party = getParty();
    if (!party.some(member => member.id === focusId)) {
      focusId = party[0]?.id || null;
      changingPosition = false;
    }
    const positions = formationPositions(party);
    if (Object.values(positions).some(position =>
      position.row === appointSlot?.row && position.slot === appointSlot?.slot
    )) appointSlot = null;

    root.classList.add("formation-gallery");
    root.prepend(formationHeader(party));
    renderProfile(party);
    const workspace = element("div", "fg-workspace");
    const side = element("div", "fg-side");
    side.append(renderBoard(party, positions), renderRoster(positions));
    workspace.append(selected, side);
    actions.before(workspace);
    workspace.scrollTop = scrollTop;
  };
})();

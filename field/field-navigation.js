"use strict";
/* ============================================================
   field/field-navigation.js — 探索画面の出入り・階層選択
   共通状態・定数は field.js を参照。index.html の読み込み順を維持すること。
   ============================================================ */
/* ------------------------------------------------------------
   画面の出入り・フロア選択
   ------------------------------------------------------------ */
function fieldShow({ returning = false } = {}) {
  const a = fieldArea();
  if (fieldState.built !== (a.buildKey || a.key) || !$("field-map")?.children.length) fieldBuildDom();   // [RANDOM-MAZE] 迷宮ごとに作り直す
  if (!fieldState.positioned) fieldPlaceAtStart();
  fieldSnapToTile(); fieldState.view = null; fieldState.stepUntil = 0; fieldInput.tap = null;   // [GRID]
  fieldState.lock = false; fieldState.mapOpen = false; if ($("field-fullmap")) $("field-fullmap").hidden = true;
  const pt = fieldPlayerTile(); fieldState.triggerTile = `${pt.tx},${pt.ty}`;
  fieldInput.keys.clear(); fieldInput.pad.clear();
  showScreen("field"); fieldRenderClock();
  fieldUpdateVision(true);
  fieldRender();
  fieldStartLoop();
  fieldEmit("enter", { area: a.n, floor: a.f, floorLabel: fieldFloorLabel(a.n, a.f), areaName: a.def.name, theme: a.def.theme, x: fieldState.x, y: fieldState.y, returning });
}
function fieldPlaceAtStart() {
  const a = fieldArea(), p = fieldTileCenter(a.start.tx, a.start.ty);
  fieldState.x = p.x; fieldState.y = p.y; fieldState.dir = "up"; fieldState.positioned = true;
  if(a.floor.cityV3){let score=-1;for(const[dir,d]of Object.entries(FIELD_DIRS)){let length=0;while(length<8&&fieldCanEnter(a,a.start.tx+d.dx*(length+1),a.start.ty+d.dy*(length+1),'player'))length++;if(length>score){fieldState.dir=dir;score=length;}}}
}
function fieldPlayStageIntro(stage) {
  const ids = { 1: "forest-intro", 2: "goblin-intro", 3: "wolf-intro", 4: "dragon-intro", 5: "maou-intro" };
  const ev = stageEvents.find(e => e.id === ids[stage] && !e.trigger);
  return new Promise(resolve => {
    // eventRead はセーブデータに保存される。初回のみ再生し、再訪では自動再生しない。
    if (ev && !eventRead[ev.id]) openEvent(ev, () => { persistAutoSave(); resolve(); });
    else resolve();
  });
}
// 階層に入る。opts.floor：開始フロア（行ったことのあるフロアのみ）／ fromHome：ホームから（全回復・採取とFOEが復活）／ afterBoss：ボス撃破後
async function fieldEnterArea(n, opts = {}) {
  n = Math.max(1, Math.min(Number(n) || 1, Object.keys(FIELD_AREAS).length));
  if (!opts.adminSkip && n > (state.maxUnlockedStage || 1)) n = state.maxUnlockedStage || 1;
  let f = Math.max(0, Math.min(fieldFloorCount(n) - 1, Number(opts.floor) || 0));
  if (!opts.adminSkip && f > 0 && !fieldState.flags[`floor:${n}-${f}`]) f = 0;
  if (opts.fromHome || opts.afterBoss) { fieldFullHeal(); if (typeof fieldLootOnDeparture === "function") fieldLootOnDeparture(); else fieldState.gatherUsed = {}; fieldState.foeDefeated = {}; if (typeof fieldRandomMazeOnDeparture === "function") fieldRandomMazeOnDeparture(); }   // [LOOT] 採集点の期限切れを確認／[RANDOM-MAZE] 5F・6Fの踏破マップ・宝箱を新しい迷宮用に
  fieldState.area = n; fieldState.floor = f; fieldState.positioned = false;
  fieldState.flags[`floor:${n}-${f}`] = true;
  const isNewAdventure = !state.firstStageStarted;
  state.firstStageStarted = true;
  battleState.encounterMode = false; battleState.fieldEnemyId = null; battleState.fieldEnemyGroup = null; battleState.fieldFoeKey = null;
  battleState.stageFinished = false;
  stageEntered[FIELD_AREAS[n].stage] = true;
  fieldState.built = "";
  fieldRollNextEncounter();
  fieldShow();
  persistAutoSave();
  fieldState.lock = true;
  try {
    if (!opts.adminSkip && n === 1 && !fieldState.flags["prologue"]) await fieldPlayScene("prologue");
    if (!opts.adminSkip && f === 0) await fieldPlayStageIntro(FIELD_AREAS[n].stage);
    if ($("bgm-toggle")?.checked) startBgm();
    fieldState.lock = false;
    if (!opts.adminSkip && f === 0) await fieldPlayScene(FIELD_AREAS[n].enterScene);
    if (!opts.adminSkip && n === 1 && f === 0 && isNewAdventure) fieldState.flags["intro-context-enabled"] = true;
  } finally { fieldState.lock = false; }
  persistAutoSave();
}
// START ボタンから（// [FIELD]）
let storyTownOpeningBusy = false;
async function fieldStartFromHome() {
  if (storyTownOpeningBusy) return;
  if (state.firstStageStarted) { fieldOpenFloorSelect(); return; }
  storyTownOpeningBusy = true;
  try {
    if (!fieldState.flags.prologue && !eventRead.prologue) {
      const completed = await storyTownPrologue();
      if (completed === false) return;
    }
    await fieldEnterArea(1, { fromHome: true });
  } catch (error) {
    console.error("初回出発処理に失敗", error);
    setSystemMessage("出発できませんでした。もう一度お試しください。");
  } finally { storyTownOpeningBusy = false; }
}

// 現行ホーム用の暫定入口。正式キャラメイクは別PRのため、外見・戦闘能力には触れない。
async function storyTownPrologue() {
  const modal = document.createElement("dialog");
  if (typeof modal.showModal !== "function") return null; // 従来のフィールド会話へ
  modal.setAttribute("aria-label", "冒険の準備");
  modal.style.cssText = "width:min(560px,88vw);max-height:84vh;overflow:auto;box-sizing:border-box;background:#19252e;color:#fff;border:1px solid #8e9ba0;border-radius:10px;padding:20px;line-height:1.6;";
  const make = (tag, value, parent) => {
    const el = document.createElement(tag);
    if (value) el.textContent = value;
    parent.appendChild(el);
    return el;
  };
  const title = make("h2", "冒険の準備", modal);
  const form = make("form", "", modal);
  const guildLabel = make("label", "ギルド名（任意）", form);
  const guild = make("input", "", guildLabel);
  guild.type = "text"; guild.maxLength = 30; guild.value = storyCleanGuildName(state.guildName);
  guild.style.cssText = "display:block;width:100%;box-sizing:border-box;margin-bottom:12px;padding:6px;";
  make("p", "仲間の性格を選べます。見た目や戦闘能力は変わりません。", form);
  const chosen = storyNormalizeVariants(state.dialogueVariants), controls = {};
  for (const role of Object.keys(STORY_DEFAULT_VARIANTS)) {
    const label = make("label", getCharacter(role)?.name || role, form);
    label.style.cssText = "display:grid;grid-template-columns:1fr 2fr;gap:8px;align-items:center;margin:6px 0;";
    const select = make("select", "", label);
    select.style.cssText = "min-width:0;width:100%;padding:5px;";
    for (const [id, variant] of Object.entries(STORY_VARIANTS)) {
      if (variant.role !== role) continue;
      const opt = make("option", variant.label, select); opt.value = id;
    }
    select.value = chosen[role] || STORY_DEFAULT_VARIANTS[role]; controls[role] = select;
  }
  const actions = make("div", "", form);
  actions.style.cssText = "display:flex;gap:10px;justify-content:flex-end;margin-top:15px;flex-wrap:wrap;";
  const cancel = make("button", "戻る", actions); cancel.type = "button"; cancel.className = "secondary-button";
  const begin = make("button", "決定", actions); begin.type = "submit"; begin.className = "primary-button";
  const talk = make("section", "", modal); talk.hidden = true;
  talk.setAttribute("aria-live", "polite");
  const speaker = make("strong", "", talk);
  const body = make("p", "", talk); body.style.minHeight = "3em";
  const next = make("button", "次へ", talk); next.type = "button"; next.className = "primary-button";
  const back = make("button", "準備に戻る", talk); back.type = "button"; back.className = "secondary-button";
  document.body.appendChild(modal);
  try {
    return await new Promise(resolve => {
      let lines = [], index = 0, selection = {}, name = "", finished = false;
      const finish = result => { if (finished) return; finished = true; resolve(result); };
      cancel.onclick = () => finish(false);
      modal.addEventListener("cancel", event => { event.preventDefault(); finish(false); });
      modal.addEventListener("close", () => finish(false));
      const paint = () => {
        const line = lines[index];
        speaker.textContent = fieldSpeaker(line.who).name;
        body.textContent = line.text;
        next.textContent = index === lines.length - 1 ? "出発する" : "次へ";
      };
      form.addEventListener("submit", event => {
        event.preventDefault();
        selection = storyNormalizeVariants(Object.fromEntries(Object.entries(controls).map(([role, select]) => [role, select.value])));
        name = storyCleanGuildName(guild.value);
        lines = storyBuildIntro("prologue", state.party, selection, name);
        index = 0; form.hidden = true; talk.hidden = false; title.textContent = "冒険の始まり"; paint(); next.focus();
      });
      back.onclick = () => { talk.hidden = true; form.hidden = false; title.textContent = "冒険の準備"; begin.focus(); };
      next.onclick = () => {
        if (++index < lines.length) { paint(); return; }
        state.dialogueVariants = selection; state.guildName = name;
        fieldState.flags.prologue = true;
        persistAutoSave();
        finish(true);
      };
      modal.showModal();
    });
  } finally { if (modal.open) modal.close(); modal.remove(); }
}
// 樹海磁軸（行ったことのあるフロアへ移動）。既存のステージ選択ダイアログを使う
function fieldOpenFloorSelect() {
  const dlg = $("stage-select-dialog"), box = $("stage-select-list"); if (!dlg || !box) return;
  $("stage-select-title").textContent = "迷宮の入口（磁軸）";
  const help = dlg.querySelector(".game-dialog-panel > p"); if (help) help.textContent = "階層と、行ったことのあるフロアを選んで出発します。ホームから出発するとHP・SPが全回復し、採取ポイントとFOEが復活します。";
  const max = state.maxUnlockedStage || 1;
  box.innerHTML = Object.entries(FIELD_AREAS).map(([key, a]) => {
    const n = Number(key), open = n <= max, cleared = !!stageCleared[a.stage];
    const floors = a.floors.map((_, f) => {
      const ok = open && (f === 0 || fieldState.flags[`floor:${n}-${f}`]);
      const rate = fieldState.explored[`${n}-${f}`] ? `${fieldExploredRate(fieldArea(n, f))}%` : "";
      return `<button type="button" class="field-floor-button" data-area="${n}" data-floor="${f}" ${ok ? "" : "disabled"}>${fieldFloorLabel(n, f)}${rate ? `<small>${rate}</small>` : ""}</button>`;
    }).join("");
    return `<div class="stage-select-card field-stratum-card ${cleared ? "stage-cleared" : ""} ${open ? "" : "is-locked"}"><strong>${fieldStratumLabel(n)}</strong><span>${esc(a.name)}</span><small>${cleared ? "ボス撃破済み" : open ? "探索可能" : "未解放"}</small><div class="field-floor-buttons">${floors}</div></div>`;
  }).join("");
  box.querySelectorAll("[data-floor]").forEach(b => b.onclick = () => { dlg.hidden = true; fieldEnterArea(Number(b.dataset.area), { floor: Number(b.dataset.floor), fromHome: true }); });
  dlg.hidden = false;
}


"use strict";
/* ============================================================
   monster-compendium.js — モンスター図鑑（全敵対応）
   - 図鑑の対象：ステージボス5種・隠しボス・ステージ亜種（data/enemy-variants.js）・
     迷宮の通常敵とFOE（data/field-maps.js の FIELD_ENEMIES）。
   - 敵IDを主キーにして、遭遇・討伐を monsterRecords に記録する。
       boss-1〜boss-5 … ステージボス（enemyData の順）
       hidden-boss     … 隠しボス「混沌の幻影」
       variant:<variantId> … ステージ亜種
       field:<FIELD_ENEMIES のID> … 迷宮の通常敵・FOE（foe:true で区別）
   - 能力値は既存の敵データを参照する（図鑑用に複製しない）。
   - 既存の名前キーの compendium（ボス5種＋隠しボス）は、隠しボス解放条件・実績が
     参照しているため、従来どおり script.js の registerEncounter／registerDefeat で更新する。
     ここではそれに加えて ID 単位の記録を行うだけで、既存の判定は変えない。
   - セーブ：createSaveData() の monsterRecords。旧セーブ（項目なし）は全敵を未遭遇で
     初期化し、旧 compendium・迷宮の遭遇回数から分かる範囲だけ引き継ぐ。
   ============================================================ */
const monsterRecords = {};
// Developer reveal is presentation-only, saved separately from real defeat records.
let adminCompendiumReveal = false;

const MONSTER_CATEGORY_LABELS = { boss: "ステージボス", hidden: "隠しボス", normal: "迷宮の通常敵", variant: "亜種", foe: "FOE" };
const MONSTER_CATEGORY_ORDER = ["boss", "hidden", "normal", "foe", "variant"];

// 図鑑の対象一覧。実データへの参照（data()）だけを持ち、数値はコピーしない。
function monsterCompendiumEntries() {
  const list = [];
  (typeof enemyData !== "undefined" ? enemyData : []).forEach((d, i) => {
    list.push({ id: `boss-${i + 1}`, category: "boss", name: d.name, data: () => enemyData[i], where: `STAGE ${i + 1} のボス`, legacyName: d.name });
  });
  if (typeof SNOWDRIFT_BOSS_DATA !== "undefined") {
    list.push({ id: "variant:snowdrift-boss", category: "boss", name: SNOWDRIFT_BOSS_DATA.name, data: () => SNOWDRIFT_BOSS_DATA, where: "旧3Fボス（開発比較用）" });
  }
  if (typeof window.kotamaVerdiliaData === "function") list.push({ id:"variant:verdilia-boss", category:"boss", name:"ヴェルディア", data:window.kotamaVerdiliaData, where:"第1階層 3F のボス（画像・属性・行動は暫定）" });
  if (typeof window.kotamaCrystaliaData === "function") list.push({ id:"variant:crystalia-boss", category:"boss", name:"クリスタリア", data:window.kotamaCrystaliaData, where:"第2階層 6F のボス（画像は仮素材）" });
  list.push({ id: "hidden-boss", category: "hidden", name: "混沌の幻影", data: () => (typeof hiddenBossData !== "undefined" ? hiddenBossData : null), where: "隠しステージのボス", legacyName: "混沌の幻影" });
  if (typeof FIELD_ENEMIES !== "undefined") {
    for (const [id, e] of Object.entries(FIELD_ENEMIES)) {
      list.push({ id: `field:${id}`, category: e.foe ? "foe" : "normal", name: e.name, data: () => FIELD_ENEMIES[id], where: monsterFieldWhere(id, !!e.foe), fieldScaled: !e.foe });
    }
  }
  if (typeof EXT_ENEMY_VARIANTS !== "undefined") {
    for (const [stage, vs] of Object.entries(EXT_ENEMY_VARIANTS)) {
      vs.forEach((v, i) => {
        list.push({ id: `variant:${v.variantId}`, category: "variant", name: v.name, data: () => EXT_ENEMY_VARIANTS[stage][i], where: `STAGE ${stage}（クリア後、${v.baseName}の代わりに出現）` });
      });
    }
  }
  return list;
}
function monsterEntryById(id) { return monsterCompendiumEntries().find(e => e.id === id) || null; }

// 迷宮のどの階層・フロアに出るかを data/field-maps.js から求める（表示用）。
function monsterFieldWhere(fieldId, isFoe) {
  if (typeof FIELD_AREAS === "undefined") return "迷宮";
  const parts = [];
  for (const [n, area] of Object.entries(FIELD_AREAS)) {
    if (!KotamaReleaseScope.allowedArea(n)) continue;
    const floors = [];
    (area.floors || []).forEach((f, fi) => {
      const hit = isFoe ? (f.foes || []).some(x => x.enemy === fieldId) : (f.encounter?.table || []).some(x => x.enemy === fieldId);
      if (hit) floors.push(`${fi + 1}F`);
    });
    if (floors.length) parts.push(`第${n}階層 ${floors.join("・")}`);
  }
  return parts.length ? parts.join("／") + (isFoe ? "（マップを巡回）" : "") : "迷宮";
}

// 戦闘中の敵オブジェクトから図鑑IDを決める。チュートリアル戦は対象外。
function monsterCompendiumIdForEnemy(e) {
  if (!e || battleState.tutorialMode) return null;
  if (battleState.hiddenBossMode || e.name === "混沌の幻影") return "hidden-boss";
  if (e.variantId) return `variant:${e.variantId}`;
  if (e.fieldEnemyId) return `field:${e.fieldEnemyId}`;
  if (battleState.encounterMode && battleState.fieldEnemyId) return `field:${battleState.fieldEnemyId}`;
  const stage = Number(battleState.stage) || 0;
  if (stage >= 1 && typeof enemyData !== "undefined" && enemyData[stage - 1]?.name === e.name) return `boss-${stage}`;
  return null;
}

function monsterRecord(id) {
  if (!monsterRecords[id]) monsterRecords[id] = { encountered: false, defeated: false, encounters: 0, defeats: 0 };
  return monsterRecords[id];
}

// 遭遇の記録。敵オブジェクトに印を付け、同じ戦闘で二重に数えない。
// 中断からの再開（resumed）は遭遇済みにするだけで回数は増やさない。
function compendiumRecordEncounter(e, resumed) {
  const id = monsterCompendiumIdForEnemy(e); if (!id || e._compendiumEncounterRecorded) return;
  e._compendiumEncounterRecorded = true;
  const r = monsterRecord(id);
  r.encountered = true;
  if (!resumed) r.encounters += 1;
}

// 討伐の記録。finishStage()（勝利時のみ呼ばれる）から1戦闘につき1回。
function compendiumRecordDefeat(e) {
  const id = monsterCompendiumIdForEnemy(e); if (!id || e._compendiumDefeatRecorded) return;
  e._compendiumDefeatRecorded = true;
  const r = monsterRecord(id);
  r.encountered = true; r.defeated = true; r.defeats += 1;
  if (!r.encounters) r.encounters = 1;
}

function compendiumSerialize() {
  const out = {};
  for (const [id, r] of Object.entries(monsterRecords)) {
    if (!r || (!r.encountered && !r.defeated)) continue;
    out[id] = { encountered: !!r.encountered, defeated: !!r.defeated, encounters: Math.max(0, Math.floor(Number(r.encounters) || 0)), defeats: Math.max(0, Math.floor(Number(r.defeats) || 0)) };
  }
  return out;
}

// ロード。旧セーブ（monsterRecords なし）でもエラーにせず、分かる範囲だけ引き継ぐ。
function compendiumDeserialize(d) {
  adminCompendiumReveal = d?.adminCompendiumReveal === true;
  for (const key of Object.keys(monsterRecords)) delete monsterRecords[key];
  const saved = d && typeof d.monsterRecords === "object" && d.monsterRecords ? d.monsterRecords : null;
  if (saved) {
    for (const [id, r] of Object.entries(saved)) {
      if (!r || typeof r !== "object" || typeof id !== "string") continue;
      monsterRecords[id] = { encountered: !!(r.encountered || r.defeated), defeated: !!r.defeated, encounters: Math.max(0, Math.floor(Number(r.encounters) || 0)), defeats: Math.max(0, Math.floor(Number(r.defeats) || 0)) };
    }
  }
  // 旧 compendium（ボス・隠しボス）と、迷宮の遭遇回数（名前キー）からの引き継ぎ。
  // monsterRecords がある新しいセーブでも、取りこぼしを補うだけで値を減らすことはない。
  const entries = monsterCompendiumEntries();
  for (const entry of entries) {
    if (entry.legacyName) {
      const old = d?.compendium?.[entry.legacyName];
      if (old?.encountered || old?.defeated) { const r = monsterRecord(entry.id); r.encountered = true; if (old.defeated) { r.defeated = true; r.defeats = Math.max(1, r.defeats); } r.encounters = Math.max(1, r.encounters); }
    }
  }
  const fieldCounts = d?.field?.enemyEncounters;
  if (fieldCounts && typeof fieldCounts === "object") {
    for (const entry of entries) {
      if (!entry.id.startsWith("field:")) continue;
      const n = Math.max(0, Math.floor(Number(fieldCounts[entry.name]) || 0), entry.id === "field:fire-lizard" ? Math.floor(Number(fieldCounts["火トカゲ"]) || 0) : entry.id === "field:dark-knight" ? Math.floor(Number(fieldCounts["魔王軍の騎士"]) || 0) : 0);
      if (n > 0) { const r = monsterRecord(entry.id); r.encountered = true; r.encounters = Math.max(r.encounters, n); }
    }
  }
}

/* ---------------- 表示 ---------------- */
function monsterListText(list) { return (list || []).filter(Boolean).join("・") || "なし"; }
function monsterDescription(d, entry) {
  const moves = Array.isArray(d.ai) && d.ai.length ? d.ai.map(a => a.name).filter(Boolean) : (d.actionName ? [d.actionName] : []);
  const lines = [];
  if (moves.length) lines.push(`主な行動：${moves.join("・")}`);
  if (entry.where) lines.push(`出現：${entry.where}`);
  if (entry.fieldScaled) lines.push("※ 深いフロアほど強くなる（表示はフロア補正なしの値）");
  return lines;
}
let compendiumCategory = "all";
let selectedMonsterId = null;

function compendiumDisplay(entry) {
  // ボスは従来のセーブと隠しボス解放条件に合わせ、名前キーの記録を使う。
  const record = entry.legacyName ? compendium[entry.legacyName] : monsterRecords[entry.id];
  const encountered = !!record?.encountered;
  const defeated = !!record?.defeated;
  return {
    entry, record, encountered, defeated,
    revealed: adminCompendiumReveal || defeated,
    name: adminCompendiumReveal || encountered ? entry.name : "？？？？"
  };
}

function monsterArt(display, lazy = true) {
  const img = display.revealed && display.entry.data()?.image;
  return img
    ? `<img ${lazy ? 'loading="lazy"' : ""} decoding="async" src="${esc(img)}" alt="" onerror="this.replaceWith(document.createTextNode('◇'))">`
    : `<span aria-hidden="true">${display.encountered ? "影" : "<i class=\"compendium-lock\"></i>"}</span>`;
}

function renderCompendiumDetails(display, details, index, total) {
  if (!display) {
    details.innerHTML = "";
    return;
  }
  const { entry, record, encountered, defeated, revealed, name } = display;
  const d = entry.data() || {};
  const stats = [["HP", d.hp ?? d.maxHp], ["攻撃", d.attack], ["防御", d.defense],
    ["SP攻撃", d.spAttack], ["SP防御", d.spDefense]].filter(([, value]) => value != null);
  const status = defeated ? "討伐済み" : adminCompendiumReveal ? "管理者開放・未討伐" : encountered ? "未討伐" : "未発見";
  const counts = !entry.legacyName && record && encountered
    ? `<p class="compendium-counts">遭遇 ${record.encounters || 0} ／ 討伐 ${record.defeats || 0}</p>` : "";
  const body = revealed ? `
    <dl class="compendium-stats">${stats.map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(String(value))}</dd></div>`).join("")}</dl>
    <p>属性　${esc(d.element || "無属性")}<br>弱点　${esc(monsterListText(d.weaknesses))}<br>耐性　${esc(monsterListText([...(d.resistances || []), ...(d.physicalResistances || [])]))}</p>
    ${monsterDescription(d, entry).map(line => `<p>${esc(line)}</p>`).join("")}`
    : `<p>${encountered ? "討伐すると詳細が解放されます。" : "迷宮で遭遇すると図鑑に登録されます。"}</p>`;
  details.innerHTML = `
    <div class="compendium-feature">
      <div class="compendium-art">${monsterArt(display, false)}</div>
      <div><span class="compendium-category">${esc(MONSTER_CATEGORY_LABELS[entry.category])}</span>
        <h3>${esc(name)}</h3><small>${status}</small>${counts}</div>
    </div>
    ${body}
    <div class="compendium-detail-actions">
      <button class="reference-return" type="button" data-monster-step="-1" aria-label="前のモンスター" ${index <= 0 ? "disabled" : ""}>‹</button>
      <span>${index + 1} / ${total}</span>
      <button class="reference-return" type="button" data-monster-step="1" aria-label="次のモンスター" ${index >= total - 1 ? "disabled" : ""}>›</button>
    </div>`;
}

function renderMonsterCompendium() {
  const box = $("compendium-list");
  const categories = $("compendium-categories");
  const details = $("compendium-details");
  if (!box || !categories || !details) return;
  const permittedField = new Set();
  if (KotamaReleaseScope.limited) for (const [n,area] of Object.entries(FIELD_AREAS)) if (KotamaReleaseScope.allowedArea(n)) for (const f of area.floors) for (const x of [...(f.encounter?.table||[]),...(f.foes||[])]) permittedField.add("field:"+x.enemy);
  const entries = monsterCompendiumEntries().filter(e => !KotamaReleaseScope.limited || e.id==="variant:crystalia-boss" || e.id==="variant:verdilia-boss" || permittedField.has(e.id));
  const displays = entries.map(compendiumDisplay);
  const groups = {
    all: displays,
    slime: displays.filter(d => d.entry.name.includes("スライム")),
    ...Object.fromEntries(MONSTER_CATEGORY_ORDER.map(category =>
      [category, displays.filter(d => d.entry.category === category)]))
  };
  const filters = [["all", "すべて", "✦"], ["slime", "スライム系", "◉"],
    ...MONSTER_CATEGORY_ORDER.map((id, index) => [id, MONSTER_CATEGORY_LABELS[id], ["♛", "✧", "◇", "⚔", "✣"][index]])];
  categories.innerHTML = filters.filter(([id]) => groups[id].length).map(([id, label, icon]) =>
    `<button type="button" data-monster-category="${id}" aria-pressed="${id === compendiumCategory}"><span aria-hidden="true">${icon}</span><b>${esc(label)}</b><span>${groups[id].length}</span></button>`).join("");
  const items = groups[compendiumCategory];
  const selected = items.find(d => d.entry.id === selectedMonsterId) ||
    items.find(d => d.revealed) || items.find(d => d.encountered) || items[0];
  selectedMonsterId = selected?.entry.id;
  box.innerHTML = items.map(d => `<button type="button" class="compendium-card compendium-${d.entry.category} ${d.revealed ? "unlocked" : ""}"
      data-monster-id="${esc(d.entry.id)}" aria-pressed="${d === selected}" aria-controls="compendium-details">
      <span class="compendium-art">${monsterArt(d)}</span><strong>${esc(d.name)}</strong>
      </button>`).join("");
  renderCompendiumDetails(selected, details, items.indexOf(selected), items.length);
  categories.onclick = event => {
    const button = event.target.closest("[data-monster-category]");
    if (!button || compendiumCategory === button.dataset.monsterCategory) return;
    compendiumCategory = button.dataset.monsterCategory;
    renderMonsterCompendium();
    categories.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  };
  function selectMonster(next, revealCard = false) {
    if (!next || selectedMonsterId === next.entry.id) return;
    box.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    const nextButton = box.querySelector(`[data-monster-id="${CSS.escape(next.entry.id)}"]`);
    nextButton?.setAttribute("aria-pressed", "true");
    if (revealCard) nextButton?.scrollIntoView({ block: "nearest" });
    selectedMonsterId = next.entry.id;
    renderCompendiumDetails(next, details, items.indexOf(next), items.length);
  }
  box.onclick = event => {
    const button = event.target.closest("[data-monster-id]");
    if (button) selectMonster(items.find(item => item.entry.id === button.dataset.monsterId));
  };
  details.onclick = event => {
    const button = event.target.closest("[data-monster-step]");
    if (!button || button.disabled) return;
    const step = Number(button.dataset.monsterStep);
    const index = items.findIndex(item => item.entry.id === selectedMonsterId);
    selectMonster(items[index + step], true);
    details.querySelector(`[data-monster-step="${step}"]:not([disabled])`)?.focus({ preventScroll: true });
  };
  const allDone = displays.filter(display => display.defeated).length;
  const percent = displays.length ? Math.floor(100 * allDone / displays.length) : 0;
  const progress = $("compendium-progress");
  if (progress) {
    progress.textContent = `${allDone} / ${displays.length}`;
    progress.title = adminCompendiumReveal ? "管理者全開放中・実際の討伐数を表示" : "討伐済みの種類数";
  }
  if ($("compendium-percent")) $("compendium-percent").textContent = `${percent}%`;
  if ($("compendium-meter")) $("compendium-meter").value = percent;
  const unlock = $("hidden-boss-unlock");
  if (unlock) {
    unlock.hidden = KotamaReleaseScope.limited;
    unlock.innerHTML = KotamaReleaseScope.limited ? "" : hiddenBossUnlocked() ? `<h3>隠しステージ解放！</h3><p>「混沌の幻影」への挑戦条件を達成しました。</p><button id="hidden-boss-start" class="primary-button">隠しボスに挑戦</button>` : '<h3>隠しステージ</h3><p>解放条件：魔王・ドラゴン討伐、ステージボス図鑑（5種）80%以上</p>';
    $("hidden-boss-start")?.addEventListener("click", startHiddenBoss);
  }
}

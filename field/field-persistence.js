"use strict";
/* ============================================================
   field/field-persistence.js — 探索BGM・セーブ/ロード・入力初期化
   共通状態・定数は field.js を参照。index.html の読み込み順を維持すること。
   ============================================================ */
/* ------------------------------------------------------------
   BGM（// [FIELD]）
   ------------------------------------------------------------ */
function fieldBgmKey() { return "field" + fieldState.area; }
function fieldBgmPlaylists() { const out = {}; for (const [n, a] of Object.entries(FIELD_AREAS)) if (a.bgm) out["field" + n] = [a.bgm]; return out; }

/* ------------------------------------------------------------
   セーブ（// [FIELD]）
   ------------------------------------------------------------ */
function fieldEncodeBits(arr) { let s = ""; for (let i = 0; i < arr.length; i += 4) s += ((arr[i] ? 8 : 0) | (arr[i + 1] ? 4 : 0) | (arr[i + 2] ? 2 : 0) | (arr[i + 3] ? 1 : 0)).toString(16); return s; }
function fieldDecodeBits(str, len) { const out = new Uint8Array(len); for (let i = 0; i < str.length; i++) { const v = parseInt(str[i], 16) || 0; for (let b = 0; b < 4; b++) if (i * 4 + b < len) out[i * 4 + b] = (v >> (3 - b)) & 1; } return out; }
function fieldSerialize() {
  const fieldNames = new Set(Object.values(FIELD_ENEMIES).map(e => e.name));
  const enemyEncounters = {};
  for (const [name, count] of Object.entries(enemyEncounterCounts)) if (fieldNames.has(name)) enemyEncounters[name] = count;
  const maps = {};
  for (const [key, arr] of Object.entries(fieldState.explored)) if (arr && arr.some(v => v)) maps[key] = fieldEncodeBits(arr);
  return { manualIcons: fieldState.manualIcons||{}, elapsedMinutes: fieldState.elapsedMinutes||0, area: fieldState.area, floor: fieldState.floor, x: Math.round(fieldState.x), y: Math.round(fieldState.y), dir: fieldState.dir, positioned: !!fieldState.positioned,
    checkpoint: fieldState.checkpoint ? { ...fieldState.checkpoint, x: Math.round(fieldState.checkpoint.x), y: Math.round(fieldState.checkpoint.y) } : null,
    flags: Object.fromEntries(Object.entries(fieldState.flags).filter(([k, v]) => v === true && !k.startsWith("__"))), enemyEncounters, maps,
    ...fieldLootSerialize() };   // [LOOT] saveVersion 11：gatherUsed・discovered・expedition
}
function fieldDeserialize(d) {
  fieldState.manualIcons={};
  for(const [key,marks] of Object.entries(d?.manualIcons||{})){
    if(!/^\d+-\d+(?::\d+)?$/.test(key)||!marks||typeof marks!=="object")continue;
    const clean={};
    for(const [pos,name] of Object.entries(marks))if(/^\d+,\d+$/.test(pos)&&Object.hasOwn(FIELD_MANUAL_ICONS,name))clean[pos]=name;
    fieldState.manualIcons[key]=clean;
  }
  fieldState.elapsedMinutes=Math.max(0,Math.floor(Number(d?.elapsedMinutes)||0));
  fieldState.flags = {}; fieldState.checkpoint = null; fieldState.area = 1; fieldState.floor = 0; fieldState.dir = "down"; fieldState.positioned = false; fieldState.built = "";
  fieldState.explored = {}; fieldState.gatherUsed = {}; fieldState.foeDefeated = {}; fieldState.discovered = {}; fieldState.expedition = 0;   // [LOOT]
  if (!d || typeof d !== "object") {
    if (state.firstStageStarted) fieldState.flags["prologue"] = true;
    fieldState.area = Math.max(1, Math.min(5, state.maxUnlockedStage || 1));
    fieldLootDeserialize(null);   // [LOOT]
    return;
  }
  const areaCount = Object.keys(FIELD_AREAS).length;
  fieldState.area = Math.max(1, Math.min(areaCount, Math.floor(Number(d.area) || 1)));
  fieldState.floor = Math.max(0, Math.min(fieldFloorCount(fieldState.area) - 1, Math.floor(Number(d.floor) || 0)));
  if (d.flags && typeof d.flags === "object") for (const [k, v] of Object.entries(d.flags)) if (v === true) fieldState.flags[k] = true;
  // 旧版（フロア導入前）のセーブ：最終フロアにいたものとして扱い、そのフロアまで行ける
  if (d.floor === undefined) { for (let n = 1; n <= areaCount; n++) if (n <= (state.maxUnlockedStage || 1)) for (let f = 0; f < fieldFloorCount(n); f++) if (stageCleared[FIELD_AREAS[n].stage]) fieldState.flags[`floor:${n}-${f}`] = true; fieldState.floor = 0; }
  fieldState.expedition = Math.max(0, Math.floor(Number(d.expedition) || 0));   // [RANDOM-MAZE] 5F・6Fの形は expedition で決まるので、マップより先に読む
  if (d.maps && typeof d.maps === "object") for (const [key, str] of Object.entries(d.maps)) {
    const [n, f] = key.split("-").map(Number); const a = FIELD_AREAS[n] && fieldArea(n, f);
    if (a && typeof str === "string") fieldState.explored[key] = fieldDecodeBits(str, a.w * a.h);
  }
  if (typeof fieldRandomMazeOnLoad === "function") fieldRandomMazeOnLoad();   // [RANDOM-MAZE] 旧セーブの5F・6Fの踏破マップは捨てる
  const a = fieldArea();
  const posOk = typeof fieldRandomMazePosOk !== "function" || fieldRandomMazePosOk(a, Number(d.x), Number(d.y));   // [RANDOM-MAZE] 壁の中・門の奥なら開始位置へ
  if (d.positioned && d.floor !== undefined && Number.isFinite(Number(d.x)) && !fieldBoxBlocked(a, Number(d.x), Number(d.y)) && posOk) {
    fieldState.x = Number(d.x);
    fieldState.y = Number(d.y);
    if (typeof d.dir === "string" && Object.hasOwn(FIELD_DIRS, d.dir)) fieldState.dir = d.dir;
    fieldState.positioned = true;
  }
  if (d.enemyEncounters && typeof d.enemyEncounters === "object") {
    for (const [name, count] of Object.entries(d.enemyEncounters)) if (name !== "火トカゲ" && name !== "魔王軍の騎士") enemyEncounterCounts[name] = Math.max(0, Math.floor(Number(count) || 0));
    if (Object.hasOwn(d.enemyEncounters, "火トカゲ")) enemyEncounterCounts["サラマンダー"] = Math.max(0, enemyEncounterCounts["サラマンダー"] || 0, Math.floor(Number(d.enemyEncounters["火トカゲ"]) || 0));
    if (Object.hasOwn(d.enemyEncounters, "魔王軍の騎士")) enemyEncounterCounts["黒骸騎士"] = Math.max(0, enemyEncounterCounts["黒骸騎士"] || 0, Math.floor(Number(d.enemyEncounters["魔王軍の騎士"]) || 0));
  }
  fieldLootDeserialize(d);   // [LOOT] フラグ・踏破ビットを読み込んだ後に行う
  // セーブした帰還地点も復元する。旧データ・不正な座標は従来通り未設定にする。
  const cp = d.checkpoint;
  if (cp && typeof cp === "object") {
    const n = Number(cp.area), f = Number(cp.floor ?? 0), x = Number(cp.x), y = Number(cp.y);
    if (Number.isInteger(n) && n >= 1 && n <= areaCount && Number.isInteger(f) && f >= 0 && f < fieldFloorCount(n) && Number.isFinite(x) && Number.isFinite(y)) {
      const target = fieldArea(n, f);
      if (!fieldBoxBlocked(target, x, y) && (typeof fieldRandomMazePosOk !== "function" || fieldRandomMazePosOk(target, x, y))) fieldState.checkpoint = { area: n, floor: f, x, y };
    }
  }
}

/* ------------------------------------------------------------
   [LOOT] 宝箱・採集・探索記録のセーブ（saveVersion 11。担当：Claude B）
   ・gatherUsed：採集回数（キー → 回数。0回は保存しない）
   ・discovered：発見済みの宝箱・扉の奥の宝箱・採集点のキー（配列。セーブ時に踏破ビットから補う）
   ・gatherTimes：採集点ごとの「この回の最初の採集」の時刻（実時間ミリ秒）。30分たつと回数が戻る（旧セーブ・時刻なしは読み込んだ時刻から数える）
   ・expedition：ホームから出発した回数
   旧セーブ（saveVersion 10 以前・項目なし）は「採集回数0（すべて採集可能）・発見状態は踏破ビットから作り直す」。
   宝箱の開封（chest:…）・仕掛けの報酬（puzzle:…:reward）・サブイベント（side:…）は既存の flags のまま保存する。
   ------------------------------------------------------------ */
function fieldLootSerialize() {
  if (typeof fieldLootIndex !== "function") return {};
  const idx = fieldLootIndex(), gatherUsed = {};
  for (const [k, v] of Object.entries(fieldState.gatherUsed || {})) if (idx.has(k) && v > 0) gatherUsed[k] = Math.floor(v);
  const discovered = Object.keys(fieldLootSyncDiscovered()).filter(k => idx.has(k)).sort();
  const gatherTimes = {};
  for (const k of Object.keys(gatherUsed)) { const t = Number(fieldState.gatherTimes?.[k]); if (Number.isFinite(t) && t > 0) gatherTimes[k] = Math.floor(t); }
  return { gatherUsed, gatherTimes, discovered, expedition: Math.max(0, Math.floor(Number(fieldState.expedition) || 0)) };
}
function fieldLootDeserialize(d) {
  fieldState.gatherUsed = {}; fieldState.gatherTimes = {}; fieldState.discovered = {};
  fieldState.expedition = d && typeof d === "object" ? Math.max(0, Math.floor(Number(d.expedition) || 0)) : 0;   // [RANDOM-MAZE] 一覧（5F・6Fのキー）より先に決める
  if (typeof fieldLootIndex !== "function") return;
  const idx = fieldLootIndex();
  if (d && typeof d === "object") {
    if (d.gatherUsed && typeof d.gatherUsed === "object") for (const [k, v] of Object.entries(d.gatherUsed)) {
      const e = idx.get(k); if (!e || e.o.kind !== "gather") continue;
      const n = Math.max(0, Math.min(fieldGatherPointDef(e.a, e.o).uses, Math.floor(Number(v) || 0)));
      if (n) fieldState.gatherUsed[k] = n;
    }
    if (d.gatherTimes && typeof d.gatherTimes === "object") for (const [k, v] of Object.entries(d.gatherTimes)) { const t = Number(v); if (fieldState.gatherUsed[k] && Number.isFinite(t) && t > 0) fieldState.gatherTimes[k] = t; }
    if (Array.isArray(d.discovered)) for (const k of d.discovered) if (typeof k === "string" && idx.has(k)) fieldState.discovered[k] = true;
    fieldState.expedition = Math.max(0, Math.floor(Number(d.expedition) || 0));
  }
  fieldLootSyncDiscovered();
  if (typeof fieldGatherRefresh === "function") fieldGatherRefresh();   // 閉じている間に30分たった採集点を戻す（時刻なしは今から数える）
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fieldSetupInput); else fieldSetupInput();

function fieldAdvanceClock(){fieldState.elapsedMinutes=(fieldState.elapsedMinutes||0)+1;fieldRenderClock();}
function fieldRenderClock(){const el=$("field-clock");if(el){const m=(480+(fieldState.elapsedMinutes||0))%1440;const h=Math.floor(m/60);el.textContent=String(h%12||12)+(h<12?' AM':' PM');}}

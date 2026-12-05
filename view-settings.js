"use strict";
/* ============================================================
   view-settings.js — 表示の設定（画面の揺れ・明るさ・ガンマ・フレームレート・解像度・描画距離など）
   ------------------------------------------------------------
   ・設定は localStorage にだけ保存する（セーブデータには入れない）。キーは kotama.view.*。
     フレームレート上限と描画品質は、3D表示が前から読んでいるキー（kotama.field3d.maxFps / kotama.field3d.quality）をそのまま使う。
   ・ホームの設定「表示」と、探索メニューの「その他」の両方に同じ項目を描く（KotamaViewSettings.render）。
   ・3D表示（field/field-3d-view.js）は KotamaViewSettings.get() を毎フレーム読み、変更はすぐ反映する。
     描画品質だけは描画の作り直しが要るため「次にマップへ入ったときから」。
   ・明るさとガンマは3Dの画面（canvas.field-3d-canvas）にだけかける。既定値（1.0）のときは何もかけない（負荷なし）。
   ============================================================ */
(function () {
  const ITEMS = [
    { key: "shake", label: "画面の揺れ", hint: "歩くときの上下の揺れと、壁にぶつかったときの揺れ", type: "toggle", def: true },
    { key: "brightness", label: "明るさ", hint: "迷宮の画面全体の明るさ", type: "range", min: 0.7, max: 1.4, step: 0.05, def: 1, fmt: (v) => Math.round(v * 100) + "%" },
    { key: "gamma", label: "ガンマ", hint: "暗い所の見え方。上げると暗部が明るく見える", type: "range", min: 0.7, max: 1.5, step: 0.05, def: 1, fmt: (v) => v.toFixed(2) },
    { key: "maxFps", label: "フレームレート上限", hint: "下げると軽くなり電池も長持ちします", type: "choice", def: "0", store: "kotama.field3d.maxFps",
      options: [["0", "制限なし"], ["60", "60"], ["45", "45"], ["30", "30"], ["20", "20"]] },
    { key: "resolution", label: "解像度", hint: "下げると軽くなります（画面は少しぼやけます）", type: "choice", def: "1",
      options: [["1", "100%"], ["0.85", "85%"], ["0.7", "70%"], ["0.5", "50%"]] },
    { key: "distance", label: "描画距離", hint: "遠くの物を描く距離。近いほど軽くなります", type: "choice", def: "1",
      options: [["0.7", "近い"], ["0.85", "やや近い"], ["1", "標準"]] },
    { key: "bloom", label: "光のにじみ", hint: "光る物のまわりのにじみ（高品質のときだけ）", type: "toggle", def: true },
    { key: "fov", label: "視野角", hint: "画面に映る範囲の広さ", type: "range", min: 58, max: 82, step: 2, def: 68, fmt: (v) => Math.round(v) + "°" },
    { key: "quality", label: "描画品質", hint: "低にすると点光源と光のにじみを減らして軽くします（次にマップへ入ったときから）", type: "choice", def: "", store: "kotama.field3d.quality",
      options: [["", "自動"], ["high", "高"], ["low", "低"]] },
    { key: "fpsMeter", label: "FPS表示", hint: "迷宮の画面の左下に1秒あたりの描画回数を出す", type: "toggle", def: false },
  ];
  const byKey = Object.fromEntries(ITEMS.map((i) => [i.key, i]));
  const listeners = new Set();
  const storeKey = (it) => it.store || "kotama.view." + it.key;
  function read(it) {
    let raw = null; try { raw = localStorage.getItem(storeKey(it)); } catch (_) {}
    if (raw === null || raw === undefined) return it.def;
    if (it.type === "toggle") return raw === "1";
    if (it.type === "range") { const n = Number(raw); return Number.isFinite(n) ? Math.min(it.max, Math.max(it.min, n)) : it.def; }
    return it.options.some(([v]) => v === raw) ? raw : it.def;
  }
  const cache = {};
  function get(key) { if (!(key in cache)) cache[key] = read(byKey[key]); return cache[key]; }
  function set(key, value) {
    const it = byKey[key]; if (!it) return;
    cache[key] = it.type === "range" ? Number(value) : value;
    try {
      const v = it.type === "toggle" ? (value ? "1" : "0") : String(value);
      if (it.type === "choice" && value === "" ) localStorage.removeItem(storeKey(it)); else localStorage.setItem(storeKey(it), v);
    } catch (_) {}
    applyCanvasFilter();
    listeners.forEach((fn) => { try { fn(key, cache[key]); } catch (_) {} });
  }
  // 明るさとガンマ：既定（1.0）なら何もかけない。ガンマは SVG の成分転送（指数 = 1/ガンマ）
  function applyCanvasFilter() {
    const b = get("brightness"), gm = get("gamma"), parts = [];
    if (Math.abs(b - 1) > 0.001) parts.push(`brightness(${b})`);
    if (Math.abs(gm - 1) > 0.001) {
      let svg = document.getElementById("kotama-view-gamma-svg");
      if (!svg) {
        svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = "kotama-view-gamma-svg"; svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
        svg.innerHTML = '<filter id="kotama-view-gamma" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="gamma" exponent="1"/><feFuncG type="gamma" exponent="1"/><feFuncB type="gamma" exponent="1"/></feComponentTransfer></filter>';
        document.body.appendChild(svg);
      }
      svg.querySelectorAll("feFuncR,feFuncG,feFuncB").forEach((f) => f.setAttribute("exponent", String(1 / gm)));
      parts.push("url(#kotama-view-gamma)");
    }
    document.documentElement.style.setProperty("--kotama-view-filter", parts.length ? parts.join(" ") : "none");
  }
  // 設定の行を描く（ホームの設定「表示」と探索メニューの「その他」）
  function render(container) {
    if (!container) return;
    container.querySelectorAll(".view-settings").forEach((n) => n.remove());
    const box = document.createElement("div"); box.className = "view-settings";
    for (const it of ITEMS) {
      const row = document.createElement("div"); row.className = "view-setting-row"; row.dataset.viewSetting = it.key;
      const id = "view-setting-" + it.key + "-" + Math.random().toString(36).slice(2, 7);
      const head = `<span class="view-setting-label"><label for="${id}">${it.label}</label><small>${it.hint}</small></span>`;
      let ctrl = "";
      const v = get(it.key);
      if (it.type === "toggle") ctrl = `<button type="button" id="${id}" class="view-setting-toggle" role="switch" aria-checked="${v}">${v ? "ON" : "OFF"}</button>`;
      else if (it.type === "range") ctrl = `<span class="view-setting-range"><input id="${id}" type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}"><output>${it.fmt(v)}</output><button type="button" class="view-setting-reset" title="既定に戻す">↺</button></span>`;
      else ctrl = `<span class="view-setting-choice" role="radiogroup" aria-label="${it.label}">${it.options.map(([val, lab]) => `<button type="button" role="radio" data-value="${val}" aria-checked="${val === v}"${val === v ? ' id="' + id + '"' : ""}>${lab}</button>`).join("")}</span>`;
      row.innerHTML = head + ctrl; box.appendChild(row);
      if (it.type === "toggle") { const b = row.querySelector("button"); b.onclick = () => { const nv = !get(it.key); set(it.key, nv); b.setAttribute("aria-checked", String(nv)); b.textContent = nv ? "ON" : "OFF"; }; }
      else if (it.type === "range") { const inp = row.querySelector("input"), out = row.querySelector("output"); inp.oninput = () => { set(it.key, Number(inp.value)); out.textContent = it.fmt(Number(inp.value)); };
        row.querySelector(".view-setting-reset").onclick = () => { inp.value = it.def; inp.oninput(); }; }
      else row.querySelectorAll("[data-value]").forEach((b) => b.onclick = () => { set(it.key, b.dataset.value); row.querySelectorAll("[data-value]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); });
    }
    const note = document.createElement("p"); note.className = "view-settings-note"; note.textContent = "表示の設定はこの端末だけに保存されます（セーブデータには入りません）。";
    box.appendChild(note); container.appendChild(box);
  }
  window.KotamaViewSettings = { items: ITEMS, get, set, render, on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
  const boot = () => { applyCanvasFilter(); render(document.getElementById("settings-display")); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

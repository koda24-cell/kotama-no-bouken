/* ============================================================
   field/f2-frost-v1.js — 第2階層「凍てつく水源」強化 V1（試験表示・フラグ時のみ）
   ------------------------------------------------------------
   担当：Claude。field/field-3d-b2-water.js の build() の最後から、フラグが有効なときだけ dynamic import される。
   有効にする方法：window.KotamaF2Frost=true、URL ?f2frost=1、または localStorage kotama.f2.frost = "1"。
   方針（docs/3d/F2_FROST_V1_DESIGN.md）：
     ・見た目だけを足す。マップ・通行判定・道幅・イベント・セーブには触れない。通路の中央（マスの中心から1.3m以内）には何も置かない。
     ・既存の壁・床・結晶・花・水面は残し、その上に重ねる。外すのは dispose() だけで元に戻る。
     ・天井：つららの群れと壁際の氷のカーテン、天井から落ちる光の柱、吊るした氷の灯籠、水面の照り返し。
     ・水面：ターコイズの浅瀬から深い青へのグラデーション、揺れる法線、網目の光（コースティクス）、縁の薄氷、きらめき。
     ・花と草木：氷晶の百合、霜鈴の花、霜のシダ、氷の草、光る苔、雪だまり。
     ・小物（参考：ユーザー提示の氷の聖堂・氷の洞窟・Pinterest候補）：蝋燭の壁龕（暖色の対比）、雪の結晶の紋章、氷晶の群れ、霜をかぶった壺。
     ・負荷：形は種類ごとに1つの InstancedMesh／結合メッシュ。スマホは数を減らす。点光源は既存の灯りの割り当て（近い順）に乗せる。
   ============================================================ */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function f2FrostRequested() {
  try { if (window.KotamaF2Frost === true) return true; if (window.KotamaF2Frost === false) return false; } catch (_) {}
  try { if (new URLSearchParams(location.search).get('f2frost') === '1') return true; } catch (_) {}
  try { return localStorage.getItem('kotama.f2.frost') === '1'; } catch (_) { return false; }
}

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- 共通の材質：霜の縁の光（フレネル）と部分発光（aGlow） ---------- */
function frostMat(o) {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 0.4, metalness: 0, emissive: 0x000000,
    transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true,
    map: o.map || null, alphaTest: o.alphaTest || 0, envMapIntensity: o.env ?? 1 });
  const glow = new THREE.Color(o.glow ?? 0x000000), rim = new THREE.Color(o.rim ?? 0x000000);
  m.userData.frost = { glow, rim, glowK: o.glowK ?? 0, rimK: o.rimK ?? 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = { value: glow }; sh.uniforms.uRim = { value: rim };
    sh.uniforms.uGlowK = { value: o.glowK ?? 0 }; sh.uniforms.uRimK = { value: o.rimK ?? 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uGlow; uniform vec3 uRim; uniform float uGlowK; uniform float uRimK;\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float frF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.4);
        vec3 tintF = vec3(1.0);
        #ifdef USE_COLOR
          tintF = vColor.rgb;
        #endif
        totalEmissiveRadiance += uGlow * tintF * vGlow * uGlowK + uRim * frF * uRimK;`);
  };
  m.customProgramCacheKey = () => 'f2frost1';
  return m;
}
const safeNormals = (geo) => { geo.computeVertexNormals(); const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (!(x * x + y * y + z * z > 1e-8) || Number.isNaN(x)) n.setXYZ(i, 0, 1, 0); } return geo; };
const withGlow = (geo, v) => { const n = geo.attributes.position.count; const a = new Float32Array(n); if (typeof v === 'function') { const p = geo.attributes.position; for (let i = 0; i < n; i++) a[i] = v(p.getX(i), p.getY(i), p.getZ(i)); } else a.fill(v); geo.setAttribute('aGlow', new THREE.BufferAttribute(a, 1)); return geo; };
const clean = (geo) => { const g2 = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv', 'aGlow'].includes(k)) g2.deleteAttribute(k); if (!g2.attributes.uv) g2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2)); return g2; };
const merge = (list) => mergeGeometries(list.map(clean), false);

/* ---------- 形 ---------- */
function icicleGeo() {   // 根元 y=0、先端 y=-1。少しねじれた7角の円錐（縦の筋）
  const g0 = new THREE.ConeGeometry(1, 1, 6, 3, true); g0.rotateX(Math.PI); g0.translate(0, -0.5, 0);
  const p = g0.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.16 * Math.sin(a * 3 + y * 4);
    p.setXYZ(i, x * k + Math.sin(y * 5.1) * 0.12 * -y, y, z * k + Math.cos(y * 4.3) * 0.1 * -y);
  }
  safeNormals(g0);
  return withGlow(g0, (x, y) => THREE.MathUtils.clamp(-y, 0, 1));   // 先端ほど光る
}
function lilyGeo() {   // 氷晶の百合：外6枚・内6枚の尖った花びら＋光る芯＋短い茎
  const parts = [];
  const petal = (len, wid, tilt, rotY) => {
    const g0 = new THREE.PlaneGeometry(wid, len, 2, 3); g0.translate(0, len / 2, 0);
    const p = g0.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = p.getY(i) / len, w = Math.max(0.12, Math.sin(Math.PI * Math.min(1, v * 1.1)) ** 0.8); p.setX(i, p.getX(i) * w); p.setZ(i, Math.abs(p.getX(i)) * 0.6 * (1 - v)); }
    g0.rotateX(-(tilt + 0.0)); // 外へ開く
    const p2 = g0.attributes.position; for (let i = 0; i < p2.count; i++) { const y = p2.getY(i); p2.setZ(i, p2.getZ(i) + y * y * 0.9); }
    g0.rotateY(rotY); safeNormals(g0);
    return withGlow(g0, (x, y) => 0.25 + 0.75 * THREE.MathUtils.clamp(y / len, 0, 1) ** 2);
  };
  for (let i = 0; i < 6; i++) parts.push(petal(0.2, 0.07, 0.75, i * Math.PI / 3));
  for (let i = 0; i < 6; i++) parts.push(petal(0.13, 0.05, 0.35, i * Math.PI / 3 + Math.PI / 6));
  const core = new THREE.IcosahedronGeometry(0.025, 0); core.translate(0, 0.04, 0); parts.push(withGlow(core, 1.1));
  const stem = new THREE.CylinderGeometry(0.008, 0.012, 0.22, 4); stem.translate(0, -0.1, 0); parts.push(withGlow(stem, 0));
  const g1 = merge(parts); g1.translate(0, 0.21, 0); return g1;
}
function bellGeo() {   // 霜鈴の花：曲がった茎に3つの下向きの鈴
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.22, 0), new THREE.Vector3(0.08, 0.38, 0), new THREE.Vector3(0.17, 0.4, 0)]);
  const parts = [withGlow(new THREE.TubeGeometry(curve, 5, 0.008, 3, false), 0)];
  const prof = [[0.001, 0], [0.03, -0.004], [0.045, -0.03], [0.05, -0.06], [0.062, -0.075], [0.055, -0.078]].map(([r, y]) => new THREE.Vector2(r, y));
  [[0.17, 0.4, 1], [0.1, 0.36, 0.8], [0.05, 0.3, 0.65]].forEach(([x, y, s]) => {
    const b = new THREE.LatheGeometry(prof, 6); b.scale(s, s, s); b.translate(x, y, (x - 0.1) * 0.6); parts.push(withGlow(b, 1.4));
  });
  const leaf = new THREE.PlaneGeometry(0.04, 0.2, 1, 3); leaf.translate(0, 0.1, 0); leaf.rotateZ(0.35); leaf.rotateY(1.2); parts.push(withGlow(leaf, 0.1));
  return merge(parts);
}
function grassGeo() {   // 氷の草：先が光る細い葉の束
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const h = 0.22 + rnd(i * 3.1) * 0.3, w = 0.025, a = rnd(i * 7.7) * 6.28, lean = 0.25 + rnd(i * 1.9) * 0.5;
    const g0 = new THREE.PlaneGeometry(w, h, 1, 3); g0.translate(0, h / 2, 0);
    const p = g0.attributes.position; for (let k = 0; k < p.count; k++) { const v = p.getY(k) / h; p.setX(k, p.getX(k) * Math.max(0.08, 1 - v)); p.setZ(k, v * v * lean * h); }
    g0.rotateY(a); g0.translate(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04); safeNormals(g0);
    parts.push(withGlow(g0, (x, y) => (y / h) ** 2 * 0.9));
  }
  return merge(parts);
}
function crossCardGeo(w, h) {
  const a = new THREE.PlaneGeometry(w, h); a.translate(0, h / 2, 0); const b = a.clone(); b.rotateY(Math.PI / 2);
  const c = a.clone(); c.rotateY(Math.PI / 4);
  return merge([withGlow(a, 0.5), withGlow(b, 0.5), withGlow(c, 0.5)].map((x) => { safeNormals(x); return x; }));
}
function crystalGeo() {   // 氷晶の群れ：先の尖った六角柱を傾けて束ねる。先端ほど光る
  const parts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const h = i === 0 ? 1.0 : 0.35 + rnd(i * 4.1) * 0.5, r = h * (0.13 + rnd(i * 2.3) * 0.05);
    const body = new THREE.CylinderGeometry(r, r * 1.05, h, 6, 1); body.translate(0, h / 2, 0);
    const tip = new THREE.ConeGeometry(r, r * 2.2, 6); tip.translate(0, h + r * 1.1, 0);
    const one = merge([body, tip]); const top = h + r * 2.2;
    withGlow(one, (x, y) => 0.15 + 0.85 * THREE.MathUtils.clamp(y / top, 0, 1) ** 1.5);
    const a = i === 0 ? 0 : (i / (n - 1)) * 6.28 + rnd(i) * 0.5, tilt = i === 0 ? 0.05 : 0.35 + rnd(i * 5.3) * 0.45;
    one.rotateZ(tilt); one.rotateY(a); one.translate(Math.cos(a) * 0.12 * (i ? 1 : 0), 0, Math.sin(a) * 0.12 * (i ? 1 : 0));
    parts.push(one);
  }
  return merge(parts);
}
function driftGeo() { const g0 = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); const p = g0.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) * (1 + 0.25 * Math.sin(x * 4 + z * 3))); } safeNormals(g0); return withGlow(g0, 0); }
function urnGeo() {
  const prof = [[0, 0], [0.16, 0.0], [0.2, 0.06], [0.26, 0.22], [0.24, 0.38], [0.15, 0.48], [0.13, 0.55], [0.17, 0.6], [0.15, 0.62], [0.12, 0.58]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = withGlow(new THREE.LatheGeometry(prof, 12), 0);
  const cap = new THREE.SphereGeometry(0.17, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.45, 1); cap.translate(0, 0.6, 0);
  return { body, cap: withGlow(cap, 0) };
}
function nicheGeo() {   // 尖頭アーチの壁龕（奥行き0.45m）＋棚
  const W = 1.25, H = 2.35, w = 0.42, h0 = 0.75, h1 = 1.95;
  const outer = new THREE.Shape(); outer.moveTo(-W / 2, 0); outer.lineTo(W / 2, 0); outer.lineTo(W / 2, H * 0.78); outer.quadraticCurveTo(W / 2, H, 0, H + 0.12); outer.quadraticCurveTo(-W / 2, H, -W / 2, H * 0.78); outer.closePath();
  const hole = new THREE.Path(); hole.moveTo(-w, h0); hole.lineTo(w, h0); hole.lineTo(w, h1 - 0.35); hole.quadraticCurveTo(w, h1 - 0.05, 0, h1 + 0.12); hole.quadraticCurveTo(-w, h1 - 0.05, -w, h1 - 0.35); hole.closePath();
  outer.holes.push(hole);
  const frame = new THREE.ExtrudeGeometry(outer, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 1, curveSegments: 8 });
  frame.translate(0, 0, -0.55);   // 前面 z=0、奥 z=-0.55
  const back = new THREE.PlaneGeometry(w * 2 + 0.05, h1 - h0 + 0.2, 1, 4); back.translate(0, (h0 + h1) / 2, -0.45);
  const shelf = new THREE.BoxGeometry(w * 2 + 0.1, 0.07, 0.5); shelf.translate(0, h0 + 0.035, -0.22);
  return { frame: withGlow(frame, 0), back: withGlow(back, (x, y) => 1 - THREE.MathUtils.smoothstep(y, h0, h1 + 0.1)), shelf: withGlow(shelf, 0), shelfY: h0 + 0.07, w };
}
function candleGeo() {
  const body = new THREE.CylinderGeometry(1, 1.04, 1, 10, 3); body.translate(0, 0.5, 0);
  const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const drip = y < 0.95 ? Math.max(0, Math.sin(a * 5 + 1.3)) ** 6 * 0.18 * (1 - y) : 0; p.setX(i, p.getX(i) * (1 + drip)); p.setZ(i, p.getZ(i) * (1 + drip)); }
  safeNormals(body);
  return withGlow(body, (x, y) => THREE.MathUtils.smoothstep(y, 0.55, 1) * 0.9);   // 炎の近くの蝋が透けて光る
}
function lanternGeo() {
  const glass = new THREE.CylinderGeometry(0.2, 0.2, 0.42, 6, 1); glass.translate(0, 0, 0);
  const capT = new THREE.ConeGeometry(0.27, 0.2, 6); capT.translate(0, 0.31, 0);
  const capB = new THREE.ConeGeometry(0.24, 0.14, 6); capB.rotateX(Math.PI); capB.translate(0, -0.28, 0);
  const ring = new THREE.TorusGeometry(0.21, 0.018, 4, 6); ring.rotateX(Math.PI / 2);
  const r1 = ring.clone(); r1.translate(0, 0.21, 0); const r2 = ring.clone(); r2.translate(0, -0.21, 0);
  const bars = []; for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(0.025, 0.42, 0.025); const a = i * Math.PI / 3; b.translate(Math.cos(a) * 0.205, 0, Math.sin(a) * 0.205); bars.push(withGlow(b, 0)); }
  const metal = merge([withGlow(capT, 0), withGlow(capB, 0), withGlow(r1, 0), withGlow(r2, 0), ...bars]);
  return { glass: withGlow(glass, 1), metal };
}
function chainGeo(len) {
  const parts = []; const n = Math.max(2, Math.round(len / 0.11));
  for (let i = 0; i < n; i++) { const t = new THREE.TorusGeometry(0.045, 0.011, 4, 8); if (i % 2) t.rotateY(Math.PI / 2); t.translate(0, -i * (len / n), 0); parts.push(withGlow(t, 0)); }
  return merge(parts);
}

/* ---------- テクスチャ（キャンバス） ---------- */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const fernTex = () => canvasTex(128, 256, (x, w, h) => {
  x.clearRect(0, 0, w, h); x.lineCap = 'round';
  const stem = (ox, rot, sc) => { x.save(); x.translate(ox, h); x.rotate(rot); x.scale(sc, sc);
    x.strokeStyle = 'rgba(150,215,225,1)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(6, -h * 0.5, 14, -h * 0.92); x.stroke();
    for (let i = 2; i < 22; i++) { const t = i / 22, py = -h * 0.92 * t, px = 14 * t * t, L = 34 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 4;
      for (const s of [-1, 1]) { const g = x.createLinearGradient(px, py, px + s * L, py - 8); g.addColorStop(0, 'rgba(120,200,215,1)'); g.addColorStop(0.7, 'rgba(200,245,250,1)'); g.addColorStop(1, 'rgba(250,255,255,1)');
        x.fillStyle = g; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + s * L * 0.5, py - 9, px + s * L, py - 10); x.quadraticCurveTo(px + s * L * 0.5, py + 1, px, py + 3); x.fill(); } }
    x.restore(); };
  stem(w / 2, -0.12, 1); stem(w / 2 - 10, -0.42, 0.8); stem(w / 2 + 10, 0.3, 0.75);
});
const mossTex = () => canvasTex(256, 256, (x, w, h) => {
  x.clearRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const a = rnd(i * 1.7) * 6.28, r = Math.sqrt(rnd(i * 3.3)) * w * 0.46, px = w / 2 + Math.cos(a) * r, py = h / 2 + Math.sin(a) * r * 0.8, fade = 1 - r / (w * 0.46);
    const bright = rnd(i * 9.1) > 0.9; x.fillStyle = bright ? `rgba(170,255,250,${0.9 * fade})` : `rgba(40,${120 + rnd(i) * 60 | 0},${130 + rnd(i * 2) * 50 | 0},${0.75 * fade})`;
    x.beginPath(); x.arc(px, py, bright ? 1.6 : 2 + rnd(i * 5) * 4, 0, 6.28); x.fill(); }
});
const flakeTex = () => canvasTex(256, 256, (x, w, h) => {   // 雪の結晶の紋章（ユーザー提示の氷の祭壇の雪の結晶）
  x.clearRect(0, 0, w, h); x.translate(w / 2, h / 2); x.lineCap = 'round';
  const g = x.createRadialGradient(0, 0, 0, 0, 0, w / 2); g.addColorStop(0, 'rgba(120,220,255,0.35)'); g.addColorStop(1, 'rgba(0,80,140,0)'); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h);
  x.strokeStyle = 'rgba(225,250,255,1)'; x.shadowColor = 'rgba(120,230,255,1)'; x.shadowBlur = 10;
  for (let k = 0; k < 6; k++) { x.save(); x.rotate(k * Math.PI / 3); x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -100); x.stroke();
    x.lineWidth = 5; for (const [d, L] of [[35, 26], [62, 22], [85, 13]]) { x.beginPath(); x.moveTo(0, -d); x.lineTo(-L, -d - L * 0.8); x.moveTo(0, -d); x.lineTo(L, -d - L * 0.8); x.stroke(); }
    x.lineWidth = 4; x.beginPath(); x.moveTo(-12, -14); x.lineTo(0, -24); x.lineTo(12, -14); x.stroke(); x.restore(); }
  x.lineWidth = 5; x.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); } x.stroke();
});
/* ---------- シェーダー（加算の光・水面） ---------- */
const FOG_GLSL = 'uniform vec3 uFogC; uniform float uFogD;\nfloat fogK(float d){ return 1.0 - exp(-uFogD*uFogD*d*d); }';
const NOISE_GLSL = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n, h21(p+n)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float caus(vec2 p, float t){ vec2 i=floor(p), f=fract(p); float m1=8.0, m2=8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=h22(i+g); o=0.5+0.45*sin(t*0.6+6.2831*o); float d=length(g+o-f); if(d<m1){m2=m1;m1=d;} else if(d<m2) m2=d; }
  return 1.0 - smoothstep(0.0, 0.24, m2-m1); }`;

function waterMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float aShore; varying float vShore; varying vec3 vW;
      void main(){ vShore=aShore; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; ${FOG_GLSL}\n${NOISE_GLSL}
      varying float vShore; varying vec3 vW;
      void main(){
        vec2 p=vW.xz; float t=uTime;
        float dx=0.08*cos(p.x*1.7+t*1.1)+0.035*cos((p.x+p.y)*2.9-t*1.5)+0.02*cos((p.x*0.6-p.y)*4.7+t*2.2)+(vn(p*3.0+t*0.4)-0.5)*0.06;
        float dz=0.08*cos(p.y*1.9-t*0.9)+0.035*cos((p.y-p.x)*2.6+t*1.3)+0.02*cos((p.y*0.7+p.x)*5.1-t*1.9)+(vn(p*3.0-t*0.35+7.0)-0.5)*0.06;
        vec3 n=normalize(vec3(dx,1.0,dz)); vec3 v=normalize(cameraPosition-vW);
        float fr=pow(1.0-max(dot(n,v),0.0),3.0);
        float deep=smoothstep(0.0,1.0,vShore);
        vec3 col=mix(vec3(0.025,0.28,0.38), vec3(0.004,0.045,0.12), deep);
        float c=caus(p*0.55+n.xz*1.4,t)*0.6+caus(p*1.1-n.xz*1.1+3.1,t*1.3)*0.35; c*=0.55+0.45*vn(p*0.8+t*0.1);
        col+=vec3(0.20,0.80,0.92)*c*(1.0-deep*0.5)*0.38;
        col=mix(col, vec3(0.10,0.42,0.56), fr*0.55);
        vec3 r=reflect(-v,n); col+=vec3(0.85,0.97,1.0)*pow(max(dot(r,normalize(vec3(0.25,1.0,0.35))),0.0),60.0)*0.9;
        float sp=step(0.985, vn(p*22.0+floor(t*3.0)))*step(0.6,vn(p*2.0+t*0.2)); col+=vec3(0.9,1.0,1.0)*sp*0.9;
        float edge=1.0-smoothstep(0.0,0.16,vShore); float foam=edge*(0.45+0.55*vn(p*9.0+t*0.3));
        col=mix(col, vec3(0.70,0.92,0.98), foam*0.75);
        float a=mix(0.72,0.95,smoothstep(0.0,0.5,vShore)); a=max(a,fr*0.9); a=max(a,foam*0.9);
        float d=length(cameraPosition-vW); col=mix(col,uFogC,fogK(d));
        gl_FragColor=vec4(col,a);
      }` });
}
function additive(frag, uniforms, opts = {}) {
  return new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: opts.side ?? THREE.FrontSide,
    vertexShader: opts.vert || `varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vIC;
      #endif
      void main(){ vUv=uv; mat4 m=modelMatrix;
        #ifdef USE_INSTANCING
        m=modelMatrix*instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
        vIC=instanceColor;
        #endif
        vec4 w=m*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; ${FOG_GLSL}\n${NOISE_GLSL}\nvarying vec2 vUv; varying vec3 vW; varying vec3 vN;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vIC;
      #else
      const vec3 vIC=vec3(1.0);
      #endif
      ${frag}` });
}

/* ============================================================ */
export function buildFrostV1(ctx) {
  const { g, root: themeRoot, a, ch, wallCell, objAt, CELL, ceilY, groundY, rootY, wallZ, hash, atrium, phone, themeMats = {} } = ctx;
  const t0 = performance.now();
  const root = new THREE.Group(); root.name = 'f2_frost_v1'; themeRoot.add(root);
  const geos = [], mats = [], texs = [], lightsAdded = [];
  const keep = (x, arr) => { arr.push(x); return x; };
  const counts = {};
  const Q = phone ? 0.5 : 1;
  const time = { value: 0 }, fogC = { value: new THREE.Color(0x136a8e) }, fogD = { value: 0.03 };
  const U = () => ({ uTime: time, uFogC: fogC, uFogD: fogD });
  const H = (x, y, s) => hash(x, y, s + 9100);
  const walk = (tx, ty) => tx >= 0 && ty >= 0 && tx < a.w && ty < a.h && !wallCell(tx, ty);
  const role = (tx, ty) => (a.tileRoles && a.random && a.tileRoles[ty] && a.tileRoles[ty][tx]) || '';
  const isWater = (tx, ty) => walk(tx, ty) && (ch(tx, ty) === '*' || ch(tx, ty) === '~' || /water/.test(role(tx, ty)));
  const isHazard = (tx, ty) => ch(tx, ty) === '~' || role(tx, ty) === 'water-hazard';
  const objKey = (tx, ty) => objAt(tx, ty);
  const atriumSet = new Set(); if (atrium) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) atriumSet.add(`${atrium.tx + dx},${atrium.ty + dz}`);
  const X = (tx) => tx * CELL, Z = (ty) => ty * CELL;

  // 環境：濃い群青の影と、光るものの対比（参考画像の「暗い縁・明るい芯」）。dispose で元に戻す
  const prevEnv = g.scene ? { bg: g.scene.background?.clone?.(), fogC: g.scene.fog?.color.clone(), fogD: g.scene.fog?.density } : null;
  if (g.scene) { if (g.scene.background?.isColor) g.scene.background.set(0x0c4766); if (g.scene.fog) { g.scene.fog.color.set(0x11607f); g.scene.fog.density = 0.03; } }

  // 壁の面（歩けるマス × 壁の方向）。水のマスと物のあるマスは除く
  const faces = [];
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!walk(tx, ty)) continue;
    for (let d = 0; d < 4; d++) { const [dx, dz] = DIRS[d]; if (!wallCell(tx + dx, ty + dz)) continue;
      faces.push({ tx, ty, dx, dz, d, water: isWater(tx, ty), obj: objKey(tx, ty), r: H(tx, ty, d * 17) }); }
  }
  // 壁の面の位置（壁の起伏 wallZ に合わせて、埋まらず浮かない距離）
  const faceDist = (f, lx, y) => { const wx = X(f.tx) + f.dx * CELL / 2 + (f.dz ? lx : 0), wz = Z(f.ty) + f.dz * CELL / 2 + (f.dx ? lx : 0); return CELL / 2 - wallZ(wx, wz, lx, y, CELL); };
  const facePoint = (f, lx, inset, y) => { const dist = faceDist(f, lx, y) - inset; const sx = -f.dz, sz = f.dx;   // 壁に沿う向き
    return new THREE.Vector3(X(f.tx) + f.dx * dist + sx * lx, y, Z(f.ty) + f.dz * dist + sz * lx); };
  const spaced = (list, n, minD, keyFn = (o) => [o.tx, o.ty]) => { const out = []; for (const o of list.slice().sort((p, q) => p.r - q.r)) { if (out.length >= n) break; const [x, y] = keyFn(o); if (out.every((q) => { const [qx, qy] = keyFn(q); return Math.max(Math.abs(qx - x), Math.abs(qy - y)) >= minD; })) out.push(o); } return out; };
  const used = new Set();   // 大物を置いた面（重ならない）

  const inst = (geo, mat, list, name, setup) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length); m.name = name; m.frustumCulled = false;
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((it, i) => { o.position.copy(it.p); o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); o.scale.set(...(Array.isArray(it.s) ? it.s : [it.s, it.s, it.s])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it.c !== undefined) m.setColorAt(i, c.set(it.c)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (setup) setup(m); root.add(m); counts[name] = list.length; return m;
  };

  /* ===== 天井：つららの群れ・氷のカーテン ===== */
  const iceMat = keep(frostMat({ color: 0x6fc3df, rough: 0.08, transparent: true, opacity: 0.8, glow: 0x4fd0ff, glowK: 0.4, rim: 0x9fe8ff, rimK: 0.6, env: 1.6 }), mats);
  const icicle = keep(icicleGeo(), geos);
  const ices = [];
  const ICE_COL = [0xcfeeff, 0xa8e2ff, 0x8fd6f5, 0xdaf5ff];
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!walk(tx, ty) || atriumSet.has(`${tx},${ty}`)) continue;
    const n = Math.round((4 + H(tx, ty, 1) * 4) * Q);
    for (let i = 0; i < n; i++) {   // 部屋の天井：中央は短く、壁寄りは長く
      const ox = (H(tx, ty, 10 + i) - 0.5) * CELL * 0.92, oz = (H(tx, ty, 40 + i) - 0.5) * CELL * 0.92;
      const edge = Math.max(Math.abs(ox), Math.abs(oz)) / (CELL / 2), x = X(tx) + ox, z = Z(ty) + oz;
      const len = (0.25 + H(tx, ty, 70 + i) ** 2 * 1.1) * (0.6 + edge * 1.2);
      ices.push({ p: new THREE.Vector3(x, rootY(x, z, 0.12) + 0.05, z), s: [len * (0.035 + H(tx, ty, 90 + i) * 0.03) + 0.015, len, len * 0.045 + 0.015], ry: H(tx, ty, 99 + i) * 6.28, c: ICE_COL[i % 4] });
    }
  }
  for (const f of faces) {   // 壁の上の縁：密な氷のカーテン（長さを低い周波数で揺らし、幕の襞に見せる）
    const n = Math.round(12 * Q);
    for (let i = 0; i < n; i++) {
      const lx = (i / (n - 1) - 0.5) * CELL * 0.98 + (H(f.tx, f.ty, f.d * 100 + i) - 0.5) * 0.15;
      const p = facePoint(f, lx, 0.12, 0); const top = rootY(p.x, p.z, 0.1);
      const wave = 0.5 + 0.5 * Math.sin((p.x + p.z) * 1.3 + f.d) * Math.sin((p.x - p.z) * 0.55);
      const len = 0.35 + wave * 2.2 * (0.55 + H(f.tx, f.ty, f.d * 100 + i + 50) * 0.6);
      p.y = top + 0.05;
      ices.push({ p, s: [len * 0.04 + 0.02, len, len * 0.04 + 0.02], ry: H(f.tx, f.ty, i + 7) * 6.28, c: ICE_COL[(i + f.d) % 4] });
    }
  }

  /* ===== 天井の亀裂から落ちる光（光の柱・床の光だまり・舞う雪） ===== */
  const shaftTiles = [];
  for (let ty = 1; ty < a.h - 1; ty++) for (let tx = 1; tx < a.w - 1; tx++) if (walk(tx, ty) && !objKey(tx, ty) && !atriumSet.has(`${tx},${ty}`)) shaftTiles.push({ tx, ty, r: H(tx, ty, 300) - (isWater(tx, ty) ? 0.35 : 0) });
  const shafts = spaced(shaftTiles, Math.round(7 * (phone ? 0.6 : 1)), 5);
  const shaftMat = keep(additive(`void main(){ float v=vUv.y; float side=pow(abs(dot(normalize(vN), normalize(cameraPosition-vW))),1.6);
      float streak=0.55+0.45*sin(vUv.x*37.0+uTime*0.25)*sin(vUv.x*13.0-uTime*0.17);
      float a=smoothstep(0.0,0.35,v)*(1.0-smoothstep(0.85,1.0,v))*side*streak*0.17*(1.0-fogK(length(cameraPosition-vW))*0.8);
      gl_FragColor=vec4(vec3(0.62,0.9,1.0)*a,1.0); }`, U(), { side: THREE.DoubleSide }), mats);
  const poolMat = keep(additive(`void main(){ vec2 q=vUv-0.5; float r=length(q)*2.0; float a=(1.0-smoothstep(0.2,1.0,r))*(0.75+0.25*vn(vUv*7.0+uTime*0.1))*0.42; a*=1.0-fogK(length(cameraPosition-vW))*0.8; gl_FragColor=vec4(vIC*a,1.0); }`, U()), mats);
  const pools = [];
  const shaftGeo = keep(new THREE.CylinderGeometry(0.55, 1.5, 1, 18, 1, true), geos);
  shaftGeo.translate(0, 0.5, 0);
  const snowPos = [], snowSeed = [];
  for (const s of shafts) {
    const x = X(s.tx) + (H(s.tx, s.ty, 301) - 0.5) * 0.8, z = Z(s.ty) + (H(s.tx, s.ty, 302) - 0.5) * 0.8, top = ceilY(x, z);
    const shaft = new THREE.Mesh(shaftGeo, shaftMat); shaft.position.set(x, 0, z); shaft.scale.set(1, top, 1); shaft.rotation.y = H(s.tx, s.ty, 304) * 6; shaft.renderOrder = 3; root.add(shaft);
    pools.push({ p: new THREE.Vector3(x, groundY(x, z) + 0.04, z), rx: -Math.PI / 2, s: 3.4, c: 0x9fe8ff });
    for (let i = 0; i < 60 * Q; i++) { snowPos.push(x + (rnd(i * 3.1 + s.tx) - 0.5) * 2.2, top, z + (rnd(i * 5.7 + s.ty) - 0.5) * 2.2); snowSeed.push(rnd(i * 1.3 + s.tx * 7)); }
  }
  counts.shafts = shafts.length;
  if (snowPos.length) {
    const sg = keep(new THREE.BufferGeometry(), geos); sg.setAttribute('position', new THREE.Float32BufferAttribute(snowPos, 3)); sg.setAttribute('aSeed', new THREE.Float32BufferAttribute(snowSeed, 1));
    const sm = keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
        void main(){ vec3 p=position; float top=p.y; float k=fract(aSeed*7.13+uTime*(0.05+aSeed*0.05)); p.y=top-k*top; p.x+=sin(uTime*0.7+aSeed*40.0)*0.25*k; p.z+=cos(uTime*0.6+aSeed*31.0)*0.25*k;
          vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=min(5.0,(1.5+aSeed*2.0)*(120.0/max(-mv.z,0.5))); vA=smoothstep(0.0,0.15,k)*(1.0-smoothstep(0.85,1.0,k))*smoothstep(1.5,4.0,-mv.z); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=(1.0-smoothstep(0.1,0.5,d))*vA*0.75; gl_FragColor=vec4(vec3(0.85,0.97,1.0)*a,1.0); }` }), mats);
    const pts = new THREE.Points(sg, sm); pts.frustumCulled = false; pts.name = 'shaft_snow'; root.add(pts); counts.snow = snowPos.length / 3;
  }

  /* ===== 吊るした氷の灯籠（分かれ道の上） ===== */
  const junctions = [];
  for (let ty = 1; ty < a.h - 1; ty++) for (let tx = 1; tx < a.w - 1; tx++) {
    if (!walk(tx, ty) || objKey(tx, ty) || atriumSet.has(`${tx},${ty}`) || shafts.some((s) => Math.abs(s.tx - tx) + Math.abs(s.ty - ty) < 2)) continue;
    const n = DIRS.filter(([dx, dz]) => walk(tx + dx, ty + dz)).length; if (n >= 3) junctions.push({ tx, ty, r: H(tx, ty, 400) });
  }
  const lanterns = spaced(junctions, phone ? 3 : 5, 5);
  const lg = lanternGeo(); keep(lg.glass, geos); keep(lg.metal, geos);
  const glassMat = keep(frostMat({ color: 0x8fd3e8, rough: 0.25, glow: 0x9fe6ff, glowK: 0.75, rim: 0xcff6ff, rimK: 0.3 }), mats);
  const metalMat = keep(frostMat({ color: 0x3b5868, rough: 0.55, rim: 0x9fe6ff, rimK: 0.5 }), mats);
  const chainMat = metalMat;
  const lItems = [], cItems = [];
  for (const L of lanterns) {
    const x = X(L.tx), z = Z(L.ty), top = rootY(x, z, 0.1), y = Math.max(3.6, top - 1.9);
    lItems.push({ p: new THREE.Vector3(x, y, z), ry: H(L.tx, L.ty, 401) * 1.0, s: 1 });
    const ch0 = keep(chainGeo(top - y - 0.33), geos); const cm = new THREE.Mesh(ch0, chainMat); cm.position.set(x, top, z); root.add(cm);
    for (let k = 0; k < 4; k++) { const a2 = k * 1.57 + 0.4; ices.length; cItems.push({ p: new THREE.Vector3(x + Math.cos(a2) * 0.15, y - 0.33, z + Math.sin(a2) * 0.15), s: [0.035, 0.18 + k * 0.05, 0.035], ry: k, c: 0xe6fbff }); }
    const e = { pos: [x, y - 0.9, z], color: 0xc6f3ff, intensity: g.high ? 5 : 4, range: 9, world: new THREE.Vector3(x, y - 0.9, z), off: false };   // 灯籠の中に置くとガラスが白く飛ぶので少し下 g.lights.push(e); lightsAdded.push(e);
  }
  inst(lg.glass, glassMat, lItems, 'lantern_glass'); inst(lg.metal, metalMat, lItems, 'lantern_metal'); inst(icicle, iceMat, cItems, 'lantern_icicles');
  counts.lanterns = lanterns.length;

  /* ===== 水面：浅瀬のターコイズ → 深い青、揺れ、網目の光、縁の薄氷 ===== */
  const wParts = [], cParts = [];
  const nearestDry = (wx, wz) => { const tx0 = Math.round(wx / CELL), ty0 = Math.round(wz / CELL); let best = 99;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const tx = tx0 + dx, ty = ty0 + dz; if (isWater(tx, ty)) continue;
      const cx = Math.max(Math.abs(wx - X(tx)) - CELL / 2, 0), cz = Math.max(Math.abs(wz - Z(ty)) - CELL / 2, 0); best = Math.min(best, Math.hypot(cx, cz)); }
    return best; };
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!isWater(tx, ty)) continue;
    const pg = new THREE.PlaneGeometry(CELL, CELL, 8, 8); pg.rotateX(-Math.PI / 2); pg.translate(X(tx), isHazard(tx, ty) ? -0.018 : -0.064, Z(ty));   // 浅瀬は既存の水面（-0.07）のすぐ上。橋・足場（それより上）を覆わない
    const p = pg.attributes.position, sh = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) sh[i] = THREE.MathUtils.clamp(nearestDry(p.getX(i), p.getZ(i)) / (isHazard(tx, ty) ? 2.2 : 1.7), 0, 1);
    pg.setAttribute('aShore', new THREE.BufferAttribute(sh, 1)); wParts.push(pg);
    const cx = X(tx), cz = Z(ty), cg = new THREE.PlaneGeometry(CELL, CELL); cg.rotateX(Math.PI / 2); cg.translate(cx, ceilY(cx, cz) - 0.35, cz); cParts.push(cg);
  }
  if (wParts.length) {
    const wg = keep(mergeGeometries(wParts, false), geos); wParts.forEach((x) => x.dispose());
    const wm = new THREE.Mesh(wg, keep(waterMaterial(U()), mats)); wm.name = 'frost_water'; wm.renderOrder = 10; /* 既存の水面より後に描いて上にのせる */ root.add(wm); counts.waterCells = wParts.length;
    // 天井に映る水の照り返し（揺れる網目の光）
    const cg = keep(mergeGeometries(cParts, false), geos); cParts.forEach((x) => x.dispose());
    const cm = new THREE.Mesh(cg, keep(additive(`void main(){ float c=caus(vW.xz*0.55,uTime*0.8)*0.6+caus(vW.xz*1.1+2.0,uTime)*0.4; float a=c*c*0.075*(0.6+0.4*vn(vW.xz*0.7+uTime*0.15))*(1.0-fogK(length(cameraPosition-vW))*0.8); gl_FragColor=vec4(vec3(0.4,0.92,1.0)*a,1.0); }`, U(), { side: THREE.DoubleSide }), mats));
    cm.name = 'frost_water_caustics'; root.add(cm);
  }
  // 通路の濡れた床（小さな水たまり。光を映して床に深みを出す）
  const puddles = [];
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) if (walk(tx, ty) && !isWater(tx, ty) && !objKey(tx, ty) && H(tx, ty, 500) < 0.16) puddles.push({ tx, ty, r: H(tx, ty, 501) });
  const pParts = [];
  for (const pd of puddles.slice(0, Math.round(26 * Q))) {
    const R = 0.55 + H(pd.tx, pd.ty, 502) * 0.6, ox = (H(pd.tx, pd.ty, 503) - 0.5) * 2.2, oz = (H(pd.tx, pd.ty, 504) - 0.5) * 2.2, x = X(pd.tx) + ox, z = Z(pd.ty) + oz;
    const cg0 = new THREE.CircleGeometry(R, 20); const p = cg0.attributes.position;
    for (let i = 1; i < p.count; i++) { const ang = Math.atan2(p.getY(i), p.getX(i)), k = 0.7 + 0.3 * Math.sin(ang * 3 + pd.r * 9) * Math.sin(ang * 2 - pd.r * 5); p.setXY(i, p.getX(i) * k, p.getY(i) * k * 0.75); }
    cg0.rotateX(-Math.PI / 2); cg0.rotateY(pd.r * 6.28);
    let y = -1; for (let k = 0; k < 8; k++) y = Math.max(y, groundY(x + Math.cos(k) * R, z + Math.sin(k) * R)); y = Math.max(y, groundY(x, z));
    cg0.translate(x, y + 0.012, z);
    const sh = new Float32Array(p.count); for (let i = 0; i < p.count; i++) sh[i] = i === 0 ? 0.42 : 0.0; cg0.setAttribute('aShore', new THREE.BufferAttribute(sh, 1));
    const cg1 = cg0.toNonIndexed ? cg0 : cg0; pParts.push(cg1);
  }
  if (pParts.length) { const pg = keep(mergeGeometries(pParts, false), geos); pParts.forEach((x) => x.dispose()); const pm = new THREE.Mesh(pg, keep(waterMaterial(U()), mats)); pm.name = 'frost_puddles'; pm.renderOrder = 10; root.add(pm); counts.puddles = pParts.length; }

  /* ===== 蝋燭の壁龕（暖色の灯り：氷の聖堂の参考） ===== */
  const nicheCand = faces.filter((f) => !f.obj && !f.water && !objKey(f.tx + f.dx, f.ty + f.dz));
  const niches = spaced(nicheCand, phone ? 5 : 8, 4);
  const ng = nicheGeo(); [ng.frame, ng.back, ng.shelf].forEach((x) => { keep(x, geos); const c = new Float32Array(x.attributes.position.count * 3).fill(0.82); x.setAttribute('color', new THREE.BufferAttribute(c, 3)); });
  const stoneMat = themeMats['Wet slate stone'] || themeMats['Deep cavern rock'] || keep(frostMat({ color: 0x4f6a7c, rough: 0.85, rim: 0x9fdcf0, rimK: 0.35 }), mats);
  const backMat = keep(frostMat({ color: 0x2a2624, rough: 0.95, glow: 0xff8a40, glowK: 0.22 }), mats);
  const candle = keep(candleGeo(), geos);
  const waxMat = keep(frostMat({ color: 0xb8a48a, rough: 0.55, glow: 0xff9a4a, glowK: 0.9 }), mats);
  const nItems = [], candles = [], flames = [], L0 = { drift: [] };
  for (const f of niches) {
    used.add(`${f.tx},${f.ty},${f.d}`);
    const base = facePoint(f, 0, 0.02, 1.2); const yaw = Math.atan2(-f.dx, -f.dz);
    const gy = groundY(base.x, base.z) - 0.05; base.y = gy;
    // 前面は壁の一番手前（起伏の最大）より少し出す
    let front = 99; for (const ly of [0.6, 1.2, 1.8]) for (const lx of [-0.5, 0, 0.5]) front = Math.min(front, faceDist(f, lx, ly));
    const fd = Math.min(front - 0.06, CELL / 2 - 0.02); const p = new THREE.Vector3(X(f.tx) + f.dx * fd, gy, Z(f.ty) + f.dz * fd);
    nItems.push({ p, ry: yaw, s: 1 });
    L0.drift.push({ p: new THREE.Vector3(p.x + f.dx * 0.25, gy + 2.36, p.z + f.dz * 0.25), ry: yaw, s: [0.55, 0.12, 0.3] });
    for (let k = 0; k < 7; k++) { const lx = (k / 6 - 0.5) * 1.1; ices.push({ p: new THREE.Vector3(p.x - f.dx * 0.02 - f.dz * lx, gy + 1.96 + Math.cos(lx * 2.2) * 0.12, p.z - f.dz * 0.02 + f.dx * lx), s: [0.02, 0.08 + H(f.tx, f.ty, 670 + k) * 0.22, 0.02], ry: k, c: 0xd6f4ff }); }
    const n = 3 + Math.floor(H(f.tx, f.ty, 600) * 3);
    for (let i = 0; i < n; i++) {
      const lx = (i / (n - 1) - 0.5) * ng.w * 1.5 + (H(f.tx, f.ty, 610 + i) - 0.5) * 0.06, back = 0.15 + H(f.tx, f.ty, 620 + i) * 0.2;
      const r = 0.035 + H(f.tx, f.ty, 630 + i) * 0.025, h = 0.12 + H(f.tx, f.ty, 640 + i) * 0.26;
      const cp = new THREE.Vector3(p.x + f.dx * back - f.dz * lx, gy + ng.shelfY, p.z + f.dz * back + f.dx * lx);
      candles.push({ p: cp, s: [r, h, r], ry: H(f.tx, f.ty, 650 + i) * 6 });
      flames.push({ p: new THREE.Vector3(cp.x, cp.y + h + 0.055, cp.z), s: 1, seed: H(f.tx, f.ty, 660 + i) });
    }
    const lp = new THREE.Vector3(p.x - f.dx * 0.35, gy + ng.shelfY + 0.5, p.z - f.dz * 0.35);
    const e = { pos: lp.toArray(), color: 0xff9448, intensity: g.high ? 2.6 : 2.2, range: 5.5, world: lp, off: false }; g.lights.push(e); lightsAdded.push(e);
    pools.push({ p: new THREE.Vector3(p.x - f.dx * 0.9, groundY(p.x - f.dx * 0.9, p.z - f.dz * 0.9) + 0.035, p.z - f.dz * 0.9), rx: -Math.PI / 2, s: 2.2, c: 0x9a5020 });
  }
  inst(ng.frame, stoneMat, nItems, 'niche_frame'); inst(ng.back, backMat, nItems, 'niche_back'); inst(ng.shelf, stoneMat, nItems, 'niche_shelf');
  inst(candle, waxMat, candles, 'candles');
  if (flames.length) {
    const fg = keep(new THREE.PlaneGeometry(0.07, 0.15), geos); const seeds = new Float32Array(flames.map((f) => f.seed));
    fg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    const flameMat = keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime; varying vec2 vUv; varying float vS;
        void main(){ vUv=uv; vS=aSeed; vec4 c=viewMatrix*modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);
          float fl=1.0+0.14*sin(uTime*13.0+aSeed*40.0)+0.08*sin(uTime*23.0+aSeed*17.0);
          vec2 off=position.xy*vec2(1.0,fl); off.x+=sin(uTime*7.0+aSeed*9.0)*0.008*(position.y+0.075)*12.0;
          c.xy+=off; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vUv; varying float vS;
        void main(){ vec2 q=vUv-vec2(0.5,0.28); q.x*=2.3; q.y*=q.y>0.0?1.05:2.2; float d=length(q);
          float core=1.0-smoothstep(0.0,0.22,d), body=1.0-smoothstep(0.1,0.5,d);
          vec3 col=vec3(1.0,0.55,0.18)*body*1.4+vec3(1.0,0.92,0.7)*core*2.2; gl_FragColor=vec4(col,1.0); }` }), mats);
    inst(fg, flameMat, flames, 'flames');
    const haloMat = keep(additive(`void main(){ float r=length(vUv-0.5)*2.0; float a=pow(1.0-clamp(r,0.0,1.0),2.5)*0.35*(0.9+0.1*sin(uTime*11.0+vW.x*5.0)); gl_FragColor=vec4(vec3(1.0,0.62,0.3)*a,1.0); }`, U(), {
      vert: `varying vec2 vUv; varying vec3 vW; varying vec3 vN; void main(){ vUv=uv; vec4 c=viewMatrix*modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0); vW=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; vN=vec3(0.0,0.0,1.0); c.xy+=position.xy; gl_Position=projectionMatrix*c; }` }), mats);
    inst(keep(new THREE.PlaneGeometry(0.55, 0.55), geos), haloMat, flames, 'flame_halo');
  }
  counts.niches = niches.length;

  /* ===== 雪の結晶の紋章（壁の高い所。氷の祭壇の参考） ===== */
  const flakeCand = faces.filter((f) => !f.obj && !used.has(`${f.tx},${f.ty},${f.d}`) && H(f.tx, f.ty, f.d + 700) < 0.5);
  const flakes = spaced(flakeCand, phone ? 5 : 9, 4);
  const flakeT = keep(flakeTex(), texs);
  const flakeMat = keep(new THREE.MeshBasicMaterial({ map: flakeT, color: 0xbfefff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), mats);
  const fItems = flakes.map((f) => { used.add(`${f.tx},${f.ty},${f.d}`); const y = 2.6 + H(f.tx, f.ty, 701) * 0.8; const p = facePoint(f, (H(f.tx, f.ty, 702) - 0.5) * 1.2, 0.04, y); return { p, ry: Math.atan2(-f.dx, -f.dz), rz: H(f.tx, f.ty, 703), s: 1.1 + H(f.tx, f.ty, 704) * 0.5 }; });
  inst(keep(new THREE.PlaneGeometry(1, 1), geos), flakeMat, fItems, 'snowflake_emblems');

  /* ===== 花と草木・雪だまり・氷晶（壁ぎわ。通路の中央は空ける） ===== */
  const plantMatLily = keep(frostMat({ color: 0x8fd2e8, rough: 0.3, glow: 0x7fe4ff, glowK: 0.55, rim: 0xbff2ff, rimK: 0.45, side: THREE.DoubleSide }), mats);
  const plantMatBell = keep(frostMat({ color: 0xb2dbe8, rough: 0.45, glow: 0xbff6ff, glowK: 0.5, rim: 0xdff8ff, rimK: 0.3, side: THREE.DoubleSide }), mats);
  const grassMat = keep(frostMat({ color: 0x5fa9b8, rough: 0.6, glow: 0x9feeff, glowK: 0.35, rim: 0xb6f0ff, rimK: 0.25, side: THREE.DoubleSide }), mats);
  const fernT = keep(fernTex(), texs);
  const fernMat = keep(frostMat({ color: 0x9ccfdc, rough: 0.7, map: fernT, alphaTest: 0.45, side: THREE.DoubleSide, glow: 0x4fc8e0, glowK: 0.1, rim: 0xbff0ff, rimK: 0.2 }), mats);
  const snowMat = keep(frostMat({ color: 0x5f8296, rough: 0.92, rim: 0xa8e4f8, rimK: 0.2, glow: 0x9fdfff, glowK: 0.0 }), mats);
  const crysMat = keep(frostMat({ color: 0x5fb6e0, rough: 0.1, transparent: true, opacity: 0.88, glow: 0x6fd8ff, glowK: 0.95, rim: 0xbff2ff, rimK: 0.6, env: 1.6 }), mats);
  const mossT = keep(mossTex(), texs);
  const mossMat = keep(new THREE.MeshStandardMaterial({ map: mossT, emissiveMap: mossT, emissive: 0x6fe9ff, emissiveIntensity: 0.35, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3 }), mats);
  const lily = keep(lilyGeo(), geos), bell = keep(bellGeo(), geos), grass = keep(grassGeo(), geos), fern = keep(crossCardGeo(0.55, 0.75), geos), drift = keep(driftGeo(), geos), crys = keep(crystalGeo(), geos);
  const L = { lily: [], bell: [], grass: [], fern: [], drift: [], crys: [], moss: [] };
  const LILY_C = [0xd6f6ff, 0xb9ecff, 0xd9e2ff, 0xbff7f0], CRYS_C = [0x8fe0ff, 0x7fc8ff, 0xb0a8ff, 0x9ff0ff, 0x8fe0ff];
  for (const f of faces) {
    if (f.obj) continue;
    const seed = f.tx * 131 + f.ty * 17 + f.d * 7, dense = 0.55 + 0.45 * Math.sin(f.tx * 0.9 + f.ty * 0.7) * Math.sin(f.tx * 0.37 - f.ty * 0.53);   // 吹きだまり
    const n = Math.round((4 + dense * 9) * Q);
    for (let i = 0; i < n; i++) {
      const r = rnd(seed + i * 3.7), lx = (rnd(seed + i * 5.1) - 0.5) * CELL * 0.95, inset = 0.08 + rnd(seed + i * 2.9) ** 1.6 * 0.55;
      const p = facePoint(f, lx, inset, 0); p.y = groundY(p.x, p.z) - 0.01;
      const yaw = rnd(seed + i * 8.3) * 6.28, s = 0.75 + rnd(seed + i * 6.1) * 0.6;
      const k = f.water ? (r < 0.45 ? 'lily' : r < 0.7 ? 'grass' : r < 0.85 ? 'fern' : 'drift') : (r < 0.2 ? 'lily' : r < 0.42 ? 'bell' : r < 0.66 ? 'grass' : r < 0.8 ? 'fern' : 'drift');
      if (k === 'drift') { if (inset > 0.22 || r < 0.9) continue; L.drift.push({ p: p.clone().setY(p.y - 0.06), ry: yaw, s: [0.35 + r * 0.5, 0.16 + r * 0.22, 0.25 + r * 0.3] }); continue; }
      L[k].push({ p, ry: yaw, rx: (rnd(seed + i) - 0.5) * 0.2, s: k === 'fern' ? s * 1.1 : k === 'grass' ? s : s * 1.05, c: k === 'lily' ? LILY_C[i % 4] : undefined });
    }
    if (rnd(seed + 99) < 0.35) { const p = facePoint(f, (rnd(seed + 98) - 0.5) * 2.4, 0.5, 0); p.y = groundY(p.x, p.z) + 0.012; L.moss.push({ p, rx: -Math.PI / 2, rz: rnd(seed) * 6.28, s: 1.2 + rnd(seed + 97) * 1.2 }); }
  }
  // 氷晶の群れ：部屋の角（2方向が壁）を優先。参考の青〜紫の発光
  const corners = [];
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) { if (!walk(tx, ty) || objKey(tx, ty)) continue;
    for (let d = 0; d < 4; d++) { const [ax, az] = DIRS[d], [bx, bz] = DIRS[(d + 1) % 4]; if (wallCell(tx + ax, ty + az) && wallCell(tx + bx, ty + bz)) corners.push({ tx, ty, ax, az, bx, bz, r: H(tx, ty, 800 + d) }); } }
  const cSel = spaced(corners, Math.round(18 * Q), 3);
  for (const c of cSel) {
    const x = X(c.tx) + (c.ax + c.bx) * 1.42, z = Z(c.ty) + (c.az + c.bz) * 1.42;
    L.crys.push({ p: new THREE.Vector3(x, groundY(x, z) - 0.05, z), ry: c.r * 6.28, s: 0.7 + H(c.tx, c.ty, 801) * 0.9, c: CRYS_C[Math.floor(c.r * 5)] });
    for (let k = 0; k < 2; k++) { const ox = x - (c.ax + c.bx) * (0.45 + k * 0.3) + (k ? c.ax : c.bx) * 0.3, oz = z - (c.az + c.bz) * (0.45 + k * 0.3) + (k ? c.az : c.bz) * 0.3;
      L.crys.push({ p: new THREE.Vector3(ox, groundY(ox, oz) - 0.03, oz), ry: k + c.r, s: 0.3 + H(c.tx, c.ty, 802 + k) * 0.25, c: CRYS_C[(Math.floor(c.r * 5) + k + 1) % 5] }); }
    L.drift.push({ p: new THREE.Vector3(x, groundY(x, z) - 0.05, z), ry: c.r, s: [0.9, 0.25, 0.7] });
  }
  L.drift.push(...L0.drift); inst(icicle, iceMat, ices, 'icicles');
  inst(lily, plantMatLily, L.lily, 'lilies'); inst(bell, plantMatBell, L.bell, 'frost_bells'); inst(grass, grassMat, L.grass, 'ice_grass');
  inst(fern, fernMat, L.fern, 'frost_ferns'); inst(drift, snowMat, L.drift, 'snow_drifts'); inst(crys, crysMat, L.crys, 'crystal_clusters');
  inst(keep(new THREE.PlaneGeometry(1, 1), geos), mossMat, L.moss, 'glow_moss');

  /* ===== 霜をかぶった壺（壁龕の脇・行き止まり） ===== */
  const ug = urnGeo(); keep(ug.body, geos); keep(ug.cap, geos);
  const urnMat = keep(frostMat({ color: 0x4f6f86, rough: 0.6, rim: 0xbfefff, rimK: 0.6 }), mats);
  const urns = [];
  for (const f of niches) for (const side of [-1, 1]) { if (H(f.tx, f.ty, 900 + side) < 0.45) continue; const p = facePoint(f, side * 1.05, 0.35, 0); p.y = groundY(p.x, p.z) - 0.02; urns.push({ p, ry: H(f.tx, f.ty, 902 + side) * 6, s: 0.8 + H(f.tx, f.ty, 903 + side) * 0.5 }); }
  inst(ug.body, urnMat, urns, 'urns'); inst(ug.cap, snowMat, urns, 'urn_snow');

  inst(keep(new THREE.PlaneGeometry(1, 1), geos), poolMat, pools, 'light_pools');

  // 影は落とさない（第2階層は影なし。負荷を増やさない）
  root.traverse((o) => { if (o.isMesh || o.isPoints) { o.castShadow = false; o.receiveShadow = false; } });
  const buildMs = Math.round(performance.now() - t0);

  return {
    update(seconds, camPos) {
      time.value = seconds;
      if (g.scene?.fog) { fogC.value.copy(g.scene.fog.color); fogD.value = g.scene.fog.density; }
    },
    info: () => ({ version: 1, counts, buildMs, lights: lightsAdded.length, mapUnchanged: true, niches: niches.map((f) => [f.tx, f.ty, f.d]), lanterns: lanterns.map((l) => [l.tx, l.ty]), shafts: shafts.map((s2) => [s2.tx, s2.ty]) }),
    dispose() {
      root.parent?.remove(root);
      for (const x of geos) x.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose();
      root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      for (const e of lightsAdded) { e.off = true; const i = g.lights.indexOf(e); if (i >= 0) g.lights.splice(i, 1); }
      if (g.scene && prevEnv) { if (prevEnv.bg && g.scene.background?.isColor) g.scene.background.copy(prevEnv.bg); if (g.scene.fog && prevEnv.fogC) { g.scene.fog.color.copy(prevEnv.fogC); g.scene.fog.density = prevEnv.fogD; } }
    },
  };
}

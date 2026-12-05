/* ============================================================
   field/f2-frost-v1.js — 第2階層「凍てつく水源」強化（試験表示・フラグ時のみ）  V2（2026-12-05）
   ------------------------------------------------------------
   担当：Claude。field/field-3d-b2-water.js の build() の最後から、フラグが有効なときだけ dynamic import される。
   有効にする方法：window.KotamaF2Frost=true、URL ?f2frost=1、または localStorage kotama.f2.frost = "1"。
   V2 の方針（ユーザー確認 2026-12-05 の指摘を反映。docs/3d/F2_FROST_V1_DESIGN.md）：
     ・空気感（淡い水色の霧）は既存のまま。V1 で暗くした霧・背景は戻した。
     ・置き換え（フラグ時だけ。テーマ側は位置を hooks で渡し、元の物は作らない）：
         吹き抜けの縦穴（箱の壁・横梁・光の筒）→ 岩の煙突＋氷のふち＋淡い光＋舞う雪
         滝の平らな帯 → 3層の流れの筋・縁のハイライト・泡の輪・飛沫
         入口の積み木状の氷柱 → 面の立った六角の氷柱と斜めの結晶
     ・つららは全部の壁に付けず、大1・中3・小多数の群れを区間ごとに。根元は氷の塊でなじませる。不透明で内部の割れ筋。
     ・草花の床は束カード（1枚に数十本の葉と花を描いたアトラス）で密に。既存の花畑のマスは床ごと埋める。
     ・V1 の結晶・光の柱・雪の結晶の紋章・水たまり・吊り灯籠・雪だまり・天井の照り返しは廃止（単体で浮く／元の方が良い／重い）。
     ・負荷：8マス区画ごとの InstancedMesh で画面外と遠方は描かない。透明は水面・滝・泡だけ。点光源は壁龕の数だけ。
     ・マップ・通行判定・道幅・物・イベント・セーブには触れない。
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

/* ---------- 共通の材質：霜の縁の光（フレネル）・部分発光（aGlow）・氷の内部の筋（veins） ---------- */
function frostMat(o) {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 0.4, metalness: 0, emissive: 0x000000,
    transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true,
    map: o.map || null, alphaTest: o.alphaTest || 0, envMapIntensity: o.env ?? 1, vertexColors: !!o.vertexColors });
  const glow = new THREE.Color(o.glow ?? 0x000000), rim = new THREE.Color(o.rim ?? 0x000000), deep = new THREE.Color(o.deep ?? 0x000000);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = { value: glow }; sh.uniforms.uRim = { value: rim }; sh.uniforms.uDeep = { value: deep };
    sh.uniforms.uGlowK = { value: o.glowK ?? 0 }; sh.uniforms.uRimK = { value: o.rimK ?? 0 }; sh.uniforms.uVein = { value: o.vein ?? 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpF = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpF = instanceMatrix * wpF;
        #endif
        vWP = (modelMatrix * wpF).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uGlow; uniform vec3 uRim; uniform vec3 uDeep; uniform float uGlowK; uniform float uRimK; uniform float uVein;
varying float vGlow; varying vec3 vWP;
float fh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float fn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float frF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.4);
        vec3 tintF = vec3(1.0);
        #ifdef USE_COLOR
          tintF = vColor.rgb;
        #endif
        float veinF = 0.0;
        if (uVein > 0.0) {   // 氷の中の割れ筋と気泡：縦に伸びた雑音の細い帯
          float n1 = fn(vWP * vec3(2.2, 0.55, 2.2)), n2 = fn(vWP * vec3(7.0, 2.0, 7.0) + 3.1);
          veinF = (1.0 - smoothstep(0.0, 0.06, abs(n1 - 0.5))) * 0.8 + smoothstep(0.82, 0.9, n2) * 0.5;
          diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, (1.0 - frF) * 0.55 * (0.6 + 0.4 * n1));   // 正面は奥の濃い青、縁は白く
        }
        totalEmissiveRadiance += uGlow * tintF * vGlow * uGlowK + uRim * frF * uRimK + uRim * veinF * uVein;`);
  };
  m.customProgramCacheKey = () => 'f2frost2';
  return m;
}
const safeNormals = (geo) => { geo.computeVertexNormals(); const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (!(x * x + y * y + z * z > 1e-8) || Number.isNaN(x)) n.setXYZ(i, 0, 1, 0); } return geo; };
const withGlow = (geo, v) => { const n = geo.attributes.position.count; const a = new Float32Array(n); if (typeof v === 'function') { const p = geo.attributes.position; for (let i = 0; i < n; i++) a[i] = v(p.getX(i), p.getY(i), p.getZ(i)); } else a.fill(v); geo.setAttribute('aGlow', new THREE.BufferAttribute(a, 1)); return geo; };
const clean = (geo) => { const g2 = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv', 'aGlow'].includes(k)) g2.deleteAttribute(k); if (!g2.attributes.uv) g2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2)); return g2; };
const merge = (list) => mergeGeometries(list.map(clean), false);

/* ---------- 形 ---------- */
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
/* ---------- テクスチャ（キャンバス） ---------- */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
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

/* ---------- V2 の形 ---------- */
function icicleGeoV2(variant) {   // 根元 y=0・先端 y=-1。8角の旋盤形に「しずくの膨らみ」2〜3段と根元の広がり、少し曲げる
  const pts = [], N = 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N; let r = Math.pow(1 - t, 1.25) * (1 + 0.16 * Math.sin(t * Math.PI * (variant ? 5 : 3.5) + variant));
    if (t < 0.12) r *= 1 + (0.12 - t) * 3.5;   // 根元は岩へ広がる
    pts.push(new THREE.Vector2(Math.max(0.0005, r), -t));
  }
  const g0 = new THREE.LatheGeometry(pts, 6);
  const p = g0.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + 0.12 * Math.sin(a * 3 + variant * 2);   // 断面を少し崩す（真円にしない）
    p.setXYZ(i, x * k + y * y * (variant ? 0.22 : -0.15), y, z * k + y * y * 0.08); }
  safeNormals(g0);
  return withGlow(g0, (x, y) => THREE.MathUtils.clamp(-y, 0, 1) ** 1.4);
}
function iceMassGeo() {   // つらら群の根元を天井・壁へなじませる氷の塊（下向きの半球を崩したもの）
  const g0 = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const p = g0.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.28 * Math.sin(x * 5.1 + z * 3.7) * Math.cos(z * 4.3 - x * 2.1); p.setXYZ(i, x * k, y * (0.8 + 0.35 * Math.sin(x * 7 + z * 5)), z * k); }
  safeNormals(g0); return withGlow(g0, (x, y) => THREE.MathUtils.clamp(-y, 0, 1) * 0.6);
}
function iceColumnGeo(seed) {   // 入口の氷柱：面の立った六角柱（上は折れ口）＋根元から斜めに伸びる結晶3本
  const parts = [];
  const body = new THREE.CylinderGeometry(0.36, 0.52, 3.3, 6, 8); body.translate(0, 1.65, 0);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + 0.1 * Math.sin(y * 2.3 + a * 2 + seed) + (y > 3.2 ? (rnd(i + seed) - 0.5) * 0.5 : 0);
    p.setXYZ(i, x * k, y > 3.25 ? y + (rnd(i * 3 + seed) - 0.3) * 0.45 : y, z * k); }
  parts.push(withGlow(body, (x, y) => 0.15 + 0.6 * THREE.MathUtils.clamp(y / 3.4, 0, 1)));
  for (let k = 0; k < 4; k++) {
    const h = 0.9 + rnd(seed * 7 + k) * 1.3, r = 0.13 + rnd(seed * 3 + k) * 0.08;
    const s = new THREE.CylinderGeometry(r * 0.8, r, h, 6, 1); s.translate(0, h / 2, 0);
    const tip = new THREE.ConeGeometry(r * 0.8, r * 2.4, 6); tip.translate(0, h + r * 1.2, 0);
    const one = merge([s, tip]); withGlow(one, (x, y) => 0.2 + 0.8 * THREE.MathUtils.clamp(y / (h + r * 2.4), 0, 1));
    const a = k * 1.6 + rnd(seed + k), tilt = 0.35 + rnd(seed * 11 + k) * 0.35;
    one.rotateZ(tilt); one.rotateY(a); one.translate(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35); parts.push(one);
  }
  const g1 = merge(parts); safeNormals(g1); return g1;
}
function tuftGeo() {   // 草花の束カード：十字2枚＋斜め1枚。法線は上向き寄せ（平たく暗くならない）
  const parts = [];
  for (const ry of [0, Math.PI / 2, Math.PI / 4]) { const a = new THREE.PlaneGeometry(1, 1, 1, 1); a.translate(0, 0.5, 0); a.rotateY(ry); parts.push(withGlow(a, (x, y) => y)); }
  const g1 = merge(parts); const n = g1.attributes.normal; for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(n.getX(i), n.getY(i) + 1.6, n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g1;
}

/* ---------- 草花の束のアトラス（4種：霜の草／白い星の花／雪の鈴の花／銀のシダ） ---------- */
function tuftAtlas() {
  return canvasTex(1024, 512, (x, W, H) => {
    x.clearRect(0, 0, W, H);
    const tile = (k, draw) => { x.save(); x.beginPath(); x.rect(k * 256, 0, 256, 512); x.clip(); x.translate(k * 256, 0); draw(); x.restore(); };
    const blades = (n, seed, hMin, hMax, spread, tint) => {
      for (let i = 0; i < n; i++) {
        const r = (j) => rnd(seed + i * 13.7 + j * 3.1);
        const bx = 128 + (r(1) + r(2) + r(3) - 1.5) * spread, h = hMin + r(4) * (hMax - hMin), lean = (r(5) - 0.5) * 120, w = 3 + r(6) * 5;
        const g = x.createLinearGradient(bx, 512, bx + lean, 512 - h);
        g.addColorStop(0, `rgba(${14 + tint[0]},${52 + tint[1]},${66 + tint[2]},1)`); g.addColorStop(0.55, `rgba(${70 + tint[0]},${150 + tint[1]},${165 + tint[2]},1)`); g.addColorStop(1, 'rgba(215,248,252,1)');
        x.fillStyle = g; x.beginPath(); x.moveTo(bx - w, 512); x.quadraticCurveTo(bx + lean * 0.3, 512 - h * 0.5, bx + lean, 512 - h); x.quadraticCurveTo(bx + lean * 0.3 + w * 0.6, 512 - h * 0.5, bx + w, 512); x.fill();
      }
    };
    tile(0, () => { blades(70, 11, 140, 470, 70, [0, 0, 0]); blades(30, 77, 80, 260, 90, [10, 10, 0]); });
    tile(1, () => { blades(55, 23, 120, 400, 75, [0, 6, 0]);
      for (let i = 0; i < 14; i++) { const fx = 128 + (rnd(i * 5.1) - 0.5) * 190, fy = 512 - 170 - rnd(i * 2.3) * 250, s = 9 + rnd(i * 7.7) * 9;
        x.strokeStyle = 'rgba(60,130,140,1)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(fx + (rnd(i) - 0.5) * 30, 512); x.quadraticCurveTo(fx, fy + 120, fx, fy); x.stroke();
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + i; x.fillStyle = 'rgba(240,252,255,1)'; x.beginPath(); x.ellipse(fx + Math.cos(a) * s * 0.7, fy + Math.sin(a) * s * 0.45, s * 0.55, s * 0.22, a, 0, 6.28); x.fill(); }
        x.fillStyle = 'rgba(170,235,255,1)'; x.beginPath(); x.arc(fx, fy, s * 0.28, 0, 6.28); x.fill(); } });
    tile(2, () => { blades(45, 41, 100, 360, 80, [0, 0, 8]);
      for (let i = 0; i < 11; i++) { const fx = 128 + (rnd(i * 9.1) - 0.5) * 180, top = 512 - 230 - rnd(i * 3.7) * 200, s = 10 + rnd(i * 4.3) * 7, dir = rnd(i) > 0.5 ? 1 : -1;
        x.strokeStyle = 'rgba(55,125,135,1)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(fx, 512); x.quadraticCurveTo(fx, top, fx + dir * 22, top + 14); x.stroke();
        const bx = fx + dir * 22, by = top + 14; const g = x.createLinearGradient(bx, by, bx, by + s * 2); g.addColorStop(0, 'rgba(250,255,255,1)'); g.addColorStop(1, 'rgba(175,225,250,1)');
        x.fillStyle = g; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx - s, by + s * 0.4, bx - s * 0.75, by + s * 1.8); x.lineTo(bx + s * 0.75, by + s * 1.8); x.quadraticCurveTo(bx + s, by + s * 0.4, bx, by); x.fill(); } });
    tile(3, () => {
      const frond = (ox, rot, sc) => { x.save(); x.translate(ox, 512); x.rotate(rot); x.scale(sc, sc);
        x.strokeStyle = 'rgba(80,150,160,1)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(10, -230, 26, -440); x.stroke();
        for (let i = 2; i < 26; i++) { const t = i / 26, py = -440 * t, px = 26 * t * t, L = 62 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 6;
          for (const sgn of [-1, 1]) { const g = x.createLinearGradient(px, py, px + sgn * L, py - 10); g.addColorStop(0, 'rgba(60,135,150,1)'); g.addColorStop(1, 'rgba(225,250,252,1)');
            x.fillStyle = g; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + sgn * L * 0.5, py - 12, px + sgn * L, py - 14); x.quadraticCurveTo(px + sgn * L * 0.5, py + 2, px, py + 5); x.fill(); } }
        x.restore(); };
      blades(25, 63, 80, 220, 90, [0, 0, 0]); frond(128, -0.1, 1); frond(108, -0.5, 0.75); frond(150, 0.38, 0.8); frond(128, 0.05, 0.55);
    });
  });
}
function tuftMat(map, tile) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = (vMapUv.x + ' + tile.toFixed(1) + ') * 0.25; vGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      // カメラの直前（1.7m以内）は描かない：画面端で板に見えるのを防ぐ
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.35,0.75,0.85) * vGlow * vGlow * 0.22;\nif (length(vViewPosition) < 1.7) discard;');
  };
  m.customProgramCacheKey = () => 'f2tuft2-' + tile;
  return m;
}
const groundTex = () => canvasTex(256, 256, (x, w, h) => {   // 草花の床の地色（細かい霜の草と苔の点描）。周囲へぼかす
  x.clearRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const a = rnd(i * 1.7) * 6.28, r = Math.sqrt(rnd(i * 3.3)) * w * 0.5, px = w / 2 + Math.cos(a) * r, py = h / 2 + Math.sin(a) * r, fade = Math.min(1, (1 - r / (w * 0.5)) * 2.2);
    const c = rnd(i * 9.1); x.fillStyle = c > 0.93 ? `rgba(225,250,255,${0.9 * fade})` : `rgba(${30 + c * 40 | 0},${95 + c * 80 | 0},${105 + c * 70 | 0},${0.85 * fade})`;
    x.beginPath(); x.ellipse(px, py, 1.5 + rnd(i * 5) * 3.5, 1 + rnd(i * 6) * 2, rnd(i * 7) * 6.28, 0, 6.28); x.fill(); }
});

/* ============================================================ */
export function buildFrostV1(ctx) {
  const { g, root: themeRoot, a, ch, wallCell, objAt, CELL, ceilY, groundY, rootY, wallZ, hash, atrium, phone, themeMats = {}, hooks = { falls: [], gates: [], atrium: null } } = ctx;
  const t0 = performance.now();
  const root = new THREE.Group(); root.name = 'f2_frost_v2'; themeRoot.add(root);
  const geos = [], mats = [], texs = [], lightsAdded = [], chunks = [];
  const keep = (x, arr) => { arr.push(x); return x; };
  const counts = {};
  const Q = phone ? 0.55 : 1;
  const time = { value: 0 }, fogC = { value: new THREE.Color(0x7fd0e8) }, fogD = { value: 0.03 };
  const U = () => ({ uTime: time, uFogC: fogC, uFogD: fogD });
  const H = (x, y, s) => hash(x, y, s + 9100);
  const walk = (tx, ty) => tx >= 0 && ty >= 0 && tx < a.w && ty < a.h && !wallCell(tx, ty);
  const role = (tx, ty) => (a.tileRoles && a.random && a.tileRoles[ty] && a.tileRoles[ty][tx]) || '';
  const isWater = (tx, ty) => walk(tx, ty) && (ch(tx, ty) === '*' || ch(tx, ty) === '~' || /water/.test(role(tx, ty)));
  const isHazard = (tx, ty) => ch(tx, ty) === '~' || role(tx, ty) === 'water-hazard';
  const atr = hooks.atrium || (atrium ? { x: atrium.tx * CELL, z: atrium.ty * CELL, tx: atrium.tx, ty: atrium.ty } : null);
  const atriumSet = new Set(); if (atr) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) atriumSet.add(`${atr.tx + dx},${atr.ty + dz}`);
  const fallSet = new Set(hooks.falls.map((f) => `${f.tx},${f.ty}`));
  const X = (tx) => tx * CELL, Z = (ty) => ty * CELL;

  // 空間の区画（8マス）ごとに InstancedMesh を分け、画面外と遠方は描かない
  const CH = CELL * 8;
  const addInst = (geo, mat, list, name, maxDist = 46, setup) => {
    if (!list.length) return 0;
    const by = new Map();
    for (const it of list) { const k = `${Math.floor(it.p.x / CH)},${Math.floor(it.p.z / CH)}`; (by.get(k) || by.set(k, []).get(k)).push(it); }
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (const [k, items] of by) {
      const m = new THREE.InstancedMesh(geo, mat, items.length); m.name = `${name}@${k}`;
      items.forEach((it, i) => { o.position.copy(it.p); o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); o.scale.set(...(Array.isArray(it.s) ? it.s : [it.s, it.s, it.s])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it.c !== undefined) m.setColorAt(i, c.set(it.c)); });
      if (setup) setup(m, items);
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere(); m.frustumCulled = true; root.add(m);
      const [cx, cz] = k.split(',').map(Number); chunks.push({ m, x: (cx + 0.5) * CH, z: (cz + 0.5) * CH, max: maxDist + CH * 0.71 });
    }
    counts[name] = (counts[name] || 0) + list.length; return list.length;
  };

  // 壁の面（歩けるマス × 壁の方向）
  const faces = [];
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!walk(tx, ty)) continue;
    for (let d = 0; d < 4; d++) { const [dx, dz] = DIRS[d]; if (!wallCell(tx + dx, ty + dz)) continue;
      faces.push({ tx, ty, dx, dz, d, water: isWater(tx, ty), obj: objAt(tx, ty), fall: fallSet.has(`${tx},${ty}`), r: H(tx, ty, d * 17) }); }
  }
  const faceDist = (f, lx, y) => { const wx = X(f.tx) + f.dx * CELL / 2 + (f.dz ? lx : 0), wz = Z(f.ty) + f.dz * CELL / 2 + (f.dx ? lx : 0); return CELL / 2 - wallZ(wx, wz, lx, y, CELL); };
  const facePoint = (f, lx, inset, y) => { const dist = faceDist(f, lx, y) - inset; const sx = -f.dz, sz = f.dx;
    return new THREE.Vector3(X(f.tx) + f.dx * dist + sx * lx, y, Z(f.ty) + f.dz * dist + sz * lx); };
  const spaced = (list, n, minD) => { const out = []; for (const o of list.slice().sort((p, q) => p.r - q.r)) { if (out.length >= n) break; if (out.every((q) => Math.max(Math.abs(q.tx - o.tx), Math.abs(q.ty - o.ty)) >= minD)) out.push(o); } return out; };

  /* ===== 氷の材質（不透明。正面は奥の濃い青、縁は白く、内部に割れ筋） ===== */
  const iceMat = keep(frostMat({ color: 0x9ad8ec, rough: 0.12, glow: 0x5fd0f5, glowK: 0.22, rim: 0xc6f0ff, rimK: 0.45, deep: 0x22789c, vein: 0.32, env: 1.4 }), mats);
  const smallIce = new THREE.ConeGeometry(1, 1, 5, 1, true); smallIce.rotateX(Math.PI); smallIce.translate(0, -0.5, 0); withGlow(smallIce, (x, y) => THREE.MathUtils.clamp(-y, 0, 1));
  const ice = [keep(icicleGeoV2(0), geos), keep(icicleGeoV2(1), geos), keep(smallIce, geos)], mass = keep(iceMassGeo(), geos);
  const ICE = [[], [], []], MASS = [];
  const ICE_C = [0xe2f8ff, 0xc6efff, 0xb2e6fb, 0xd6f4ff];
  // つらら群：大1・中3・小多数を、壁に沿った1.6mほどの幅にまとめ、根元を氷の塊で天井へなじませる
  const cluster = (x, z, along, span, size, seedK, top) => {
    const ty0 = top ?? rootY(x, z, 0.1);
    const put = (off, len, rad, k) => { const px = x + along[0] * off, pz = z + along[1] * off; ICE[k >= 4 ? 2 : k % 2].push({ p: new THREE.Vector3(px, (top ?? rootY(px, pz, 0.1)) + 0.06, pz), s: [rad, len, rad], ry: rnd(seedK + k * 7) * 6.28, c: ICE_C[k % 4] }); };
    put(0, 1.5 * size + rnd(seedK) * 0.9 * size, (0.13 + rnd(seedK + 1) * 0.04) * size, 0);
    for (let k = 1; k <= 3; k++) put((rnd(seedK + k * 3) - 0.5) * span * 0.8, (0.6 + rnd(seedK + k * 5) * 0.6) * size, (0.07 + rnd(seedK + k) * 0.03) * size, k);
    const ns = 5 + Math.floor(rnd(seedK + 40) * 5);
    for (let k = 0; k < ns; k++) put((rnd(seedK + 50 + k) - 0.5) * span * 1.1, (0.14 + rnd(seedK + 60 + k) ** 2 * 0.4) * size, (0.03 + rnd(seedK + 70 + k) * 0.025) * size, k + 4);
    MASS.push({ p: new THREE.Vector3(x, ty0 + 0.22, z), s: [span * 0.3, 0.42 * size, span * 0.2], ry: Math.atan2(along[0], along[1]) + Math.PI / 2 });
  };
  // 壁の上の縁：低い周波数の雑音で「つららが連なる区間」を作り、全部の壁には付けない
  for (const f of faces) {
    if (atriumSet.has(`${f.tx},${f.ty}`)) continue;
    const run = 0.5 + 0.5 * Math.sin(f.tx * 0.83 + f.d * 1.7) * Math.sin(f.ty * 0.61 - f.d * 0.9);
    if (run < 0.58 && !f.fall) continue;
    const n = run > 0.85 ? 2 : 1;
    for (let i = 0; i < n; i++) { const lx = (n === 1 ? (H(f.tx, f.ty, f.d + 30) - 0.5) * 1.6 : (i ? 1 : -1) * 1.0); const p = facePoint(f, lx, 0.22, 0);
      cluster(p.x, p.z, [-f.dz, f.dx], 1.5, 0.8 + run * 0.6, f.tx * 31 + f.ty * 17 + f.d * 5 + i * 3); }
  }
  // 部屋の天井：たまに小さな群れ（中央は短い）
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!walk(tx, ty) || atriumSet.has(`${tx},${ty}`) || H(tx, ty, 2) > 0.08) continue;
    const x = X(tx) + (H(tx, ty, 3) - 0.5) * 2, z = Z(ty) + (H(tx, ty, 4) - 0.5) * 2; cluster(x, z, [1, 0], 1.0, 0.5, tx * 7 + ty * 13);
  }

  /* ===== 吹き抜けの縦穴（既存の箱の壁・横梁・光の筒の代わり）：岩の煙突、氷のふち、淡い光、舞う雪 ===== */
  if (atr && hooks.atrium) {
    const cx = atr.x, cz = atr.z, base = 6.4, HGT = 17;
    const rock = themeMats['Deep cavern rock'] || keep(frostMat({ color: 0x2f5d78, rough: 0.9 }), mats);
    const addColor = (geo, v = 0.78) => { geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(v), 3)); return geo; };
    // 筒：内側を表にする（x を反転して面の向きを裏返す）。半径と高さ方向に雑音で岩らしく
    const shaft = new THREE.CylinderGeometry(5.0, 5.7, HGT, 32, 16, true); shaft.translate(0, HGT / 2, 0);
    { const p = shaft.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ang = Math.atan2(z, x);
        const k = 1 + 0.09 * Math.sin(ang * 5 + y * 0.7) + 0.06 * Math.sin(ang * 13 - y * 1.3) + 0.04 * Math.sin(y * 2.9 + ang * 3); p.setXYZ(i, x * k, y, z * k); } }
    shaft.scale(-1, 1, 1); shaft.computeVertexNormals(); addColor(withGlow(shaft, 0), 0.7);
    const sm = new THREE.Mesh(keep(shaft, geos), rock); sm.position.set(cx, base, cz); root.add(sm);
    // 天井の四角い穴（12m角）と丸い筒のすき間をふさぐ板：外は四角、内は筒の口の丸
    const plate = new THREE.Shape(); plate.moveTo(-6.3, -6.3); plate.lineTo(6.3, -6.3); plate.lineTo(6.3, 6.3); plate.lineTo(-6.3, 6.3); plate.closePath();
    const hole = new THREE.Path(); for (let i = 0; i <= 40; i++) { const ang = i / 40 * Math.PI * 2, r = 5.5 * (1 + 0.06 * Math.sin(ang * 5)); i ? hole.lineTo(Math.cos(ang) * r, Math.sin(ang) * r) : hole.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); } plate.holes.push(hole);
    const pg = new THREE.ExtrudeGeometry(plate, { depth: 0.6, bevelEnabled: false, curveSegments: 6 }); pg.rotateX(Math.PI / 2); addColor(withGlow(pg, 0), 0.72);
    const pm = new THREE.Mesh(keep(pg, geos), rock); pm.position.set(cx, base + 0.6, cz); root.add(pm);
    // 口のふち：氷の塊とつららをぐるりと（中1・小多数の群れを10か所）
    for (let i = 0; i < 9; i++) { const ang = (i + (rnd(i * 5.3) - 0.5) * 0.7) / 9 * Math.PI * 2, r = 5.0 + rnd(i * 2.9) * 0.5; const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
      cluster(x, z, [-Math.sin(ang), Math.cos(ang)], 1.4 + rnd(i * 4.1) * 1.4, 0.45 + rnd(i * 3) ** 1.5 * 1.5, 4000 + i * 11, base + 0.15 + rnd(i * 7) * 0.3); }
    for (const hy of [4.5, 9.5]) for (let i = 0; i < 7; i++) { const ang = i / 7 * Math.PI * 2 + hy, r = 4.95; const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
      cluster(x, z, [-Math.sin(ang), Math.cos(ang)], 1.8, 0.9, 5000 + i * 7 + hy * 10, base + hy); }
    // 光：上から差す淡い柱と、穴の上の明るい空
    const beamG = new THREE.CylinderGeometry(2.2, 3.4, HGT + base, 24, 1, true); beamG.translate(0, (HGT + base) / 2, 0);
    const beam = new THREE.Mesh(keep(beamG, geos), keep(additive(`void main(){ float v=vUv.y; float side=pow(abs(dot(normalize(vN), normalize(cameraPosition-vW))),1.4);
        float streak=0.6+0.4*sin(vUv.x*31.0+uTime*0.2)*sin(vUv.x*11.0-uTime*0.13);
        float a=smoothstep(0.0,0.25,v)*(1.0-smoothstep(0.92,1.0,v))*side*streak*0.07*(1.0-fogK(length(cameraPosition-vW))*0.7);
        gl_FragColor=vec4(vec3(0.7,0.95,1.0)*a,1.0); }`, U(), { side: THREE.DoubleSide }), mats));
    beam.position.set(cx, 0, cz); beam.renderOrder = 4; root.add(beam);
    const sky = new THREE.Mesh(keep(new THREE.CircleGeometry(5.2, 32), geos), keep(new THREE.MeshBasicMaterial({ color: 0xcff4ff, fog: false }), mats));
    sky.rotation.x = Math.PI / 2; sky.position.set(cx, base + HGT - 0.2, cz); root.add(sky);
    // 縦穴の中を舞う雪（近くでは大きくならない）
    const sp = [], ss = []; for (let i = 0; i < 160 * Q; i++) { const ang = rnd(i * 2.1) * 6.28, r = Math.sqrt(rnd(i * 4.7)) * 4.2; sp.push(cx + Math.cos(ang) * r, base + HGT, cz + Math.sin(ang) * r); ss.push(rnd(i * 1.9)); }
    const sg = keep(new THREE.BufferGeometry(), geos); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('aSeed', new THREE.Float32BufferAttribute(ss, 1));
    const snow = new THREE.Points(sg, keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
        void main(){ vec3 p=position; float top=p.y; float k=fract(aSeed*7.13+uTime*(0.025+aSeed*0.03)); p.y=top-k*top; p.x+=sin(uTime*0.6+aSeed*40.0)*0.35*k; p.z+=cos(uTime*0.5+aSeed*31.0)*0.35*k;
          vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=min(4.0,(1.2+aSeed*1.8)*(110.0/max(-mv.z,0.5))); vA=smoothstep(0.0,0.1,k)*(1.0-smoothstep(0.9,1.0,k))*smoothstep(1.5,4.0,-mv.z); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=(1.0-smoothstep(0.1,0.5,d))*vA*0.7; gl_FragColor=vec4(vec3(0.9,0.98,1.0)*a,1.0); }` }), mats));
    snow.frustumCulled = false; root.add(snow);
    counts.atriumShaft = 1;
  }

  /* ===== 滝（既存の平らな帯の代わり）：3層の流れの筋、縁の白いハイライト、上は天井の口から、下は泡と飛沫 ===== */
  if (hooks.falls.length) {
    const fallMat = keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uTime; ${FOG_GLSL}\n${NOISE_GLSL}\nvarying vec2 vUv; varying vec3 vW;
        void main(){ float u=vUv.x, v=vUv.y, t=uTime;
          float s1=vn(vec2(u*16.0, v*2.2+t*1.5)), s2=vn(vec2(u*38.0+3.0, v*4.5+t*2.6)), s3=vn(vec2(u*6.0+9.0, v*1.1+t*0.9));
          float streak=pow(s1,2.2)*0.65+pow(s2,3.0)*0.7+s3*0.25;
          float side=min(u,1.0-u); float edge=smoothstep(0.0,0.1,side); float rimL=(1.0-smoothstep(0.02,0.14,side))*edge;
          vec3 col=mix(vec3(0.03,0.25,0.38), vec3(0.50,0.84,0.93), clamp(streak,0.0,1.0));
          col+=vec3(0.75,0.95,1.0)*rimL*0.55;
          float foam=(1.0-smoothstep(0.0,0.16,v))*(0.55+0.45*vn(vec2(u*24.0,t*3.0+v*9.0)));
          col=mix(col, vec3(0.92,0.99,1.0), foam);
          float lip=smoothstep(0.86,1.0,v); col=mix(col, vec3(0.85,0.97,1.0), lip*0.5);
          float a=edge*(0.5+0.45*clamp(streak,0.0,1.0))+foam*0.45; a*=1.0-smoothstep(0.97,1.0,v)*0.6;
          float d=length(cameraPosition-vW); col=mix(col,uFogC,fogK(d)*0.8);
          gl_FragColor=vec4(col,clamp(a,0.0,0.95)); }` }), mats);
    const foamMat = keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uTime; ${FOG_GLSL}\n${NOISE_GLSL}\nvarying vec2 vUv; varying vec3 vW;
        void main(){ vec2 q=vUv-0.5; float r=length(q)*2.0, ang=atan(q.y,q.x);
          float rings=vn(vec2(ang*5.0, r*7.0-uTime*1.4))*0.6+vn(vec2(ang*11.0+2.0, r*13.0-uTime*2.1))*0.4;
          float a=(1.0-smoothstep(0.35,1.0,r))*smoothstep(0.35,0.75,rings)*0.85;
          vec3 col=mix(vec3(0.6,0.88,0.95),vec3(0.95,1.0,1.0),rings); col=mix(col,uFogC,fogK(length(cameraPosition-vW))*0.8);
          gl_FragColor=vec4(col,a); }` }), mats);
    const sprayP = [], sprayS = [];
    for (const f of hooks.falls) {
      const fwd = [Math.sin(f.ry), Math.cos(f.ry)], side = [fwd[1], -fwd[0]], W = 2.5;
      const top = rootY(f.x + fwd[0] * 0.4, f.z + fwd[1] * 0.4, 0.1) + 0.05;
      const geo = new THREE.PlaneGeometry(1, 1, 12, 36); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i) + 0.5;   // v=1 上、0 下
        const spread = 1 + (1 - v) * 0.22, out = 0.28 + (1 - v) * (1 - v) * 0.55 + Math.sin(u * 7 + v * 3) * 0.04, wob = Math.sin(v * 9 + u * 4) * 0.05;
        const lx = u * W * spread + wob, y = v * top;
        p.setXYZ(i, f.x + side[0] * lx + fwd[0] * out, y, f.z + side[1] * lx + fwd[1] * out); }
      geo.computeVertexNormals();
      const fm = new THREE.Mesh(keep(geo, geos), fallMat); fm.renderOrder = 11; fm.name = 'frost_fall'; root.add(fm);
      // 手前に細い2枚目（流れの厚み）
      const g2 = geo.clone(); const p2 = g2.attributes.position; for (let i = 0; i < p2.count; i++) { p2.setX(i, p2.getX(i) + fwd[0] * 0.12); p2.setZ(i, p2.getZ(i) + fwd[1] * 0.12); }
      const f2 = new THREE.Mesh(keep(g2, geos), fallMat); f2.scale.set(1, 1, 1); f2.renderOrder = 12; root.add(f2);
      const foam = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.4, 3.4), geos), foamMat); foam.rotation.x = -Math.PI / 2; foam.position.set(f.x + fwd[0] * 1.0, 0.0, f.z + fwd[1] * 1.0); foam.renderOrder = 12; root.add(foam);
      for (let i = 0; i < 70 * Q; i++) { sprayP.push(f.x + fwd[0] * (0.7 + rnd(i * 2.3) * 0.7) + side[0] * (rnd(i * 3.1) - 0.5) * 2.6, 0.0, f.z + fwd[1] * (0.7 + rnd(i * 2.3) * 0.7) + side[1] * (rnd(i * 3.1) - 0.5) * 2.6); sprayS.push(rnd(i * 5.9)); }
      // 落ち口：張り出した岩の縁（水が出てくる所）と、その下の氷
      { const lipG = new THREE.CylinderGeometry(1.0, 1.25, 0.55, 9, 2); const lp = lipG.attributes.position; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i); lp.setXYZ(i, x * (1 + 0.18 * Math.sin(z * 4 + x * 3)), lp.getY(i) + 0.08 * Math.sin(x * 6), z); }
        lipG.scale(1.6, 1, 0.75); lipG.computeVertexNormals(); lipG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lipG.attributes.position.count * 3).fill(0.75), 3)); withGlow(lipG, 0);
        const lm = new THREE.Mesh(keep(lipG, geos), themeMats['Deep cavern rock'] || iceMat); lm.position.set(f.x + fwd[0] * 0.25, top - 0.15, f.z + fwd[1] * 0.25); lm.rotation.y = f.ry; root.add(lm); }
      // 滝の口の氷：大きめの群れを左右と上に
      const lip = [f.x + fwd[0] * 0.35, f.z + fwd[1] * 0.35];
      cluster(lip[0] + side[0] * 1.6, lip[1] + side[1] * 1.6, side, 1.4, 1.2, f.tx * 101 + 7, top - 0.1);
      cluster(lip[0] - side[0] * 1.6, lip[1] - side[1] * 1.6, side, 1.4, 1.1, f.tx * 101 + 19, top - 0.1);
    }
    if (sprayP.length) {
      const sg = keep(new THREE.BufferGeometry(), geos); sg.setAttribute('position', new THREE.Float32BufferAttribute(sprayP, 3)); sg.setAttribute('aSeed', new THREE.Float32BufferAttribute(sprayS, 1));
      const spray = new THREE.Points(sg, keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
          void main(){ vec3 p=position; float k=fract(aSeed*5.3+uTime*(0.5+aSeed*0.6)); p.y+=sin(k*3.14159)*(0.5+aSeed*0.9); p.x+=(aSeed-0.5)*k*0.6;
            vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=min(5.0,(1.5+aSeed*2.0)*(110.0/max(-mv.z,0.5))); vA=sin(k*3.14159)*smoothstep(1.5,4.0,-mv.z); }`,
        fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=(1.0-smoothstep(0.05,0.5,d))*vA*0.6; gl_FragColor=vec4(vec3(0.85,0.97,1.0)*a,1.0); }` }), mats));
      spray.frustumCulled = false; root.add(spray);
    }
    counts.falls = hooks.falls.length;
  }

  /* ===== 入口の氷柱（既存の積み木状の氷柱の代わり）：面の立った六角の氷柱と斜めの結晶、根元の氷 ===== */
  if (hooks.gates.length) {
    const colGeo = [keep(iceColumnGeo(3), geos), keep(iceColumnGeo(11), geos)];
    const cols = [[], []];
    hooks.gates.forEach((q, i) => {
      const gy = groundY(q.x, q.z) - 0.08;
      const sx = Math.sin(q.yaw), sz = Math.cos(q.yaw);   // 壁へ向かう向き（門柱の外側）
      const px = q.x + sx * 0.25, pz = q.z + sz * 0.25;
      cols[i % 2].push({ p: new THREE.Vector3(px, gy, pz), ry: q.yaw + i * 0.7, s: [0.66, 0.7 + rnd(i * 3) * 0.12, 0.66], c: 0xdaf2fa });
      cols[(i + 1) % 2].push({ p: new THREE.Vector3(px + sz * 0.55 + sx * 0.2, gy, pz - sx * 0.55 + sz * 0.2), ry: q.yaw + 2.1, s: [0.42, 0.38, 0.42], c: 0xc8ebf7 });
      cols[i % 2].push({ p: new THREE.Vector3(px - sz * 0.5 + sx * 0.3, gy, pz + sx * 0.5 + sz * 0.3), ry: q.yaw - 1.3, s: [0.32, 0.27, 0.32], c: 0xe2f6fc });
      MASS.push({ p: new THREE.Vector3(q.x + Math.sin(q.yaw) * 0.25, gy + 0.03, q.z + Math.cos(q.yaw) * 0.25), s: [1.0, 0.42, 0.85], rx: Math.PI, ry: q.yaw });   // 根元の氷（上下を返して地面に盛る）
      cluster(q.x, q.z, [Math.cos(q.yaw), Math.sin(q.yaw)], 1.6, 1.2, 7000 + i * 13);   // 真上の天井にもつらら
    });
    cols.forEach((list, k) => addInst(colGeo[k], iceMat, list, 'gate_columns', 60));
    counts.gates = hooks.gates.length;
  }

  /* ===== 水面：浅瀬のターコイズ → 深い青、揺れ、網目の光、縁の薄氷（V1 から継続） ===== */
  const wParts = [];
  const nearestDry = (wx, wz) => { const tx0 = Math.round(wx / CELL), ty0 = Math.round(wz / CELL); let best = 99;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const tx = tx0 + dx, ty = ty0 + dz; if (isWater(tx, ty)) continue;
      const cx = Math.max(Math.abs(wx - X(tx)) - CELL / 2, 0), cz = Math.max(Math.abs(wz - Z(ty)) - CELL / 2, 0); best = Math.min(best, Math.hypot(cx, cz)); }
    return best; };
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!isWater(tx, ty)) continue;
    const pg = new THREE.PlaneGeometry(CELL, CELL, 6, 6); pg.rotateX(-Math.PI / 2); pg.translate(X(tx), isHazard(tx, ty) ? -0.018 : -0.064, Z(ty));
    const p = pg.attributes.position, sh = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) sh[i] = THREE.MathUtils.clamp(nearestDry(p.getX(i), p.getZ(i)) / (isHazard(tx, ty) ? 2.2 : 1.7), 0, 1);
    pg.setAttribute('aShore', new THREE.BufferAttribute(sh, 1)); wParts.push(pg);
  }
  if (wParts.length) {
    const wg = keep(mergeGeometries(wParts, false), geos); wParts.forEach((x) => x.dispose());
    const wm = new THREE.Mesh(wg, keep(waterMaterial(U()), mats)); wm.name = 'frost_water'; wm.renderOrder = 10; root.add(wm); counts.waterCells = wParts.length;
  }

  /* ===== 草花の床：束カードを壁ぎわ・水ぎわは密に、既存の花畑のマスは床ごと埋める ===== */
  // 既存の花（b2:flora）の位置からマスごとの数を数え、花畑のマスを見つける
  const floraCount = new Map(); const mtx = new THREE.Matrix4(), v3 = new THREE.Vector3();
  themeRoot.traverse((o) => { if (!o.isInstancedMesh || !/flora/.test(o.parent?.name || o.name)) return; o.updateWorldMatrix(true, false);
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mtx); v3.setFromMatrixPosition(mtx).applyMatrix4(o.matrixWorld); const k = `${Math.round(v3.x / CELL)},${Math.round(v3.z / CELL)}`; floraCount.set(k, (floraCount.get(k) || 0) + 1); } });
  const meadow = (tx, ty) => (floraCount.get(`${tx},${ty}`) || 0) >= 5 && walk(tx, ty) && !isWater(tx, ty) && !objAt(tx, ty);
  const tufts = [];
  const TUFT_C = [0xcfe2e8, 0xb9d6de, 0xa9cad4, 0xd9eaef, 0xa2c2cc];
  const tuft = (x, z, sc, tile, seed) => tufts.push({ p: new THREE.Vector3(x, groundY(x, z) - 0.03, z), ry: rnd(seed) * 6.28, s: [sc * (0.85 + rnd(seed + 1) * 0.4), sc * (0.7 + rnd(seed + 2) * 0.55), sc], c: TUFT_C[Math.floor(rnd(seed + 3) * 5)], tile });
  for (const f of faces) {
    if (f.obj || atriumSet.has(`${f.tx},${f.ty}`)) continue;
    const seed = f.tx * 131 + f.ty * 17 + f.d * 7, dense = 0.6 + 0.4 * Math.sin(f.tx * 0.9 + f.ty * 0.7) * Math.sin(f.tx * 0.37 - f.ty * 0.53);
    const n = Math.round((5 + dense * 7) * Q);
    for (let i = 0; i < n; i++) {
      const lx = (rnd(seed + i * 5.1) - 0.5) * CELL * 0.98, inset = 0.05 + rnd(seed + i * 2.9) ** 1.8 * 0.6;
      const p = facePoint(f, lx, inset, 0); const r = rnd(seed + i * 3.7);
      tuft(p.x, p.z, 0.55 + (1 - inset) * 0.35, f.water ? (r < 0.5 ? 0 : 3) : (r < 0.38 ? 0 : r < 0.58 ? 1 : r < 0.78 ? 2 : 3), seed + i * 11);
    }
  }
  const meadowTiles = [];
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!meadow(tx, ty)) continue; meadowTiles.push([tx, ty]);
    const n = Math.round(34 * Q);
    for (let i = 0; i < n; i++) { const s = tx * 977 + ty * 131 + i * 7; const x = X(tx) + (rnd(s) - 0.5) * CELL, z = Z(ty) + (rnd(s + 1) - 0.5) * CELL;
      const r = rnd(s + 2); tuft(x, z, 0.5 + rnd(s + 3) * 0.3, r < 0.3 ? 0 : r < 0.62 ? 1 : r < 0.9 ? 2 : 3, s); }
  }
  // 水ぎわ（水のマスに接する歩ける床の縁）
  for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
    if (!walk(tx, ty) || isWater(tx, ty) || objAt(tx, ty)) continue;
    for (const [dx, dz] of DIRS) { if (!isWater(tx + dx, ty + dz)) continue;
      for (let i = 0; i < Math.round(8 * Q); i++) { const s = tx * 71 + ty * 37 + dx * 5 + dz * 3 + i * 13, lx = (rnd(s) - 0.5) * CELL, inset = rnd(s + 1) * 0.5;
        const x = X(tx) + dx * (CELL / 2 - inset) + (dz ? lx : 0), z = Z(ty) + dz * (CELL / 2 - inset) + (dx ? lx : 0); tuft(x, z, 0.55, rnd(s + 2) < 0.5 ? 0 : 3, s); } }
  }
  const atlas = keep(tuftAtlas(), texs);
  const tg = keep(tuftGeo(), geos);
  for (let k = 0; k < 4; k++) addInst(tg, keep(tuftMat(atlas, k), mats), tufts.filter((t) => t.tile === k), 'tufts', 34);
  // 絵柄（アトラスの4列）は材質ごとに固定し、区画の InstancedMesh は絵柄ごとに分ける
  // 花畑の地色（床を緑と霜の色でつなぐ）
  if (meadowTiles.length) {
    const gt = keep(groundTex(), texs); const parts = [];
    for (const [tx, ty] of meadowTiles) { const pg = new THREE.PlaneGeometry(CELL * 1.5, CELL * 1.5, 4, 4); pg.rotateX(-Math.PI / 2); const p = pg.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + X(tx), z = p.getZ(i) + Z(ty); p.setXYZ(i, x, groundY(x, z) + 0.025, z); } pg.rotateY(0); parts.push(pg); }
    const gg = keep(mergeGeometries(parts, false), geos); parts.forEach((x) => x.dispose());
    const gm = new THREE.Mesh(gg, keep(new THREE.MeshStandardMaterial({ map: gt, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3 }), mats)); gm.name = 'meadow_ground'; root.add(gm);
    counts.meadowTiles = meadowTiles.length;
  }
  // アクセントの氷晶の百合：3〜5輪の群れで、水ぎわと花畑に少しだけ
  const lilyMat = keep(frostMat({ color: 0x9fdcf0, rough: 0.3, glow: 0x8fe8ff, glowK: 0.4, rim: 0xc6f4ff, rimK: 0.45, side: THREE.DoubleSide }), mats);
  const lilies = []; const lilyG = keep(lilyGeo(), geos);
  const lilySpots = [...meadowTiles.filter(([tx, ty]) => H(tx, ty, 900) < 0.5).map(([tx, ty]) => [X(tx) + (H(tx, ty, 901) - 0.5) * 2.4, Z(ty) + (H(tx, ty, 902) - 0.5) * 2.4]),
    ...faces.filter((f) => f.water && H(f.tx, f.ty, f.d + 903) < 0.35).map((f) => { const p = facePoint(f, (H(f.tx, f.ty, 904) - 0.5) * 2, 0.4, 0); return [p.x, p.z]; })];
  lilySpots.slice(0, Math.round(40 * Q)).forEach(([x, z], j) => { const n = 3 + Math.floor(rnd(j * 3.3) * 3); for (let k = 0; k < n; k++) { const ang = k * 2.4 + j, r = 0.15 + rnd(j * 7 + k) * 0.3; const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r; lilies.push({ p: new THREE.Vector3(px, groundY(px, pz) - 0.01, pz), ry: rnd(j + k) * 6.28, s: 0.8 + rnd(j * 5 + k) * 0.5 }); } });
  addInst(lilyG, lilyMat, lilies, 'lilies', 34);

  /* ===== 蝋燭の壁龕（暖色の灯り）：数を絞り、両脇に壺とつららの群れを添える ===== */
  const nicheCand = faces.filter((f) => !f.obj && !f.water && !f.fall && !objAt(f.tx + f.dx, f.ty + f.dz) && !atriumSet.has(`${f.tx},${f.ty}`));
  const niches = [];   // V2レビュー：氷の壁から浮く単独の暖色の祠になるため置かない（形は残し、使うなら左右対で）
  void nicheCand;
  const ng = nicheGeo(); [ng.frame, ng.back, ng.shelf].forEach((x) => { keep(x, geos); x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 3).fill(0.82), 3)); });
  const stoneMat = themeMats['Wet slate stone'] || themeMats['Deep cavern rock'] || keep(frostMat({ color: 0x4f6a7c, rough: 0.85 }), mats);
  const backMat = keep(frostMat({ color: 0x2a2624, rough: 0.95, glow: 0xff8a40, glowK: 0.22 }), mats);
  const candle = keep(candleGeo(), geos);
  const waxMat = keep(frostMat({ color: 0xb8a48a, rough: 0.55, glow: 0xff9a4a, glowK: 0.9 }), mats);
  const nItems = [], candles = [], flames = [];
  for (const f of niches) {
    const yaw = Math.atan2(-f.dx, -f.dz);
    const base = facePoint(f, 0, 0.02, 1.2); const gy = groundY(base.x, base.z) - 0.05;
    let front = 99; for (const ly of [0.6, 1.2, 1.8]) for (const lx of [-0.5, 0, 0.5]) front = Math.min(front, faceDist(f, lx, ly));
    const fd = Math.min(front - 0.06, CELL / 2 - 0.02); const p = new THREE.Vector3(X(f.tx) + f.dx * fd, gy, Z(f.ty) + f.dz * fd);
    nItems.push({ p, ry: yaw, s: 1 });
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
    const top = facePoint(f, 0, 0.3, 0); cluster(top.x, top.z, [-f.dz, f.dx], 1.4, 0.9, f.tx * 53 + f.ty * 29);
  }
  addInst(ng.frame, stoneMat, nItems, 'niche_frame'); addInst(ng.back, backMat, nItems, 'niche_back'); addInst(ng.shelf, stoneMat, nItems, 'niche_shelf');
  addInst(candle, waxMat, candles, 'candles');
  if (flames.length) {
    const fg = keep(new THREE.PlaneGeometry(0.07, 0.15), geos); fg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(flames.map((f) => f.seed)), 1));
    const flameMat = keep(new THREE.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime; varying vec2 vUv;
        void main(){ vUv=uv; vec4 c=viewMatrix*modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);
          float fl=1.0+0.14*sin(uTime*13.0+aSeed*40.0)+0.08*sin(uTime*23.0+aSeed*17.0);
          vec2 off=position.xy*vec2(1.0,fl); off.x+=sin(uTime*7.0+aSeed*9.0)*0.008*(position.y+0.075)*12.0; c.xy+=off; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vUv; void main(){ vec2 q=vUv-vec2(0.5,0.28); q.x*=2.3; q.y*=q.y>0.0?1.05:2.2; float d=length(q);
          float core=1.0-smoothstep(0.0,0.22,d), body=1.0-smoothstep(0.1,0.5,d); gl_FragColor=vec4(vec3(1.0,0.55,0.18)*body*1.4+vec3(1.0,0.92,0.7)*core*2.2,1.0); }` }), mats);
    const fm = new THREE.InstancedMesh(fg, flameMat, flames.length); const o = new THREE.Object3D();
    flames.forEach((f, i) => { o.position.copy(f.p); o.updateMatrix(); fm.setMatrixAt(i, o.matrix); }); fm.frustumCulled = false; root.add(fm); counts.flames = flames.length;
  }
  const ug = urnGeo(); keep(ug.body, geos); keep(ug.cap, geos);
  const urnMat = keep(frostMat({ color: 0x4f6f86, rough: 0.6, rim: 0xbfefff, rimK: 0.5 }), mats);
  const snowMat = keep(frostMat({ color: 0x8fb4c8, rough: 0.9, rim: 0xcff2ff, rimK: 0.25 }), mats);
  const urns = [];
  for (const f of niches) for (const sd of [-1, 1]) { if (H(f.tx, f.ty, 900 + sd) < 0.35) continue; const p = facePoint(f, sd * 1.05, 0.35, 0); p.y = groundY(p.x, p.z) - 0.02; urns.push({ p, ry: H(f.tx, f.ty, 902 + sd) * 6, s: 0.8 + H(f.tx, f.ty, 903 + sd) * 0.5 }); }
  addInst(ug.body, urnMat, urns, 'urns'); addInst(ug.cap, snowMat, urns, 'urn_snow');
  counts.niches = niches.length;

  // 最後に、集めたつららと氷の塊を区画ごとに描く
  addInst(ice[0], iceMat, ICE[0], 'icicles', 50); addInst(ice[1], iceMat, ICE[1], 'icicles', 50); addInst(ice[2], iceMat, ICE[2], 'icicles_small', 30); addInst(mass, iceMat, MASS, 'ice_mass', 50);

  root.traverse((o) => { if (o.isMesh || o.isPoints) { o.castShadow = false; o.receiveShadow = false; } });
  const buildMs = Math.round(performance.now() - t0);
  let tris = 0; root.traverse((o) => { if (o.geometry) tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.count || 1); });

  return {
    update(seconds, camPos) {
      time.value = seconds;
      if (g.scene?.fog) { fogC.value.copy(g.scene.fog.color); fogD.value = g.scene.fog.density ?? 0.03; }
      if (camPos) for (const c of chunks) { const d = Math.hypot(c.x - camPos.x, c.z - camPos.z); c.m.visible = d < c.max; }
    },
    info: () => ({ version: 2, counts, buildMs, tris: Math.round(tris), chunks: chunks.length, lights: lightsAdded.length, mapUnchanged: true, envUnchanged: true,
      replaced: { falls: hooks.falls.length, gates: hooks.gates.length, atrium: !!hooks.atrium }, niches: niches.map((f) => [f.tx, f.ty, f.d]) }),
    dispose() {
      root.parent?.remove(root);
      for (const x of geos) x.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose();
      root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      for (const e of lightsAdded) { e.off = true; const i = g.lights.indexOf(e); if (i >= 0) g.lights.splice(i, 1); }
    },
  };
}

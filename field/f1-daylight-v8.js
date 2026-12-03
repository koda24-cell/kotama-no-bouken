/* First-stratum daylight V8 (review flag only).
   Sky through roof wells, sun shafts and floor light pools, canopy leaves and vines
   at the well rims, sunlit flowers and drifting pollen. Procedural canvas textures;
   no new GLB, no map/object/save changes. Fixed light count, instanced cards. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { firstLayerTransition } from './f1-transition-v7.js';

const ENV = [
  { background: 0xa8cbe6, fog: { color: 0xadc6d2, density: .014 }, hemi: { sky: 0xcfe6ff, ground: 0x6f8752, high: 1.7, low: 2.0 }, exposure: 1.45, fill: { color: 0xe6eef4, intensity: .24 }, far: 48 },
  { background: 0x9fc2dc, fog: { color: 0xa0bccb, density: .018 }, hemi: { sky: 0xc8e0f7, ground: 0x687d4c, high: 1.65, low: 1.95 }, exposure: 1.44, fill: { color: 0xe2eaf0, intensity: .23 }, far: 48 },
  { background: 0x93b6cf, fog: { color: 0x93b0bd, density: .026 }, hemi: { sky: 0xbcd6ea, ground: 0x627348, high: 1.6, low: 1.9 }, exposure: 1.44, fill: { color: 0xdfe6ea, intensity: .22 }, far: 40 },
];
export function daylightEnvV8(floor) { return { ...ENV[Math.max(0, Math.min(2, floor))], daylight: true }; }

const SUN = new THREE.Vector3(.35, .85, .4).normalize();
const hash = (x, z, s = 0) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s + 1, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/* Spaced roof wells over walkable tiles: 1F generous, 2F fewer, 3F keeps its own three. */
export function chooseSkyOpeningsV8(area, walkTiles, objects = []) {
  if (area.f >= 2) return [];
  const rate = area.f === 0 ? .17 : .1;
  const stairs = new Set(objects.filter(o => o.kind === 'stairs').map(o => o.tx + ',' + o.ty));
  const picked = [], near = (x, z) => picked.some(([px, pz]) => Math.max(Math.abs(px - x), Math.abs(pz - z)) <= 1);
  const ranked = walkTiles.map(([x, z]) => ({ x, z, h: hash(x, z, area.f + 3) })).sort((a, b) => a.h - b.h);
  for (const { x, z, h } of ranked) {
    if (h > rate && picked.length >= 3) break;
    if (stairs.has(x + ',' + z) || near(x, z)) continue;
    picked.push([x, z]);
  }
  return picked;
}

/* Wall faces opened as stone arcades onto a small sky-lit forest niche. The niche cell must be a
   plain wall surrounded by walls (no other corridor behind it); 2F uses only the native-stone half. */
export function chooseWallWindowsV8(area, walkTiles, plainWall, objects = []) {
  if (area.f >= 2) return [];
  const target = area.f === 0 ? 9 : 4, walk = new Set(walkTiles.map(t => t.join(',')));
  const busy = new Set(objects.map(o => o.tx + ',' + o.ty));
  const transition = area.f === 1 ? firstLayerTransition(area, walkTiles) : null;
  const picked = [], usedCells = new Set();
  const candidates = [];
  for (const [x, z] of walkTiles) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const wx = x + dx, wz = z + dz;
    if (!plainWall(wx, wz) || busy.has(wx + ',' + wz) || busy.has(x + ',' + z)) continue;
    const deep = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([ex, ez]) => (wx + ex === x && wz + ez === z) || (plainWall(wx + ex, wz + ez) && !walk.has((wx + ex) + ',' + (wz + ez))));
    if (!deep || (transition && transition.progress(x, z) > .45)) continue;
    candidates.push({ tile: [x, z], dir: [dx, dz], cell: [wx, wz], h: hash(x * 3 + dx, z * 3 + dz, 77) });
  }
  candidates.sort((a, b) => a.h - b.h);
  for (const c of candidates) {
    if (picked.length >= target) break;
    if (usedCells.has(c.cell.join(',')) || picked.some(p => Math.abs(p.tile[0] - c.tile[0]) + Math.abs(p.tile[1] - c.tile[1]) < 5)) continue;
    picked.push(c); usedCells.add(c.cell.join(','));
  }
  return picked;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function leafTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const greens = ['#3f6e2a', '#4f8233', '#5f9a3c', '#77b24a', '#8fc65a', '#a8d46b'];
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const y = Math.pow(r(), 1.7) * h * .92, x = r() * w, len = 18 + r() * 22;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2 + (r() - .5) * 1.6);
      ctx.fillStyle = greens[Math.floor(r() * greens.length)];
      ctx.beginPath(); ctx.ellipse(0, 0, len, len * .42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,50,20,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.restore();
    }
  });
}
function vineTexture() {
  return canvasTexture(64, 512, (ctx, w, h) => {
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    ctx.strokeStyle = '#4a5f2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 0);
    for (let y = 0; y <= h; y += 16) ctx.lineTo(w / 2 + Math.sin(y * .045) * 7, y);
    ctx.stroke();
    for (let y = 8; y < h - 6; y += 13) {
      const x = w / 2 + Math.sin(y * .045) * 7, side = (y / 13) % 2 ? 1 : -1, len = 9 + r() * 6;
      ctx.save(); ctx.translate(x + side * len * .8, y); ctx.rotate(side * (.5 + r() * .5));
      ctx.fillStyle = ['#5f9a3c', '#77b24a', '#4f8233'][Math.floor(r() * 3)];
      ctx.beginPath(); ctx.ellipse(0, 0, len, len * .45, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  });
}
function flowerTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const petals = ['#fffaf0', '#fff3b8', '#f8e1ec', '#e9f2ff'];
    for (let i = 0; i < 9; i++) {
      const x = 14 + r() * (w - 28), top = 30 + r() * 60;
      ctx.strokeStyle = '#4e7a2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, h); ctx.quadraticCurveTo(x + (r() - .5) * 14, (h + top) / 2, x, top); ctx.stroke();
      ctx.fillStyle = '#6a9a3a'; ctx.beginPath(); ctx.ellipse(x + 5, (h + top) / 2, 6, 2.5, .6, 0, Math.PI * 2); ctx.fill();
      const c = petals[Math.floor(r() * petals.length)], size = 4 + r() * 3;
      for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * size, top + Math.sin(a) * size, size, size * .6, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(x, top, size * .55, 0, Math.PI * 2); ctx.fill();
    }
  });
}
function flowerTextureB() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    let s = 23; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 14; i++) {
      const x = 8 + r() * (w - 16), top = 40 + r() * 70;
      ctx.strokeStyle = '#4c7a33'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + (r() - .5) * 10, top); ctx.stroke();
      const c = ['#7f9bea', '#a98fe0', '#c9b6f2', '#ffffff', '#ffd27a'][Math.floor(r() * 5)];
      for (let p = 0; p < 4; p++) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + (r() - .5) * 8, top - p * 4, 3.2, 0, Math.PI * 2); ctx.fill(); }
    }
  });
}
function barkTexture() {
  return canvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5b5040'; ctx.fillRect(0, 0, w, h);
    let s = 31; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const x = r() * w; ctx.strokeStyle = r() < .5 ? 'rgba(40,32,24,.55)' : 'rgba(140,128,104,.35)'; ctx.lineWidth = 1 + r() * 3; ctx.beginPath(); ctx.moveTo(x, 0); for (let y = 0; y <= h; y += 32) ctx.lineTo(x + Math.sin(y * .05 + i) * 3, y); ctx.stroke(); }
    for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(96,130,60,' + (.25 + r() * .4) + ')'; ctx.beginPath(); ctx.ellipse(r() * w, h * (.55 + r() * .45), 6 + r() * 14, 4 + r() * 10, 0, 0, Math.PI * 2); ctx.fill(); }
  });
}
function forestBackdropTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9cc6e8'); sky.addColorStop(.55, '#bcd6d8'); sky.addColorStop(1, '#6f8f5a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const [shade, count, width] of [['#8fa9a6', 14, 10], ['#5f7c58', 10, 18], ['#3d5236', 7, 28]]) {
      for (let i = 0; i < count; i++) { const x = r() * w; ctx.fillStyle = shade; ctx.fillRect(x, h * .1, width * (.6 + r() * .6), h); }
      for (let i = 0; i < count * 6; i++) { ctx.fillStyle = shade; ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(r() * w, h * (.05 + r() * .45), 30 + r() * 40, 20 + r() * 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    }
    for (let i = 0; i < 160; i++) { ctx.fillStyle = ['#4f7f34', '#6a9a42', '#7fb050'][Math.floor(r() * 3)]; ctx.beginPath(); ctx.ellipse(r() * w, h * (.72 + r() * .28), 10 + r() * 18, 6 + r() * 10, r() * 3, 0, Math.PI * 2); ctx.fill(); }
  });
}
function poolTexture() {
  const t = canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 8 + r() * 20; const d = ctx.createRadialGradient(x, y, 1, x, y, rad); d.addColorStop(0, 'rgba(0,0,0,.75)'); d.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = d; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  });
  t.colorSpace = THREE.NoColorSpace; return t;
}

function skyDome(time) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { time, sun: { value: SUN } },
    vertexShader: 'varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec3 vDir;uniform float time;uniform vec3 sun;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(vDir);float y=clamp(d.y,0.0,1.0);
 vec3 c=mix(vec3(.55,.72,.86),vec3(.10,.30,.74),pow(y,.6));
 vec2 uv=d.xz/(d.y+.3)*1.4+vec2(time*.006,time*.003);
 float cl=n(uv)*.55+n(uv*2.3)*.3+n(uv*5.1)*.15;cl=smoothstep(.52,.82,cl)*smoothstep(.08,.4,y);
 c=mix(c,vec3(1.0,.99,.97),cl*.8);
 float s=max(dot(d,sun),0.0);c+=vec3(1.0,.93,.76)*(pow(s,80.0)*1.4+pow(s,5.0)*.12);
 c=mix(vec3(.05,.07,.04),c,smoothstep(-.02,.08,d.y));
 gl_FragColor=vec4(c,1.0);
 #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.name = 'f1-v8:sky-dome'; mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

function shaftMaterial(time) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { time },
    vertexShader: `varying vec3 vN;varying vec3 vW;varying float vH;
void main(){mat4 m=modelMatrix*instanceMatrix;vec4 w=m*vec4(position,1.0);vW=w.xyz;vN=normalize(mat3(m)*normal);vH=uv.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vN;varying vec3 vW;varying float vH;uniform float time;
void main(){vec3 v=normalize(cameraPosition-vW);float edge=pow(abs(dot(normalize(vN),v)),1.8);
 float streak=.62+.38*sin(vW.x*3.1+vW.z*2.3+time*.35)*sin(vW.x*1.3-vW.z*3.7-time*.22);
 float a=edge*streak*(.18+.82*vH)*smoothstep(0.0,.3,vH)*(1.0-smoothstep(.93,1.0,vH))*.17;
 gl_FragColor=vec4(vec3(1.0,.97,.86),a);}` });
}

function motesMaterial(time, size) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { time, size: { value: size } },
    vertexShader: `attribute float seed;uniform float time;uniform float size;varying float vA;
void main(){vec3 p=position;float t=time*.25+seed*6.283;
 p.x+=sin(t+seed*13.0)*.35;p.z+=cos(t*.8+seed*7.0)*.35;p.y+=mod(time*.08+seed*4.0,4.2)-2.1;
 vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=size*(.6+.4*seed)/max(1.0,-mv.z);
 vA=.55+.45*sin(t*2.0+seed*31.0);}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(1.0,.96,.82),(1.0-d*2.0)*vA*.75);}` });
}

/* openings: [[tx,tz]] roof wells (1F/2F); for 3F the existing sacred-layout wells are read. */
export async function buildFirstLayerDaylightV8({ world, area, openings, walkTiles, windows = [], camera, phone = false }) {
  let wells = openings, wellRadius = 1.5, shafts = true;
  if (area.f >= 2) {
    const r = await fetch(new URL('../assets/3d/dungeons/b1_sacred_forest_candidates/scene/game-layout-v6.json', import.meta.url));
    if (!r.ok) throw Error('F3 layout unavailable for daylight');
    wells = (await r.json()).closedRuinsV3?.roof?.openings || []; wellRadius = 1.0; shafts = false; // V5 sun shafts already exist on 3F
  }
  const root = new THREE.Group(); root.name = 'f1-v8:daylight';
  const time = { value: 0 }, owned = [], walk = new Set(walkTiles.map(t => t.join(',')));
  const own = x => { owned.push(x); return x; };
  const counts = { wells: wells.length, shafts: 0, pools: 0, canopyCards: 0, vines: 0, flowers: 0, motes: 0, pointLights: 0, windows: windows.length, trees: 0, roots: 0, ivy: 0, bushes: 0, wallFlowers: 0 };
  const dummy = new THREE.Object3D();
  const objects0 = new Set((area.objects || []).filter(o => o.kind === 'stairs').map(o => o.tx + ',' + o.ty));
  const cardGeo0 = own(new THREE.PlaneGeometry(1, 1));
  const root_add = m => root.add(m);
  function instanced(geometry, material, rows, name) {
    if (!rows.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
    rows.forEach((r, i) => { dummy.position.set(...r.p); dummy.rotation.set(r.rx || 0, r.ry || 0, r.rz || 0); dummy.scale.set(...(r.s || [1, 1, 1])); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
    mesh.computeBoundingBox(); mesh.computeBoundingSphere(); mesh.name = name; root.add(mesh); return mesh;
  }

  const dome = skyDome(time); own(dome.geometry); own(dome.material); root.add(dome);

  const leafTex = own(leafTexture()), vineTex = own(vineTexture()), flowerTex = own(flowerTexture()), poolTex = own(poolTexture());
  const cardMaterial = map => own(new THREE.MeshStandardMaterial({ map, alphaTest: .45, side: THREE.DoubleSide, roughness: .85, metalness: 0 }));
  const leafMat = cardMaterial(leafTex), vineMat = cardMaterial(vineTex), flowerMat = cardMaterial(flowerTex);
  flowerMat.emissive = new THREE.Color(0x2a2618);
  const flowerTexB = own(flowerTextureB()), barkTex = own(barkTexture()), backTex = own(forestBackdropTexture());
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;
  const flowerMatB = cardMaterial(flowerTexB); flowerMatB.emissive = new THREE.Color(0x1c1a26);
  const barkMat = own(new THREE.MeshStandardMaterial({ map: barkTex, roughness: .95, metalness: 0 }));
  const backMat = own(new THREE.MeshBasicMaterial({ map: backTex, fog: false }));
  const groundMat = own(new THREE.MeshStandardMaterial({ color: 0x55703a, roughness: 1 }));
  let stoneMat = null;
  for (const wall of world.children) {
    if (stoneMat || !wall.userData?.firstStratumNativeWall) continue;
    wall.traverse(o => { if (!stoneMat && o.isMesh) stoneMat = Array.isArray(o.material) ? o.material[0] : o.material; });
  }
  stoneMat ||= own(new THREE.MeshStandardMaterial({ color: 0x7d8576, roughness: .95 }));

  const shaftRows = [], poolRows = [], leafRows = [], vineRows = [], flowerRows = [], motePos = [], moteSeed = [];
  const lean = new THREE.Vector3(SUN.x, 0, SUN.z).multiplyScalar(.55);
  const leafPerWell = phone ? 6 : 11, motesPerWell = phone ? 14 : 36;
  for (const [tx, tz] of wells) {
    const x = tx * 4, z = tz * 4, k = hash(tx, tz, 9);
    if (shafts) {
      shaftRows.push({ p: [x + lean.x * .5, 2.4, z + lean.z * .5], rx: -lean.z * .12, rz: lean.x * .12 });
      counts.shafts++;
    }
    poolRows.push({ p: [x + lean.x, .035, z + lean.z], rx: -Math.PI / 2, rz: k * 6.28, s: [1 + k * .25, 1 + k * .25, 1] }); counts.pools++;
    for (let i = 0; i < leafPerWell; i++) {
      const a = (i / leafPerWell) * Math.PI * 2 + k * 3, rad = wellRadius * (1.02 + hash(tx, tz, i) * .12), drop = .55 + hash(tz, tx, i) * .6;
      leafRows.push({ p: [x + Math.cos(a) * rad, 4.8 - drop / 2, z + Math.sin(a) * rad], ry: -a + Math.PI / 2 + (hash(tx, i, 3) - .5) * .5, s: [.95, drop, 1] });
    }
    counts.canopyCards += leafPerWell;
    for (let i = 0; i < (phone ? 5 : 10); i++) {
      const a = (i / (phone ? 5 : 10)) * Math.PI * 2 + k * 5, rad = wellRadius + .25 + hash(tx, tz, i + 80) * .35;
      leafRows.push({ p: [x + Math.cos(a) * rad, 4.74 - hash(tz, tx, i + 81) * .05, z + Math.sin(a) * rad], rx: Math.PI / 2, rz: a, s: [1.2, .95, 1] });
      counts.canopyCards++;
    }
    for (let i = 0; i < (phone ? 2 : 4); i++) {
      const a = k * 6.28 + i * 1.7, rad = wellRadius * 1.05, len = 1.2 + hash(tx, tz, i + 20) * 1.0; // bottom stays above ~2.6 m
      vineRows.push({ p: [x + Math.cos(a) * rad, 4.8 - len / 2, z + Math.sin(a) * rad], ry: -a, s: [.16, len, 1] }); counts.vines++;
    }
    // Sunlit flowers along walls of the lit tile; the central 1.8 m lane stays clear.
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !walk.has((tx + dx) + ',' + (tz + dz)));
    const spots = sides.length ? sides.flatMap(([dx, dz]) => [-.9, 0, .9].map(t => [dx * 1.55 + dz * t, dz * 1.55 - dx * t])) : [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]];
    spots.slice(0, phone ? 3 : 8).forEach(([ox, oz], i) => {
      const s = .75 + hash(tx, tz, i + 40) * .4;
      for (const ry of [0, Math.PI / 2]) flowerRows.push({ p: [x + ox, .22 * s, z + oz], ry: ry + hash(tz, tx, i) * 3, s: [.55 * s, .45 * s, 1] });
      counts.flowers++;
    });
    for (let i = 0; i < motesPerWell; i++) {
      const a = hash(tx, tz, i + 60) * 6.28, rr = Math.sqrt(hash(tz, tx, i + 61)) * wellRadius * 1.1;
      motePos.push(x + Math.cos(a) * rr + lean.x * .5, 2.3, z + Math.sin(a) * rr + lean.z * .5); moteSeed.push(hash(i, tx + tz, 62));
    }
  }
  // ---- Forest: trees with roots, ivy, bushes and flowers through ordinary corridors ----
  const isWalk = (x, z) => walk.has(x + ',' + z), wellSet = new Set(wells.map(w => w.join(',')));
  const treeGeos = [], bushRows = [], flowerRowsB = [];
  const ivyRows = [];
  function trunk(cx, cz, radius, height, seed) {
    const g = new THREE.CylinderGeometry(radius * .72, radius, height, 12, 8, true);
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const t = (v.y + height / 2) / height, a = Math.atan2(v.z, v.x); const bulge = 1 + .14 * Math.sin(a * 3 + seed) * (1 - t) + .06 * Math.sin(a * 7 + t * 9 + seed); v.x *= bulge; v.z *= bulge; v.x += Math.sin(t * 2.2 + seed) * .12 * t; pos.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); g.translate(cx, height / 2, cz);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * height / 2);
    treeGeos.push(g);
  }
  function addRoot(points, radius) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    treeGeos.push(new THREE.TubeGeometry(curve, 16, radius, 6, false)); counts.roots++;
  }
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const treeRate = area.f === 0 ? .2 : area.f === 1 ? .12 : .07;
  for (const [x, z] of walkTiles) {
    const seed = hash(x, z, 101), stair = objects0.has(x + ',' + z);
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !isWalk(x + dx, z + dz));
    // Corner trees where two walls meet; trunks and roots stay outside the central 1.8 m lane.
    const corner = corners.find(([dx, dz]) => !isWalk(x + dx, z) && !isWalk(x, z + dz));
    if (corner && !stair && !wellSet.has(x + ',' + z) && seed < treeRate && area.f < 2) {
      const [dx, dz] = corner, cx = x * 4 + dx * 1.5, cz = z * 4 + dz * 1.5, r = .42 + hash(z, x, 102) * .16;
      trunk(cx, cz, r, 5.4, seed * 20); counts.trees++;
      addRoot([[cx, .25, cz], [cx - dx * .4, .12, cz + dz * .1], [cx - dx * 1.4, .06, z * 4 + dz * 1.82], [cx - dx * 2.6, .03, z * 4 + dz * 1.9]], .11);
      addRoot([[cx, .25, cz], [cx + dx * .1, .12, cz - dz * .4], [x * 4 + dx * 1.82, .06, cz - dz * 1.4], [x * 4 + dx * 1.9, .03, cz - dz * 2.5]], .1);
      addRoot([[cx + dx * .25, .4, cz], [x * 4 + dx * 1.88, 1.2, cz - dz * .3], [x * 4 + dx * 1.9, 2.4, cz - dz * .9], [x * 4 + dx * 1.9, 3.3, cz - dz * .6]], .07);
    }
    if (stair) continue;
    // Ivy hanging on walls, bushes and flowers at the wall base (offsets >= 1.45 m from the lane centre).
    for (const [dx, dz] of sides) {
      const h = hash(x * 5 + dx, z * 5 + dz, 103);
      if (h < (area.f === 0 ? .42 : area.f === 1 ? .3 : .16)) {
        const len = 1.4 + hash(x, z * 7 + dx, 104) * 2.2, w = 1.4 + hash(z, x * 7 + dz, 105) * 1.6, t = (hash(x + dz, z + dx, 106) - .5) * 1.2;
        ivyRows.push({ p: [x * 4 + dx * 1.84 + dz * t, 4 - len / 2, z * 4 + dz * 1.84 - dx * t], ry: Math.atan2(dx, dz), s: [w, len, 1] }); counts.ivy++;
      }
      const nb = area.f === 0 ? 3 : area.f === 1 ? 2 : 1;
      for (let i = 0; i < nb; i++) {
        const t = (i - (nb - 1) / 2) * 1.1 + (hash(x, z, 107 + i) - .5) * .4, k = hash(z, x, 110 + i);
        if (k < .55) { const sc = .6 + k * .7; for (const ry of [0, Math.PI / 2]) bushRows.push({ p: [x * 4 + dx * 1.62 + dz * t, 0, z * 4 + dz * 1.62 - dx * t], ry: ry + k * 4, s: [.9 * sc, .7 * sc, 1] }); counts.bushes++; }
        else if (k < (area.f === 0 ? .9 : .8)) { const sc = .7 + k * .4; const rows = k < .72 ? flowerRows : flowerRowsB; for (const ry of [0, Math.PI / 2]) rows.push({ p: [x * 4 + dx * 1.5 + dz * t, .2 * sc, z * 4 + dz * 1.5 - dx * t], ry: ry + k * 5, s: [.5 * sc, .42 * sc, 1] }); counts.wallFlowers++; }
      }
    }
  }
  // Arcade windows onto sky-lit forest niches (the niche is an unused solid wall cell).
  const frameGeos = [], backRows = [], groundRows = [];
  for (const wdw of windows) {
    const [tx, tz] = wdw.tile, [dx, dz] = wdw.dir, fx = tx * 4 + dx * 2, fz = tz * 4 + dz * 2, ry = Math.atan2(dx, dz), side = [dz, -dx];
    const box = (w, h, d, ox, oy, oz) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(fx + side[0] * ox + dx * oz, oy, fz + side[1] * ox + dz * oz); frameGeos.push(g); };
    box(4.1, .85, .55, 0, .425, 0);                       // low parapet
    box(.55, 4.0, .65, -1.78, 2.0, 0); box(.55, 4.0, .65, 1.78, 2.0, 0); // piers
    box(4.1, .75, .65, 0, 3.62, 0);                       // lintel
    box(4.1, 1.1, .7, 0, 4.55, .05);                      // upper wall up to the roof
    const col = new THREE.CylinderGeometry(.17, .21, 2.4, 12); col.translate(fx, .85 + 1.2, fz); frameGeos.push(col);
    const cx = (tx + dx) * 4, cz = (tz + dz) * 4;
    groundRows.push({ p: [cx, .01, cz], rx: -Math.PI / 2 });
    for (const [bx, bz] of [[dx, dz], [dz, -dx], [-dz, dx]]) backRows.push({ p: [cx + bx * 1.98, 3.0, cz + bz * 1.98], ry: Math.atan2(-bx, -bz), s: [4.1, 6.4, 1] });
    trunk(cx + dx * .8 + side[0] * 1.0, cz + dz * .8 + side[1] * 1.0, .55, 6.4, tx + tz); counts.trees++;
    trunk(cx + dx * 1.2 - side[0] * 1.3, cz + dz * 1.2 - side[1] * 1.3, .38, 6.4, tx - tz); counts.trees++;
    for (let i = 0; i < 14; i++) { const ox = (hash(tx, tz, 120 + i) - .5) * 3.4, oz = (hash(tz, tx, 140 + i) - .3) * 3.2, k = hash(i, tx + tz, 160); const px = cx + side[0] * ox + dx * oz, pz = cz + side[1] * ox + dz * oz;
      if (k < .5) { for (const r of [0, Math.PI / 2]) bushRows.push({ p: [px, 0, pz], ry: r + k * 6, s: [1.3, 1.0 + k, 1] }); counts.bushes++; }
      else { for (const r of [0, Math.PI / 2]) (k < .75 ? flowerRows : flowerRowsB).push({ p: [px, .25, pz], ry: r + k * 6, s: [.6, .5, 1] }); counts.wallFlowers++; } }
    for (let i = 0; i < (phone ? 6 : 12); i++) { const a = i / 12 * Math.PI * 2; leafRows.push({ p: [cx + Math.cos(a) * 1.4, 4.6 + hash(i, tx, 170) * .6, cz + Math.sin(a) * 1.4], ry: -a, s: [1.6, 1.4, 1] }); counts.canopyCards++; }
    for (let i = 0; i < motesPerWell; i++) { motePos.push(cx + (hash(tx, i, 180) - .5) * 3, 2.2, cz + (hash(i, tz, 181) - .5) * 3); moteSeed.push(hash(i, tx, 182)); }
  }
  if (treeGeos.length) { const merged = mergeGeometries(treeGeos.map(g => g.index ? g.toNonIndexed() : g)); treeGeos.forEach(g => g.dispose()); own(merged); const m = new THREE.Mesh(merged, barkMat); m.name = 'f1-v8:trees-and-roots'; root_add(m); }
  if (frameGeos.length) { const merged = mergeGeometries(frameGeos.map(g => g.index ? g.toNonIndexed() : g)); frameGeos.forEach(g => g.dispose()); own(merged); const m = new THREE.Mesh(merged, stoneMat); m.name = 'f1-v8:forest-arcades'; root_add(m); }
  const backGeo = own(new THREE.PlaneGeometry(1, 1)); instanced(backGeo, backMat, backRows, 'f1-v8:forest-backdrop');
  const groundGeo = own(new THREE.PlaneGeometry(4, 4)); instanced(groundGeo, groundMat, groundRows, 'f1-v8:niche-ground');
  const bushGeo = own(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0)); instanced(bushGeo, leafMat, bushRows, 'f1-v8:bushes');
  instanced(cardGeo0, leafMat, ivyRows, 'f1-v8:wall-ivy');
  const flowerGeoB = own(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0)); instanced(flowerGeoB, flowerMatB, flowerRowsB, 'f1-v8:wild-flowers-b');
  const shaftGeo = own(new THREE.CylinderGeometry(wellRadius * .95, wellRadius * 1.35, 4.8, 24, 1, true));
  const shaftMat = own(shaftMaterial(time));
  const shaftMesh = instanced(shaftGeo, shaftMat, shaftRows, 'f1-v8:sun-shafts'); if (shaftMesh) shaftMesh.renderOrder = 5;
  const poolGeo = own(new THREE.PlaneGeometry(3.6, 3.6));
  const poolMat = own(new THREE.MeshBasicMaterial({ map: poolTex, color: 0xfff1c8, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  instanced(poolGeo, poolMat, poolRows, 'f1-v8:light-pools');
  const cardGeo = cardGeo0;
  instanced(cardGeo, leafMat, leafRows, 'f1-v8:canopy-rim');
  instanced(cardGeo, vineMat, vineRows, 'f1-v8:hanging-vines');
  const flowerGeo = own(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0));
  instanced(flowerGeo, flowerMat, flowerRows, 'f1-v8:sunlit-flowers');
  if (motePos.length) {
    const g = own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(motePos, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(moteSeed, 1));
    const pts = new THREE.Points(g, own(motesMaterial(time, phone ? 26 : 34))); pts.name = 'f1-v8:pollen'; pts.frustumCulled = false; root.add(pts);
    counts.motes = moteSeed.length;
  }
  // A fixed, small number of warm lights follows the nearest wells (no shader recompiles).
  const lights = [];
  if (shafts) for (let i = 0; i < (phone ? 1 : 3); i++) { const l = new THREE.PointLight(0xffe9c4, 0, 8, 1.4); l.position.set(0, -50, 0); root.add(l); lights.push(l); }
  counts.pointLights = lights.length;
  world.add(root);
  let disposed = false;
  return {
    env: daylightEnvV8(area.f),
    update(seconds, cam = camera) {
      if (disposed) return;
      if (Number.isFinite(seconds)) time.value = seconds;
      const p = cam.position;
      dome.position.copy(p); dome.scale.setScalar(Math.max(8, cam.far * .8));
      if (lights.length) {
        const nearest = wells.map(([tx, tz]) => [tx * 4, tz * 4]).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z));
        lights.forEach((l, i) => { const w = nearest[i]; if (w) { l.position.set(w[0] + lean.x, 3.4, w[1] + lean.z); l.intensity = 12; } else l.intensity = 0; });
      }
    },
    info: () => ({ version: 8, floor: area.f, openings: wells.map(w => w.slice()), windows: windows.map(w => ({ tile: w.tile.slice(), dir: w.dir.slice() })), wellRadius, counts, disposed }),
    dispose() { if (disposed) return; disposed = true; root.removeFromParent(); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); lights.forEach(l => l.dispose()); owned.forEach(x => x.dispose()); root.clear(); },
  };
}

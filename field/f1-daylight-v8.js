/* First-stratum daylight V8 (normal gameplay).
   Sky through roof wells, sun shafts and floor light pools, canopy leaves and vines
   at the well rims, sunlit flowers and drifting pollen. Procedural canvas textures;
   no new GLB, no map/object/save changes. Fixed light count, instanced cards. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { firstLayerTransition } from './f1-transition-v7.js';

const ENV = [
  { background: 0xa9c9df, fog: { color: 0xa6c5da, density: .019 }, hemi: { sky: 0xc4defa, ground: 0x5f7650, high: 1.7, low: 2.0 }, exposure: 1.44, fill: { color: 0xd8e6f2, intensity: .22 }, sun: 3.6, far: 46 },
  { background: 0xa2c2d8, fog: { color: 0x9fbfd4, density: .022 }, hemi: { sky: 0xbcd8f4, ground: 0x5a7049, high: 1.65, low: 1.95 }, exposure: 1.43, fill: { color: 0xd4e2ee, intensity: .2 }, sun: 3.3, far: 44 },
  { background: 0x93b6cf, fog: { color: 0x93b0bd, density: .026 }, hemi: { sky: 0xbcd6ea, ground: 0x627348, high: 1.6, low: 1.9 }, exposure: 1.44, fill: { color: 0xdfe6ea, intensity: .22 }, sun: 0, far: 40 },
];
export function daylightEnvV8(floor) { return { ...ENV[Math.max(0, Math.min(2, floor))], daylight: true }; }

const SUN = new THREE.Vector3(.32, .86, .38).normalize(); // ~50 deg sun: sunlit strips and wall/crown shadows mix in corridors
const hash = (x, z, s = 0) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s + 1, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/* Spaced roof wells over walkable tiles: 1F generous, 2F fewer, 3F keeps its own three. */
export function chooseSkyOpeningsV8(area, walkTiles, objects = []) {
  if (area.f >= 2) return [];
  const rate = area.f === 0 ? .22 : .12;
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

/* Open-sky regions (V8 iteration 5): contiguous low-frequency patches of roofless corridor.
   1F is mostly open (entrance under the sky), 2F about a third; 3F keeps its sacred roof. */
export function chooseOpenSkyV9(area, walkTiles, objects = []) {
  if (area.f >= 2) return null;
  const thr = area.f === 0 ? .30 : .60, sm = t => t * t * (3 - 2 * t);
  const vn = (x, z) => { const fx = x * .23, fz = z * .23, ix = Math.floor(fx), iz = Math.floor(fz), u = sm(fx - ix), v = sm(fz - iz);
    const a = hash(ix, iz, 211), b = hash(ix + 1, iz, 211), c = hash(ix, iz + 1, 211), d = hash(ix + 1, iz + 1, 211);
    const top = a + (b - a) * u; return top + (c + (d - c) * u - top) * v; };
  const courtyards = walkTiles.filter(([x, z]) => vn(x, z) > thr), court = new Set(courtyards.map(t => t.join(',')));
  const nearCourt = (x, z) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => court.has((x + dx) + ',' + (z + dz)));
  const stairs = new Set(objects.filter(o => o.kind === 'stairs').map(o => o.tx + ',' + o.ty)), rate = area.f === 0 ? .2 : .11;
  const skylights = [], near = (x, z) => skylights.some(([px, pz]) => Math.max(Math.abs(px - x), Math.abs(pz - z)) <= 1);
  for (const { x, z, h } of walkTiles.map(([x, z]) => ({ x, z, h: hash(x, z, area.f + 3) })).sort((a, b) => a.h - b.h)) {
    if (h > rate) break; if (stairs.has(x + ',' + z) || nearCourt(x, z) || near(x, z)) continue; skylights.push([x, z]);
  }
  const open = [...courtyards, ...skylights], openSet = new Set(open.map(t => t.join(','))), walkSet = new Set(walkTiles.map(t => t.join(',')));
  const lidless = [];
  for (let z = 0; z < area.h; z++) for (let x = 0; x < area.w; x++) { const k = x + ',' + z; if (!walkSet.has(k) || openSet.has(k)) lidless.push([x, z]); }
  return { open, courtyards, skylights, lidless };
}

/* Wall faces opened as stone arcades onto a small sky-lit forest niche. The niche cell must be a
   plain wall surrounded by walls (no other corridor behind it); 2F uses only the native-stone half. */
export function chooseWallWindowsV8(area, walkTiles, plainWall, objects = []) {
  if (area.f >= 2) return [];
  const target = area.f === 0 ? 16 : 6, walk = new Set(walkTiles.map(t => t.join(',')));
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
    if (usedCells.has(c.cell.join(',')) || picked.some(p => Math.abs(p.tile[0] - c.tile[0]) + Math.abs(p.tile[1] - c.tile[1]) < 3)) continue;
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
    // Misty sea of straight trunks: farther layers lighter, bluer and softer (clear, slightly blue air).
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9ec3e2'); sky.addColorStop(.45, '#c3d6dc'); sky.addColorStop(.75, '#a9bcb0'); sky.addColorStop(1, '#6d8460');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const layers = [['#b3c4c6', '#b8cbc4', 4, 26, 5, .55], ['#93a8a4', '#9fb49f', 2.5, 16, 8, .7], ['#6f857a', '#7f9878', 1.2, 10, 13, .85], ['#4d6152', '#5f7a55', .6, 6, 20, 1]];
    for (const [trunk, crown, blur, count, width, alpha] of layers) {
      ctx.filter = `blur(${blur}px)`; ctx.globalAlpha = alpha;
      for (let i = 0; i < count * 3; i++) { ctx.fillStyle = crown; ctx.beginPath(); ctx.ellipse(r() * w, h * (.02 + r() * .22), 40 + r() * 60, 18 + r() * 22, 0, 0, Math.PI * 2); ctx.fill(); }
      for (let i = 0; i < count; i++) {
        const x = r() * w, wd = width * (.7 + r() * .6), top = h * (.05 + r() * .1);
        ctx.fillStyle = trunk; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + wd * .8, top); ctx.lineTo(x + wd, h); ctx.lineTo(x - wd * .2, h); ctx.closePath(); ctx.fill();
      }
    }
    ctx.filter = 'none'; ctx.globalAlpha = 1;
    const fog = ctx.createLinearGradient(0, h * .55, 0, h); fog.addColorStop(0, 'rgba(190,208,212,0)'); fog.addColorStop(1, 'rgba(150,175,160,.55)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, w, h);
  });
}
function worldUV(g, scale) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) * scale, p.getZ(i) * scale);
    else if (ax >= az) uv.setXY(i, p.getZ(i) * scale, p.getY(i) * scale);
    else uv.setXY(i, p.getX(i) * scale, p.getY(i) * scale);
  }
  uv.needsUpdate = true;
}
function mossTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    let s = 57; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    ctx.filter = 'blur(1.5px)';
    for (let i = 0; i < 900; i++) {
      const a = r() * 6.28, d = Math.pow(r(), .55) * w * .46, x = w / 2 + Math.cos(a) * d * (.8 + r() * .4), y = h / 2 + Math.sin(a) * d * (.6 + r() * .5), rad = 1.5 + r() * 5;
      const edge = d / (w * .46);
      ctx.fillStyle = ['#4f6a26', '#62802e', '#76953a', '#8aa843', '#5b7330'][Math.floor(r() * 5)]; ctx.globalAlpha = (1 - edge * edge) * (.45 + r() * .5);
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.filter = 'none'; ctx.globalAlpha = 1;
  });
}
function paintLeaves(ctx, r, count, pick, area) {
  for (let i = 0; i < count; i++) {
    const [x, y] = area(), len = 9 + r() * 13, ang = r() * 6.283, [base, light] = pick(x, y);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, -len * .45, 0, len * .45); g.addColorStop(0, light); g.addColorStop(1, base);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.quadraticCurveTo(-len * .1, -len * .62, len, 0); ctx.quadraticCurveTo(-len * .1, len * .62, -len, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(240,250,200,.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-len * .85, 0); ctx.lineTo(len * .8, 0); ctx.stroke();
    ctx.restore();
  }
}
/* Broadleaf foliage clump: lobed silhouette, darker inside, sunlit yellow-green leaves on top. */
function leafClusterTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const blobs = Array.from({ length: 8 }, () => [w * (.28 + r() * .44), h * (.26 + r() * .46), w * (.13 + r() * .13)]);
    const inBlob = () => { const [bx, by, br] = blobs[Math.floor(r() * blobs.length)], a = r() * 6.283, d = Math.sqrt(r()) * br; return [bx + Math.cos(a) * d, by + Math.sin(a) * d]; };
    paintLeaves(ctx, r, 700, () => [['#1f3d22', '#2c5228', '#244a2a'][Math.floor(r() * 3)], '#3d6a30'], inBlob);
    paintLeaves(ctx, r, 900, (x, y) => { const top = y / h < .5 && r() < .65; return [['#3a6e2c', '#4d8a34', '#5e9c3a'][Math.floor(r() * 3)], top ? ['#d6e85c', '#bddc52', '#a8d04a'][Math.floor(r() * 3)] : '#6ea443']; }, inBlob);
  });
}
function hedgeTexture() {
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#26402a'; ctx.fillRect(0, 0, w, h);
    let s = 83; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    paintLeaves(ctx, r, 1400, (x, y) => [['#2c4f2a', '#3b6a30', '#4f8436'][Math.floor(r() * 3)], y < h * .35 ? '#b9d655' : '#5f9440'], () => [r() * w, r() * h]);
  });
}
/* Grass tuft: dark base, yellow-green to warm yellow tips (vivid in sun, dark in shade). */
function grassTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const x = 20 + r() * (w - 40), top = h * (.08 + r() * .55), bend = (r() - .5) * 60, wd = 3 + r() * 4;
      const g = ctx.createLinearGradient(0, h, 0, top); g.addColorStop(0, '#22401f'); g.addColorStop(.55, ['#5f9a2e', '#78b236', '#8cc63f'][Math.floor(r() * 3)]); g.addColorStop(1, ['#d9ec4f', '#c8e63c', '#e6f04a', '#a8d43a'][Math.floor(r() * 4)]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - wd, h); ctx.quadraticCurveTo(x + bend * .4, (h + top) / 2, x + bend, top); ctx.quadraticCurveTo(x + bend * .4 + wd * .5, (h + top) / 2, x + wd, h); ctx.fill();
    }
  });
}
function groundTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3b5a2a'; ctx.fillRect(0, 0, w, h);
    let s = 97; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { ctx.fillStyle = ['#2c4a22', '#4a7030', '#5f8a36', '#7aa23e', '#9cbc48', '#3e5e2a'][Math.floor(r() * 6)]; ctx.globalAlpha = .5 + r() * .5; ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 6); }
    ctx.globalAlpha = 1;
  });
}
function soilMossTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    let s = 61; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    ctx.filter = 'blur(1.2px)';
    for (let i = 0; i < 1100; i++) {
      const a = r() * 6.28, d = Math.pow(r(), .6) * w * .47, x = w / 2 + Math.cos(a) * d * (.7 + r() * .5), y = h / 2 + Math.sin(a) * d * (.55 + r() * .6), e = d / (w * .47);
      ctx.fillStyle = r() < .45 ? ['#4a3e2c', '#5b4b34', '#3d3326'][Math.floor(r() * 3)] : ['#4f6a2a', '#62803a', '#7a9644', '#5a7033'][Math.floor(r() * 4)];
      ctx.globalAlpha = (1 - e * e) * (.4 + r() * .55); ctx.beginPath(); ctx.arc(x, y, 1.5 + r() * 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.filter = 'none'; ctx.globalAlpha = 1;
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
float fbm(vec2 p){float v=0.0,a=.52;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
// Pale canopy skyline above the real trees: rounded broadleaf crown silhouettes in layers that rise
// higher and slightly denser toward the viewer, washed into white haze (a forest world spreading overhead).
float canopy(vec3 d,float freq,float seed,float base,float amp){
 float el=asin(clamp(d.y,-1.0,1.0))/1.5708,u=atan(d.z,d.x)/6.2832*freq+seed,cell=floor(u),f=fract(u),H=base*.62;
 for(int k=-1;k<=1;k++){float cc=cell+float(k),r=.42+.45*h(vec2(cc,seed)),cx=float(k)+.5+(h(vec2(cc,seed+3.0))-.5)*.6,dx=(f-cx)/r;
  float bump=sqrt(max(0.0,1.0-dx*dx)),sub=sqrt(max(0.0,1.0-pow((f-cx-r*.45)/(r*.55),2.0)))*.55;
  H=max(H,base+amp*(.5+.5*h(vec2(cc,seed+7.0)))*max(bump,sub));}
 float leafy=(fbm(vec2(u*9.0,el*34.0+seed))-.5)*.07+(n(vec2(u*26.0,el*80.0))-.5)*.02;
 return 1.0-smoothstep(H-.012+leafy,H+.008+leafy,el);}
void main(){vec3 d=normalize(vDir);float y=clamp(d.y,0.0,1.0);
 vec3 haze=mix(vec3(.50,.56,.60),vec3(.66,.70,.72),smoothstep(.1,.95,y)); // composer applies ACES+exposure afterwards
 vec3 c=mix(haze,vec3(.55,.70,.82),smoothstep(.75,1.0,y)*.3);
 float az=atan(d.z,d.x);
 float rays=pow(max(0.0,sin(az*23.0+fbm(vec2(az*4.0,1.3))*4.0)),6.0)*smoothstep(.05,.6,y)*.10;
 c+=vec3(1.0,.99,.95)*rays;
 float lt=fbm(vec2(az*6.0,y*9.0));
 float far=canopy(d,30.0,1.7,.16,.10),mid=canopy(d,19.0,5.3,.21,.12),near=canopy(d,11.0,9.1,.27,.14);
 c=mix(c,vec3(.30,.36,.40)+lt*.05,far*.6);
 c=mix(c,vec3(.19,.24,.27)+lt*.05,mid*.72);
 c=mix(c,vec3(.10,.14,.16)+lt*.05,near*.85);
 vec2 ov=d.xz/(d.y+.18)*1.3;float over=smoothstep(.5,.6,fbm(ov*1.5+vec2(3.1,7.7))+(n(ov*9.0)-.5)*.08)*smoothstep(.42,.72,y);
 c=mix(c,vec3(.22,.28,.31)+fbm(ov*4.0)*.06,over*.6);
 float s=max(dot(d,sun),0.0);c+=vec3(1.0,.96,.86)*(pow(s,24.0)*.55+pow(s,4.0)*.10);
 vec3 fogLin=vec3(.50,.60,.66);c=mix(fogLin,c,smoothstep(0.0,.07,d.y));c=mix(vec3(.05,.07,.04),c,smoothstep(-.25,-.03,d.y));
 gl_FragColor=vec4(c,1.0);
 #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.name = 'f1-v8:sky-dome'; mesh.renderOrder = 100; mesh.frustumCulled = false;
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

// Local +Z faces the wall. The base of every cluster is buried in the ground
// or attached to the masonry. Reuse a few silhouettes at different scales.
export function forestMargins(area, walkTiles, windows, phone) {
  const rows = { rosette: [], scree: [], ivy: [] };
  if (area.f >= 2) return rows;
  const walk = new Set(walkTiles.map(t => t.join(',')));
  const reserved = new Set(area.objects.map(o => [o.tx, o.ty].join(',')));
  const niches = new Set(windows.map(w => [...w.tile, ...w.dir].join(',')));
  for (const [x, z] of walkTiles) {
    if (reserved.has([x, z].join(','))) continue;
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      if (walk.has([x + dx, z + dz].join(','))) continue;
      const random = n => hash(x * 7 + dx, z * 7 + dz, 510 + n + 80 * area.f);
      const along = (random(0) - .5) * 2.2;
      const place = (kind, t, depth, y, width, height, turn = 0) => {
        rows[kind].push({
          p: [x * 4 + depth * dx + t * dz, y, z * 4 + depth * dz - t * dx],
          ry: Math.atan2(dx, dz) + turn, s: [width, height, width]
        });
      };
      const lush = random(1) < (area.f ? .46 : .68);
      if (lush) {
        place('rosette', along, 1.59, -.035, .74 + random(2) * .42, .7 + random(3) * .72, random(4) * 6);
        if (!phone && random(5) < .65) {
          place('rosette', along + (along < 0 ? .42 : -.42), 1.38, -.03, .56, .56 + random(6) * .32, random(7) * 6);
        }
      }
      if (random(8) < (lush ? .54 : .86)) {
        place('scree', along * .82, 1.42, -.012, .55 + random(9) * .49, .55 + random(10), random(11) * 6);
      }
      if (!niches.has([x, z, dx, dz].join(',')) && random(12) < .55) {
        place('ivy', -along, 1.71, 4.05, .87 + random(13) * .28, .8 + random(14) * .53);
      }
    }
  }
  return rows;
}

export function marginGeometry(kind, phone) {
  const points = [], colors = [], indices = [];
  const random = n => hash(17, 53, n);
  const vertex = (x, y, z, tint, light) => {
    points.push(x, y, z);
    colors.push(tint.r * light, tint.g * light, tint.b * light);
  };
  // Folded blades with a bright central ridge and dark, crowded bases.
  function blade(origin, angle, span, rise, droop, width, tint, steps) {
    const start = points.length / 3, sin = Math.sin(angle), cos = Math.cos(angle);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, w = width * (.06 + Math.sin(Math.PI * t));
      const y = origin[1] + t * (rise - droop * t);
      for (const side of [-1, 0, 1]) {
        vertex(origin[0] + cos * span * t - sin * side * w,
          y + (side ? 0 : w * .46), origin[2] + sin * span * t + cos * side * w,
          tint, (.28 + .74 * t) * (side === 1 ? .76 : 1));
      }
      if (!j) continue;
      const k = start + 3 * j;
      for (const i of [k, k + 1]) indices.push(i - 3, i, i + 1, i - 3, i + 1, i - 2);
    }
  }
  if (kind === 'rosette') {
    for (let i = 0; i < (phone ? 9 : 15); i++) {
      const outer = random(i);
      blade([0, 0, 0], i * 2.4, .14 + outer * .32, .78 + random(i + 21) * .34,
        .23 + outer * .41, .04 + random(i + 41) * .055,
        new THREE.Color().setHSL(.205 + random(i + 72) * .085, .53, .14 + outer * .13), phone ? 4 : 6);
    }
    // Smaller paired leaflets follow the arc of each taller frond.
    for (let j = 0; j < (phone ? 3 : 5); j++) {
      const angle = j * 2.4 + .5, reach = .31 + .08 * random(j + 90);
      const height = 1.12 + .26 * random(j + 102);
      const tint = new THREE.Color(0x74943b);
      blade([0, 0, 0], angle, reach, height, .76, .013, tint, 8);
      for (let leaf = 3; leaf <= 8; leaf++) {
        const t = leaf / 8, r = reach * t;
        const base = [Math.cos(angle) * r, t * (height - .76 * t), Math.sin(angle) * r];
        const size = 1.28 - t;
        for (const side of [-1, 1]) {
          blade(base, angle + side * 1.06, size * .158, .11 * size, .076 * size,
            .035 * size, new THREE.Color().setHSL(.197 + j * .009, .58, .18 + t * .17), 2);
        }
      }
    }
  } else if (kind === 'ivy') {
    for (let strand = 0; strand < (phone ? 2 : 3); strand++) {
      const length = [2.4, 1.57, 1.96][strand];
      // The first segment is embedded in stone, then gravity draws the stem down.
      const path = t => [
        (strand - .8) * (.17 + .28 * t) + .09 * Math.sin(t * 9 + strand),
        -length * t, .41 * Math.exp(-32 * t) - .12 - .07 * Math.sin(t * 7 + strand)
      ];
      for (let i = 0; i < 14; i++) {
        const a = path(i / 14), b = path((i + 1) / 14), k = points.length / 3;
        for (const p of [a, b]) for (const side of [-1, 1]) {
          vertex(p[0] + side * .009, p[1], p[2], new THREE.Color(0x526331), 1);
        }
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        const size = 1 - .46 * i / 14;
        blade(b, (i % 2 ? Math.PI : 0) + (i % 2 ? 1 : -1) * (.25 + random(i + strand) * .85),
          .24 * size, .025, .205 * size, .116 * size,
          new THREE.Color().setHSL(.2 + random(i + 8) * .09, .56, .15 + random(i) * .14), 3);
      }
    }
  } else {
    // Chipped, flattened stones with a darker lower ring sunk into the soil.
    for (let i = 0; i < (phone ? 6 : 11); i++) {
      const radius = .039 + .154 * (1 - i / 11) ** 3;
      const x = Math.sin(i * 2.4) * .31, z = Math.cos(i * 2.4) * .22;
      const k = points.length / 3, tint = new THREE.Color(i % 3 ? 0x8b8269 : 0x67734a);
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3, r = radius * (.74 + .32 * random(i * 6 + j));
        vertex(x + r * Math.cos(a), -.025, z + r * Math.sin(a), tint, .21);
        vertex(x + r * .74 * Math.cos(a), r * .48, z + r * .63 * Math.sin(a), tint, .76);
        const u = k + 2 * j, v = k + 2 * ((j + 1) % 6);
        indices.push(u, u + 1, v, v, u + 1, v + 1, u + 1, k + 12, v + 1);
      }
      vertex(x, radius * .68, z, tint, 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* openings: [[tx,tz]] roof wells (1F/2F); for 3F the existing sacred-layout wells are read. */
export async function buildFirstLayerDaylightV8({ world, area, openings, walkTiles, windows = [], openSky = null, renderer = null, camera, phone = false }) {
  let wells = openSky ? openSky.skylights : openings, wellRadius = openSky ? 1.45 : 1.7, shafts = true;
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
  // Approved, hash-pinned first-stratum forest props (shared cache with the 3F sacred trial).
  const { retainFirstLayerSource } = await import('./field-3d-b1-sacred-trial.js');
  const PROP_DIR = 'assets/3d/dungeons/b1_sacred_forest_candidates/props/';
  const PROPS = {
    cedar: ['sacred_cedar_tree.glb', '60b90a273602e7cc9c60328b101e8702e029e5c5ef085e6cebd372ff648456cb'],
    fern: ['forest_fern_cluster.glb', 'fe9c9e423762cbba9ab6b84c905432cccd437933dda2660a1fbd60a16ce012e0'],
    shrub: ['forest_shrub_cluster.glb', 'b2ccddeaf66aca37a1222e06ff002337f6976347d0ba1172cb69720956c4c99d'],
    vines: ['hanging_forest_vines.glb', 'e6b38012c30043534c9030935094e216eefda9f2bc9f5b16643f4f45442e8b5a'],
    flowers: ['white_wildflower_patch.glb', 'f6cf2813e97ec4997003667ba6f4b51395a57a7b225f2439677c7b6d8900e6bc'],
    boulder: ['mossy_granite_boulder.glb', '3932fa382a5a005393ba7e48d33ca31118215a28cfb93666b0dca6c38c84989a'],
    log: ['fallen_cedar_log.glb', '0d9387dcf818d96ff576195bf1b940a4402923aef2b49496aea354413e42c191'],
  };
  const dimmed = new Map(), dimmedLights = new Map();
  const held = [], props = new Map(), propBox = new Map(), propGroups = new Map(), propBatches = [], UP = new THREE.Vector3(0, 1, 0);
  try {
    for (const [k, [file, sha]] of Object.entries(PROPS)) {
      if (phone && k === 'fern') continue;
      const r = await retainFirstLayerSource(PROP_DIR + file, sha); held.push(r); props.set(k, r.source);
      r.source.updateMatrixWorld(true); propBox.set(k, new THREE.Box3().setFromObject(r.source));
    }
  } catch (error) { held.forEach(h => h.release()); throw error; }
  counts.props = {};
  /* top: place the prop so its highest point sits at this height (hanging vines). */
  function prop(name, x, z, ry, s, top = null, base = 0) {
    const src = props.get(name); if (!src) return false;
    const box = propBox.get(name), y = top === null ? base - box.min.y * s : top - box.max.y * s;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));
    const inv = src.matrixWorld.clone().invert(), chunk = Math.floor(x / 16) + ':' + Math.floor(z / 16);
    src.traverse(o => { if (!o.isMesh) return; const key = name + ':' + o.uuid + ':' + chunk; if (!propGroups.has(key)) propGroups.set(key, { o, list: [] }); propGroups.get(key).list.push(m.clone().multiply(inv).multiply(o.matrixWorld)); });
    counts.props[name] = (counts.props[name] || 0) + 1; return true;
  }
  // ================= Open forest (iteration 5): sky, broadleaf crowns, broken ledges, dappled sun =================
  const openSet = new Set((openSky?.open || []).map(t => t.join(','))), isOpen = (x, z) => openSet.has(x + ',' + z);
  const crownBuckets = new Map(), crownCount = { trees: 0, cards: 0 };
  const sunDir = SUN.clone(), tmpV = new THREE.Vector3(), tmpU = new THREE.Vector3(), tmpW = new THREE.Vector3();
  function bucket(x, z) { const k = Math.floor(x / 16) + ':' + Math.floor(z / 16); if (!crownBuckets.has(k)) crownBuckets.set(k, { p: [], n: [], uv: [], c: [], i: [] }); return crownBuckets.get(k); }
  /* Broadleaf crown: 3-6 lobes of outward-facing leaf-clump cards; spherical normals and vertex tint
     (sun side warm yellow-green, underside cool blue-green; far trees pre-tinted pale aqua). */
  function crown(cx, cy, cz, R, seed, far = 0, density = 1) {
    const b = bucket(cx, cz), lobes = 3 + Math.floor(hash(seed, 1, 301) * 4), centre = new THREE.Vector3(cx, cy, cz), lobeCs = [], squash = .72 + hash(seed, 2, 300) * .45;
    for (let l = 0; l < lobes; l++) {
      const a = hash(seed, l, 302) * 6.283, d = R * (.25 + hash(l, seed, 303) * .4), up = (hash(seed, l, 304) - .3) * R * .45;
      lobeCs.push([new THREE.Vector3(cx + Math.cos(a) * d * (1.25 - squash * .3), cy + up * squash, cz + Math.sin(a) * d * (1.25 - squash * .3)), R * (.42 + hash(l, seed, 305) * .32)]);
    }
    for (const [lc, lr] of lobeCs) {
      const cards = Math.max(5, Math.round((phone ? 6 : 11) * density * lr / 1.4));
      for (let k = 0; k < cards; k++) {
        tmpV.set(hash(seed + k, 7, 306) * 2 - 1, hash(seed - k, 9, 307) * 1.6 - .5, hash(k, seed, 308) * 2 - 1).normalize();
        const p = lc.clone().addScaledVector(tmpV, lr * (.45 + hash(k, seed, 309) * .5)), sz = lr * (1.05 + hash(seed, k, 310) * .5);
        tmpU.set(hash(k, 3, 311) - .5, hash(k, 4, 312) - .5, hash(k, 5, 313) - .5).normalize(); tmpW.crossVectors(tmpV, tmpU).normalize(); tmpU.crossVectors(tmpW, tmpV).normalize();
        const base = b.p.length / 3;
        for (const [du, dw, u, v] of [[-.5, -.5, 0, 0], [.5, -.5, 1, 0], [.5, .5, 1, 1], [-.5, .5, 0, 1]]) {
          const q = p.clone().addScaledVector(tmpU, du * sz).addScaledVector(tmpW, dw * sz);
          const n = q.clone().sub(lc).multiplyScalar(.6 / lr).add(q.clone().sub(centre).multiplyScalar(.4 / R)).normalize();
          const lit = Math.max(0, Math.min(1, n.dot(sunDir) * .55 + .45 + (q.y - cy) / R * .25));
          let r = .42 + .62 * lit, g = .52 + .52 * lit, bl = .55 + .3 * lit;
          if (far) { r = r * (1 - far) + .78 * far; g = g * (1 - far) + .9 * far; bl = bl * (1 - far) + 1.0 * far; }
          b.p.push(q.x, q.y, q.z); b.n.push(n.x, n.y, n.z); b.uv.push(u, v); b.c.push(Math.min(1.05, r), Math.min(1.05, g), Math.min(1, bl));
        }
        b.i.push(base, base + 1, base + 2, base, base + 2, base + 3); crownCount.cards++;
      }
      branch(cx, cy - R * .55, cz, lc.x, lc.y - lr * .2, lc.z, Math.max(.06, R * .045));
    }
    crownCount.trees++;
  }
  function branch(x0, y0, z0, x1, y1, z1, r) {
    const from = new THREE.Vector3(x0, y0, z0), to = new THREE.Vector3(x1, y1, z1), len = from.distanceTo(to); if (len < .2) return;
    const g = new THREE.CylinderGeometry(r * .6, r, len, 6, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); treeGeos.push(g);
  }
  function broadleaf(x, z, R, cy, seed, far = 0, trunkR = .32) { trunk(x, z, trunkR, cy - R * .45, seed); crown(x, cy, z, R, seed, far); counts.trees++; }
  let cedarBark = null;
  props.get('cedar')?.traverse(o => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.name === 'cedar_weathered_bark') cedarBark = m; });
  function instanced(geometry, material, rows, name) {
    if (!rows.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
    rows.forEach((r, i) => { dummy.position.set(...r.p); dummy.rotation.set(r.rx || 0, r.ry || 0, r.rz || 0); dummy.scale.set(...(r.s || [1, 1, 1])); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
    mesh.computeBoundingBox(); mesh.computeBoundingSphere(); mesh.name = name; root.add(mesh); return mesh;
  }

  if (area.f < 2) {
    const margins = forestMargins(area, walkTiles, windows, phone);
    const mat = own(new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: .84
    }));
    counts.margins = {};
    for (const [kind, rows] of Object.entries(margins)) {
      counts.margins[kind] = rows.length;
      if (!rows.length) continue;
      const mesh = instanced(own(marginGeometry(kind, phone)), mat, rows, 'f1-v8:prop:' + kind);
      const matrices = rows.map((_, i) => {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        return matrix;
      });
      propBatches.push({mesh, matrices, range: phone ? 9 : 13});
    }
  }

  const dome = skyDome(time); own(dome.geometry); own(dome.material); root.add(dome);

  const leafTex = own(leafTexture()), vineTex = own(vineTexture()), flowerTex = own(flowerTexture()), poolTex = own(poolTexture());
  const cardMaterial = map => own(new THREE.MeshStandardMaterial({ map, alphaTest: .45, side: THREE.DoubleSide, roughness: .85, metalness: 0 }));
  const leafMat = cardMaterial(leafTex), vineMat = cardMaterial(vineTex), flowerMat = cardMaterial(flowerTex);
  flowerMat.emissive = new THREE.Color(0x2a2618);
  const flowerTexB = own(flowerTextureB()), barkTex = own(barkTexture()), backTex = own(hedgeTexture());
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;
  const flowerMatB = cardMaterial(flowerTexB); flowerMatB.emissive = new THREE.Color(0x1c1a26);
  const barkMat = own(new THREE.MeshStandardMaterial({ map: barkTex, roughness: .95, metalness: 0 }));
  const backMat = own(new THREE.MeshStandardMaterial({ map: backTex, roughness: .95 }));
  const groundMat = own(new THREE.MeshStandardMaterial({ color: 0x55703a, roughness: 1 }));
  let stoneMat = null;
  for (const wall of world.children) {
    if (stoneMat || !wall.userData?.firstStratumNativeWall) continue;
    wall.traverse(o => { if (!stoneMat && o.isMesh) stoneMat = Array.isArray(o.material) ? o.material[0] : o.material; });
  }
  stoneMat ||= own(new THREE.MeshStandardMaterial({ color: 0x7d8576, roughness: .95 }));

  const soilRows = [], warmShaftRows = [];
  const shaftRows = [], poolRows = [], leafRows = [], vineRows = [], flowerRows = [], motePos = [], moteSeed = [], mossRows = [];
  const lean = new THREE.Vector3(SUN.x, 0, SUN.z).multiplyScalar(.55);
  const leafPerWell = phone ? 6 : 11, motesPerWell = phone ? 14 : 36;
  const slabGeos = [];
  /* Broken roof slab around a skylight: outer 4x4 square with a jagged, irregular hole, plus a few
     hanging chunks at the rim so the opening reads as collapsed stone rather than a cut circle. */
  function jaggedSkylight(tx, tz) {
    const x = tx * 4, z = tz * 4, n = 13, sh = new THREE.Shape(); sh.moveTo(-2.02, -2.02); sh.lineTo(2.02, -2.02); sh.lineTo(2.02, 2.02); sh.lineTo(-2.02, 2.02); sh.closePath();
    const hole = new THREE.Path(), pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + hash(tx, tz, 400) * .5, rr = wellRadius * (.62 + hash(tx * 3 + i, tz, 401) * .62) * (i % 3 === 0 ? 1.12 : 1); pts.push([Math.max(-1.82, Math.min(1.82, Math.cos(a) * rr * 1.08)), Math.max(-1.82, Math.min(1.82, Math.sin(a) * rr))]); }
    pts.forEach(([px, py], i) => i ? hole.lineTo(px, py) : hole.moveTo(px, py)); hole.closePath(); sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: .42, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(x, 4.6, z); slabGeos.push(g);
    for (let i = 0; i < n; i += 2) { if (hash(tx, i, 402) < .45) continue; const [px, py] = pts[i], cs = new THREE.Shape(), r0 = .22 + hash(i, tz, 403) * .3;
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, rr = r0 * (.6 + hash(i, k, 404) * .6); k ? cs.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : cs.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      const c = new THREE.ExtrudeGeometry(cs, { depth: .25 + hash(i, tx, 405) * .3, bevelEnabled: false }); c.rotateX(Math.PI / 2); c.translate(x + px * 1.22, 4.3, z + py * 1.22); slabGeos.push(c); }
    return pts;
  }
  for (const [tx, tz] of wells) {
    if (openSky) jaggedSkylight(tx, tz);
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
    for (let i = 0; i < (phone ? 1 : 3); i++) {
      const a = k * 6.28 + i * 2.1, rad = wellRadius * 1.05, s = .62 + hash(tx, tz, i + 20) * .25; // vine bottom stays above ~2.6 m
      if (!prop('vines', x + Math.cos(a) * rad, z + Math.sin(a) * rad, -a + Math.PI / 2, s, 4.85)) vineRows.push({ p: [x + Math.cos(a) * rad, 4.2, z + Math.sin(a) * rad], ry: -a, s: [.16, 1.2, 1] });
      counts.vines++;
    }
    // Sunlit flowers along walls of the lit tile; the central 1.8 m lane stays clear.
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !walk.has((tx + dx) + ',' + (tz + dz)));
    const spots = sides.length ? sides.flatMap(([dx, dz]) => [-.9, 0, .9].map(t => [dx * 1.55 + dz * t, dz * 1.55 - dx * t])) : [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]];
    spots.slice(0, phone ? 2 : 4).forEach(([ox, oz], i) => { prop('flowers', x + ox * .97, z + oz * .97, hash(tx, tz, i + 90) * 6.28, .85 + hash(tz, tx, i + 91) * .35); });
    if (sides.length && !phone) { const [dx, dz] = sides[0]; prop('fern', x + dx * 1.35 + dz * .7, z + dz * 1.35 - dx * .7, k * 6.28, .75); }
    for (let i = 0; i < (phone ? 2 : 4); i++) { const [ox, oz] = spots[(i * 3 + 1) % spots.length]; mossRows.push({ p: [x + ox * .82, .02, z + oz * .82], rx: -Math.PI / 2, rz: hash(tx, tz, i + 95) * 6.28, s: [1.6, 1.6, 1] }); }
    spots.slice(4, phone ? 4 : 8).forEach(([ox, oz], i) => {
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
  const isWalk = (x, z) => walk.has(x + ',' + z), wellSet = new Set(wells.map(w => w.join(','))), openTiles = new Set((openSky?.open || []).map(t => t.join(','))), isOpenTile = (x, z) => openTiles.has(x + ',' + z);
  const treeGeos = [], flowerRowsB = [];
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
    const tube = new THREE.TubeGeometry(curve, 16, radius, 6, false);
    const point = new THREE.Vector3(), pos = tube.attributes.position;
    for (let j = 0; j <= 16; j++) {
      const t = j / 16, center = curve.getPointAt(t);
      const taper = .09 + 1.45 * (1 - t) ** 1.25;
      for (let k = 0; k <= 6; k++) {
        const index = j * 7 + k;
        point.fromBufferAttribute(pos, index).sub(center).multiplyScalar(taper).add(center);
        if (points.at(-1)[1] < .1) point.y -= .07 * t * t;
        pos.setXYZ(index, point.x, point.y, point.z);
      }
    }
    tube.computeVertexNormals();
    treeGeos.push(tube); counts.roots++;
  }
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const RATES = [{ ivy: .45, fern: .05, shrub: .12, flower: .17, card: .12, moss: .12 }, { ivy: .3, fern: .035, shrub: .09, flower: .12, card: .1, moss: .1 }, { ivy: .1, fern: .02, shrub: .05, flower: .07, card: .08, moss: .06 }];
  const treeRate = area.f === 0 ? .28 : area.f === 1 ? .16 : .07;
  for (const [x, z] of walkTiles) {
    const seed = hash(x, z, 101), stair = objects0.has(x + ',' + z);
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !isWalk(x + dx, z + dz));
    // Corner trees where two walls meet; trunks and roots stay outside the central 1.8 m lane.
    const corner = corners.find(([dx, dz]) => !isWalk(x + dx, z) && !isWalk(x, z + dz));
    if (corner && !stair && !wellSet.has(x + ',' + z) && seed < treeRate && area.f < 2) {
      const [dx, dz] = corner, cx = x * 4 + dx * 1.5, cz = z * 4 + dz * 1.5, r = .42 + hash(z, x, 102) * .16;
      if (isOpenTile(x, z)) { trunk(cx, cz, r, 5.2, seed * 20); crown(cx + dx * .5, 6.2 + seed * 3, cz + dz * .5, 2.2 + hash(x, z, 109) * .6, x * 71 + z * 13); } else trunk(cx, cz, r, 5.4, seed * 20);
      counts.trees++;
      addRoot([[cx, .25, cz], [cx - dx * .4, .12, cz + dz * .1], [cx - dx * 1.4, .06, z * 4 + dz * 1.82], [cx - dx * 2.6, .03, z * 4 + dz * 1.9]], .11);
      addRoot([[cx, .25, cz], [cx + dx * .1, .12, cz - dz * .4], [x * 4 + dx * 1.82, .06, cz - dz * 1.4], [x * 4 + dx * 1.9, .03, cz - dz * 2.5]], .1);
      addRoot([[cx + dx * .25, .4, cz], [x * 4 + dx * 1.88, 1.2, cz - dz * .3], [x * 4 + dx * 1.9, 2.4, cz - dz * .9], [x * 4 + dx * 1.9, 3.3, cz - dz * .6]], .07);
    }
    if (stair) continue;
    // Hanging vines on walls; shrubs, ferns, wildflower patches and moss at the wall base.
    // Everything below 2.4 m stays >= 1.0 m from the lane centre line (central 1.8 m lane clear).
    const rate = RATES[Math.min(2, area.f)], mul = phone ? .4 : 1;
    for (const [dx, dz] of sides) {
      const h = hash(x * 5 + dx, z * 5 + dz, 103), t0 = (hash(x + dz, z + dx, 106) - .5) * 1.6;
      if (h < rate.ivy * mul) { prop('vines', x * 4 + dx * 1.84 + dz * t0, z * 4 + dz * 1.84 - dx * t0, Math.atan2(dx, dz), .95 + hash(x, z * 7 + dx, 104) * .45, 4.05); counts.ivy++; }
      for (let i = 0; i < 2; i++) {
        const t = (i - .5) * 1.7 + (hash(x, z, 107 + i) - .5) * .4, k = hash(z * 3 + dx, x * 3 + dz, 110 + i), px = (o) => x * 4 + dx * o + dz * t, pz = (o) => z * 4 + dz * o - dx * t, ry = hash(x, z, 120 + i) * 6.28;
        let c = 0;
        if (k < (c += rate.fern * mul) && !phone) { prop('fern', px(1.42), pz(1.42), ry, .7 + k * 2); counts.bushes++; }
        else if (k < (c += rate.shrub * mul)) { prop('shrub', px(1.45), pz(1.45), ry, .48 + k * .6); counts.bushes++; }
        else if (k < (c += rate.flower * mul)) { prop('flowers', px(1.5), pz(1.5), ry, .8 + k * .5); counts.wallFlowers++; }
        else if (k < (c += rate.card * mul)) { for (const r of [0, Math.PI / 2]) flowerRowsB.push({ p: [px(1.55), .02, pz(1.55)], ry: r + ry, s: [.5, .42, 1] }); counts.wallFlowers++; }
        if (hash(x * 7 + dx, z * 7 + dz, 130 + i) < .75) soilRows.push({ p: [px(1.62), .018, pz(1.62)], rx: -Math.PI / 2, rz: hash(z, x, 131 + i) * 6.28, s: [1.3 + k * .9, 1.1 + k * .7, 1] });
        if (false) {} else if (k < (c += rate.moss)) { mossRows.push({ p: [px(1.35), .02, pz(1.35)], rx: -Math.PI / 2, rz: ry, s: [1.3, 1.3, 1] }); }
      }
    }
    if (corner && !stair && area.f < 2 && seed >= treeRate && seed < treeRate + .05) { const [dx, dz] = corner; prop('boulder', x * 4 + dx * 1.45, z * 4 + dz * 1.45, seed * 40, .36); }
  }
  // Arcade windows onto sky-lit forest niches (the niche is an unused solid wall cell).
  const frameGeos = [], backRows = [], groundRows = [];
  for (const wdw of windows) {
    const [tx, tz] = wdw.tile, [dx, dz] = wdw.dir, fx = tx * 4 + dx * 2, fz = tz * 4 + dz * 2, ry = Math.atan2(dx, dz), side = [dz, -dx];
    const box = (w, h, d, ox, oy, oz) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(fx + side[0] * ox + dx * oz, oy, fz + side[1] * ox + dz * oz); frameGeos.push(g); };
    box(4.1, .85, .55, 0, .425, 0);                       // low parapet
    // Two round-arched bays separated by a central pier (stone arcade onto the forest).
    const shape = new THREE.Shape(); shape.moveTo(-2.05, 0); shape.lineTo(2.05, 0); shape.lineTo(2.05, 3.15); shape.lineTo(-2.05, 3.15); shape.closePath();
    for (const c of [-.98, .98]) { const hw = .74, spring = 1.9, hole = new THREE.Path(); hole.moveTo(c - hw, .03); hole.lineTo(c + hw, .03); hole.lineTo(c + hw, spring); hole.absarc(c, spring, hw, 0, Math.PI, false); hole.lineTo(c - hw, .03); shape.holes.push(hole); }
    const panel = new THREE.ExtrudeGeometry(shape, { depth: .6, bevelEnabled: false, curveSegments: 12 }); panel.translate(0, 0, -.3); panel.rotateY(ry); panel.translate(fx, .85, fz); frameGeos.push(panel);
    box(4.1, 1.1, .7, 0, 4.55, .05);                      // upper wall up to the roof
    box(.7, .18, .78, 0, 2.77, 0); box(4.2, .16, .72, 0, .93, 0); // impost block and sill
    const cx = (tx + dx) * 4, cz = (tz + dz) * 4;
    groundRows.push({ p: [cx, .01, cz], rx: -Math.PI / 2 });
    for (const [bx, bz] of [[dx, dz], [dz, -dx], [-dz, dx]]) backRows.push({ p: [cx + bx * 1.98, 1.25, cz + bz * 1.98], ry: Math.atan2(-bx, -bz), s: [4.1, 2.7, 1] });
    broadleaf(cx + dx * .7 + side[0] * .5, cz + dz * .7 + side[1] * .5, 2.6, 6.2, tx * 53 + tz, 0, .42);
    prop('log', cx + dx * .2 - side[0] * .2, cz + dz * .2 - side[1] * .2, ry + Math.PI / 2 + .3, .62);
    prop('boulder', cx + dx * 1.2 - side[0] * 1.25, cz + dz * 1.2 - side[1] * 1.25, hash(tz, tx, 191) * 6, .42);
    for (let i = 0; i < 5; i++) { const t = (i - 2) * .85; prop(i % 2 ? 'fern' : 'shrub', cx + dx * 1.7 + side[0] * t, cz + dz * 1.7 + side[1] * t, i * 1.9 + tx, i % 2 ? 1.0 : .85); }
    for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1; prop('shrub', cx + side[0] * 1.7 * sd + dx * .4, cz + side[1] * 1.7 * sd + dz * .4, i * 2.4 + tz, .8); }
    for (let i = 0; i < 9; i++) { const ox = (hash(tx, tz, 120 + i) - .5) * 3.2, oz = (hash(tz, tx, 140 + i) - .45) * 3.0, k = hash(i, tx + tz, 160); const px = cx + side[0] * ox + dx * oz, pz = cz + side[1] * ox + dz * oz;
      if (k < .35) prop('shrub', px, pz, k * 20, .6 + k); else if (k < .55 && !phone) prop('fern', px, pz, k * 20, .9); else prop('flowers', px, pz, k * 20, 1.0 + k * .4); counts.bushes++; }
    for (let i = 0; i < 4; i++) mossRows.push({ p: [cx + (hash(tx, i, 192) - .5) * 2.6, .015, cz + (hash(i, tz, 193) - .5) * 2.6], rx: -Math.PI / 2, rz: i * 1.7, s: [2.2, 2.2, 1] });
    for (let i = 0; i < (phone ? 6 : 12); i++) { const a = i / 12 * Math.PI * 2; leafRows.push({ p: [cx + Math.cos(a) * 1.4, 4.6 + hash(i, tx, 170) * .6, cz + Math.sin(a) * 1.4], ry: -a, s: [1.6, 1.4, 1] }); counts.canopyCards++; }
    for (let i = 0; i < motesPerWell; i++) { motePos.push(cx + (hash(tx, i, 180) - .5) * 3, 2.2, cz + (hash(i, tz, 181) - .5) * 3); moteSeed.push(hash(i, tx, 182)); }
  }
  const plainWallCell = (x, z) => !isWalk(x, z), windowCells = new Set(windows.map(w => w.cell.join(',')));
  if (openSky) {
    // Trees rising beyond the ruin walls (inside solid wall cells next to open sky) and a forest ring around the maze.
    for (let z = 0; z < area.h; z++) for (let x = 0; x < area.w; x++) {
      if (!plainWallCell(x, z) || windowCells.has(x + ',' + z)) continue;
      const nearOpen = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dz]) => isOpen(x + dx, z + dz));
      if (!nearOpen || hash(x, z, 320) > (area.f === 0 ? .42 : .3)) continue;
      broadleaf(x * 4 + (hash(z, x, 321) - .5) * 1.6, z * 4 + (hash(x, z, 322) - .5) * 1.6, 2.3 + hash(x, z, 323) * 1.1, 6.3 + hash(z, x, 324) * 1.8, x * 131 + z);
    }
    const ring = phone ? 3 : 5;
    for (let z = -ring; z < area.h + ring; z++) for (let x = -ring; x < area.w + ring; x++) {
      if (x >= 0 && z >= 0 && x < area.w && z < area.h) continue;
      if (hash(x, z, 330) > .55) continue;
      const dist = Math.max(-x, -z, x - area.w + 1, z - area.h + 1);
      broadleaf(x * 4 + (hash(z, x, 331) - .5) * 2.5, z * 4 + (hash(x, z, 332) - .5) * 2.5, 3.0 + hash(x, z, 333) * 1.4, 7.4 + hash(z, x, 334) * 2.6, x * 977 + z * 7, Math.min(.55, dist * .1), .45);
    }
  }
  // Broken stone ledges: jagged slabs along open-corridor wall tops and where the roof ends.
  const ledgeGeos = [], grassRows = [];
  function ledge(px, pz, ry, length, depth, y, seed) {
    const sh = new THREE.Shape(), steps = 7; sh.moveTo(-length / 2, 0); sh.lineTo(length / 2, 0);
    for (let i = steps; i >= 0; i--) { const u = -length / 2 + length * i / steps, d = depth * (.35 + hash(seed, i, 340) * .65) * (i === 0 || i === steps ? .5 : 1); sh.lineTo(u, d); }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: .28 + hash(seed, 2, 341) * .12, bevelEnabled: false });
    g.rotateX(Math.PI / 2); g.translate(0, y, 0); g.rotateY(ry); g.translate(px, 0, pz); ledgeGeos.push(g);
  }
  if (openSky) for (const [x, z] of openSky.courtyards) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, ry = Math.atan2(-dx, -dz), seed = x * 37 + z * 11 + dx * 5 + dz * 3;
      if (!isWalk(nx, nz)) {
        if (hash(seed, 1, 342) < .92) {
          const t = (hash(seed, 2, 343) - .5) * 1.4, L = 1.6 + hash(seed, 3, 344) * 2.2;
          ledge(x * 4 + dx * 1.96 + dz * t, z * 4 + dz * 1.96 - dx * t, ry, L, .35 + hash(seed, 4, 345) * .6, 4.56, seed);
          for (let b = 0; b < 6; b++) { if (hash(seed, b, 361) < .15) continue; const bt = (b - 2.5) * .7 + (hash(seed, b, 362) - .5) * .3, bh = .25 + hash(seed, b, 363) * .9, bw = .6 + hash(b, seed, 364) * .7;
            const bg = new THREE.BoxGeometry(bw, bh, .55 + hash(seed, b, 365) * .3); bg.rotateY(ry + (hash(b, seed, 366) - .5) * .5); bg.translate(x * 4 + dx * 2.25 + dz * bt, 4.55 + bh / 2 - .05, z * 4 + dz * 2.25 - dx * bt); ledgeGeos.push(bg); }
          if (hash(seed, 9, 367) < .5) prop('shrub', x * 4 + dx * 2.3 + dz * t, z * 4 + dz * 2.3 - dx * t, seed, .45, null, 4.55);
          for (let g = 0; g < 3; g++) { const gt = t + (g - 1) * L * .3; grassRows.push({ p: [x * 4 + dx * 1.78 + dz * gt, 4.5, z * 4 + dz * 1.78 - dx * gt], ry: ry + g, s: [.7, .45, 1] }); }
          if (hash(seed, 5, 346) < .4) prop('vines', x * 4 + dx * 1.8 + dz * t, z * 4 + dz * 1.8 - dx * t, Math.atan2(dx, dz), .8 + hash(seed, 6, 347) * .3, 4.55);
        }
        for (let g = 0; g < (phone ? 3 : 7); g++) { const gt = (g - 3) * .52 + (hash(seed, g, 348) - .5) * .5, sc = .55 + hash(seed, g, 349) * .5; for (const r of [0, Math.PI / 2]) grassRows.push({ p: [x * 4 + dx * 1.62 + dz * gt, 0, z * 4 + dz * 1.62 - dx * gt], ry: r + seed, s: [.75 * sc, .55 * sc, 1] }); }
      } else if (!isOpen(nx, nz)) {
        ledge(x * 4 + dx * 2.0, z * 4 + dz * 2.0, Math.atan2(dx, dz), 4.1, .5 + hash(seed, 7, 350) * .9, 4.56, seed + 99);
        for (let v = 0; v < 2; v++) prop('vines', x * 4 + dx * 1.7 + dz * (v - .5) * 1.8, z * 4 + dz * 1.7 - dx * (v - .5) * 1.8, Math.atan2(dx, dz), .75, 4.5);
      }
    }
    if (hash(x, z, 351) < .45) for (let g = 0; g < 3; g++) { const ox = (hash(x, g, 352) - .5) * 3.2, oz = (hash(g, z, 353) - .5) * 3.2; if (Math.min(Math.abs(ox), Math.abs(oz)) < 1.0) continue; for (const r of [0, Math.PI / 2]) grassRows.push({ p: [x * 4 + ox, 0, z * 4 + oz], ry: r + g, s: [.5, .32, 1] }); }
    if (hash(x, z, 354) < .18) for (let i = 0; i < (phone ? 8 : 20); i++) { motePos.push(x * 4 + (hash(x, i, 355) - .5) * 3, 2.2, z * 4 + (hash(i, z, 356) - .5) * 3); moteSeed.push(hash(i, x + z, 357)); }
  }
  // Remove decorations that hung from the roof over tiles that are now open sky (before our own group is added).
  if (openSky) {
    world.updateMatrixWorld(true);
    const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), v = new THREE.Vector3();
    const hanging = () => { if (v.y < 3.0) return false; const tx = Math.round(v.x / 4), tz = Math.round(v.z / 4); return isOpen(tx, tz) && Math.abs(v.x - tx * 4) < 1.7 && Math.abs(v.z - tz * 4) < 1.7; };
    let removed = 0;
    world.traverse(o => {
      if (o.isInstancedMesh) { let changed = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); v.setFromMatrixPosition(m4); if (hanging()) { o.setMatrixAt(i, zero); changed = true; removed++; } } if (changed) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); } }
      else if ((o.isMesh || o.isPoints || o.isSprite || o.isLight) && o.visible) { v.setFromMatrixPosition(o.matrixWorld); if (hanging()) { o.visible = false; removed++; } }
    });
    counts.roofDecorRemoved = removed;
    for (const wdw of windows) { const [cx, cz] = wdw.cell;
      for (let i = 0; i < 3; i++) { const ox = (hash(cx, i, 375) - .5) * 2.4, oz = (hash(i, cz, 376) - .5) * 2.4; warmShaftRows.push({ p: [cx * 4 + ox - SUN.x * 1.6, 3.2, cz * 4 + oz - SUN.z * 1.6], rx: -SUN.z * .5, rz: SUN.x * .5, s: [.55 + hash(i, cx, 377) * .4, 1, .55 + hash(cz, i, 378) * .4] });
        poolRows.push({ p: [cx * 4 + ox, .04, cz * 4 + oz], rx: -Math.PI / 2, rz: i * 2, s: [1.2, 1.2, 1] }); } }
    world.traverse(o => { for (const m of [].concat(o.material || [])) if (m?.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > .6 && !dimmed.has(m)) { dimmed.set(m, m.emissiveIntensity); m.emissiveIntensity *= .3; } });
    world.traverse(o => { if (o.isPointLight && o.visible && !dimmedLights.has(o)) { dimmedLights.set(o, o.intensity); o.intensity *= .35; } });
    counts.glowDimmed = dimmed.size + dimmedLights.size;
    // undergrowth just beyond each forest arcade
    for (const wdw of windows) { const [cx, cz] = wdw.cell, [dx, dz] = wdw.dir;
      for (let i = 0; i < 8; i++) { const ax = (cx + dx) * 4 + (hash(cx, i, 370) - .5) * 7, az = (cz + dz) * 4 + (hash(i, cz, 371) - .5) * 7, k = hash(i, cx + cz, 372); prop(k < .4 ? 'shrub' : k < .7 && !phone ? 'fern' : 'flowers', ax, az, k * 20, .7 + k * .6); } }
  }
  if (treeGeos.length) { const merged = mergeGeometries(treeGeos.map(g => g.index ? g.toNonIndexed() : g)); treeGeos.forEach(g => g.dispose()); own(merged); const m = new THREE.Mesh(merged, cedarBark || barkMat); m.name = 'f1-v8:trees-and-roots'; root_add(m); }
  if (frameGeos.length) {
    const merged = mergeGeometries(frameGeos.map(g => { g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g.index ? g.toNonIndexed() : g; }));
    frameGeos.forEach(g => g.dispose()); merged.computeVertexNormals(); worldUV(merged, .3); own(merged);
    const m = new THREE.Mesh(merged, stoneMat); m.name = 'f1-v8:forest-arcades'; root_add(m);
  }
  for (const [key, { o, list }] of propGroups) {
    const b = new THREE.InstancedMesh(o.geometry, o.material, list.length); list.forEach((mm, i) => b.setMatrixAt(i, mm));
    b.computeBoundingBox(); b.computeBoundingSphere(); b.name = 'f1-v8:prop:' + key.split(':')[0]; root.add(b); propBatches.push({ mesh: b, matrices: list });
  }
  const crownMeshes = [];   // 描画距離で隠す（軽量化 2026-12-05）
  const crownMat = own(new THREE.MeshStandardMaterial({ map: own(leafClusterTexture()), alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .9, metalness: 0 }));
  for (const [, b] of crownBuckets) {
    const g = own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, crownMat); m.name = 'f1-v8:broadleaf-crowns'; m.castShadow = true; m.receiveShadow = true; root.add(m); crownMeshes.push(m);
  }
  counts.crownCards = crownCount.cards;
  if (openSky && !phone) {
    // Invisible in the colour pass (colorWrite off) but casting alpha-tested leaf shadows: dappled sun patches.
    const dappleRows = [];
    for (const [x, z] of openSky.open) for (let i = 0; i < 3; i++) if (hash(x, z, 380 + i) < .62) dappleRows.push({ p: [x * 4 + (hash(z, x, 383 + i) - .5) * 3.2, 6.4 + hash(x, i, 386) * 1.4, z * 4 + (hash(x, z, 389 + i) - .5) * 3.2], rx: -Math.PI / 2, rz: hash(i, x + z, 392) * 6.28, s: [2.6 + hash(x, z, 395) * 1.6, 2.6 + hash(z, x, 396) * 1.6, 1] });
    const dappleMat = own(new THREE.MeshBasicMaterial({ map: crownMat.map, alphaTest: .42, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
    const dm = instanced(cardGeo0, dappleMat, dappleRows, 'f1-v8:dapple-canopy'); if (dm) { dm.castShadow = true; dm.receiveShadow = false; } counts.dappleCards = dappleRows.length;
  }
  ledgeGeos.push(...slabGeos);
  if (ledgeGeos.length) { const merged = mergeGeometries(ledgeGeos.map(g => g.index ? g.toNonIndexed() : g)); ledgeGeos.forEach(g => g.dispose()); merged.computeVertexNormals(); worldUV(merged, .3); own(merged); const m = new THREE.Mesh(merged, stoneMat); m.name = 'f1-v8:broken-ledges'; m.castShadow = m.receiveShadow = true; root.add(m); counts.ledges = ledgeGeos.length; }
  const grassMat = own(new THREE.MeshStandardMaterial({ map: own(grassTexture()), alphaTest: .45, side: THREE.DoubleSide, roughness: .85, metalness: 0 }));
  const grassMesh = instanced(own(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0)), grassMat, grassRows, 'f1-v8:vivid-grass'); counts.grass = grassRows.length;
  if (grassMesh) { const c = new THREE.Color(); grassRows.forEach((_, i) => { const k = hash(i, 5, 360); grassMesh.setColorAt(i, c.setRGB(.95 + k * .25, 1.0, .62 + k * .18)); }); grassMesh.instanceColor.needsUpdate = true; }
  const mossMat = own(new THREE.MeshStandardMaterial({ map: own(mossTexture()), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
  instanced(cardGeo0, mossMat, mossRows, 'f1-v8:moss-carpets');
  const soilMat = own(new THREE.MeshStandardMaterial({ map: own(soilMossTexture()), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
  instanced(cardGeo0, soilMat, soilRows, 'f1-v8:soil-moss-edges'); counts.soilEdges = soilRows.length;
  if (!openSky) { const backGeo = own(new THREE.PlaneGeometry(1, 1)); instanced(backGeo, backMat, backRows, 'f1-v8:forest-backdrop'); }
  else {
    const gt = own(groundTexture()); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; const W = (area.w + 12) * 4, H = (area.h + 12) * 4; gt.repeat.set(W / 6, H / 6);
    const ground = new THREE.Mesh(own(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2)), own(new THREE.MeshStandardMaterial({ map: gt, roughness: 1 })));
    ground.position.set(area.w * 2 - 2, -.04, area.h * 2 - 2); ground.receiveShadow = true; ground.name = 'f1-v8:forest-floor'; root.add(ground);
  }
  const groundGeo = own(new THREE.PlaneGeometry(4, 4)); instanced(groundGeo, groundMat, groundRows, 'f1-v8:niche-ground');
  const flowerGeoB = own(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0)); instanced(flowerGeoB, flowerMatB, flowerRowsB, 'f1-v8:wild-flowers-b');
  const shaftGeo = own(new THREE.CylinderGeometry(wellRadius * .95, wellRadius * 1.35, 4.8, 24, 1, true));
  const shaftMat = own(shaftMaterial(time));
  const shaftMesh = instanced(shaftGeo, shaftMat, shaftRows, 'f1-v8:sun-shafts'); if (shaftMesh) shaftMesh.renderOrder = 5;
  const warmMat = own(shaftMaterial(time)); warmMat.fragmentShader = warmMat.fragmentShader.replace('vec3(1.0,.97,.86),a', 'vec3(1.0,.86,.52),a*1.6');
  const warmMesh = instanced(shaftGeo, warmMat, warmShaftRows, 'f1-v8:window-sun-shafts'); if (warmMesh) warmMesh.renderOrder = 5; counts.windowShafts = warmShaftRows.length;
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
  if (shafts) for (let i = 0; i < (phone ? 1 : 3); i++) { const l = new THREE.SpotLight(0xfff0d0, 0, 10, .62, .85, 1.3); l.position.set(0, -50, 0); root.add(l, l.target); lights.push(l); }
  counts.pointLights = lights.length;
  world.add(root);
  // Dappled sunlight: one shadow-casting sun following the player (PC); phone keeps an unshadowed sun.
  let sunLight = null;
  const priorShadow = renderer && {
    enabled: renderer.shadowMap.enabled, type: renderer.shadowMap.type,
    autoUpdate: renderer.shadowMap.autoUpdate, needsUpdate: renderer.shadowMap.needsUpdate
  };
  if (openSky) {
    sunLight = new THREE.DirectionalLight(0xffeec4, daylightEnvV8(area.f).sun * (phone ? .7 : 1)); root.add(sunLight, sunLight.target);
    if (renderer && !phone) {
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      sunLight.castShadow = true; sunLight.shadow.mapSize.set(1536, 1536);
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // 軽量化：影は毎フレーム描かず、3m 動いたときだけ描き直す
      const c = sunLight.shadow.camera; c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 100;
      sunLight.shadow.bias = -.0006; sunLight.shadow.normalBias = .05;
      world.traverse(o => { if (o.isMesh) { o.receiveShadow = true; const m = Array.isArray(o.material) ? o.material[0] : o.material; if ((!m?.transparent || m?.alphaTest > 0) && !o.name.startsWith('f1-v8:prop:') && !o.userData.v6Grass) o.castShadow = true; } });
      dome.castShadow = dome.receiveShadow = false; root.traverse(o => { if (o.isPoints || o.name === 'f1-v8:sun-shafts' || o.name === 'f1-v8:light-pools' || o.name === 'f1-v8:forest-floor') o.castShadow = false; });
    }
    counts.sunShadows = !!sunLight.castShadow;
  }
  let disposed = false, shadowKey = [NaN, NaN];
  // 軽量化（2026-12-05）：既存の迷宮の部品（mod_* の個別メッシュ、約3700個）も、描画距離（34m）より外は隠す。
  // 自分で隠したものだけ印を付けて戻す（他の処理が隠したものには触らない）
  const FAR_R = 34, farList = [];
  world.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !/mod_/.test((o.name || '') + '|' + (o.parent?.name || ''))) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); o.updateWorldMatrix(true, false);
    const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); farList.push({ o, x: c.x, z: c.z, r: g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() }); });
  counts.farCulled = farList.length;
  let lastX = Infinity, lastZ = Infinity;
  // Keep the full batch bounds. Compact only the drawn prefix of small plants.
  // Large trees, the canopy, arcades and collision geometry stay independent.
  function updateNearbyProps(p) {
    const defaultRange = area.f < 2 ? (phone ? 11 : 16) : (phone ? 12 : 18);
    for (const {mesh, matrices, range = defaultRange} of propBatches) {
      const bounds = mesh.boundingSphere;
      if (Math.hypot(bounds.center.x - p.x, bounds.center.z - p.z) > range + bounds.radius) {
        mesh.visible = false;
        continue;
      }
      let count = 0;
      for (const matrix of matrices) {
        const e = matrix.elements;
        if ((e[12] - p.x) ** 2 + (e[14] - p.z) ** 2 <= range * range) {
          mesh.setMatrixAt(count++, matrix);
        }
      }
      mesh.visible = count > 0;
      mesh.count = count;
      if (count) mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    env: daylightEnvV8(area.f),
    update(seconds, cam = camera) {
      if (disposed) return;
      if (Number.isFinite(seconds)) time.value = seconds;
      const p = cam.position;
      dome.position.copy(p); dome.scale.setScalar(Math.max(8, cam.far * .8));
      if (sunLight) { const snap = 3, px = Math.round(p.x / snap) * snap, pz = Math.round(p.z / snap) * snap;
        if (px !== shadowKey[0] || pz !== shadowKey[1]) { shadowKey = [px, pz]; sunLight.target.position.set(px, 0, pz); sunLight.position.set(px + SUN.x * 50, SUN.y * 50, pz + SUN.z * 50); sunLight.target.updateMatrixWorld(); if (renderer && sunLight.castShadow) renderer.shadowMap.needsUpdate = true; } }
      if (lights.length) {
        const nearest = [...wells.map(([tx, tz]) => [tx * 4, tz * 4, 0]), ...windows.map(w => [w.cell[0] * 4, w.cell[1] * 4, 1])].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z));
        lights.forEach((l, i) => { const w = nearest[i]; if (w) { l.position.set(w[0] - lean.x * 1.5, 4.7, w[1] - lean.z * 1.5); l.target.position.set(w[0] + lean.x, 0, w[1] + lean.z); l.intensity = w[2] ? 140 : 70; l.color.setHex(w[2] ? 0xffd890 : 0xfff0d0); if (w[2]) l.position.y = 7.5; } else l.intensity = 0; });
      }
      if ((lastX - p.x) ** 2 + (lastZ - p.z) ** 2 < 1) return;
      lastX = p.x;
      lastZ = p.z;
      updateNearbyProps(p);
      for (const f of farList) { const far = Math.hypot(f.x - p.x, f.z - p.z) - f.r > FAR_R;
        if (far) { if (f.o.visible) { f.o.visible = false; f.o.userData.f1v8Far = true; } } else if (f.o.userData.f1v8Far) { f.o.visible = true; delete f.o.userData.f1v8Far; } }
      for (const m of crownMeshes) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - p.x, s.center.z - p.z) < 40 + s.radius; }
    },
    info: () => ({ version: 8, iteration: openSky ? 5 : 4, floor: area.f, courtyardCount: openSky?.courtyards.length ?? 0, openTiles: (openSky?.open || []).map(t => t.slice()), openings: wells.map(w => w.slice()), windows: windows.map(w => ({ tile: w.tile.slice(), dir: w.dir.slice() })), wellRadius, counts, disposed }),
    dispose() { if (disposed) return; disposed = true; for (const f of farList) if (f.o.userData.f1v8Far) { f.o.visible = true; delete f.o.userData.f1v8Far; } dimmed.forEach((v, m) => { m.emissiveIntensity = v; }); dimmedLights.forEach((v, l) => { l.intensity = v; }); if (sunLight?.castShadow && renderer) { Object.assign(renderer.shadowMap, priorShadow); world.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; }); } sunLight?.dispose(); root.removeFromParent(); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); lights.forEach(l => l.dispose()); owned.forEach(x => x.dispose()); held.forEach(h => h.release()); root.clear(); },
  };
}

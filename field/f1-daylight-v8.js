/* First-stratum daylight V8 (review flag only).
   Sky through roof wells, sun shafts and floor light pools, canopy leaves and vines
   at the well rims, sunlit flowers and drifting pollen. Procedural canvas textures;
   no new GLB, no map/object/save changes. Fixed light count, instanced cards. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { firstLayerTransition } from './f1-transition-v7.js';

const ENV = [
  { background: 0xa8cbe6, fog: { color: 0xadc6d2, density: .014 }, hemi: { sky: 0xcfe6ff, ground: 0x76905a, high: 1.85, low: 2.15 }, exposure: 1.48, fill: { color: 0xe6eef4, intensity: .24 }, far: 48 },
  { background: 0x9fc2dc, fog: { color: 0xa0bccb, density: .018 }, hemi: { sky: 0xc8e0f7, ground: 0x687d4c, high: 1.65, low: 1.95 }, exposure: 1.44, fill: { color: 0xe2eaf0, intensity: .23 }, far: 48 },
  { background: 0x93b6cf, fog: { color: 0x93b0bd, density: .026 }, hemi: { sky: 0xbcd6ea, ground: 0x627348, high: 1.6, low: 1.9 }, exposure: 1.44, fill: { color: 0xdfe6ea, intensity: .22 }, far: 40 },
];
export function daylightEnvV8(floor) { return { ...ENV[Math.max(0, Math.min(2, floor))], daylight: true }; }

const SUN = new THREE.Vector3(.35, .85, .4).normalize();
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
void main(){vec3 d=normalize(vDir);float y=clamp(d.y,0.0,1.0);
 vec3 c=mix(vec3(.50,.70,.88),vec3(.05,.22,.68),pow(y,.55));
 vec2 uv=d.xz/(d.y+.28)*1.1+vec2(time*.005,time*.0025);
 float base=fbm(uv),cl=smoothstep(.48,.74,base)*smoothstep(.06,.35,y);
 vec2 toSun=normalize(sun.xz+vec2(1e-4));float lit=clamp((base-fbm(uv+toSun*.09))*5.0+.62,0.0,1.0);
 vec3 cloud=mix(vec3(.60,.67,.80),vec3(1.0,.995,.98),lit);
 c=mix(c,cloud,cl*.95);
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
  let wells = openings, wellRadius = 1.7, shafts = true;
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
  function prop(name, x, z, ry, s, top = null) {
    const src = props.get(name); if (!src) return false;
    const box = propBox.get(name), y = top === null ? -box.min.y * s : top - box.max.y * s;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));
    const inv = src.matrixWorld.clone().invert(), chunk = Math.floor(x / 16) + ':' + Math.floor(z / 16);
    src.traverse(o => { if (!o.isMesh) return; const key = name + ':' + o.uuid + ':' + chunk; if (!propGroups.has(key)) propGroups.set(key, { o, list: [] }); propGroups.get(key).list.push(m.clone().multiply(inv).multiply(o.matrixWorld)); });
    counts.props[name] = (counts.props[name] || 0) + 1; return true;
  }
  let cedarBark = null;
  props.get('cedar')?.traverse(o => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.name === 'cedar_weathered_bark') cedarBark = m; });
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
  const backMat = own(new THREE.MeshBasicMaterial({ map: backTex, fog: false, toneMapped: false, color: 0xa9b8b4 }));
  const groundMat = own(new THREE.MeshStandardMaterial({ color: 0x55703a, roughness: 1 }));
  let stoneMat = null;
  for (const wall of world.children) {
    if (stoneMat || !wall.userData?.firstStratumNativeWall) continue;
    wall.traverse(o => { if (!stoneMat && o.isMesh) stoneMat = Array.isArray(o.material) ? o.material[0] : o.material; });
  }
  stoneMat ||= own(new THREE.MeshStandardMaterial({ color: 0x7d8576, roughness: .95 }));

  const shaftRows = [], poolRows = [], leafRows = [], vineRows = [], flowerRows = [], motePos = [], moteSeed = [], mossRows = [];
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
  const isWalk = (x, z) => walk.has(x + ',' + z), wellSet = new Set(wells.map(w => w.join(',')));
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
    treeGeos.push(new THREE.TubeGeometry(curve, 16, radius, 6, false)); counts.roots++;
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
      trunk(cx, cz, r, 5.4, seed * 20); counts.trees++;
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
        else if (k < (c += rate.moss)) { mossRows.push({ p: [px(1.35), .02, pz(1.35)], rx: -Math.PI / 2, rz: ry, s: [1.3, 1.3, 1] }); }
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
    for (const [bx, bz] of [[dx, dz], [dz, -dx], [-dz, dx]]) backRows.push({ p: [cx + bx * 1.98, 3.0, cz + bz * 1.98], ry: Math.atan2(-bx, -bz), s: [4.1, 6.4, 1] });
    if (!prop('cedar', cx + dx * .7 + side[0] * .6, cz + dz * .7 + side[1] * .6, hash(tx, tz, 190) * 6.28, .62)) trunk(cx + dx * .8, cz + dz * .8, .55, 6.4, tx + tz);
    counts.trees++;
    prop('log', cx + dx * .2 - side[0] * .2, cz + dz * .2 - side[1] * .2, ry + Math.PI / 2 + .3, .62);
    prop('boulder', cx + dx * 1.2 - side[0] * 1.25, cz + dz * 1.2 - side[1] * 1.25, hash(tz, tx, 191) * 6, .42);
    prop('cedar', cx + dx * 1.45 - side[0] * 1.2, cz + dz * 1.45 - side[1] * 1.2, hash(tz, tx, 194) * 6.28, .5);
    for (let i = 0; i < 5; i++) { const t = (i - 2) * .85; prop(i % 2 ? 'fern' : 'shrub', cx + dx * 1.7 + side[0] * t, cz + dz * 1.7 + side[1] * t, i * 1.9 + tx, i % 2 ? 1.0 : .85); }
    for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1; prop('shrub', cx + side[0] * 1.7 * sd + dx * .4, cz + side[1] * 1.7 * sd + dz * .4, i * 2.4 + tz, .8); }
    for (let i = 0; i < 9; i++) { const ox = (hash(tx, tz, 120 + i) - .5) * 3.2, oz = (hash(tz, tx, 140 + i) - .45) * 3.0, k = hash(i, tx + tz, 160); const px = cx + side[0] * ox + dx * oz, pz = cz + side[1] * ox + dz * oz;
      if (k < .35) prop('shrub', px, pz, k * 20, .6 + k); else if (k < .55 && !phone) prop('fern', px, pz, k * 20, .9); else prop('flowers', px, pz, k * 20, 1.0 + k * .4); counts.bushes++; }
    for (let i = 0; i < 4; i++) mossRows.push({ p: [cx + (hash(tx, i, 192) - .5) * 2.6, .015, cz + (hash(i, tz, 193) - .5) * 2.6], rx: -Math.PI / 2, rz: i * 1.7, s: [2.2, 2.2, 1] });
    for (let i = 0; i < (phone ? 6 : 12); i++) { const a = i / 12 * Math.PI * 2; leafRows.push({ p: [cx + Math.cos(a) * 1.4, 4.6 + hash(i, tx, 170) * .6, cz + Math.sin(a) * 1.4], ry: -a, s: [1.6, 1.4, 1] }); counts.canopyCards++; }
    for (let i = 0; i < motesPerWell; i++) { motePos.push(cx + (hash(tx, i, 180) - .5) * 3, 2.2, cz + (hash(i, tz, 181) - .5) * 3); moteSeed.push(hash(i, tx, 182)); }
  }
  if (treeGeos.length) { const merged = mergeGeometries(treeGeos.map(g => g.index ? g.toNonIndexed() : g)); treeGeos.forEach(g => g.dispose()); own(merged); const m = new THREE.Mesh(merged, cedarBark || barkMat); m.name = 'f1-v8:trees-and-roots'; root_add(m); }
  if (frameGeos.length) {
    const merged = mergeGeometries(frameGeos.map(g => { g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g.index ? g.toNonIndexed() : g; }));
    frameGeos.forEach(g => g.dispose()); merged.computeVertexNormals(); worldUV(merged, .3); own(merged);
    const m = new THREE.Mesh(merged, stoneMat); m.name = 'f1-v8:forest-arcades'; root_add(m);
  }
  for (const [key, { o, list }] of propGroups) {
    const b = new THREE.InstancedMesh(o.geometry, o.material, list.length); list.forEach((mm, i) => b.setMatrixAt(i, mm));
    b.computeBoundingBox(); b.computeBoundingSphere(); b.name = 'f1-v8:prop:' + key.split(':')[0]; root.add(b); propBatches.push(b);
  }
  const mossMat = own(new THREE.MeshStandardMaterial({ map: own(mossTexture()), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
  instanced(cardGeo0, mossMat, mossRows, 'f1-v8:moss-carpets');
  const backGeo = own(new THREE.PlaneGeometry(1, 1)); instanced(backGeo, backMat, backRows, 'f1-v8:forest-backdrop');
  const groundGeo = own(new THREE.PlaneGeometry(4, 4)); instanced(groundGeo, groundMat, groundRows, 'f1-v8:niche-ground');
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
  if (shafts) for (let i = 0; i < (phone ? 1 : 3); i++) { const l = new THREE.SpotLight(0xfff0d0, 0, 10, .62, .85, 1.3); l.position.set(0, -50, 0); root.add(l, l.target); lights.push(l); }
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
        lights.forEach((l, i) => { const w = nearest[i]; if (w) { l.position.set(w[0] - lean.x * 1.5, 4.7, w[1] - lean.z * 1.5); l.target.position.set(w[0] + lean.x, 0, w[1] + lean.z); l.intensity = 70; } else l.intensity = 0; });
      }
      for (const b of propBatches) { const s = b.boundingSphere; b.visible = Math.hypot(s.center.x - p.x, s.center.z - p.z) < 34 + s.radius; }
    },
    info: () => ({ version: 8, floor: area.f, openings: wells.map(w => w.slice()), windows: windows.map(w => ({ tile: w.tile.slice(), dir: w.dir.slice() })), wellRadius, counts, disposed }),
    dispose() { if (disposed) return; disposed = true; root.removeFromParent(); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); lights.forEach(l => l.dispose()); owned.forEach(x => x.dispose()); held.forEach(h => h.release()); root.clear(); },
  };
}

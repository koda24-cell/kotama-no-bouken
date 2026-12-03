/* First-stratum daylight V8 (review flag only).
   Sky through roof wells, sun shafts and floor light pools, canopy leaves and vines
   at the well rims, sunlit flowers and drifting pollen. Procedural canvas textures;
   no new GLB, no map/object/save changes. Fixed light count, instanced cards. */
import * as THREE from 'three';

const ENV = [
  { background: 0xa8cbe6, fog: { color: 0xb2cdb6, density: .018 }, hemi: { sky: 0xd4ebfb, ground: 0x7f8f55, high: 1.75, low: 2.05 }, exposure: 1.48, fill: { color: 0xffeccc, intensity: .3 }, far: 48 },
  { background: 0x9fc2dc, fog: { color: 0xa3bfa8, density: .022 }, hemi: { sky: 0xcbe3f2, ground: 0x76854f, high: 1.7, low: 2.0 }, exposure: 1.46, fill: { color: 0xf6e8cc, intensity: .28 }, far: 48 },
  { background: 0x93b6cf, fog: { color: 0x93ad98, density: .03 }, hemi: { sky: 0xc0d9e4, ground: 0x6c7b4c, high: 1.65, low: 1.95 }, exposure: 1.46, fill: { color: 0xeee2c8, intensity: .26 }, far: 40 },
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
 gl_FragColor=vec4(vec3(1.0,.94,.76),a);}` });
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
export async function buildFirstLayerDaylightV8({ world, area, openings, walkTiles, camera, phone = false }) {
  let wells = openings, wellRadius = 1.5, shafts = true;
  if (area.f >= 2) {
    const r = await fetch(new URL('../assets/3d/dungeons/b1_sacred_forest_candidates/scene/game-layout-v6.json', import.meta.url));
    if (!r.ok) throw Error('F3 layout unavailable for daylight');
    wells = (await r.json()).closedRuinsV3?.roof?.openings || []; wellRadius = 1.0; shafts = false; // V5 sun shafts already exist on 3F
  }
  const root = new THREE.Group(); root.name = 'f1-v8:daylight';
  const time = { value: 0 }, owned = [], walk = new Set(walkTiles.map(t => t.join(',')));
  const own = x => { owned.push(x); return x; };
  const counts = { wells: wells.length, shafts: 0, pools: 0, canopyCards: 0, vines: 0, flowers: 0, motes: 0, pointLights: 0 };
  const dummy = new THREE.Object3D();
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
  const shaftGeo = own(new THREE.CylinderGeometry(wellRadius * .95, wellRadius * 1.35, 4.8, 24, 1, true));
  const shaftMat = own(shaftMaterial(time));
  const shaftMesh = instanced(shaftGeo, shaftMat, shaftRows, 'f1-v8:sun-shafts'); if (shaftMesh) shaftMesh.renderOrder = 5;
  const poolGeo = own(new THREE.PlaneGeometry(3.6, 3.6));
  const poolMat = own(new THREE.MeshBasicMaterial({ map: poolTex, color: 0xfff1c8, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  instanced(poolGeo, poolMat, poolRows, 'f1-v8:light-pools');
  const cardGeo = own(new THREE.PlaneGeometry(1, 1));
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
    info: () => ({ version: 8, floor: area.f, openings: wells.map(w => w.slice()), wellRadius, counts, disposed }),
    dispose() { if (disposed) return; disposed = true; root.removeFromParent(); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); lights.forEach(l => l.dispose()); owned.forEach(x => x.dispose()); root.clear(); },
  };
}

// PORT=8032 CHROMIUM_PATH=/usr/bin/chromium node tools/b2-3d/test-rime.cjs
// Serve the game on loopback first. Use the game's pinned Three.js through its import map.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function verifyGeometry() {
  const { makeProcedural, canGrowRime, footingY, shallowWater, lightBed, dressArch, makeSpringArch } = await import('./field/field-3d-b2-water.js');
  const { Vector3, Mesh, Raycaster, MeshBasicMaterial, DoubleSide } = await import('three');
  const proc = makeProcedural();
  const check = (ok, name) => { if (!ok) throw new Error(name); };
  const material = new MeshBasicMaterial({ side: DoubleSide });
  for (const t of ['<', '>', '~', '#']) check(!canGrowRime(t, 'path', false, false, false), t);
  for (const role of ['fixed', 'bridge', 'template', 'setpiece-watergate', 'backdrop-slot']) {
    check(!canGrowRime('.', role, false, false, false), role);
  }
  for (const t of ['.', '*']) {
    check(canGrowRime(t, 'path', false, false, false), 'ordinary floor');
    for (const blockers of [[true, false, false], [false, true, false], [false, false, 'up']]) {
      check(!canGrowRime(t, 'path', ...blockers), 'occupied, bridge or fall');
    }
  }
  let maxZ = 0, count = 0;
  for (const high of [false, true]) for (let i = 0; i < 64; i++) {
    const args = [4 * i, 18, (i % 4) * Math.PI / 2, 4, i * 57.9, high];
    const a = proc.continuousWall(...args), b = proc.continuousWall(...args);
    check(a.parts.length === 2 && a.parts[0].mat === a.parts[1].mat, 'same batch');
    const wall = new Mesh(a.parts[0].geo, material);
    const ice = a.parts[1].geo, p = ice.attributes.position;
    check(p.count === (high ? 6 : 4) * 14, 'quality budget');
    for (const [name, attr] of Object.entries(ice.attributes)) {
      const again = b.parts[1].geo.attributes[name];
      check(attr.array.every((x, j) => Number.isFinite(x) && x === again.array[j]), 'determinism ' + name);
    }
    for (let j = 0; j < p.count; j++) {
      maxZ = Math.max(maxZ, p.getZ(j));
      check(p.getZ(j) <= 0.65 && Math.abs(p.getX(j)) <= 2 && p.getY(j) > 0, 'clearance');
    }
    // The wall must cross the interior of every root ring, not just touch its bounding box.
    for (let j = 0; j < p.count; j += 14) {
      const ray = new Raycaster(new Vector3(p.getX(j), p.getY(j + 1), 1), new Vector3(0, 0, -1));
      const z = ray.intersectObject(wall)[0]?.point.z;
      check(z > p.getZ(j + 9) && z < p.getZ(j + 3), 'disconnected ice');
      count++;
    }
    for (const piece of [a, b]) for (const part of piece.parts) part.geo.dispose();
  }
  // Use actual triangles, including the two halves of each plane quad, as the height reference.
  let samples = 0, maxError = 0;
  for (const [tx, tz] of [[0,0], [14,9], [9,3], [16,3]]) {
    const bed = new Mesh(proc.shallowBed(tx * 4, tz * 4).parts[0].geo, material);
    bed.position.set(tx * 4, 0, tz * 4);
    bed.updateMatrixWorld();
    for (let i = 0; i < 100; i++) {
      const x = tx * 4 + Math.sin(i * 73) * 1.98, z = tz * 4 + Math.cos(i * 11) * 1.98;
      const hit = new Raycaster(new Vector3(x, 1, z), new Vector3(0,-1,0)).intersectObject(bed)[0];
      maxError = Math.max(maxError, Math.abs(hit.point.y - footingY(x, z, true)));
      samples++;
    }
    bed.geometry.dispose();
  }
  check(maxError < 0.00001, 'bed interpolation');
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (let v = 0; v < 3; v++) {
      const shore = proc.shoreline(12, 8, yaw, v).parts[0].geo;
      shore.rotateY(yaw).translate(12, 0, 8);
      const p = shore.attributes.position;
      for (let i = 0; i < 25; i++) {
        check(p.getY(i) < footingY(p.getX(i), p.getZ(i), false), 'land edge');
        const end = i + 150;
        check(p.getY(end) < footingY(p.getX(end), p.getZ(end), true), 'submerged edge');
      }
      shore.dispose();
    }
  }
  for (const piece of proc.frostLedges) for (const part of piece.parts) {
    part.geo.computeBoundingBox();
    check(part.geo.boundingBox.min.y * 0.78 - 0.015 < -0.37, 'unsupported ledge');
  }
  const arches = [];
  for (const high of [false, true]) {
    const a = makeSpringArch(high), b = makeSpringArch(high);
    check(a.transient && a.parts.length === 3, 'arch batch');
    const footings = new Set(), hits = [];
    // A line just off the central axis avoids the exact tips of the facets.
    const ray = new Raycaster(new Vector3(0.002, 4, 0.001), new Vector3(0,-1,0));
    let clearance = 2, triangles = 0;
    for (const [i, { geo, mat }] of a.parts.entries()) {
      for (const [key, attr] of Object.entries(geo.attributes)) {
        const again = b.parts[i].geo.attributes[key];
        check(attr.array.every((v,j) => Number.isFinite(v) && v === again.array[j]), mat + ' ' + key);
      }
      const p = geo.attributes.position;
      triangles += p.count / 3;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j), z = p.getZ(j);
        // The model is rotated -45 degrees at the junction of four 4m cells.
        clearance = Math.min(clearance, 2 - (Math.abs(x) + Math.abs(z)) / Math.SQRT2);
        if (mat === 'spring:stone' && p.getY(j) < -0.4) footings.add(Math.sign(x));
      }
      ray.intersectObject(new Mesh(geo, material), false, hits);
    }
    check(clearance > 0.8 && footings.has(-1) && footings.has(1), 'arch footings and clearance');
    // Follow overlapping surfaces from the keystone down through the mount and the drop.
    let depth = 0;
    for (const hit of hits) {
      if (hit.point.y < 1.40) break;
      depth += hit.face.normal.y > 0 ? 1 : -1;
      check(depth > 0, 'gap in crystal suspension at ' + hit.point.y);
    }
    check(depth > 0 && triangles <= (high ? 5200 : 3600), 'arch geometry budget');
    arches.push({ high, triangles, clearance });
    for (const piece of [a, b]) for (const part of piece.parts) part.geo.dispose();
  }
  // Render two times at both quality levels. The fallback water must still be opaque.
  const { Scene, PerspectiveCamera, WebGLRenderer, MeshStandardMaterial, BoxGeometry } = await import('three');
  const src = new BoxGeometry(0.72, 3.5, 0.92).translate(0, 1.75, 0).toNonIndexed();
  const pillar = { tag: 'Ancient_Arch_Pier_0', geo: src };
  dressArch({ parts: [pillar] });
  const stone = pillar.geo.attributes.position.array;
  check(stone.length > src.attributes.position.array.length, 'empty relief');
  check(src.attributes.position.array.every((v,i) => stone[i] === v), 'lost pier vertices');
  check(stone.every(Number.isFinite), 'invalid arch');
  const surface = new MeshStandardMaterial();
  const time = { value: 0 };
  check(shallowWater(surface, true, time) === surface && !surface.transparent, 'opaque fallback');
  surface.transparent = true;
  const scene = new Scene(), camera = new PerspectiveCamera(50, 2, 0.1, 20);
  camera.position.set(0, 1.5, 2.3);
  camera.lookAt(0, 0, 0);
  const renderer = new WebGLRenderer();
  renderer.setSize(128, 64);
  const water = new Mesh(proc.poolFull.parts[0].geo, surface);
  scene.add(water);
  const frame = t => {
    time.value = t;
    renderer.render(scene, camera);
    const gl = renderer.getContext(), data = new Uint8Array(128 * 64 * 4);
    gl.readPixels(0, 0, 128, 64, gl.RGBA, gl.UNSIGNED_BYTE, data);
    check(gl.getError() === gl.NO_ERROR, 'WebGL error');
    return data;
  };
  const animation = [];
  for (const high of [false, true]) {
    water.material = shallowWater(surface, high, time);
    const a = frame(0), b = frame(1);
    const changed = a.reduce((n,v,i) => n + (Math.abs(v - b[i]) > 3 ? 1 : 0), 0);
    check(changed > 500, 'static shallows');
    animation.push(changed);
    water.material.dispose();
  }
  // Compile the bed separately so broken GLSL cannot be masked by the surface animation.
  water.geometry = proc.shallowBed(0, 0).parts[0].geo;
  water.material = new MeshStandardMaterial();
  lightBed(water.material, time);
  const bedA = frame(0), bedB = frame(1);
  const bedChanges = bedA.reduce((n,v,i) => n + (Math.abs(v - bedB[i]) > 3 ? 1 : 0), 0);
  check(bedChanges > 500, 'static caustics');
  water.geometry.dispose();
  water.material.dispose();
  renderer.dispose();
  surface.dispose();
  material.dispose();
  const floor = (x,z) => proc.continuousGround(x, z, 4).parts[0].geo;
  const center = floor(0,0), east = floor(4,0), south = floor(0,4);
  for (let j = 0; j < 11; j++) {
    for (const [a, g, b] of [[11*j+10, east, 11*j], [110+j, south, j]]) {
      for (const key of ['position', 'normal', 'color']) {
        const v = new Vector3().fromBufferAttribute(center.attributes[key], a);
        const w = new Vector3().fromBufferAttribute(g.attributes[key], b);
        check(key === 'position' ? v.y === w.y : v.equals(w), 'tile seam ' + key);
      }
    }
  }
  return { count, maxZ, seamPairs: 22, samples, maxError, animation, bedChanges, arches };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('http://127.0.0.1:' + Number(process.env.PORT || 8000) + '/index.html?skipOpening', { timeout: 90000 });
    const result = await page.evaluate(verifyGeometry);
    assert.deepEqual(errors, []);
    console.log('B2-RIME-001/003/004/005 geometry and shader checks passed', result);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });

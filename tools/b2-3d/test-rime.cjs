// PORT=8032 CHROMIUM_PATH=/usr/bin/chromium node tools/b2-3d/test-rime.cjs
// Serve the game on loopback first. Use the game's pinned Three.js through its import map.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function verifyGeometry() {
  const { makeProcedural, canGrowRime } = await import('./field/field-3d-b2-water.js');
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
  return { count, maxZ, seamPairs: 22 };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto('http://127.0.0.1:' + Number(process.env.PORT || 8000) + '/index.html?skipOpening', { timeout: 90000 });
    const result = await page.evaluate(verifyGeometry);
    assert.deepEqual(errors, []);
    console.log('B2-RIME-001 passed', result);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });

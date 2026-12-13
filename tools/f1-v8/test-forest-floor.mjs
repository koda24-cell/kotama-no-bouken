// Run against a local game server. Uses the game's pinned Three.js import map.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const port = Number(process.env.PORT || 8000);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + port + '/index.html?skipOpening');
  const results = await page.evaluate(async () => {
    const {forestMargins, marginGeometry, chooseWallWindowsV8} =
      await import('./field/f1-daylight-v8.js');
    const {Vector3} = await import('three');
    const results = [];
    for (const f of [0, 1, 2]) {
      const a = fieldArea(1, f), tiles = [];
      for (let z = 0; z < a.h; z++) for (let x = 0; x < a.w; x++) {
        if (!fieldCharSolid(a, fieldTileAt(a, x, z))) tiles.push([x, z]);
      }
      const windows = chooseWallWindowsV8(a, tiles, (x, z) => fieldTileAt(a, x, z) === '#', a.objects);
      const reserved = new Set(a.objects.map(o => [o.tx, o.ty].join(',')));
      for (const mobile of [false, true]) {
        const rows = forestMargins(a, tiles, windows, mobile);
        if (JSON.stringify(rows) !== JSON.stringify(forestMargins(a, tiles, windows, mobile))) {
          throw Error('Unstable placement');
        }
        for (const [kind, items] of Object.entries(rows)) {
          const geo = marginGeometry(kind, mobile);
          const pos = geo.attributes.position;
          const vertex = new Vector3(), up = new Vector3(0, 1, 0);
          let clearance = 2;
          for (const {p, ry, s} of items) {
            const x = Math.round(p[0] / 4), z = Math.round(p[2] / 4);
            if (reserved.has([x, z].join(','))) throw Error('Object overlap');
            for (let i = 0; i < pos.count; i++) {
              vertex.fromBufferAttribute(pos, i).multiply(new Vector3(...s)).applyAxisAngle(up, ry);
              if (!Number.isFinite(vertex.lengthSq())) throw Error('Invalid vertex');
              if (vertex.y + p[1] > 2.4) continue;
              const alongX = Math.abs(p[0] - x * 4) > Math.abs(p[2] - z * 4);
              const offset = alongX ? vertex.x + p[0] - x * 4 : vertex.z + p[2] - z * 4;
              clearance = Math.min(clearance, Math.abs(offset));
            }
          }
          geo.dispose();
          results.push({floor: f + 1, mobile, kind, count: items.length, clearance});
        }
      }
    }
    return results;
  });
  assert.deepEqual(errors, []);
  for (const result of results) {
    assert.ok(result.clearance >= .9, JSON.stringify(result));
    assert.ok(result.floor === 3 ? result.count === 0 : result.count > 0);
  }
  console.table(results);
} finally {
  await browser.close();
}

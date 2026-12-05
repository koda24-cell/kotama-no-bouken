/* Same-pose screenshots of the first stratum: current normal view vs daylight V8 (flag).
   Usage: python3 -m http.server 8000 & F1V8_OUT=shots node tools/f1-v8/verify-daylight.mjs */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const out = process.env.F1V8_OUT || 'f1-v8-shots';
const quality = process.env.F1V8_QUALITY || 'high';
fs.mkdirSync(out, {recursive: true});
const report = {quality, floors: [], errors: [], passed: false};
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
try {
  const context = await browser.newContext({viewport: {width: 1280, height: 800}, deviceScaleFactor: 1});
  await context.route(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.180\.0\/(.*)/, async route => {
    const match = route.request().url().match(/three@0\.180\.0\/(.*)$/), root = path.resolve('node_modules/three'), file = path.resolve(root, match[1].split('?')[0]);
    if (!file.startsWith(root + path.sep)) return route.abort();
    await route.fulfill({path: file, contentType: 'text/javascript'});
  });
  await context.addInitScript(q => {
    const old = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) { if (this === localStorage && (key === 'fantasyRpgSave' || /^kotamaSaveSlot\d+$/.test(String(key)))) return; return old.call(this, key, value); };
    localStorage.setItem('kotama.field3d.quality', q); localStorage.setItem('kotama.field3d.maxFps', '20');
    localStorage.setItem('kotamaAudioSettings', JSON.stringify({bgmEnabled: false, seEnabled: false, bgmVolume: 0, seVolume: 0}));
  }, quality);
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && /THREE\.WebGLProgram|shader error/i.test(m.text())) report.errors.push(m.text()); });
  await page.goto('http://127.0.0.1:8000/index.html?skipOpening', {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => typeof fieldEnterArea === 'function' && window.KotamaField3D?.gameReviewState, null, {timeout: 180000});
  await page.evaluate(() => {
    window.persistAutoSave = () => true;
    try { tutorialFinish(); tutorialClose(); } catch {}
    tutorialState.phase = 'complete'; tutorialState.completed = true; tutorialState.started = false;
    document.querySelectorAll('#tutorial-overlay').forEach(el => el.hidden = true);
    document.body.classList.remove('tutorial-home-focus', 'tutorial-active');
    state.firstStageStarted = true; state.maxUnlockedStage = 5;
    fieldState.flags.prologue = true; fieldState.flags['labyrinth-tutorial'] = true;
    for (let f = 0; f < 3; f++) fieldState.flags['floor:1-' + f] = true;
    if (typeof eventRead !== 'undefined') for (const e of stageEvents || []) eventRead[e.id] = true;
    fieldState.nextEncounter = 1000000; fieldState.steps = 0;
  });
  const waitBuilt = (f, daylight) => page.waitForFunction(({f, daylight}) => {
    const api = window.KotamaField3D, d = api.gameReviewState();
    return api.active() && d.builtKey === '1-' + f && !d.buildingKey && (daylight ? !!(d.daylightV8Info || d.daylightV8Error) : !d.daylightV8Info);
  }, {f, daylight}, {timeout: 240000});
  const setMode = async (f, daylight) => {
    await page.evaluate(on => { window.KotamaF1Daylight = on; }, daylight);
    await page.waitForFunction(() => window.KotamaField3D.rebuild(), null, {timeout: 120000, polling: 500});
    await waitBuilt(f, daylight);
  };
  const stand = async pose => {
    await page.evaluate(({x, z, dir}) => { const p = fieldTileCenter(x, z); fieldState.x = p.x; fieldState.y = p.y; fieldState.dir = dir; fieldState.positioned = true; fieldState.view = null; fieldState.stepUntil = 0; fieldState.triggerTile = x + ',' + z; fieldUpdateVision(true); fieldUpdateNear(); KotamaField3D.build(); }, pose);
    await page.waitForFunction(({x, z}) => { const p = KotamaField3D.gameReviewState().camera?.position; return p && Math.hypot(p[0] - x * 4, p[2] - z * 4) < 2; }, pose, {timeout: 120000});
    await page.waitForTimeout(1500);
  };
  for (const f of [0, 1, 2]) {
    await page.evaluate(async f => { await fieldEnterArea(1, {floor: f, adminSkip: true, fromHome: f === 0}); }, f);
    for (let i = 0; i < 90; i++) {
      const busy = await page.evaluate(() => { if (fieldDialogTyping) { fieldDialogTyping(); return true; } if (fieldDialogAdvance) { const next = fieldDialogAdvance; fieldDialogAdvance = null; next(); return true; } if (fieldChoiceState) { fieldChoiceState.done(fieldChoiceState.count - 1); return true; } for (const el of document.querySelectorAll('#story-event')) if (!el.hidden) el.querySelector('button')?.click(); return false; });
      if (!busy) break; await page.waitForTimeout(80);
    }
    await waitBuilt(f, false);
    await setMode(f, true);
    const lit = await page.evaluate(() => KotamaField3D.gameReviewState());
    assert.equal(lit.daylightV8Error, null, 'daylight build error on floor ' + (f + 1));
    const poses = await page.evaluate(({openings, windows}) => {
      const geo = KotamaField3D.natureGeometryReview(), walk = new Set(geo.walkTiles.map(t => t.join(',')));
      const w = (x, z) => walk.has(x + ',' + z), dirs = [['up', 0, -1], ['right', 1, 0], ['down', 0, 1], ['left', -1, 0]];
      const along = geo.walkTiles.map(([x, z]) => ({x, z, dir: w(x, z - 1) && w(x, z + 1) ? 'up' : w(x - 1, z) && w(x + 1, z) ? 'right' : null})).filter(p => p.dir);
      const result = {corridor: along[Math.floor(along.length * .45)]};
      outer: for (const [ox, oz] of openings) for (const [dir, dx, dz] of dirs) {
        if (w(ox - dx, oz - dz) && w(ox - 2 * dx, oz - 2 * dz)) { result.toward_sky = {x: ox - 2 * dx, z: oz - 2 * dz, dir}; result.under_sky = {x: ox - dx, z: oz - dz, dir}; break outer; }
      }
      const names = {'0,-1': 'up', '1,0': 'right', '0,1': 'down', '-1,0': 'left'};
      if (windows[0]) result.forest_window = {x: windows[0].tile[0], z: windows[0].tile[1], dir: names[windows[0].dir.join(',')]};
      return result;
    }, {openings: lit.daylightV8Info.openings, windows: lit.daylightV8Info.windows || []});
    const floor = {floor: f + 1, poses, daylight: lit.daylightV8Info, environment: {daylight: lit.environment}};
    for (const mode of ['daylight', 'current']) {
      if (mode === 'current') { await setMode(f, false); floor.environment.current = (await page.evaluate(() => KotamaField3D.gameReviewState())).environment; }
      for (const [name, pose] of Object.entries(poses)) {
        if (!pose) continue;
        await stand(pose);
        await page.screenshot({path: `${out}/${f + 1}f-${name}-${mode}.png`, timeout: 120000});
      }
    }
    report.floors.push(floor);
    console.log('FLOOR', f + 1, JSON.stringify({poses, counts: lit.daylightV8Info.counts, env: floor.environment}));
  }
  assert.deepEqual(report.errors, []);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k === 'fantasyRpgSave' || /^kotamaSaveSlot\d+$/.test(k))), []);
  report.passed = true;
} finally { fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 2)); await browser.close(); }

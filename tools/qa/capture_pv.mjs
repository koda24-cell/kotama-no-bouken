// node capture_pv.mjs http://127.0.0.1:8000 pv.json NEW_OUTPUT_DIRECTORY
// Audio entries: { "file": "licensed.wav", "frame": 24, "gain": 0.5 } relative to plan.
import { createRequire } from 'node:module';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const [base, plan, out] = process.argv.slice(2);
const url = new URL('/index.html?skipOpening', base);
if (url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) {
  throw new Error('Local game server required');
}
const { height, fps, frames, cuts, audio = [] } = JSON.parse(await readFile(plan, 'utf8'));
const validFrame = n => Number.isInteger(n) && n >= 0 && n < frames;
if (![720, 1080, 2160].includes(height) || ![24, 25, 30, 60].includes(fps)
    || !Number.isInteger(frames) || frames < 1 || frames > fps * 60
    || cuts[0]?.frame !== 0 || !Array.isArray(audio)) throw new Error('Invalid plan');
const screens = new Map();
for (const { frame, screen } of cuts) {
  if (!validFrame(frame) || screens.has(frame)
      || !['home', 'formation', 'training', 'shop', 'settings'].includes(screen)) {
    throw new Error('Invalid cut');
  }
  screens.set(frame, screen);
}
const inputs = [];
const filters = [];
for (const [index, { file, frame, gain = 1 }] of audio.entries()) {
  const path = resolve(dirname(plan), file);
  if (!(await stat(path)).isFile() || !validFrame(frame) || !Number.isFinite(gain)
      || gain < 0 || gain > 1) throw new Error('Invalid cue');
  inputs.push('-protocol_whitelist', 'file', '-i', path);
  filters.push('[' + (index + 1) + ':a]aresample=48000,volume=' + gain +
    ',adelay=' + (frame * 48000 / fps) + 'S:all=1[a' + index + ']');
}
if (filters.length) {
  const mix = filters.map((_, i) => '[a' + i + ']').join('') +
    'amix=inputs=' + filters.length + ':normalize=0,alimiter=latency=1,apad[mix]';
  inputs.push('-filter_complex', [...filters, mix].join(';'), '-map', '0:v', '-map', '[mix]', '-c:a', 'aac');
}
await mkdir(out);
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 },
    deviceScaleFactor: height / 720, serviceWorkers: 'block' });
  let failure;
  page.on('pageerror', error => { failure = error; });
  await page.goto(url.href);
  await page.waitForSelector('body[data-screen="home"]');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector("#home-party .home-featured-member img");
  await page.evaluate(() => Promise.all([...document.querySelectorAll("#home-party img")]
    .map(img => img.decode())));
  const epoch = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(new Date(+epoch + 1000));
  let elapsed = 0;
  for (let i = 0; i < frames; i++) {
    const screen = screens.get(i);
    if (screen) {
      await page.evaluate(name => {
        document.querySelector('.main-nav button[data-screen="' + name + '"]').click();
        if (document.body.dataset.screen !== name) throw new Error('Cut failed: ' + name);
      }, screen);
    }
    const next = Math.round((i + 1) * 1000 / fps);
    await page.clock.runFor(next - elapsed);
    elapsed = next;
    await page.evaluate(() => Promise.all([...document.images]
      .filter(img => img.getClientRects().length && img.currentSrc).map(img => img.decode())));
    await page.screenshot({ path: join(out, String(i).padStart(5, '0') + '.png'), animations: 'disabled' });
    if (failure) throw failure;
  }
} finally {
  await browser.close();
}
execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-framerate', String(fps),
  '-i', join(out, '%05d.png'), ...inputs, '-t', String(frames / fps),
  '-c:v', 'libx264', '-threads', '4', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  join(out, 'preview.mp4')], { stdio: 'inherit' });

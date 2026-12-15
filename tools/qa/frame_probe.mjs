// Local QA only. RAF cadence includes idle frames and is not GPU render time.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function summarize(intervals) {
  if (intervals.length < 30 || intervals.some(ms => !Number.isFinite(ms) || ms <= 0)) {
    throw new Error('Insufficient or invalid RAF samples: ' + intervals.length);
  }
  const sorted = [...intervals].sort((a, b) => a - b);
  const quantile = p => sorted[Math.ceil(sorted.length * p) - 1];
  const durationMs = sorted.reduce((a, b) => a + b, 0);
  return { samples: sorted.length, durationMs, fps: 1000 * sorted.length / durationMs,
    p50Ms: quantile(0.5), p95Ms: quantile(0.95), maxMs: sorted.at(-1) };
}

export async function measure(page, seconds) {
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > 3600) throw new Error('Invalid duration');
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const metrics = async () => Object.fromEntries((await session.send('Performance.getMetrics'))
    .metrics.map(({ name, value }) => [name, value]));
  const before = await metrics();
  const intervals = await page.evaluate(duration => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('RAF stalled')), duration + 10000);
    const values = [];
    requestAnimationFrame(start => {
      let last = start;
      function tick(now) {
        values.push(now - last);
        last = now;
        if (now - start < duration) requestAnimationFrame(tick);
        else {
          clearTimeout(timeout);
          resolve(values);
        }
      }
      requestAnimationFrame(tick);
    });
  }), seconds * 1000);
  const after = await metrics();
  await session.detach();
  return { ...summarize(intervals), mainThreadTaskMs: 1000 * (after.TaskDuration - before.TaskDuration),
    heapBytes: after.JSHeapUsedSize, gpuMs: null };
}

async function main([address, output, seconds = '5', scene = 'home']) {
  if (!['home', 'field'].includes(scene)) throw new Error('Unknown scene');
  const url = new URL(address);
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('Expected local game server');
  }
  await mkdir(output, { recursive: true });
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
    args: process.env.SOFTWARE_GL === '1' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
  try {
    for (const [name, width, height] of [['pc', 1280, 720], ['mobile', 844, 390]]) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: name === 'mobile',
        hasTouch: name === 'mobile', serviceWorkers: 'block' });
      const errors = {};
      const note = kind => { errors[kind] = (errors[kind] || 0) + 1; };
      page.on('pageerror', () => note('javascript'));
      page.on('requestfailed', () => note('network'));
      page.on('response', r => { if (r.status() >= 400) note('http'); });
      page.on('console', msg => {
        if (msg.type() === 'error') note('console');
        if (/webgl/i.test(msg.text()) && ['warning', 'error'].includes(msg.type())) note('webgl');
      });
      const response = await page.goto(url.href);
      if (!response.ok()) throw new Error('Game load failed');
      const loadMs = await page.evaluate(() => performance.getEntriesByType('navigation')[0].duration);
      try {
        let game = page.mainFrame();
        if (name === 'mobile') {
          game = await (await page.locator('#kotama-mobile-game').elementHandle()).contentFrame();
        }
        await game.waitForSelector('body[data-screen="home"]');
        if (scene === 'field') {
          // Disposable context only. Use the existing QA entry without story dialogs.
          await game.evaluate(() => fieldEnterArea(1, { fromHome: true, adminSkip: true }));
          await game.waitForFunction(() => window.KotamaField3D?.active()
            && window.KotamaField3D.stats()?.triangles > 0, null, { timeout: 150000 });
        }
        const report = { name, scene, width, height, loadMs, errors };
        try {
          Object.assign(report, await measure(page, Number(seconds)));
        } catch (error) {
          note('measurement');
          report.failure = error.message.slice(0, 160);
        }
        if (scene === 'field') {
          report.lastFrame = await game.evaluate(() => window.KotamaField3D.stats());
          if (!report.lastFrame?.triangles) note('noDraw');
        }
        try {
          await page.screenshot({ path: join(output, name + '.png'), timeout: 90000 });
        } catch {
          note('screenshot');
        }
        await writeFile(join(output, name + '.json'), JSON.stringify(report, null, 2));
        console.log(report);
        if (Object.keys(errors).length) process.exitCode = 1;
      } catch (error) {
        process.exitCode = 1;
        await writeFile(join(output, name + '.json'), JSON.stringify({
          name, scene, errors, failure: error.name
        }));
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}

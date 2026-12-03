// Local-only capability probe. No dependency installation or game access.
import { pathToFileURL } from 'node:url';

export async function probe(chromium) {
  const report = { chromium: 'blocked', screenshot: 'not_checked', webgl2: 'not_checked', game_qa: 'not_checked' };
  let browser;
  try {
    browser = await chromium.launch({headless: true, timeout: 15000,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    report.chromium = 'passed';
    const page = await browser.newPage({viewport: {width: 64, height: 64}, serviceWorkers: 'block'});
    await page.route('**/*', route => route.abort());
    await page.setContent('<canvas width="16" height="16"></canvas>', {timeout: 5000});
    const png = await page.screenshot({timeout: 5000});
    report.screenshot = Buffer.isBuffer(png) && png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'passed' : 'failed';
    report.webgl2 = await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      if (!gl) return 'blocked';
      gl.clearColor(1, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const pixel = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return gl.getError() === gl.NO_ERROR && pixel[0] === 255 && pixel[1] === 0 && pixel[2] === 0 && pixel[3] === 255 ? 'passed' : 'failed';
    });
  } catch {
    report.interrupted = true;
  } finally {
    if (browser) {
      try { await browser.close(); } catch { report.cleanup = 'failed'; }
    }
  }
  return report;
}

export function successful(report) {
  return report.chromium === 'passed' && report.screenshot === 'passed' &&
    report.webgl2 === 'passed' && !report.interrupted && !report.cleanup;
}

async function main() {
  const start = Date.now();
  let report = { chromium: 'not_checked', screenshot: 'not_checked', webgl2: 'not_checked', game_qa: 'not_checked' };
  try {
    const { chromium } = await import('playwright');
    report = { playwright: 'available', ...await probe(chromium) };
  } catch { report.playwright = 'blocked'; }
  console.log(JSON.stringify({...report, elapsed_ms: Date.now() - start}));
  process.exitCode = successful(report) ? 0 : 2;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();

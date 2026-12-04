import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const results = [];
const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1366,height:768},{width:844,height:390}]) {
    const mobile = viewport.width < 1000;
    const tab = await browser.newPage({viewport, screen:viewport, deviceScaleFactor:1, isMobile:mobile, hasTouch:mobile});
    let page = tab.mainFrame();
    const result = {viewport, actions:[], errors:[], status:'failed'};
    results.push(result);
    tab.on('pageerror', e => result.errors.push(e.message));
    const press = async (selector) => {
      const loc = page.locator(selector);
      if (mobile) await loc.tap({timeout:5000}); else await loc.click({timeout:5000});
      result.actions.push(selector);
    };
    const screen = async (name) => {
      await page.waitForFunction(n => document.body?.dataset.screen === n && document.getElementById(n)?.classList.contains('active'), name, {timeout:5000});
    };
    const assertSafeFrame = async (side, portrait = false) => {
      const bounds = await tab.locator('#kotama-mobile-game').boundingBox();
      const size = tab.viewportSize();
      assert.ok(bounds);
      const start = portrait ? bounds.y : bounds.x;
      const end = portrait ? size.height - bounds.y - bounds.height : size.width - bounds.x - bounds.width;
      assert.ok(Math.abs(start - side) < 1 && Math.abs(end - side) < 1,
        'The game iframe must leave symmetric black rails');
      assert.equal(await tab.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 0, 0)');
      assert.ok(Math.abs(await page.evaluate(() => innerWidth) - (portrait ? bounds.height : bounds.width)) < 1,
        'The child viewport, including fixed-position UI, must be inside the rails');
    };
    const menu = async () => {
      await press('#list-button');
      assert.equal(await page.locator('#list-menu').isVisible(),true);
      assert.equal(await page.locator('#list-button').getAttribute('aria-expanded'),'true');
    };
    try {
      const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
      await tab.goto(base+'/index.html?skipOpening', {waitUntil:'domcontentloaded',timeout:30000});
      if (mobile) {
        page = await (await tab.locator('#kotama-mobile-game').elementHandle()).contentFrame();
        await page.waitForLoadState('domcontentloaded');
        await assertSafeFrame(24);
      } else {
        assert.equal(await tab.locator('#kotama-mobile-game').count(), 0);
      }
      await screen('home');
      await page.locator('#tutorial-overlay').waitFor({state:'hidden',timeout:5000});
      for (const name of ['formation','shop','training','settings']) {
        await press('.main-nav button[data-screen="'+name+'"]');
        await screen(name);
        await press('.main-nav button[data-screen="home"]');
        await screen('home');
      }
      await menu();
      await press('#list-button');
      assert.equal(await page.locator('#list-menu').isVisible(),false);
      for (const [button, target] of [['#compendium-menu-button','compendium'],['#achievements-menu-button','achievements']]) {
        await menu();
        await press(button);
        await screen(target);
        await press('.main-nav button[data-screen="home"]');
        await screen('home');
      }
      for (const type of ['save','load']) {
        await menu();
        await press('#'+type+'-button');
        assert.equal(await page.locator('#'+type+'-dialog').isVisible(),true);
        await press('#'+type+'-dialog-close');
        assert.equal(await page.locator('#'+type+'-dialog').isVisible(),false);
      }
      if (mobile) {
        // Real browser layout with simulated asymmetric notch/rounded edge values.
        const simulate = async (top, right, bottom, left) => {
          await tab.evaluate(values => {
            for (const [i, edge] of ['top','right','bottom','left'].entries())
              document.documentElement.style.setProperty('--device-safe-' + edge, values[i] + 'px');
          }, [top,right,bottom,left]);
        };
        await simulate(0, 47, 21, 0);
        await assertSafeFrame(47);
        await simulate(0, 0, 21, 47);
        await assertSafeFrame(47);
        await tab.setViewportSize({width:390,height:844});
        await simulate(47, 0, 21, 0);
        await tab.waitForFunction(() => matchMedia('(orientation: portrait)').matches);
        await assertSafeFrame(47, true);
        await tab.setViewportSize(viewport);
        await simulate(0, 0, 0, 0);
        await tab.waitForFunction(() => matchMedia('(orientation: landscape)').matches);
        await assertSafeFrame(24);
        await tab.evaluate(() => document.documentElement.classList.add('kotama-inset-display'));
        await assertSafeFrame(48);
        await tab.evaluate(() => document.documentElement.classList.remove('kotama-inset-display'));
        await assertSafeFrame(24);
        result.safeFrame = 'passed';
      }
      assert.deepEqual(result.errors,[]);
      result.status='passed';
    } catch(e) {
      result.failure=String(e.message).slice(0,1200);
    } finally {
      await tab.close();
    }
  }
} finally {
  await browser.close();
  fs.mkdirSync('qa-output',{recursive:true});
  fs.writeFileSync('qa-output/buttons.json',JSON.stringify(results,null,2));
}
for(const r of results) console.log(JSON.stringify(r));
if(results.length!==2 || results.some(r=>r.status!=='passed')) process.exitCode=1;

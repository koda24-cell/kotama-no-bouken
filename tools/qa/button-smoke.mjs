import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const results = [];
const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1920,height:1080},{width:844,height:390}]) {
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
    const menu = async () => {
      await press('#list-button');
      assert.equal(await page.locator('#list-menu').isVisible(),true);
      assert.equal(await page.locator('#list-button').getAttribute('aria-expanded'),'true');
    };
    try {
      const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
      await tab.goto(base+'/index.html?skipOpening', {waitUntil:'domcontentloaded',timeout:30000});
      if (mobile) page = await (await tab.locator('#kotama-mobile-game').elementHandle()).contentFrame();
      await screen('home');
      if (!mobile) {
        const size=await page.locator('.game').evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth}));
        assert.ok(Math.abs(size.width-size.viewport)<=2,JSON.stringify(size));
      }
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

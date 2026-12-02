import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const results = [];
const captureDir = process.env.QA_CAPTURE_DIR;
const reportPath = process.env.QA_REPORT || 'qa-output/buttons.json';
const baseURL = process.env.QA_URL || 'http://127.0.0.1:8000';
if(captureDir) fs.mkdirSync(captureDir,{recursive:true});
const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1366,height:768},{width:844,height:390}]) {
    const mobile = viewport.width < 1000;
    const page = await browser.newPage({viewport, deviceScaleFactor:1, isMobile:mobile, hasTouch:mobile});
    const result = {viewport, actions:[], errors:[], status:'failed'};
    results.push(result);
    page.on('pageerror', e => result.errors.push(e.message));
    const press = async (selector) => {
      const loc = page.locator(selector);
      if (mobile) await loc.tap({timeout:5000}); else await loc.click({timeout:5000});
      result.actions.push(selector);
    };
    const screen = async (name) => {
      await page.waitForFunction(n => document.body.dataset.screen === n && document.getElementById(n)?.classList.contains('active'), name, {timeout:5000});
    };
    const captured = new Set();
    const capture = async name => {
      if (!captureDir || captured.has(name)) return;
      // Capture failure is distinct from actual button failure.
      try {
        await page.evaluate(() => Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]));
        await page.screenshot({path: captureDir+'/'+viewport.width+'x'+viewport.height+'-'+name+'.png',animations:'disabled',timeout:8000});
        captured.add(name);
      } catch(e) {
        (result.captureErrors ||= []).push({screen:name,message:String(e.message).slice(0,300)});
      }
    };
    const menu = async () => {
      await press('#list-button');
      assert.equal(await page.locator('#list-menu').isVisible(),true);
      assert.equal(await page.locator('#list-button').getAttribute('aria-expanded'),'true');
    };
    try {
      await page.goto(baseURL+'/index.html?skipOpening', {waitUntil:'domcontentloaded',timeout:30000});
      await screen('home');
      // Same isolated tutorial fixture as existing browser-image-lifetime test.
      // Navigation itself MUST be real clicks/taps, not showScreen/evaluate.
      await page.evaluate(() => {tutorialState.completed=true;tutorialState.started=false;tutorialState.phase='complete';tutorialClose();});
      await page.locator('#tutorial-overlay').waitFor({state:'hidden',timeout:5000});
      await capture('home');
      for (const name of ['formation','shop','training','settings']) {
        await press('.main-nav button[data-screen="'+name+'"]');
        await screen(name);
        await capture(name);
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
        await capture(target);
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
      await page.close();
    }
  }
} finally {
  await browser.close();
  fs.mkdirSync('qa-output',{recursive:true});
  fs.writeFileSync(reportPath,JSON.stringify(results,null,2));
}
for(const r of results) console.log(JSON.stringify(r));
if(results.length!==2 || results.some(r=>r.status!=='passed')) process.exitCode=1;

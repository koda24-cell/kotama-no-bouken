import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
try {
  const page = await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},isMobile:true,hasTouch:true});
  await page.goto(base+'/mobile-landscape.html?skipOpening',{waitUntil:'domcontentloaded'});
  const iframe = page.locator('#kotama-mobile-game');
  const frame = await (await iframe.elementHandle()).contentFrame();
  await frame.waitForFunction(()=>document.body?.dataset.screen==='home');
  assert.equal(await frame.locator('#field-pad button[data-dir][data-silent-sound="true"]').count(),4);
  assert.equal(await frame.locator('#field-action').getAttribute('data-silent-sound'),null);
  await frame.evaluate(()=>{
    window.__unifiedBattleProbe = 1;
    resetTransientBattleState();
    battleState.enemy = fieldCreateEnemy(["lava-golem"],1);
    battleState.tutorialMode=false;
    showScreen("battle");
    renderBattle();
  });
  await page.waitForFunction(()=>document.querySelector('.landscape-stage').classList.contains('desktop-battle'));
  await frame.waitForFunction(()=>innerWidth===1440 && innerHeight===900);
  const stage = await page.locator('.landscape-stage').boundingBox();
  const box = await iframe.boundingBox();
  assert.ok(box.x>=stage.x-1 && box.y>=stage.y-1 && box.x+box.width<=stage.x+stage.width+1 && box.y+box.height<=stage.y+stage.height+1);
  assert.equal(await frame.evaluate(()=>window.__unifiedBattleProbe),1);
  await frame.evaluate(()=>showScreen("home"));
  await page.waitForFunction(()=>!document.querySelector('.landscape-stage').classList.contains('desktop-battle'));
  assert.equal(await frame.evaluate(()=>window.__unifiedBattleProbe),1);
  console.log('unified battle viewport and silent direction markers: passed');
} finally { await browser.close(); }

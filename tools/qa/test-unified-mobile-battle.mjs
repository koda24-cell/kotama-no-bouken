import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { writeDesignHandoff } from './ui-design-handoff.mjs';
const browser = await chromium.launch({headless:true});
const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const captureDir = process.env.QA_BATTLE_CAPTURE_DIR;
if(process.env.QA_UI_HANDOFF==='1'&&!captureDir) { await browser.close(); throw Error('QA_BATTLE_CAPTURE_DIR required for design handoff'); }
if (captureDir) fs.mkdirSync(captureDir, {recursive:false});
try {
  for (const viewport of [{width:844,height:390},{width:667,height:375}]) {
    const page = await browser.newPage({viewport,screen:viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await page.goto(base+'/mobile-landscape.html?skipOpening',{waitUntil:'domcontentloaded'});
    const iframe = page.locator('#kotama-mobile-game');
    const frame = await (await iframe.elementHandle()).contentFrame();
    await frame.waitForFunction(()=>document.body?.dataset.screen==='home');
    assert.equal(await frame.locator('#field-pad button[data-dir][data-silent-sound="true"]').count(),4);
    assert.equal(await frame.locator('#field-action').getAttribute('data-silent-sound'),null);
    const nativeSize = async () => {
      const stage = await page.locator('.landscape-stage').boundingBox();
      const box = await iframe.boundingBox();
      const inner = await frame.evaluate(()=>({width:innerWidth,height:innerHeight}));
      assert.ok(Math.abs(box.width-stage.width)<=1 && Math.abs(box.height-stage.height)<=1);
      assert.ok(Math.abs(inner.width-box.width)<=1 && Math.abs(inner.height-box.height)<=1);
      assert.ok(box.x>=23 && viewport.width-box.x-box.width>=23);
      return inner;
    };
    const home = await nativeSize();
    await frame.evaluate(()=>{
      window.__unifiedBattleProbe = 1;
      resetTransientBattleState();
      battleState.enemy = fieldCreateEnemy(["lava-golem"],1);
      battleState.tutorialMode=false;
      battleState.busy=false;
      battleState.stageFinished=false;
      battleState.turnOrder=getParty().map(c=>c.id);
      battleState.currentActorIndex=0;
      battleState.actions=[];
      getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;});
      showScreen("battle");
      renderBattle();
      renderActionMenu(true);
    });
    await frame.waitForFunction(()=>document.body?.dataset.screen==='battle');
    const commands = frame.locator('#battle-commands .command-option:visible');
    await commands.first().waitFor({state:'visible'});
    assert.deepEqual(await nativeSize(),home);
    const metrics = await commands.evaluateAll(items=>items.map(el=>({text:el.textContent.trim(),font:parseFloat(getComputedStyle(el).fontSize),height:el.getBoundingClientRect().height})));
    assert.ok(metrics.length>0 && metrics.every(x=>x.font>=14 && x.height>=39.5),JSON.stringify(metrics));
    if(captureDir) await page.screenshot({path:path.join(captureDir,viewport.width+'x'+viewport.height+'-battle.png'),animations:'disabled',timeout:8000});
    if(captureDir&&process.env.QA_UI_HANDOFF==='1') await writeDesignHandoff({tab:page,page:frame,viewport,name:'battle',captureDir});
    const first = commands.first();
    await first.scrollIntoViewIfNeeded();
    const button = await first.boundingBox();
    const stage = await page.locator('.landscape-stage').boundingBox();
    assert.ok(button.x>=stage.x-1 && button.y>=stage.y-1 && button.x+button.width<=stage.x+stage.width+1 && button.y+button.height<=stage.y+stage.height+1,JSON.stringify({button,stage}));
    assert.equal(await frame.evaluate(()=>window.__unifiedBattleProbe),1);
    await frame.evaluate(()=>showScreen("home"));
    await frame.waitForFunction(()=>document.body?.dataset.screen==='home');
    assert.deepEqual(await nativeSize(),home);
    assert.equal(await frame.evaluate(()=>window.__unifiedBattleProbe),1);
    console.log(JSON.stringify({viewport,inner:home,metrics,status:'passed'}));
    await page.close();
  }
  const pc=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  await pc.goto(base+'/index.html?skipOpening',{waitUntil:'domcontentloaded'});
  await pc.waitForFunction(()=>document.body?.dataset.screen==='home');
  await pc.evaluate(()=>{
    resetTransientBattleState();battleState.enemy=fieldCreateEnemy(["lava-golem"],1);
    battleState.tutorialMode=false;battleState.busy=false;battleState.stageFinished=false;
    battleState.turnOrder=getParty().map(c=>c.id);battleState.currentActorIndex=0;battleState.actions=[];
    getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;});
    showScreen("battle");renderBattle();renderActionMenu(true);
  });
  await pc.locator('#battle-commands .command-option:visible').first().waitFor({state:'visible'});
  if(captureDir) await pc.screenshot({path:path.join(captureDir,'1920x1080-battle.png'),animations:'disabled',timeout:8000});
  if(captureDir&&process.env.QA_UI_HANDOFF==='1') await writeDesignHandoff({tab:pc,page:pc.mainFrame(),viewport:{width:1920,height:1080},name:'battle',captureDir});
  await pc.close();
} finally { await browser.close(); }

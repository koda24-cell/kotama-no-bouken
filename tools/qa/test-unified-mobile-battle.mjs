import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const browser = await chromium.launch({headless:true});
const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const captureDir = process.env.QA_BATTLE_CAPTURE_DIR;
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
    const first = commands.first();
    await first.scrollIntoViewIfNeeded();
    const button = await first.boundingBox();
    const stage = await page.locator('.landscape-stage').boundingBox();
    assert.ok(button.x>=stage.x-1 && button.y>=stage.y-1 && button.x+button.width<=stage.x+stage.width+1 && button.y+button.height<=stage.y+stage.height+1,JSON.stringify({button,stage}));
    await frame.locator('#battle-commands [data-action="skill"]').tap();
    await frame.waitForFunction(()=>battleState.menuMode==="skill");
    await frame.locator('#battle-commands [data-action="back"]').tap();
    await frame.waitForFunction(()=>battleState.menuMode==="main");
    assert.equal(await frame.evaluate(()=>window.__unifiedBattleProbe),1);
    await frame.evaluate(()=>showScreen("home"));
    await frame.waitForFunction(()=>document.body?.dataset.screen==='home');
    assert.deepEqual(await nativeSize(),home);
    assert.equal(await frame.evaluate(()=>window.__unifiedBattleProbe),1);
    console.log(JSON.stringify({viewport,inner:home,metrics,status:'passed'}));
    await page.close();
  }
  // Fine-pointer narrow viewport: the game can be hosted in an iframe or
  // split pane. Scroll vertically if needed; every command must be clickable.
  const narrow = await browser.newPage({viewport:{width:685,height:570},deviceScaleFactor:1});
  await narrow.goto(base+'/index.html?skipOpening',{waitUntil:'domcontentloaded'});
  await narrow.waitForFunction(()=>document.body?.dataset.screen==='home');
  await narrow.evaluate(()=>{
    resetTransientBattleState();battleState.enemy=fieldCreateEnemy(["lava-golem"],1);
    battleState.tutorialMode=false;battleState.busy=false;battleState.stageFinished=false;
    battleState.turnOrder=getParty().map(c=>c.id);battleState.currentActorIndex=0;battleState.actions=[];
    getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;});
    showScreen("battle");renderBattle();renderActionMenu(true);
  });
  const narrowSkill=narrow.locator('#battle-commands [data-action="skill"]');
  const narrowAttack=narrow.locator('#battle-commands [data-action="attack"]');
  await narrowSkill.waitFor({state:'visible'});
  const layout=await narrow.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    const hud=rect('.battle-preview-top-hud'), enemy=rect('#battle-enemy'), controls=rect('.battle-preview-arena-command');
    return {hudOverlap:overlap(hud,controls),enemyOverlap:overlap(enemy,controls),fits:controls.left>=0&&controls.right<=innerWidth+1};
  });
  assert.deepEqual(layout,{hudOverlap:false,enemyOverlap:false,fits:true});
  await narrowAttack.click({trial:true}); // real pointer actionability, not a synthetic dispatch
  await narrowSkill.click();
  await narrow.waitForFunction(()=>battleState.menuMode==="skill");
  await narrow.locator('#battle-commands [data-action="back"]').click();
  await narrow.waitForFunction(()=>battleState.menuMode==="main");
  // Map is normally hidden in a stage battle. Exercise a disposable public
  // field encounter to verify the same MAP handler used in protected V4.
  await narrow.evaluate(()=>{
    battleState.encounterMode=true;fieldState.area=1;fieldState.floor=0;
    renderBattle();renderActionMenu(true);
  });
  const mapToggle=narrow.locator('#battle-field-map-toggle');
  const mapPanel=narrow.locator('#battle-field-map');
  await mapToggle.waitFor({state:'visible'});
  await narrow.waitForFunction(()=>getComputedStyle(document.getElementById('battle-field-map-toggle')).position==='relative');
  await mapToggle.click();
  await mapPanel.waitFor({state:'visible'});
  assert.equal(await mapToggle.getAttribute('aria-expanded'),'true');
  assert.ok(await narrow.locator('#battle-field-map-grid .battle-field-map-cell').count()>0);
  const mapLayout=await narrow.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    const cmd=rect('.battle-preview-arena-command'),hud=rect('.battle-preview-top-hud'),enemy=rect('#battle-enemy');
    const btn=rect('#battle-field-map-toggle'),panel=rect('#battle-field-map');
    return {overlap:[btn,panel].some(r=>[cmd,hud,enemy].some(o=>overlap(r,o))),
      horizontal:[btn,panel].every(r=>r.left>=-1&&r.right<=innerWidth+1),
      positions:['#battle-field-map-toggle','#battle-field-map'].map(s=>getComputedStyle(document.querySelector(s)).position)};
  });
  assert.deepEqual(mapLayout,{overlap:false,horizontal:true,positions:['relative','relative']});
  await narrow.locator('#battle-field-map-close').click();
  await mapPanel.waitFor({state:'hidden'});
  assert.equal(await mapToggle.getAttribute('aria-expanded'),'false');
  console.log('PASS: narrow encounter MAP click, cells, geometry and close');
  await narrow.close();
  console.log('PASS: narrow fine-pointer battle HUD and command actionability');
  const desktopResults=[];
  for(const viewport of [{width:1920,height:1080},{width:1440,height:900},{width:1280,height:720}]){
    const pc=await browser.newPage({viewport,deviceScaleFactor:1});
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
    const dimensions=await pc.locator('.game').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return {left:rect.left,right:document.documentElement.clientWidth-rect.right,width:rect.width};
    });
    const commands=await pc.locator('#battle-commands .command-option:visible').evaluateAll(items=>items.map(el=>{
      const rect=el.getBoundingClientRect();
      return {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom};
    }));
    const fits=commands.length>0&&commands.every(({left,right,top,bottom})=>
      left>=0&&right<=viewport.width&&top>=0&&bottom<=viewport.height);
    const status=Math.abs(dimensions.left-16)<=1&&Math.abs(dimensions.right-16)<=1&&fits?'passed':'failed';
    desktopResults.push({viewport,dimensions,fits,status});
    console.log(JSON.stringify(desktopResults.at(-1)));
    if(captureDir) await pc.screenshot({path:path.join(captureDir,`${viewport.width}x${viewport.height}-battle.png`),animations:'disabled',timeout:8000});
    await pc.locator('#battle-commands [data-action="skill"]').click();
    await pc.waitForFunction(()=>battleState.menuMode==="skill");
    await pc.locator('#battle-commands [data-action="back"]').click();
    await pc.waitForFunction(()=>battleState.menuMode==="main");
    await pc.close();
  }
  assert.ok(desktopResults.every(result=>result.status==='passed'),JSON.stringify(desktopResults));
} finally { await browser.close(); }

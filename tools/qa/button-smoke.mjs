import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const results = [];
const captureDir = process.env.QA_CAPTURE_DIR;
if (captureDir) fs.mkdirSync(captureDir, {recursive:false});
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
    const capture = async name => {
      if (!captureDir) return;
      const filename = viewport.width+'x'+viewport.height+'-'+name+'.png';
      try {
        await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(r=>setTimeout(r,1500))]));
        await tab.screenshot({path:path.join(captureDir,filename),animations:'disabled',timeout:8000});
        (result.captures ||= []).push(filename);
      } catch(e) {
        (result.captureErrors ||= []).push({screen:name,status:'not_checked'});
      }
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
      await capture('home');
      if (captureDir) {
        // Real game DOM, isolated browser context only. Never edit game files.
        const hierarchy = await page.locator('.main-nav').evaluate(nav => {
          const buttons = [...nav.querySelectorAll(':scope > button[data-screen]')];
          return buttons.map(button => ({
            screen:button.dataset.screen,
            tag:button.tagName,
            targetCount:document.querySelectorAll('#'+CSS.escape(button.dataset.screen)+'.screen').length
          }));
        });
        assert.deepEqual(hierarchy.map(x=>x.screen).sort(), ['compendium','formation','home','settings','shop','training']);
        assert.ok(hierarchy.every(x=>x.tag==='BUTTON'&&x.targetCount===1));
        const target = page.locator('.main-nav > button[data-screen="formation"]');
        await target.scrollIntoViewIfNeeded();
        const rect = await target.boundingBox();
        assert.ok(rect && rect.width>0 && rect.height>0);
        assert.ok(rect.x>=-0.5 && rect.y>=-0.5 && rect.x+rect.width<=viewport.width+0.5 && rect.y+rect.height<=viewport.height+0.5);
        const x=Math.max(0,Math.floor(rect.x)), y=Math.max(0,Math.floor(rect.y));
        const clip={x,y,width:Math.min(viewport.width,Math.ceil(rect.x+rect.width))-x,height:Math.min(viewport.height,Math.ceil(rect.y+rect.height))-y};
        const shot=stage=>tab.screenshot({clip,animations:'disabled',timeout:8000,path:path.join(captureDir,viewport.width+'x'+viewport.height+'-demo-'+stage+'.png')});
        const previous = await target.getAttribute('style');
        await shot('before');
        try {
          await target.evaluate(el=>{el.style.setProperty('transition','none','important');el.style.setProperty('opacity','0','important');});
          assert.equal(await target.evaluate(el=>getComputedStyle(el).opacity),'0');
          await shot('fault');
        } finally {
          await target.evaluate((el,old)=>{if(old===null)el.removeAttribute('style');else el.setAttribute('style',old);},previous);
        }
        await tab.waitForTimeout(350);
        assert.notEqual(await target.evaluate(el=>getComputedStyle(el).opacity),'0');
        await shot('restored');
        result.visualDemo={hierarchy,clip,styleRestored:(await target.getAttribute('style'))===previous};
        assert.ok(result.visualDemo.styleRestored);
      }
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
      // Real shared exploration HUD, in the disposable context (not a user save).
      // Compare the exact prior CSS by temporarily removing only the new media rule.
      const fieldMetrics = await page.evaluate(async () => {
        state.party = characters.slice(0,5).map(c=>c.id);
        showScreen("field");
        fieldEnsureExtraDom();
        fieldRenderPartyHud();
        fieldDrawMinimap();
        window.Kotama3DLoading?.hide();
        const hud = document.getElementById("field-party-hud");
        const rect = el => {const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
        const measure = () => ({
          hud:rect(hud),viewport:rect(document.getElementById("field")),
          map:rect(document.getElementById("field-map-rail")),
          pad:rect(document.getElementById("field-pad")),
          cards:[...hud.querySelectorAll(".kph-member")].map(el=>({
            ...rect(el),name:el.querySelector(".kph-name strong").textContent,
            hp:el.querySelector(".kph-hp-label b").textContent,
            sp:el.querySelector(".kph-sp-label b").textContent,
            portrait:getComputedStyle(el.querySelector(".kph-portrait")).display,
            track:rect(el.querySelector(".kph-hp")).h,
            labels:[...el.querySelectorAll(".kph-label")].map(label=>({width:label.clientWidth,scroll:label.scrollWidth}))
          }))
        });
        const sheet=[...document.styleSheets].find(s=>s.href?.includes("15-formation-gallery.css"));
        const index=[...sheet.cssRules].findIndex(rule=>rule.cssText.includes("--party-h: 48px"));
        if(index<0)throw Error("compact field rule missing");
        const rule=sheet.cssRules[index].cssText;
        sheet.deleteRule(index);
        let before;
        try { before=measure(); } finally { sheet.insertRule(rule,index); }
        return {before,after:measure()};
      });
      const {before,after}=fieldMetrics;
      assert.equal(after.cards.length,5);
      assert.deepEqual(after.cards.map(c=>[c.name,c.hp,c.sp]),before.cards.map(c=>[c.name,c.hp,c.sp]));
      if(mobile){
        assert.ok(before.hud.h>=100&&after.hud.h<=48&&after.hud.h>0,JSON.stringify(fieldMetrics));
        assert.ok(after.cards.every(c=>c.portrait==="none"&&c.track===4&&c.y===after.cards[0].y&&c.labels.every(l=>l.scroll<=l.width+1)),JSON.stringify(fieldMetrics));
        assert.ok(after.map.y+after.map.h<=after.hud.y+1);
        assert.ok(after.pad.w>0&&after.pad.h>0&&after.pad.y+after.pad.h<=after.hud.y+1,JSON.stringify(after.pad));
        assert.ok(after.cards.every(c=>c.x>=after.hud.x-1&&c.x+c.w<=after.hud.x+after.hud.w+1));
      }else{
        assert.equal(after.hud.h,before.hud.h);
        assert.deepEqual(after.cards,before.cards);
      }
      result.fieldHud=fieldMetrics;
      if(captureDir)await capture('field-hud');
      await page.evaluate(()=>showScreen("home"));
      await screen("home");
      if (!mobile) {
        const combat=await page.evaluate(async()=>{
          const random=Math.random;
          try {
            // Fresh disposable browser context, with no user save or live account data.
            resetTransientBattleState();
            battleState.tutorialMode=false;
            battleState._roundActive=true;
            battleState.turnCount=0;
            battleState.enemy=fieldCreateEnemy(["lava-golem","lava-golem","lava-golem","lava-golem"],1);
            const members=battleState.enemy.members;
            members.slice(1).forEach(unit=>{unit.hp=0;});
            const golem=members[0];
            golem.ai=[golem.ai[0]];
            golem.attack=200;
            getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;});
            battleState.turnOrder=getParty().map(c=>c.id);
            battleState.guarding={};
            battleState.busy=true;
            Math.random=()=>0.99;
            showScreen("battle");
            renderBattle();
            const before=getParty().reduce((n,c)=>n+c.hp,0);
            const started=enemyTurn();
            const img=document.querySelector("#battle-enemy img[data-enemy-idle]");
            if (!img) throw new Error("golem image missing");
            const end=performance.now()+4500;
            let attacking=false;
            while(performance.now()<end){
              if(img.getAttribute("src")?.startsWith("blob:")){attacking=true;break;}
              await new Promise(resolve=>setTimeout(resolve,50));
            }
            await started;
            const after=getParty().reduce((n,c)=>n+c.hp,0);
            return {before,after,attacking,returned:img.getAttribute("src")===img.dataset.enemyIdle};
          } finally { Math.random=random; }
        });
        assert.ok(combat.attacking&&combat.returned&&combat.after<combat.before,JSON.stringify(combat));
        result.actions.push("mixed-golem-real-turn");
      }
      assert.deepEqual(result.errors,[]);
      result.status='passed';
    } catch(e) {
      result.failure=String(e.message).slice(0,1200);
    } finally {
      await tab.close();
    }
  }

  // F3-QA-04: measure the existing public V3 wrapper at the reported 685px.
  // The protected V4 wrapper uses this template; this deliberately tests only
  // the outer layout using a disposable iframe fixture, never private assets.
  for (const viewport of [{width:685,height:570},{width:685,height:390}]) {
    const tab = await browser.newPage({viewport,deviceScaleFactor:1});
    try {
      const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
      await tab.route('**/index.html', route => route.fulfill({
        contentType:'text/html', body:'<!doctype html><html><head><title>QA fixture</title></head><body>QA fixture</body></html>'
      }));
      await tab.route('**/field/f3-city-v3-playtest-entry.js', route => route.fulfill({
        contentType:'text/javascript', body:'/* isolated layout fixture: no game state or save writes */'
      }));
      await tab.goto(base+'/preview/f3-city-v3-playtest.html?floor=0&battle=1',{waitUntil:'domcontentloaded'});
      await tab.frameLocator('#game').getByText('QA fixture',{exact:true}).waitFor();
      const details=tab.locator('header details'), summary=details.locator('summary');
      assert.equal(await details.evaluate(el=>el.open),false);
      const measure=()=>tab.evaluate(()=>{
        const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
        const title=document.querySelector('header h1'), frame=box('#game'), header=box('header');
        return {width:innerWidth,height:innerHeight,frame,header,title:box('header h1'),
          titleOverflow:title.scrollWidth>title.clientWidth+1,
          links:[...document.querySelectorAll('header nav a')].map(a=>({text:a.textContent,href:a.getAttribute('href'),left:a.getBoundingClientRect().left,right:a.getBoundingClientRect().right}))};
      });
      const collapsed=await measure();
      assert.ok(collapsed.title.width>=viewport.width-40 && !collapsed.titleOverflow,JSON.stringify(collapsed));
      assert.ok(collapsed.frame.width>=viewport.width-1 && collapsed.frame.height>=viewport.height*0.55 &&
        collapsed.frame.top>=collapsed.header.bottom-1 && collapsed.frame.bottom<=viewport.height+1,JSON.stringify(collapsed));
      assert.equal(collapsed.links.length,4);
      assert.ok(collapsed.links.every(a=>a.left>=0 && a.right<=viewport.width+1),JSON.stringify(collapsed.links));
      const floorUrls=collapsed.links.slice(0,3).map(a=>new URL(a.href,base+'/preview/f3-city-v3-playtest.html'));
      assert.ok(floorUrls.every(u=>u.origin===new URL(base).origin&&u.pathname==='/preview/f3-city-v3-playtest.html'));
      assert.deepEqual(floorUrls.map(u=>u.search),['?floor=0&battle=1','?floor=1&battle=1','?floor=2&battle=1']);
      await summary.click();
      assert.equal(await details.evaluate(el=>el.open),true);
      const expanded=await measure();
      assert.ok(expanded.header.height<=viewport.height*0.45+1 && expanded.frame.bottom<=viewport.height+1 &&
        expanded.frame.height>=viewport.height*0.55-1,JSON.stringify(expanded));
      await summary.click();
      assert.equal(await details.evaluate(el=>el.open),false);
      // Fresh-base regression: all floor links and the mode toggle must also
      // accept a pointer action without colliding with the wrapper controls.
      for(const name of ['7F','9F','見学モード']) await tab.getByRole('link',{name,exact:true}).click({trial:true});
      await Promise.all([tab.waitForURL('**/preview/f3-city-v3-playtest.html?floor=1&battle=1'),tab.getByRole('link',{name:'8F',exact:true}).click()]);
      await tab.frameLocator('#game').getByText('QA fixture',{exact:true}).waitFor();
      console.log('PASS F3-QA-04 public wrapper fixture '+JSON.stringify({viewport,collapsedTitleWidth:collapsed.title.width,collapsedGameHeight:collapsed.frame.height,expandedGameHeight:expanded.frame.height,links:4,details:true,floorLink:true}));
    } finally { await tab.close(); }
  }


  // Exercise the actual victory presentation with synthetic, explicitly assigned
  // personalities. No user save, real rewards, level mutation or game state.
  for (const viewport of [{width:1920,height:1080},{width:844,height:390},{width:685,height:390}]) {
    for (const variant of [15,16,34,0]) {
      const tab=await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'reduce'});
      const errors=[];
      tab.on('pageerror',e=>errors.push(e.message));
      try {
        await tab.setContent('<div id="result-title">勝利</div><div id="result-message">経験値 +20</div>');
        await tab.addStyleTag({path:path.resolve('css/15-victory-result.css')});
        await tab.addScriptTag({content:`
          const LEVEL_CAP=50;
          const levelExpToNext=()=>20;
          const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
          const cs={a:{personality:null},b:{personality:null}};
          const getCharacter=id=>cs[id];
          const getCharacterImage=()=>"<span>TEST</span>";
          let advances=0;const nextStage=()=>advances++;
        `});
        await tab.addScriptTag({path:path.resolve('victory-result.js')});
        await tab.evaluate(v=>{
          const pairs={15:[{name:"鉄心",group:"律"},{name:"灯守",group:"律"}],16:[{name:"静水",group:"静"},{name:"梟",group:"静"}],34:[{name:"鉄心",group:"律"},{name:"羅針盤",group:"遊"}]};
          if(pairs[v]){cs.a.personality=pairs[v][0];cs.b.personality=pairs[v][1];}
          showVictoryResult({members:[{id:"a",name:"仲間A",active:true,ko:false,from:1,to:2,before:10,after:10,gained:20},{id:"b",name:"仲間B",active:true,ko:false,from:1,to:1,before:0,after:10,gained:10}]},[]);
        },variant);
        await tab.locator('.victory-hint').waitFor({state:'visible',timeout:5000});
        const remarks=tab.locator('.victory-level-remarks');
        if(variant){
          await remarks.waitFor({state:'visible',timeout:5000});
          const expected={15:["仲間A「一歩、前へ進めました」","仲間B「頑張ったね。無理だけはしないで」"],16:["仲間A「……少し、強くなれた気がします」","仲間B「……うん。見てたよ」"],34:["仲間A「精進の成果が出ました」","仲間B「新しい技、試してみたいな！」"]};
          assert.deepEqual(await remarks.locator('p').allTextContents(),expected[variant]);
          assert.equal(await tab.locator('#victory-screen').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
          if(captureDir && variant===15) await tab.screenshot({path:path.join(captureDir,viewport.width+'x'+viewport.height+'-victory-levelup-fixture.png'),animations:'disabled'});
        }else assert.equal(await remarks.count(),0);
        await tab.locator('.victory-drops').waitFor({state:'visible',timeout:5000});
        await tab.waitForTimeout(100);
        await tab.keyboard.press('Enter');
        await tab.locator('#victory-screen').waitFor({state:'detached',timeout:5000});
        assert.equal(await tab.evaluate(()=>advances),1);
        assert.deepEqual(errors,[]);
        console.log('PASS victory-levelup isolated fixture',viewport.width,viewport.height,variant);
      } finally {await tab.close();}
    }
  }

} finally {
  await browser.close();
  fs.mkdirSync('qa-output',{recursive:true});
  fs.writeFileSync('qa-output/buttons.json',JSON.stringify(results,null,2));
}
for(const r of results) console.log(JSON.stringify(r));
if(results.length!==2 || results.some(r=>r.status!=='passed')) process.exitCode=1;


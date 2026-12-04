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
      const formation=await page.evaluate(async()=>{
        resetTransientBattleState();
        battleState.tutorialMode=false;
        battleState.enemy=fieldCreateEnemy(Array(6).fill("lava-golem"),1);
        // Explicit formation fixture: two front, four rear, unique IDs and live HP.
        assertFormationFixture();
        function assertFormationFixture(){
          const members=battleState.enemy.members;
          if(members.length!==6 || new Set(members.map(unit=>unit.id)).size!==6) throw new Error("Invalid six-enemy fixture");
          members.forEach((unit,index)=>{unit.row=index<2?"front":"rear";unit.hp=unit.maxHp;});
        }
        battleState.turnOrder=getParty().map(c=>c.id);
        battleState.busy=false;
        showScreen("battle");
        renderBattle();
        const read=async()=>{
          const units=Array.from(document.querySelectorAll("#battle-enemy .enemy-group-unit"));
          const deadline=performance.now()+3000;
          while (units.some(unit=>Number(getComputedStyle(unit).opacity)<.99) && performance.now()<deadline) await new Promise(resolve=>setTimeout(resolve,50));
          return units.map(unit=>{
            const img=unit.querySelector("img"), rect=img.getBoundingClientRect();
            return {id:unit.dataset.enemyId,row:unit.dataset.row, col:getComputedStyle(unit).gridColumn,
              label:unit.querySelector(".formation-row-label")?.textContent,
              labelHidden:getComputedStyle(unit.querySelector(".formation-row-label")).display==="none",
              hpHidden:getComputedStyle(unit.querySelector(":scope > small")).display==="none",
              gaugeVisible:unit.querySelector(".enemy-unit-hp").getBoundingClientRect().height>0,
              top:rect.top,bottom:rect.bottom,height:rect.height,
              filter:getComputedStyle(img).filter,opacity:getComputedStyle(unit).opacity};
          });
        };
        const expected=()=>battleState.enemy.members.filter(unit=>unit.hp>0).map(unit=>({id:unit.id,row:unit.row}));
        const six=await read(), sixExpected=expected();
        battleState.enemy.members.slice(4).forEach(unit=>{unit.hp=0;});
        renderBattle();
        const four=await read(), fourExpected=expected();
        const fallenFront=battleState.enemy.members.find(unit=>unit.hp>0&&unit.row==="front");
        const nextFront=battleState.enemy.members.find(unit=>unit.hp>0&&unit.row==="rear");
        if(!fallenFront||!nextFront) throw new Error("Missing promotion fixture");
        fallenFront.hp=0;
        renderBattle();
        const promoted=await read(), promotedExpected=expected();
        battleState.enemy.members.filter(unit=>unit.hp>0&&unit.id!==nextFront.id).forEach(unit=>{unit.hp=0;});
        renderBattle();
        const last=await read(), lastExpected=expected();
        return {six,four,promoted,last,sixExpected,fourExpected,promotedExpected,lastExpected,promotedId:nextFront.id,fallenId:fallenFront.id};
      });
      for(const units of [formation.six,formation.four,formation.promoted]){
        const front=units.filter(unit=>unit.row==="front"),rear=units.filter(unit=>unit.row==="rear");
        assert.ok(front.length&&rear.length,JSON.stringify(units));
        assert.ok(front.every(unit=>unit.label==="前衛"&&Number(unit.opacity)>=.99&&unit.labelHidden&&unit.hpHidden&&unit.gaugeVisible),JSON.stringify(units));
        assert.ok(rear.every(unit=>unit.label==="後衛"&&Number(unit.opacity)>=.99&&unit.labelHidden&&unit.hpHidden&&unit.gaugeVisible&&unit.filter.includes("brightness(0.84)")),JSON.stringify(units));
        assert.ok(Math.min(...front.map(unit=>unit.height))>=Math.max(...rear.map(unit=>unit.height))*1.2,JSON.stringify(units));
        assert.ok(Math.min(...front.map(unit=>unit.bottom))>Math.max(...rear.map(unit=>unit.bottom)),JSON.stringify(units));
        for(const row of [front,rear]) assert.equal(new Set(row.map(unit=>unit.col)).size,row.length);
      }
      for(const [actual,expected] of [[formation.six,formation.sixExpected],[formation.four,formation.fourExpected],[formation.promoted,formation.promotedExpected],[formation.last,formation.lastExpected]]) {
        assert.deepEqual(actual.map(({id,row})=>({id,row})),expected,"DOM rows must equal surviving combat members");
      }
      assert.equal(formation.six.length,6);
      assert.equal(formation.four.length,4);
      assert.equal(formation.promoted.length,3);
      assert.ok(!formation.promoted.some(unit=>unit.id===formation.fallenId),"Defeated front removed");
      assert.ok(formation.promoted.some(unit=>unit.id===formation.promotedId&&unit.row==="front"),"Rear promoted to front");
      assert.equal(formation.last.length,1);
      assert.ok(formation.last[0].id===formation.promotedId&&formation.last[0].row==="front"&&formation.last[0].labelHidden&&formation.last[0].hpHidden&&formation.last[0].gaugeVisible,JSON.stringify(formation.last));
      assert.equal(formation.last[0].col,"5 / span 4");
      if(!mobile){
        const width=await page.locator(".game").evaluate(el=>({actual:el.getBoundingClientRect().width,expected:innerWidth}));
        assert.ok(Math.abs(width.actual-width.expected)<=2,JSON.stringify(width));
      }
      result.actions.push("enemy-formation-depth-six-four-promotion-last");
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
} finally {
  await browser.close();
  fs.mkdirSync('qa-output',{recursive:true});
  fs.writeFileSync('qa-output/buttons.json',JSON.stringify(results,null,2));
}
for(const r of results) console.log(JSON.stringify(r));
if(results.length!==2 || results.some(r=>r.status!=='passed')) process.exitCode=1;

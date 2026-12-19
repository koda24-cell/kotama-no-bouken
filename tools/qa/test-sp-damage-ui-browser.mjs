import { chromium } from "playwright";
import assert from "node:assert/strict";
const base=process.env.KOTAMA_SMOKE_URL||"http://127.0.0.1:8000";
const browser=await chromium.launch({headless:true});
try {
 for(const viewport of [{width:1440,height:900},{width:844,height:390}]){
  const page=await browser.newPage({viewport,reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
  try{
   await page.goto(base+"/index.html?skipOpening",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.body.dataset.screen==="home");
   // Fixture only selects a reachable stage and ordinary party; it does not modify damage, boss HP, or outcomes.
   await page.evaluate(()=>{
    state.firstStageStarted=true;state.maxUnlockedStage=2;stageCleared[1]=true;
    tutorialState.completed=true;tutorialState.started=false;fieldState.area=2;fieldState.floor=2;
    fieldState.flags["floor:2-2"]=true;fieldState.flags.prologue=true;eventRead["goblin-intro"]=true;eventRead["goblin-clear"]=true;
    fieldPlaceAtStart();
    window.__spEvidence={hits:[],actions:[],current:null};
    document.addEventListener("battle:action:start",e=>{const a=e.detail;window.__spEvidence.current={kind:a.kind,side:a.side,actor:a.actorId,hp:enemyHpTotal(battleState.enemy),sum:0,count:0};});
    document.addEventListener("battle:damage:applied",e=>{
     const d=e.detail,a=window.__spEvidence.current;if(!a||d.side!=="enemy"||d.statusDamage||d.amount<=0)return;
     if(a.side==="party"&&["sp","magic"].includes(a.kind)){
      a.sum+=d.amount;a.count++;
      const layer=document.querySelector(".sp-damage-rain"),total=layer?.querySelector(".sp-damage-total");
      const last=layer?.querySelectorAll(".sp-damage-hit");const n=last?.[last.length-1];
      window.__spEvidence.hits.push({amount:d.amount,text:n?.querySelector("b")?.textContent,total:total?.children[1]?.textContent,count:total?.children[2]?.textContent,pointer:layer&&getComputedStyle(layer).pointerEvents,displayed:!!n&&n.getBoundingClientRect().width>0});
     }
    });
    document.addEventListener("battle:action:end",()=>{
     const a=window.__spEvidence.current;if(!a)return;
     a.hpDelta=a.hp-enemyHpTotal(battleState.enemy);window.__spEvidence.actions.push(a);window.__spEvidence.current=null;
    });
    startBattle(2);
   });
   await page.waitForFunction(()=>document.getElementById("enemy-name")?.innerText.includes("クリスタリア")&&!battleState.busy&&document.querySelector("#battle-commands [data-action=attack]"),{},{timeout:30000});
   for(let i=0;i<4;i++){
    const actor=await page.evaluate(()=>currentActor()?.id);
    if(actor==="mage"){
     await page.locator("#battle-commands [data-action=skill]").click();
     const thunder=page.locator("#battle-commands [data-skill=thunder]");
     if(await thunder.count())await thunder.click();else{
      const skill=await page.evaluate(()=>getCharacterSkills(currentActor()).find(s=>s.element==="雷"&&s.cost<=currentActor().sp)?.id);
      assert.ok(skill,"mage thunder skill missing");await page.locator("#battle-commands [data-skill='"+skill+"']").click();
     }
    }else await page.locator("#battle-commands [data-action=attack]").click();
    const target=page.locator("#battle-commands [data-enemy-target]").first();
    if(await target.isVisible())await target.click();
   }
   await page.waitForFunction(()=>window.__spEvidence.actions.some(a=>a.actor==="mage"&&a.count>0),{},{timeout:35000});
   const evidence=await page.evaluate(()=>window.__spEvidence);
   const a=evidence.actions.find(a=>a.actor==="mage");
   assert.ok(a.count>0);assert.equal(a.hpDelta,a.sum);
   for(const h of evidence.hits){assert.equal(Number(h.text.replace(/[!,]/g,"")),h.amount);assert.equal(h.pointer,"none");assert.equal(h.displayed,true)}
   const last=evidence.hits.at(-1);assert.equal(Number(last.total.replace(/,/g,"")),a.sum);assert.equal(last.count,a.count+" HIT");
   await page.waitForFunction(()=>!document.querySelector(".sp-damage-hit")&&!document.querySelector(".sp-damage-total"),{},{timeout:15000});
   assert.equal(errors.length,0,errors.join("\n"));
   console.log(JSON.stringify({viewport,damage:a.sum,hits:a.count,hpDelta:a.hpDelta,displayed:last.displayed,cleanup:true,errors:errors.length}));
  }finally{await page.close()}
 }
}finally{await browser.close()}

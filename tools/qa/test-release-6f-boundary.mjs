import { chromium } from "playwright";
import assert from "node:assert/strict";
const base=process.env.KOTAMA_SMOKE_URL||"http://127.0.0.1:8000";
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
page.on("dialog",d=>d.accept());
const observed=[];
try {
 await page.goto(base+"/index.html?skipOpening&f3industrial=1",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.screen==="home");
 const scope=await page.evaluate(async()=>{
  state.firstStageStarted=true;state.maxUnlockedStage=2;stageCleared[1]=true;
  tutorialState.completed=true;tutorialState.started=false;
  fieldState.area=2;fieldState.floor=2;fieldState.flags["floor:2-2"]=true;fieldState.flags.prologue=true;
  eventRead["goblin-intro"]=true;eventRead["goblin-clear"]=true;
  const enemy=createEnemy(2);
  fieldOpenFloorSelect();
  const entries=[...document.querySelectorAll(".field-floor-button")].map(b=>b.textContent.trim());
  const absent=!document.querySelector("[data-area='3']");
  document.getElementById("stage-select-dialog").hidden=true;
  const direct=await fieldEnterArea(3,{adminSkip:true});
  const invalidFloor=await fieldGoFloor(3);
  const hidden=startHiddenBoss({admin:true});
  const blockedBattle=startBattle(3);
  const gate=fieldArea(2,2).grid.some(row=>row.includes("B"));
  return {name:enemy.name,hp:enemy.hp,attack:enemy.attack,weakness:enemy.weaknesses.includes("雷"),reward:enemy.gold,exp:enemy.exp,provisional:enemy.imageProvisional,entries,absent,direct,invalidFloor,hidden,blockedBattle,gate,dev:!!document.getElementById("kotama-admin-launcher"),area:fieldState.area,floor:fieldState.floor};
 });
 assert.equal(scope.name,"クリスタリア");assert.equal(scope.hp,1350);assert.equal(scope.attack,55);assert.equal(scope.weakness,true);assert.equal(scope.reward,140);assert.equal(scope.exp,480);assert.equal(scope.provisional,true);
 assert.deepEqual(scope.entries,["1F","2F","3F","4F","5F","6F"]);assert.equal(scope.absent,true);assert.equal(scope.direct,false);assert.equal(scope.invalidFloor,false);assert.equal(scope.hidden,false);assert.equal(scope.blockedBattle,false);assert.equal(scope.gate,true);assert.equal(scope.dev,false);assert.equal(scope.area,2);assert.equal(scope.floor,2);observed.push({scope});
 // Existing game start path, at an isolated synthetic 6F location; not a full 1F-6F play-through.
 await page.evaluate(()=>{fieldPlaceAtStart();startBattle(2);});
 await page.waitForFunction(()=>document.body.dataset.screen==="battle"&&battleState.enemy?.variantId==="crystalia-boss"&&!battleState.busy,{},{timeout:25000});
 const visual=await page.locator("#enemy-name").innerText();assert.match(visual,/クリスタリア.*仮画像/);
 const actual=await page.evaluate(()=>({enemy:battleState.enemy.name,src:battleState.enemy.image,commandCount:document.querySelectorAll("#battle-commands button").length,displayed:document.querySelector("#battle-enemy img")?.complete}));
 assert.ok(actual.commandCount>0);observed.push({battle:actual});
 // Force the final zero-HP fixture to exercise the real result/reward path,
 // not to represent a naturally won combat or confirm battle balance.
 const result=await page.evaluate(async()=>{const gold=state.gold;battleState.enemy.hp=0;await finishStage();const after=state.gold;await finishStage();const once=state.gold===after;const saved=JSON.parse(localStorage.getItem("fantasyRpgSave"));return {goldGain:after-gold,once,stage:state.maxUnlockedStage,clear:stageCleared[2],gunner:state.unlockedJobs.includes("gunner"),label:document.getElementById("result-title").textContent,next:document.getElementById("next-stage-button").textContent,savedStage:saved.state.maxUnlockedStage,savedClear:saved.stageCleared[2],record:saved.monsterRecords["variant:crystalia-boss"]?.defeated};});
 assert.ok(result.goldGain>=140);assert.equal(result.once,true);assert.equal(result.stage,2);assert.equal(result.clear,true);assert.equal(result.gunner,false);assert.equal(result.savedStage,2);assert.equal(result.savedClear,true);assert.equal(result.record,true);assert.equal(result.next,"ホームへ帰還");observed.push({result});
 await page.locator("#victory-screen .victory-hint").waitFor({state:"visible",timeout:10000});
 await page.locator("#victory-screen").click();
 await page.waitForFunction(()=>document.body.dataset.screen==="home");
 // 7F remains absent after a real reward-path execution and reload.
 await page.reload({waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.body.dataset.screen==="home");
 const reloaded=await page.evaluate(()=>{fieldOpenFloorSelect();const g=createSaveData();const seven=!!document.querySelector("[data-area='3']");document.getElementById("stage-select-dialog").hidden=true;return {clear:g.stageCleared[2],max:g.state.maxUnlockedStage,seven,record:g.monsterRecords["variant:crystalia-boss"]?.defeated};});
 assert.deepEqual(reloaded,{clear:true,max:2,seven:false,record:true});observed.push({reloaded});
 const preservation=await page.evaluate(()=>{
  const saved=createSaveData();const advanced=structuredClone(saved);advanced.state.maxUnlockedStage=3;advanced.field.area=3;advanced.field.flags["f3-layout-v4"]=true;
  const bytes=JSON.stringify({game:advanced,battle:null,savedAt:"2026-12-19T00:00:00Z"});localStorage.setItem("kotamaSaveSlot2",bytes);
  const auto=localStorage.getItem("fantasyRpgSave"),before=JSON.stringify(createSaveData());
  const denied=loadGame(advanced)===false;loadSaveSlot(2);
  return {denied,unchanged:JSON.stringify(createSaveData())===before,auto:localStorage.getItem("fantasyRpgSave")===auto,slot:localStorage.getItem("kotamaSaveSlot2")===bytes};
 });
 assert.ok(Object.values(preservation).every(Boolean));observed.push({preservation});
 // Existing isolated development tools can launch the new compendium boss.
 const dev=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 try{
  dev.on("dialog",d=>d.accept());
  await dev.addInitScript(()=>{window.KotamaCityV3Playtest=true;});
  await dev.goto(base+"/index.html?skipOpening",{waitUntil:"domcontentloaded"});
  await dev.waitForFunction(()=>document.body.dataset.screen==="home"&&!!document.getElementById("kotama-admin-launcher"));
  assert.equal(await dev.evaluate(()=>adminStartBoss("variant:crystalia-boss")),true);
  await dev.waitForFunction(()=>document.body.dataset.screen==="battle"&&battleState.enemy?.variantId==="crystalia-boss"&&!battleState.busy,{},{timeout:25000});
  // Battle state is assigned before the asynchronous intro renders the name.
  await dev.waitForFunction(()=>document.getElementById("enemy-name")?.innerText.includes("クリスタリア（仮画像）")&&document.querySelectorAll("#battle-commands button").length>0,{},{timeout:30000});
  const directBoss=await dev.locator("#enemy-name").innerText();assert.match(directBoss,/クリスタリア.*仮画像/);
  observed.push({isolatedDirectBoss:directBoss});
 }finally{await dev.close();}
 console.log(JSON.stringify(observed,null,2));
}finally{await browser.close();}

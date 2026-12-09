import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { chromium } from "playwright";

const source=fs.readFileSync(new URL("../../battle-ext.js",import.meta.url),"utf8");
const start=source.indexOf("// Enemy motion clips");
const end=source.indexOf("async function extVariantAction",start);
assert.ok(start>=0 && end>start);
const helpers=source.slice(start,end);
const data=fs.readFileSync(new URL("../../assets/monsters/enemy_monster_attack.gif",import.meta.url));
const context=vm.createContext({});
vm.runInContext(helpers,context);
const oneShot=vm.runInContext("extOneShotGif",context)(new Uint8Array(data));
assert.equal(oneShot.length,data.length-19);
assert.ok(!Buffer.from(oneShot).includes(Buffer.from("NETSCAPE2.0")));
assert.throws(()=>vm.runInContext("extOneShotGif",context)(new Uint8Array(20)));
// Reproduce the real mixed-enemy branch, including the asynchronous ailment verdict.
// The browser fixture below independently exercises the GIF decoder and playback.
const script=fs.readFileSync(new URL("../../script.js",import.meta.url),"utf8");
const mixedStart=script.indexOf("  if(e._mixedEncounter&&Array.isArray(e.members)){",script.indexOf("async function enemyTurn()"));
const mixedEnd=script.indexOf(" if(e.ai)",mixedStart);
assert.ok(mixedStart>=0&&mixedEnd>mixedStart);
const ailmentStart=source.indexOf("async function extEnemyAilmentTurn(e)");
const ailmentEnd=source.indexOf("\n}",ailmentStart)+2;
assert.ok(ailmentStart>=0&&ailmentEnd>ailmentStart);
const mixedContext=vm.createContext({});
vm.runInContext(`const actions=[]; const battleState={tauntTarget:"test"};
function livingParty(){return [{hp:100}];}
function extHasStatus(e,status){return e.status===status;}
function pushEvent(){}
function renderBattle(){}
function extEnemyParalyzed(){return false;}
async function extVariantAction(e){actions.push(e.id);}
async function applyEnemyTurnStatuses(){actions.push("statuses");}
`+source.slice(ailmentStart,ailmentEnd)+"\nasync function runMixed(e,turn){"+script.slice(mixedStart,mixedEnd)+"}",mixedContext);
await vm.runInContext('runMixed({_mixedEncounter:true,members:[{id:"normal",hp:100,ai:[{}]},{id:"sleeping",hp:100,ai:[{}],status:"sleep"},{id:"golem",hp:100,ai:[{}]}]},1)',mixedContext);
assert.equal(JSON.stringify(vm.runInContext("actions",mixedContext)),JSON.stringify(["normal","golem","statuses"]));
console.log("Mixed enemy turn: normal and golem act; sleeping enemy skips.");
const idle=fs.readFileSync(new URL("../../assets/monsters/enemy_monster_idle.gif",import.meta.url));
const browser=await chromium.launch({headless:true});
try {
  let attackRequests=0;
  const page=await browser.newPage({viewport:{width:820,height:400},isMobile:true,hasTouch:true});
  await page.route("https://fixture.invalid/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==="/attack.gif" && ++attackRequests===1){
      await route.fulfill({status:503,body:"Temporary fixture failure"});
    } else if(path==="/idle.gif"||path==="/attack.gif"){
      await route.fulfill({status:200,contentType:"image/gif",body:path==="/idle.gif"?idle:data});
    } else await route.fulfill({status:200,contentType:"text/html",body:"<!doctype html><div id='battle-enemy'><div class='enemy-group'></div></div>"});
  });
  await page.goto("https://fixture.invalid/");
  await page.addScriptTag({content:`const FIELD_ENEMIES={"lava-golem":{animation:{idle:"/idle.gif",attack:"/attack.gif",durationMs:3850,impactMs:1750}}}; const state={screen:"battle"}; const unit={id:"g",fieldEnemyId:"lava-golem",image:"/idle.gif"}; const battleState={enemy:{members:[{id:"other"},unit]}}; `+helpers});
  const result=await page.evaluate(async()=>{
    const group=document.querySelector(".enemy-group");
    const image=extEnemyMotion(unit).idle;
    const markup=hp=>`<div class="enemy-group-unit" data-enemy-id="other"><span>other</span></div><div class="enemy-group-unit" data-enemy-id="g"><img src="${image}" data-enemy-idle="${image}" data-enemy-fallback="/idle.gif"><span>${hp}</span></div>`;
    extRenderEnemyGroup(group,markup(100));
    const img=group.querySelector("img");
    await img.decode();
    const first=await extBeginEnemyMotion(unit);
    const idleAfterFailure=first===null&&img.getAttribute("src")===image;
    if(extEnemyBattleImage(unit)!==image) throw new Error("unexpected preload image");
    const recovery=extPrepareEnemyMotion(extEnemyMotion(unit));
    if(extPrepareEnemyMotion(extEnemyMotion(unit))!==recovery) throw new Error("duplicate preload");
    if(!await recovery) throw new Error("attack GIF fetch did not recover");
    // The load event should start playback even if decode() rejects.
    img.decode=()=>Promise.reject(new Error("fixture decode rejection"));
    const started=performance.now();
    const motion=await extBeginEnemyMotion(unit);
    if(!motion) throw new Error("attack did not start");
    const impact=performance.now()-started;
    const url=img.getAttribute("src");
    extRenderEnemyGroup(group,markup(70));
    const preserved=group.querySelector("img")===img&&img.getAttribute("src")===url&&img.isConnected&&group.children[1].textContent==="70";
    await motion.finish();
    const returned=img.getAttribute("src")==="/idle.gif";
    const elapsed=performance.now()-started;
    const second=await extBeginEnemyMotion(unit);
    const restarted=!!second&&img.getAttribute("src")!==url&&img.getAttribute("src").startsWith("blob:");
    if(second) await second.finish();
    return {impact,elapsed,idleAfterFailure,preserved,returned,restarted,other:extEnemyMotion({id:"other"})===undefined};
  });
  assert.ok(result.impact>=1700&&result.impact<3500,JSON.stringify(result));
  assert.ok(result.elapsed>=3800&&result.elapsed<6000,JSON.stringify(result));
  assert.ok(result.idleAfterFailure&&result.preserved&&result.returned&&result.restarted,JSON.stringify(result));
  assert.equal(attackRequests,2,"one failed request and one successful shared request");
  console.log("Enemy animation fixture: retry, shared preload, one-shot, impact, rerender, restore, replay passed.");
} finally {await browser.close();}

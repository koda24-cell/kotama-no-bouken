import { readFileSync } from "node:fs";

async function runTests(source,css){
  const assert=(condition,message)=>{if(!condition)throw new Error(message);};
  const section=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert(start>=0&&end>start,"missing source section");return source.slice(start,end);};
  const hitCode=section("const mageFireGifPath=","// 魔術師の魔法");
  const magicCode=section("async function applySequentialMagicHits(","async function executeAction(");
  // Compile the full classic script without executing global game startup.
  new Function(source);
  let tests=0;
  const check=(condition,message)=>{assert(condition,message);tests++;};
  const makeNode=()=>{
    const classes=new Set();
    return {isConnected:true,style:{},dataset:{},children:[],classList:{add:(...xs)=>xs.forEach(x=>classes.add(x)),remove:(...xs)=>xs.forEach(x=>classes.delete(x)),contains:x=>classes.has(x)},setAttribute(){},querySelector(){return null;},getBoundingClientRect(){return {left:0,top:0,width:200,height:100};},appendChild(n){this.children.push(n);},remove(){this.isConnected=false;}};
  };
  function overlay(speed,mode="load",reduced=false){
    const arena=makeNode(),target=makeNode(),nodes=[],timers=[],revoked=[],urls=[];
    const display={closest:()=>arena,querySelector:()=>target};
    const document={createElement(tag){const n=makeNode();nodes.push(n);if(tag==="img")Object.defineProperty(n,"src",{set(v){urls.push(v);if(mode!=="timeout")Promise.resolve().then(()=>{if(mode==="load")n.onload?.();else n.onerror?.();});}});return n;}};
    const env={document,window:{matchMedia:()=>({matches:reduced})},URL:{createObjectURL:()=>"blob:test-"+(urls.length+1),revokeObjectURL:v=>revoked.push(v)},battleSpeed:speed,displayEnemyNode:()=>display,battleDelayMs:n=>Math.round(n/speed),setTimeout:(fn,ms)=>{const t={fn,ms,cleared:false};timers.push(t);return t;},clearTimeout:t=>{if(t)t.cleared=true;}};
    const api=new Function("env","const {document,window,URL,battleSpeed,displayEnemyNode,battleDelayMs,setTimeout,clearTimeout}=env;"+hitCode+";return {showHitEffect};")(env);
    return {api,arena,target,nodes,timers,revoked,urls};
  }
  for(const speed of [1,2]){
    const h=overlay(speed);const duration=await h.api.showHitEffect("flame",h.target,{size:1});
    check(duration===(speed===1?3000:1500),"fire duration");
    check(h.nodes[0].classList.contains("hit-mage-fire")&&h.nodes[0].classList.contains("hit-has-sprite"),"loaded overlay classes");
    check(h.urls[0]==="blob:test-1","fresh URL");
    const cleanup=h.timers.find(t=>t.ms===duration&&!t.cleared);assert(cleanup,"cleanup timer");cleanup.fn();
    check(!h.nodes[0].isConnected&&h.revoked[0]==="blob:test-1","cleanup and revoke");
    await h.api.showHitEffect("flame",h.target,{size:1});
    check(h.urls[1]==="blob:test-2","fresh URL on replay");
  }
  for(const speed of [1,2]){
    const h=overlay(speed);const duration=await h.api.showHitEffect("lightning",h.target,{size:1});
    check(duration===(speed===1?3000:1500),"thunder duration");
    check(h.nodes[0].classList.contains("hit-mage-thunder")&&!h.nodes[0].classList.contains("hit-mage-fire")&&h.nodes[0].classList.contains("hit-has-sprite"),"thunder overlay classes");
    const cleanup=h.timers.find(t=>t.ms===duration&&!t.cleared);assert(cleanup,"thunder cleanup timer");cleanup.fn();
    check(!h.nodes[0].isConnected&&h.revoked[0]==="blob:test-1","thunder cleanup");
    await h.api.showHitEffect("lightning",h.target,{size:1});
    check(h.urls[1]==="blob:test-2","thunder fresh URL");
  }
  const thunderBroken=overlay(1,"error");check(await thunderBroken.api.showHitEffect("lightning",thunderBroken.target,{size:1})===0,"thunder error fallback");
  const broken=overlay(1,"error");check(await broken.api.showHitEffect("flame",broken.target,{size:1})===0,"load error fallback");
  check(!broken.nodes[0].classList.contains("hit-has-sprite")&&broken.revoked.length===1,"keep CSS fallback and revoke");
  const timeout=overlay(1,"timeout");const pending=timeout.api.showHitEffect("flame",timeout.target,{size:1});timeout.timers.find(t=>t.ms===1200).fn();
  check(await pending===0&&timeout.revoked.length===1,"decode timeout fallback");
  const reduced=overlay(1,"load",true);check(reduced.api.showHitEffect("flame",reduced.target,{size:1})===null&&reduced.urls.length===0,"reduced motion");
  const standard=overlay(1);standard.api.showHitEffect("flame",standard.target);
  check(standard.urls[0].includes("アニメ風の炎爆発アニメーション-1.gif"),"old flame mapping");
  standard.api.showHitEffect("ice",standard.target);standard.api.showHitEffect("lightning",standard.target);
  check(standard.urls[1].includes("青い氷")&&standard.urls[2].includes("紫電"),"ice and lightning unchanged");
  async function cast(id,actorId,stacks,reducedMotion,fast,loadOk){
    const events=[],node=makeNode(),target={ref:{id:"enemy",hp:100,maxHp:100}};
    const env={mageCompressionStacks:{mage:stacks},window:{matchMedia:()=>({matches:reducedMotion})},loadMageFireGif:async()=>{events.push("load");return loadOk?{size:1}:null;},loadMageThunderGif:async()=>{events.push("load-thunder");return loadOk?{size:1}:null;},enemyHpTotal:()=>100,enemyHitTargetNode:()=>node,displayEnemyNode:()=>null,showHitEffect:(kind,_target,blob)=>{events.push([kind,!!blob]);return blob?Promise.resolve(3000):null;},setTimeout:(fn,ms)=>{events.push(ms);fn();},wait:async ms=>{events.push(ms);},applyDamageToEnemyTarget:()=>{events.push("damage");return 10;},addBreakDamage(){},$:()=>null,combatNumber(){},flashEnemyDamage(){},sound(){},pushLog(){},renderBattle(){},lastEnemyAttackMissed:false};
    const keys=Object.keys(env);const fn=new Function(...keys,magicCode+";return applySequentialMagicHits;")(...Object.values(env));
    const dealt=await fn({},[target],10,{id,name:id,element:id==="freeze"?"氷":id==="thunder"?"雷":"炎"},{id:actorId,name:"actor"},fast);
    assert(dealt===10,"damage retained");return events;
  }
  let e=await cast("fire","mage",0,false,false,true);
  check(JSON.stringify(e)===JSON.stringify(["load",["flame",true],800,"damage",2200]),"fire dispatch and impact");
  for(const args of [["flare","mage",0,false,false,true],["fire","other",0,false,false,true],["fire","mage",3,false,false,true],["fire","mage",0,true,false,true],["fire","mage",0,false,true,true],["freeze","mage",0,false,false,true]]){
    e=await cast(...args);check(!e.includes("load")&&e.some(x=>Array.isArray(x)&&x[1]===false),"non-dedicated fallback: "+args.join(","));
  }
  e=await cast("fire","mage",0,false,false,false);check(e.includes("load")&&e.includes(140)&&e.includes(260)&&e.includes("damage"),"fetch failure fallback");
  e=await cast("thunder","mage",0,false,false,true);
  check(JSON.stringify(e)===JSON.stringify(["load-thunder",["lightning",true],800,"damage",2200]),"thunder dispatch and impact");
  for(const args of [["thunder","other",0,false,false,true],["thunder","mage",3,false,false,true],["thunder","mage",0,true,false,true],["thunder","mage",0,false,true,true]]){
    e=await cast(...args);check(!e.includes("load-thunder")&&!e.includes("load")&&e.some(x=>Array.isArray(x)&&x[0]==="lightning"&&x[1]===false),"thunder fallback: "+args.join(","));
  }
  e=await cast("thunder","mage",0,false,false,false);check(e.includes("load-thunder")&&e.includes(140)&&e.includes(260)&&e.includes("damage"),"thunder fetch failure fallback");
  check(css.includes(".hit-effect-anchored.hit-mage-fire{mix-blend-mode:screen;filter:none}"),"fire screen blend");
  check(css.includes(".hit-effect-anchored.hit-mage-thunder{mix-blend-mode:screen;filter:none}"),"thunder screen blend");
  // Verify the shared loader keeps independent caches and retries a failed fetch.
  const paths=[],timers=[];
  const loaderEnv={AbortController:class{constructor(){this.signal={};}abort(){}},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},fetch:async path=>{paths.push(path);return {ok:paths.length!==2,blob:async()=>({size:1})};}};
  const loader=new Function(...Object.keys(loaderEnv),hitCode+";return {loadMageFireGif,loadMageThunderGif};")(...Object.values(loaderEnv));
  check(!!await loader.loadMageFireGif()&&await loader.loadMageThunderGif()===null,"independent loader and failed fetch");
  check(!!await loader.loadMageThunderGif()&&!!await loader.loadMageFireGif()&&paths.length===3&&paths[0].includes("g29171")&&paths[1].includes("k7z015")&&paths[2]===paths[1],"retry thunder independently; fire cached");
  return tests;
}
const count=await runTests(readFileSync(new URL("../../script.js",import.meta.url),"utf8"),readFileSync(new URL("../../css/09-battle-effects.css",import.meta.url),"utf8"));
process.stdout.write("mage-fire VFX fixture: "+count+" passed\n");

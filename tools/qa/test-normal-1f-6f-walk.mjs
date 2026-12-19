// Observational QA: fresh save; no teleports, HP edits, save injection, admin
// flags, forced victory or disabling encounters. Drives normal movement and
// command handlers; never claims a pass if blocked by WebGL or gameplay.
import { chromium } from "playwright";
const base=process.env.KOTAMA_SMOKE_URL||"http://127.0.0.1:8000";
const browser=await chromium.launch({headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
const started=Date.now(),limit=6*60*1000;
let status="blocked",reason="time limit",last=null,lastFloor=null,loadingSince=0,steps=0;
const floors=[], battles=[], errors=[], missing=new Set();
page.on("pageerror",e=>errors.push(e.message));
page.on("response",r=>{if(r.url().startsWith(base+"/")&&r.status()>=400)missing.add(new URL(r.url()).pathname)});
page.on("dialog",d=>d.dismiss());
try{
 await page.goto(base+"/index.html?skipOpening",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.screen==="home");
 await page.evaluate(()=>{
   window.__walkLog=[];
   document.addEventListener("battle:end",e=>window.__walkLog.push({result:e.detail.result,enemy:battleState.enemy?.name,stage:battleState.stage,floor:fieldState.floor+1+(fieldState.area-1)*3,turns:battleState.turnCount+1,encounter:battleState.encounterMode}));
   document.getElementById("skip-button")?.click(); // existing 2x animation-speed setting
 });
 await page.locator("#start-button").click();
 while(Date.now()-started<limit){
  const state=await page.evaluate(()=>{
   const visible=id=>{const e=document.getElementById(id);return !!e&&!e.hidden&&e.getClientRects().length>0};
   const screen=document.body.dataset.screen,a=fieldState.area,f=fieldState.floor;
   return {screen,a,f,clear:!!stageCleared[2],stage1:!!stageCleared[1],max:state.maxUnlockedStage,lock:fieldState.lock,
    loading:visible("kotama-3d-loading"),loadFailed:visible("kotama-3d-loading")&&!document.querySelector("[data-loading-recovery]")?.hidden,
    loadLabel:document.querySelector("[data-loading-stage]")?.textContent,
    dialog:visible("field-dialog"),story:visible("story-event"),victory:visible("victory-screen"),
    busy:battleState.busy,result:visible("battle-result")?document.getElementById("result-title")?.textContent:null,
    point:fieldPlayerTile(),enemy:battleState.enemy?.name,level:getParty().map(c=>characterLevels[c.id]||1),
    canvas:!!window.KotamaField3D?.active(),logs:window.__walkLog.slice()};
  });
  last=state;
  if(state.clear){status="passed";reason="normal 6F victory";break}
  if(state.story){await page.locator("#story-event").click({timeout:2000}).catch(()=>{});continue}
  if(state.victory){await page.locator("#victory-screen").click({timeout:2500}).catch(()=>{});await page.waitForTimeout(220);continue}
  if(state.screen==="home"){
   if(state.stage1){await page.locator("#start-button").click();await page.locator("#stage-select-list [data-area='2'][data-floor='0']").click()}
   else {reason="returned to home before 3F clear";break}
   continue
  }
  if(state.screen==="battle"){
   if(state.result?.includes("DEFEAT")){reason="ordinary battle defeat";break}
   if(state.result && await page.locator("#next-stage-button").isVisible()){await page.locator("#next-stage-button").click({timeout:2500});continue}
   if(state.busy||state.result){await page.waitForTimeout(150);continue}
   const choice=await page.evaluate(()=>{
    const actor=currentActor();if(!actor)return null;
    const enemy=battleState.enemy,skills=getCharacterSkills(actor);
    const alive=livingParty(),hurt=alive.filter(c=>c.hp<effectiveStats(c).maxHp*.48).sort((a,b)=>a.hp/effectiveStats(a).maxHp-b.hp/effectiveStats(b).maxHp);
    const dead=getParty().filter(c=>c.hp<=0),can=s=>s&&actor.sp>=s.cost&&(!s.hpCost||actor.hp>s.hpCost+10)&&!skillUnavailableReason(actor,s);
    const get=id=>skills.find(s=>s.id===id);
    if(actor.id==="healer"){if(dead.length&&can(get("revive")))return {id:"revive",target:dead[0].id};if(hurt.length&&can(get("heal")))return {id:"heal",target:hurt[0].id};}
    const picks=actor.id==="mage"?["thunder","fire","freeze"].map(get).filter(can):actor.id==="kotama"?[get("magic-bullet")].filter(can):actor.id==="warrior"?[get("charge")].filter(can):[];
    const best=picks.find(s=>enemy.weaknesses?.includes(s.element))||picks.find(s=>!enemy.resistances?.includes(s.element));
    return best?{id:best.id}: {attack:true};
   });
   if(!choice){await page.waitForTimeout(100);continue}
   const command=page.locator("#battle-commands");
   // The existing refreshed UI swaps the original command list for a visible rail.
   // Choose the rendered control rather than clicking a hidden legacy button.
   const main=action=>page.locator("#battle-commands [data-action="+action+"]:visible, .battle-preview-primary-rail [data-rail-action="+action+"]:visible").first();
   if(choice.id){await main("skill").click({timeout:5000});await command.locator("[data-skill='"+choice.id+"']:visible").click({timeout:5000});}
   else await main("attack").click({timeout:5000});
   const ally=choice.target?command.locator("[data-target='"+choice.target+"']"):null;
   if(ally&&await ally.isVisible())await ally.click({timeout:2500});
   else{const enemy=command.locator("[data-enemy-target]").first();if(await enemy.isVisible())await enemy.click({timeout:2500});}
   continue
  }
  if(state.screen!=="field"){await page.waitForTimeout(200);continue}
  if(state.loading){
   if(!loadingSince)loadingSince=Date.now();
   if(state.loadFailed||Date.now()-loadingSince>75000){reason="3D load blocked: "+state.loadLabel;break}
   await page.waitForTimeout(250);continue
  }
  loadingSince=0;
  const floor=(state.a-1)*3+state.f+1;
  if(floor!==lastFloor&&state.canvas){lastFloor=floor;floors.push({floor,canvas:state.canvas,level:state.level});console.log("REACHED "+JSON.stringify(floors.at(-1)))}
  if(state.dialog){
   const choices=page.locator("#field-dialog [data-choice]");if(await choices.count()){
    const labels=await choices.allTextContents(),i=labels.findIndex(s=>/降りる|進む/.test(s));await choices.nth(i>=0?i:labels.length-1).click({timeout:2000});
   }else await page.keyboard.press("z");
   await page.waitForTimeout(150);continue
  }
  if(state.lock){await page.waitForTimeout(100);continue}
  const move=await page.evaluate(()=>{
   const a=fieldArea(),p=fieldPlayerTile(),dirs=Object.entries(FIELD_DIRS),gate=a.objects.find(o=>o.kind==="gate");
   const goal=a.down||gate;if(!goal)return {error:"no stairs or gate"};
   const low=getParty().some(c=>c.hp<effectiveStats(c).maxHp*.55||(c.id==="mage"&&c.sp<30)||(c.id==="kotama"&&c.sp<15));
   const lamps=low?a.objects.filter(o=>o.kind==="save"):[];
   const lampGoals=lamps.flatMap(o=>dirs.map(([dir,d])=>({tx:o.tx-d.dx,ty:o.ty-d.dy,dir,object:o}))).filter(v=>fieldCanEnter(a,v.tx,v.ty));
   const targets=lampGoals.length?lampGoals:[goal];
   const queue=[{tx:p.tx,ty:p.ty,path:[]}],seen=new Set([p.tx+","+p.ty]);
   let found=null;
   while(queue.length){const v=queue.shift(),target=targets.find(t=>t.tx===v.tx&&t.ty===v.ty);if(target){found={...v,target};break}
    for(const [dir,d] of dirs){
     const tx=v.tx+d.dx,ty=v.ty+d.dy,k=tx+","+ty,c=fieldTileAt(a,tx,ty);
     if(seen.has(k)||!fieldCanEnter(a,tx,ty)||["E","<",">","B"].includes(c)&&!targets.some(t=>t.tx===tx&&t.ty===ty))continue;
     if(fieldState.foes.some(f=>!f.defeated&&f.tx===tx&&f.ty===ty))continue;
     seen.add(k);queue.push({tx,ty,path:[...v.path,dir]});
    }
   }
   if(!found)return {error:"no traversable route"};
   if(!found.path.length){if(found.target.object){fieldTryStep(a,found.target.dir);fieldActionPressed();return {heal:true}}return {error:"standing on target without transition"}}
   return {moved:fieldTryStep(a,found.path[0]),direction:found.path[0]};
  });
  if(move.error){reason=move.error;break}
  if(move.moved)steps++;
  await page.waitForTimeout(240);
 }
}catch(e){reason=String(e.message).slice(0,350)}
finally{
 const log=await page.evaluate(()=>window.__walkLog||[]).catch(()=>last?.logs||[]);
 console.log("WALK_RESULT "+JSON.stringify({status,reason,floors,steps,battles:log,errors,missing:[...missing].length,last:last&&{screen:last.screen,area:last.a,floor:last.f,level:last.level,enemy:last.enemy,canvas:last.canvas,stage1:last.stage1,stage2:last.clear}}));
 await browser.close();
}

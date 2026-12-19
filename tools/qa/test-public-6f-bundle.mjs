import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
const base=process.env.KOTAMA_SMOKE_URL||"http://127.0.0.1:8000";
try{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 // An isolated new browser context, no existing user save.
 await page.addInitScript(()=>{window.KotamaCityV3Playtest=true;window.KotamaRuinsV4Playtest=true});
 await page.goto(base+"/index.html?skipOpening&f3industrial=1",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.screen==="home").catch(e=>{throw Error("home not reached; browser errors: "+errors.join("; ")+"; "+e.message)});
 const scope=await page.evaluate(()=>{
  fieldOpenFloorSelect();let list=[...document.querySelectorAll(".field-floor-button")].map(b=>b.textContent.trim());
  document.getElementById("stage-select-dialog").hidden=true;
  return {max:KotamaReleaseScope.maxArea,limited:KotamaReleaseScope.limited,list,dev:!!document.getElementById("kotama-admin-launcher"),v3:!!window.KotamaCityV3Layout,stage:state.maxUnlockedStage};
 });
 assert.deepEqual(scope,{max:2,limited:true,list:["1F","2F","3F","4F","5F","6F"],dev:false,v3:false,stage:1});
 for(const path of ["preview/f3-ruins-v4-playtest.html","preview/f3-city-v3-playtest.html","assets/battle-backgrounds/floor-03-ruins.webp","assets/music/Final%20Battle%20Arc.mp3","admin-tools.js"]){
  assert.equal((await page.request.get(base+"/"+path)).status(),404,path);
 }
 for(const path of ["assets/title/kotama-title.svg","assets/battle-backgrounds/floor-02-water.webp","assets/monsters/"+encodeURIComponent("氷晶をまとった鉱石ガニ.png"),"assets/music/"+encodeURIComponent("仕分け雨")+"/Sunny_day_shopping.mp3"]){
  assert.equal((await page.request.get(base+"/"+path)).status(),200,path);
 }
 assert.equal(errors.length,0,errors.join("\n"));
 console.log(JSON.stringify({scope,late404:5,early200:4,errors:errors.length}));
}finally{await browser.close()}

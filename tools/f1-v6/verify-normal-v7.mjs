/* Verify actual normal gameplay, no f1sacred flag; fresh browser only. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const legacy = process.argv.includes('--v7');
const out = legacy ? 'f1-v7-comparison' : 'f1-v7-normal-evidence';fs.mkdirSync(out,{recursive:true});
const read=p=>fs.readFileSync(p,'utf8');
const src=read('data/field-maps.js')+'\n'+read('field/f1-review-layout-v6.js')+'\n'+read('field.js');
function layouts(review){
 const ctx=review?{window:{KotamaSacredPlaytest:true}}:{};vm.createContext(ctx);
 vm.runInContext(src+'\nthis.result=[0,1,2].map(f=>{const a=fieldArea(1,f);return {map:a.floor.map,objects:a.objects,foes:a.floor.foes};});',ctx);
 return JSON.parse(JSON.stringify(ctx.result));
}
const original=layouts(false),reviewed=layouts(true);
const descriptor=JSON.parse(read('assets/3d/dungeons/b1_sacred_forest_candidates/scene/game-layout-v6.json')).beforeFingerprint.saveCriticalData;
const identity=o=>Object.fromEntries(['key','kind','tx','ty','dir','id'].filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
const sorted=rows=>rows.map(identity).sort((a,b)=>a.key.localeCompare(b.key));
assert.deepEqual(reviewed[2].map,descriptor.map);
assert.deepEqual(sorted(reviewed[2].objects),sorted(descriptor.objects));
const expected=[original[0],original[1],reviewed[2]];
const report={checks:[],errors:[],passed:false};
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1});
 await context.route(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.180\.0\/(.*)/,async route=>{
  const match=route.request().url().match(/three@0\.180\.0\/(.*)$/),root=path.resolve('node_modules/three'),file=path.resolve(root,match[1].split('?')[0]);
  if(!file.startsWith(root+path.sep))return route.abort();
  await route.fulfill({path:file,contentType:'text/javascript'});
 });
 await context.addInitScript(()=>{
  const old=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){if(this===localStorage&&(key==='fantasyRpgSave'||/^kotamaSaveSlot\d+$/.test(String(key))))return;return old.call(this,key,value);};
  localStorage.setItem('kotama.field3d.quality','low');localStorage.setItem('kotama.field3d.maxFps','20');
  localStorage.setItem('kotamaAudioSettings',JSON.stringify({bgmEnabled:false,seEnabled:false,bgmVolume:0,seVolume:0}));
 });
 const page=await context.newPage();
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|shader error/i.test(m.text()))report.errors.push(m.text());});
 await page.goto('http://127.0.0.1:8000/index.html?skipOpening'+(legacy?'&f1daylight=0':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof fieldEnterArea==='function'&&window.KotamaField3D?.gameReviewState,null,{timeout:180000});
 await page.evaluate(()=>{
  // Keep the actual game renderer, avoid redrawing the same static QA pose on SwiftShader.
  const api=KotamaField3D, draw=api.frame;
  let last='';
  api.frame=()=>{
    const key=[fieldState.floor,fieldState.x,fieldState.y,fieldState.dir].join('/');
    if(!api.active()){last='';draw();return}
    if(key!==last){draw(); if(api.stats()?.triangles>0)last=key}
  };
  window.persistAutoSave=()=>true;
  try{tutorialFinish();tutorialClose();}catch{}
  tutorialState.phase='complete';tutorialState.completed=true;tutorialState.started=false;
  document.querySelectorAll('#tutorial-overlay').forEach(el=>el.hidden=true);
  document.body.classList.remove('tutorial-home-focus','tutorial-active');
  state.firstStageStarted=true;state.maxUnlockedStage=5;
  fieldState.flags.prologue=true;fieldState.flags['labyrinth-tutorial']=true;
  for(let f=0;f<3;f++)fieldState.flags['floor:1-'+f]=true;
  if(typeof eventRead!=='undefined')for(const e of stageEvents||[])eventRead[e.id]=true;
  fieldState.nextEncounter=1000000;fieldState.steps=0;
 });
 const live=await page.evaluate(()=>[0,1,2].map(f=>{const a=fieldArea(1,f);return {map:a.floor.map,objects:a.objects,foes:a.floor.foes};}));
 for(let f=0;f<3;f++){
  assert.deepEqual(live[f].map,expected[f].map);
  assert.deepEqual(sorted(live[f].objects),sorted(expected[f].objects));
  assert.deepEqual(live[f].foes,original[f].foes);
  assert.deepEqual(live[f].objects.map(o=>o.key).sort(),original[f].objects.map(o=>o.key).sort());
  assert.deepEqual(live[f].objects.filter(o=>o.kind==='chest').map(o=>[o.key,o.reward]).sort(),original[f].objects.filter(o=>o.kind==='chest').map(o=>[o.key,o.reward]).sort());
 }
 for(let z=0;z<original[2].map.length;z++)for(let x=0;x<original[2].map[z].length;x++){
  const a=original[2].map[z][x],b=live[2].map[z][x];
  if(a!==b)assert(a==='#'||b==='.', 'Unexpected change to old floor tile');
 }
 for(const f of [0,1,2]){
  await page.evaluate(async f=>{await fieldEnterArea(1,{floor:f,adminSkip:true,fromHome:f===0});},f);
  for(let i=0;i<90;i++){
   const busy=await page.evaluate(()=>{if(fieldDialogTyping){fieldDialogTyping();return true;}if(fieldDialogAdvance){const next=fieldDialogAdvance;fieldDialogAdvance=null;next();return true;}if(fieldChoiceState){fieldChoiceState.done(fieldChoiceState.count-1);return true;}for(const el of document.querySelectorAll('#story-event'))if(!el.hidden)el.querySelector('button')?.click();return !!fieldState.lock;});
   if(!busy)break;await page.waitForTimeout(80);
  }
  await page.waitForFunction(f=>{const api=window.KotamaField3D,d=api.gameReviewState();return api.active()&&d.builtKey==='1-'+f&&!d.buildingKey;},f,{timeout:180000});
  const d=await page.evaluate(()=>KotamaField3D.gameReviewState());
  console.log('FLOOR',f+1,JSON.stringify({env:d.environment,progression:d.firstLayerProgressionInfo,nature:d.natureV6Info?.counts,trial:d.staticTrialInfo?.presentationRevision,water:d.staticTrialInfo?.water,errors:[d.trialFallback,d.natureV6Error,d.firstLayerProgressionError,d.sacredWaterError]}));
  assert.equal(d.daylightV8Error,null);
  if (legacy) {
    assert.equal(d.daylightV8Info,null);
    assert.equal(d.environment.exposure,1.48);assert.equal(d.environment.fillIntensity,.32);
  } else {
    const sky = d.daylightV8Info;
    assert.equal(sky?.version,8);
    assert.equal(sky.floor,f);
    assert.equal(sky.disposed,false);
    assert.equal(d.environment.exposure,[1.44,1.43,1.44][f]);
    assert.equal(d.environment.fillIntensity,[.22,.20,.22][f]);
    if (f < 2) {
      assert.equal(sky.iteration,5);
      assert.equal(sky.courtyardCount,[159,48][f]);
      assert.ok(sky.openTiles.length > 0 && sky.openings.length > 0);
      assert.ok(sky.counts.shafts > 0);
    } else {
      assert.equal(sky.openings.length,3);
    }
  }
  assert.equal(d.natureV6Error,null);assert.ok(d.natureV6Info?.sourceHashesVerified);
  assert.ok(d.natureV6Info.counts.plants.sedge>0);
  if(f<2){assert.equal(d.firstLayerProgressionError,null);assert.ok(d.firstLayerProgressionInfo?.sourceHashesVerified);}
  if(f===1){assert.ok(d.natureV6Info.counts.walls.wall_f3>0);assert.ok(d.natureV6Info.counts.walls.native>0);}
  if(f===2){assert.equal(d.trialFallback,null);assert.equal(d.sacredWaterError,null);assert.equal(d.staticTrialInfo?.presentationRevision,'closed_ruins_v4');assert.ok(d.staticTrialInfo.sourceHashesVerified);assert.equal(d.staticTrialInfo.water?.version,4);assert.equal(d.staticTrialInfo.water.nativeWaterMeshes,11);}
  const pose=await page.evaluate(()=>{const a=fieldArea(),geo=KotamaField3D.natureGeometryReview(),walk=new Set(geo.walkTiles.map(t=>t.join(',')));const poses=geo.walkTiles.map(([x,z])=>({x,z,dir:walk.has(x+','+(z-1))&&walk.has(x+','+(z+1))?'up':walk.has((x-1)+','+z)&&walk.has((x+1)+','+z)?'right':null})).filter(p=>p.dir);return poses[Math.floor(poses.length*.45)];});
  await page.evaluate(({x,z,dir})=>{const p=fieldTileCenter(x,z);fieldState.x=p.x;fieldState.y=p.y;fieldState.dir=dir;fieldState.positioned=true;fieldState.view=null;fieldState.stepUntil=0;fieldState.triggerTile=x+','+z;fieldUpdateVision(true);fieldUpdateNear();KotamaField3D.build();},pose);
  await page.waitForFunction(({x,z})=>{const p=KotamaField3D.gameReviewState().camera?.position;return p&&Math.hypot(p[0]-x*4,p[2]-z*4)<2;},pose,{timeout:120000});
  await page.screenshot({path:out+'/'+(f+1)+'f.png',timeout:120000});
  if(f===2){
   const waterPose=await page.evaluate(()=>{const a=fieldArea();for(let z=0;z<a.h;z++)for(let x=0;x<a.w;x++)if(fieldCanEnter(a,x,z,'player'))for(const [dir,dx,dz] of [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]])if(fieldTileAt(a,x+dx,z+dz)==='~')return{x,z,dir};});
   assert.ok(waterPose);
   await page.evaluate(({x,z,dir})=>{const p=fieldTileCenter(x,z);fieldState.x=p.x;fieldState.y=p.y;fieldState.dir=dir;fieldState.positioned=true;fieldState.view=null;fieldState.stepUntil=0;fieldState.triggerTile=x+','+z;fieldUpdateVision(true);fieldUpdateNear();KotamaField3D.build();},waterPose);
   await page.waitForFunction(()=>KotamaField3D.gameReviewState().staticTrialInfo?.water?.shaderCompiled===true,null,{timeout:120000});
   await page.screenshot({path:out+'/3f-water.png',timeout:120000});
  }
  report.checks.push({floor:f+1,pose,diagnostic:d});
 }
 assert.deepEqual(report.errors,[]);
 assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k==='fantasyRpgSave'||/^kotamaSaveSlot\d+$/.test(k))),[]);
 report.passed=true;
}finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}

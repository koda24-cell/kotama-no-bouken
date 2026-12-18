/* QA only. Public source + invented saves + padded public legacy map.
   NOT a test of the protected V4 layout or private assets. No upload of screenshots. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const base='http://127.0.0.1:8000';
const candidate='52d48f40d8aa9555a0dc08dd19dd8f7aa6d18972';
execFileSync('git',['fetch','--no-tags','--depth=1','origin','refs/pull/1003/head'],{stdio:'inherit'});
assert.equal(execFileSync('git',['rev-parse','FETCH_HEAD'],{encoding:'utf8'}).trim(),candidate);
const source=p=>execFileSync('git',['show',candidate+':'+p],{encoding:'utf8'});
const maps=vm.createContext({});
vm.runInContext(fs.readFileSync('data/field-maps.js','utf8'),maps);
const floors=JSON.parse(vm.runInContext('JSON.stringify(FIELD_AREAS[3].floors)',maps));
const layout=Object.fromEntries(floors.map((f,i)=>{
  const w=Math.max(...f.map.map(r=>r.length))+2;
  const rows=['#'.repeat(w),...f.map.map(r=>('#'+r).padEnd(w,'#')),'#'.repeat(w)];
  return [String(i+7)+'F',{rows,h:rows.map(r=>Array.from(r,()=>0)),foes:f.foes||[]}];
}));
const bootstrap=execFileSync('python3',['-c','import json,sys; d=json.load(sys.stdin); ns={}; exec(d["source"],ns); print(ns["bootstrap"](d["layout"]))'],{input:JSON.stringify({source:source('tools/cloudflare-preview/normal_f3_integration.py'),layout}),encoding:'utf8'});
const adapter='window.KotamaRuinsV4Layout={setData(d){this.data=d},create(i,old){return {floor:{...old,map:this.data[["7F","8F","9F"][i]].rows,ruinsV4:true}}}};\n'+bootstrap+'\n'+source('tools/cloudflare-preview/f3_save_migration.js');
function once(s,a,b){assert.equal(s.split(a).length,2,'fixture anchor: '+a);return s.replace(a,b)}
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={candidate,scope:'public source, synthetic save and padded public legacy geometry; no protected V4 assets',webgl:null,migrations:[],publicPreview:[]};
const failures=[];
try{
  const glPage=await browser.newPage();
  report.webgl=await glPage.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=4;const gl=c.getContext('webgl2');if(!gl)return {ok:false};
    gl.clearColor(1,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);let p=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
    return {ok:gl.getError()===gl.NO_ERROR&&p.join(',')==='255,0,0,255',renderer:gl.getParameter(gl.RENDERER),pixel:[...p]};
  });
  console.log('WebGL2 real clear/readPixels:',JSON.stringify(report.webgl));if(!report.webgl.ok)failures.push('WebGL2');
  await glPage.close();
  for(let f=0;f<3;f++){
    let phase='setup';
    const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
    try{
      await context.route('**/qa-f3-synthetic-bootstrap.js',r=>r.fulfill({contentType:'application/javascript',body:adapter}));
      await context.route('**/index.html*',async r=>{const res=await r.fetch();const body=once(await res.text(),'<script src="./script.js?v=','<script src="/qa-f3-synthetic-bootstrap.js" defer></script><script src="./script.js?v=');await r.fulfill({response:res,body})});
      await context.route('**/field.js?*',async r=>{const res=await r.fetch();let body=once(await res.text(),'cacheKey = rnd ? `${key}@${rnd.tag}` : key;','cacheKey = rnd ? `${key}@${rnd.tag}` : (n===3&&window.KotamaF3Normal?.normal()?key+"@qa-v4":key);');body=once(body,'let floor = rnd ? rnd.floor : def.floors[f];','let floor = rnd ? rnd.floor : def.floors[f]; if(n===3&&window.KotamaF3Normal?.normal())floor=window.KotamaRuinsV4Layout.create(f,floor).floor;');await r.fulfill({response:res,body})});
      await context.route('**/field/field-interactions.js?*',async r=>{const res=await r.fetch();let body=once(await res.text(),'function fieldGatherPointRaw(floorKey, tx, ty) { return','function fieldGatherPointRaw(floorKey, tx, ty) { if(floorKey.startsWith("3-")&&window.KotamaF3Normal?.normal())return window.KotamaF3Normal.gatherRaw(floorKey,tx,ty); return');body=once(body,'const sig = typeof fieldRandomMazeSig === "function" ? fieldRandomMazeSig() : "";','const sig=(typeof fieldRandomMazeSig === "function" ? fieldRandomMazeSig() : "")+(window.KotamaF3Normal?.normal()?"|qa-v4":"|legacy");');await r.fulfill({response:res,body})});
      await context.route('**/field/field-navigation.js?*',async r=>{const res=await r.fetch();const body=once(await res.text(),'  dlg.hidden = false;','  window.KotamaF3Normal?.addMigrationControls?.(box);\n  dlg.hidden = false;');await r.fulfill({response:res,body})});
      const p=await context.newPage();const dialogs=[];
      p.on('dialog',async d=>{dialogs.push(d.type());await d.accept()});
      const ready=()=>p.waitForFunction(()=>document.body?.dataset.screen==='home'&&window.KotamaF3Normal?.available===true,{},{timeout:30000});
      await p.goto(base+'/index.html?skipOpening',{waitUntil:'domcontentloaded'});await ready();
      phase='seed';
      const old=await p.evaluate(f=>{
        state.maxUnlockedStage=3;state.firstStageStarted=true;state.gold=12345;stageEntered[3]=true;stageCleared[1]=true;stageCleared[2]=true;extSyncJobUnlocks();
        tutorialState.completed=true;tutorialState.phase='complete';tutorialState.started=false;tutorialSession=false;
        inventory[shopItems[0].id]=7;eventRead[stageEvents[0].id]=true;
        const a=fieldArea(3,f),pos=fieldTileCenter(a.start.tx,a.start.ty),cf=f===2?2:1,ca=fieldArea(3,cf),cp=ca.objects.find(o=>o.kind==='save');
        const near=[[0,1],[-1,0],[1,0],[0,-1]].map(([x,y])=>fieldTileCenter(cp.tx+x,cp.ty+y)).find(p=>!fieldBoxBlocked(ca,p.x,p.y));
        const flags={'floor:3-0':true,'floor:3-1':true,'floor:3-2':true,'puzzle:a3':true,'side:a3':true},gatherUsed={},gatherTimes={},discovered=[];
        for(let i=0;i<3;i++)for(const o of fieldArea(3,i).objects){if(o.kind==='chest'){flags[o.key]=true;discovered.push(o.key)}if(o.kind==='gather'){gatherUsed[o.key]=1;gatherTimes[o.key]=Date.now()-5000;discovered.push(o.key)}}
        const bits=Object.fromEntries([0,1,2].map(i=>['3-'+i,'8'.repeat(Math.ceil(fieldArea(3,i).w*fieldArea(3,i).h/4))]));bits['1-0']='8';
        fieldDeserialize({area:3,floor:f,positioned:true,dir:'right',...pos,checkpoint:{area:3,floor:cf,...near},flags,gatherUsed,gatherTimes,discovered,maps:bits,manualIcons:{'3-0':{'2,2':'marker'},'1-0':{'1,1':'marker'}},expedition:3});
        if(!persistAutoSave())throw Error('seed save failed');
        const game=createSaveData();localStorage.setItem('kotamaSaveSlot1',JSON.stringify({game,savedAt:'qa'}));return game;
      },f);
      const snapshot=()=>p.evaluate(()=>({game:createSaveData(),slot:JSON.parse(localStorage.getItem('kotamaSaveSlot1')),backups:Object.keys(localStorage).filter(k=>k.startsWith('kotamaF3MigrationBackup:')).map(k=>JSON.parse(localStorage.getItem(k))),v4:window.KotamaF3Normal.normal()}));
      const checkPayload=s=>{assert.equal(s.game.state.gold,old.state.gold);assert.deepEqual(s.game.state.party,old.state.party);assert.deepEqual(s.game.inventory,old.inventory);assert.deepEqual(s.game.equipment,old.equipment);assert.deepEqual(s.game.state.unlockedJobs,old.state.unlockedJobs);assert.deepEqual(s.game.eventRead,old.eventRead);assert.deepEqual(s.game.stageCleared,old.stageCleared);assert.deepEqual(s.game.stageEntered,old.stageEntered);assert.equal(s.game.field.floor,f);assert.deepEqual(s.slot.game,old)};
      phase='normal legacy reload control';
      await p.reload({waitUntil:'domcontentloaded'});await ready();const control=await snapshot();checkPayload(control);assert.equal(control.v4,false);assert.deepEqual(control.game.field.maps,old.field.maps);assert.equal(control.backups.length,0);
      console.log('PASS normal legacy reload control '+(7+f)+'F');
      phase='migrate via DOM';
      await p.evaluate(()=>fieldOpenFloorSelect());
      await p.getByRole('button',{name:'第3層 霧に沈む遺跡街をV4へ移行（バックアップ付き）',exact:true}).click({timeout:10000});
      let s=await snapshot();checkPayload(s);assert.equal(s.v4,true);assert.equal(s.backups.length,1);assert.deepEqual(s.backups[0].game,control.game);
      assert.equal(Object.keys(s.game.field.flags).filter(k=>k.startsWith('chest:3-')).length,Object.keys(old.field.flags).filter(k=>k.startsWith('chest:3-')).length);
      assert.equal(Object.keys(s.game.field.gatherUsed).filter(k=>k.startsWith('gather:3-')).length,Object.keys(old.field.gatherUsed).filter(k=>k.startsWith('gather:3-')).length);
      assert.ok(!Object.keys(s.game.field.maps).some(k=>k.startsWith('3-')));
      assert.ok(await p.evaluate(()=>!fieldBoxBlocked(fieldArea(3,fieldState.checkpoint.floor),fieldState.checkpoint.x,fieldState.checkpoint.y)));
      phase='V4 reload';await p.reload({waitUntil:'domcontentloaded'});await ready();s=await snapshot();checkPayload(s);assert.equal(s.v4,true);
      phase='restore via DOM';await p.evaluate(()=>fieldOpenFloorSelect());await p.getByRole('button',{name:/移行前のセーブを復元/}).click({timeout:10000});
      s=await snapshot();checkPayload(s);assert.equal(s.v4,false);assert.equal(s.backups.length,2);assert.deepEqual(s.game.field.maps,old.field.maps);assert.deepEqual(s.game.field.manualIcons,old.field.manualIcons);assert.deepEqual(s.game.field.checkpoint,old.field.checkpoint);
      phase='restored legacy reload';await p.reload({waitUntil:'domcontentloaded'});await ready();s=await snapshot();checkPayload(s);assert.equal(s.v4,false);assert.deepEqual(s.game.field.maps,old.field.maps);
      assert.deepEqual(dialogs,['confirm','confirm']);
      report.migrations.push({floor:f+7,status:'pass',migration:true,reload:true,restore:true,restoreReload:true,manualSlotPreserved:true});console.log('PASS synthetic '+(7+f)+'F migrate/reload/restore/reload via real DOM and localStorage');
    }catch(e){report.migrations.push({floor:f+7,status:'fail',phase,error:String(e.message).slice(0,300)});failures.push('migration '+(f+7)+'F');console.log('FAIL synthetic '+(7+f)+'F phase='+phase+':',e.message)}
    finally{await context.close()}
  }
  // Public V3 trial only: do not claim private V4 equivalence. No captures are uploaded.
  for(let f=0;f<3;f++){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    try{
      await page.goto(base+'/preview/f3-city-v3-playtest.html?floor='+f,{waitUntil:'domcontentloaded'});
      const game=page.frameLocator('#game');
      await game.locator('.field-3d-canvas').waitFor({state:'visible',timeout:45000});
      const frame=await page.locator('#game').elementHandle().then(e=>e.contentFrame());
      await frame.waitForFunction(()=>window.KotamaIndustrialPlaytestReady&&window.KotamaField3D?.active()&&window.KotamaField3D.renderInfo()?.calls>0,{}, {timeout:45000});
      const rendered=await frame.evaluate(()=>({floor:fieldState.floor,active:window.KotamaField3D.active(),draw:window.KotamaField3D.renderInfo(),title:fieldFloorLabel(),canvas:[document.querySelector('.field-3d-canvas').width,document.querySelector('.field-3d-canvas').height]}));
      assert.equal(rendered.floor,f);assert.ok(rendered.draw.triangles>0);report.publicPreview.push({floor:f+7,status:'pass',rendered});console.log('PASS public V3 render '+(7+f)+'F',JSON.stringify(rendered));
    }catch(e){report.publicPreview.push({floor:f+7,status:'fail',error:String(e.message).slice(0,300)});failures.push('public V3 render '+(7+f)+'F');console.log('FAIL public V3 '+(7+f)+'F:',e.message)}
    finally{await page.close()}
  }
}finally{await browser.close();fs.mkdirSync('qa-output',{recursive:true});fs.writeFileSync('qa-output/f3-browser-synthetic.json',JSON.stringify(report,null,2));}
assert.deepEqual(failures,[]);

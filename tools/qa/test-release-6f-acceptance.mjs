import { chromium } from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=process.env.KOTAMA_SMOKE_URL||'http://127.0.0.1:8000';
const browser=await chromium.launch({headless:true});
const results=[];
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.on('dialog',d=>d.accept());
const check=async(name,fn)=>{try{const data=await fn();results.push({name,...data});}catch(e){results.push({name,status:'blocked',reason:String(e.message).slice(0,400)});}};
const ready=async()=>{await page.waitForFunction(()=>document.body.dataset.screen==='home',{}, {timeout:20000});await page.locator('#tutorial-overlay').waitFor({state:'hidden',timeout:10000});};
try{
  await page.goto(base+'/index.html?skipOpening',{waitUntil:'domcontentloaded'});await ready();
  await check('floor-scope-and-current-boss',async()=>{
    const data=await page.evaluate(()=>{
      state.maxUnlockedStage=2;state.firstStageStarted=true;stageCleared[1]=true;delete stageCleared[2];
      battleState.adminBossId=null;battleState.hiddenBossMode=false;
      const a=fieldArea(2,2), e=createEnemy(2);
      const observedNames=[...new Set(Array.from({length:20},()=>createEnemy(2).name))];
      fieldState.flags['floor:2-2']=true;fieldOpenFloorSelect();
      const enabled=[...document.querySelectorAll('.field-floor-button:not(:disabled)')].map(b=>b.textContent.trim());
      const before={enabled,boss:e.name,observedNames,memberCount:e.members?.length||1,floor:fieldFloorLabel(2,2),hasGate:a.grid.some(row=>row.includes('B'))};
      // Isolated, deliberately advanced save fixture, not a battle completion claim.
      state.maxUnlockedStage=3;stageCleared[2]=true;fieldOpenFloorSelect();
      const after={enabled:[...document.querySelectorAll('.field-floor-button:not(:disabled)')].map(b=>b.textContent.trim()),sevenEnabled:!document.querySelector('[data-area="3"][data-floor="0"]').disabled};
      document.getElementById('stage-select-dialog').hidden=true;
      return {before,after};
    });
    return {status:data.before.floor==='6F'&&data.before.hasGate&&data.before.boss==='クリスタリア'&&!data.after.sevenEnabled?'passed':'failed',data};
  });
  let fixture;
  await check('existing-explored-save-roundtrip',async()=>{
    fixture=await page.evaluate(()=>{
      state.gold=876;state.maxUnlockedStage=3;state.firstStageStarted=true;
      stageCleared={1:true,2:true};eventRead['wolf-intro']=true;
      fieldState.area=3;fieldState.floor=1;fieldPlaceAtStart();
      const a=fieldArea();fieldState.flags={'floor:3-0':true,'floor:3-1':true};
      const savedChest=a.objects.find(o=>o.kind==='chest');if(savedChest)fieldState.flags[savedChest.key]=true;
      fieldState.explored['3-1']=new Uint8Array(a.w*a.h);fieldState.explored['3-1'][0]=1;
      const game=createSaveData();
      const slot=JSON.stringify({game,savedAt:'2026-12-19T00:00:00.000Z',battle:null});
      localStorage.setItem('kotamaSaveSlot1',slot);
      localStorage.setItem('fantasyRpgSave',JSON.stringify(game));
      return {game,slot};
    });
    await page.reload({waitUntil:'domcontentloaded'});await ready();
    const data=await page.evaluate(()=>({game:createSaveData(),slot:localStorage.getItem('kotamaSaveSlot1')}));
    const f=fixture.game, g=data.game;
    const beforeFlags=f.field.flags,afterFlags=g.field.flags;
    const flagDelta={lost:Object.keys(beforeFlags).filter(k=>afterFlags[k]!==beforeFlags[k]),added:Object.keys(afterFlags).filter(k=>!Object.hasOwn(beforeFlags,k))};
    const preserved={slot:data.slot===fixture.slot,gold:g.state.gold===f.state.gold,party:JSON.stringify(g.state.party)===JSON.stringify(f.state.party),progress:g.state.maxUnlockedStage===f.state.maxUnlockedStage&&g.stageCleared[2]===true,area:g.field.area===3&&g.field.floor===1,position:g.field.x===f.field.x&&g.field.y===f.field.y&&g.field.positioned===f.field.positioned,flags:flagDelta.lost.length===0,map:g.field.maps['3-1']===f.field.maps['3-1'],event:g.eventRead['wolf-intro']===true,saveVersion:g.saveVersion};
    return {status:Object.entries(preserved).every(([k,v])=>k==='saveVersion'?v===12:v===true)?'passed':'failed',data:{...preserved,flagDelta}};
  });
  await check('legacy-v11-manual-slot-compatibility',async()=>{
    const data=await page.evaluate(()=>{
      const game=createSaveData();game.saveVersion=11;game.state.gold=679;
      const slot=JSON.stringify({game,savedAt:'2026-12-19T00:00:00.000Z',battle:null});
      const slot1=localStorage.getItem('kotamaSaveSlot1');
      localStorage.setItem('kotamaSaveSlot2',slot);
      loadSaveSlot(2);
      const loaded=createSaveData();
      return {version12:loaded.saveVersion===12,gold:loaded.state.gold===679,progress:loaded.state.maxUnlockedStage===game.state.maxUnlockedStage,slot2Unchanged:localStorage.getItem('kotamaSaveSlot2')===slot,slot1Unchanged:slot1!==null&&localStorage.getItem('kotamaSaveSlot1')===slot1};
    });
    return {status:Object.values(data).every(Boolean)?'passed':'failed',data};
  });
  await check('v4-unavailable-do-not-overwrite',async()=>{
    const data=await page.evaluate(()=>{
      const game=createSaveData();game.field.flags['f3-layout-v4']=true;
      const orig=localStorage.getItem('fantasyRpgSave'), slot1=localStorage.getItem('kotamaSaveSlot1');
      const slot2=JSON.stringify({game,savedAt:'2026-12-19T00:00:00.000Z',battle:null});localStorage.setItem('kotamaSaveSlot2',slot2);
      const before=JSON.stringify(createSaveData());
      const rejected=loadGame(game)===false;loadSaveSlot(2);
      return {rejected,inMemory:JSON.stringify(createSaveData())===before,auto:localStorage.getItem('fantasyRpgSave')===orig,slot1:localStorage.getItem('kotamaSaveSlot1')===slot1,slot2:localStorage.getItem('kotamaSaveSlot2')===slot2};
    });
    return {status:Object.values(data).every(Boolean)?'passed':'failed',data};
  });
  await check('5f-6f-random-map-save-marker',async()=>{
    const data=await page.evaluate(()=>{
      const base=createSaveData();
      base.field.expedition=7;
      base.field.area=2;base.field.floor=2;base.field.positioned=false;
      base.field.flags={...base.field.flags,'floor:2-1':true,'floor:2-2':true,'rmaze:e7':true};
      fieldDeserialize(base.field);
      for(const f of [1,2]){
        const a=fieldArea(2,f), arr=new Uint8Array(a.w*a.h);arr[a.start.ty*a.w+a.start.tx]=1;fieldState.explored['2-'+f]=arr;
      }
      const source=createSaveData();
      const mapExpected=Object.fromEntries(['2-1','2-2'].map(k=>[k,source.field.maps[k]]));
      const count=m=>Object.keys(m).filter(k=>k==='2-1'||k==='2-2').length;
      const slot1=localStorage.getItem('kotamaSaveSlot1'),slot2=localStorage.getItem('kotamaSaveSlot2');
      const auto=localStorage.getItem('fantasyRpgSave');
      fieldDeserialize(source.field);
      const kept=fieldSerialize();
      const legacy=JSON.parse(JSON.stringify(source));delete legacy.field.flags['rmaze:e7'];
      fieldDeserialize(legacy.field);
      const normalized=fieldSerialize();
      return {modernMapCount:count(kept.maps),modernExact:['2-1','2-2'].every(k=>mapExpected[k]&&mapExpected[k]===kept.maps[k]),legacyMapCount:count(normalized.maps),legacyMarkerAdded:normalized.flags['rmaze:e7']===true,legacyFloorFlags:normalized.flags['floor:2-1']===true&&normalized.flags['floor:2-2']===true,storedBytesUnchanged:localStorage.getItem('fantasyRpgSave')===auto&&localStorage.getItem('kotamaSaveSlot1')===slot1&&localStorage.getItem('kotamaSaveSlot2')===slot2};
    });
    return {status:data.modernExact&&data.legacyMapCount===2&&data.storedBytesUnchanged?'passed':'failed',data};
  });
  await check('public-build-credit-and-dev-ui',async()=>{
    const data=await page.evaluate(()=>({creditUI:[...document.querySelectorAll('button,a')].filter(e=>/クレジット|credits/i.test(e.textContent||'')).length,devLauncher:!!document.getElementById('kotama-admin-launcher'),floorCount:Object.values(FIELD_AREAS).reduce((n,a)=>n+a.floors.length,0)}));
    return {status: data.creditUI>0&&!data.devLauncher?'passed':'failed',data};
  });
}finally{
  await browser.close();
  fs.mkdirSync('qa-output',{recursive:true});
  fs.writeFileSync('qa-output/release-6f-acceptance.json',JSON.stringify({scope:'isolated synthetic save; no live user data or protected assets',results},null,2));
  console.log(JSON.stringify(results,null,2));
}
assert.ok(results.length===6&&results.every(r=>r.status!=='blocked'),'QA execution incomplete');

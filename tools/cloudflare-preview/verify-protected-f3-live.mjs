// Protected live QA: no private screenshots, coordinates, asset names, save contents or credentials in logs.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = 'https://kotama-private-probe-20261127.pages.dev';
const password = process.env.PREVIEW_PASSWORD;
const revision = process.env.EXPECTED_DEVELOPMENT || '228452001cb7';
if (!password) throw Error('missing preview credential');
const browser = await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let checkpoint = 'authentication';
let completed = 0;
const pass = name => { completed++; console.log('PASS '+name); };
async function login(ctx){
  const reply=await ctx.request.post(root+'/__login',{form:{password,next:'/'},maxRedirects:0});
  assert.equal(reply.status(),303);
}
async function prepare(phone){
  const ctx=await browser.newContext(phone?{viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'}:{viewport:{width:1280,height:800},deviceScaleFactor:1});
  await login(ctx);
  // Use the same pinned Three.js version without relying on a third-party CDN during QA.
  await ctx.route(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.180\.0\/(.*)/,async route=>{
    const match=route.request().url().match(/three@0\.180\.0\/(.*)$/),base=path.resolve('node_modules/three'),file=path.resolve(base,match[1].split('?')[0]);
    if(!file.startsWith(base+path.sep)) return route.abort();
    await route.fulfill({path:file,contentType:'text/javascript'});
  });
  await ctx.addInitScript(()=>{
    localStorage.setItem('kotama.field3d.quality','low');
    localStorage.setItem('kotama.field3d.maxFps','20');
    localStorage.setItem('kotamaAudioSettings',JSON.stringify({bgmEnabled:false,seEnabled:false,bgmVolume:0,seVolume:0}));
  });
  const page=await ctx.newPage();
  const errors=[];
  page.on('pageerror',()=>errors.push('page'));
  page.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|shader error|\[field\] 更新エラー|3Dマップの組み立てに失敗/.test(m.text()))errors.push('render');});
  await page.goto(root+'/index.html?skipOpening',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.KotamaF3Normal?.available&&window.KotamaField3D?.gameReviewState,{},{timeout:120000});
  await page.evaluate(()=>{
    try{tutorialFinish();tutorialClose();}catch{}
    tutorialState.phase='complete';tutorialState.completed=true;tutorialState.started=false;
    document.querySelectorAll('#tutorial-overlay').forEach(el=>el.hidden=true);
    document.body.classList.remove('tutorial-home-focus','tutorial-active');
    state.firstStageStarted=true;state.maxUnlockedStage=5;
    fieldState.area=1;fieldState.floor=0;fieldState.flags={prologue:true,'labyrinth-tutorial':true};
    delete stageEntered[3];delete stageCleared[3];fieldState.explored={};fieldState.discovered={};fieldState.manualIcons={};fieldState.gatherUsed={};fieldState.gatherTimes={};fieldState.checkpoint=null;
    for(const e of stageEvents||[])eventRead[e.id]=true;
    window.kotamaAdminEncounterSettings={disableRandom:true,forceNext:false};
  });
  return {ctx,page,errors};
}
async function rendered(page,n,f){
  await page.waitForFunction(({n,f})=>{const api=window.KotamaField3D,d=api.gameReviewState();return api.active()&&d.builtKey===(n+'-'+f+(n===3?'@v4':''))&&!d.buildingKey;},{n,f},{timeout:180000});
  await page.waitForFunction(()=>KotamaField3D.renderInfo().calls>0,null,{timeout:30000});
  const d=await page.evaluate(()=>({review:KotamaField3D.gameReviewState(),theme:KotamaField3D.themeInfo(),stats:KotamaField3D.renderInfo()}));
  assert.equal(d.review.environment.area,n);
  assert.ok(d.stats.triangles>0);
  if(n===1){
    assert.ok(d.review.natureV6Info?.sourceHashesVerified);
    assert.equal(d.review.natureV6Error,null);
    if(f<2)assert.ok(d.review.firstLayerProgressionInfo?.sourceHashesVerified);
    if(f===2){assert.equal(d.review.staticTrialInfo?.presentationRevision,'closed_ruins_v4');assert.ok(d.review.staticTrialInfo?.sourceHashesVerified);assert.equal(d.review.staticTrialInfo?.water?.version,4);assert.equal(d.review.trialFallback,null);}
  }else assert.equal(d.theme?.v4,true);
  // Capture actual frames locally; never upload private images.
  const buf=await page.screenshot({timeout:60000});
  assert.ok(buf.length>10000);
}
async function enter(page,n,f){
  await page.evaluate(async ({n,f})=>{await fieldEnterArea(n,{floor:f,adminSkip:true,fromHome:true});},{n,f});
  await rendered(page,n,f);
}
try{
  const gate=await browser.newContext();
  await login(gate);
  checkpoint='published revision and bootstrap';
  let ready=false;
  for(let i=0;i<24;i++){
    const r=await gate.request.get(root+'/preview-info.html?qa='+i);
    const s=await gate.request.get(root+'/field/f3-v4-normal-bootstrap.js?qa='+i);
    if(r.ok()&&(await r.text()).includes(revision)&&s.ok()&&(await s.text()).includes('KotamaF3Normal')){ready=true;break;}
    await new Promise(r=>setTimeout(r,10000));
  }
  assert.ok(ready);
  await gate.close();pass('deployed revision and protected bootstrap');
  for(const phone of [false,true]){
    const label=phone?'mobile':'desktop';
    checkpoint=label+' initialization';
    const {ctx,page,errors}=await prepare(phone);
    try{
      // Normal first-stratum regression.
      for(let f=0;f<3;f++){checkpoint=label+' first stratum '+(f+1);await enter(page,1,f);pass(checkpoint);}
      checkpoint=label+' normal V4 entry';
      await enter(page,3,0);
      assert.ok(await page.evaluate(()=>window.KotamaF3Normal.normal()&&fieldState.flags['f3-layout-v4']&&fieldArea().floor.ruinsV4));
      pass(checkpoint);
      checkpoint=label+' physical movement';
      const start=await page.evaluate(()=>{
        const a=fieldArea(),p=fieldPlayerTile();
        for(const [dir,d]of Object.entries(FIELD_DIRS)){const c=fieldTileAt(a,p.tx+d.dx,p.ty+d.dy);if(fieldCanEnter(a,p.tx+d.dx,p.ty+d.dy,'player')&&!['E','<','>','B'].includes(c)){fieldState.dir=dir;fieldState.stepUntil=0;return p;}}
        return null;
      });
      assert.ok(start);
      await page.keyboard.press('ArrowUp');
      await page.waitForFunction(p=>{const q=fieldPlayerTile();return p.tx!==q.tx||p.ty!==q.ty;},start,{timeout:20000});
      pass(checkpoint);
      if(!phone){
        checkpoint='desktop chest and gathering';
        const result=await page.evaluate(async()=>{
          // Auto-acknowledge dialogue only; actual reward and save functions remain intact.
          fieldSay=async()=>{};fieldAsk=async()=>0;fieldPlayScene=async()=>true;
          const a=fieldArea(),ch=a.objects.find(o=>o.kind==='chest'),ga=a.objects.find(o=>o.kind==='gather');
          if(!ch||!ga)return false;
          await fieldOpenChest(ch);
          const snapshot=JSON.stringify({gold:state.gold,inventory,materials});
          await fieldOpenChest(ch);
          if(snapshot!==JSON.stringify({gold:state.gold,inventory,materials})||!fieldState.flags[ch.key])return false;
          await fieldGather(ga);
          return fieldState.gatherUsed[ga.key]===1&&fieldState.gatherTimes[ga.key]>0;
        });
        assert.ok(result);pass(checkpoint);
        checkpoint='desktop puzzle reward';
        const puzzle=await page.evaluate(async()=>{
          const a=fieldArea(),cache=a.objects.find(o=>o.kind==='cache');
          if(!cache)return false;
          await fieldPuzzleSolve(cache.puzzle);
          const first=await fieldPuzzleOpenCache(cache);
          const second=await fieldPuzzleOpenCache(cache);
          return first===true&&second===false&&fieldPuzzleSolved(cache.puzzle);
        });
        assert.ok(puzzle);pass(checkpoint);
      }else await page.evaluate(()=>{fieldAsk=async()=>0;});
      for(let f=1;f<3;f++){
        checkpoint=label+' stair transition '+(f+7);
        await page.evaluate(async()=>{await fieldOnStairs('down');});
        await rendered(page,3,f);
        assert.ok(await page.evaluate(()=>{const a=fieldArea(),p=fieldPlayerTile();return p.tx===a.up.tx&&p.ty===a.up.ty;}));
        pass(checkpoint);
      }
      checkpoint=label+' save lamp and serialized reload';
      const saved=await page.evaluate(async()=>{
        fieldSay=async()=>{};fieldPlayScene=async()=>true;fieldAsk=async()=>1;
        const a=fieldArea(),lamp=a.objects.find(o=>o.kind==='save');
        if(!lamp)return false;
        await fieldUseSavePoint(lamp);
        const old=fieldSerialize(),flag=old.flags['f3-layout-v4'];
        if(!flag||!old.checkpoint)return false;
        fieldDeserialize(JSON.parse(JSON.stringify(old)));
        const restored=fieldSerialize();
        return !!restored.flags['f3-layout-v4']&&restored.floor===2&&!!restored.checkpoint&&restored.checkpoint.area===3&&fieldArea().floor.ruinsV4===true;
      });
      assert.ok(saved);pass(checkpoint);
      if(!phone){
        checkpoint='desktop boss gate lock';
        const locked=await page.evaluate(async()=>{
          delete fieldState.flags['a3-statue'];
          let calls=0;
          const original=fieldPlayScene;
          fieldPlayScene=async id=>{if(id===fieldArea().def.gateRequires.scene)calls++;return true;};
          try{await fieldOnGate();return calls===1&&state.screen==='field';}finally{fieldPlayScene=original;}
        });
        assert.ok(locked);pass(checkpoint);
        checkpoint='desktop actual boss battle start';
        await page.evaluate(async()=>{fieldState.flags['a3-statue']=true;fieldAsk=async()=>0;await fieldOnGate();});
        await page.waitForFunction(()=>state.screen==='battle'&&battleState.stage===3,null,{timeout:30000});
        pass(checkpoint);
      }
      checkpoint=label+' browser exceptions';
      assert.equal(errors.length,0);pass(checkpoint);
    }finally{await ctx.close();}
  }
  console.log('PASS TOTAL '+completed);
}catch(e){
  // Do not print Playwright errors, traces, screenshots, coordinates or URL details.
  console.log('FAIL '+checkpoint+'; completed '+completed);
  process.exitCode=1;
}finally{await browser.close();}

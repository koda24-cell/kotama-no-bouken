// Diagnostic only. Execute with existing pinned Playwright and Three, against an isolated local HTTP checkout.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const sha=process.env.QA_TARGET_SHA;
assert.match(sha||'',/^[0-9a-f]{40}$/);
const base='http://127.0.0.1:8000';
const report={sha,mode:'software-or-no-3d-control',cases:[]};
const browser=await chromium.launch({headless:true,timeout:20000,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function scenario(mobile,control){
 const out={mobile,control,checks:{},events:[],errors:[],status:'not_checked'};
 report.cases.push(out);
 const viewport=mobile?{width:844,height:390}:{width:1280,height:720};
 const context=await browser.newContext({viewport,screen:viewport,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
 let tab,page,accept=true,phase='startup',t0=Date.now();
 const check=(name,value)=>{out.checks[name]=value;};
 try{
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===base){
    if(control&&url.pathname.endsWith('/field/field-3d-view.js'))return route.fulfill({contentType:'text/javascript',body:'export {};'});
    return route.continue();
   }
   const prefix='https://cdn.jsdelivr.net/npm/three@0.180.0/';
   if(url.href.startsWith(prefix)){
    const root=path.resolve('node_modules/three'),file=path.resolve(root,url.pathname.slice('/npm/three@0.180.0/'.length));
    if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:'text/javascript'});
   }
   return route.abort();
  });
  await context.addInitScript(()=>{
   if(location.hostname!=='127.0.0.1')return;
   // Existing low-quality software-renderer QA preset, identical for all target SHAs.
   // No product settings or original user data are changed.
   localStorage.setItem('kotama.field3d.quality','low');
   localStorage.setItem('kotama.field3d.maxFps','20');
   const events=[];window.__museProbeEvents=events;
   const record=(name,extra={})=>{if(events.length<180)events.push({name,ms:Math.round(performance.now()),...extra});};
   for(const e of ['enter','dialog:open','dialog:close','leave'])document.addEventListener('field:'+e,event=>record(e,{sceneId:event.detail?.sceneId,area:event.detail?.area,floor:event.detail?.floor,lock:typeof fieldState==='undefined'?null:fieldState.lock}));
   document.addEventListener('click',e=>{if(e.target.closest?.('#start-button'))record('depart-click');},true);
   let last='';
   function watch(){
    const overlay=document.getElementById('kotama-3d-loading'),screen=document.body?.dataset.screen;
    if(!overlay||!screen)return;
    const label=overlay.querySelector('[data-loading-stage]')?.textContent||'';
    const key=JSON.stringify([screen,overlay.hidden,label]);
    if(key!==last){last=key;record('screen-loading',{screen,hidden:overlay.hidden,label});}
   }
   document.addEventListener('DOMContentLoaded',()=>{watch();new MutationObserver(watch).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','data-screen'],characterData:true,childList:true});});
  });
  tab=await context.newPage();
  tab.on('pageerror',e=>{if(out.errors.length<15)out.errors.push({kind:'pageerror',name:e.name});});
  tab.on('console',m=>{if(m.type()==='error'&&/^\[field\]|^\[field-3d\]|shader error/i.test(m.text())&&out.errors.length<15)out.errors.push({kind:'field-console-error'});});
  tab.on('dialog',async d=>{(out.nativeDialogs??=[]).push({phase,type:d.type()});try{if(accept)await d.accept();else await d.dismiss();}catch{}});
  await tab.goto(base+'/index.html?skipOpening&f3dTiming=1',{waitUntil:'domcontentloaded',timeout:30000});
  page=tab.mainFrame();
  if(mobile){const el=await tab.locator('#kotama-mobile-game').elementHandle({timeout:15000});page=await el.contentFrame();}
  assert.ok(page);
  await page.waitForFunction(()=>document.body.dataset.screen==='home'&&typeof fieldEnterArea==='function',null,{timeout:30000});
  await page.locator('#tutorial-overlay').waitFor({state:'hidden',timeout:10000});
  if(control)await page.evaluate(()=>{window.Kotama3DLoading.show=()=>{};window.Kotama3DLoading.hide();});
  else await page.waitForFunction(()=>typeof window.KotamaField3D?.active==='function',null,{timeout:45000});
  const snap=()=>page.evaluate(()=>{
   const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
   const a=fieldArea(),p=fieldPlayerTile();
   const can=Object.entries(FIELD_DIRS).filter(([,d])=>fieldCanEnter(a,p.tx+d.dx,p.ty+d.dy,'player')).map(([dir])=>dir);
   const api=window.KotamaField3D,loading=document.getElementById('kotama-3d-loading');
   return {ms:Math.round(performance.now()),screen:state.screen,area:fieldState.area,floor:fieldState.floor,lock:fieldState.lock,mapOpen:fieldState.mapOpen,modal:fieldModalOpen(),typing:!!fieldDialogTyping,advance:!!fieldDialogAdvance,choice:!!fieldChoiceState,dialogHidden:document.getElementById('field-dialog').hidden,storyHidden:document.getElementById('story-event').hidden,activeEvent:activeEvent?.id||null,raf:!!fieldRaf,position:[fieldState.x,fieldState.y],dir:fieldState.dir,can,loadingHidden:loading.hidden,adminHidden:document.getElementById('kotama-admin-panel')?.hidden,inventoryOpen:document.getElementById('field-inventory-dialog')?.open,modalCandidates:[...document.querySelectorAll('.game-dialog, #story-event, #tutorial-overlay')].filter(e=>!e.hidden).map(e=>({id:e.id,visible:visible(e)})),rendererActive:!!api?.active(),timing:api?.loadingTiming?.()??null};
  });
  const press=async selector=>{const loc=page.locator(selector);if(mobile)await loc.tap({timeout:5000});else await loc.click({timeout:5000});};
  const deadline=()=>Date.now()-t0>230000;
  const settle=async()=>{
   // Real click/tap actions only. Do not invoke the internal continuation or force lock=false.
   const stop=Date.now()+95000;
   let hiddenLocked=0;
   while(Date.now()<stop&&!deadline()){
    const s=await snap();
    if(!s.loadingHidden){await tab.waitForTimeout(250);continue;}
    if(!s.storyHidden){await press('#story-event');hiddenLocked=0;}
    else if(!s.dialogHidden){if(s.choice)return {status:'choice_requires_review',snapshot:s};await press('#field-dialog');hiddenLocked=0;}
    else if(!s.lock&&!s.modal&&!s.advance&&!s.choice&&s.raf&&(control||s.rendererActive))return {status:'passed',snapshot:s};
    else if(++hiddenLocked>=12&&s.loadingHidden&&s.lock&&!s.activeEvent&&!s.advance&&!s.typing)return {status:'lock_residual_candidate',snapshot:s};
    await tab.waitForTimeout(180);
   }
   return {status:'timeout',snapshot:await snap()};
  };
  const move=async()=>{
   const before=await snap();
   if(!before.can.length)return {status:'no_walkable_neighbor',before};
   const dirs=['up','right','down','left'],keys={up:'ArrowUp',right:'ArrowRight',down:'ArrowDown',left:'ArrowLeft'};
   const target=before.can.includes(before.dir)?before.dir:before.can[0];
   const key=async dir=>{if(mobile)await press('#field-pad [data-dir="'+dir+'"]');else await tab.keyboard.press(keys[dir]);};
   if(before.rendererActive){
    let count=0;
    while(count++<4){
     const s=await snap();if(s.dir===target)break;
     await key('right');await tab.waitForTimeout(300);
    }
    const facing=await snap();
    if(facing.dir!==target)return {status:'turn_failed',before,after:facing};
    await key('up');
   }else await key(target);
   try{await page.waitForFunction(old=>fieldState.x!==old[0]||fieldState.y!==old[1],before.position,{timeout:6000});}catch{}
   const after=await snap();
   return {status:after.position.some((v,i)=>v!==before.position[i])?'passed':'no_coordinate_change',before,after};
  };
  phase='departure';
  await press('#start-button');
  await page.waitForFunction(()=>state.screen==='field',null,{timeout:15000});
  phase='first-entry';
  const entry=await settle();check('firstEntry',entry);
  if(entry.status!=='passed')throw new Error('entry not settled');
  phase='movement';
  const movement=await move();check('movement',movement);
  phase='inventory';
  try{
   await press('#field-inventory-open');await page.waitForFunction(()=>document.getElementById('field-inventory-dialog').open,null,{timeout:5000});
   await press('#field-return-to-exploration');
   await page.waitForFunction(()=>!document.getElementById('field-inventory-dialog').open&&!fieldState.lock,null,{timeout:5000});
   check('inventory','passed');
  }catch{check('inventory',{status:'failed',snapshot:await snap()});}
  // Skip only after ordinary departure test, and never clear lock or set coordinates.
  phase='dev-skip';
  await press('#kotama-admin-launcher');await press('[data-admin-tab="progress"]');
  const skip=()=>press('[data-admin-skip-stage="1"][data-admin-skip-floor="2"]');
  if(sha==='3189d667f4d4eac2ed5c500107ebdd3db4356904'){
   accept=false;const before=await snap();await skip();const canceled=await snap();
   check('devCancel',{status:before.floor===canceled.floor&&!canceled.adminHidden?'passed':'failed',before,canceled});
   accept=true;
  }
  await skip();
  await page.waitForFunction(()=>fieldState.floor===2,null,{timeout:15000});
  const afterSkip=await snap();check('devPanel',{status:afterSkip.adminHidden?'closed':'remained',snapshot:afterSkip});
  if(!afterSkip.adminHidden)await press('#kotama-admin-close');
  phase='dev-entry';
  const dev=await settle();check('devEntry',dev);
  if(dev.status==='passed')check('devMovement',await move());
  out.status=entry.status==='passed'&&movement.status==='passed'&&out.checks.inventory==='passed'&&dev.status==='passed'&&out.checks.devMovement?.status==='passed'?'passed':'not_passed';
 }catch(e){out.phase=phase;out.status='not_passed';out.failure=e.name;try{out.last=await snapState(page);}catch{}}
 finally{
  if(page){try{out.events=await page.evaluate(()=>window.__museProbeEvents||[]);}catch{}}
  out.wallMs=Date.now()-t0;
  await context.close();
  console.log(JSON.stringify({sha,mobile,control,status:out.status,phase:out.phase||null,checks:Object.fromEntries(Object.entries(out.checks).map(([k,v])=>[k,typeof v==='string'?v:v.status])),wallMs:out.wallMs}));
 }
}
async function snapState(page){return page.evaluate(()=>({screen:typeof state==='undefined'?null:state.screen,lock:typeof fieldState==='undefined'?null:fieldState.lock,loadingHidden:document.getElementById('kotama-3d-loading')?.hidden,dialogHidden:document.getElementById('field-dialog')?.hidden,storyHidden:document.getElementById('story-event')?.hidden,advance:typeof fieldDialogAdvance==='undefined'?null:!!fieldDialogAdvance,activeEvent:typeof activeEvent==='undefined'?null:activeEvent?.id||null,timing:window.KotamaField3D?.loadingTiming?.()??null}));}
try{
 await scenario(false,true);
 await scenario(true,true);
 await scenario(false,false);
}finally{
 fs.mkdirSync('muse-field-evidence',{recursive:true});fs.writeFileSync('muse-field-evidence/report.json',JSON.stringify(report,null,2));await browser.close();
}
if(report.cases.some(c=>c.status!=='passed'))process.exitCode=1;

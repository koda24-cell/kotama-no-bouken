import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(base+'/index.html?skipOpening');
  await page.waitForFunction(()=>document.body.dataset.screen==='home');
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  const position=await page.evaluate(()=>{
    state.firstStageStarted=true;
    fieldShow();
    // Reuse the 2D operation fixture without waiting for the 3D asset bundle.
    window.Kotama3DLoading?.hide();
    fieldState.dir='left';
    return {x:fieldState.x,y:fieldState.y};
  });
  await page.locator('#field-inventory-open').click();
  await page.locator('#field-inventory-suspend-tab').click();
  await page.waitForFunction(()=>document.body.dataset.screen==='home');
  await page.reload();
  await page.locator('#field-resume-button').click();
  await page.waitForFunction(()=>document.body.dataset.screen==='field');
  const restored=await page.evaluate(()=>({x:fieldState.x,y:fieldState.y,dir:fieldState.dir,area:fieldState.area,floor:fieldState.floor}));
  assert.deepEqual(restored,{...position,dir:'left',area:1,floor:0});

  const fallback=await page.evaluate(()=>{
    const {dir,...legacy}=fieldSerialize();
    fieldDeserialize(legacy);
    const omitted=fieldState.dir;
    fieldState.dir='right';
    fieldDeserialize({...legacy,dir:'northwest'});
    return [omitted,fieldState.dir];
  });
  assert.deepEqual(fallback,['down','down']);
  console.log('Exploration facing: suspend, reload, resume, legacy and invalid direction passed.');
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(base+'/index.html?skipOpening');
  await page.waitForFunction(()=>document.body.dataset.screen==='home');
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  await page.evaluate(()=>{
    const game=createSaveData();
    game.state.gold=55;
    localStorage.setItem('kotamaSaveSlot1',JSON.stringify({game,battle:null}));
    state.gold=195;
    window.fixtureSetItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='kotamaSaveSlot1')throw new DOMException('fixture quota','QuotaExceededError');
      return window.fixtureSetItem.call(this,key,value);
    };
  });
  const open=async()=>{
    await page.locator('#list-button').click();
    await page.locator('#save-button').click();
  };
  const save=page.locator('#save-slot-list [data-slot="1"]');
  const help=page.locator('#save-dialog-help');
  const visible=page.locator('#save-dialog');
  const gold=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('kotamaSaveSlot1')).game.state.gold);
  await open();
  await save.click();
  assert.equal(await gold(),55);
  assert.equal(await visible.isVisible(),true);
  assert.match(await help.textContent(),/保存できませんでした/);
  assert.deepEqual(errors,[]);

  await page.evaluate(()=>{ Storage.prototype.setItem=window.fixtureSetItem; });
  await save.click();
  assert.equal(await gold(),195);
  assert.equal(await visible.isVisible(),false);
  await open();
  assert.equal(await help.textContent(),'保存先のスロットを選択してください。');
  console.log('Manual save: quota failure reported, prior slot kept, retry saved, guidance reset.');
} finally {
  await browser.close();
}

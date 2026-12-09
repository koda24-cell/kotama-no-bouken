import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(base+'/index.html?skipOpening',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.dataset.screen==='home'&&typeof createSaveData==='function');
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  const expected=await page.evaluate(()=>{
    // A disposable save with both an explicitly empty and a valid rear slot.
    equipment.healer.armor=null;
    equipment.mage.armor="linen-robe";
    // Match the loader's canonical representation of unlearned nodes.
    for(const {id} of characters){
      for(const node of treeNodes(id))setTreeLevel(id,node.id,0);
    }
    const learned=treeNodes("mage")[0].id;
    setTreeLevel("mage",learned,1);
    unlockedSkills.mage=[learned];
    state.gold=731;
    state.firstStageStarted=true;
    state.maxUnlockedStage=3;
    fieldRandomMazeOnLoad();
    return createSaveData();
  });
  await page.locator('#list-button').click();
  await page.locator('#save-button').click();
  await page.locator('#save-slot-list [data-slot="1"]').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('kotamaSaveSlot1')).game);
  const keys=['state','inventory','equipment','unlockedSkills','skillLevels','characterLevels','stageCleared','field'];
  for(const key of keys) assert.deepEqual(saved[key],expected[key],key);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.dataset.screen==='home'&&typeof createSaveData==='function');
  await page.locator('#list-button').click();
  await page.locator('#load-button').click();
  assert.equal(await page.locator('#load-slot-list [data-slot="2"]').isDisabled(),true);
  await page.locator('#load-slot-list [data-slot="1"]').click();
  await page.locator('#load-dialog').waitFor({state:'hidden'});
  const actual=await page.evaluate(()=>createSaveData());
  for(const key of keys) assert.deepEqual(actual[key],saved[key],key);
  // Store a representative legacy snapshot with a front-only item on a rear member.
  await page.evaluate(() => {
    const slot=JSON.parse(localStorage.getItem("kotamaSaveSlot1"));
    slot.game.saveVersion=4;
    slot.game.equipment.healer.armor="leather-armor";
    localStorage.setItem("kotamaSaveSlot2",JSON.stringify(slot));
  });
  await page.locator('#list-button').click();
  await page.locator('#load-button').click();
  await page.locator('#load-slot-list [data-slot="2"]').click();
  await page.locator('#load-dialog').waitFor({state:'hidden'});
  const legacy=await page.evaluate(()=>createSaveData());
  assert.equal(legacy.equipment.healer.armor,'linen-robe');
  assert.equal(legacy.inventory['leather-armor'],(saved.inventory['leather-armor']||0)+1);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'passed',keys,emptySlotDisabled:true,legacyArmorMigrated:true,errors}));
} finally {await browser.close();}

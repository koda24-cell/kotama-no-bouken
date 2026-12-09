import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage();
  const messages = [];
  page.on('dialog', async dialog => {
    messages.push(dialog.type());
    await dialog.accept();
  });
  await page.goto(base+'/index.html?skipOpening');
  await page.waitForFunction(() => document.body.dataset.screen === 'home');
  const resume = page.locator('#field-resume-button');

  const original = await page.evaluate(() => {
    const save = createSaveData();
    localStorage.setItem('fantasyRpgSave', JSON.stringify(save));
    const broken = {...save, state:{...save.state, gold:null}};
    localStorage.setItem('kotamaFieldSuspend', JSON.stringify(broken));
    showScreen('home');
    return {save,broken};
  });
  async function checkStored(save, suspended) {
    const stored = await page.evaluate(() => ({
      save:JSON.parse(localStorage.getItem('fantasyRpgSave')),
      suspended:JSON.parse(localStorage.getItem('kotamaFieldSuspend')),
    }));
    assert.deepEqual(stored,{save,suspended});
  }

  await resume.click();
  await checkStored(original.save,original.broken);
  assert.equal(await page.locator('body').getAttribute('data-screen'),'home');
  assert.deepEqual(messages,['confirm','alert']);

  const valid = await page.evaluate(save => {
    const spot = fieldArea(1,0).start;
    const position = fieldTileCenter(spot.tx,spot.ty);
    const candidate = {
      ...save,
      state:{...save.state,gold:271},
      field:{...save.field,area:1,floor:0,x:position.x,y:position.y,positioned:true},
    };
    localStorage.setItem('kotamaFieldSuspend',JSON.stringify(candidate));
    window.fixtureStorageSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if (key === 'fantasyRpgSave') throw new DOMException('fixture quota','QuotaExceededError');
      return window.fixtureStorageSet.call(this,key,value);
    };
    return candidate;
  },original.save);
  await resume.click();
  await checkStored(original.save,valid);
  assert.deepEqual(messages,['confirm','alert','confirm','alert']);

  await page.evaluate(() => {
    Storage.prototype.setItem = window.fixtureStorageSet;
    showScreen('home');
  });
  await resume.click();
  await page.waitForFunction(() => document.body.dataset.screen === 'field');
  const restored = await page.evaluate(() => ({
    suspended:localStorage.getItem('kotamaFieldSuspend'),
    save:JSON.parse(localStorage.getItem('fantasyRpgSave')),
  }));
  assert.equal(restored.suspended,null);
  assert.equal(restored.save.state.gold,271);
  for (const key of ['area','floor','x','y']){
    assert.equal(restored.save.field[key],valid.field[key],key);
  }
  console.log('Exploration resume: invalid save, failed autosave, and successful resume passed.');
} finally {
  await browser.close();
}

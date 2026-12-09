import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto(base+'/index.html?skipOpening');
  const home = () => page.waitForFunction(() => document.body.dataset.screen === 'home');
  await home();
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  await page.evaluate(() => {
    state.gold = 1000;
    state.maxUnlockedStage = 2;
    Object.assign(materials,recipes.find(recipe => recipe.id === 'wolf-fang-sword').needs);
    materials.slime_jelly = 5;
    persistAutoSave();
  });
  const snapshot = () => page.evaluate(() => {
    const {state:{gold},inventory,equipment,materials,weaponLevels} = createSaveData();
    return {gold,inventory,equipment,materials,weaponLevels};
  });
  const reload = async () => {
    await page.reload();
    await home();
    return snapshot();
  };
  const nav = name => page.locator('.main-nav [data-screen="'+name+'"]').click();
  const workshop = async () => {
    await nav('training');
    await page.locator('[data-training-view="gear"]').click();
  };

  // Let the existing loader normalize the starter equipment before comparing.
  await reload();
  await nav('shop');
  await page.locator('[data-product-key="forest-guard-sword"]').click();
  const buy = page.locator('[data-buy-item="forest-guard-sword"][data-buy-mode="equip"]');
  await buy.click();
  const bought = await snapshot();
  assert.equal(bought.gold,920);
  assert.equal(bought.equipment.kotama.weapon,'forest-guard-sword');
  assert.deepEqual(await reload(),bought,'purchase survived reload');

  await workshop();
  await page.locator('[data-craft="wolf-fang-sword"]').click();
  const crafted = await snapshot();
  assert.equal(crafted.gold,870);
  assert.equal(crafted.inventory['wolf-fang-sword'],1);
  assert.equal(crafted.materials.monster_fang,0);
  // Empty material stacks are omitted when deserializing.
  delete crafted.materials.monster_fang;
  assert.deepEqual(await reload(),crafted,'craft survived reload');

  await workshop();
  await page.locator('[data-enhance="forest-guard-sword"]').click();
  const enhanced = await snapshot();
  assert.equal(enhanced.weaponLevels['forest-guard-sword'],1);
  assert.ok(enhanced.gold<crafted.gold);
  assert.deepEqual(await reload(),enhanced,'enhancement survived reload');

  const failed = await page.evaluate(() => {
    const before = localStorage.getItem('fantasyRpgSave');
    craftRecipe('wolf-fang-sword');
    return {before,after:localStorage.getItem('fantasyRpgSave')};
  });
  assert.equal(failed.after,failed.before,'failed craft did not write a save');
  console.log('Town transactions: purchase, crafting, enhancement, and failed craft passed.');
} finally {
  await browser.close();
}

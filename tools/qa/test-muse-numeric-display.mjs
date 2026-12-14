import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto(base+'/index.html?skipOpening');
  await page.waitForFunction(() => document.body.dataset.screen === 'home');
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  const result = await page.evaluate(() => ({
    signs: [8,-8,0].map(formatSignedStat),
    recipes: recipes.map(r=>({id:r.id,workshop:recipeEffectText(r,true),effect:itemById(r.id).effect})),
    negative:recipeEffectText({attackBonus:-8},true)
  }));
  assert.deepEqual(result.signs,['+8','-8','0']);
  assert.equal(result.negative,'ATK -8');
  assert.deepEqual(result.recipes.find(r=>r.id==='goblin-shield'),
    {id:'goblin-shield',workshop:'防御 +10',effect:'防御 +10'});
  assert.equal(result.recipes.find(r=>r.id==='wolf-fang-sword').workshop,'ATK +30');
  assert.equal(result.recipes.find(r=>r.id==='slime-rod').workshop,'SP攻撃 +20');
  for(const recipe of result.recipes)assert.doesNotMatch(recipe.workshop+' '+recipe.effect,/undefined|NaN|\+-/);
  await page.locator('.main-nav [data-screen="training"]').click();
  await page.locator('[data-training-view="gear"]').click();
  const shield = page.locator('[data-craft="goblin-shield"]').locator('..');
  assert.match(await shield.innerText(),/防御 \+10/);
  assert.doesNotMatch(await shield.innerText(),/undefined|NaN|\+-/);
  console.log('Recipe and signed-stat display checks passed.');
} finally {
  await browser.close();
}

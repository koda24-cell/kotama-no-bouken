import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto(base+'/index.html?skipOpening');
  await page.waitForFunction(() => document.body.dataset.screen === 'home');
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  await page.evaluate(() => {
    resetTransientBattleState();
    battleState.enemy = fieldCreateEnemy(['lava-golem'],1);
    battleState.tutorialMode = false;
    battleState.busy = false;
    battleState.stageFinished = false;
    battleState.turnOrder = getParty().map(c => c.id);
    battleState.currentActorIndex = 0;
    battleState.actions = [];
    getParty().forEach(c => { c.hp = Math.max(1,effectiveStats(c).maxHp-35); });
    inventory.potion = 1;
    showScreen('battle');
    renderBattle();
    renderActionMenu(true);
  });
  const commands = page.locator('#battle-commands');
  const items = () => commands.locator('[data-action="item"]').click();
  const potion = commands.locator('[data-item="potion"]');
  const back = () => commands.locator('[data-action="back"]').click();
  const selectPotion = async () => {
    await potion.click();
    await commands.locator('[data-target="kotama"]').click();
  };
  await items();
  await selectPotion();
  await items();
  assert.equal(await potion.count(),0,'second actor cannot reserve the same last potion');

  await back();
  await back();
  await items();
  assert.equal(await potion.count(),1,'undo releases the reservation');

  await page.evaluate(() => { inventory.potion = 2; renderItemMenu(currentActor()); });
  await selectPotion();
  await items();
  assert.match(await potion.textContent(),/×1/);
  await selectPotion();
  assert.deepEqual(await page.evaluate(() => ({
    count:inventory.potion,
    reserved:battleState.actions.filter(action => action?.type === 'item').length,
  })),{count:2,reserved:2});
  console.log('Battle items: last item reserved, undo released it, two queued without early consumption.');
} finally {
  await browser.close();
}

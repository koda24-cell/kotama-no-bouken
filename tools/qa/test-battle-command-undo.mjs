import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto(base+'/index.html?skipOpening');
  await page.waitForFunction(()=>document.body.dataset.screen==='home');
  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  const commands=page.locator('#battle-commands');
  const guard=()=>commands.locator('[data-action="guard"]').click();
  const undo=()=>commands.locator('[data-action="back"]').click();
  const choosePartner=async()=>{
    await commands.locator("[data-preview-union-toggle]").click();
    await commands.locator('[data-union="cross-break"]').click();
    await commands.locator('[data-partner="knight"]').click();
  };
  async function setup(order,dead=null){
    await page.evaluate(({order,dead})=>{
      resetTransientBattleState();
      Object.assign(battleState,{enemy:fieldCreateEnemy(['lava-golem'],1),tutorialMode:false,busy:false,
        stageFinished:false,turnOrder:order,currentActorIndex:0,actions:[],consumedActors:[]});
      state.party=order;
      for(const c of getParty()){
        c.hp=c.id===dead?0:effectiveStats(c).maxHp;
        battleState.unionGauges[c.id]=unionSkills[c.id].requiredHits;
      }
      showScreen('battle');
      renderBattle();
      renderActionMenu(true);
    },{order,dead});
  }
  const selection=()=>page.evaluate(()=>({
    actor:currentActor()?.id,
    commands:battleState.actions.filter(Boolean).map(({actor,type})=>[actor,type]),
    consumed:battleState.consumedActors,
  }));

  await setup(['kotama','knight','mage','healer'],'knight');
  await guard();
  assert.equal((await selection()).actor,'mage');
  await undo();
  assert.deepEqual(await selection(),{actor:'kotama',commands:[],consumed:[]});

  await setup(['warrior','knight','mage','healer']);
  await choosePartner();
  assert.equal((await selection()).actor,'mage');
  await undo();
  assert.deepEqual(await selection(),{actor:'warrior',commands:[],consumed:[]});
  await guard();
  assert.equal((await selection()).actor,'knight');

  await setup(['knight','warrior','mage','healer']);
  await guard();
  await choosePartner();
  assert.deepEqual(await selection(),{actor:'mage',commands:[['warrior','union']],consumed:['knight']});
  await undo();
  assert.deepEqual(await selection(),{actor:'warrior',commands:[['knight','guard']],consumed:[]});
  console.log('Battle undo: skipped KO, released future partner, restored prior partner action.');
} finally {
  await browser.close();
}

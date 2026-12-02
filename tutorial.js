"use strict";
/* ============================================================
   tutorial.js — 初回チュートリアル・操作ガイド
   状態データとゲーム本体の関数は script.js が提供する。
   ============================================================ */
let tutorialSession = null;

async function openTutorialFieldEvent(){
  const choices = tutorialState.completed ? ["探索の手引き", "閉じる"] : ["探索の手引き", "模擬戦を始める", "閉じる"];
  const message = tutorialState.completed
    ? "迷宮の手引き。スライムとの模擬戦は修了済みです。"
    : "迷宮の手引き。探索の操作を読むか、スライムとの模擬戦を始められます。";
  const choice = await fieldAsk(message, choices, "sign");
  if(choice === 0) await fieldPlayScene("labyrinth-tutorial");
  else if(choice === 1 && !tutorialState.completed) beginTutorial();
}

function tutorialOverlay(title,message,button="次へ"){
  const overlay=$("tutorial-overlay");if(!overlay)return;
  // 親画面のtransform等によるスタッキングコンテキストの影響を避け、画面直下に配置する。
  if(overlay.parentElement!==document.body)document.body.appendChild(overlay);
  // ガイド本文は画面最上部に表示し、対象箇所のスポットライトとは独立させる。
  $("tutorial-title").textContent=title;$("tutorial-message").textContent=message;
  $("tutorial-next").textContent=button||"次へ";overlay.hidden=false;
  overlay.setAttribute("data-tutorial-phase",tutorialState.phase||"intro");overlay.classList.toggle("tutorial-battle-mode",!!battleState.tutorialMode);
  tutorialSyncNextButton();syncTutorialActive();
  if(tutorialSpotlightTarget)updateTutorialSpotlight();
}
// 「次へ」を押しても次の説明に進まず消えるだけの段階では、ボタンを出さず、
// 光っている対象を直接操作させる。
const TUTORIAL_NO_NEXT=["battle-command","battle-sp-command","battle-guard-command","battle-union-command","battle-retreat"];
function tutorialSyncNextButton(){const b=$("tutorial-next");if(!b)return;const hide=TUTORIAL_NO_NEXT.includes(tutorialState.phase);b.hidden=hide;if(b.parentElement)b.parentElement.hidden=hide;}
function syncTutorialActive(){
  const active=!!(tutorialState.started&&!tutorialState.completed);
  document.body.classList.toggle("tutorial-active",active);
  let button=$("tutorial-skip");
  if(!button&&active){
    button=document.createElement("button");
    button.id="tutorial-skip";button.type="button";button.textContent="チュートリアルをスキップ";
    button.style.cssText="position:fixed;right:max(12px, env(safe-area-inset-right));bottom:max(12px, env(safe-area-inset-bottom));z-index:2147483647;pointer-events:auto;min-height:44px;padding:10px 14px;border:1px solid #aab5c6;border-radius:6px;background:#172131;color:#fff;font:inherit;font-size:13px;cursor:pointer;";
    document.body.appendChild(button);
    // Window capture precedes the document-level tutorial input lock.
    window.addEventListener("click",e=>{
      if(!button.hidden&&button.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();skipTutorial();}
    },true);
    window.addEventListener("keydown",e=>{
      if(!button.hidden&&e.target===button&&(e.key==="Enter"||e.key===" ")){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)skipTutorial();}
    },true);
  }
  if(button)button.hidden=!active;
}
function skipTutorial(){
  if(!tutorialSession)return;
  if(battleState.busy&&tutorialState.phase!=="battle-retreat"){
    setSystemMessage("戦闘の演出が終わると模擬戦を終了できます。");
    return;
  }
  if(window.confirm("模擬戦を中断して迷宮に戻りますか？ 手引きから再挑戦できます。"))tutorialFinish(false);
}
// 初期装備：コタマ以外は最初から装備している状態にする（空きスロットのみ補完）。
function ensureStarterGear(){
  const starters={knight:{weapon:"sword",armor:"leather-armor"},warrior:{weapon:"sword",armor:"leather-armor"},mage:{weapon:"mage-staff",armor:"linen-robe"},healer:{weapon:"mage-staff",armor:"linen-robe"},samurai:{katana1:"katana"}};
  for(const [cid,slots] of Object.entries(starters))for(const [slot,id] of Object.entries(slots))if(equipment[cid]&&!equipment[cid][slot])equipment[cid][slot]=id;
}
function updateTutorialSpotlight(){
  const spot=$("tutorial-spotlight"),overlay=$("tutorial-overlay"),target=tutorialSpotlightTarget;
  if(!spot)return;
  if(!target||!target.isConnected||!target.getClientRects().length||!overlay||overlay.hidden){spot.hidden=true;return;}
  const r=target.getBoundingClientRect(),pad=7;
  spot.style.left=`${Math.max(3,r.left-pad)}px`;
  spot.style.top=`${Math.max(3,r.top-pad)}px`;
  spot.style.width=`${Math.max(8,r.width+pad*2)}px`;
  spot.style.height=`${Math.max(8,r.height+pad*2)}px`;
  spot.hidden=false;
  positionTutorialPanel(r,pad);
}
// 説明パネルが緑の発光エリアと重なる場合は、重ならない側（上／下）へ移動する。
function positionTutorialPanel(r,pad=7){
  const overlay=$("tutorial-overlay"),panel=overlay?.querySelector(".tutorial-panel");
  if(!overlay||!panel)return;
  const hits=p=>r.top-pad<p.bottom&&r.bottom+pad>p.top&&r.left-pad<p.right&&r.right+pad>p.left;
  overlay.classList.remove("tutorial-panel-top");
  const bottomRect=panel.getBoundingClientRect();
  if(!hits(bottomRect))return;
  overlay.classList.add("tutorial-panel-top");
  const topRect=panel.getBoundingClientRect();
  // 上側でも重なる場合は、重なりの少ない下側へ戻す。
  if(hits(topRect)){
    const ov=p=>Math.max(0,Math.min(r.bottom,p.bottom)-Math.max(r.top,p.top));
    if(ov(bottomRect)<=ov(topRect))overlay.classList.remove("tutorial-panel-top");
  }
}
function tutorialClose(){const overlay=$("tutorial-overlay");if(overlay)overlay.hidden=true;tutorialSpotlightTarget=null;const spot=$("tutorial-spotlight");if(spot)spot.hidden=true;document.querySelectorAll(".tutorial-highlight").forEach(n=>n.classList.remove("tutorial-highlight"));tutorialSyncCommandLock();syncTutorialActive();}
function tutorialCommandAllowed(button){
  const phase=tutorialState.phase, mode=battleState.menuMode;
  if(!battleState.tutorialMode)return true;
  // 画面説明中はコマンド操作を全面禁止。指定された段階の指定操作だけ許可する。
  if(["battle","battle-enemy","battle-event","battle-event-warning","battle-party","battle-command-ui","battle-info-ui"].includes(phase))return false;
  if(phase==="battle-command")return mode==="target"?button.hasAttribute("data-enemy-target"):button.dataset.action==="attack";
  if(phase==="battle-sp-command")return mode==="target"?button.hasAttribute("data-enemy-target"):mode==="skill"?button.hasAttribute("data-skill"):button.dataset.action==="skill";
  if(phase==="battle-guard-command")return button.dataset.action==="guard";
  if(phase==="battle-union-command")return mode==="main"?button.matches("[data-preview-union-toggle], [data-union]"):button.matches("[data-union]");
  return false;
}
function tutorialSyncCommandLock(){
  const box=$("battle-commands");if(!box)return;
  const active=tutorialState.started&&!tutorialState.completed&&battleState.tutorialMode;
  box.querySelectorAll("button").forEach(b=>{
    if(!active){
      b.classList.remove("tutorial-command-allowed","tutorial-command-blocked");
      if(b.dataset.tutorialLocked!==undefined){b.disabled=b.dataset.tutorialWasDisabled==="1";delete b.dataset.tutorialLocked;delete b.dataset.tutorialWasDisabled;}
      return;
    }
    const allowed=tutorialCommandAllowed(b);
    if(b.dataset.tutorialLocked===undefined)b.dataset.tutorialWasDisabled=b.disabled?"1":"0";
    if(!allowed){b.dataset.tutorialLocked="1";b.disabled=true;b.classList.add("tutorial-command-blocked");b.classList.remove("tutorial-command-allowed");}
    else{b.dataset.tutorialLocked="0";b.disabled=b.dataset.tutorialWasDisabled==="1";b.classList.add("tutorial-command-allowed");b.classList.remove("tutorial-command-blocked");}
  });
}
function tutorialRefreshBattleGuide(){
  if(!battleState.tutorialMode||!tutorialState.started||tutorialState.completed)return;
  tutorialSyncCommandLock();
  const phase=tutorialState.phase,mode=battleState.menuMode;
  const selector=phase==="battle-union-command"?(mode==="main"?"[data-preview-union-toggle]":"[data-union]"):phase==="battle-command"?(mode==="target"?"[data-enemy-target]":"[data-action=attack]"):phase==="battle-sp-command"?(mode==="target"?"[data-enemy-target]":mode==="skill"?"[data-skill]":"[data-action=skill]"):phase==="battle-guard-command"?"[data-action=guard]":null;
  if(!selector||battleState.busy)return;
  const target=[...document.querySelectorAll("#battle-commands "+selector)].find(b=>!b.disabled&&b.getClientRects().length);
  if(!target)return;
  if(phase==="battle-union-command"&&mode==="union-preview"&&$("tutorial-overlay").hidden) tutorialOverlay("ユニオンスキルを選択","表示されたスキルを選んで発動しよう。");
  if(tutorialSpotlightTarget!==target){document.querySelectorAll(".tutorial-highlight").forEach(n=>n.classList.remove("tutorial-highlight"));tutorialSpotlightTarget=target;target.classList.add("tutorial-highlight");}
  updateTutorialSpotlight();
}
function tutorialHighlight(selector){
  document.querySelectorAll(".tutorial-highlight").forEach(n=>n.classList.remove("tutorial-highlight"));
  const el=selector?document.querySelector(selector):null;
  tutorialSpotlightTarget=el||null;
  if(el){el.classList.add("tutorial-highlight");el.scrollIntoView({block:"nearest",behavior:"auto"});}
  updateTutorialSpotlight();
  tutorialSyncCommandLock();tutorialSyncNextButton();
  return el;
}
window.addEventListener("resize",updateTutorialSpotlight);
window.addEventListener("scroll",updateTutorialSpotlight,true);
function beginTutorial(){
  tutorialSession={
    party:state.party,
    formationRows:window.kotamaBattleExportRows?.(),
    equipment:{kotama:equipment.kotama,knight:equipment.knight,mage:equipment.mage,healer:equipment.healer},
    combatants:characters.map(({id,hp,sp})=>({id,hp,sp}))
  };
  Object.assign(tutorialState,{started:true,phase:"battle-enemy",battlePhase:"tutorial-intro"});
  resetTransientBattleState();
  Object.assign(battleState,{
    tutorialMode:true, encounterMode:false, hiddenBossMode:false, adminBossId:null,
    fieldEnemyId:null, fieldEnemyGroup:null, fieldFoeKey:null,
    stage:1, maxStage:5, turnCount:0, koCount:0, rankResult:null, busy:false,
    actions:[], consumedActors:[], guarding:{}, log:[], stageFinished:false,
    lastRewardGold:0, currentActorIndex:0, actingIds:[], targetIds:[], pending:null
  });
  const practiceGear={
    kotama:{weapon:"sword",armor:"leather-armor"},
    knight:{weapon:"sword",armor:"leather-armor"},
    mage:{weapon:"mage-staff",armor:"linen-robe"},
    healer:{weapon:"mage-staff",armor:"linen-robe"}
  };
  state.party=Object.keys(practiceGear);
  battleState.turnOrder=[...state.party];
  window.kotamaBattleImportRows?.(null);
  for(const c of getParty()){
    equipment[c.id]={...practiceGear[c.id],accessory1:null,accessory2:null};
    c.hp=effectiveStats(c).maxHp;
    c.sp=c.maxSp;
  }
  battleState.unionGauges={kotama:0,knight:0,healer:0,warrior:0,mage:0,samurai:0};
  const slime={name:"スライムa",element:"無属性",weaknesses:["炎","氷","雷","聖"],resistances:[],
    physicalResistances:["斬撃","打撃","壊","突"],attack:12,defense:999,spDefense:35,physicalDamageRate:.03,
    gold:0,sprite:"slime",image:enemyData[0].image};
  // 練習中に強化済みの仲間を使っても、全コマンドを試せるようにする。
  const practiceHp=1200;
  battleState.enemy={...slime,hp:practiceHp*2,maxHp:practiceHp*2,memberCount:2,
    members:[1,2].map(i=>({...slime,id:`slime-a-${i}`,displayName:`練習用スライム ${i}`,hp:practiceHp,maxHp:practiceHp,alive:true}))};
  $("stage-title").textContent="入口での模擬戦";
  $("battle-result").hidden=true;
  $("battle-commands").hidden=false;
  $("battle-support").hidden=false;
  $("battle-support").textContent="戦闘の手引き";
  $("event-log").replaceChildren();
  $("battle-log").replaceChildren();
  showScreen("battle");
  $("battle-commands").inert=false;
  renderBattle();
  renderActionMenu();
  tutorialOverlay("練習用スライム","敵のHPはゲージで確認できます。この模擬戦では通常攻撃、SPスキル、防御、ユニオンを順に試します。");
  tutorialHighlight("#battle-enemy");
}
function tutorialFinish(completed){
  if(!tutorialSession)return;
  const {party,formationRows,equipment:previousGear,combatants}=tutorialSession;
  tutorialSession=null;
  state.party=party;
  Object.assign(equipment,previousGear);
  window.kotamaBattleImportRows?.(formationRows);
  resetTransientBattleState();
  for(const {id,hp,sp} of combatants) Object.assign(getCharacter(id),{hp,sp});
  Object.assign(battleState,{tutorialMode:false,busy:false,enemy:null});
  Object.assign(tutorialState,{started:false,completed,phase:completed?"complete":"intro",battlePhase:completed?"done":"tutorial-intro"});
  if(completed&&!tutorialState.heroSwordGranted){
    if(!inventory["hero-sword"]&&equipment.kotama.weapon!=="hero-sword")inventory["hero-sword"]=1;
    tutorialState.heroSwordGranted=true;
  }
  tutorialClose();
  fieldShow({returning:true});
  persistAutoSave();
  if(completed) fieldSay("模擬戦を修了した！ 勇者の剣は拠点の「編成」で装備できる。");
}

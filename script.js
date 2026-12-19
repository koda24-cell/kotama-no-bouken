"use strict";

// Fantasy RPG - Battle風の固定フレーム / ターン制コマンド入力
const PARTY_LIMIT = 5;
// ゲーム進行・画面・セーブなどの処理を管理。固定データは data/ 以下に分離。
// キャラクター・ユニオンスキルの定義は data/characters.js に分離。
if(typeof extInstallCharacters==="function")extInstallCharacters(characters);
const state={screen:"home",gold:50,maxUnlockedStage:1,firstStageStarted:false,party:["kotama","knight","mage","healer"]};
// 素材所持数はプレイ中に変化するため、ゲーム状態として script.js で管理。
const materials={};
shopItems.push(...accessoryItems);
// [EXT] 新職業用の武器と、共用装備への職業追加
if(typeof extInstallItems==="function")extInstallItems(shopItems,enhancementMaterials);
function formatSignedStat(value){return value>0?`+${value}`:String(value);}
function recipeEffectText(recipe,workshop=false){
  const labels=[["attackBonus",workshop?"ATK":"攻撃力"],["spAttackBonus",workshop?"SP攻撃":"SP攻撃力"],["defenseBonus","防御力"],["spDefenseBonus","SP防御力"],["hpBonus","HP"]];
  return labels.filter(([key])=>Number.isFinite(recipe[key])&&recipe[key]!==0).map(([key,label])=>`${label} ${formatSignedStat(recipe[key])}`).join(" ／ ")||"能力値補正なし";
}
function weaponEnhancementEffectText(item,level){
  const mult=1+level*.1;
  return recipeEffectText({...item,attackBonus:Math.floor((item.attackBonus||0)*mult),spAttackBonus:Math.floor((item.spAttackBonus||0)*mult)});
}
for(const r of recipes)shopItems.push({...r,category:"weapon",craftedOnly:true,description:"素材から製作する武器。",effect:recipeEffectText(r),unlock:99});
const compendium = Object.fromEntries(["スライム","ゴブリン","オオカミ","ドラゴン","魔王","混沌の幻影"].map(name=>[name,{encountered:false,defeated:false}]));
const eventRead = {};
// [integration] PR #2 のコードが使っているが、PR #2 に宣言が無かったため、統合時に追加した（GPT確認待ち）。
// BGM_TRACK_KEYS は index.html のサウンドトラック一覧(data-track)と同じ17曲。初期解放は loadGame() と同じ home / normal / shop。商店曲は試用。
// ※ storySword / storySanctum を解放する処理は PR #2 に無いため、現状は未解放のまま。解放条件はGPTが決める。
const BGM_TRACK_KEYS=["arc","overture","ending","dragonDeckrail","dragonDerringer","hiddenZero","hiddenAgainst","hiddenSwirling","goblinSoldiers","goblinLeathers","slimeLower","slimeSakura","storySword","storySanctum","home","normal","shop"];
const bgmUnlocks={home:true,normal:true,shop:true};
const enemyEncounterCounts={};
let hiddenBossFirstClear=false;
// ストーリーイベント定義は data/progression.js に分離。
const growth={};
characters.forEach(c=>growth[c.id]={spent:{maxHp:0,attack:0,defense:0,maxSp:0,spAttack:0,spDefense:0},unspent:0});
// レベル値は既存仕様に経験値・必要経験値がないため初期値のみ管理する。
// 経験値システムからレベル変更を通知すると、その上昇分だけ成長ポイントを付与する。
const characterLevels={};
characters.forEach(c=>characterLevels[c.id]=1);
// 成長配分の編集中データ。確定するまで実際の能力値・セーブデータには反映しない。
// 成長配分の設定は data/progression.js に分離。
// 第4段階：実績・討伐数・最高ランク・使用職業の永続記録
const achievementUnlocked={};
let totalEnemyDefeats=0;
let bestRanks={};
let jobVictoryRoster=[];
let battleSpeed=1;
let tutorialState={started:false,completed:false,phase:"intro",battlePhase:"tutorial-intro",heroSwordGranted:false};
let tutorialSpotlightTarget=null;
let retryContext=null;
const unlockedSkills={};
characters.forEach(c=>unlockedSkills[c.id]=[]);
const trainingPoints={};characters.forEach(c=>trainingPoints[c.id]=5);
const mageCompressionStacks={mage:0};
let stageCleared={};
let stageEntered={};
let stageSkillPointAwarded={};
let selectedTrainingSkill=null;
let trainingTownView="tree",trainingTownRoute="base";
let selectedStartStage=1;
let battleStartSnapshot=null;
let pendingBattleResumeEnemy=null;
const DEFAULT_BGM_VOLUME=.15;
const DEFAULT_SE_VOLUME=.2;
let bgmVolume=DEFAULT_BGM_VOLUME,seVolume=DEFAULT_SE_VOLUME;
const weaponLevels={};
const inventory={};
const equipment={};
characters.forEach(c=>equipment[c.id]={weapon:null,armor:null,accessory1:null,accessory2:null,katana1:null,katana2:null});
// 初期装備：新規開始時から最低限の武器・防具を装備している状態にする。
equipment.kotama.weapon="sword";equipment.kotama.armor="leather-armor";
equipment.knight.weapon="sword";equipment.knight.armor="leather-armor";
equipment.warrior.weapon="sword";equipment.warrior.armor="leather-armor";
equipment.mage.weapon="mage-staff";equipment.mage.armor="linen-robe";
equipment.healer.weapon="mage-staff";equipment.healer.armor="linen-robe";
equipment.samurai.katana1="katana";
// 敵の基本データは data/enemies.js に分離。

const $=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const getCharacter=id=>characters.find(c=>c.id===id);
const getParty=()=>state.party.map(getCharacter).filter(Boolean);
const itemById=id=>shopItems.find(i=>i.id===id);
let formationTargetSlot=0;
let currentCategory="weapon", shopBuyerId="kotama", trainingCharacterId="kotama", purchasePopupTimer, audioContext=null, currentBgmKey="", prioritySoundUntil=0, readyChimeKey="", maouOmenTimer=null, goblinCharging=false, goblinTeamAttackPending=false, burnedTurns={}, specialOmenShown={}, storyTypingTimer=null, storyTypingComplete=true, retreatConfirmed=false, lastMp3SeAt=0, stageIntroStoryPending=false, maouIntroBgmPersistent=false, battleBgmSelections={}, lastBattleBgmSelections={};
let battleState={stage:1,maxStage:5,hiddenBossMode:false,enemy:null,turnCount:0,busy:false,fast:false,turnOrder:[],currentActorIndex:0,actions:[],consumedActors:[],guarding:{},tauntTarget:null,enemyStunned:false,aegisActive:false,defenseCampTurns:0,magicGuardActive:false,fullGuardActive:false,knightFullGuardCooldown:0,unionGauges:{...Object.fromEntries(characters.map(c=>[c.id,0]))},log:[],pending:null,menuMode:"main",targetIds:[],stageFinished:false,lastRewardGold:0,bossBgmChoice:null,koCount:0,rankResult:null,wolfEvasionTurns:0,wolfLastTargetId:null,wolfClones:[],wolfDisplayOrder:[],wolfCloneTurns:0,wolfCloneLastTargetId:null,wolfSplitPending:false,wolfHalfHpEvasionUsed:false,tutorialMode:false};
let goblinTeamAttackUsed=false, defenseDownFresh=new Set(), lastEnemyAttackMissed=false;

function playSe(file,volumeScale=1){
  const toggle=$("se-toggle");if(toggle&&!toggle.checked)return;
  lastMp3SeAt=performance.now();
  try{
    const path=file.endsWith(".mp3")?file:`${file}.mp3`;
    const audio=new Audio(encodeURI(path));
    audio.volume=Math.max(0,Math.min(1,seVolume*(0.5/3)*volumeScale));
    audio.preload="auto";
    audio.play().catch(error=>console.warn("SE再生に失敗:",path,error));
    return audio;
  }catch(error){console.warn("SE読み込みに失敗:",file,error);}
}
function sound(type="move",force=false){
  const toggle=$("se-toggle"); if(toggle&&!toggle.checked)return;
  if(performance.now()-lastMp3SeAt<700)return;
  if(!force&&performance.now()<prioritySoundUntil&&type!=="union")return;
  try{
    audioContext=audioContext||new (window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==="suspended")audioContext.resume();
    const osc=audioContext.createOscillator(),gain=audioContext.createGain();
    const now=audioContext.currentTime;
    const settings={move:[610,.035,"square",.018],select:[980,.065,"square",.035],back:[520,.07,"triangle",.025],error:[260,.11,"square",.03],damage:[190,.16,"sawtooth",.052],guard:[285,.28,"triangle",.055],heal:[1120,.13,"sine",.03],union:[1320,.22,"square",.04],buy:[880,.12,"triangle",.03]};
    const [freq,dur,wave,baseVol]=settings[type]||settings.select;const vol=Math.min(.9,baseVol*3*seVolume);
    osc.type=wave;osc.frequency.setValueAtTime(freq,now);if(type==="damage")osc.frequency.exponentialRampToValueAtTime(72,now+dur);if(type==="guard")osc.frequency.exponentialRampToValueAtTime(105,now+dur);
    gain.gain.setValueAtTime(vol,now);gain.gain.exponentialRampToValueAtTime(.0001,now+dur);
    osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+dur);if(type==="guard"){const clang=audioContext.createOscillator(),cg=audioContext.createGain();clang.type="sine";clang.frequency.setValueAtTime(920,now);clang.frequency.exponentialRampToValueAtTime(420,now+.2);cg.gain.setValueAtTime(Math.min(.9,.075*seVolume),now);cg.gain.exponentialRampToValueAtTime(.0001,now+.22);clang.connect(cg);cg.connect(audioContext.destination);clang.start(now);clang.stop(now+.23);}
  }catch(e){}
}
const SHOP_BGM_PATH="assets/music/仕分け雨/Sunny_day_shopping.mp3";
const BGM_LEVELS={battle:.20,boss:.65625,ending:.21875,story:.27,shop:.20};
const BGM_SYNTH_TRACKS={
  home:{notes:[261.63,329.63,392,329.63,293.66,349.23,440,392],gain:.021875,interval:1100,duration:1.22},
  normal:{notes:[220,277.18,329.63,277.18,196,246.94,293.66,246.94],gain:.025,interval:420,duration:.28}
};
let bgmPlayback=null,previewPlayback=null,storyPlayback=null,fadingStoryPlayback=null;

function isBgmEnabled(){return $("bgm-toggle")?.checked!==false;}
function musicAudioContext(){
  audioContext=audioContext||new (window.AudioContext||window.webkitAudioContext)();
  if(audioContext.state==="suspended"||audioContext.state==="interrupted")audioContext.resume().catch(()=>{});
  return audioContext;
}
function updateMusicVolume(playback){
  if(!playback)return;
  const volume=isBgmEnabled()?playback.level*bgmVolume*playback.fade:0;
  if(playback.gain)playback.gain.gain.value=volume;
  else {
    playback.audio.muted=volume===0;
    playback.audio.volume=volume;
  }
}
function createMusicGain(context){
  const gain=context.createGain();
  gain.connect(context.destination);
  return gain;
}
function musicFile(path,level){
  const audio=new Audio(path);
  audio.loop=true;
  audio.preload="auto";
  const playback={audio,level,fade:1};
  try{
    const context=musicAudioContext();
    playback.gain=createMusicGain(context);
    playback.source=context.createMediaElementSource(audio);
    playback.source.connect(playback.gain);
  }catch(error){
    // Older browsers can still play files directly through the media element.
    playback.gain?.disconnect();
    playback.gain=null;
  }
  updateMusicVolume(playback);
  return playback;
}
function musicSynth(track){
  const context=musicAudioContext(),gain=createMusicGain(context);
  const playback={gain,level:track.gain,fade:1};
  updateMusicVolume(playback);
  let step=0;
  const playNote=()=>{
    const oscillator=context.createOscillator(),envelope=context.createGain(),now=context.currentTime;
    oscillator.type="sine";
    oscillator.frequency.setValueAtTime(track.notes[step++%track.notes.length],now);
    envelope.gain.setValueAtTime(1,now);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+track.duration);
    oscillator.connect(envelope);
    envelope.connect(gain);
    oscillator.start(now);
    oscillator.stop(now+track.duration+.01);
    oscillator.onended=()=>envelope.disconnect();
  };
  playNote();
  playback.timer=setInterval(playNote,track.interval);
  return playback;
}
function stopMusic(playback){
  if(!playback)return;
  clearInterval(playback.timer);
  playback.audio?.pause();
  playback.source?.disconnect();
  playback.gain?.disconnect();
}
function currentBgmTrack(){
  if(state.screen==="home")return "home";
  if(state.screen==="shop")return "shop";
  if(state.screen==="clear")return "ending";
  if(state.screen==="field"&&typeof fieldBgmKey==="function")return fieldBgmKey();// [FIELD] エリアごとのフィールドBGM
  if(state.screen!=="battle")return "normal";
  if(battleState.encounterMode)return "normal";// [FIELD] 雑魚戦は通常戦闘BGM（ボス曲はボス戦だけ）
  if(battleState.stageFinished)return "normal";
  if(battleState.hiddenBossMode||battleState.enemy?.name==="混沌の幻影")return "hiddenBoss";
  // BGMは敵の撃破・次の敵出現では切り替えず、ステージ番号に固定する。
  if(battleState.stage===1)return "slime";
  if(battleState.stage===2)return "goblin";
  if(battleState.stage===4)return "dragon";
  if(battleState.stage===5)return "boss";
  return "normal";
}
function startBgm(){
  if(state.screen==="opening"||state.screen==="start-select"){stopBgm();return;}
  if(previewPlayback||(!activeEvent&&fadingStoryPlayback))return;
  if((activeEvent&&activeEvent.id!=="maou-intro")||(stageIntroStoryPending&&activeEvent?.id!=="maou-intro"&&!maouIntroBgmPersistent)){stopBgm();return;}
  if(!isBgmEnabled()){stopBgm();return;}
  const key=currentBgmTrack();
  if(bgmPlayback&&currentBgmKey===key){
    if(bgmPlayback.gain)musicAudioContext();
    if(bgmPlayback.audio?.paused)bgmPlayback.audio.play().catch(()=>{});
    return;
  }
  stopBgm();
  const playlists={
    shop:[encodeURI(SHOP_BGM_PATH)],
    ending:["assets/music/March_for__delightful_future.mp3"],
    boss:["assets/music/Final%20Battle%20Arc.mp3","assets/music/Final%20Battle%20Overture.mp3"],
    dragon:["assets/music/戦闘/Deckrail.mp3","assets/music/戦闘/Derringer.mp3"],
    hiddenBoss:["assets/music/戦闘/Zero_Defects.mp3","assets/music/戦闘/Do_not_go_against_me.mp3","assets/music/戦闘/Swirling_Black.mp3"],
    goblin:["assets/music/戦闘/Soldiers.mp3","assets/music/戦闘/Leathers_Motorcycle.mp3"],
    slime:["assets/music/戦闘/Lower_Sanctum.mp3","assets/music/戦闘/Sakura_Mellows.mp3"]
  };
  if(typeof fieldBgmPlaylists==="function")Object.assign(playlists,fieldBgmPlaylists());// [FIELD]
  if(playlists[key]){
    try{
      let track;
      if(key==="ending")track=playlists[key][0];
      else {
        if(!battleBgmSelections[key]){
          const choices=playlists[key].filter(candidate=>candidate!==lastBattleBgmSelections[key]);
          const pool=choices.length?choices:playlists[key];
          battleBgmSelections[key]=pool[Math.floor(Math.random()*pool.length)];
          lastBattleBgmSelections[key]=battleBgmSelections[key];
          if(key==="boss")battleState.bossBgmChoice=battleBgmSelections[key].includes("Overture")?"overture":"arc";
        }
        track=battleBgmSelections[key];
      }
      bgmPlayback=musicFile(track,BGM_LEVELS[key]??BGM_LEVELS.battle);
      currentBgmKey=key;
      bgmPlayback.audio.play().catch(()=>{});
    }catch(error){stopBgm();}
    return;
  }
  try{
    bgmPlayback=musicSynth(BGM_SYNTH_TRACKS[key]||BGM_SYNTH_TRACKS.normal);
    currentBgmKey=key;
  }catch(error){stopBgm();}
}
function playReadyChime(){
  prioritySoundUntil=performance.now()+520;
  playSe("assets/se/unionskill/キラーン！",.65/3);
}
function stopBgm(){
  stopMusic(bgmPlayback);
  bgmPlayback=null;
  currentBgmKey="";
}
function equippedItems(c){return Object.entries(equipment[c.id]||{}).map(([slot,id])=>{const item=itemById(id);if(!item)return null;const lv=weaponLevels[id]||0;if(item.category!=="weapon"||!lv)return item;const mult=1+lv*.1;return {...item,attackBonus:Math.floor((item.attackBonus||0)*mult),spAttackBonus:Math.floor((item.spAttackBonus||0)*mult)};}).filter(Boolean);}
// 同じアクセサリを2枠に装備しても同一効果は重複しない。別種類の効果は合算する。
function uniqueEquippedItems(c){const seen=new Set();return equippedItems(c).filter(item=>{const id=item.id||item.name;if(seen.has(id))return false;seen.add(id);return true;});}
function effectiveStats(c,growthOverride=null){const items=equippedItems(c);const offhand=c.id==="samurai"&&equipment.samurai?.katana1?items.find(i=>i.id===equipment.samurai.katana2):null;const sum=k=>items.reduce((n,i)=>n+(i[k]||0),0)-(k==="attackBonus"&&offhand?(offhand.attackBonus||0):0);const rate=k=>{const seen=new Set();return items.reduce((n,i)=>{if(!i[k])return n;const id=i.id||i.name;if(seen.has(id))return n;seen.add(id);return n+i[k];},0);};const g=growthOverride||growth[c.id]||{spent:{}};const bonus=BATTLE_RULES.classBonuses[c.id]||{};const raw={maxHp:c.maxHp+sum("hpBonus")+(g.spent.maxHp||0)*10,attack:c.attack+sum("attackBonus")+(g.spent.attack||0)*2,spAttack:c.spAttack+sum("spAttackBonus")+(g.spent.spAttack||0)*2,defense:Math.max(0,c.defense+sum("defenseBonus")+(g.spent.defense||0)*2-extDefenseDownAmount(c)),spDefense:(Number.isFinite(c.spDefense)?c.spDefense:Math.floor(c.defense/2))+sum("spDefenseBonus")+(g.spent.spDefense||0)*2,maxSp:c.maxSp+(g.spent.maxSp||0)*5,speed:Number.isFinite(c.speed)?c.speed:50};if(battleState.defenseCampTurns>0)raw.defense+=50+5*Math.max(0,battleState._defenseCampLevel-1);const passiveRate=treeStatBonus(c.id);if(passiveRate){const statType=skillTreeDefinitions[c.id]?.passive?.stat;if(statType==="attack"){raw.attack=Math.floor(raw.attack*(1+passiveRate));}else if(statType==="defense"){raw.defense=Math.floor(raw.defense*(1+passiveRate));}else if(statType==="balanced"){raw.maxHp=Math.floor(raw.maxHp*(1+passiveRate));raw.attack=Math.floor(raw.attack*(1+passiveRate));raw.spAttack=Math.floor(raw.spAttack*(1+passiveRate));}else if(statType==="healer"){raw.maxHp=Math.floor(raw.maxHp*(1+passiveRate));raw.spAttack=Math.floor(raw.spAttack*(1+passiveRate));raw.spDefense=Math.floor(raw.spDefense*(1+passiveRate));}else if(statType==="warrior"){raw.maxHp=Math.floor(raw.maxHp*(1+passiveRate));raw.attack=Math.floor(raw.attack*(1+passiveRate));raw.defense=Math.floor(raw.defense*(1+passiveRate));}else if(statType==="mage"){raw.spAttack=Math.floor(raw.spAttack*(1+passiveRate));}else if(statType==="samurai"){raw.attack=Math.floor(raw.attack*(1+passiveRate));raw.maxHp=Math.floor(raw.maxHp*(1+passiveRate));raw.defense=Math.floor(raw.defense*(1+passiveRate));}}for(const key of ["maxHp","attack","spAttack","defense","spDefense"])if(Number.isFinite(bonus[key]))raw[key]=Math.floor(raw[key]*bonus[key]);if(typeof levelApplyStats==="function")levelApplyStats(c,raw);/* [LEVEL] */raw.maxHp=Math.floor(raw.maxHp*(1+rate("hpRate")));raw.attack=Math.floor(raw.attack*(1+rate("attackRate")));raw.spAttack=Math.floor(raw.spAttack*(1+rate("spAttackRate")));extApplyStatusStats(c,raw);const adminOverride=state.screen==="battle"?window.kotamaAdminBattleSettings?.statOverrides?.[c.id]:null;if(adminOverride)for(const key of ["maxHp","maxSp","attack","spAttack","defense","spDefense","speed"])if(Number.isFinite(adminOverride[key]))raw[key]=adminOverride[key];return {...c,...raw};}
function effectiveAttackPower(c){const stats=effectiveStats(c);return extHasStatus(c,"burn")?Math.floor(stats.attack/2):stats.attack;}
// 二刀流は各刀の攻撃補正をそれぞれの一撃に適用する。二本分の補正を一撃に合算しない。
function effectiveAttackPowerForSamuraiSlot(c,slot){if(c?.id!=="samurai")return effectiveAttackPower(c);const eq=equipment.samurai,main=eq.katana1,sub=eq.katana2,chosen=eq[slot];if(!chosen)return effectiveAttackPower(c);eq.katana1=chosen;eq.katana2=null;const power=effectiveAttackPower(c);eq.katana1=main;eq.katana2=sub;return power;}
function effectiveSpAttackPower(c){const power=effectiveStats(c).spAttack;return extHasStatus(c,"burn")?Math.floor(power/2):power;}
function getEquippedName(c,slot){const item=itemById(equipment[c.id]?.[slot]);return item?item.name:"なし";}
function statWithBonus(base,bonus){return `${base}${bonus?` <b class="stat-bonus">+${bonus}</b>`:""}`;}
// Remove only images from panels that are rebuilt on entry. Keep layout, controls and save state.
function releaseInactiveScreenImages(previous,next){
  if(previous===next)return;
  const selectors={home:"#home-party img",formation:"#selected-party img,#character-roster img",shop:"#shop-buyer img,#shop-items img",training:"#progression-panel img",compendium:"#compendium-list img,#compendium-details img",battle:"#battle-enemy img,#battle-party img,#battle .battle-preview-portrait img"};
  if(selectors[previous])document.querySelectorAll(selectors[previous]).forEach(img=>img.remove());
  if(previous==="field"){window.KotamaField3D?.releaseFoeImages?.();const hud=$("field-party-hud");if(hud){hud.replaceChildren();delete hud.dataset.renderKey;}}
}
const townScreens = new Set(["home", "formation", "shop", "training", "settings", "compendium", "achievements"]);
function showScreen(name){const el=$(name);if(!el||!el.classList.contains("screen"))return;if(name==="home")retryContext=null;document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s===el));releaseInactiveScreenImages(state.screen,name);if(name!=="settings")stopPreview(false);if(name==="shop"&&state.screen!=="shop")shopBuyerId=getParty()[0]?.id||null;state.screen=name;document.body.dataset.screen=name;document.body.classList.toggle("town-shell",townScreens.has(name));if(townScreens.has(name))el.scrollTop=0;if(name==="field")window.Kotama3DLoading?.show();else window.Kotama3DLoading?.hide();if($("list-menu"))$("list-menu").hidden=true;$("list-button")?.setAttribute("aria-expanded","false");updateListMenuForScreen();if($("bgm-toggle")?.checked)startBgm();else stopBgm();document.querySelectorAll(".main-nav [data-screen]").forEach(b=>{if(b.dataset.screen===name)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});renderAll();window.scrollTo({top:0,behavior:"auto"});}
function getCharacterImage(c){if(c.emblem&&!c.image)return `<span class="image-fallback job-emblem" role="img" aria-label="${esc(c.name)}">${esc(c.emblem)}</span>`;return c.image?`<img loading="lazy" decoding="async" src="${esc(c.image)}" alt="${esc(c.name)}" onerror="this.style.display='none';if(!this.parentElement.querySelector('.image-fallback')){const f=document.createElement('span');f.className='image-fallback';f.textContent='画像未配置';this.parentElement.appendChild(f)}">`:`<span class="image-fallback">画像準備中</span>`;}
function renderGold(){if($("gold"))$("gold").textContent=state.gold;}
function homeFormationMembers(party,rows){
  const used=new Set(),mapped=[],unplaced=[];
  for(const c of party){const p=rows?.[c.id];const n=p&&["front","rear"].includes(p.row)&&Number.isInteger(p.slot)&&p.slot>=0&&p.slot<3?(p.row==="rear"?3:0)+p.slot:-1;
    if(n<0||used.has(n)){unplaced.push(c);continue;}used.add(n);mapped.push({c,n});}
  for(const c of unplaced){const n=[0,1,2,3,4,5].find(i=>!used.has(i));if(n===undefined)break;used.add(n);mapped.push({c,n});}
  return mapped.sort((a,b)=>a.n-b.n);
}
function renderHome(){
  const resume=$("field-resume-button");if(resume){try{resume.hidden=!localStorage.getItem("kotamaFieldSuspend");}catch(e){resume.hidden=true;}}
  const areaNumber = Math.min(KotamaReleaseScope.maxArea,state.maxUnlockedStage || 1);
  const area = typeof FIELD_AREAS === "undefined" ? null : FIELD_AREAS[areaNumber];
  if (area && $("home-chapter-number")) {
    const visited = area.floors.filter((_, index) => fieldState.flags[`floor:${areaNumber}-${index}`]).length;
    $("home-chapter-number").textContent = `第 ${areaNumber} 階層`;
    $("home-chapter-name").textContent = area.name;
    $("home-chapter-progress").textContent = `到達フロア ${visited} / ${area.floors.length}`;
  }
  const box=$("home-party");if(!box)return;
  const members=homeFormationMembers(getParty(),window.kotamaBattleExportRows?.());
  const heroArt = members.filter(({c}) => c.id === "kotama" || c.id === "mage");
  box.innerHTML = `<div class="home-featured-party" aria-hidden="true">${heroArt.map(({c}) =>
    `<div class="home-featured-member" data-hero="${esc(c.id)}">${getCharacterImage(c).replace('loading="lazy"', 'loading="eager"')}</div>`
  ).join("")}</div><div class="home-party-portraits">${members.map(({c,n}) =>
    `<article class="home-poster-member" data-party-id="${esc(c.id)}" data-home-slot="${n}">
      <div class="character-art">${getCharacterImage(c).replace('loading="lazy"', 'loading="eager"')}</div>
      <div class="home-member-label"><strong>${esc(c.name)}</strong><span>Lv.${levelOf(c)}</span></div>
    </article>`
  ).join("")}</div>`;
}
function renderAchievements(){const box=$("achievement-list");if(!box)return;const visible=achievementDefinitions.filter(a=>KotamaReleaseScope.achievementAllowed(a.id));const unlocked=visible.filter(a=>achievementUnlocked[a.id]).length;const progress=$("achievement-progress");if(progress)progress.textContent=`${unlocked} / ${visible.length} 達成`;
 box.innerHTML=visible.map(a=>`<article class="achievement-card ${achievementUnlocked[a.id]?"unlocked":"locked"}"><div><strong>${esc(a.name)}</strong><p>${esc(a.description)}</p></div><span>${achievementUnlocked[a.id]?"達成済み":`報酬 ${a.reward}G`}</span></article>`).join("");
}
function unlockAchievement(id){if(!KotamaReleaseScope.achievementAllowed(id))return false;const def=achievementDefinitions.find(a=>a.id===id);if(!def||achievementUnlocked[id])return false;achievementUnlocked[id]=true;state.gold+=def.reward;pushLog(`実績達成：「${def.name}」！ ${def.reward}G獲得。`);showPurchasePopup(`実績達成：${def.name}（${def.reward}G獲得）`);renderGold();renderAchievements();return true;}
function updateJobVictoryRoster(){for(const id of state.party.filter(Boolean))if(!jobVictoryRoster.includes(id))jobVictoryRoster.push(id);if(characters.filter(c=>!EXT_NEW_JOB_IDS.includes(c.id)).every(c=>jobVictoryRoster.includes(c.id)))unlockAchievement("all_jobs");}
function battleRankFor(turns,kos){if(kos===0&&turns<=5)return "S";if(kos===0&&turns<=8)return "A";if(turns<=12)return "B";return "C";}
// ランク報酬：ステージが進むほど上限が上がる（STAGE1は最大10G、以降10Gずつ増え最大50G）。
function rankReward(rank,stage=battleState.stage){const cap=battleState.hiddenBossMode?50:Math.min(50,10*Math.max(1,Number(stage)||1));return Math.round(cap*({S:1,A:.8,B:.5,C:.2})[rank]||0);}
function recordBattleRank(){const turns=Math.max(1,battleState.turnCount+1),rank=battleRankFor(turns,battleState.koCount||0),key=battleState.hiddenBossMode?"hidden-boss":`stage-${battleState.stage}`,previous=bestRanks[key]||null,score={S:4,A:3,B:2,C:1};let bonus=0;
 if(!previous){bestRanks[key]=rank;bonus=rankReward(rank);}else if(score[rank]>score[previous]){bonus=Math.max(0,rankReward(rank)-rankReward(previous));bestRanks[key]=rank;}
 if(bonus>0)state.gold+=bonus;
 battleState.rankResult={rank,turns,kos:battleState.koCount||0,bonus,previous};
 return battleState.rankResult;
}
function awardVictoryAchievements(enemy,turns,kos){
 unlockAchievement("first_win");
 if(totalEnemyDefeats>=10)unlockAchievement("defeat_10");
 if(totalEnemyDefeats>=50)unlockAchievement("defeat_50");
 if(enemy?.name==="ドラゴン")unlockAchievement("dragon_slayer");
 if(enemy?.name==="魔王")unlockAchievement("maou_slayer");
 if(kos===0)unlockAchievement("perfect_victory");
 if(turns<=3)unlockAchievement("lightning");
 if(compendiumNames().slice(0,5).filter(n=>compendium[n]?.defeated).length>=4)unlockAchievement("compendium_80");
 if(enemy?.name==="混沌の幻影")unlockAchievement("hidden_boss");
 updateJobVictoryRoster();
}
function compendiumNames(){return ["スライム","ゴブリン","オオカミ","ドラゴン","魔王","混沌の幻影"];}
function compendiumCount(){return compendiumNames().filter(n=>compendium[n]?.defeated).length;}
function hiddenBossUnlocked(){return !KotamaReleaseScope.limited && !!compendium["魔王"]?.defeated&&!!compendium["ドラゴン"]?.defeated&&compendiumNames().slice(0,5).filter(n=>compendium[n]?.defeated).length/5>=.8;}
function registerEncounter(name){if(compendium[name])compendium[name].encountered=true;}
function registerDefeat(name){if(compendium[name]){compendium[name].encountered=true;compendium[name].defeated=true;}renderCompendium();}
function renderCompendium(){if(typeof renderMonsterCompendium==="function"){renderMonsterCompendium();return;}// [COMPENDIUM] 全敵対応の図鑑は monster-compendium.js
 const box=$("compendium-list");if(!box)return;
 const names=compendiumNames().slice(0,5);
 box.innerHTML=names.map((name,i)=>{const d=enemyData[i],r=compendium[name]||{},img=d?.image;return `<article class="compendium-card ${r.defeated?"unlocked":""}"><div class="compendium-art">${r.defeated&&img?`<img loading="lazy" decoding="async" src="${esc(img)}" alt="${esc(name)}" onerror="this.remove()">`:`<span>${r.encountered?"影":"?"}</span>`}</div><h3>${r.encountered?esc(name):"？？？？"}</h3><p>${!r.encountered?"未遭遇":r.defeated?`HP ${d.hp} ／ ATK ${d.attack} ／ DEF ${d.defense}<br>属性：${esc(d.element)}<br>弱点：${esc((d.weaknesses||[]).join("・")||"なし")} ／ 耐性：${esc([...(d.resistances||[]),...(d.physicalResistances||[])].join("・")||"なし")}`:"シルエットと名前のみ登録"}</p><small>${r.defeated?"討伐済み":r.encountered?"未討伐":"未発見"}</small></article>`;}).join("");
 const hidden=compendium["混沌の幻影"]||{};box.insertAdjacentHTML("beforeend",`<article class="compendium-card ${hidden.defeated?"unlocked":""}"><div class="compendium-art"><span>${hidden.defeated?"✦":hidden.encountered?"影":"?"}</span></div><h3>${hidden.encountered?"混沌の幻影":"？？？？"}</h3><p>${!hidden.encountered?"未遭遇":hidden.defeated?"HP 4500 ／ ATK 100 ／ DEF 120<br>SP攻撃力 100 ／ SP防御力 60<br>属性：無属性 ／ 弱点：なし ／ 耐性：全属性":"シルエットと名前のみ登録"}</p><small>${hidden.defeated?"討伐済み":hidden.encountered?"未討伐":"未発見"}</small></article>`);
 const progress=$("compendium-progress");if(progress)progress.textContent=`${names.filter(n=>compendium[n]?.defeated).length} / 5 討伐`;
 const unlock=$("hidden-boss-unlock");if(unlock){unlock.innerHTML=hiddenBossUnlocked()?`<h3>隠しステージ解放！</h3><p>「混沌の幻影」への挑戦条件を達成しました。</p><button id="hidden-boss-start" class="primary-button">隠しボスに挑戦</button>`:'<h3>隠しステージ</h3><p>解放条件：魔王・ドラゴン討伐、通常モンスター図鑑80%以上</p>';$("hidden-boss-start")?.addEventListener("click",startHiddenBoss);}
}
function renderEventGallery(){const box=$("event-gallery");if(!box)return;box.innerHTML=stageEvents.filter(e=>{if(!KotamaReleaseScope.eventAllowed(e))return false;const st=e.hiddenBoss?6:(e.stage||({"forest-intro":1,"goblin-intro":2,"wolf-intro":3,"dragon-intro":4,"maou-intro":5}[e.id]));return st?!!stageEntered[st]:!!stageEntered[1];}).map(e=>`<article><strong>${esc(e.title)}</strong><p>${eventRead[e.id]?"閲覧済み":"未読"}</p><button class="secondary-button" data-event-open="${esc(e.id)}">読む</button></article>`).join("")||"<p>ステージに到達すると、ここに冒険の記録が追加されます。</p>";box.querySelectorAll("[data-event-open]").forEach(b=>b.addEventListener("click",()=>playEventById(b.dataset.eventOpen)));}
let activeEvent=null,activeEventPage=0,eventAfterAction=null,storyRun=0,storySkip=false,storyWake=null;
// ストーリー演出：黒い暗転画面に白い文字が一文字ずつ現れ、ゆっくり消えていく。
// ボタンやタブは無い。画面をクリック（またはEnter/Space）すると演出を飛ばせる。
function stopStoryBgm(){
  stopMusic(storyPlayback);
  storyPlayback=null;
}
function startStoryBgm(){
  stopStoryBgm();
  if(!isBgmEnabled())return;
  const tracks=["assets/music/ストーリー/古き剣.mp3","assets/music/ストーリー/沈黙の聖堂.mp3"];
  try{
    storyPlayback=musicFile(tracks[Math.floor(Math.random()*tracks.length)],BGM_LEVELS.story);
    storyPlayback.audio.play().catch(()=>{});
  }catch(error){stopStoryBgm();}
}
function storySleep(ms){return new Promise(resolve=>{if(storySkip){resolve();return;}const t=setTimeout(()=>{storyWake=null;resolve();},ms);storyWake=()=>{clearTimeout(t);storyWake=null;resolve();};});}
function openEvent(event,onDone){
  if(!KotamaReleaseScope.eventAllowed(event)){if(onDone)onDone();return;}
  const modal=$("story-event");
  if(!modal){if(onDone)onDone();return;}
  if(activeEvent)closeStoryEvent(false);
  stopBgm();
  activeEvent=event;activeEventPage=0;eventAfterAction=onDone||null;storySkip=false;
  if(event.id==="maou-intro"){maouIntroBgmPersistent=!!(state.screen==="battle"&&battleState.stage===5&&stageIntroStoryPending);stopStoryBgm();startBgm();}else startStoryBgm();
  const run=++storyRun;
  modal.hidden=false;modal.classList.remove("story-visible");void modal.offsetWidth;modal.classList.add("story-visible");
  playStorySequence(event,run);
}
async function playStorySequence(event,run){
  const text=$("story-event-text");if(!text)return;
  text.classList.remove("story-text-fade");text.textContent="";
  await storySleep(900);
  for(const page of event.pages){
    if(run!==storyRun||storySkip)break;
    text.classList.remove("story-text-fade");text.textContent="";void text.offsetWidth;
    for(let i=1;i<=page.length;i++){
      if(run!==storyRun||storySkip)break;
      text.textContent=page.slice(0,i);
      await storySleep(85);
    }
    if(run!==storyRun||storySkip)break;
    await storySleep(1400);
    if(run!==storyRun||storySkip)break;
    text.classList.add("story-text-fade");
    await storySleep(1800);
  }
  if(run!==storyRun)return;
  const modal=$("story-event");
  modal?.classList.remove("story-visible");
  await storySleep(storySkip?0:700);
  if(run!==storyRun)return;
  closeStoryEvent(true);
}
function closeStoryEvent(markRead=true){
  if(!activeEvent)return;
  const closingStoryPlayback=storyPlayback;
  storyPlayback=null;
  const onDone=eventAfterAction;
  eventAfterAction=null;
  storyRun++;storySkip=false;if(storyWake)storyWake();
  const id=activeEvent.id;if(markRead)eventRead[id]=true;activeEvent=null;
  const modal=$("story-event");if(modal){modal.hidden=true;modal.classList.remove("story-visible");}
  const text=$("story-event-text");if(text){text.textContent="";text.classList.remove("story-text-fade");}
  renderEventGallery();
  const finish=()=>{
    stopMusic(closingStoryPlayback);
    if(fadingStoryPlayback===closingStoryPlayback)fadingStoryPlayback=null;
    if(onDone)onDone();
    startBgm();
  };
  if(!closingStoryPlayback||!markRead){finish();return;}
  fadingStoryPlayback=closingStoryPlayback;
  const started=performance.now(),duration=850;
  const fadeTimer=setInterval(()=>{
    closingStoryPlayback.fade=Math.max(0,1-(performance.now()-started)/duration);
    updateMusicVolume(closingStoryPlayback);
    if(closingStoryPlayback.fade===0){clearInterval(fadeTimer);finish();}
  },50);
}
function playEventById(id){const ev=stageEvents.find(e=>e.id===id);if(ev)openEvent(ev);}
function playStageEvent(stage,done){const ids={1:"forest-intro",2:"goblin-intro",3:"wolf-intro",4:"dragon-intro",5:"maou-intro"};const ev=stageEvents.find(e=>e.id===ids[stage]&&!e.trigger);if(ev&&!eventRead[ev.id])openEvent(ev,done);else if(done)done();}
function playStageClearEvent(stage,hiddenBoss,done){const ev=stageEvents.find(e=>e.trigger==="clear"&&(hiddenBoss?e.hiddenBoss===true:e.stage===stage));if(ev&&!eventRead[ev.id])openEvent(ev,done);else if(done)done();}
function setupStoryEvents(){
  const skip=()=>{if(!activeEvent)return;storySkip=true;if(storyWake)storyWake();};
  $("story-event")?.addEventListener("click",skip);
  document.addEventListener("keydown",e=>{if(activeEvent&&(e.key==="Enter"||e.key===" "||e.key==="Escape")){e.preventDefault();e.stopImmediatePropagation();skip();}},true);
}
function renderAll(){
  // 画面共通の再描画で一つのパネルが失敗しても、他画面の描画まで巻き込まない。
  const panels={home:[renderHome,renderEventGallery],formation:[renderFormation],shop:[renderShop],training:[renderProgressionPanel],clear:[renderClearSummary],compendium:[renderCompendium],achievements:[renderAchievements]};
  const jobs=[renderGold,...(panels[state.screen]||[])];
  for(const job of jobs){try{job();}catch(error){console.error(`[Render] ${job.name} failed:`,error);if(job===renderProgressionPanel){const box=$("progression-panel");if(box)box.innerHTML='<p class="empty-note">強化・育成データの表示中にエラーが発生しました。画面を再読み込みしてください。</p>';}}}
}
function renderClearSummary(){const summary=$("clear-gold-summary");if(!summary)return;const reward=Number(battleState.lastRewardGold)||0;summary.textContent=`魔王討伐報酬：${reward}G ／ 現在の所持金：${state.gold}G`; }
function unlockBgm(key){
  if(!KotamaReleaseScope.trackAllowed(key)||!BGM_TRACK_KEYS.includes(key)||bgmUnlocks[key])return false;
  bgmUnlocks[key]=true;renderBgmUnlocks();persistAutoSave();return true;
}
function unlockBgmForEncounter(enemyName,stage){
  const stageTracks={1:["slimeLower","slimeSakura"],2:["goblinSoldiers","goblinLeathers"],4:["dragonDeckrail","dragonDerringer"],5:["arc","overture"]};
  (stageTracks[stage]||[]).forEach(unlockBgm);
  if(enemyName==="混沌の幻影")["hiddenZero","hiddenAgainst","hiddenSwirling"].forEach(unlockBgm);
}
function renderBgmUnlocks(){
  document.querySelectorAll(".track-preview").forEach(input=>{
    const key=input.dataset.track,row=input.closest(".soundtrack-row"),strong=row&&row.querySelector("strong"),small=row&&row.querySelector("small");
    if(!key||!row||!strong||!small)return;
    if(!input.dataset.originalTitle)input.dataset.originalTitle=strong.textContent;
    if(!input.dataset.originalSubtitle)input.dataset.originalSubtitle=small.textContent;
    row.hidden=!KotamaReleaseScope.trackAllowed(key);row.style.display=row.hidden?"none":"";
    const locked=row.hidden||bgmUnlocks[key]!==true;
    input.disabled=locked||!isBgmEnabled();row.classList.toggle("track-locked",locked);
    strong.textContent=locked?"？？？（未解放）":input.dataset.originalTitle;
    small.textContent=locked?"未解放の楽曲です":input.dataset.originalSubtitle;
    input.setAttribute("aria-label",locked?"未解放の楽曲":input.dataset.originalTitle+"を試聴");
  });
  syncSoundtrackPlayer();
}
function renderStageEnvironment(stage){
  const arena=document.querySelector(".battle-arena"),banner=$("stage-environment");
  if(!arena||!banner)return;
  // 各階層の戦闘背景を分離。隠しボスは従来の混沌領域を維持する。
  const env=battleState.hiddenBossMode
    ?{key:"chaos",name:"混沌の領域",description:"現実と闇が溶け合う、異形の力に満ちた空間。"}
    :stage===1
      ?{key:"forest",name:"はじまりの樹海",description:"木漏れ日が差し込む穏やかながらも、魔物の気配が漂い始めた最初の修練の森。"}
      :stage===2
        ?{key:"water",name:"凍てつく水源",description:"氷と水が織りなす静かな迷宮。"}
      :stage===3
        ?{key:"ruins",name:"第3層 霧に沈む遺跡街",description:"かつての都市の面影が残る迷宮。"}
      :stage===4
        ?{key:"lava",name:"焦土の溶岩洞窟",description:"地表の割れ目からマグマが吹き出す、熱気と硫黄に満ちた危険な地底通路。"}
        :{key:"castle",name:"魔王城・回廊",description:"冷たく冷え切った石畳の回廊。その先では魔王が待ち構える。"};
  arena.dataset.environment=env.key;
  banner.innerHTML="<strong>"+esc(env.name)+"</strong><span>"+esc(env.description)+"</span>";
  banner.hidden=false;
}
function renderEnemyAnalysis(){
  const box=$("enemy-analysis"),e=battleState.enemy;if(!box||!e)return;
  const known=(Number(enemyEncounterCounts[e.compendiumAs||e.name])||0)>=2;
  const data=enemyData.find(enemy=>enemy.name===e.name)||e;
  const value=v=>known&&Number.isFinite(Number(v))?Math.floor(Number(v)).toLocaleString("ja-JP"):"？？？";
  const list=v=>known?(Array.isArray(v)&&v.length?v.map(esc).join("・"):"なし"):"？？？";
  const hp=data.hp!==undefined?data.hp:e.maxHp;
  const spDefense=data.spDefense!==undefined?data.spDefense:(Number.isFinite(data.defense)?Math.floor(data.defense/2):undefined);
  const resistances=[...(data.resistances||[]),...(data.physicalResistances||[])];
  box.innerHTML="<div class=\"enemy-analysis-heading\"><strong>ANALYZE / 敵情報</strong><span>"+(known?"情報開示済み":"未解析")+"</span></div>"+
    "<div class=\"enemy-analysis-grid\"><span>"+(e.members?"HP（1体）":"HP")+" <b>"+value(hp)+"</b></span><span>ATK <b>"+value(data.attack)+"</b></span><span>DEF <b>"+value(data.defense)+"</b></span><span>SP DEF <b>"+value(spDefense)+"</b></span>"+
    "<span class=\"enemy-analysis-wide\">弱点 <b>"+list(data.weaknesses)+"</b></span><span class=\"enemy-analysis-wide\">耐性 <b>"+list(resistances)+"</b></span></div>"+
    "<small>"+(known?"2回目以降の遭遇により敵情報が開示されています。":"初回遭遇：？？？　もう一度遭遇すると情報が開示されます。")+"</small>";
  box.hidden=true;// [ANALYZE] 常時表示をやめ、画面端の「敵」「味方」ボタンから開くパネル（analyze-panel.js）で表示する
  box.classList.toggle("is-analyzed",known);
  if(typeof renderAnalyzePanel==="function")renderAnalyzePanel();// [ANALYZE]
}
function renderImperialStatus(){const panel=$("imperial-status-panel");if(panel){panel.hidden=true;panel.replaceChildren();}}

function formationBaseStats(c){
  const g=growth[c.id]?.spent||{},bonus=BATTLE_RULES.classBonuses[c.id]||{},items=uniqueEquippedItems(c);
  const rate=k=>items.reduce((n,i)=>n+(Number(i[k])||0),0);
  const stat=(key,raw)=>Math.floor(raw*(Number(bonus[key])||1));
  const base={
    maxHp:stat("maxHp",c.maxHp+(g.maxHp||0)*10),
    attack:stat("attack",c.attack+(g.attack||0)*2),
    spAttack:stat("spAttack",c.spAttack+(g.spAttack||0)*2),
    defense:stat("defense",Math.max(0,c.defense+(g.defense||0)*2-extDefenseDownAmount(c))),
    spDefense:stat("spDefense",(Number.isFinite(c.spDefense)?c.spDefense:Math.floor(c.defense/2))+(g.spDefense||0)*2),
    maxSp:c.maxSp+(g.maxSp||0)*5
  };
  if(typeof levelApplyStats==="function")levelApplyStats(c,base);// [LEVEL]
  return base;
}
function renderFormation(){const selected=$("selected-party"),roster=$("character-roster"),count=$("party-count");if(!selected||!roster)return;if(count)count.textContent=`${state.party.filter(Boolean).length} / ${PARTY_LIMIT}`;
  selected.innerHTML=Array.from({length:PARTY_LIMIT},(_,index)=>{const id=state.party[index],c=getCharacter(id);if(!c)return `<article class="character-card selected-character empty-party-slot"><h3>空き枠 ${index+1}</h3><p>下の仲間候補から配置できます。</p><button class="secondary-button" data-select-slot="${index}">この枠に配置</button></article>`;const s=effectiveStats(c),base=formationBaseStats(c),bonus={maxHp:s.maxHp-base.maxHp,attack:s.attack-base.attack,spAttack:s.spAttack-base.spAttack,defense:s.defense-base.defense,spDefense:s.spDefense-base.spDefense,maxSp:s.maxSp-base.maxSp};return `<article class="character-card selected-character"><div class="character-art">${getCharacterImage(c)}</div><h3>${esc(c.name)} ${typeof levelBadge==="function"?levelBadge(c):""}</h3>${typeof levelExpBar==="function"?levelExpBar(c):""}<div class="character-stats"><span>HP ${base.maxHp}${bonus.maxHp?` <b class="stat-bonus">+${bonus.maxHp}</b>`:""}</span><span>攻撃 ${base.attack}${bonus.attack?` <b class="stat-bonus">+${bonus.attack}</b>`:""}</span><span>SP攻撃 ${base.spAttack}${bonus.spAttack?` <b class="stat-bonus">+${bonus.spAttack}</b>`:""}</span><span>防御 ${base.defense}${bonus.defense?` <b class="stat-bonus">+${bonus.defense}</b>`:""}</span><span>SP防御 ${base.spDefense}${bonus.spDefense?` <b class="stat-bonus">+${bonus.spDefense}</b>`:""}</span><span>最大SP ${base.maxSp}${bonus.maxSp?` <b class="stat-bonus">+${bonus.maxSp}</b>`:""}</span><span>速さ ${s.speed}</span></div>${equipmentSlots(c).map(([slot,label])=>`<label class="equip-row">${label}<select data-equip="${slot}" data-character="${c.id}">${equipmentOptions(slot,c.id)}</select></label>`).join("")}<button class="secondary-button" data-remove-character="${c.id}">編成から外す</button></article>`;}).join("");
  roster.innerHTML=characters.filter(c=>KotamaReleaseScope.jobAllowed(c.id)).map(/* インペリアルも表示（未解放時は解放条件を表示） */c=>{const unlocked=extIsJobAvailable(c),chosen=state.party.includes(c.id),full=state.party.filter(Boolean).length>=PARTY_LIMIT,lockNote=!unlocked?extJobUnlockRequirement(c.id):"";return `<article class="character-card selectable ${chosen?"selected":""} ${!unlocked?"locked":""}"><div class="character-art">${getCharacterImage(c)}</div><h3>${esc(c.name)} ${typeof levelBadge==="function"?levelBadge(c):""}</h3><div class="character-stats"><span>HP ${effectiveStats(c).maxHp}</span><span>攻撃 ${effectiveStats(c).attack}</span><span>防御 ${effectiveStats(c).defense}</span><span>速さ ${effectiveStats(c).speed}</span></div>${lockNote?`<p class="job-unlock-note">${esc(lockNote)}</p>`:""}<button class="${chosen?"secondary-button":"primary-button"}" data-toggle-character="${c.id}" ${!unlocked||(!chosen&&full)?"disabled":""}>${!unlocked?"未解放":chosen?"選択中":"編成に加える"}</button></article>`;}).join("");
  selected.querySelectorAll("[data-remove-character]").forEach(b=>b.onclick=()=>removeCharacter(b.dataset.removeCharacter));selected.querySelectorAll("[data-select-slot]").forEach(b=>b.onclick=()=>{formationTargetSlot=Number(b.dataset.selectSlot);setSystemMessage(`空き枠${formationTargetSlot+1}を選択しました。仲間候補を選んでください。`);});roster.querySelectorAll("[data-toggle-character]").forEach(b=>b.onclick=()=>toggleCharacter(b.dataset.toggleCharacter));selected.querySelectorAll("[data-equip]").forEach(sel=>sel.onchange=()=>equipItem(sel.dataset.character,sel.dataset.equip,sel.value));}
function equipmentSlots(c){return c.id==="samurai"?[["katana1","刀1"],["katana2","刀2"],["accessory1","装飾品1"],["accessory2","装飾品2"]]:[["weapon","武器"],["armor","防具"],["accessory1","装飾品1"],["accessory2","装飾品2"]];}
function equipmentOptions(slot,charId){const current=equipment[charId][slot]||"";const cat=(slot==="armor"?"armor":slot.startsWith("accessory")?"accessory":"weapon");const armorRole=EXT_REAR_IDS.includes(charId)?"back":"front";const owned=shopItems.filter(i=>i.category===cat&&(inventory[i.id]>0||equipment[charId]?.[slot]===i.id)&&((i.classes||[]).includes(charId))&&(slot!=="armor"||i.armorRole===armorRole)&&((slot.startsWith("katana")?i.slot==="katana":!i.slot)));return `<option value="" ${!current?"selected":""}>なし</option>`+owned.map(i=>`<option value="${i.id}" ${current===i.id?"selected":""}>${esc(i.name)}</option>`).join("");}
function equipItem(charId,slot,newId){const c=getCharacter(charId);if(!c||!equipment[c.id]||!(slot in equipment[c.id]))return;const item=itemById(newId);if(newId&&(!item||!(inventory[newId]>0))){setSystemMessage("所持していない装備です。");sound("error");renderFormation();return;}if(newId&&item.category==="armor"&&(item.armorRole!==(EXT_REAR_IDS.includes(charId)?"back":"front")||!(item.classes||[]).includes(charId))){setSystemMessage("この職業の前衛・後衛区分では装備できない防具です。");sound("error");renderFormation();return;}if(newId&&!(item.classes||[]).includes(charId)&&!window.confirm(`${item.name}は${c.name}の適性装備ではありません。装備するとSPスキルとユニオンスキルが使用できなくなります。装備しますか？`)){renderFormation();return;}const old=equipment[charId][slot];if(old===newId)return;if(old&&!newId&&!carriedRoom()){setSystemMessage("所持品がいっぱいです。");renderFormation();return;}if(old)inventory[old]=(inventory[old]||0)+1;if(newId){inventory[newId]--;if(inventory[newId]<=0)delete inventory[newId];}equipment[charId][slot]=newId||null;renderAll();sound("select");}
function toggleCharacter(id){if(!KotamaReleaseScope.jobAllowed(id))return;if(state.party.includes(id)){removeCharacter(id);return;}const used=state.party.filter(Boolean).length;if(used>=PARTY_LIMIT){sound("error");return;}let slot=Number.isInteger(formationTargetSlot)?formationTargetSlot:state.party.findIndex(x=>!x);if(slot<0||slot>=PARTY_LIMIT||state.party[slot])slot=state.party.findIndex(x=>!x);if(slot<0)slot=used;state.party[slot]=id;formationTargetSlot=state.party.findIndex(x=>!x);if(formationTargetSlot<0)formationTargetSlot=0;renderAll();sound("select");}
function removeCharacter(id){const slot=state.party.indexOf(id);if(slot>=0)delete state.party[slot];formationTargetSlot=slot>=0?slot:state.party.findIndex(x=>!x);renderAll();sound("back");}
function shopDisplayCategory(item){
  if(item.category==="accessory")return "accessory";
  if(item.category==="healing")return "other";
  if(item.category==="armor")return item.armorRole==="back"?"backArmor":"frontArmor";
  if(item.category==="weapon"){
    if(item.icon==="STAFF")return "staff";
    if(item.icon==="KNUCKLE")return "knuckle";
    return "weapon";
  }
  return "other";
}
function renderShop(){
  const box=$("shop-items");if(!box)return;
  if(currentCategory==="sell"){renderShopSell(box);return;}
  const buyers=getParty();if(!buyers.length){box.textContent="編成中の仲間がいません。";if($("shop-buyer"))$("shop-buyer").textContent="";return;}if(!buyers.some(c=>c.id===shopBuyerId))shopBuyerId=buyers[0].id;const buyer=getCharacter(shopBuyerId);
  const categoryNames={weapon:"武器",frontArmor:"前衛防具",backArmor:"後衛防具",armor:"防具",shield:"盾",staff:"杖",knuckle:"ナックル",accessory:"アクセサリ",other:"その他"};
  const availableCategories=[...new Set(shopItems.filter(i=>!i.craftedOnly&&KotamaReleaseScope.allowedArea(i.unlock||1)).map(shopDisplayCategory))];
  const orderedCategories=["weapon","frontArmor","backArmor","armor","shield","staff","knuckle","accessory","other"].filter(c=>availableCategories.includes(c));
  if(!orderedCategories.includes(currentCategory))currentCategory=orderedCategories[0]||"weapon";
  const tabs=$("shop-category-tabs");
  if(tabs)tabs.innerHTML=orderedCategories.map(c=>`<button data-category="${c}" class="${currentCategory===c?"active":""}">${categoryNames[c]}</button>`).join("")+`<button data-category="sell">売却</button>`;
  const buyerBox=$("shop-buyer");
  const before=effectiveStats(buyer);
  const jobNames={kotama:"冒険者",knight:"騎士",healer:"治癒士",warrior:"モンク",mage:"魔術師",samurai:"武士"};
  if(buyerBox)buyerBox.innerHTML=`<div class="shop-buyer-head"><button type="button" data-buyer-prev aria-label="前の仲間">◀</button><div class="shop-buyer-portrait">${getCharacterImage(buyer)}</div><div class="shop-buyer-info"><strong>${esc(buyer.name)}</strong><div class="shop-buyer-job">職業：${jobNames[buyer.id]||buyer.name}</div><div class="shop-buyer-stats">HP ${before.maxHp}／攻撃 ${before.attack}／SP攻撃 ${before.spAttack}／防御 ${before.defense}／SP防御 ${before.spDefense}</div></div><button type="button" data-buyer-next aria-label="次の仲間">▶</button></div>`;
  const items=shopItems.filter(i=>!i.craftedOnly&&KotamaReleaseScope.allowedArea(i.unlock||1)&&(!i.tutorialOnly||tutorialState.started&&!tutorialState.completed)&&shopDisplayCategory(i)===currentCategory&&(i.category==="healing"||(i.classes||[]).includes(buyer.id)));
  box.innerHTML=items.map(i=>{
    const stageLocked=(i.unlock||1)>(state.maxUnlockedStage||1),levelRequired=i.unlockLevel||1,levelLocked=levelRequired>(characterLevels[buyer.id]||1),locked=stageLocked||levelLocked,owned=inventory[i.id]||0,canUse=(i.classes||[]).includes(buyer.id)||i.category==="healing";
    const slot=getShopItemSlot(i,buyer.id);
    const preview=slot?previewEquipmentStats(buyer,i,slot):null;
    const previewText=preview?renderShopStatPreview(before,preview):"";
    return `<article class="shop-item ${locked?"shop-locked":""}" data-item-id="${esc(i.id)}"><div class="item-icon">${i.icon}</div><h3>${esc(i.name)}</h3><p>${esc(i.description)}</p><p>${esc(i.effect)}</p><p>所持数：${owned}</p>${Object.values(equipment[buyer.id]||{}).includes(i.id)?`<p class="currently-equipped">現在装備中</p>`:""}${previewText}<p class="price">${i.price} GOLD</p>${locked?`<p class="shop-lock-note">${stageLocked?`STAGE ${i.unlock} クリア後に解放`:``}${stageLocked&&levelLocked?"／":""}${levelLocked?`${buyer.name} Lv.${levelRequired}以上で解放`:``}</p>`:i.category==="healing"?`<button class="primary-button" data-buy-item="${i.id}" data-buy-mode="store" ${!adminInfiniteResources()&&state.gold<i.price?"disabled":""}>購入する</button>`:slot?`<div class="shop-buy-choices"><button class="primary-button" data-buy-item="${i.id}" data-buy-mode="equip" ${(!adminInfiniteResources()&&state.gold<i.price)||!canUse?"disabled":""}>購入して装備</button><button class="secondary-button" data-buy-item="${i.id}" data-buy-mode="store" ${!adminInfiniteResources()&&state.gold<i.price?"disabled":""}>購入して保管</button></div>`:`<button class="primary-button" data-buy-item="${i.id}" data-buy-mode="store" ${!adminInfiniteResources()&&state.gold<i.price?"disabled":""}>購入して保管</button>`}</article>`;
  }).join("")||'<p class="empty-note">この職業に対応する商品はありません。</p>';
  box.querySelectorAll("[data-buy-item]").forEach(b=>b.onclick=()=>buyItem(b.dataset.buyItem,b.dataset.buyMode||"store"));
  tabs?.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{currentCategory=b.dataset.category;renderShop();sound("select");});
  buyerBox?.querySelector("[data-buyer-prev]")?.addEventListener("click",()=>{{const list=buyers;shopBuyerId=list[(Math.max(0,list.findIndex(c=>c.id===shopBuyerId))+list.length-1)%list.length].id;}renderShop();});
  buyerBox?.querySelector("[data-buyer-next]")?.addEventListener("click",()=>{{const list=buyers;shopBuyerId=list[(Math.max(0,list.findIndex(c=>c.id===shopBuyerId))+1)%list.length].id;}renderShop();});
}
// スキルツリー定義は data/skill-trees.js に分離。
const skillLevels={};characters.forEach(c=>skillLevels[c.id]={});
const legacyTreeBonuses={};characters.forEach(c=>legacyTreeBonuses[c.id]={});
function treeNodes(charId){const t=skillTreeDefinitions[charId];return t?[t.passive,t.a,t.b,t.derived,...(skillTreeExpansionDefinitions[charId]||[])].filter(Boolean):[];}
function getTreeLevel(charId,nodeId){const expansion=(skillTreeExpansionDefinitions[charId]||[]).some(n=>n.id===nodeId);const max=expansion?(expansion.kind==="root"?3:1):(["kotama","knight","healer","mage"].includes(charId)?10:5);return Math.max(0,Math.min(max,Math.floor(Number(skillLevels[charId]?.[nodeId])||0)));}
function setTreeLevel(charId,nodeId,level){if(!skillLevels[charId])skillLevels[charId]={};const expansion=(skillTreeExpansionDefinitions[charId]||[]).some(n=>n.id===nodeId);const max=expansion?(expansion.kind==="root"?3:1):(["kotama","knight","healer","mage"].includes(charId)?10:5);skillLevels[charId][nodeId]=Math.max(0,Math.min(max,Math.floor(level)));}
function hasTreeSkill(charId,id){const node=treeNodes(charId).find(n=>n.id===id);if(node)return getTreeLevel(charId,id)>0;return (unlockedSkills[charId]||[]).includes(id);}
function treeBonus(charId,effect){return treeNodes(charId).filter(n=>n.effect===effect||(n.effects||[]).includes(effect)).reduce((v,n)=>v+getTreeLevel(charId,n.id)*.03,0)+(legacyTreeBonuses[charId]?.[effect]||0);}
const newTreeCharacterIds=["kotama","knight","healer","mage"];
function getCharacterSkills(c){
 if(!c)return [];
 if(battleState.tutorialMode)return c.spSkills;
 const tree=skillTreeDefinitions[c.id],extra=skillTreeExtraSkills[c.id],branchB=skillTreeBranchBSkills[c.id],derived=skillTreeDerivedSkills[c.id];
 const skills=[...c.spSkills];
 if(extra&&getTreeLevel(c.id,extra.node)>0)skills.push({...extra.skill,treeLevel:getTreeLevel(c.id,extra.node)});
 if(branchB&&getTreeLevel(c.id,tree.b.id)>0){const lv=getTreeLevel(c.id,tree.b.id);skills.push({...branchB,treeLevel:lv,target:c.id==="healer"&&lv<5?"ally":branchB.target,cost:c.id==="healer"&&lv>=6?Math.max(1,10-lv):branchB.cost});}
 if(derived&&getTreeLevel(c.id,tree.derived.id)>0)skills.push({...derived,treeLevel:getTreeLevel(c.id,tree.derived.id),disabled:c.id==="knight"&&derived.type==="full-guard"&&(battleState.knightFullGuardCooldown||0)>0});
 for(const node of skillTreeExpansionDefinitions[c.id]||[]){const lv=getTreeLevel(c.id,node.id);if(lv>0){const skill={...node.skill,treeLevel:lv};if(node.kind==="root"&&skill.xj?.mult)skill.xj={...skill.xj,mult:skill.xj.mult*(1+.1*(lv-1))};skills.push(skill);}}
 return skills;
}
function treeStatBonus(charId){const node=skillTreeDefinitions[charId]?.passive;return node&&getTreeLevel(charId,node.id)>0?getTreeLevel(charId,node.id)*.02:0;}
// P2-1: スキル強化の確認・効果プレビュー。ここでは表示のみ行い、確定時だけ既存データを更新する。
function getTrainingUpgradeEligibility(charId,nodeId){
  const tree=skillTreeDefinitions[charId],node=treeNodes(charId).find(n=>n.id===nodeId);
  if(!tree||!node)return {allowed:false,reasons:["スキル情報を確認できません。"],cost:1};
  const isNew=newTreeCharacterIds.includes(charId),passive=tree.passive,a=tree.a,b=tree.b,derived=tree.derived;
  const lv=getTreeLevel(charId,nodeId),level=getTreeLevel(charId,passive.id),la=getTreeLevel(charId,a.id),lb=getTreeLevel(charId,b.id);
  const expansion=(skillTreeExpansionDefinitions[charId]||[]).find(n=>n.id===nodeId);
  const max=expansion?(expansion.kind==="root"?3:1):(isNew?10:(node===a||node===b?5:1));
  const cost=expansion?2:(node===derived&&!isNew?2:1),reasons=[];
  if(expansion){
    if(lv>=max)reasons.push("最大レベルに到達しています。");
    if(!stageEntered[4])reasons.push("第4ステージに到達していません。");
    if(expansion.kind==="root"&&getTreeLevel(charId,tree[expansion.sourceNode].id)<3)reasons.push("派生元スキルをLv.3まで上げる必要があります。");
    if(expansion.kind==="branch"&&getTreeLevel(charId,expansion.parentId)<3)reasons.push("前段階の派生スキルをLv.3まで上げる必要があります。");
    if(expansion.kind==="solo"&&level<1)reasons.push("基礎パッシブをLv.1以上にする必要があります。");
    if((trainingPoints[charId]||0)<cost)reasons.push("SPポイントが不足しています（必要："+cost+"pt／所持："+(trainingPoints[charId]||0)+"pt）。");
    return {allowed:reasons.length===0,reasons,cost,node,level:lv,nextLevel:Math.min(max,lv+1),max,points:trainingPoints[charId]||0};
  }
  const stageForLevel=n=>n===0?1:n<=2?2:n===3?3:n===4?4:5;
  if(lv>=max)reasons.push("最大レベルに到達しています。");
  else if(node===passive){if(!stageEntered[1])reasons.push("第1ステージに到達していません。");}
  else if(node===a||node===b){
    if(level<1)reasons.push("基礎パッシブをLv.1以上にする必要があります。");
    const requiredStage=isNew?2:stageForLevel(lv+1);
    if(!stageEntered[requiredStage])reasons.push("第"+requiredStage+"ステージに到達していません。");
  }else{
    if(la<3||lb<3)reasons.push("派生元となるSPスキルA・Bを両方Lv.3まで上げる必要があります。");
    if(!stageEntered[4])reasons.push("第4ステージに到達していません。");
  }
  if((trainingPoints[charId]||0)<cost)reasons.push("SPポイントが不足しています（必要："+cost+"pt／所持："+(trainingPoints[charId]||0)+"pt）。");
  return {allowed:reasons.length===0,reasons,cost,node,level:lv,nextLevel:Math.min(max,lv+1),max,points:trainingPoints[charId]||0};
}
function getTrainingEffectPreview(charId,nodeId,level,nextLevel){
  const tree=skillTreeDefinitions[charId],node=treeNodes(charId).find(n=>n.id===nodeId);
  if(!tree||!node)return [];
  const expansion=(skillTreeExpansionDefinitions[charId]||[]).find(n=>n.id===nodeId);
  if(expansion){if(expansion.kind==="root"){const base=Number(expansion.skill.xj?.mult)||1;const pct=n=>String(Math.round(n*1000)/10).replace(/\.0$/,"")+"%";return [{label:"スキル威力倍率",before:level?pct(base*(1+.1*(level-1))):"未習得",after:pct(base*(1+.1*(nextLevel-1)))},{label:"習得スキル",before:level?"習得済み":"未習得",after:expansion.skill.name+"（SP "+expansion.skill.cost+"）"}];}return [{label:"習得スキル",before:level?"習得済み":"未習得",after:expansion.skill.name+"を習得（SP "+expansion.skill.cost+"）"}];}
  const isNew=newTreeCharacterIds.includes(charId),a=tree.a,b=tree.b,derived=tree.derived;
  const pct=n=>String(Math.round(n*1000)/10).replace(/\.0$/,"")+"%";
  if(node===tree.passive){
    if(charId==="healer")return [{label:"回復量補正",before:pct(level*.03),after:pct(nextLevel*.03)}];
    if(charId==="kotama")return [{label:"攻撃力補正",before:pct(level*.02),after:pct(nextLevel*.02)}];
    if(charId==="knight")return [{label:"防御力補正",before:pct(level*.02),after:pct(nextLevel*.02)}];
    if(charId==="mage")return [{label:"SP攻撃力補正",before:pct(level*.02),after:pct(nextLevel*.02)}];
    if(charId==="warrior"||charId==="samurai")return [{label:"基礎能力補正",before:pct(level*.02),after:pct(nextLevel*.02)}];
  }
  if(charId==="kotama"&&node.id==="kotama-shock-spark")return [{label:"SP攻撃の基礎倍率",before:pct(.60+.10*level),after:pct(.60+.10*nextLevel)}];
  if(charId==="kotama"&&node.id==="kotama-shock-bolt")return [{label:"SP攻撃の基礎倍率",before:pct(.90+.10*level),after:pct(.90+.10*nextLevel)}];
  if(charId==="kotama"&&node.id==="kotama-burst-blade")return [{label:"攻撃力に対する倍率",before:pct(4+.20*Math.max(0,level-1)),after:pct(4+.20*Math.max(0,nextLevel-1))}];
  if(charId==="knight"&&node.id==="knight-defense-camp")return [{label:"味方全体の防御力上昇（3ターン）",before:String(level?50+5*(level-1):0),after:String(50+5*(nextLevel-1))}];
  if(charId==="knight"&&node.id==="knight-magic-guard")return [{label:"魔法ダメージ軽減",before:String(level?50+2*(level-1):0)+"%",after:String(50+2*(nextLevel-1))+"%"}];
  if(charId==="knight"&&node.id==="knight-full-guard")return [{label:"ダメージ軽減",before:String(level?Math.min(80,35+5*level):0)+"%",after:String(Math.min(80,35+5*nextLevel))+"%"}];
  if(charId==="healer"&&node.id==="healer-line-heal")return [{label:"回復量の基礎倍率",before:level?pct(.55+.08*level):"未習得",after:pct(.55+.08*nextLevel)}];
  if(charId==="healer"&&node.id==="healer-refresh")return [
    {label:"状態異常回復の対象",before:level>=5?"味方全体":level?"味方1人":"未習得",after:nextLevel>=5?"味方全体":"味方1人"},
    {label:"消費SP",before:level>=6?String(Math.max(1,10-level)): "5",after:nextLevel>=6?String(Math.max(1,10-nextLevel)):"5"}
  ];
  if(charId==="healer"&&node.id==="healer-holy-light")return [{label:"SP攻撃の基礎倍率",before:pct(.50+.12*level),after:pct(.50+.12*nextLevel)}];
  if(charId==="mage"&&node.id==="mage-flare")return [{label:"SP攻撃の基礎倍率",before:pct(.90+.12*level),after:pct(.90+.12*nextLevel)}];
  if(charId==="mage"&&node.id==="mage-magic-bomb")return [{label:"SP攻撃の基礎倍率",before:pct(.90+.10*level),after:pct(.90+.10*nextLevel)}];
  if(charId==="mage"&&node.id==="mage-compression")return [{label:"次の魔法攻撃の回数",before:level?"2倍（重ねがけ可能）":"未習得",after:"2倍（重ねがけ可能）／このノードのLvによる倍率差なし"}];
  if(isNew&&node===derived&&level===0)return [{label:"派生スキル",before:"未習得",after:(skillTreeDerivedSkills[charId]?.name||node.name)+"を習得"}];
  if(!isNew){
    const effects=[node.effect,...(node.effects||[])].filter((v,i,a)=>v&&a.indexOf(v)===i);
    const rows=effects.map(effect=>({label:effect==="normal"?"通常攻撃補正":effect==="sp"?"SP攻撃補正":effect==="break"?"ブレイク補正":effect==="element"?"属性攻撃補正":effect==="guard"?"防御補正":effect==="taunt"?"挑発補正":effect==="heal"?"回復補正":effect==="revive"?"蘇生補正":effect==="union"?"ユニオン補正":effect+"補正",before:pct(level*.03),after:pct(nextLevel*.03)}));
    const unlock=node===a?skillTreeExtraSkills[charId]?.skill:node===b?skillTreeBranchBSkills[charId]:node===derived?skillTreeDerivedSkills[charId]:null;
    if(level===0&&unlock)rows.push({label:"習得スキル",before:"未習得",after:unlock.name+"を習得"});
    if(rows.length)return rows;
  }
  return [{label:"効果値",before:level?"現在の効果":"未習得",after:"この強化段階では効果値は変化しません"}];
}
let skillUpgradeDialogCleanup=null;
function closeSkillUpgradeDialog(options={}){
  const dialog=$("skill-upgrade-dialog");
  if(dialog)dialog.remove();
  if(skillUpgradeDialogCleanup){skillUpgradeDialogCleanup();skillUpgradeDialogCleanup=null;}
  let focusTarget=options.focusTarget||null;
  if(typeof focusTarget==="function")focusTarget=focusTarget();
  if(focusTarget&&focusTarget.isConnected&&!focusTarget.disabled){
    try{focusTarget.focus({preventScroll:true});}catch(error){focusTarget.focus();}
  }
}
function activateSkillUpgradeDialogEnvironment(dialog){
  const background=[...dialog.parentElement.children].filter(element=>element!==dialog);
  const previousInert=background.map(element=>({element,inert:element.inert}));
  const bodyOverflow=document.body.style.overflow;
  const rootOverflow=document.documentElement.style.overflow;
  const bodyOverscroll=document.body.style.overscrollBehavior;
  const rootOverscroll=document.documentElement.style.overscrollBehavior;
  background.forEach(element=>{element.inert=true;});
  document.body.style.overflow="hidden";
  document.documentElement.style.overflow="hidden";
  document.body.style.overscrollBehavior="none";
  document.documentElement.style.overscrollBehavior="none";
  const focusSelector='button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const getFocusable=()=>[...dialog.querySelectorAll(focusSelector)].filter(element=>!element.hidden&&element.getAttribute("aria-hidden")!=="true");
  const onKeyDown=event=>{
    if(event.key==="Escape"){
      event.preventDefault();event.stopPropagation();
      closeSkillUpgradeDialog({focusTarget:dialog._returnFocus});
      return;
    }
    if(event.key!=="Tab")return;
    const focusable=getFocusable();
    if(!focusable.length){event.preventDefault();return;}
    const first=focusable[0],last=focusable[focusable.length-1],active=document.activeElement;
    if(event.shiftKey&&(active===first||!dialog.contains(active))){
      event.preventDefault();last.focus({preventScroll:true});
    }else if(!event.shiftKey&&(active===last||!dialog.contains(active))){
      event.preventDefault();first.focus({preventScroll:true});
    }
  };
  const onFocusIn=event=>{
    if(!dialog.contains(event.target)){
      const first=getFocusable()[0];
      if(first)first.focus({preventScroll:true});
    }
  };
  dialog.addEventListener("keydown",onKeyDown);
  document.addEventListener("focusin",onFocusIn,true);
  return ()=>{
    dialog.removeEventListener("keydown",onKeyDown);
    document.removeEventListener("focusin",onFocusIn,true);
    previousInert.forEach(item=>{item.element.inert=item.inert;});
    document.body.style.overflow=bodyOverflow;
    document.documentElement.style.overflow=rootOverflow;
    document.body.style.overscrollBehavior=bodyOverscroll;
    document.documentElement.style.overscrollBehavior=rootOverscroll;
  };
}
function installSkillUpgradeCommitShield(){
  const shield=document.createElement("div");
  shield.setAttribute("aria-hidden","true");
  Object.assign(shield.style,{position:"fixed",inset:"0",zIndex:"10000",background:"transparent",pointerEvents:"auto",cursor:"default"});
  ($("field-inventory-dialog")?.open ? $("field-inventory-dialog") : document.body).appendChild(shield);
  const blockKeys=event=>{event.preventDefault();event.stopImmediatePropagation();};
  const blockClicks=event=>{event.preventDefault();event.stopImmediatePropagation();};
  document.addEventListener("keydown",blockKeys,true);
  document.addEventListener("click",blockClicks,true);
  window.setTimeout(()=>{
    shield.remove();
    document.removeEventListener("keydown",blockKeys,true);
    document.removeEventListener("click",blockClicks,true);
  },450);
}
function getSkillBulkUpgradeOptions(charId,nodeId){
 const initial=getTrainingUpgradeEligibility(charId,nodeId);
 if(!initial.allowed)return [];
 const points=trainingPoints[charId]||0,level=initial.level,options=[];
 let cost=0;
 try{
  for(let count=1;count<=initial.max-level;count++){
   const next=getTrainingUpgradeEligibility(charId,nodeId);
   if(!next.allowed)break;
   cost+=next.cost;
   trainingPoints[charId]=points-cost;
   setTreeLevel(charId,nodeId,level+count);
   options.push({count,level:level+count,cost});
  }
 }finally{setTreeLevel(charId,nodeId,level);trainingPoints[charId]=points;}
 return options;
}
function openSkillUpgradeDialog(charId,nodeId,returnFocus){
 const c=getCharacter(charId),eligibility=getTrainingUpgradeEligibility(charId,nodeId);
 if(!c||!eligibility.node)return;
 if(!eligibility.allowed){selectedTrainingSkill=nodeId;renderProgressionPanel();setSystemMessage(eligibility.reasons.join(" "));return;}
 closeSkillUpgradeDialog();
 const node=eligibility.node,options=getSkillBulkUpgradeOptions(charId,nodeId);
 if(!options.length)return;
 let selected=options[0],committing=false;
 const dialog=document.createElement("section");
 dialog.id="skill-upgrade-dialog";dialog.className="game-dialog skill-upgrade-dialog";
 dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-labelledby","skill-upgrade-title");
 dialog.innerHTML='<div class="game-dialog-panel skill-upgrade-dialog-panel">'+
 '<p class="skill-upgrade-eyebrow">SKILL UPGRADE</p>'+
 '<h2 id="skill-upgrade-title">スキル習得・強化の確認</h2>'+
 '<p class="skill-upgrade-name">'+esc(c.name)+' ／ '+esc(node.name)+'</p>'+
 '<label class="skill-upgrade-quantity">一括で上げるレベル数 <select data-upgrade-count>'+options.map(o=>'<option value="'+o.count+'">+'+o.count+'（Lv.'+o.level+'／'+o.cost+' SP）</option>').join("")+'</select></label>'+
 '<div class="skill-upgrade-level"><span>レベル</span><strong data-upgrade-level></strong></div>'+
 '<div class="skill-upgrade-effects"><strong>効果の変化</strong><div data-upgrade-effects></div></div>'+
 '<div class="skill-upgrade-cost"><span>消費SPポイント</span><strong data-upgrade-cost></strong><span>確定後の残り</span><strong data-upgrade-remaining></strong></div>'+
 '<p class="skill-upgrade-note">確定するまでスキルレベルとSPポイントは変更されません。</p>'+
 '<div class="dialog-actions"><button type="button" class="secondary-button" data-upgrade-cancel>キャンセル</button><button type="button" class="primary-button" data-upgrade-confirm>習得・強化する</button></div></div>';
 dialog._returnFocus=returnFocus||null;
 ($("field-inventory-dialog")?.open ? $("field-inventory-dialog") : document.body).appendChild(dialog);
 skillUpgradeDialogCleanup=activateSkillUpgradeDialogEnvironment(dialog);
 const cancel=dialog.querySelector("[data-upgrade-cancel]"),confirm=dialog.querySelector("[data-upgrade-confirm]"),quantity=dialog.querySelector("[data-upgrade-count]");
 const refreshPreview=()=>{
  selected=options.find(o=>o.count===Number(quantity.value))||options[0];
  dialog.querySelector("[data-upgrade-level]").textContent="Lv."+eligibility.level+" → Lv."+selected.level;
  dialog.querySelector("[data-upgrade-cost]").textContent=selected.cost+"pt";
  dialog.querySelector("[data-upgrade-remaining]").textContent=(eligibility.points-selected.cost)+"pt";
  dialog.querySelector("[data-upgrade-effects]").innerHTML=getTrainingEffectPreview(charId,nodeId,eligibility.level,selected.level).map(item=>'<div class="skill-upgrade-effect-row"><span>'+esc(item.label)+'</span><b>'+esc(item.before)+' → '+esc(item.after)+'</b></div>').join("");
 };
 quantity.onchange=refreshPreview;refreshPreview();
 const close=()=>closeSkillUpgradeDialog({focusTarget:returnFocus});
 cancel.onclick=close;
 dialog.addEventListener("click",event=>{if(event.target===dialog)close();});
 confirm.onclick=()=>{
  if(committing)return;
  committing=true;confirm.disabled=true;
  const latest=getTrainingUpgradeEligibility(charId,nodeId);
  const valid=getSkillBulkUpgradeOptions(charId,nodeId).some(o=>o.count===selected.count&&o.level===selected.level&&o.cost===selected.cost);
  const focusAfterRender=()=>[...document.querySelectorAll("#progression-panel [data-select-skill]")].find(button=>button.dataset.selectSkill===nodeId);
  if(!latest.allowed||!valid||latest.level!==eligibility.level||latest.points!==eligibility.points){
   selectedTrainingSkill=nodeId;renderAll();closeSkillUpgradeDialog({focusTarget:focusAfterRender});
   installSkillUpgradeCommitShield();setSystemMessage("強化条件またはSPポイントが変わったため、確定を中止しました。");return;
  }
  trainingPoints[charId]=latest.points-selected.cost;
  setTreeLevel(charId,nodeId,selected.level);
  unlockedSkills[charId]=treeNodes(charId).filter(n=>getTreeLevel(charId,n.id)>0).map(n=>n.id);
  selectedTrainingSkill=nodeId;renderAll();persistAutoSave();
  closeSkillUpgradeDialog({focusTarget:focusAfterRender});
  installSkillUpgradeCommitShield();
  setSystemMessage(c.name+"の「"+node.name+"」をLv."+selected.level+"まで"+(eligibility.level?"強化":"習得")+"しました（"+selected.cost+" SP）。");
 };
 cancel.focus({preventScroll:true});
 const panel=dialog.querySelector(".skill-upgrade-dialog-panel");
 if(panel)panel.scrollTop=0;
 dialog.scrollTop=0;
}

function respecCharacterSkillTree(charId){
  const c=getCharacter(charId),level=Math.max(1,Math.floor(Number(characterLevels[charId])||1));
  if(!c||level<5)return {ok:false,reason:"キャラクターLv.5から利用できます。"};
  let refund=0;const isNew=newTreeCharacterIds.includes(charId);
  for(const node of treeNodes(charId)){const lv=getTreeLevel(charId,node.id);if(!lv)continue;const ex=(skillTreeExpansionDefinitions[charId]||[]).find(n=>n.id===node.id);const per=ex?2:(node===skillTreeDefinitions[charId].derived&&!isNew?2:1);refund+=lv*per;setTreeLevel(charId,node.id,0);}
  legacyTreeBonuses[charId]={};unlockedSkills[charId]=[];
  trainingPoints[charId]=(trainingPoints[charId]||0)+refund;characterLevels[charId]=level-1;
  if(typeof levelExp!=="undefined")levelExp[charId]=0;
  c.hp=Math.min(Math.max(0,Number(c.hp)||0),effectiveStats(c).maxHp);c.sp=Math.min(Math.max(0,Number(c.sp)||0),effectiveStats(c).maxSp);
  selectedTrainingSkill=skillTreeDefinitions[charId].passive.id;persistAutoSave();renderAll();
  setSystemMessage(c.name+"のスキルを振り直しました。SPポイントを"+refund+"pt返還し、キャラクターレベルが"+level+"→"+(level-1)+"になりました。");
  return {ok:true,refund,level:level-1};
}
function trainingGraph(tree,expansions,route,nodeCard,level){
 const nodes=[],links=[];
 const put=(node,x,y,icon)=>{const point={node,x,y,icon};nodes.push(point);return point;};
 const link=(from,to,requiredLevel=1)=>links.push({from,to,available:level(from.node)>=requiredLevel});
 const roots=side=>expansions.filter(node=>node.kind==="root"&&node.sourceNode===side);
 if(route==="solo"){
  const skills=expansions.filter(node=>node.kind==="solo");
  skills.forEach((skill,i)=>put(skill,100*(i+1)/(skills.length+1),50,"✦"));
 }else if(route==="base"){
  const mastery=put(tree.passive,10,50,"⚔︎");
  const first=put(tree.a,32,23,"↯"),second=put(tree.b,32,77,"◇");
  const joint=put(tree.derived,73,50,"✦");
  link(mastery,first);
  link(mastery,second);
  link(first,joint,3);
  link(second,joint,3);
  for(const [side,source] of [["a",first],["b",second]]){
   roots(side).forEach((node,i,branch)=>link(source,put(node,56+(i%2)*34,source.y+(i-(branch.length-1)/2)*14,"✦"),3));
  }
 }else{
  const source=put(tree[route],11,50,route==="a"?"↯":"◇");
  roots(route).forEach((root,i,branch)=>{
   const band=84/branch.length,center=8+band*(i+.5),fork=put(root,40,center,"✦");
   link(source,fork);
   const children=expansions.filter(node=>node.parentId===root.id);
   children.forEach((child,index)=>link(fork,put(child,68+(index%2)*21,center+(index-(children.length-1)/2)*band/2,"✦"),3));
  });
 }
 return `<div class="training-ref-scroll"><div class="training-ref-graph" aria-label="スキルの前提関係">
  <div class="training-ref-rings" aria-hidden="true"></div>
  ${links.map(({from,to,available})=>{
   const mid=(from.x+to.x)/2,top=Math.min(from.y,to.y),height=Math.abs(from.y-to.y);
   return `<span class="training-ref-edge${available?" is-active":""}" aria-hidden="true">
    <i style="left:${from.x}%;top:${from.y}%;width:${mid-from.x}%"></i>
    <i style="left:${mid}%;top:${top}%;height:${height}%"></i>
    <i style="left:${mid}%;top:${to.y}%;width:${to.x-mid}%"></i>
   </span>`;
  }).join("")}
  ${nodes.map(({node,x,y,icon})=>`<div class="training-ref-point" style="--node-x:${x}%;--node-y:${y}%">${nodeCard(node,icon,true)}</div>`).join("")}
 </div></div>`;
}

function renderProgressionPanelUnsafe(){
 const box=$("progression-panel");if(!box)return;
 const fieldTraining=!!box.closest("#field-inventory-dialog");
 const trainingRoster=(fieldTraining?getParty():characters).filter(ch=>KotamaReleaseScope.jobAllowed(ch.id)&&skillTreeDefinitions[ch.id]);
 if(!trainingRoster.length){box.textContent="強化できる仲間がいません。";return;}
 if(!trainingRoster.some(ch=>ch.id===trainingCharacterId)){trainingCharacterId=trainingRoster[0].id;selectedTrainingSkill=null;}
 const c=(skillTreeDefinitions[(getCharacter(trainingCharacterId)||characters[0]).id]?(getCharacter(trainingCharacterId)||characters[0]):characters[0]),stats=effectiveStats(c),tree=skillTreeDefinitions[c.id],points=trainingPoints[c.id]||0;
 const passive=tree.passive,a=tree.a,b=tree.b,derived=tree.derived;
 const isNewTree=newTreeCharacterIds.includes(c.id);
 const selectedNode=treeNodes(c.id).find(n=>n.id===selectedTrainingSkill)||passive;
 const stageForLevel=n=>n===0?1:n<=2?2:n===3?3:n===4?4:5;
 const conditionFor=node=>{const ex=(skillTreeExpansionDefinitions[c.id]||[]).find(n=>n.id===node.id);if(ex)return ex.kind==="root"?"派生元SPスキルLv.3・第4ステージ到達":ex.kind==="branch"?"前段階の派生スキルLv.3・第4ステージ到達":"基礎パッシブLv.1以上・第4ステージ到達";if(!isNewTree){if(node===passive)return "第1ステージ到達・キャラクターLv.1";if(node===a||node===b)return `基礎パッシブ取得後・第${stageForLevel(Math.max(getTreeLevel(c.id,node.id)+1,1))}ステージ到達・キャラクターLv.1以上`;return "SP A・SP Bを両方Lv.3以上・第4ステージ到達";}if(node===passive)return "第1ステージ到達";if(node===a||node===b)return "基礎マスタリーLv.1以上・第2ステージ到達";return "SP A・SP Bを両方Lv.3以上・第4ステージ到達";};
 const canUpgrade=node=>getTrainingUpgradeEligibility(c.id,node.id).allowed;
 const stateLabel=node=>{const lv=getTreeLevel(c.id,node.id),expansion=(skillTreeExpansionDefinitions[c.id]||[]).some(n=>n.id===node.id),max=expansion?(node.kind==="root"?3:1):(isNewTree?10:(node===a||node===b?5:1));if(lv>=max)return "最大レベル";return canUpgrade(node)?(lv>0?"強化可能":"取得可能"):"条件未達成";};
 const nodeCard=(node,icon,graph=false)=>{
  const lv=getTreeLevel(c.id,node.id),ex=(skillTreeExpansionDefinitions[c.id]||[]).find(n=>n.id===node.id);
  const max=ex?(ex.kind==="root"?3:1):(isNewTree?10:(node===a||node===b?5:1));
  const available=canUpgrade(node),selected=selectedNode.id===node.id;
  if(graph){
   const status=available?"available":lv>0?"opened":"locked";
   return `<button type="button" class="skill-node-select training-ref-node is-${status}${selected?" selected":""}" data-select-skill="${node.id}" aria-pressed="${selected}" aria-label="${esc(node.name)} Lv.${lv} / ${max}・${stateLabel(node)}" title="${esc(node.name)} Lv.${lv}/${max}・${stateLabel(node)}"><span class="training-ref-node-icon" aria-hidden="true">${status==="locked"?'<i class="training-ref-lock"></i>':icon}</span><span class="training-ref-node-name">${esc(node.name)}</span></button>`;
  }
  return `<button type="button" class="skill-node-select skill-${available?"available":lv>0?"opened":"locked"} ${selected?"selected":""}" data-select-skill="${node.id}" aria-pressed="${selected}" title="${esc(node.name)} Lv.${lv}/${max}"><span class="skill-node-name">${esc(node.name)}</span><span class="skill-node-level"><span class="skill-level-current">${lv}</span><span class="skill-level-divider"> / </span>${max}</span></button>`;
 };
 const mat=Object.entries(materials).map(([id,n])=>`${materialNames[id]||id} ×${n||0}`).join("　／　")||"素材なし";
 const selectedLevel=getTreeLevel(c.id,selectedNode.id),selectedExpansion=(skillTreeExpansionDefinitions[c.id]||[]).find(n=>n.id===selectedNode.id),selectedMax=selectedExpansion?(selectedExpansion.kind==="root"?3:1):(isNewTree?10:selectedNode===a||selectedNode===b?5:1);

 const gearWorkshop=fieldTraining||trainingTownView!=="gear"?"":`<p class="material-line">所持素材：${esc(mat)}</p><div class="progression-grid"><section><h3>武器製作</h3>${recipes.filter(KotamaReleaseScope.recipeAllowed).map(r=>{const ok=adminInfiniteResources()||(Object.entries(r.needs).every(([id,n])=>(materials[id]||0)>=n)&&state.gold>=r.cost);return `<article><strong>${esc(r.name)}</strong><small>${esc(recipeEffectText(r,true))} ／ ${r.classes.map(id=>getCharacter(id)?.name).join("・")}</small><small>${Object.entries(r.needs).map(([id,n])=>`${materialNames[id]}×${n}（${materials[id]||0}）`).join("、")} ／ ${r.cost}G</small><button data-craft="${r.id}" ${ok?"":"disabled"}>製作</button></article>`;}).join("")}</section><section><h3>装備中の武器強化</h3><p>${esc(c.name)}が現在装備している武器のみ対象です。最大+5。</p>${[...new Set(Object.values(equipment[c.id]||{}).filter(Boolean))].filter(id=>itemById(id)?.category==="weapon").map(id=>{const lv=weaponLevels[id]||0,cost=enhancementCosts[lv+1]||0,material=enhancementMaterials[id]||"slime_jelly",need=lv+1;return `<article><strong>${esc(itemById(id).name)} +${lv}</strong><small>強化後：${esc(weaponEnhancementEffectText(itemById(id),Math.min(5,lv+1)))}</small><small>必要：${lv<5?`${cost}G・${materialNames[material]}×${need}（所持 ${materials[material]||0}）`:"最大強化"}</small><button data-enhance="${id}" ${lv>=5||(!adminInfiniteResources()&&(state.gold<cost||(materials[material]||0)<need))?"disabled":""}>${lv>=5?"強化上限":"強化する"}</button></article>`;}).join("")||"<p>装備中の武器がありません。</p>"}</section></div>`;
 const characterTabs=trainingRoster.map(ch=>`<button type="button" data-training-character="${ch.id}" aria-pressed="${ch.id===c.id}" class="${ch.id===c.id?"active":""}">${esc(ch.name)}</button>`).join("");
 const skillRespec=`<button type="button" class="skill-respec-button" data-skill-respec="${c.id}" ${(characterLevels[c.id]||1)>=5?"":"disabled"}>スキル振り直し（Lv.5解放）</button>`;
 const selectedEligibility=getTrainingUpgradeEligibility(c.id,selectedNode.id);
 const effectRows=getTrainingEffectPreview(c.id,selectedNode.id,selectedLevel,Math.min(selectedMax,selectedLevel+1));
 const canSelect=selectedEligibility.allowed?"":"disabled";
 const graphScroll=box.querySelector(".training-ref-scroll")?.scrollLeft||0;
 if(!fieldTraining){
  const expansions=skillTreeExpansionDefinitions[c.id]||[];
  const routes=[["base","基本ルート"],...["a","b"].filter(side=>expansions.some(n=>n.kind==="root"&&n.sourceNode===side)).map(side=>[side,`SP ${side.toUpperCase()}`]),...(expansions.some(n=>n.kind==="solo")?[["solo","独立スキル"]]:[])];
  if(!routes.some(([route])=>route===trainingTownRoute))trainingTownRoute="base";
  const learned=treeNodes(c.id).filter(n=>getTreeLevel(c.id,n.id)>0);
  const sideTabs=[["tree","スキルツリー"],["learned","習得スキル一覧"],["gear","武具工房"]];
  const description=selectedNode.desc||selectedExpansion?.skill?.description||"";
  box.innerHTML=`<div class="training-reference">
    <div class="training-ref-roster">
     <div class="training-character-tabs" aria-label="強化する仲間">${characterTabs}</div>
     <span class="training-ref-points">所持 SP <b>${points}</b></span>
    </div>
    <div class="training-ref-columns${trainingTownView==="tree"?"":" training-ref-secondary"}">
     <aside class="training-ref-profile">
      <div class="training-ref-portrait">${getCharacterImage(c)}</div>
      <strong>${esc(c.name)}</strong>
      <small>Lv.${characterLevels[c.id]||1}</small>
      <dl class="training-ref-stats"><div><dt>HP</dt><dd>${stats.maxHp}</dd></div><div><dt>SP</dt><dd>${stats.maxSp}</dd></div><div><dt>攻撃</dt><dd>${stats.attack}</dd></div><div><dt>防御</dt><dd>${stats.defense}</dd></div></dl>
      <nav class="training-ref-tabs" aria-label="育成メニュー">${sideTabs.map(([view,label])=>`<button type="button" data-training-view="${view}" aria-pressed="${view===trainingTownView}">${label}</button>`).join("")}</nav>
     </aside>
     ${trainingTownView==="tree"?`<section class="training-ref-tree" aria-label="${esc(c.name)}のスキルツリー">
      <div class="training-ref-routes" aria-label="スキル系統">${routes.map(([route,label])=>`<button type="button" data-training-route="${route}" aria-pressed="${route===trainingTownRoute}">${label}</button>`).join("")}</div>
      ${trainingGraph(tree,expansions,trainingTownRoute,nodeCard,node=>getTreeLevel(c.id,node.id))}
     </section>
     <aside class="training-ref-detail" aria-label="選択中のスキル">
      <header><h3>${esc(selectedNode.name)}</h3><span>Lv.${selectedLevel}/${selectedMax}</span></header>
      <div class="training-ref-detail-scroll" tabindex="0">
      <p class="training-ref-description">${esc(description)}</p>
      <dl class="training-ref-effects">${effectRows.map(row=>`<div><dt>${esc(row.label)}</dt><dd>${esc(row.before)}${selectedLevel<selectedMax?`<span aria-hidden="true"> → </span><b>${esc(row.after)}</b>`:""}</dd></div>`).join("")}</dl>
      <p class="training-ref-condition"><small>解放条件</small>${esc(conditionFor(selectedNode))}</p>
      ${!selectedEligibility.allowed?`<p class="skill-upgrade-reasons">${selectedEligibility.reasons.map(esc).join(" ")}</p>`:""}
      </div>
      <button type="button" class="primary-button" data-upgrade-skill="${selectedNode.id}" ${canSelect}>${selectedLevel?"強化する":"習得する"}（${selectedEligibility.cost} SP）</button>
     </aside>`:trainingTownView==="learned"?`<section class="training-ref-content"><h3>習得スキル一覧</h3>${learned.length?`<ul>${learned.map(node=>`<li><strong>${esc(node.name)}</strong> Lv.${getTreeLevel(c.id,node.id)}</li>`).join("")}</ul>`:"<p>まだスキルを習得していません。</p>"}${skillRespec}<section class="training-ref-learned-stats"><h3>ステータス詳細</h3><dl class="training-ref-stats"><div><dt>SP攻撃</dt><dd>${stats.spAttack}</dd></div><div><dt>SP防御</dt><dd>${stats.spDefense}</dd></div></dl><p>装備補正：${equippedItems(c).map(item=>`${esc(item.name)}（${esc(item.effect||"装備効果")}）`).join("、")||"なし"}</p></section></section>`:`<section class="training-ref-content"><h3>武具工房</h3>${gearWorkshop}</section>`}
    </div>
   </div>`;
  const scroll=box.querySelector(".training-ref-scroll");
  if(scroll)scroll.scrollLeft=graphScroll;
 }else{
 box.innerHTML=`<div class="training-character-select"><h2>強化・育成</h2><div class="training-character-tabs">${characterTabs}</div></div>
 <section class="training-tree training-showcase">
 <aside class="training-character-showcase">
  <div class="training-character-art"><img src="${esc(c.image||"")}" alt="${esc(c.name)}" loading="lazy" onerror="this.hidden=true"></div>
  <h3>${esc(c.name)}</h3>
  <p>Lv.${characterLevels[c.id]||1} ／ SPポイント ${points}pt</p>
  <div class="training-character-stats"><span>HP <b>${stats.maxHp}</b></span><span>ATK <b>${stats.attack}</b></span><span>DEF <b>${stats.defense}</b></span><span>SP <b>${stats.maxSp}</b></span></div>
 </aside>
 <div class="training-skill-main">
  <div class="training-section-head"><div><h3>${esc(c.name)}のスキルツリー</h3><p>基礎パッシブを取得し、2系統のSPスキルを育成。それぞれLv.3にすると、派生スキルが解放されます。</p></div><strong>SPポイント：${points}pt</strong></div>
  <div class="skill-tree-scroll">
   <div class="skill-tree-map">
    <div class="skill-tree-core"><span class="skill-tree-tier">基礎</span>${nodeCard(passive,"passive")}</div>
    <div class="skill-tree-connector skill-tree-main-link" aria-label="基礎スキルからSPスキルへ接続"></div>
    <div class="skill-tree-source-row">
     <div class="skill-tree-source"><span class="skill-tree-tier">SP A</span>${nodeCard(a,"branch")}<span class="skill-tree-link-label">Lv.3で派生</span></div>
     <div class="skill-tree-source"><span class="skill-tree-tier">SP B</span>${nodeCard(b,"branch")}<span class="skill-tree-link-label">Lv.3で派生</span></div>
    </div>
    <div class="skill-expansion-grid">${(skillTreeExpansionDefinitions[c.id]||[]).filter(n=>n.kind==="root").map(root=>{const children=(skillTreeExpansionDefinitions[c.id]||[]).filter(n=>n.parentId===root.id);const source=root.sourceNode==="a"?a:b;return `<section class="skill-expansion-route"><div class="skill-route-source">${esc(source.name)} Lv.3</div><div class="skill-route-connector">↓ Lv.3で解放</div>${nodeCard(root,"expansion-root")}<div class="skill-route-connector">↓ Lv.3で分岐</div><div class="skill-expansion-children">${children.map(node=>nodeCard(node,"expansion-branch")).join("")}</div></section>`;}).join("")}</div>
    <div class="skill-tree-derived-row"><span class="skill-tree-tier">既存派生（SP A・B Lv.3）</span>${nodeCard(derived,"derived")}</div>
    <section class="skill-expansion-section"><h4>独立スキル</h4><div class="skill-expansion-solo">${(skillTreeExpansionDefinitions[c.id]||[]).filter(n=>n.kind==="solo").map(node=>nodeCard(node,"solo")).join("")}</div></section>
   </div>
  </div>
  <div class="skill-detail-panel">
   <div class="skill-detail-heading"><strong>${esc(selectedNode.name)}</strong><span>Lv.${selectedLevel}/${selectedMax}</span></div>
   <p class="skill-detail-description">${esc(selectedNode.desc||selectedExpansion?.skill?.description||"このスキルの詳細情報。")}</p>
   <div class="skill-detail-current"><small>現在の効果</small><p>${getTrainingEffectPreview(c.id,selectedNode.id,selectedLevel,selectedLevel).map(row=>esc(row.label)+"："+esc(row.before)).join("<br>")}</p></div>
   <div class="skill-detail-next"><small>次のレベルで上昇する性能</small><p>${selectedLevel>=selectedMax?"最大レベルです。":getTrainingEffectPreview(c.id,selectedNode.id,selectedLevel,Math.min(selectedMax,selectedLevel+1)).map(row=>esc(row.label)+"："+esc(row.after)).join("<br>")}</p></div>
   <p class="skill-detail-condition">解放条件：${esc(conditionFor(selectedNode))}</p>
   ${canUpgrade(selectedNode)?`<button type="button" class="primary-button" data-upgrade-skill="${selectedNode.id}">${selectedLevel?"強化する":"習得する"}（${getTrainingUpgradeEligibility(c.id,selectedNode.id).cost} SP）</button>`:`<p class="skill-upgrade-reasons">${getTrainingUpgradeEligibility(c.id,selectedNode.id).reasons.map(esc).join(" ")}</p>`}
  </div>
 </div>
 </section>
 <section class="training-stats"><h3>${esc(c.name)}のステータス</h3><p>Lv.${characterLevels[c.id]||1}　／　取得スキル：${treeNodes(c.id).filter(n=>getTreeLevel(c.id,n.id)>0).length}系統</p><div class="training-stat-grid"><span>HP <b>${stats.maxHp}</b></span><span>ATK <b>${stats.attack}</b></span><span>DEF <b>${stats.defense}</b></span><span>最大SP <b>${stats.maxSp}</b></span><span>SP攻撃力 <b>${stats.spAttack}</b></span><span>SP防御力 <b>${stats.spDefense}</b></span></div><p>装備補正：${equippedItems(c).map(i=>`${esc(i.name)}（${esc(i.effect||"装備効果")}）`).join("、")||"なし"}</p><p>取得済み：${treeNodes(c.id).filter(n=>getTreeLevel(c.id,n.id)>0).map(n=>`${esc(n.name)} Lv.${getTreeLevel(c.id,n.id)}`).join("、")||"なし"}</p></section>
`;
 }
 const selectTrainingControl=(control,key,change)=>{
  change();
  renderProgressionPanel();
  const next=[...box.querySelectorAll(`[data-${control}]`)].find(button=>button.getAttribute(`data-${control}`)===key);
  next?.focus({preventScroll:true});
 };
 box.querySelectorAll("[data-training-view]").forEach(btn=>btn.onclick=()=>selectTrainingControl("training-view",btn.dataset.trainingView,()=>{
  trainingTownView=btn.dataset.trainingView;
 }));
 box.querySelectorAll("[data-training-route]").forEach(btn=>btn.onclick=()=>selectTrainingControl("training-route",btn.dataset.trainingRoute,()=>{
  trainingTownRoute=btn.dataset.trainingRoute;
  selectedTrainingSkill=(tree[trainingTownRoute]|| (trainingTownRoute==="solo" ? (skillTreeExpansionDefinitions[c.id]||[]).find(n=>n.kind==="solo") : passive))?.id;
  const scroll=box.querySelector(".training-ref-scroll");
  if(scroll)scroll.scrollLeft=0;
 }));
 box.querySelectorAll("[data-training-character]").forEach(btn=>btn.onclick=()=>selectTrainingControl("training-character",btn.dataset.trainingCharacter,()=>{
  trainingCharacterId=btn.dataset.trainingCharacter;
  selectedTrainingSkill=null;
  if(!fieldTraining)trainingTownRoute="base";
 }));
 box.querySelectorAll("[data-select-skill]").forEach(btn=>btn.onclick=()=>selectTrainingControl("select-skill",btn.dataset.selectSkill,()=>{
  selectedTrainingSkill=btn.dataset.selectSkill;
 }));
 box.querySelectorAll("[data-upgrade-skill]").forEach(btn=>btn.onclick=()=>{const node=treeNodes(c.id).find(n=>n.id===btn.dataset.upgradeSkill);if(!node)return;openSkillUpgradeDialog(c.id,node.id,btn);});
 box.querySelectorAll("[data-skill-respec]").forEach(btn=>btn.onclick=()=>{const id=btn.dataset.skillRespec,ch=getCharacter(id),lv=characterLevels[id]||1;if(lv<5)return;const used=treeNodes(id).reduce((sum,node)=>{const ex=(skillTreeExpansionDefinitions[id]||[]).find(n=>n.id===node.id),per=ex?2:(node===skillTreeDefinitions[id].derived&&!newTreeCharacterIds.includes(id)?2:1);return sum+getTreeLevel(id,node.id)*per;},0);if(!window.confirm(ch.name+"のスキルをすべて振り直します。使用済みSP "+used+"ptを返還し、キャラクターレベルがLv."+lv+"からLv."+(lv-1)+"になります。よろしいですか？"))return;respecCharacterSkillTree(id);});
 box.querySelectorAll("[data-craft]").forEach(btn=>btn.onclick=()=>craftRecipe(btn.dataset.craft));
 box.querySelectorAll("[data-enhance]").forEach(btn=>btn.onclick=()=>enhanceWeapon(btn.dataset.enhance));
}


function renderProgressionPanel(){
  const box=$("progression-panel");if(!box)return;
  try{return renderProgressionPanelUnsafe();}
  catch(error){console.error("[Training] 育成画面の描画エラー:",error);box.innerHTML=`<p class="empty-note">強化・育成画面の描画に失敗しました。</p><p class="empty-note">${esc(error?.message||"原因不明のエラー")}</p><button type="button" class="secondary-button" data-training-retry>再表示</button>`;box.querySelector("[data-training-retry]")?.addEventListener("click",renderProgressionPanel);}
}

function adminInfiniteResources(){return !KotamaReleaseScope.limited && !!window.kotamaAdminBattleSettings?.infiniteResources;}
function craftRecipe(id){const r=recipes.find(x=>x.id===id);if(!r||!KotamaReleaseScope.recipeAllowed(r)||(!adminInfiniteResources()&&state.gold<r.cost)||(!adminInfiniteResources()&&!Object.entries(r.needs).every(([m,n])=>(materials[m]||0)>=n)))return;if(!carriedRoom()&&(adminInfiniteResources()||!Object.values(r.needs).some(n=>n>0))){setSystemMessage("所持品がいっぱいです。");return;}if(!adminInfiniteResources()){state.gold-=r.cost;for(const [m,n] of Object.entries(r.needs))materials[m]-=n;}inventory[r.id]=(inventory[r.id]||0)+1;unlockAchievement("weapon_smith");persistAutoSave();renderAll();setSystemMessage(`${r.name}を製作しました。`);}
function enhanceWeapon(id){const item=itemById(id),lv=weaponLevels[id]||0,cost=enhancementCosts[lv+1];const equippedNow=Object.values(equipment[trainingCharacterId]||{}).includes(id);if(!item||item.category!=="weapon"||!equippedNow||lv>=5||(!adminInfiniteResources()&&state.gold<cost))return;const material=enhancementMaterials[id]||"slime_jelly";if(!adminInfiniteResources()&&(materials[material]||0)<lv+1){setSystemMessage(`${materialNames[material]}が不足しています。`);return;}if(!adminInfiniteResources()){state.gold-=cost;materials[material]-=lv+1;}weaponLevels[id]=lv+1;playSe("assets/se/bukikyouka/決定ボタンを押す10");if(lv+1>=5)unlockAchievement("enhancement_master");persistAutoSave();renderAll();setSystemMessage(`${item.name}を+${lv+1}に強化しました（${materialNames[material]}×${lv+1}消費）。`);}
// 経験値・必要経験値が決まった際、この関数をレベルアップ処理から呼び出す。
// 現在レベルより大きい値だけを受け付けるため、同じレベル通知の重複付与を防止する。
function registerCharacterLevel(characterId,nextLevel){
  const c=getCharacter(characterId);
  const level=Math.floor(Number(nextLevel));
  if(!c||!Number.isFinite(level)||level<1)return {ok:false,reason:"invalid"};
  const current=characterLevels[characterId]||1;
  if(level<=current)return {ok:true,awarded:0,level:current};
  characterLevels[characterId]=level;
  setSystemMessage(`${c.name}がレベル${level}になりました。スキルツリーの開放条件を確認してください。`);
  renderProgressionPanel();
  return {ok:true,awarded:0,level};
}
// 将来の経験値・レベル機能から利用する公開連携口。
window.KotamaGameProgression=Object.freeze({setCharacterLevel:registerCharacterLevel,getCharacterLevel:id=>characterLevels[id]||1});
function awardMaterials(enemy){
  const drops=[];const name=enemy?.dropAs||enemy?.name;
  const table={"スライム":[["slime_jelly",.5]],"オオカミ":[["monster_fang",.4],["monster_hide",.2]],"ゴブリン":[["goblin_cloth",.4]],"ドラゴン":[["dragon_scale",1],["dragon_claw",.5]],"魔王":[["maou_crystal",1],["maou_horn",.5]]}[name]||[];
  const attempts=name==="ゴブリン"&&Array.isArray(enemy.members)?enemy.members.length:1;
  for(let n=0;n<attempts;n++)for(const [id,chance] of table){if(Math.random()<chance&&carriedRoom()){materials[id]=(materials[id]||0)+1;const existing=drops.find(x=>x.id===id);if(existing)existing.count++;else drops.push({id,name:materialNames[id],count:1});}}
  // 状態異常が残ったまま撃破した場合の条件付き素材。通常ドロップと別枠。
  if(battleState._ailmentKill&&carriedRoom()){
    const id="ailment_essence";
    materialNames[id]="異常の残滓";
    materials[id]=(materials[id]||0)+1;
    drops.push({id,name:materialNames[id],count:1});
    battleState._ailmentKill=false;
  }
  if(drops.length)pushLog(`素材を入手：${drops.map(x=>`${x.name}×${x.count}`).join("、")}`);
  return drops;
}
async function showItemDropAnimation(drops){
  if(!Array.isArray(drops)||!drops.length)return;
  const arena=document.querySelector(".battle-arena");if(!arena)return;
  arena.querySelector(".drop-reward-layer")?.remove();
  const layer=document.createElement("div");layer.className="drop-reward-layer";layer.setAttribute("aria-label","ドロップアイテム");
  layer.innerHTML=drops.map((item,index)=>`<div class="drop-reward-item" style="--drop-index:${index}"><span class="drop-reward-image" aria-hidden="true">◇</span><strong>${esc(item.name)}</strong><small>×${item.count}</small></div>`).join("");
  arena.appendChild(layer);await wait(1450);layer.classList.add("drop-reward-fade");await wait(260);layer.remove();
}
function getShopItemSlot(item,charId){
  if(item.category==="healing")return null;
  const c=getCharacter(charId),slots=c?equipmentSlots(c).map(x=>x[0]):[];
  const eq=equipment[charId]||{};
  if(item.slot==="katana"){
    if(!slots.includes("katana1"))return null;
    return !eq.katana1?"katana1":!eq.katana2?"katana2":"katana1";
  }
  if(item.category==="armor"){const role=EXT_REAR_IDS.includes(charId)?"back":"front";return slots.includes("armor")&&(item.armorRole===role)&&(item.classes||[]).includes(charId)?"armor":null;}
  if(item.category==="accessory")return !eq.accessory1?"accessory1":"accessory2";
  if(item.category==="weapon")return slots.includes("weapon")?"weapon":null;
  return null;
}
function previewEquipmentStats(c,item,slot){
  const before=effectiveStats(c),oldId=equipment[c.id]?.[slot];
  const old=equippedItems(c).find(x=>x.id===oldId)||itemById(oldId);
  const candidateLevel=weaponLevels[item.id]||0,candidateMultiplier=item.category==="weapon"?1+candidateLevel*.1:1;
  const candidate={...item,attackBonus:Math.floor((item.attackBonus||0)*candidateMultiplier),spAttackBonus:Math.floor((item.spAttackBonus||0)*candidateMultiplier)};
  const values={maxHp:before.maxHp,attack:before.attack,spAttack:before.spAttack,defense:before.defense,spDefense:before.spDefense};
  const bonusKeys={maxHp:"hpBonus",attack:"attackBonus",spAttack:"spAttackBonus",defense:"defenseBonus",spDefense:"spDefenseBonus"};
  if(old){for(const key of Object.keys(bonusKeys))values[key]-=old[bonusKeys[key]]||0;}
  for(const key of Object.keys(bonusKeys))values[key]+=candidate[bonusKeys[key]]||0;
  return values;
}
function formatDelta(n){return n>0?`+${n}`:String(n);}
function renderShopStatPreview(before,after){const rows=[["HP","maxHp",220],["攻撃","attack",220],["SP攻撃","spAttack",220],["防御","defense",120],["SP防御","spDefense",120]];return `<div class="shop-stat-preview"><strong>装備した場合の能力値</strong>${rows.map(([label,key,scale])=>{const a=before[key],b=after[key],diff=b-a,delta=Math.abs(diff),base=Math.min(100,(diff<0?b:a)/scale*100),segment=Math.min(100,delta/scale*100),left=diff<0?Math.min(base,100-segment):base;const deltaText=diff>0?`+${diff}`:diff<0?`−${delta}`:"±0";const deltaClass=diff>0?"shop-preview-added":diff<0?"shop-preview-decreased":"shop-preview-neutral";const segmentClass=diff<0?"decrease":"increase";return `<div class="shop-preview-row"><span>${label} ${a} <b class="${deltaClass}">${deltaText}</b> → <b>${b}</b></span><div class="shop-preview-track"><i style="width:${base}%"></i>${diff?`<em class="${segmentClass}" style="left:${left}%;width:${segment}%"></em>`:""}</div></div>`;}).join("")}</div>`;}
function buyItem(id,mode="store",quantity=1){
  const i=itemById(id);if(!i||!KotamaReleaseScope.allowedArea(i.unlock||1))return;
  if(!Number.isSafeInteger(quantity)||quantity<1||(mode==="equip"&&quantity!==1))return;
  if((i.unlock||1)>(state.maxUnlockedStage||1)){setSystemMessage("この商品はまだ解放されていません。");sound("error");return;}if((i.unlockLevel||1)>(characterLevels[shopBuyerId]||1)){setSystemMessage(`${getCharacter(shopBuyerId)?.name||"この仲間"}はLv.${i.unlockLevel}以上で装備できるようになります。`);sound("error");return;}
  const cost=i.price*quantity,free=adminInfiniteResources();
  if(!free&&state.gold<cost){setSystemMessage("ゴールドが足りません。");sound("error");return;}
  const buyer=getCharacter(shopBuyerId),compatible=(i.classes||[]).includes(shopBuyerId);
  let slot=mode==="equip"?getShopItemSlot(i,shopBuyerId):null;
  if(mode==="equip"&&(!slot||!compatible)){setSystemMessage("この仲間には装備できません。");sound("error");return;}
  const slotsNeeded=mode==="equip"?Number(Boolean(equipment[shopBuyerId]?.[slot])):quantity;
  if(carriedRoom()<slotsNeeded){setSystemMessage("所持品がいっぱいです。");return;}
  if(!free)state.gold-=cost;
  inventory[id]=(inventory[id]||0)+quantity;
  const purchaseName=quantity===1?i.name:`${i.name} ×${quantity}`;
  if(mode==="equip"&&slot){
    const old=equipment[shopBuyerId][slot];
    if(old){inventory[old]=(inventory[old]||0)+1;}
    inventory[id]--;if(inventory[id]<=0)delete inventory[id];
    equipment[shopBuyerId][slot]=id;
    setSystemMessage(`${i.name}を購入して${buyer.name}に装備しました。${old?`以前の装備「${itemById(old)?.name||old}」は所持品に戻りました。`:""}`);
  }else setSystemMessage(`${purchaseName}を購入し、所持品に保管しました。`);
  persistAutoSave();renderAll();showPurchasePopup(`${purchaseName}を購入しました。`);playSe("assets/se/shop/決定ボタンを押す14");
}
function showPurchasePopup(message){const p=$("purchase-popup"),m=$("purchase-popup-message");if(!p||!m)return;clearTimeout(purchasePopupTimer);m.textContent=message;p.hidden=false;purchasePopupTimer=setTimeout(()=>p.hidden=true,2200);}
function setSystemMessage(m){if($("system-message"))$("system-message").textContent=m;}
let selectedSoundtrack="home";
function unlockedSoundtrackRows(){
  return Array.from(document.querySelectorAll("#settings .track-preview")).filter(input=>KotamaReleaseScope.trackAllowed(input.dataset.track)&&bgmUnlocks[input.dataset.track]);
}
function syncSoundtrackPlayer(){
  const play=$("settings-track-play");
  if(!play)return;
  const rows=unlockedSoundtrackRows();
  const selected=rows.find(input=>input.dataset.track===selectedSoundtrack)||rows[0];
  selectedSoundtrack=selected?.dataset.track;
  const playing=Boolean(previewPlayback);
  const enabled=isBgmEnabled()&&Boolean(selected);
  $("settings-track-title").textContent=selected?.dataset.originalTitle||"未解放";
  $("settings-track-status").textContent=!enabled?"BGM オフ":playing?"試聴中":selected.dataset.originalSubtitle;
  play.disabled=!enabled;
  play.dataset.playing=String(playing);
  play.setAttribute("aria-label",playing?"試聴を停止":"試聴を開始");
  $("settings-track-prev").disabled=!enabled||rows.length<2;
  $("settings-track-next").disabled=!enabled||rows.length<2;
  syncSoundtrackProgress();
}
function syncSoundtrackProgress(){
  const progress=$("settings-track-progress"),audio=previewPlayback?.audio;
  if(!progress)return;
  const duration=audio?.duration;
  progress.hidden=!Number.isFinite(duration)||duration<=0;
  if(!progress.hidden){
    progress.max=duration;
    progress.value=audio.currentTime;
  }
}
function stopPreview(resumeBgm=true){
  const wasActive=Boolean(previewPlayback);
  stopMusic(previewPlayback);
  previewPlayback=null;
  document.querySelectorAll(".track-preview:checked").forEach(input=>input.checked=false);
  syncSoundtrackPlayer();
  if(resumeBgm&&wasActive&&state.screen==="settings")startBgm();
}
function previewTrack(key){
  if(!isBgmEnabled())return;
  if(!KotamaReleaseScope.trackAllowed(key)||bgmUnlocks[key]!==true){renderBgmUnlocks();setSystemMessage("この楽曲はまだ解放されていません。");return;}
  stopPreview(false);
  stopBgm();
  const toggle=document.querySelector(`.track-preview[data-track="${key}"]`);
  if(toggle)toggle.checked=true;
  selectedSoundtrack=key;
  const mp3Tracks={
    shop:SHOP_BGM_PATH,
    arc:"assets/music/Final Battle Arc.mp3",
    overture:"assets/music/Final Battle Overture.mp3",
    ending:"assets/music/March_for__delightful_future.mp3",
    dragonDeckrail:"assets/music/戦闘/Deckrail.mp3",
    dragonDerringer:"assets/music/戦闘/Derringer.mp3",
    hiddenZero:"assets/music/戦闘/Zero_Defects.mp3",
    hiddenAgainst:"assets/music/戦闘/Do_not_go_against_me.mp3",
    hiddenSwirling:"assets/music/戦闘/Swirling_Black.mp3",
    goblinSoldiers:"assets/music/戦闘/Soldiers.mp3",
    goblinLeathers:"assets/music/戦闘/Leathers_Motorcycle.mp3",
    slimeLower:"assets/music/戦闘/Lower_Sanctum.mp3",
    slimeSakura:"assets/music/戦闘/Sakura_Mellows.mp3",
    storySword:"assets/music/ストーリー/古き剣.mp3",
    storySanctum:"assets/music/ストーリー/沈黙の聖堂.mp3"
  };
  const levels={
    arc:BGM_LEVELS.boss,overture:BGM_LEVELS.boss,ending:BGM_LEVELS.ending,
    storySword:BGM_LEVELS.story,storySanctum:BGM_LEVELS.story,shop:BGM_LEVELS.shop
  };
  try{
    if(mp3Tracks[key]){
      const playback=musicFile(encodeURI(mp3Tracks[key]),levels[key]??BGM_LEVELS.battle);
      previewPlayback=playback;
      for(const event of ["timeupdate","durationchange"])playback.audio.addEventListener(event,syncSoundtrackProgress);
      playback.audio.play().catch(error=>{
        if(previewPlayback!==playback)return;
        console.warn("BGM試聴に失敗:",mp3Tracks[key],error);
        stopPreview();
      });
    }else{
      previewPlayback=musicSynth(BGM_SYNTH_TRACKS[key]);
    }
  }catch(error){
    stopPreview(false);
    startBgm();
  }
  syncSoundtrackPlayer();
}
function setupNavigation(){
  for(const button of document.querySelectorAll("[data-audio-terms]"))button.addEventListener("click",()=>{const dialog=$("audio-terms-dialog");if(dialog&&!dialog.open)dialog.showModal();});
  const tutorialCommandBox=$("battle-commands");
  if(tutorialCommandBox&&!tutorialCommandBox.dataset.tutorialObserver){
    tutorialCommandBox.dataset.tutorialObserver="1";
    const observer=new MutationObserver(()=>tutorialSyncCommandLock());
    observer.observe(tutorialCommandBox,{childList:true,subtree:true});
  }
  $("tutorial-next")?.addEventListener("click",()=>{
    const phase=tutorialState.phase;
    if(battleState.tutorialMode&&phase==="battle-retreat"){tutorialFinish(true);return;}
    const lessons={
      "battle-enemy":["battle-event","event-ui","戦闘の予告","イベント欄には敵の行動や大技の予告が表示されます。",".event-window"],
      "battle-event":["battle-party","party-ui","仲間の状態","HPが0になると戦闘不能になり、SPを消費するとスキルを使えます。","#battle-party"],
      "battle-party":["battle-command-ui","party-ui","戦闘コマンド","攻撃・SPスキル・防御・道具を選びます。",".command-window"],
      "battle-command-ui":["battle-info-ui","party-ui","技の詳細","コマンドの説明欄で消費SP、効果、対象を確認できます。",".command-info-window"],
      "battle-info-ui":["battle-command","intro","通常攻撃","「攻撃」を選び、スライムを指定しましょう。この練習では全員が続けて攻撃します。",'#battle-commands [data-action="attack"]'],
      "battle-sp":["battle-sp-command","sp","SPスキル","「SPスキル」から攻撃技を選びましょう。物理攻撃が効きにくい敵に有効です。",'#battle-commands [data-action="skill"]'],
      "battle-event-warning":["battle-guard-command","guard","全員で防御","強力な全体攻撃に備えて「防御」を選びましょう。",'#battle-commands [data-action="guard"]'],
    };
    const next=lessons[phase];
    if(!next)return;
    const [nextPhase,battlePhase,title,message,selector]=next;
    tutorialClose();
    Object.assign(tutorialState,{phase:nextPhase,battlePhase});
    tutorialOverlay(title,message);
    tutorialHighlight(selector);
  });
  document.addEventListener("click",e=>{
    if(!tutorialState.started||tutorialState.completed)return;
    const target=e.target instanceof Element?e.target:null;if(!target)return;
    // Do not intercept the retreat button in ordinary battles.
    if(!battleState.tutorialMode&&target.closest("#retreat-button"))return;
    if(target.closest("#tutorial-overlay .tutorial-panel"))return;
    const phase=tutorialState.phase;
    const hit=(selector)=>!!target.closest(selector);
    if(phase==="battle-enemy"&&hit("#battle-enemy")){e.preventDefault();e.stopImmediatePropagation();$("tutorial-next").click();return;}
    if((phase==="battle-event"||phase==="battle-event-warning")&&hit(".event-window")){e.preventDefault();e.stopImmediatePropagation();$("tutorial-next").click();return;}
    if(phase==="battle-party"&&hit("#battle-party")){e.preventDefault();e.stopImmediatePropagation();$("tutorial-next").click();return;}
    let allowed=hit("#tutorial-next");
    if(battleState.tutorialMode&&hit("#battle-commands button")){
      const command=target.closest("#battle-commands button");
      allowed=!!command&&tutorialCommandAllowed(command);
    }
    if(["battle-command","battle-sp-command","battle-guard-command","battle-union-command"].includes(phase)&&!hit("#battle-commands button"))allowed=false;
    if(phase==="battle-command-ui"||phase==="battle-info-ui")allowed=allowed||hit("#tutorial-next");
    else if(phase==="battle-command")allowed=allowed||(battleState.menuMode==="target"?hit("#battle-commands [data-enemy-target]"):hit('#battle-commands [data-action="attack"]'));
    else if(phase==="battle-sp-command")allowed=allowed||(battleState.menuMode==="target"?hit("#battle-commands [data-enemy-target]"):battleState.menuMode==="skill"?hit("#battle-commands [data-skill]"):hit('#battle-commands [data-action="skill"]'));
    else if(phase==="battle-guard-command")allowed=allowed||hit('#battle-commands [data-action="guard"]');
    else if(phase==="battle-union-command")allowed=allowed||hit("#battle-commands [data-preview-union-toggle]")||hit("#battle-commands [data-union]");
    else if(phase==="battle-retreat")allowed=allowed||hit("#retreat-button")||hit("#retreat-yes")||hit("#retreat-no");
    // 「次へ」の無い案内中は、光っている対象を押した時点でガイドを閉じる。
    if(allowed&&TUTORIAL_NO_NEXT.includes(phase)&&!hit("#tutorial-next")&&!$("tutorial-overlay")?.hidden)tutorialClose();
    if(!allowed){e.preventDefault();e.stopImmediatePropagation();setSystemMessage("チュートリアルで案内している操作を進めよう。");}
  },true);
  $("battle-log-open")?.addEventListener("click",()=>{const modal=$("battle-log-dialog");if(modal){renderBattleLogDialog();modal.hidden=false;const content=$("battle-log-dialog-content");if(content)content.scrollTop=content.scrollHeight;}});$("battle-log-close")?.addEventListener("click",()=>{$("battle-log-dialog").hidden=true;});$("battle-log-dialog")?.addEventListener("click",e=>{if(e.target===$("battle-log-dialog"))$("battle-log-dialog").hidden=true;});
  setupStoryEvents();$("event-gallery-button")?.addEventListener("click",()=>{$("event-gallery").hidden=!$("event-gallery").hidden;if(!$("event-gallery").hidden)renderEventGallery();});document.querySelectorAll("button[data-screen]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();if(tutorialState.started&&!tutorialState.completed)return;if(state.screen==="battle"&&b.dataset.screen!=="battle")return;showScreen(b.dataset.screen);playSe("assets/se/home/決定ボタンを押す33");if(b.dataset.screen==="training")renderProgressionPanel();}));document.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{currentCategory=b.dataset.category;renderShop();sound("select");}));$("formation-done")?.addEventListener("click",()=>{if(state.party.filter(Boolean).length<4){setSystemMessage("仲間を4〜5人選んでください。");sound("error");return;}if(retryContext){startStageFromRetryContext();return;}showScreen("home");});$("start-button")?.addEventListener("click",()=>{if(state.party.filter(Boolean).length<4){$("start-warning").textContent="戦闘を始めるには仲間を4〜5人編成してください。";sound("error");return;}if(typeof fieldStartFromHome==="function"){fieldStartFromHome();return;}// [FIELD] フィールドから冒険を始める
if(!state.firstStageStarted){startBattle(1);return;}openStageSelectDialog();});setupAudioSettings();$("save-button")?.addEventListener("click",saveGame);$("load-button")?.addEventListener("click",openLoadDialog);$("skip-button")?.addEventListener("click",()=>{battleSpeed=battleSpeed===1?2:1;battleState.fast=battleSpeed===2;syncBattleSpeedUI();setSystemMessage(battleSpeed===2?"戦闘速度を2.0倍にしました。":"戦闘速度を1.0倍に戻しました。");});$("list-button")?.addEventListener("click",()=>{const m=$("list-menu");m.hidden=!m.hidden;$("list-button").setAttribute("aria-expanded",String(!m.hidden));updateListMenuForScreen();});document.addEventListener("click",e=>{const m=$("list-menu"),b=$("list-button");if(!m||m.hidden)return;const target=e.target;if(m.contains(target)||b?.contains(target))return;m.hidden=true;b?.setAttribute("aria-expanded","false");});$("compendium-menu-button")?.addEventListener("click",()=>{showScreen("compendium");$("list-menu").hidden=true;});$("achievements-menu-button")?.addEventListener("click",()=>{showScreen("achievements");$("list-menu").hidden=true;});$("save-dialog-close")?.addEventListener("click",()=>$("save-dialog").hidden=true);$("load-dialog-close")?.addEventListener("click",()=>$("load-dialog").hidden=true);$("new-game-button")?.addEventListener("click",startNewGameFromLoad);$("retreat-button")?.addEventListener("click",()=>{playSe("assets/se/senntou/決定ボタンを押す15");if(battleState.tutorialMode&&tutorialState.phase!=="battle-retreat"){setSystemMessage("まずはチュートリアルの戦闘を進めよう。");return;}if((battleState.busy&&!(battleState.tutorialMode&&tutorialState.phase==="battle-retreat"))||battleState.stageFinished){setSystemMessage("行動処理中は撤退できません。行動選択中に操作してください。");return;}if(battleState.tutorialMode)tutorialClose();const modal=$("retreat-dialog");if(modal){$("retreat-stage-name").textContent=battleState.tutorialMode?"チュートリアル戦（練習用スライム）":`${battleState.enemy?.name||`STAGE ${battleState.stage}`}戦`;modal.hidden=false;retreatConfirmed=false;}});$("retreat-no")?.addEventListener("click",()=>{$("retreat-dialog").hidden=true;if(battleState.tutorialMode&&tutorialState.phase==="battle-retreat"){tutorialOverlay("戦い方の基本は完了！","「撤退」を選んで入口に戻りましょう。");tutorialHighlight("#retreat-button");}});$("retreat-yes")?.addEventListener("click",()=>{if(retreatConfirmed)return;retreatConfirmed=true;battleEmit("end",{result:"retreat"});// [EVT]
const modal=$("retreat-dialog");if(modal)modal.hidden=true;retryContext=null;battleStartSnapshot=null;battleState.busy=true;if(battleState.tutorialMode){tutorialFinish(true);return;}if(battleState.encounterMode&&typeof fieldReturnFromBattle==="function"){fieldReturnFromBattle({retreat:true});return;}// [FIELD] 雑魚戦の撤退はフィールドへ
showScreen("home");setSystemMessage("撤退しました。次の冒険ではステージを選択できます。");});$("save-dialog")?.addEventListener("click",e=>{if(e.target===$("save-dialog"))$("save-dialog").hidden=true;});$("load-dialog")?.addEventListener("click",e=>{if(e.target===$("load-dialog"))$("load-dialog").hidden=true;});}


function openStageSelectDialog(){const dlg=$("stage-select-dialog");if(!dlg)return;const box=$("stage-select-list");box.innerHTML=Array.from({length:KotamaReleaseScope.maxArea},(_,i)=>i+1).map(n=>{const open=n<=(state.maxUnlockedStage||1),clear=!!stageCleared[n];return `<button type="button" class="stage-select-card ${clear?"stage-cleared":""}" data-stage="${n}" ${open?"":"disabled"}><strong>STAGE ${n}</strong><span>${["樹海の入り口","ゴブリンの森","霧の森","炎竜の巣","魔王の城"][n-1]}</span><small>${clear?"CLEAR済み":open?"挑戦可能":"未解放"}</small></button>`;}).join("");box.querySelectorAll("[data-stage]").forEach(b=>b.onclick=()=>{const n=Number(b.dataset.stage);dlg.hidden=true;if(typeof fieldEnterArea==="function")fieldEnterArea(n,{fromHome:true});else startBattle(n);});dlg.hidden=false;}// [FIELD] エリア選択からフィールドへ
function persistAudioSettings(){try{localStorage.setItem("kotamaAudioSettings",JSON.stringify({bgmEnabled:$("bgm-toggle")?.checked??true,seEnabled:$("se-toggle")?.checked??true,bgmVolume,seVolume}));}catch(e){}}
function readAudioVolume(value,fallback){
  const volume=Number(value??fallback);
  return Number.isFinite(volume)?Math.max(0,Math.min(1,volume)):fallback;
}
function savedAudioSettings(){
  try{return JSON.parse(localStorage.getItem("kotamaAudioSettings")||"null");}
  catch(error){return null;}
}
function restoreAudioSettings(audio){
  if(!audio||typeof audio!=="object")return;
  const bgmToggle=$("bgm-toggle"),seToggle=$("se-toggle");
  if(bgmToggle&&typeof audio.bgmEnabled==="boolean")bgmToggle.checked=audio.bgmEnabled;
  if(seToggle&&typeof audio.seEnabled==="boolean")seToggle.checked=audio.seEnabled;
  bgmVolume=readAudioVolume(audio.bgmVolume,DEFAULT_BGM_VOLUME);
  seVolume=readAudioVolume(audio.seVolume,DEFAULT_SE_VOLUME);
}
function applyVolumeControls(){
  for(const [id,volume] of [["bgm-volume",bgmVolume],["se-volume",seVolume]]){
    const input=$(id),output=$(`${id}-value`);
    if(input)input.value=String(Math.round(volume*100));
    if(output)output.textContent=`${Math.round(volume*100)}%`;
  }
  for(const playback of [bgmPlayback,previewPlayback,storyPlayback,fadingStoryPlayback])updateMusicVolume(playback);
}
function setupSettingsPanels(){
  const tabs=document.querySelectorAll("[data-settings-section]");
  const panels=document.querySelectorAll("[data-settings-panel]");
  tabs.forEach(tab=>tab.addEventListener("click",()=>{
    for(const item of tabs)item.setAttribute("aria-pressed",String(item===tab));
    for(const panel of panels)panel.hidden=panel.id!==tab.getAttribute("aria-controls");
    if(tab.dataset.settingsSection!=="sound")stopPreview();
  }));
  document.querySelectorAll("[data-settings-command]").forEach(button=>{
    const target=$(button.dataset.settingsCommand);
    if(!target){button.disabled=true;return;}
    button.dataset.silentSound="true";
    button.addEventListener("click",()=>target.click());
    if(target.id==="skip-button"||target.id==="adventure-fullscreen"){
      const sync=()=>{
        const fullScreen=target.id==="adventure-fullscreen";
        button.disabled=fullScreen&&target.hidden;
        button.textContent=fullScreen
          ? (target.hidden?"全画面表示は利用できません":target.getAttribute("aria-label"))
          : target.textContent;
        button.setAttribute("aria-pressed",target.getAttribute("aria-pressed")==="true"?"true":"false");
      };
      new MutationObserver(sync).observe(target,{
        attributes:true,attributeFilter:["hidden","aria-label","aria-pressed"],childList:true
      });
      sync();
    }
  });
  $("settings-track-play")?.addEventListener("click",()=>{
    if(previewPlayback)stopPreview();
    else if(selectedSoundtrack)previewTrack(selectedSoundtrack);
  });
  for(const [id,direction] of [["settings-track-prev",-1],["settings-track-next",1]]){
    $(id)?.addEventListener("click",()=>{
      const rows=unlockedSoundtrackRows();
      if(rows.length<2)return;
      const index=rows.findIndex(input=>input.dataset.track===selectedSoundtrack);
      previewTrack(rows[(index+direction+rows.length)%rows.length].dataset.track);
    });
  }
}
function setupAudioSettings(){
  setupSettingsPanels();
  $("se-toggle")?.addEventListener("change",()=>{persistAudioSettings();sound("select");});
  $("bgm-toggle")?.addEventListener("change",()=>{
    applyVolumeControls();
    renderBgmUnlocks();
    if(isBgmEnabled()){
      if(activeEvent&&activeEvent.id!=="maou-intro")startStoryBgm();
      else startBgm();
    }else{
      stopPreview(false);
      stopBgm();
      stopStoryBgm();
    }
    persistAudioSettings();
  });
  $("bgm-volume")?.addEventListener("input",event=>{
    bgmVolume=readAudioVolume(Number(event.currentTarget.value)/100,DEFAULT_BGM_VOLUME);
    applyVolumeControls();
    persistAudioSettings();
  });
  $("se-volume")?.addEventListener("input",event=>{
    seVolume=readAudioVolume(Number(event.currentTarget.value)/100,DEFAULT_SE_VOLUME);
    applyVolumeControls();
    persistAudioSettings();
  });
  document.querySelectorAll(".track-preview").forEach(input=>input.addEventListener("change",()=>{
    if(input.checked)previewTrack(input.dataset.track);
    else stopPreview();
  }));
}
function updateListMenuForScreen(){const inBattle=state.screen==="battle";["compendium-menu-button","achievements-menu-button"].forEach(id=>{const el=$(id);if(el)el.hidden=inBattle;});$("save-button")?.toggleAttribute("hidden",false);$("load-button")?.toggleAttribute("hidden",false);$("skip-button")?.toggleAttribute("hidden",false);}

function buildEquipmentState(savedEquipment,migrateStarterGear=true){
  const clean={};
  for(const c of characters)clean[c.id]={weapon:null,armor:null,accessory1:null,accessory2:null,katana1:null,katana2:null};
  if(savedEquipment&&typeof savedEquipment==="object")for(const c of characters){
    const saved=savedEquipment[c.id];if(!saved||typeof saved!=="object")continue;
    for(const [slot,itemId] of Object.entries(saved)){
      if(!(slot in clean[c.id])||typeof itemId!=="string")continue;
      const item=itemById(itemId);if(!item)continue;
      const armorRole=EXT_REAR_IDS.includes(c.id)?"back":"front";const valid=slot==="armor"?item.category==="armor"&&item.armorRole===armorRole&&(item.classes||[]).includes(c.id):slot.startsWith("accessory")?item.category==="accessory":slot.startsWith("katana")?item.category==="weapon"&&item.slot==="katana":slot==="weapon"&&item.category==="weapon"&&!item.slot;
      if(valid)clean[c.id][slot]=itemId;else if(slot==="armor"&&item.category==="armor"){inventory[itemId]=(inventory[itemId]||0)+1;}
    }
  }
  // 旧バージョンのセーブデータだけ、初期装備が空の場合に補完する。
  const starters={kotama:{weapon:"sword",armor:"leather-armor"},knight:{weapon:"sword",armor:"leather-armor"},warrior:{weapon:"sword",armor:"leather-armor"},mage:{weapon:"mage-staff",armor:"linen-robe"},healer:{weapon:"mage-staff",armor:"linen-robe"},samurai:{katana1:"katana"}};
  if(migrateStarterGear)for(const [cid,slots] of Object.entries(starters))for(const [slot,id] of Object.entries(slots))if(!clean[cid][slot])clean[cid][slot]=id;
  // 現行セーブの明示的な未装備は保持し、欠損・不適合な後衛防具は従来どおり補完する。
  for(const cid of EXT_REAR_IDS){
    if(clean[cid].armor||(!migrateStarterGear&&savedEquipment?.[cid]?.armor===null))continue;
    clean[cid].armor="linen-robe";
  }
  return clean;
}
function createSaveData(){return {saveVersion:12,formationRows:window.kotamaBattleExportRows?.(),/* [FIELD] saveVersion 11: gathering state */levelExp:(typeof levelSerialize==="function"?levelSerialize():undefined),/* [LEVEL] */field:(typeof fieldSerialize==="function"?fieldSerialize():undefined),/* [FIELD] */tutorial:JSON.parse(JSON.stringify(tutorialState)),enemyEncounterCounts:{...enemyEncounterCounts},bgmUnlocks:{...bgmUnlocks},state:{gold:state.gold,party:[...state.party],maxUnlockedStage:state.maxUnlockedStage||1,firstStageStarted:state.firstStageStarted===true,unlockedJobs:[...(state.unlockedJobs||[])]},inventory:{...inventory},equipment:JSON.parse(JSON.stringify(equipment)),materials:{...materials},weaponLevels:{...weaponLevels},growth:JSON.parse(JSON.stringify(growth)),characterLevels:{...characterLevels},unlockedSkills:JSON.parse(JSON.stringify(unlockedSkills)),skillLevels:JSON.parse(JSON.stringify(skillLevels)),legacyTreeBonuses:JSON.parse(JSON.stringify(legacyTreeBonuses)),trainingPoints:{...trainingPoints},stageCleared:{...stageCleared},stageEntered:{...stageEntered},stageSkillPointAwarded:JSON.parse(JSON.stringify(stageSkillPointAwarded)),compendium:JSON.parse(JSON.stringify(compendium)),monsterRecords:(typeof compendiumSerialize==="function"?compendiumSerialize():undefined),adminCompendiumReveal:typeof adminCompendiumReveal!=="undefined"&&adminCompendiumReveal===true,/* [COMPENDIUM] */eventRead:{...eventRead},hiddenBossFirstClear,achievementUnlocked:{...achievementUnlocked},totalEnemyDefeats,bestRanks:{...bestRanks},jobVictoryRoster:[...jobVictoryRoster],battleSpeed,audioSettings:{bgmEnabled:$("bgm-toggle")?.checked??true,seEnabled:$("se-toggle")?.checked??true,bgmVolume,seVolume},combatants:characters.map(c=>({id:c.id,hp:c.hp,sp:c.sp}))};}

function persistAutoSave(){if(tutorialSession)return false;if(state.screen==="opening"||state.screen==="start-select")return false;try{const game=createSaveData();if(!KotamaReleaseScope.canReplace("fantasyRpgSave")||!KotamaReleaseScope.saveAllowed(game))return false;localStorage.setItem("fantasyRpgSave",JSON.stringify(game));return true;}catch(error){console.warn("オートセーブに失敗:",error);return false;}}
function createBattleStartSnapshot(){return {game:createSaveData(),battle:{encounterMode:!!battleState.encounterMode,fieldEnemyId:battleState.fieldEnemyId||null,fieldFoeKey:battleState.fieldFoeKey||null,/* [FIELD] */stage:battleState.stage,hiddenBossMode:!!battleState.hiddenBossMode,adminBossId:battleState.adminBossId||null,maxStage:battleState.maxStage,enemy:JSON.parse(JSON.stringify(battleState.enemy)),bossBgmChoice:battleState.bossBgmChoice,unionGauges:{...battleState.unionGauges},formationRows:(typeof window.kotamaBattleExportRows==="function"?window.kotamaBattleExportRows():undefined)}};}
function migrateLegacySlot(){if(!KotamaReleaseScope.canReplace("fantasyRpgSave"))return;if(localStorage.getItem("kotamaSaveSlot1"))return;const old=localStorage.getItem("fantasyRpgSave");if(!old)return;try{const game=JSON.parse(old);localStorage.setItem("kotamaSaveSlot1",JSON.stringify({savedAt:new Date().toISOString(),game,battle:null}));}catch(e){}}
function openSaveDialog(){
  migrateLegacySlot();
  renderSaveSlots("save");
  const help=$("save-dialog-help");
  help.setAttribute("aria-live","polite");
  help.textContent="保存先のスロットを選択してください。";
  $("save-dialog").hidden=false;
  $("list-menu").hidden=true;
  $("list-button")?.setAttribute("aria-expanded","false");
}
function openLoadDialog(){if(state.screen==="battle"&&battleState.busy&&$("battle-result")?.hidden){setSystemMessage("戦闘処理中はロードできません。行動選択中に操作してください。");return;}migrateLegacySlot();renderSaveSlots("load");$("load-dialog").hidden=false;$("list-menu").hidden=true;$("list-button")?.setAttribute("aria-expanded","false");}
function startNewGameFromLoad(){if(!KotamaReleaseScope.canReplace("fantasyRpgSave")){setSystemMessage(KotamaReleaseScope.saveMessage);return;}if(!window.confirm("最初からゲームを開始しますか？現在のオートセーブは初期化されます。LOAD画面のセーブスロットは残ります。"))return;try{localStorage.removeItem("fantasyRpgSave");localStorage.setItem("kotamaStartNewGameNow","1");window.location.reload();}catch(e){setSystemMessage("新規開始の準備に失敗しました。ブラウザーの保存領域を確認してください。");}}
function saveProgressLabel(slot){if(!KotamaReleaseScope.saveAllowed(slot?.game,slot?.battle))return "対応開発版のセーブ（保持）";if(slot?.battle?.encounterMode)return `${FIELD_AREAS?.[slot.game?.field?.area]?.name||"フィールド"}（雑魚戦の開始地点）`;/* [FIELD] */if(slot?.battle)return `STAGE ${slot.battle.stage}（戦闘開始地点）`;const reached=Object.keys(slot?.game?.stageEntered||{}).map(Number).filter(n=>Number.isFinite(n)&&n>0);const last=reached.length?Math.max(...reached):Math.max(0,(Number(slot?.game?.state?.maxUnlockedStage)||1)-1);return last?`STAGE ${last} 到達`:"冒険開始前";}
function renderSaveSlots(mode){const box=$(mode==="save"?"save-slot-list":"load-slot-list");if(!box)return;box.innerHTML=[1,2].map(n=>{let d=null;try{d=JSON.parse(localStorage.getItem(`kotamaSaveSlot${n}`)||"null");}catch(e){}const g=d?.game||null,stamp=d?.savedAt?new Date(d.savedAt).toLocaleString("ja-JP"):"未保存",stage=g?saveProgressLabel(d):"データなし",exists=!!g;return `<article class="save-slot"><div><strong>セーブデータ ${n}</strong><p>${exists?stamp:"空きスロット"}</p><small>${stage}</small></div><button type="button" data-slot="${n}" ${mode==="load"&&!exists?"disabled":""}>${mode==="save"?(exists?"上書き保存":"保存する"):"ロード"}</button></article>`;}).join("");box.querySelectorAll("[data-slot]").forEach(b=>b.onclick=()=>{const n=Number(b.dataset.slot);if(mode==="save"){if(!KotamaReleaseScope.canReplace(`kotamaSaveSlot${n}`)||!KotamaReleaseScope.saveAllowed(createSaveData())){$("save-dialog-help").textContent=KotamaReleaseScope.saveMessage;return;}let old=null;try{old=JSON.parse(localStorage.getItem(`kotamaSaveSlot${n}`)||"null");}catch(e){}if(old&&!window.confirm(`セーブデータ${n}を上書きしますか？`))return;const inBattle=state.screen==="battle"&&battleStartSnapshot&&$("battle-result")?.hidden;const snap=inBattle?{...battleStartSnapshot,battle:{...battleStartSnapshot.battle,formationRows:(typeof window.kotamaBattleExportRows==="function"?window.kotamaBattleExportRows():undefined)}}:{game:createSaveData(),battle:null};
      try{
        localStorage.setItem(`kotamaSaveSlot${n}`,JSON.stringify({...snap,savedAt:new Date().toISOString()}));
      }catch(error){
        $("save-dialog-help").textContent="保存できませんでした。空き容量やブラウザの保存設定を確認して、もう一度お試しください。";
        sound("error");
        return;
      }
      $("save-dialog").hidden=true;setSystemMessage(`セーブデータ${n}に保存しました。${inBattle?"ロードすると現在の戦闘開始地点から再開します。":""}`);sound("select");}else loadSaveSlot(n);});}
function saveGame(){openSaveDialog();}
function loadSaveSlot(n){const raw=localStorage.getItem(`kotamaSaveSlot${n}`);if(!raw)return;let slot;try{slot=JSON.parse(raw);}catch(e){setSystemMessage("セーブデータを読み込めませんでした。");return;}if(!KotamaReleaseScope.saveAllowed(slot.game,slot.battle)||!KotamaReleaseScope.canReplace("fantasyRpgSave")){setSystemMessage(KotamaReleaseScope.saveMessage);return;}if(!canLoadFieldLayout(slot.game)){setSystemMessage("このセーブには第3階層V4対応の開発版が必要です。");return;}if(!window.confirm(`セーブデータ${n}をロードしますか？現在の進行状況は失われる可能性があります。`))return;try{localStorage.setItem("fantasyRpgSave",JSON.stringify(slot.game));loadGame();if(slot.battle){battleState.hiddenBossMode=!!slot.battle.hiddenBossMode;battleState.maxStage=slot.battle.maxStage||5;battleState.stage=slot.battle.stage;pendingBattleResumeEnemy=slot.battle.enemy;resetTransientBattleState();battleState.adminBossId=slot.battle.adminBossId||null;battleState.encounterMode=!!slot.battle.encounterMode;battleState.fieldEnemyId=slot.battle.fieldEnemyId||null;battleState.fieldFoeKey=slot.battle.fieldFoeKey||null;/* [FIELD] */battleState.bossBgmChoice=slot.battle.bossBgmChoice||null;battleState.unionGauges={...Object.fromEntries(characters.map(c=>[c.id,0])),...(slot.battle.unionGauges||{})};if(typeof window.kotamaBattleImportRows==="function")window.kotamaBattleImportRows(slot.battle.formationRows);beginStage();}else showScreen("home");$("load-dialog").hidden=true;setSystemMessage(`セーブデータ${n}をロードしました。`);}catch(e){setSystemMessage("ロードに失敗しました。");}}

function canLoadFieldLayout(game){return game?.field?.flags?.["f3-layout-v4"]!==true || window.KotamaF3Normal?.available===true;}
function loadGame(data){try{
  const d=data===undefined?JSON.parse(localStorage.getItem("fantasyRpgSave")||"null"):data;
  if(!KotamaReleaseScope.saveAllowed(d)||!canLoadFieldLayout(d)){setSystemMessage(KotamaReleaseScope.saveMessage);return false;}
  let repairedStageProgress=false;
  if(!d||!d.state||!Number.isFinite(d.state.gold)||!Array.isArray(d.state.party)||d.state.party.some(id=>id!==null&&!characters.some(c=>c.id===id))||d.state.party.length>PARTY_LIMIT)throw new Error("invalid save");
  state.gold=Math.max(0,Math.floor(d.state.gold));state.party=d.state.party.map(id=>id===null?null:id);window.kotamaBattleImportRows?.(d.formationRows);state.maxUnlockedStage=Math.max(1,Math.min(5,Number(d.state.maxUnlockedStage)||1));state.firstStageStarted=d.state.firstStageStarted!==false;state.unlockedJobs=Array.isArray(d.state.unlockedJobs)?d.state.unlockedJobs.filter(id=>EXT_NEW_JOB_IDS.includes(id)):[];
  const savedTutorial=d.tutorial&&typeof d.tutorial==="object"?d.tutorial:{};
  tutorialState={...savedTutorial,started:false,completed:savedTutorial.completed===true,
    phase:savedTutorial.completed===true?"complete":"intro",
    battlePhase:savedTutorial.completed===true?"done":"tutorial-intro",
    heroSwordGranted:savedTutorial.heroSwordGranted===true};
  Object.keys(inventory).forEach(k=>delete inventory[k]);
  if(d.inventory&&typeof d.inventory==="object")for(const [id,count] of Object.entries(d.inventory)){if(shopItems.some(i=>i.id===id)&&Number.isFinite(count)&&count>0)inventory[id]=Math.floor(count);}
  const migrated=buildEquipmentState(d.equipment,Number(d.saveVersion)<5);for(const id of Object.keys(equipment))equipment[id]=migrated[id];if(equipment.samurai?.armor){const oldSamuraiArmor=equipment.samurai.armor;inventory[oldSamuraiArmor]=(inventory[oldSamuraiArmor]||0)+1;equipment.samurai.armor=null;}
  for(const k of Object.keys(materials))delete materials[k];if(d.materials&&typeof d.materials==="object")for(const [k,v] of Object.entries(d.materials))if(materialNames[k]&&Number.isFinite(v)&&v>0)materials[k]=Math.floor(v);
  for(const k of Object.keys(weaponLevels))delete weaponLevels[k];if(d.weaponLevels&&typeof d.weaponLevels==="object")for(const [k,v] of Object.entries(d.weaponLevels))if(Number.isFinite(v))weaponLevels[k]=Math.max(0,Math.min(5,Math.floor(v)));
  for(const c of characters){const src=d.growth?.[c.id];growth[c.id]={spent:Object.fromEntries(growthKeys.map(k=>[k,Math.max(0,Math.min(20,Math.floor(Number(src?.spent?.[k])||0)))])),unspent:Math.max(0,Math.floor(Number(src?.unspent)||0))};characterLevels[c.id]=Math.max(1,Math.floor(Number(d.characterLevels?.[c.id])||1));const legacy=Array.isArray(d.unlockedSkills?.[c.id])?d.unlockedSkills[c.id]:[];const tree=skillTreeDefinitions[c.id];const savedLevels=d.skillLevels?.[c.id];const oldNodeIds={kotama:["kotama-passive","kotama-branch-a","kotama-branch-b","kotama-derived"],knight:["knight-passive","knight-branch-a","knight-branch-b","knight-derived"],healer:["healer-passive","healer-branch-a","healer-branch-b","healer-derived"],mage:["mage-passive","mage-branch-a","mage-branch-b","mage-derived"]};treeNodes(c.id).forEach((node,index)=>setTreeLevel(c.id,node.id,Number(savedLevels?.[node.id]??(newTreeCharacterIds.includes(c.id)?savedLevels?.[oldNodeIds[c.id]?.[index]]:0))||0));if(d.legacyTreeBonuses?.[c.id])legacyTreeBonuses[c.id]={...d.legacyTreeBonuses[c.id]};else legacyTreeBonuses[c.id]={};if(!savedLevels){const map=legacySkillMap[c.id]||[],effects=legacyEffectMap[c.id]?.[0]||[];if(legacy.includes(map[0])){setTreeLevel(c.id,tree.passive.id,1);legacyTreeBonuses[c.id][effects[0]]=(legacyTreeBonuses[c.id][effects[0]]||0)+.08;}if(legacy.includes(map[1])){setTreeLevel(c.id,tree.a.id,1);legacyTreeBonuses[c.id][effects[1]]=(legacyTreeBonuses[c.id][effects[1]]||0)+.08;}if(legacy.includes(map[2])){setTreeLevel(c.id,tree.b.id,1);legacyTreeBonuses[c.id][effects[2]]=(legacyTreeBonuses[c.id][effects[2]]||0)+.08;}}unlockedSkills[c.id]=treeNodes(c.id).filter(n=>getTreeLevel(c.id,n.id)>0).map(n=>n.id);}
  const legacyTrainingPoints=Math.max(0,Math.floor(Number(d.trainingPoints)||Math.max(0,(Number(d.state.maxUnlockedStage)||1)-1)));for(const c of characters){const basePoints=Math.max(0,Math.floor(Number(d.trainingPoints?.[c.id]??(typeof d.trainingPoints==="object"?0:legacyTrainingPoints))||0));const priorAwards=d.stageSkillPointAwarded?Object.values(d.stageSkillPointAwarded).filter(stage=>stage?.[c.id]).length:Object.values(d.stageCleared||{}).filter(Boolean).length;trainingPoints[c.id]=basePoints+((Number(d.saveVersion)||0)<7?priorAwards*2:0)+((Number(d.saveVersion)||0)<12?5:0);}stageCleared={...(d.stageCleared||{})};stageEntered={...(d.stageEntered||{})};stageSkillPointAwarded=JSON.parse(JSON.stringify(d.stageSkillPointAwarded||{}));if(!d.stageEntered){for(let i=1;i<(Number(d.state.maxUnlockedStage)||1);i++)stageEntered[i]=true;}if(!d.stageCleared){for(let i=1;i<(Number(d.state.maxUnlockedStage)||1);i++)stageCleared[i]=true;}if(!d.stageSkillPointAwarded){for(const stage of Object.keys(stageCleared))if(stageCleared[stage])stageSkillPointAwarded[stage]=Object.fromEntries(characters.map(c=>[c.id,true]));}
  if(Array.isArray(d.combatants))for(const saved of d.combatants){const c=getCharacter(saved.id);if(c){c.hp=Math.max(0,Math.min(effectiveStats(c).maxHp,Number(saved.hp)||0));c.sp=Math.max(0,Math.min(c.maxSp,Number(saved.sp)||0));}}
  for(const name of compendiumNames()){compendium[name]={encountered:!!d.compendium?.[name]?.encountered,defeated:!!d.compendium?.[name]?.defeated};}
  if(typeof compendiumDeserialize==="function")compendiumDeserialize(d);// [COMPENDIUM] 旧セーブは未遭遇で初期化
  for(const key of Object.keys(enemyEncounterCounts))delete enemyEncounterCounts[key];
  if(d.enemyEncounterCounts&&typeof d.enemyEncounterCounts==="object")for(const [name,count] of Object.entries(d.enemyEncounterCounts))if(compendium[name]||name==="混沌の幻影")enemyEncounterCounts[name]=Math.max(0,Math.floor(Number(count)||0));
  for(const name of compendiumNames())if(!enemyEncounterCounts[name]&&compendium[name]?.encountered)enemyEncounterCounts[name]=1;
  for(const key of Object.keys(bgmUnlocks))delete bgmUnlocks[key];Object.assign(bgmUnlocks,{home:true,normal:true,shop:true});
  if(d.bgmUnlocks&&typeof d.bgmUnlocks==="object")for(const key of BGM_TRACK_KEYS)if(d.bgmUnlocks[key]===true)bgmUnlocks[key]=true;
  renderBgmUnlocks();
  // ドラゴン討伐記録が残っている旧セーブでは、STAGE 5（魔王の城）を解放する。
  // 討伐記録を根拠にするため、所持品・育成値・他ステージの進行は変更しない。
  if(compendium["ドラゴン"]?.defeated){if(!stageCleared[4]||state.maxUnlockedStage<5)repairedStageProgress=true;stageCleared[4]=true;state.maxUnlockedStage=Math.max(state.maxUnlockedStage,5);}
  // ステージクリア記録と解放番号が食い違う場合も、既存の進行を後退させず次の段階まで補正する。
  for(let stage=1;stage<KotamaReleaseScope.maxArea;stage++)if(stageCleared[stage]===true&&state.maxUnlockedStage<stage+1){state.maxUnlockedStage=stage+1;repairedStageProgress=true;}
  hiddenBossFirstClear=!!d.hiddenBossFirstClear;extSyncJobUnlocks();
  for(const k of Object.keys(achievementUnlocked))delete achievementUnlocked[k];
  if(d.achievementUnlocked&&typeof d.achievementUnlocked==="object")for(const def of achievementDefinitions)achievementUnlocked[def.id]=d.achievementUnlocked[def.id]===true;
  totalEnemyDefeats=Math.max(0,Math.floor(Number(d.totalEnemyDefeats)||0));
  bestRanks={};if(d.bestRanks&&typeof d.bestRanks==="object")for(const [k,v] of Object.entries(d.bestRanks))if(["S","A","B","C"].includes(v))bestRanks[k]=v;
  jobVictoryRoster=Array.isArray(d.jobVictoryRoster)?[...new Set(d.jobVictoryRoster.filter(id=>characters.some(c=>c.id===id)))]:[];
  battleSpeed=Number(d.battleSpeed)===2?2:1;battleState.fast=battleSpeed===2;syncBattleSpeedUI();
  for(const k of Object.keys(eventRead))delete eventRead[k];if(d.eventRead&&typeof d.eventRead==="object")for(const [k,v] of Object.entries(d.eventRead))if(stageEvents.some(e=>e.id===k)&&v===true)eventRead[k]=true;
  restoreAudioSettings(savedAudioSettings()??d.audioSettings);
  applyVolumeControls();
  renderBgmUnlocks();
  if(!isBgmEnabled()){stopPreview(false);stopStoryBgm();}
  persistAudioSettings();
  if(typeof levelDeserialize==="function")levelDeserialize(d.levelExp);// [LEVEL]
  if(typeof fieldDeserialize==="function")fieldDeserialize(d.field);// [FIELD] フィールド位置・既読フラグ（旧セーブは初期値で補う）
  if(repairedStageProgress&&data===undefined)persistAutoSave();
  if($("bgm-toggle")?.checked)startBgm();else stopBgm();renderAll();setSystemMessage(Number(d.saveVersion)>=2?"ロードしました。":"旧セーブデータを新しい装備形式に変換してロードしました。");sound("select");return true;
}catch(e){setSystemMessage("セーブデータが不正か、存在しません。");sound("error");return false;}}
function createEnemy(stage){
  if(battleState.hiddenBossMode){const h=JSON.parse(JSON.stringify(hiddenBossData));return {...h,maxHp:h.hp,_breakMax:260,_breakCurrent:260};}
  const d=enemyData[stage-1];
  if(battleState.adminBossId==="variant:snowdrift-boss"){const snow=JSON.parse(JSON.stringify(SNOWDRIFT_BOSS_DATA));return {...snow,maxHp:snow.hp,variantId:"snowdrift-boss"};}
  if(!battleState.adminBossId){const variant=extPickEnemyVariant(stage);if(variant)return variant;}// [EXT] STAGE1〜3の敵バリエーション
  if(stage===2){
    const count=3+Math.floor(Math.random()*3);
    const members=Array.from({length:count},(_,i)=>({id:`goblin-${i+1}`,name:"ゴブリン",hp:d.hp,maxHp:d.hp,attack:d.attack,defense:d.defense,spDefense:Math.floor(d.defense/2),gold:d.gold,sprite:d.sprite,image:d.image,actionName:d.actionName,alive:true}));
    return {...d,spDefense:Math.floor(d.defense/2),members,hp:count*d.hp,maxHp:count*d.hp,gold:count*d.gold,memberCount:count};
  }
  return {...d,spDefense:Number.isFinite(d.spDefense)?d.spDefense:Math.floor(d.defense/2),hp:d.hp,maxHp:d.hp};
}
function resetTransientBattleState(){
  extResetBattle();burnedTurns={};mageCompressionStacks.mage=0;goblinCharging=false;goblinTeamAttackUsed=false;goblinTeamAttackPending=false;defenseDownFresh=new Set();lastEnemyAttackMissed=false;specialOmenShown={};
  for(const c of characters){c._defenseDown=0;c._defenseDownTurns=0;for(const key of ["_stunTurns","stunTurns","_actionDisabledTurns","actionDisabledTurns"])if(key in c)c[key]=0;for(const key of ["_stunned","stunned","actionDisabled"])if(key in c)c[key]=false;}
  battleState.wolfEvasionTurns=0;battleState.wolfHalfHpEvasionUsed=false;battleState.wolfLastTargetId=null;battleState.wolfClones=[];battleState.wolfDisplayOrder=[];battleState.wolfCloneTurns=0;battleState.wolfCloneLastTargetId=null;battleState.wolfSplitPending=false;battleState.tauntTarget=null;battleState.enemyStunned=false;battleState.defenseCampTurns=0;battleState.magicGuardActive=false;battleState.fullGuardActive=false;battleState.knightFullGuardCooldown=0;battleState.aegisActive=false;battleState.bossBgmChoice=null;
  battleState.encounterMode=false;battleState.fieldEnemyId=null;battleState.fieldEnemyGroup=null;battleState.fieldFoeKey=null;battleState.adminBossId=null;// [FIELD]
}
function startBattle(stage=1,options={}){if(KotamaReleaseScope.limited&&(!KotamaReleaseScope.allowedArea(stage)||options.adminBossId||(Number(stage)===2&&(fieldState.area!==2||fieldState.floor!==2)))){setSystemMessage(KotamaReleaseScope.message);return false;}battleState._samuraiFocus={target:null,hits:0};battleBgmSelections={};stageIntroStoryPending=false;maouIntroBgmPersistent=false;battleState.tutorialMode=false;state.firstStageStarted=true;persistAutoSave();retryContext=null;battleState.hiddenBossMode=false;battleState.maxStage=5;resetTransientBattleState();battleState.koCount=0;battleState.rankResult=null;battleState.adminBossId=options.adminBossId||null;battleState.stage=Math.max(1,Math.min(battleState.adminBossId?5:(state.maxUnlockedStage||1),Number(stage)||1));battleState.unionGauges={...Object.fromEntries(characters.map(c=>[c.id,0]))};getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;c.sp=c.maxSp;});beginStage();}
async function beginStageCore(){
  extResetBattle();// [EXT]
  const resumedBattle=!!pendingBattleResumeEnemy;
  battleState.enemy=pendingBattleResumeEnemy||(battleState.encounterMode&&typeof fieldCreateEnemy==="function"?fieldCreateEnemy(battleState.fieldEnemyGroup||battleState.fieldEnemyId):createEnemy(battleState.stage));// [FIELD] 雑魚戦はフィールドの敵
  pendingBattleResumeEnemy=null;
  // Preserve image display when resuming battle snapshots saved before asset organization.
  if(resumedBattle){
    const legacyMonsterImages=new Set(["assets/唸る青灰狼のアニメーション.gif","assets/氷狼の咆哮アニメーション.gif","assets/炎の翼竜、咆哮する姿.gif","assets/紫煙を纏う影の亡霊アニメーション.gif","assets/赤き魔炎を纏う魔王の舞.gif","assets/青いスライムのジャンプアニメーション.gif"]);
    const restoredUnits=[battleState.enemy,...(Array.isArray(battleState.enemy.members)?battleState.enemy.members:[])];
    for(const unit of restoredUnits){if(unit&&legacyMonsterImages.has(unit.image))unit.image="assets/monsters/"+unit.image.slice("assets/".length);}
  }
  const encounterUnits=battleState.enemy._mixedEncounter?battleState.enemy.members:[battleState.enemy];
  for(const unit of encounterUnits){registerEncounter(unit.compendiumAs||unit.name);if(typeof compendiumRecordEncounter==="function")compendiumRecordEncounter(unit,resumedBattle);}
  // [COMPENDIUM] 混成編成は敵個体ごとに図鑑へ記録
  if(!resumedBattle){for(const unit of encounterUnits){const encounterName=unit.compendiumAs||unit.name;enemyEncounterCounts[encounterName]=(Number(enemyEncounterCounts[encounterName])||0)+1;unlockBgmForEncounter(encounterName,battleState.stage);}}
  battleEmit("start",{partyIds:(state.party||[]).slice(),stage:battleState.stage,enemyName:battleState.enemy.name,resumed:resumedBattle});// [EVT]
  stageEntered[battleState.stage]=true;
  const breakMax=BATTLE_RULES.bosses[battleState.enemy.name]?.break||0;if(breakMax){battleState.enemy._breakMax=breakMax;battleState.enemy._breakCurrent=breakMax;}goblinCharging=false;goblinTeamAttackUsed=false;goblinTeamAttackPending=false;burnedTurns={};specialOmenShown={};battleState.wolfEvasionTurns=0;battleState.wolfHalfHpEvasionUsed=false;battleState.wolfLastTargetId=null;battleState.wolfClones=[];battleState.wolfDisplayOrder=[];battleState.wolfCloneTurns=0;battleState.wolfCloneLastTargetId=null;battleState.wolfSplitPending=false;if(battleState.stage===5&&!battleState.encounterMode&&!battleState.bossBgmChoice)battleState.bossBgmChoice=Math.random()<.5?"arc":"overture";
  battleState.turnCount=0;
  battleState.defenseCampTurns=0;battleState.magicGuardActive=false;battleState.fullGuardActive=false;battleState.knightFullGuardCooldown=0;mageCompressionStacks.mage=0;
  battleState.koCount=0;
  battleState.rankResult=null;
  battleState.busy=true;
  battleState.actions=[];
  battleState.consumedActors=[];
  battleState.guarding={};
  battleState.tauntTarget=null;
  battleState.enemyStunned=false;
  battleState.aegisActive=false;
  battleState.log=[];
  battleState.stageFinished=false;
  battleState.lastRewardGold=0;
  battleState.turnOrder=typeof window.kotamaBattleCommandOrder==="function" ? window.kotamaBattleCommandOrder() : getParty().filter(c=>c.hp>0).map(c=>c.id);
  battleState.currentActorIndex=0;
  readyChimeKey="";
  $("battle-bottom")?.classList.remove("result-shown");
  $("battle-support").hidden=false;
  $("event-log").replaceChildren();
  $("stage-title").textContent=battleState.encounterMode?"ENCOUNTER"/* [FIELD] */:battleState.hiddenBossMode?"HIDDEN BOSS":"STAGE "+battleState.stage+" / "+battleState.maxStage;
  renderStageEnvironment(battleState.stage);
  $("battle-result").hidden=true;
  $("retry-stage-button").hidden=true;$("formation-retry-button").hidden=true;$("return-home-button").hidden=true;
  $("battle-commands").hidden=false;
  $("next-stage-button").textContent="次へ";

  const arena=document.querySelector(".battle-arena");
  const isMaouStage=battleState.stage===5&&!battleState.encounterMode;// [FIELD]
  arena?.classList.remove("maou-awaiting","maou-arrival","enemy-defeating","enemy-defeated","stage-arrival-pending");
  arena?.classList.add("stage-arrival-pending");
  if(isMaouStage)arena?.classList.add("maou-awaiting");

  const stageEventIds={1:"forest-intro",2:"goblin-intro",3:"wolf-intro",4:"dragon-intro",5:"maou-intro"};
  const introEvent=stageEvents.find(e=>e.id===stageEventIds[battleState.stage]&&!e.trigger);
  stageIntroStoryPending=!battleState.adminBossId&&!battleState.encounterMode&&!!(introEvent&&!eventRead[introEvent.id]);// [FIELD]
  maouIntroBgmPersistent=false;
  battleStartSnapshot=createBattleStartSnapshot();
  showScreen("battle");
  renderBattle();
  const commandBox=$("battle-commands");
  if(commandBox){commandBox.inert=false;renderActionMenu(true);commandBox.inert=true;}
  if(!battleState.adminBossId&&!battleState.hiddenBossMode&&!battleState.encounterMode){await new Promise(resolve=>playStageEvent(battleState.stage,resolve));}// [FIELD]
  stageIntroStoryPending=false;
  maouIntroBgmPersistent=false;
  if($("bgm-toggle")?.checked)startBgm();
  renderBattle();
  if(battleState.enemy?.name==="スライム"&&battleState.stage===1&&!battleState.encounterMode)pushEvent("スライムは物理攻撃が効きにくいようだ……SP攻撃を試そう！");
  const overlay=$("stage-transition");
  if(battleState.encounterMode){arena?.classList.remove("stage-arrival-pending");await wait(250);}// [FIELD] 雑魚戦はステージ名の暗転を出さない
  else if(overlay){
    const title=$("stage-transition-title");
    title.textContent=isMaouStage?"第５ステージ":`第${battleState.stage}ステージ`;
    title.dataset.text=title.textContent;
    overlay.classList.remove("playing","maou-stage","maou-clear");
    overlay.classList.toggle("maou-stage",isMaouStage);
    overlay.hidden=false;
    overlay.setAttribute("aria-hidden","false");
    void overlay.offsetWidth;
    createStageParticles(isMaouStage?"maou-stage":"stage");
    overlay.classList.add("playing");
    await wait(isMaouStage?4600:4000);
    overlay.hidden=true;
    overlay.setAttribute("aria-hidden","true");
    overlay.classList.remove("playing","maou-stage");
  }
  if(isMaouStage&&arena){
    arena.classList.remove("stage-arrival-pending","maou-awaiting");
    arena.classList.add("maou-arrival");
    await wait(1500);
    arena.classList.remove("maou-arrival");
  }else if(battleState.enemy?.name==="ドラゴン"&&arena){
    arena.classList.remove("stage-arrival-pending");
    arena.classList.add("dragon-arrival");
    await wait(1050);
    arena.classList.remove("dragon-arrival");
  }else{
    arena?.classList.remove("stage-arrival-pending");
  }
  battleState.busy=false;
  if(commandBox)commandBox.inert=false;
  // showScreen() already selected the correct track. Do not restart it here:
  // restarting the boss MP3 after the stage intro caused the audible dip.
  $("battle-support").textContent="コマンドを選ぶと説明がここに表示されます。全員の選択後、行動が順番に再生されます。";
  pushEvent(`${battleState.enemy.name}が現れた！`);
  if(battleState.enemy.name==="ドラゴン")playSe(Math.random()<.5?"assets/se/tekikoudou/ドラゴンの鳴き声1":"assets/se/tekikoudou/ドラゴンの鳴き声2");
  renderBattle();
  if(battleState.enemy.name==="ドラゴン"){
    showEnemyOmen("dragon");
    await wait(650);
  }
  if(battleState.enemy.name==="魔王"){
    pushEvent("魔王「よくぞここまで辿り着いた、人間よ。」","maou-shake");
    await wait(2100);
    pushEvent("魔王「だが、この先に待つのは絶望のみだ。」","maou-shake");
    await wait(2100);
  }
  battleStartSnapshot=createBattleStartSnapshot();
  renderActionMenu();
}
// ステージ開始中の例外で戦闘画面が永久に操作不能にならないようにする。
async function beginStage(){
  if(KotamaReleaseScope.limited&&(!KotamaReleaseScope.allowedArea(battleState.stage)||battleState.hiddenBossMode||battleState.adminBossId)){setSystemMessage(KotamaReleaseScope.message);return false;}
  try {
    await beginStageCore();
  } catch (error) {
    console.error("[Battle startup] ステージ開始処理でエラー:", error);
    battleState.busy=false;
    const arena=document.querySelector(".battle-arena");
    arena?.classList.remove("stage-arrival-pending","maou-awaiting","maou-arrival","dragon-arrival");
    const commands=$("battle-commands");
    if(commands) commands.inert=false;
    // 描画処理自体に問題がある場合でも、敵名と最低限の操作を復旧する。
    try { renderBattle(); } catch (renderError) {
      console.error("[Battle startup] 戦闘画面の描画復旧にも失敗:", renderError);
      const display=$("battle-enemy");
      if(display){
        display.querySelector(".enemy-image")?.remove();
        const placeholder=display.querySelector(".enemy-placeholder");
        if(placeholder){placeholder.hidden=false;placeholder.textContent=battleState.enemy?.name||"MONSTER";}
        const name=$("enemy-name");if(name)name.textContent=battleState.enemy?.name||"敵";
      }
      const party=$("battle-party");
      if(party)party.innerHTML=getParty().map(c=>`<article class="battle-member"><strong>${esc(c.name)}</strong><div>HP ${Math.max(0,c.hp)} / ${effectiveStats(c).maxHp}</div><div>SP ${c.sp} / ${c.maxSp}</div></article>`).join("");
    }
    try { renderActionMenu(); } catch (menuError) {
      console.error("[Battle startup] コマンド復旧にも失敗:", menuError);
      const title=$("command-title"),box=$("battle-commands");
      if(title)title.textContent="コマンドを選択してください";
      if(box){box.hidden=false;box.innerHTML='<button class="command-option" data-recovery-action="attack">攻撃</button><button class="command-option" data-recovery-action="guard">防御</button>';box.querySelector('[data-recovery-action="attack"]')?.addEventListener("click",()=>targetEnemy({type:"attack",actor:currentActor()?.id}));box.querySelector('[data-recovery-action="guard"]')?.addEventListener("click",()=>{const actor=currentActor();if(actor)commitAction({type:"guard",actor:actor.id});});}
    }
    pushLog("戦闘開始時に問題が発生したため、操作可能な状態に復旧しました。画面を確認してください。");
    setSystemMessage(`戦闘開始エラー：${error?.message||"原因不明"}。操作状態を復旧しました。`);
  }
}

function createStageParticles(mode="stage"){
  const particles=$("stage-particles");
  if(!particles)return;
  particles.replaceChildren();
  const count=mode==="maou-clear"?54:mode==="maou-stage"?52:48;
  for(let i=0;i<count;i++){
    const dot=document.createElement("i");
    if(mode==="maou-stage"){
      dot.style.setProperty("--x",`${Math.random()*100}vw`);
      dot.style.setProperty("--y",`${Math.random()*100}vh`);
      dot.style.setProperty("--delay",`${Math.random()*.7}s`);
    }else if(mode==="maou-clear"){
      dot.style.setProperty("--x","50%");
      dot.style.setProperty("--y","50%");
      dot.style.setProperty("--dx",`${(Math.random()-.5)*560}px`);
      dot.style.setProperty("--dy",`${(Math.random()-.5)*460}px`);
      dot.style.setProperty("--delay",`${Math.random()*.35}s`);
    }else{
      const titleRect=$("stage-transition-title")?.getBoundingClientRect();
      const hasTitle=!!titleRect&&titleRect.width>0&&titleRect.height>0;
      const x=hasTitle?titleRect.left+Math.random()*titleRect.width:window.innerWidth*(.2+Math.random()*.6);
      const y=hasTitle?titleRect.top+Math.random()*titleRect.height:window.innerHeight*(.35+Math.random()*.3);
      // Start at the title, then send each particle to a different point across the full viewport.
      const targetX=Math.random()*window.innerWidth;
      const targetY=Math.random()*window.innerHeight;
      dot.style.setProperty("--x",`${x}px`);
      dot.style.setProperty("--y",`${y}px`);
      dot.style.setProperty("--dx",`${targetX-x}px`);
      dot.style.setProperty("--dy",`${targetY-y}px`);
      dot.style.setProperty("--delay",`${2.35+Math.random()*.35}s`);
    }
    particles.appendChild(dot);
  }
}
async function playMaouClearAnimation(){
  const overlay=$("stage-transition");
  if(!overlay)return;
  const title=$("stage-transition-title");
  title.textContent="魔王討伐";
  title.dataset.text=title.textContent;
  overlay.classList.remove("playing","maou-stage");
  overlay.classList.add("maou-clear");
  overlay.hidden=false;
  overlay.setAttribute("aria-hidden","false");
  void overlay.offsetWidth;
  createStageParticles("maou-clear");
  overlay.classList.add("playing");
  await wait(3300);
  overlay.hidden=true;
  overlay.setAttribute("aria-hidden","true");
  overlay.classList.remove("playing","maou-clear");
}
function refreshBattleLog(){
  const currentTurn=battleState.turnCount+1;
  battleState.log=battleState.log.filter(entry=>entry.turn>=currentTurn-1&&entry.turn<=currentTurn);
  const box=$("battle-log");
  if(box){box.innerHTML=battleState.log.map(entry=>`<p>${esc(entry.message)}</p>`).join("");box.scrollTop=box.scrollHeight;}
}
function pushLog(message){
  const turn=battleState.turnCount+1;
  const last=battleState.log[battleState.log.length-1];
  if(!last||last.message!==message||last.turn!==turn)battleState.log.push({turn,message});
  refreshBattleLog();renderBattleLogDialog();
  const m=$("battle-message");if(m)m.textContent=message;
  battleEmit("log:push",{message,turn});// [EVT]
}
function renderBattleLogDialog(){const source=$("battle-log"),target=$("battle-log-dialog-content");if(source&&target){target.innerHTML=source.innerHTML;target.scrollTop=target.scrollHeight;}}
function pushEvent(message,variant=""){
  const box=$("event-log");
  if(box){const p=document.createElement("p");if(variant)p.className=`event-${variant}`;if(variant==="maou-shake"){p.innerHTML=[...message].map((ch,i)=>`<span class="maou-shake-char" style="--shake-index:${i}">${esc(ch)}</span>`).join("");}else p.textContent=message;box.replaceChildren(p);box.scrollTop=0;}
  pushLog(message);
}
function animateEnemyAttack(){const display=$("battle-enemy");if(!display)return;display.classList.remove("enemy-attacking");void display.offsetWidth;display.classList.add("enemy-attacking");setTimeout(()=>{display.querySelectorAll(".enemy-group-unit").forEach(el=>{el.classList.remove("battle-bob");void el.offsetWidth;el.classList.add("battle-bob");});},0);clearTimeout(display._enemyAttackTimer);display._enemyAttackTimer=setTimeout(()=>display.classList.remove("enemy-attacking"),battleDelayMs(700));}
function animatePartyIcon(id){const el=document.querySelector(`.battle-member[data-party-id="${id}"]`);if(!el)return;el.classList.remove("battle-bob");void el.offsetWidth;el.classList.add("battle-bob");clearTimeout(el._battleBobTimer);el._battleBobTimer=setTimeout(()=>el.classList.remove("battle-bob"),battleDelayMs(720));}
function flashPartyGuard(id){const el=document.querySelector(`.battle-member[data-party-id="${id}"]`);if(!el)return;el.classList.remove("guard-flash");void el.offsetWidth;el.classList.add("guard-flash");clearTimeout(el._guardFlashTimer);el._guardFlashTimer=setTimeout(()=>el.classList.remove("guard-flash"),battleDelayMs(520));}
function animateEnemyIcons(target){setTimeout(()=>{const enemy=battleState.enemy;let el=null;if(target?.kind==="member")el=document.querySelector(`[data-enemy-id="${target.ref?.id}"]`);else if(target?.kind==="clone")el=document.querySelector(`[data-enemy-id="${target.ref?.id}"]`);else if(enemy?.name==="オオカミ")el=document.querySelector(`[data-enemy-id="wolf-main"]`);else el=$("battle-enemy")?.querySelector(".enemy-image,.enemy-placeholder");if(!el&&enemy?.members)el=document.querySelector(".enemy-group-unit");if(!el)return;el.classList.remove("battle-bob");void el.offsetWidth;el.classList.add("battle-bob");},0);}
function showEnemyOmen(kind="generic"){
  const lines={
    generic:["何かが起こりそうな気配がする……","不穏な空気が辺りを包む……","敵の様子が変わった……","嫌な予感がする……","周囲の空気が張り詰める……","敵から異様な気配が漂う……"],
    maou:["魔王の周囲に不気味な力が集まり始めた……","魔王の気配が、さらに禍々しくなる……","魔王の魔力が大きく揺らいでいる……","魔王の周囲に、暗い気配が渦巻く……","魔王は静かに力を蓄えている……"],
    dragon:["ドラゴンの周囲に不穏な炎が渦巻いている……！"]
  };
  const list=lines[kind]||lines.generic;
  const message=list[Math.floor(Math.random()*list.length)];
  pushEvent(message,"warning");
  const display=$("battle-enemy");if(!display)return;
  const cls=kind==="maou"?"maou-ominous":kind==="dragon"?"dragon-ominous":"enemy-ominous";
  display.classList.remove("maou-ominous","enemy-ominous","dragon-ominous");void display.offsetWidth;display.classList.add(cls);
  clearTimeout(maouOmenTimer);maouOmenTimer=setTimeout(()=>display.classList.remove(cls),battleDelayMs(3200));
}
function showMaouOmen(){showEnemyOmen("maou");}
function displayEnemyNode(){return $("battle-enemy");}
function combatNumber(target,text,kind="damage"){if(kind==="heal"&&typeof target==="string"){const healed=parseInt(String(text).replace("+",""),10);if(healed>0)battleEmit("heal:applied",{targetId:target,amount:healed});}// [EVT]
const node=typeof target==="string"?document.querySelector(`[data-party-id="${target}"]`):target;if(!node||spDamageUiSuppress(node,text,kind))return;const n=document.createElement("span");n.className=`combat-number ${kind}`;n.textContent=text;node.appendChild(n);setTimeout(()=>n.remove(),battleDelayMs(1350));}
/* SP damage UI only: consume confirmed combat events, never modify combat state. */
const spDamageUi = {active:false, count:0, total:0, displayed:0, layer:null};
const spDamageUiColors = {"炎":"#ff8751","氷":"#66eaff","雷":"#c597ff","水":"#5ab7ff","風":"#8ff3c2","聖":"#ffe58b","光":"#ffe58b","闇":"#cb96ff","斬撃":"#f9e6cb","突":"#f7d6a5","壊":"#ffc980","打撃":"#ffc980"};
function spDamageUiReset(remove=false){
  spDamageUi.active=false;spDamageUi.count=0;spDamageUi.total=0;spDamageUi.displayed=0;
  if(remove&&spDamageUi.layer){spDamageUi.layer.remove();spDamageUi.layer=null;}
}
function spDamageUiStart(info){
  spDamageUiReset();
  spDamageUi.active=info?.side==="party"&&["sp","magic"].includes(info.kind);
}
function spDamageUiElement(d){
  if(d.element||d.action?.element)return d.element||d.action.element;
  const actor=getCharacter(d.action?.actorId);
  const skill=actor&&getCharacterSkills(actor).find(s=>s.id===d.action?.skillId);
  if(skill?.xj?.element)return skill.xj.element;
  if(actor&&(skill?.xj?.kind==="phys"||["charge","multiSlash","pierce","burst-blade"].includes(skill?.type)))return getWeaponPhysicalElement(actor);
  return null;
}
function spDamageUiSuppress(node,text,kind){
  const host=displayEnemyNode();
  return !!(spDamageUi.active&&spDamageUi.displayed&&kind==="damage"&&/^-\d+$/.test(String(text))&&host&&node&&(node===host||host.contains(node)));
}
function spDamageUiHost(){
  const host=displayEnemyNode();
  if(!host)return null;
  if(!spDamageUi.layer||spDamageUi.layer.parentElement!==host){
    const layer=document.createElement("div");layer.className="sp-damage-rain";layer.setAttribute("aria-hidden","true");
    host.appendChild(layer);spDamageUi.layer=layer;
  }
  return spDamageUi.layer;
}
function spDamageUiRecord(d){
  if(!spDamageUi.active||d?.side!=="enemy"||d.action?.side!=="party"||
    !["sp","magic"].includes(d.action?.kind)||d.statusDamage||!(d.amount>0)||!Number.isFinite(d.amount))return;
  const layer=spDamageUiHost(),host=displayEnemyNode();
  if(!layer||!host)return;
  const target=[...host.querySelectorAll("[data-enemy-id]")].find(n=>n.dataset.enemyId===String(d.targetId))||
    (d.targetId==="enemy"?host.querySelector('[data-enemy-id="wolf-main"]'):null)||
    host.querySelector(".enemy-image,.enemy-placeholder")||host;
  const a=host.getBoundingClientRect(),b=target.getBoundingClientRect();
  const x=a.width?100*(b.left+b.width*.5-a.left)/a.width:50;
  const y=a.height?100*(b.top+b.height*.40-a.top)/a.height:45;
  spDamageUi.count++;spDamageUi.total+=d.amount;
  const slots=[[-10,-10],[7,-18],[-22,4],[20,1],[0,12],[-6,-25],[15,14],[-18,-18],[25,-12],[-26,14],[9,-3],[-5,20]];
  const [dx,dy]=slots[(spDamageUi.count-1)%slots.length];
  const crit=d.critical===true||d.crit===true;
  const special=crit||d.damageKind==="reaction"||d.damageKind==="follow-up";
  const label=crit?"CRITICAL!":d.damageKind==="reaction"?"ELEMENTAL CHAIN!":d.damageKind==="follow-up"?"FOLLOW-UP!":"";
  const n=document.createElement("span");n.className="sp-damage-hit"+(special?" sp-damage-special":"");
  n.style.setProperty("--sp-hit-color",spDamageUiColors[spDamageUiElement(d)]||"#62eaff");
  n.style.setProperty("--sp-drift",((spDamageUi.count%3)-1)*11+"px");
  n.style.left=Math.max(18,Math.min(82,x+dx))+"%";n.style.top=Math.max(20,Math.min(76,y+dy))+"%";
  if(label){const tag=document.createElement("small");tag.textContent=label;n.appendChild(tag);}
  const number=document.createElement("b");number.textContent=d.amount.toLocaleString("ja-JP")+(crit?"!!":"");n.appendChild(number);
  const existing=layer.querySelectorAll(".sp-damage-hit");
  if(existing.length>=24)existing[0].remove();
  layer.appendChild(n);spDamageUi.displayed++;
  setTimeout(()=>n.remove(),1550);
  let total=layer.querySelector(".sp-damage-total");
  if(!total){
    total=document.createElement("div");total.className="sp-damage-total";
    for(const cls of ["sp-damage-total-title","sp-damage-total-value","sp-damage-total-hits"]){
      const el=document.createElement("span");el.className=cls;total.appendChild(el);
    }
    total.firstElementChild.textContent="SP BURST";layer.appendChild(total);
  }
  total.children[1].textContent=spDamageUi.total.toLocaleString("ja-JP");
  total.children[2].textContent=spDamageUi.count+" HIT";
  clearTimeout(total._spUiTimer);total._spUiTimer=setTimeout(()=>total.remove(),2200);
}
document.addEventListener("battle:action:start",e=>spDamageUiStart(e.detail));
document.addEventListener("battle:damage:applied",e=>spDamageUiRecord(e.detail));
document.addEventListener("battle:action:end",()=>spDamageUiReset());
document.addEventListener("battle:start",()=>spDamageUiReset(true));
document.addEventListener("battle:end",e=>spDamageUiReset(e.detail?.result!=="win"));
/* End SP damage UI only. */

function flashEnemyDamage(target=null){
  const damaged=target||$("battle-enemy")?.querySelector(".enemy-image,.enemy-placeholder,.enemy-group-unit");
  if(!damaged)return;
  clearTimeout(damaged._damageFlashTimer);damaged.classList.remove("damage-flash");void damaged.offsetWidth;damaged.classList.add("damage-flash");
  damaged._damageFlashTimer=setTimeout(()=>damaged.classList.remove("damage-flash"),battleDelayMs(420));
}
async function applyPartyDamageAnimated(character,damage,options={}){
  let requested=Math.max(0,Math.floor(Number(damage)||0));
  if(!character||requested<=0||character.hp<=0)return 0;
  if(battleState.fullGuardActive&&character.id!=="knight"&&!options.bypassMitigation&&!options.statusDamage){
    const knight=getCharacter("knight");
    if(knight&&knight.hp>0){
      const originalStats=effectiveStats(character),knightStats=effectiveStats(knight);
      if(options.normalAttack){const priorGuard=battleState.guarding[character.id]||0;const unguarded=priorGuard<1?requested/(1-priorGuard):requested;const raw=unguarded+originalStats.defense;requested=calcPhysical(raw,knightStats.defense);}
      else if(options.element||options.magic||options.spAttack){const priorGuard=battleState.guarding[character.id]?0.5:0;const unguarded=priorGuard<1?requested/(1-priorGuard):requested;const raw=unguarded+originalStats.spDefense;requested=calcSp(raw,knightStats.spDefense);}
      requested=Math.floor(requested*(1-(battleState._fullGuardReduction||.4)));
      character=knight;
    }
  }
  if(!options.sureHit&&Math.random()<Math.min(.95, partyEvasionRate(character)*extEvasionMul(character) + (battleState._gunnerFlashTurns > 0 ? .25 : 0))){// [EXT] 脚封じ中は回避できない
    pushEvent(`${character.name}は攻撃を回避した！`);
    extEmitDamage(character.id,"party",0,{hpAfter:character.hp,ko:false,missed:true});// [EVT]
    renderBattle();
    return 0;
  }
  if(!options.bypassMitigation){
    if(battleState.guarding[character.id])requested=Math.floor(requested*(1-treeBonus(character.id,"guard")));
    if(battleState.tauntTarget===character.id)requested=Math.floor(requested*(1-treeBonus(character.id,"taunt")));
    if(options.normalAttack&&character.id==="knight")requested=Math.floor(requested*BATTLE_RULES.passives.knight.normalDamageTaken);
    if(options.element)requested=Math.floor(requested*(1-partyElementalDamageReduction(character,options.element)));
    if(battleState.magicGuardActive&&!options.statusDamage&&(options.magic||options.element||options.spAttack))requested=Math.floor(requested*(1-(battleState._magicGuardRate||.5)));
    requested=Math.floor(requested*(1-partyDamageReduction(character)));
  }
  requested=Math.floor(requested*extDefenselessMul(character,options));// [EXT] チャージ中は無防備
  if(requested<=0)return 0;
  const previousHp=character.hp, amount=Math.min(character.hp,requested);
  if(!battleState.guarding[character.id])playSe("assets/se/senntou/ダメージ");
  animatePartyIcon(character.id);
  character._hpBeforeDamage=previousHp;
  clearTimeout(character._hpPreviewTimer);
  character.hp=Math.max(0,character.hp-amount);
  if(previousHp>0&&character.hp<=0){if(character.id==="mage")mageCompressionStacks.mage=0;battleState.koCount=(battleState.koCount||0)+1;battleState.unionGauges[character.id]=0;pushEvent(`${character.name}は戦闘不能になった！ ユニオンゲージが0に戻った。`,"warning");}
  renderBattle();
  character._hpPreviewTimer=setTimeout(()=>{delete character._hpBeforeDamage;renderBattle();},battleDelayMs(720));
  const card=document.querySelector(`.battle-member[data-party-id="${character.id}"]`);
  if(card){clearTimeout(card._damageFlashTimer);card.classList.remove("damage-flash");void card.offsetWidth;card.classList.add("damage-flash");card._damageFlashTimer=setTimeout(()=>card.classList.remove("damage-flash"),battleDelayMs(300));}
  combatNumber(character.id,`-${amount}`,"damage");
  extEmitDamage(character.id,"party",amount,{hpAfter:character.hp,ko:character.hp<=0,element:options.element||null,magic:!!(options.magic||options.element||options.spAttack),statusDamage:!!options.statusDamage});// [EVT]
  await wait(720);
  return amount;
}
function battleDelayMs(ms){return Math.max(0,Math.round(ms/(battleSpeed===2?2:1)));}
function wait(ms){return new Promise(resolve=>setTimeout(resolve,battleDelayMs(ms)));}
function syncBattleSpeedUI(){const b=$("skip-button");if(b){b.textContent=battleSpeed===2?"戦闘速度：2.0x":"戦闘速度：1.0x";b.setAttribute("aria-pressed",String(battleSpeed===2));}document.body?.classList.toggle("battle-speed-fast",battleSpeed===2);}
function calcDamage(attack,defense,guarding=false){
  const atk=Math.max(0,Math.floor(Number(attack)||0));
  const def=Math.max(0,Math.floor(Number(defense)||0));
  const raw=atk-def;
  if(guarding||atk<=0)return raw>0?raw:0;
  return Math.max(Math.floor(atk*.1),raw,1);
}
function calcPhysical(attack,defense,guarding=false){return calcDamage(attack,defense,guarding);}
function beginEnemyDamagePreview(enemy){if(!enemy)return;enemy._hpBeforeDamage=enemy.hp;clearTimeout(enemy._hpPreviewTimer);enemy._hpPreviewTimer=setTimeout(()=>{delete enemy._hpBeforeDamage;renderBattle();},battleDelayMs(720));}
function calcEnemyPhysicalDamage(enemy,attack){
  const target=enemy?.members?.find(m=>m.hp>0)||enemy;
  const base=calcPhysical(attack,target.defense);
  if(battleState.tutorialMode&&enemy?.name==="スライムa")return Math.max(1,Math.floor(base*.03));
  if(target.name!=="スライム"&&!target.slimeLike&&!enemy?.slimeLike)return base;
  return base>0?Math.max(Math.floor(attack*.1),Math.floor(base*(target.physicalDamageRate??enemy.physicalDamageRate??.18)),1):0;
}
function enemyHpTotal(enemy){if(!enemy)return 0;if(enemy.members)return enemy.members.reduce((n,m)=>n+Math.max(0,m.hp),0);return Math.max(0,enemy.hp);}
// 乱れ斬り用：現在生存している「個体」を列挙する。集団敵は個体ごと、
// オオカミ戦では本体と幻影を別々の対象として扱う。
function livingEnemyTargets(enemy){
  if(!enemy)return [];
  if(enemy.members)return enemy.members.filter(m=>m.hp>0).map(member=>({kind:"member",ref:member}));
  const targets=[];
  if(enemy.hp>0)targets.push({kind:"main",ref:enemy});
  if(enemy.name==="オオカミ")(battleState.wolfClones||[]).filter(c=>c.hp>0).forEach(clone=>targets.push({kind:"clone",ref:clone}));
  return targets;
}
// 武士「研ぎ澄ます刃」：同じ個体への連続命中で次の一撃が強くなる。
function samuraiFocusDamage(target, amount) {
  if (!battleState?.actingIds?.includes("samurai") || battleState._statusTick || amount <= 0) return amount;
  const key = String(target?.ref?.id ?? (target?.kind === "main" ? "main" : "enemy"));
  const focus = battleState._samuraiFocus || (battleState._samuraiFocus = { target: null, hits: 0 });
  if (focus.target !== key) { focus.target = key; focus.hits = 0; }
  return Math.floor(amount * (1 + Math.min(20, focus.hits) * .05));
}
function samuraiFocusHit(target, dealt) {
  if (!battleState?.actingIds?.includes("samurai") || battleState._statusTick || dealt <= 0) return;
  const key = String(target?.ref?.id ?? (target?.kind === "main" ? "main" : "enemy"));
  const focus = battleState._samuraiFocus || (battleState._samuraiFocus = { target: key, hits: 0 });
  if (focus.target !== key) { focus.target = key; focus.hits = 0; }
  focus.hits = Math.min(20, focus.hits + 1);
}
function applyDamageToEnemyTarget(enemy,target,amount){
  if(!target||!target.ref)return 0;
  if(window.kotamaAdminBattleSettings?.oneHitKill){const unit=target.ref,dealt=Math.max(0,Number(unit.hp)||0);unit.hp=0;if(target.kind==="member"&&enemy?.members)enemy.hp=enemy.members.reduce((n,m)=>n+Math.max(0,m.hp),0);else if(target.kind==="main"&&enemy)enemy.hp=0;extEmitDamage(unit.id||"enemy","enemy",dealt,{hpAfter:0,ko:true});return dealt;}
  amount=samuraiFocusDamage(target,amount);
  amount=extEnemyDamageTakenMul(enemy,target,amount);// [EXT] 睡眠中は被ダメージ増
  const value=Math.max(0,Math.floor(amount));
  if(target.kind==="clone")animateEnemyIcons(target);
  if(target.kind==="main"){const dealt=applyDamageToEnemy(enemy,value);samuraiFocusHit(target,dealt);return dealt;}
  if(target.kind==="clone"){
    const clone=target.ref;const dealt=Math.min(clone.hp,value);clone.hp=Math.max(0,clone.hp-dealt);samuraiFocusHit(target,dealt);extEmitDamage(clone.id,"enemy",dealt,{hpAfter:clone.hp,ko:clone.hp<=0});// [EVT]
    
    if(dealt>0)flashEnemyDamage(document.querySelector(`[data-enemy-id="${clone.id}"]`));
    if(clone.hp<=0)pushEvent("オオカミの偽物は霧となって消えた……！");
    return dealt;
  }
  const unit=target.ref;
  if(target.kind==="member"){
    animateEnemyIcons(target);
    const dealt=Math.min(unit.hp,value);unit.hp=Math.max(0,unit.hp-dealt);samuraiFocusHit(target,dealt);extEmitDamage(unit.id,"enemy",dealt,{hpAfter:unit.hp,ko:unit.hp<=0});// [EVT]
    if(dealt>0)flashEnemyDamage(document.querySelector(`[data-enemy-id="${unit.id}"]`));
    enemy.hp=enemy.members.reduce((n,m)=>n+Math.max(0,m.hp),0);
    return dealt;
  }
  return 0;
}
function applyDamageToEnemy(enemy,amount){
  if(window.kotamaAdminBattleSettings?.oneHitKill&&enemy){const unit=enemy.members?.find(m=>m.hp>0);if(unit){const dealt=unit.hp;unit.hp=0;enemy.hp=enemy.members.reduce((n,m)=>n+Math.max(0,m.hp),0);extEmitDamage(unit.id,"enemy",dealt,{hpAfter:0,ko:true});return dealt;}const dealt=enemy.hp;enemy.hp=0;extEmitDamage("enemy","enemy",dealt,{hpAfter:0,ko:true});return dealt;}
  amount=extEnemyDamageTakenMul(enemy,null,amount);// [EXT] 睡眠中は被ダメージ増
  const unit=enemy&&enemy.members?enemy.members.find(m=>m.hp>0)||null:null;// [EVT] ダメージを受ける個体（倒れる前に確定しておく）
  const dealt=applyDamageToEnemyCore(enemy,amount);
  if(enemy&&amount>0)extEmitDamage(unit?unit.id:"enemy","enemy",dealt,{hpAfter:unit?unit.hp:enemy.hp,ko:unit?unit.hp<=0:enemy.hp<=0});// [EVT]
  return dealt;
}
function applyDamageToEnemyCore(enemy,amount){
  if(!enemy||amount<=0)return 0;
  animateEnemyIcons({kind:"main"});
  if(enemy.members){const target=enemy.members.find(m=>m.hp>0);if(!target)return 0;const dealt=Math.min(target.hp,Math.max(0,Math.floor(amount)));target.hp-=dealt;if(dealt>0)flashEnemyDamage(document.querySelector(`[data-enemy-id="${target.id}"]`));enemy.hp=enemy.members.reduce((n,m)=>n+Math.max(0,m.hp),0);return dealt;}
  lastEnemyAttackMissed=false;
  if(enemy.name==="オオカミ"&&enemy.hp>0&&enemy.hp<=enemy.maxHp*.5&&!battleState.wolfHalfHpEvasionUsed){battleState.wolfHalfHpEvasionUsed=true;lastEnemyAttackMissed=true;combatNumber(displayEnemyNode(),"MISS","miss");pushEvent("オオカミは危機を察知し、攻撃を回避した！");return 0;}
  if(enemy.name==="オオカミ"&&battleState.wolfEvasionTurns>0&&Math.random()<.30){lastEnemyAttackMissed=true;combatNumber(displayEnemyNode(),"MISS","miss");return 0;}
  // 本体への攻撃は本体に適用する。幻影を狙った攻撃だけが幻影HPを減らす。
  const breakMultiplier=enemy._brokenTurns>0?1.2:1;const dealt=Math.min(enemy.hp,Math.max(0,Math.floor(amount*breakMultiplier)));enemy.hp=Math.max(0,enemy.hp-dealt);if(enemy.name==="オオカミ"&&enemy.hp<=0){battleState.wolfClones=[];battleState.wolfDisplayOrder=[];battleState.wolfCloneTurns=0;}return dealt;
}
function calcSp(spAttack,spDefense,guarding=false){return calcDamage(spAttack,spDefense,guarding);}
// 魔術師の初期三属性魔法は、属性相性以外の基礎威力を完全に共通化する。
function calcMageElementalSpellDamage(actor,enemy,element){let raw=calcSp(effectiveSpAttackPower(actor),Number.isFinite(enemy.spDefense)?enemy.spDefense:Math.floor(enemy.defense/2));raw=Math.floor(raw*BATTLE_RULES.passives.mage.spDamage);raw=Math.floor(raw*(1+treeBonus(actor.id,"sp")));raw=Math.floor(raw*(1+treeBonus(actor.id,"element")));return applyElementalDamage(enemy,raw,element);}
function effectiveSpDefense(c){const s=effectiveStats(c);return s.spDefense;}
function currentActor(){return getCharacter(battleState.turnOrder[battleState.currentActorIndex]);}
function isActionIncapacitated(c){return !!c&&((c._actionDisabledTurns||0)>0||(c._stunTurns||0)>0||(c.actionDisabledTurns||0)>0||(c.stunTurns||0)>0||c._stunned||c.stunned||c.actionDisabled);}
function consumeIncapacitatedTurn(c){if(!c)return;const remaining=Math.max(0,(c._actionDisabledTurns||c._stunTurns||c.actionDisabledTurns||c.stunTurns||1)-1);if("_actionDisabledTurns" in c||"_stunTurns" in c){c._actionDisabledTurns=remaining;c._stunTurns=remaining;}else if("actionDisabledTurns" in c||"stunTurns" in c){c.actionDisabledTurns=remaining;c.stunTurns=remaining;}if(remaining===0){c._stunned=false;c.stunned=false;c.actionDisabled=false;}if(c.id==="mage")mageCompressionStacks.mage=0;pushLog(`${c.name}は拘束されて行動できなかった！${remaining>0?` 残り${remaining}ターン。`:""}`);renderBattle();}
function livingParty(){return getParty().filter(c=>c.hp>0);}
function chargeGauge(c,n=1){const u=unionSkills[c.id];if(u)battleState.unionGauges[c.id]=Math.min(u.requiredHits,(battleState.unionGauges[c.id]||0)+n);}
function partyDamageReduction(character){const items=uniqueEquippedItems(character);return Math.min(.5,items.reduce((n,i)=>n+(i.damageReduction||0),0)+(character.hp<=effectiveStats(character).maxHp*.3?items.reduce((n,i)=>n+(i.lowHpReduction||0),0):0));}
function partyEvasionRate(character){return Math.min(.5,uniqueEquippedItems(character).reduce((n,i)=>n+(i.evasionRate||0),0));}
function partyElementalDamageReduction(character,element){const values=uniqueEquippedItems(character).map(item=>{if(item.elementResistances?.includes(element))return Number(item.elementDamageReduction)||0;if(element==="炎")return Number(item.fireDamageReduction)||0;return 0;});return Math.min(.5,values.reduce((a,b)=>a+b,0));}
function getWeaponPhysicalElement(character){
  if(!character)return "無属性";
  if(character._princessEnchant?.turns > 0)return character._princessEnchant.element;
  const slots=equipment[character.id]||{};
  const weaponId=slots.weapon||slots.katana1||slots.katana2;
  const weapon=itemById(weaponId);
  return weapon?.physicalElement||"無属性";
}
function enemyElementMultiplier(enemy,element){if(!element||element==="無属性")return 1;if(enemy?.immunities?.includes(element))return BATTLE_RULES.elements.immune;if(enemy?.weaknesses?.includes(element))return BATTLE_RULES.elements.weak;if(enemy?.physicalResistances?.includes(element))return BATTLE_RULES.elements.resist;if(enemy?.resistances?.includes(element))return BATTLE_RULES.elements.resist;return 1;}
function applyElementalDamage(enemy,damage,element){const mult=enemyElementMultiplier(enemy,element);const value=Math.max(0,Math.floor(damage*mult));if(mult>1)pushLog("弱点！");else if(mult<1)pushLog("耐性！");return value;}
function applyWeaponAttributeDamage(enemy,damage,character){return applyElementalDamage(enemy,damage,getWeaponPhysicalElement(character));}
function addBreakDamage(enemy,kind="normal",element="無属性",actor=null){
  if(!enemy||!enemy._breakMax||enemy.hp<=0)return 0;
  const mult=enemyElementMultiplier(enemy,element);
  const base=BATTLE_RULES.break[kind]||BATTLE_RULES.break.normal;
  const accessoryBonus=actor?uniqueEquippedItems(actor).reduce((n,item)=>n+(item.breakRate||0),0):0;
  const elemental=mult>1?BATTLE_RULES.break.weak:mult<1?BATTLE_RULES.break.resist:1;
  const amount=Math.floor(base*elemental*(1+accessoryBonus+treeBonus(actor?.id,"break"))*(enemy._breakDamageTakenMultiplier||1));
  enemy._breakCurrent=Math.max(0,(enemy._breakCurrent??enemy._breakMax)-amount);
  if(enemy._breakCurrent<=0&&!enemy._brokenTurns){enemy._brokenTurns=1;pushEvent("BREAK！ 敵の体勢を崩した！","warning");sound("guard",true);}
  return amount;
}
function checkBossTransformation(enemy){if(!enemy||!(["ドラゴン","魔王"].includes(enemy.name))||enemy._transformed||enemy.hp>enemy.maxHp*.5)return;enemy._transformed=true;if(enemy.name==="ドラゴン"){enemy.attack=Math.floor(enemy.attack*1.2);enemy.spAttack=Math.floor((enemy.spAttack||0)*1.2);enemy._breakDamageTakenMultiplier=.8;enemy._burnChance=.4;enemy._form="awakened";pushEvent("ドラゴンは怒りに燃え、真の力を解放した！","warning");}else{enemy.attack=Math.floor(enemy.attack*1.25);enemy.spAttack=Math.floor((enemy.spAttack||0)*1.25);enemy.defense=Math.floor(enemy.defense*1.2);enemy._breakDamageTakenMultiplier=.8;enemy._form="awakened";pushEvent("魔王は第二形態へと変貌した！","warning");}const display=$("battle-enemy");display?.classList.add("boss-transformed");setTimeout(()=>display?.classList.remove("boss-transformed"),battleDelayMs(1500));}
function displayBreakTrack(){const track=document.getElementById("enemy-break-track");return track;}
function renderBattle(){const e=battleState.enemy;if(!e)return;$("turn-counter").textContent=`第${battleState.turnCount+1}ターン　${battleState.busy?"行動処理中":"行動選択"}`;$("enemy-name").textContent=e.name+(e.imageProvisional?"（仮画像）":"");$("enemy-hp-text").textContent="";$("enemy-hp-text").setAttribute("aria-hidden","true");const enemyCurrentPct=enemyHpTotal(e)/e.maxHp*100;
  const enemyBar=$("enemy-hp-bar");enemyBar.style.width=`${enemyCurrentPct}%`;
  enemyBar.parentElement.setAttribute("role","meter");
  enemyBar.parentElement.setAttribute("aria-label",`${e.name}のHP`);
  enemyBar.parentElement.setAttribute("aria-valuemin","0");
  enemyBar.parentElement.setAttribute("aria-valuemax","100");
  enemyBar.parentElement.setAttribute("aria-valuenow",String(Math.round(Math.max(0,Math.min(100,enemyCurrentPct)))));
  const breakMax=e._breakMax||0;let breakTrack=displayBreakTrack();breakTrack?.classList.toggle("maou-break-track",e.name==="魔王");if(breakMax){breakTrack.hidden=false;breakTrack.querySelector("i").style.width=`${Math.max(0,e._breakCurrent??breakMax)/breakMax*100}%`;breakTrack.querySelector("span").textContent=e._brokenTurns>0?"BREAK！":`BREAK ${Math.max(0,e._breakCurrent??breakMax)} / ${breakMax}`;}else if(breakTrack)breakTrack.hidden=true;
  let enemyTrack=enemyBar.parentElement;let enemyLoss=enemyTrack.querySelector(".hp-loss-preview");if(!enemyLoss){enemyLoss=document.createElement("div");enemyLoss.className="hp-loss-preview";enemyTrack.appendChild(enemyLoss);}const enemyBefore=Number(e._hpBeforeDamage);if(Number.isFinite(enemyBefore)&&enemyBefore>e.hp){enemyLoss.style.left=`${Math.max(0,e.hp)/e.maxHp*100}%`;enemyLoss.style.width=`${(Math.min(e.maxHp,enemyBefore)-Math.max(0,e.hp))/e.maxHp*100}%`;enemyLoss.hidden=false;}else enemyLoss.hidden=true;
  const display=$("battle-enemy"),placeholder=display.querySelector(".enemy-placeholder");display.dataset.variant=e.variantId||"";
  const liveWolfClones=(battleState.wolfClones||[]).filter(c=>c.hp>0);const splitWolf=e.name==="オオカミ"&&liveWolfClones.length>0;
  display.classList.toggle("enemy-individual-hp",!!e.members||splitWolf);
  let img=display.querySelector(".enemy-image");
  if(e.members){
    img?.remove();placeholder.hidden=true;
    let group=display.querySelector(".enemy-group");if(!group){group=document.createElement("div");group.className="enemy-group";display.prepend(group);}
    extRenderEnemyGroup(group,e.members.map(m=>m.hp>0?`<div class="enemy-group-unit" data-enemy-id="${esc(m.id)}"><img src="${esc(extEnemyBattleImage(m))}" ${extEnemyMotion(m)?`data-enemy-idle="${esc(extEnemyMotion(m).idle)}" data-enemy-fallback="${esc(m.image)}"`:""} alt="${esc(m.name||"ゴブリン")}"><span>${esc(m.displayName||m.name||m.id.replace("goblin-","ゴブリン "))}</span><div class="enemy-unit-hp"><i style="width:${Math.max(0,m.hp)/m.maxHp*100}%"></i></div><div class="enemy-unit-status">${extEnemyStatusBadges(m).join("")}</div><small>${Math.max(0,m.hp)} / ${m.maxHp}</small></div>`:"").join(""));
  }else{
    display.querySelector(".enemy-group")?.remove();
    const battleImage=extEnemyBattleImage(e);
    if(battleImage){
      if(!img||img.dataset.enemyImage!==battleImage){img?.remove();img=document.createElement("img");img.className="enemy-image";img.dataset.enemyImage=battleImage;img.src=battleImage;img.alt=e.name;img.onerror=()=>{if(battleImage!==e.image&&extEnemyMotionFallback(img,e.image))return;img.remove();if(placeholder){placeholder.hidden=false;placeholder.textContent=({slime:"SLIME",goblin:"GOBLIN",wolf:"WOLF",dragon:"DRAGON",maou:"MAOU"})[e.sprite]||"MONSTER";};};display.prepend(img);}else img.alt=e.name;
      if(placeholder)placeholder.hidden=true;
    }else{img?.remove();if(placeholder){placeholder.hidden=false;placeholder.textContent=({slime:"SLIME",goblin:"GOBLIN",wolf:"WOLF",dragon:"DRAGON",maou:"MAOU"})[e.sprite]||"MONSTER";}}
    display.classList.remove("wolf-split");
    document.querySelector(".wolf-clone-panel")?.remove();
    if(e.name==="オオカミ"&&liveWolfClones.length>0){
      img?.remove();
      let group=display.querySelector(".enemy-group");if(!group){group=document.createElement("div");group.className="enemy-group wolf-enemy-group";display.prepend(group);}
      const wolfBuffs=battleState.wolfEvasionTurns>0?`<span class="enemy-unit-buff">警鐘・回避上昇 ${battleState.wolfEvasionTurns}T</span>`:"";
      const realUnit=`<div class="enemy-group-unit wolf-unit" data-enemy-id="wolf-main"><img src="${esc(e.image||"")}" alt="オオカミ"><span>オオカミ</span><div class="enemy-unit-hp"><i style="width:${Math.max(0,e.hp)/e.maxHp*100}%"></i></div><div class="enemy-unit-status">${extEnemyStatusBadges(e,true).join("")}</div><div class="enemy-unit-buffs">${wolfBuffs}</div></div>`;
      const fakeUnits=liveWolfClones.map(c=>`<div class="enemy-group-unit wolf-unit" data-enemy-id="${esc(c.id)}"><img src="${esc(e.image||"")}" alt="オオカミ"><span>オオカミ</span><div class="enemy-unit-hp"><i style="width:${Math.max(0,c.hp)/c.maxHp*100}%"></i></div><div class="enemy-unit-status">${extEnemyStatusBadges(c).join("")}</div><div class="enemy-unit-buffs">${wolfBuffs}</div></div>`);
      // 表示順だけ毎回の分身時にランダム化。本物のHPは本体、偽物は個別HPで管理。
      const unitMarkup={"wolf-main":realUnit,...Object.fromEntries(liveWolfClones.map((c,i)=>[c.id,fakeUnits[i]]))};
      group.innerHTML=(battleState.wolfDisplayOrder?.length?battleState.wolfDisplayOrder:["wolf-main",...liveWolfClones.map(c=>c.id)]).filter(id=>unitMarkup[id]).map(id=>unitMarkup[id]).join("");
    }
  }
  const statusHost=display.querySelector(".enemy-status-list")||document.createElement("div");statusHost.className="enemy-status-list";
  const enemyStatuses=splitWolf?[]:extEnemyStatusBadges(e);
  statusHost.innerHTML=enemyStatuses.join("");
  const hpTrack=display.querySelector(".hp-track");if(hpTrack&&statusHost.parentElement!==display)display.insertBefore(statusHost,hpTrack);
  statusHost.hidden=enemyStatuses.length===0;
  $("battle-party").innerHTML=getParty().map(c=>{const u=unionSkills[c.id],g=battleState.unionGauges[c.id]||0,ready=!!u&&g>=u.requiredHits,active=c.id===currentActor()?.id,incapacitated=isActionIncapacitated(c);return `<article class="battle-member ${active&&!battleState.busy?"active-turn":""} ${(battleState.actingIds||[]).includes(c.id)?"acting-turn":""} ${incapacitated&&c.hp>0?"action-incapacitated":""}${c.hp<=0?"dead":""} ${ready?"union-ready":""}" data-party-id="${c.id}"><div class="battle-portrait ${c.id==="healer"?"healer-portrait":c.id==="mage"?"mage-portrait":""}">${extBattlePortrait(c)}</div><div class="member-head"><strong>${typeof levelBadge==="function"?levelBadge(c):""}${esc(c.name)}${extStatusBadges(c)}${extJobBadges(c)}${(c._stunTurns||c._actionDisabledTurns||c.stunTurns||c.actionDisabledTurns||0)>0?' <span class="status-chip status-stun" title="行動不能：残り'+(c._actionDisabledTurns||c._stunTurns||c.actionDisabledTurns||c.stunTurns)+'ターン">⛓ 行動不能 '+(c._actionDisabledTurns||c._stunTurns||c.actionDisabledTurns||c.stunTurns)+'T</span>':""}${battleState.guarding[c.id]?' <span class="status-chip status-guard" title="現在ターン防御中">🛡 防御</span>':""}${battleState.tauntTarget===c.id?' <span class="status-chip status-taunt" title="挑発対象">⚑ 挑発</span>':""}</strong>${(()=>{const st=battleMemberActionStatus(c);return `<span class="member-action-label member-action-${st.kind}" title="${esc(st.text)}">${esc(st.text)}</span>`;})()}</div><div class="battle-gauge-label"><span>HP</span><strong>${Math.max(0,c.hp)} / ${effectiveStats(c).maxHp}</strong></div><div class="hp-track"><div class="hp-fill" style="width:${Math.max(0,c.hp)/effectiveStats(c).maxHp*100}%"></div><div class="hp-loss-preview" style="left:${Math.max(0,c.hp)/effectiveStats(c).maxHp*100}%;width:${Number.isFinite(c._hpBeforeDamage)&&c._hpBeforeDamage>c.hp?(Math.min(effectiveStats(c).maxHp,c._hpBeforeDamage)-Math.max(0,c.hp))/effectiveStats(c).maxHp*100:0}%" ${Number.isFinite(c._hpBeforeDamage)&&c._hpBeforeDamage>c.hp?"":"hidden"}></div></div><div class="battle-gauge-label sp-gauge-label"><span>SP</span><strong>${c.sp} / ${c.maxSp}</strong></div><div class="sp-track"><div class="sp-fill" style="width:${c.sp/c.maxSp*100}%"></div></div><div class="union-mini">UNION ${g}/${u?.requiredHits||0}<div class="union-track"><i style="width:${u?g/u.requiredHits*100:0}%"></i></div></div></article>`;}).join("");renderEnemyAnalysis();renderImperialStatus();window.renderAdminBattleLive?.();extEmitStateChanges();/* [EVT] */}
function renderActionMenu(forceRender=false){if(battleState.busy&&!forceRender)return;let skipped=0;while(currentActor()&&currentActor().hp>0&&(isActionIncapacitated(currentActor())||extIsChargeLocked(currentActor()))){const blocked=currentActor();if(isActionIncapacitated(blocked)){extCancelCharge(blocked);consumeIncapacitatedTurn(blocked);}battleState.currentActorIndex++;skipped++;}if(skipped)renderBattle();if(skipped&&battleState.currentActorIndex>=battleState.turnOrder.length){battleState.busy=true;renderBattle();executeTurn();return;}setCommandDescription("攻撃：敵に通常攻撃を行います。敵の防御力によってダメージが変化します。SPスキル：SPを消費して、敵の防御を貫通する攻撃などを行います。防御：敵の攻撃に備えて受けるダメージを軽減します。");const actor=currentActor(),box=$("battle-commands");if(!actor){executeTurn();return;}const uReady=unionSkills[actor.id]&&(battleState.unionGauges[actor.id]||0)>=unionSkills[actor.id].requiredHits;const chimeKey=`${battleState.stage}:${battleState.turnCount}:${actor.id}`;if(uReady&&readyChimeKey!==chimeKey){readyChimeKey=chimeKey;playReadyChime();}$("command-title").textContent=`${actor.name}　どうする？`;box.hidden=false;battleState.menuMode="main";box.innerHTML=`<button class="command-option" data-action="attack" data-description="敵に通常攻撃を行います。敵の防御力によってダメージが変化します。">攻撃</button><button class="command-option" data-action="skill" data-description="SPを消費して強力なスキルを使用します。スキルごとに効果や属性が異なります。${unavailableNote(isSkillRestricted(actor)?SKILL_RESTRICTED_REASON:"")}"${unavailableAttrs(isSkillRestricted(actor)?SKILL_RESTRICTED_REASON:"")}>SPスキル${isSkillRestricted(actor)?"（装備適性なし）":""}</button><button class="command-option" data-action="guard" data-description="このターンに受けるダメージを軽減します。防御中はユニオンゲージが増加しません。">防御</button><button class="command-option" data-action="item" data-description="所持している道具を使用します。回復薬などで味方を支援できます。">道具</button><div class="union-panel"><div class="window-title">ユニオンスキル</div><div class="union-list">${unionOption(actor)}</div></div>${battleState.currentActorIndex>0?'<button class="command-option back-option" data-action="back">前のキャラへ戻る</button>':''}`;
  box.querySelectorAll("[data-description]").forEach(b=>b.addEventListener("focus",()=>setCommandDescription(b.dataset.description)));box.querySelectorAll("[data-description]").forEach(b=>b.addEventListener("pointerenter",()=>setCommandDescription(b.dataset.description)));box.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.description)setCommandDescription(b.dataset.description);sound("select");const a=b.dataset.action;if(a==="attack")targetEnemy({type:"attack",actor:actor.id});else if(a==="guard")commitAction({type:"guard",actor:actor.id});else if(a==="skill")renderSkillMenu(actor);else if(a==="item")renderItemMenu(actor);else if(a==="back")undoPrevious();}));box.querySelectorAll("[data-union]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.description)setCommandDescription(b.dataset.description);sound("select",true);const type=b.dataset.union;if(type==="cross-break")renderPartnerMenu(actor);else commitAction({type:"union",actor:actor.id});}));$("command-hint").textContent=`${actor.name}の行動を選択してください。全員の選択後、行動が順番に再生されます。`;tutorialSyncCommandLock();}
function setCommandDescription(message){const panel=$("command-description");if(panel)panel.textContent=message||"コマンドを選択すると、効果の説明がここに表示されます。";}
function isSkillRestricted(c){return equippedItems(c).some(i=>!(i.classes||[]).includes(c.id));}
function unionSkillDescription(c,u){const details={stun:"敵単体に大ダメージを与え、行動を妨害するコタマ専用のユニオンスキルです。",aegis:"味方全体を強力な障壁で守り、次に受けるダメージを大幅に軽減する騎士専用スキルです。", "full-heal":"味方全体のHPを大きく回復する治癒士専用スキルです。", "cross-break":"仲間と連携して敵に強烈な連続攻撃を行うモンク専用スキルです。",meteor:"敵全体に強力な魔法ダメージを与える魔法使い専用スキルです。", "samurai-slash":"敵を一刀で斬り伏せる高威力の単体攻撃です。"};return `${u.name}：${details[u.type]||"キャラクター固有の強力な必殺技です。"} 発動にはユニオンゲージが必要です。`;}
// [P5-4] 使用できないコマンドは disabled にせず灰色表示にし、タップで理由を説明欄に出す。
// 判定条件は従来の disabled と同じ。disabled はチュートリアルのロック専用に残す（tutorialSyncCommandLock）。
const SKILL_RESTRICTED_REASON="装備適性がないため、SPスキルを使えません。";
function skillUnavailableReason(actor,s){if(actor.sp<s.cost)return `SPが足りません（必要 ${s.cost}／残り ${actor.sp}）。`;if(s.hpCost&&actor.hp<=s.hpCost)return `HPが足りません（必要 ${s.hpCost}）。`;if(s.disabled)return "再使用待機中です。";{const sealed=extSkillSealReason(actor,s);if(sealed)return sealed;}/* [EXT] 封じ */if(extSkillBlocked(actor,s))return "オーバーヒート中のため使えません。";return "";}
function unavailableAttrs(reason){return reason?` aria-disabled="true" data-unavailable-reason="${esc(reason)}"`:"";}
function unavailableNote(reason){return reason?esc(`　【使用不可】${reason}`):"";}
document.addEventListener("click",e=>{const b=e.target.closest?.('#battle-commands .command-option[aria-disabled="true"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();setCommandDescription(b.dataset.unavailableReason||"今は使えません。");sound("error");},true);
function unionOption(c){const u=unionSkills[c.id],g=battleState.unionGauges[c.id]||0;if(!u)return "";const ready=g>=u.requiredHits,blocked=isSkillRestricted(c);const reason=ready&&!blocked?"":blocked?"装備適性がないため使えません。":`ユニオンゲージが足りません（${g}／${u.requiredHits}）。`;return `<button class="command-option union-command ${ready?"union-command-ready":""}" data-union="${u.type}" data-description="${esc(unionSkillDescription(c,u))}${unavailableNote(reason)}"${unavailableAttrs(reason)}>${esc(u.name)} <small>${blocked?"装備適性なし":`${g}/${u.requiredHits}`}</small></button>`;}
function describeSkill(skill){
  if(!skill)return "スキルの詳細情報はありません。";
  if(skill.description)return `${skill.name}：${skill.description}消費SP：${skill.cost}。`;// [EXT]
  const cost=`消費SP：${skill.cost}。`;
  if(skill.type==="level-lightning-all"||skill.type==="level-lightning-single")return `${skill.name}：レベル${skill.treeLevel}。雷属性のSP攻撃です。${cost}`;
   if(skill.type==="level-flare")return `${skill.name}：レベル${skill.treeLevel}。敵単体に強力な炎属性SP攻撃。${cost}`;
   if(skill.type==="level-magic-bomb")return `${skill.name}：レベル${skill.treeLevel}。敵の魔法耐性を無視する無属性SP攻撃。${cost}`;
   if(skill.type==="burst-blade")return `${skill.name}：レベル${skill.treeLevel}。攻撃力の${400+(skill.treeLevel-1)*20}%の単体攻撃。${cost}`;
   if(skill.type==="defense-camp")return `${skill.name}：3ターン、味方全体の防御力を${50+5*(skill.treeLevel-1)}上昇。${cost}`;
   if(skill.type==="magic-guard")return `${skill.name}：このターン、味方全体の魔法ダメージを${50+2*(skill.treeLevel-1)}%軽減。${cost}`;
   if(skill.type==="full-guard")return `${skill.name}：味方への攻撃を騎士が引き受ける。ダメージ軽減${Math.min(80,35+5*skill.treeLevel)}%。再使用待機：5ターン。${cost}`;
   if(skill.type==="line-heal")return `${skill.name}：横列の味方3人を回復。回復量はレベルに応じて上昇。${cost}`;
   if(skill.type==="refresh")return `${skill.name}：${skill.treeLevel>=5?"味方全体":"味方1人"}の状態異常を解除。${cost}`;
   if(skill.type==="holy-light")return `${skill.name}：敵全体に聖属性攻撃。敵ごとの聖属性相性に応じて威力が変化します。${cost}`;
   if(skill.type==="compression")return `${skill.name}：次の魔法攻撃の攻撃回数を2倍にする。重ねがけ可能。${cost}`;
   if(skill.type==="heal")return `${skill.name}：味方1人のHPを回復します。${cost}`;
  if(skill.type==="revive")return `${skill.name}：戦闘不能の味方を蘇生します。${cost}`;
  if(skill.type==="taunt")return `${skill.name}：敵の攻撃を自身に引きつけます。${cost}`;
  if(skill.type==="multiSlash")return `${skill.name}：連続攻撃で敵に複数回ダメージを与えます。${cost}`;
  if(skill.type==="elementalSpell")return `${skill.name}：${skill.element}属性の全体魔法です。3属性魔法は消費SP・基本威力・対象範囲が共通で、属性相性のみが異なります。${cost}`;
  if(skill.type==="charge")return `${skill.name}：HPを消費して強力な攻撃を行います。${cost}`;
  if(skill.type==="pierce"||skill.type==="spAttack")return `${skill.name}：敵の防御力を貫通するSP攻撃です。${cost}`;
  return `${skill.name}：SPを消費して発動するスキルです。${cost}`;
}
function renderSkillMenu(actor){battleState.menuMode="skill";setCommandDescription("使用するSPスキルを選択してください。スキル名にカーソルを合わせると効果を確認できます。");const box=$("battle-commands");$("command-title").textContent=`${actor.name}のSPスキル`;if(isSkillRestricted(actor)){box.innerHTML=`<p class="empty-note">${esc(actor.name)}は装備適性がないため、SPスキルを使用できません。適性装備に戻すと再び使用できます。</p><button class="command-option back-option" data-action="back">戻る</button>`;box.querySelector("[data-action=back]").onclick=()=>renderActionMenu();return;}box.innerHTML=getCharacterSkills(actor).map(s=>`<button class="command-option" data-skill="${s.id}" data-description="${esc(describeSkill(s))}${unavailableNote(skillUnavailableReason(actor,s))}"${unavailableAttrs(skillUnavailableReason(actor,s))}>${esc(s.name)} <small>${s.treeLevel?`Lv.${s.treeLevel} ／ `:""}SP ${s.cost}${extSkillLabelExtra(actor,s)}${s.disabled?" ／ 再使用待機中":""}${s.hpCost?` / HP ${s.hpCost}`:""}</small></button>`).join("")+`<button class="command-option back-option" data-action="back">戻る</button>`;box.querySelectorAll("[data-skill]").forEach(b=>{b.addEventListener("focus",()=>setCommandDescription(b.dataset.description));b.addEventListener("pointerenter",()=>{setCommandDescription(b.dataset.description);if(battleState.tutorialMode&&tutorialState.phase==="battle-sp-command")tutorialHighlight(".command-info-window");});b.onclick=()=>{setCommandDescription(b.dataset.description);if(battleState.tutorialMode&&tutorialState.phase==="battle-sp-command")tutorialHighlight(".command-info-window");const s=getCharacterSkills(actor).find(x=>x.id===b.dataset.skill);if(!s)return;sound("select");if(s.target==="enemy")targetEnemy({type:"skill",actor:actor.id,skillId:s.id});else if(s.target==="allEnemies")targetEnemy({type:"skill",actor:actor.id,skillId:s.id,all:true});else if(s.type==="line-heal")renderLineHealMenu(actor,s);else if(s.target==="ally"||s.target==="deadAlly")renderAllyMenu(actor,s);else commitAction({type:"skill",actor:actor.id,skillId:s.id});};});box.querySelector("[data-action=back]").onclick=()=>renderActionMenu();tutorialSyncCommandLock();}
function battleItemAvailableCount(itemId){
  const reserved=battleState.actions.slice(0,battleState.currentActorIndex)
    .filter(action=>action?.type==="item"&&action.itemId===itemId).length;
  return Math.max(0,(inventory[itemId]||0)-reserved);
}
function renderItemMenu(actor){
  battleState.menuMode="item";
  const owned=shopItems.filter(item=>item.kind)
    .map(item=>({item,count:battleItemAvailableCount(item.id)}))
    .filter(({count})=>count>0);
  const box=$("battle-commands");
  $("command-title").textContent=`${actor.name}の道具`;
  box.innerHTML=(owned.length?owned.map(({item,count})=>
    `<button class="command-option" data-item="${item.id}">>${esc(item.name)} <small>×${count}</small></button>`
  ).join(""):'<p class="empty-note">使用できるアイテムがありません。</p>')+
    '<button class="command-option" data-action="back">戻る</button>';
  box.querySelectorAll("[data-item]").forEach(button=>button.onclick=()=>{
    renderAllyMenu(actor,itemById(button.dataset.item),{item:true});
  });
  box.querySelector("[data-action=back]").onclick=renderActionMenu;
}
function renderLineHealMenu(actor,skill){
  const party=getParty(),box=$("battle-commands");
  const formations=[[0,1,2],[1,2,3]];
  battleState.menuMode="line-heal";$("command-title").textContent="ラインヒール：対象の列";
  box.innerHTML=formations.map((indices,index)=>{const members=indices.map(i=>party[i]).filter(Boolean);return `<button class="command-option" data-line="${index}" ${members.length!==3?"disabled":""}>${index===0?"左列":"右列"}：${members.map(c=>esc(c.name)).join("・")}</button>`;}).join("")+`<button class="command-option back-option" data-action="back">戻る</button>`;
  box.querySelectorAll("[data-line]").forEach(button=>button.onclick=()=>{const ids=formations[Number(button.dataset.line)].map(i=>party[i]?.id).filter(Boolean);sound("select");commitAction({type:"skill",actor:actor.id,skillId:skill.id,targetIds:ids});});
  box.querySelector("[data-action=back]").onclick=()=>renderSkillMenu(actor);
}
function renderAllyMenu(actor,skillOrItem,opts={}){const isItem=!!opts.item;const type=isItem?skillOrItem.kind:skillOrItem.type;let targets=getParty().filter(c=>type==="revive"?c.hp<=0:type==="heal"?c.hp>0&&c.hp<effectiveStats(c).maxHp:type==="sp"?c.hp>0&&c.sp<c.maxSp:c.hp>0);if(!targets.length){pushLog("対象にできる味方がいません。");isItem?renderItemMenu(actor):renderSkillMenu(actor);return;}const box=$("battle-commands");$("command-title").textContent=isItem?`${skillOrItem.name}：対象を選択`:`${skillOrItem.name}：対象を選択`;box.innerHTML=targets.map(c=>`<button class="command-option" data-target="${c.id}">>${esc(c.name)} <small>HP ${Math.max(0,c.hp)}/${effectiveStats(c).maxHp}　SP ${c.sp}/${c.maxSp}</small></button>`).join("")+`<button class="command-option" data-action="back">戻る</button>`;box.querySelectorAll("[data-target]").forEach(b=>b.onclick=()=>{sound("select");commitAction(isItem?{type:"item",actor:actor.id,itemId:skillOrItem.id,target:b.dataset.target}:{type:"skill",actor:actor.id,skillId:skillOrItem.id,target:b.dataset.target});});box.querySelector("[data-action=back]").onclick=()=>isItem?renderItemMenu(actor):renderSkillMenu(actor);}
function highlightEnemyTarget(id){
  const display=$("battle-enemy");if(!display)return;
  display.querySelectorAll(".target-highlight").forEach(node=>node.classList.remove("target-highlight"));
  if(id==="main"){
    const wolf=display.querySelector('[data-enemy-id="wolf-main"]');
    (wolf||display.querySelector(".enemy-image,.enemy-placeholder"))?.classList.add("target-highlight");
    return;
  }
  if(id==="all"){
    // 全体攻撃：敵全員に黄色いアウトラインを付ける。
    const units=display.querySelectorAll(".enemy-group-unit");
    if(units.length)units.forEach(u=>u.classList.add("target-highlight"));
    else display.querySelector(".enemy-image,.enemy-placeholder")?.classList.add("target-highlight");
    return;
  }
  const mapped=id;
  const node=display.querySelector(`[data-enemy-id="${CSS.escape(mapped)}"]`);
  if(node)node.classList.add("target-highlight");
}
function targetEnemy(action){
  const e=battleState.enemy,box=$("battle-commands");setCommandDescription(action.type==="skill"?(describeSkill(getCharacterSkills(getCharacter(action.actor)).find(x=>x.id===action.skillId))) : "攻撃対象を選択してください。敵ごとに弱点や耐性が異なります。");battleState.menuMode="target";$("command-title").textContent="攻撃対象を選択";
  const targets=livingEnemyTargets(e);
  const allMode=action.all===true;
  if(allMode){action={...action};delete action.all;}
  // Skip redundant target selection for a single living enemy when a skill is chosen.
  // Preserve tutorial target prompts and all-target skill behavior.
  if((action.type==="skill" || action.type==="attack") && targets.length===1 && !battleState.tutorialMode){
    const only=targets[0];
    const id=only.kind==="member"||only.kind==="clone"?only.ref.id:only.kind;
    commitAction(allMode?{...action}:{...action,targetId:id});
    return;
  }
  box.innerHTML=allMode?`<button class="command-option" data-enemy-target="all">敵全体 <small>全体攻撃</small></button><button class="command-option" data-action="back">戻る</button>`:targets.map(t=>{const label=t.kind==="member"?(t.ref.displayName||t.ref.name||t.ref.id):t.kind==="clone"?"オオカミ":e.name==="オオカミ"?"オオカミ":e.name;const id=t.kind==="member"||t.kind==="clone"?t.ref.id:t.kind;return `<button class="command-option" data-enemy-target="${esc(id)}">${esc(label)} <small>HP ${Math.max(0,t.ref.hp)}/${t.ref.maxHp}</small></button>`;}).join("")+`<button class="command-option" data-action="back">戻る</button>`;
  box.querySelectorAll("[data-enemy-target]").forEach(b=>{
    const id=b.dataset.enemyTarget;
    b.addEventListener("pointerenter",()=>highlightEnemyTarget(id));
    b.addEventListener("focus",()=>highlightEnemyTarget(id));
    b.addEventListener("pointerleave",()=>{if(!box.querySelector("[data-enemy-target]:focus"))highlightEnemyTarget(null);});
    b.addEventListener("blur",()=>highlightEnemyTarget(null));
    b.onclick=()=>{highlightEnemyTarget(null);commitAction(id==="all"?{...action}:{...action,targetId:id});};
  });
  box.querySelector("[data-action=back]").onclick=()=>{highlightEnemyTarget(null);renderActionMenu();};
  keyboardCursor=0;
  const firstTarget=box.querySelector("[data-enemy-target]");
  if(firstTarget){firstTarget.classList.add("keyboard-focus");highlightEnemyTarget(firstTarget.dataset.enemyTarget);}
  if(battleState.tutorialMode&&tutorialState.phase==="battle-command")tutorialHighlight("#battle-commands [data-enemy-target]");
  else if(battleState.tutorialMode&&tutorialState.phase==="battle-sp-command")tutorialHighlight("#battle-commands [data-enemy-target]");
  else tutorialSyncCommandLock();
}
function renderPartnerMenu(actor){const candidates=getParty().filter(c=>c.id!==actor.id&&c.hp>0&&unionSkills[c.id]&&(battleState.unionGauges[c.id]||0)>=unionSkills[c.id].requiredHits);const box=$("battle-commands");$("command-title").textContent="クロスブレイク：協力者";if(!candidates.length){box.innerHTML='<p class="empty-note">ユニオンゲージが満タンの協力者がいません。</p><button class="command-option" data-action="back">戻る</button>';box.querySelector("[data-action=back]").onclick=renderActionMenu;return;}box.innerHTML=candidates.map(c=>`<button class="command-option" data-partner="${c.id}">>${esc(c.name)}と連携</button>`).join("")+`<button class="command-option" data-action="back">戻る</button>`;box.querySelectorAll("[data-partner]").forEach(b=>b.onclick=()=>{sound("select",true);commitAction({type:"union",actor:actor.id,partner:b.dataset.partner});});box.querySelector("[data-action=back]").onclick=renderActionMenu;}
function commitAction(action){if(battleState.busy)return;const actor=getCharacter(action.actor);if(!actor||actor.hp<=0)return;
  if(action.type==="item"&&!battleItemAvailableCount(action.itemId)){
    setSystemMessage("この道具はすでに選択済みか、不足しています。");
    renderItemMenu(actor);
    return;
  }
  if(battleState.tutorialMode){
    if(["tutorial-intro","enemy-ui","event-ui","party-ui"].includes(tutorialState.battlePhase)){setSystemMessage("画面の説明を順番に確認してから行動しよう。");return;}
    if(tutorialState.battlePhase==="intro"||tutorialState.battlePhase==="normal-resolved"||tutorialState.battlePhase==="sp"||tutorialState.battlePhase==="guard"||tutorialState.battlePhase==="union"){
      if(tutorialState.battlePhase==="normal-resolved"&&action.type!=="skill"){setSystemMessage("次はSPスキルを選んでみよう。");return;}
      if(tutorialState.battlePhase==="sp"&&action.type!=="skill"){setSystemMessage("次はSPスキルを選んでみよう。");return;}
      if(tutorialState.battlePhase==="guard"&&action.type!=="guard"){setSystemMessage("強力な攻撃に備えて、全員で防御しよう。");return;}
      if(tutorialState.battlePhase==="union"&&action.type!=="union"){setSystemMessage("ユニオンスキルを発動しよう。");return;}
    }
    if(tutorialState.battlePhase==="intro"&&action.type==="attack"){
      tutorialState.battlePhase="normal-resolved";battleState.actions=battleState.turnOrder.map(id=>({type:"attack",actor:id,targetId:action.targetId}));battleState.currentActorIndex=battleState.turnOrder.length;battleState.busy=true;renderBattle();setTimeout(executeTurn,battleDelayMs(200));return;
    }
    if(tutorialState.battlePhase==="sp"&&action.type==="skill"){tutorialState.battlePhase="sp-resolved";}
    if(tutorialState.battlePhase==="guard"&&action.type==="guard"){
      // 防御は4人全員に行わせる
      battleState.actions=battleState.turnOrder.map(id=>({type:"guard",actor:id}));battleState.currentActorIndex=battleState.turnOrder.length;battleState.busy=true;tutorialState.battlePhase="guard-resolved";renderBattle();setTimeout(executeTurn,battleDelayMs(200));return;
    }
    if(tutorialState.battlePhase==="union"&&action.type==="union"){tutorialState.battlePhase="union-resolved";}
  }
  battleState.actions[battleState.currentActorIndex]=action;
  if(action.type==="union"&&action.partner){
    battleState.consumedActors.push(action.partner);
    const partnerIndex=battleState.turnOrder.indexOf(action.partner);
    if(partnerIndex>=0&&partnerIndex<battleState.currentActorIndex){
      action.previousPartnerAction=battleState.actions[partnerIndex]||null;
      battleState.actions[partnerIndex]=null;
    }
  }$("battle-support").textContent=`${actor.name}は「${actionLabel(action)}」を選択しました。`;battleState.currentActorIndex++;while(battleState.currentActorIndex<battleState.turnOrder.length&&(getCharacter(battleState.turnOrder[battleState.currentActorIndex])?.hp<=0||battleState.consumedActors.includes(battleState.turnOrder[battleState.currentActorIndex])))battleState.currentActorIndex++;if(battleState.currentActorIndex>=battleState.turnOrder.length){battleState.busy=true;renderBattle();$("command-title").textContent="行動を実行中…";$("battle-commands").innerHTML='<p class="command-option">味方全員の行動を開始します。</p>';setTimeout(executeTurn,battleDelayMs(250));}else{renderBattle();renderActionMenu();}}
// [P5-0] 味方カードの行動欄に出す表示専用ラベル。battleState を読むだけで書き換えない。
// actionLabel は battle-support の文言に使われているため変更せず、ここで対象名を足す。
function enemyTargetDisplayName(id){const e=battleState.enemy;if(!id||id==="all")return "全体";if(id==="main")return e?.name||"敵";const member=e?.members?.find(m=>m.id===id);if(member){return member.displayName||member.name||id;}if((battleState.wolfClones||[]).some(c=>c.id===id))return "オオカミ";return e?.name||"敵";}
function actionDisplayLabel(a){if(!a)return "";const ally=id=>getCharacter(id)?.name||"味方";
  if(a.type==="attack")return a.targetId?`攻撃▶${enemyTargetDisplayName(a.targetId)}`:"攻撃";
  if(a.type==="guard")return "防御";
  if(a.type==="item")return `${itemById(a.itemId)?.name||"道具"}▶${ally(a.target)}`;
  if(a.type==="union"){const name=unionSkills[a.actor]?.name||"ユニオン";return a.partner?`${name}▶${ally(a.partner)}と`:name;}
  if(a.type==="skill"){const sk=getCharacterSkills(getCharacter(a.actor)).find(s=>s.id===a.skillId);const name=sk?.name||"スキル";
    if(a.targetId)return `${name}▶${enemyTargetDisplayName(a.targetId)}`;
    if(Array.isArray(a.targetIds)&&a.targetIds.length)return `${name}▶${a.targetIds.map(ally).join("・")}`;
    if(a.target)return `${name}▶${ally(a.target)}`;
    if(sk?.target==="allEnemies")return `${name}▶全体`;
    return name;}
  return actionLabel(a);}
function battleMemberActionStatus(c){if(!c||c.hp<=0)return {text:"戦闘不能",kind:"dead"};
  if(isActionIncapacitated(c))return {text:"行動不能",kind:"blocked"};
  const order=battleState.turnOrder||[],actions=battleState.actions||[],idx=order.indexOf(c.id);
  if((battleState.consumedActors||[]).includes(c.id)){const lead=actions.find(a=>a&&a.type==="union"&&a.partner===c.id);if(lead)return {text:`✓ ユニオン参加（${getCharacter(lead.actor)?.name||"仲間"}と）`,kind:"decided"};}
  const action=idx>=0?actions[idx]:null;
  if(action&&(idx<battleState.currentActorIndex||battleState.busy))return {text:`✓ ${actionDisplayLabel(action)}`,kind:"decided"};
  if(typeof extIsChargeLocked==="function"&&extIsChargeLocked(c))return {text:"チャージ中",kind:"blocked"};
  if(c.id===currentActor()?.id&&!battleState.busy)return {text:"> 行動選択中",kind:"active"};
  return {text:"",kind:"none"};}
function actionLabel(a){if(a.type==="attack")return "攻撃";if(a.type==="guard")return "防御";if(a.type==="skill")return getCharacterSkills(getCharacter(a.actor)).find(s=>s.id===a.skillId)?.name||"スキル";if(a.type==="item")return `${itemById(a.itemId)?.name||"道具"} → ${getCharacter(a.target)?.name||"味方"}`;if(a.type==="union")return unionSkills[a.actor].name;return "行動";}
function undoPrevious(){
  if(battleState.busy)return;
  const {actions,turnOrder,currentActorIndex}=battleState;
  let index=currentActorIndex-1;
  while(index>=0&&!actions[index])index--;
  if(index<0)return;
  const previous=actions[index];
  actions.splice(index);
  if(previous.type==="union"&&previous.partner){
    battleState.consumedActors=battleState.consumedActors.filter(id=>id!==previous.partner);
    const partnerIndex=turnOrder.indexOf(previous.partner);
    if(partnerIndex>=0&&partnerIndex<index)actions[partnerIndex]=previous.previousPartnerAction||null;
  }
  battleState.currentActorIndex=index;
  pushLog(`${getCharacter(previous.actor).name}の行動選択を取り消しました。`);
  renderBattle();
  renderActionMenu();
  sound("back");
}
async function executeTurn(){
  if(!battleState.enemy){battleState.busy=false;return;}
  if(enemyHpTotal(battleState.enemy)<=0){await finishStage();return;}
  // [EXT] 行動順：全員が行動を選んだあと、味方と敵をスピード順に再生する。
  // チュートリアルだけは従来どおり「味方（選択順）→ 敵」で固定する。
  const useRound=!battleState.tutorialMode;
  battleState._roundActive=useRound;
  const resolvedTurn=battleState.turnCount+1;
  battleEmit("turn:start",{turn:resolvedTurn});// [EVT]
  if(useRound){
    await extRoundStart();
    if(enemyHpTotal(battleState.enemy)<=0){battleState._roundActive=false;await finishStage();return;}
    if(livingParty().length===0){battleState._roundActive=false;finishDefeat();return;}
  }
  const order=useRound?extBuildRoundOrder():[...battleState.actions.filter(Boolean).map((action,index)=>({action,index})).sort((a,b)=>(a.action.type==="union"?0:1)-(b.action.type==="union"?0:1)||a.index-b.index).map(x=>({kind:"party",action:x.action})),{kind:"enemy"}];
  battleEmit("turn:order",{turn:resolvedTurn,order:order.map(x=>x.kind==="enemy"?{side:"enemy",actorId:"enemy"}:{side:"party",actorId:x.action.actor,kind:x.action.type})});// [EVT]
  for(const entry of order){
    if(enemyHpTotal(battleState.enemy)<=0)break;
    if(entry.kind==="enemy"){
      if(livingParty().length===0)break;
      battleState.actingIds=[];
      checkBossTransformation(battleState.enemy);
      if(useRound&&await extEnemyAilmentTurn(battleState.enemy)){renderBattle();await wait(700);continue;}// [EXT] 睡眠・混乱
      if(useRound&&extEnemyParalyzed(battleState.enemy)){pushEvent(`${battleState.enemy.name}は麻痺して動けない！`);renderBattle();await wait(700);continue;}
      extEmitEnemyActionStart();// [EVT]
      battleState._enemyActedThisTurn = true;
      await enemyTurn();
      extEmitActionEnd();// [EVT]
      renderBattle();
      await wait(950);
      if(battleState.stage===5&&battleState.enemy?.name==="魔王"&&[3,7,11].includes(resolvedTurn)){showEnemyOmen("maou");}
      if(battleState.enemy?.name==="ドラゴン"&&resolvedTurn%3===2){showEnemyOmen("dragon");}
      if(livingParty().length===0){battleState._roundActive=false;finishDefeat();return;}
      continue;
    }
    const action=entry.action;
    const actor=getCharacter(action.actor);
    if(!actor||actor.hp<=0||battleState.consumedActors.includes(action.actor))continue;
    if(isActionIncapacitated(actor)){extCancelCharge(actor);consumeIncapacitatedTurn(actor);continue;}
    if(useRound&&await extPartyAilmentTurn(actor,action))continue;// [EXT] 睡眠・混乱・封じ
    if(useRound&&extPartyParalyzed(actor)){extCancelCharge(actor);pushEvent(`${actor.name}は麻痺して動けない！`);renderBattle();await wait(600);continue;}
    battleState.actingIds=[action.actor,...(action.partner?[action.partner]:[])];renderBattle();
    extEmitActionStart(extActionInfo(action));// [EVT]
    await executeAction(action);
    extEmitActionEnd();// [EVT]
    renderBattle();
    if(action.type!=="guard")animatePartyIcon(actor.id);if(action.type==="union"&&action.partner)animatePartyIcon(action.partner);
    await wait(1180);
    battleState.actingIds=[];renderBattle();
    if(enemyHpTotal(battleState.enemy)<=0)break;
  }
  battleState.actingIds=[];
  if(enemyHpTotal(battleState.enemy)<=0){battleState._roundActive=false;await finishStage();return;}
  if(useRound){battleState._roundActive=false;await extEndOfTurnStatuses();}
  battleState._roundActive=false;
  if(livingParty().length===0){finishDefeat();return;}
  battleState.turnCount++;if(battleState.encounterMode&&typeof fieldAdvanceClock==='function')fieldAdvanceClock();
  if(typeof waterBattleMapAdvanceTurn==="function")waterBattleMapAdvanceTurn();
  battleEmit("turn:end",{turn:resolvedTurn});// [EVT]
  refreshBattleLog();
  battleState.actions=[];
  battleState.consumedActors=[];
  if(battleState.tutorialMode){
    if(tutorialState.battlePhase==="sp")battleState.turnOrder=["kotama"];
    else if(tutorialState.battlePhase==="guard")battleState.turnOrder=livingParty().map(c=>c.id);
    else if(tutorialState.battlePhase==="union"){battleState.turnOrder=["kotama"];battleState.unionGauges.kotama=unionSkills.kotama.requiredHits;}
    else battleState.turnOrder=[];
  }else battleState.turnOrder=typeof window.kotamaBattleCommandOrder==="function" ? window.kotamaBattleCommandOrder() : livingParty().map(c=>c.id);
  battleState.currentActorIndex=0;
  battleState.busy=false;
  battleState.guarding={};
  renderBattle();
  if(battleState.tutorialMode&&tutorialState.battlePhase==="retreat"){
    tutorialState.phase="battle-retreat";battleState.busy=true;$("battle-commands").hidden=true;tutorialOverlay("模擬戦を修了しました","報酬を受け取り、迷宮の入口に戻りましょう。","迷宮に戻る");return;
  }
  if(battleState.tutorialMode&&battleState.turnOrder.length===0){battleState.busy=true;return;}
  renderActionMenu();
  if(battleState.tutorialMode&&tutorialState.battlePhase==="sp"){
    tutorialState.phase="battle-sp";tutorialOverlay("物理攻撃に強い敵","このスライムには通常攻撃が通りにくいので、次はSPスキルを試しましょう。");tutorialHighlight("#turn-counter");document.querySelector(".tutorial-panel")?.classList.add("tutorial-bottom-log");
  }else if(battleState.tutorialMode&&tutorialState.battlePhase==="guard"){
    // スライムの赤文字の予告が表示された直後に、赤い警告表示の説明を行う。
    tutorialState.phase="battle-event-warning";tutorialOverlay("敵の大技の予告","赤い予告が出たら、次の敵の行動に備えます。この模擬戦では全員で防御してダメージを抑えます。");tutorialHighlight(".event-window");
  }else if(battleState.tutorialMode&&tutorialState.battlePhase==="union"){
    tutorialState.phase="battle-union-command";tutorialOverlay("ユニオンスキルを使おう","コタマのユニオンゲージが満タンになったよ。通常行動とは異なる特別な技を使ってみよう。");tutorialHighlight("#battle-commands [data-preview-union-toggle]");
  }
}
function enemyHitTargetNode(target){
  const id=target?.ref?.id;
  if(id==null)return null;
  return [...(displayEnemyNode()?.querySelectorAll("[data-enemy-id]")||[])].find(node=>node.dataset.enemyId===String(id))||null;
}
// The supplied GIF is 30 x 100ms. Keep the original asset and reuse the hit overlay.
const mageFireGifPath="assets/vfx/battle-gifs/Gemini_Generated_Gif_g29171g29171g291.gif";
let mageFireGifPromise=null;
function loadMageFireGif(){
  if(!mageFireGifPromise){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),2500);
    mageFireGifPromise=fetch(mageFireGifPath,{signal:controller.signal})
      .then(response=>{if(!response.ok)throw new Error("Fire GIF unavailable");return response.blob();})
      .then(blob=>{if(!blob.size)throw new Error("Empty fire GIF");return blob;})
      .catch(()=>{mageFireGifPromise=null;return null;})
      .finally(()=>clearTimeout(timeout));
  }
  return mageFireGifPromise;
}
function showHitEffect(kind="slash",targetNode=null,mageFireBlob=null){
  const display=displayEnemyNode();if(!display)return;
  const arena=display.closest(".battle-arena")||display;
  const safeKind=["slash","samurai","blunt","flame","lightning","ice","magic"].includes(kind)?kind:"magic";
  // Always anchor effects to the actual enemy sprite, not a fixed arena percentage.
  const target=targetNode?.isConnected?targetNode:
    display.querySelector(".enemy-group-unit,.enemy-image,.enemy-placeholder")||display;
  const targetVisual=target.querySelector?.(".enemy-image,.enemy-placeholder,img")||target;
  const arenaRect=arena.getBoundingClientRect();
  const targetRect=targetVisual.getBoundingClientRect();
  const valid=arenaRect.width>0&&arenaRect.height>0&&targetRect.width>0&&targetRect.height>0;
  const centerX=valid?targetRect.left+targetRect.width/2-arenaRect.left:arena.clientWidth/2;
  const centerY=valid?targetRect.top+targetRect.height/2-arenaRect.top:arena.clientHeight*.43;
  const fx=document.createElement("div");
  fx.className=`hit-effect hit-${safeKind} hit-effect-anchored`;
  fx.setAttribute("aria-hidden","true");
  fx.style.left=`${centerX}px`;
  fx.style.top=`${centerY}px`;
  fx.innerHTML='<i class="hit-core"></i><i class="hit-ring"></i><i class="hit-particle p1"></i><i class="hit-particle p2"></i><i class="hit-particle p3"></i><i class="hit-particle p4"></i><i class="hit-particle p5"></i>';
  arena.appendChild(fx);
  const animatedAssets={slash:"青白い連続斬撃エフェクトアニメーション-2.gif",samurai:"青白い連続斬撃エフェクトアニメーション-2.gif",blunt:"アニメ風衝撃波エフェクト集-1.gif",flame:"アニメ風の炎爆発アニメーション-1.gif",lightning:"紫電爆発エフェクトアニメーション-2.gif",ice:"青い氷エネルギー爆発アニメーション.gif",magic:"魔法陣エネルギー攻撃アニメーション-3.gif"};
  const assetName=animatedAssets[safeKind];
  let firePlayback=null;
  if(mageFireBlob&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    // Fresh object URL for each cast, even if the browser shares cached animated images.
    const sprite=document.createElement("img");
    sprite.className="hit-animated-sprite";
    sprite.alt="";
    const source=URL.createObjectURL(mageFireBlob);
    const duration=battleSpeed===2?1500:3000;
    firePlayback=new Promise(resolve=>{
      let settled=false;
      const finish=loaded=>{
        if(settled)return;
        settled=true;
        clearTimeout(timeout);
        sprite.onload=null;sprite.onerror=null;
        if(loaded&&fx.isConnected){
          fx.classList.add("hit-mage-fire","hit-has-sprite");
          setTimeout(()=>{fx.remove();URL.revokeObjectURL(source);},duration);
          resolve(duration);
        }else{
          sprite.remove();URL.revokeObjectURL(source);
          setTimeout(()=>fx.remove(),battleDelayMs(1050));
          resolve(0);
        }
      };
      const timeout=setTimeout(()=>finish(false),1200);
      sprite.onload=()=>finish(true);
      sprite.onerror=()=>finish(false);
      fx.appendChild(sprite);
      sprite.src=source;
    });
  }else if(assetName&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    const sprite=document.createElement("img");
    sprite.className="hit-animated-sprite";
    sprite.alt="";
    sprite.decoding="async";
    sprite.onerror=()=>sprite.remove();
    sprite.src="assets/vfx/battle-gifs/"+assetName;
    fx.appendChild(sprite);
  }
  const heavy=["samurai","blunt","flame","lightning"].includes(safeKind);
  arena.classList.remove("vfx-impact","vfx-impact-heavy");void arena.offsetWidth;
  arena.classList.add(heavy?"vfx-impact-heavy":"vfx-impact");
  clearTimeout(arena._vfxImpactTimer);
  arena._vfxImpactTimer=setTimeout(()=>arena.classList.remove("vfx-impact","vfx-impact-heavy"),battleDelayMs(360));
  if(targetNode?.isConnected){
    targetNode.classList.remove("vfx-target-impact");void targetNode.offsetWidth;targetNode.classList.add("vfx-target-impact");
    clearTimeout(targetNode._vfxTargetTimer);
    targetNode._vfxTargetTimer=setTimeout(()=>targetNode.classList.remove("vfx-target-impact"),battleDelayMs(420));
  }
  const duration=["slash","samurai"].includes(safeKind)?1100:1050;
  if(!firePlayback)setTimeout(()=>fx.remove(),battleDelayMs(duration));
  return firePlayback;
}
// 魔術師の魔法は、対象ごとに演出→ダメージ→HP表示更新の順で処理する。
async function applySequentialMagicHits(enemy,targets,damage,skill,actor,fastCompression=false){
  // Large compressed chains keep the original fast effect to avoid multi-second repeats.
  const useMageFire=actor.id==="mage"&&skill.id==="fire"&&!fastCompression&&!(mageCompressionStacks.mage>=3)
    &&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fireBlob=useMageFire?await loadMageFireGif():null;
  let total=0;
  for(const target of targets){
    if(!target||enemyHpTotal(enemy)<=0)break;
    const targetId=target.ref?.id;
    const beforeNode=enemyHitTargetNode(target);
    const display=displayEnemyNode();
    if(beforeNode){beforeNode.classList.remove("magic-target-hit");void beforeNode.offsetWidth;beforeNode.classList.add("magic-target-hit");}
    else if(display){display.classList.remove("magic-target-active");void display.offsetWidth;display.classList.add("magic-target-active");}
    const playback=showHitEffect(skill.element==="炎"||skill.type==="level-flare"?"flame":skill.element==="雷"?"lightning":skill.element==="氷"?"ice":"magic",beforeNode,fireBlob);
    const fireDuration=playback?await playback:0;
    const impactDelay=800; // First large brightness/area increase in the supplied GIF.
    if(fireDuration)await new Promise(resolve=>setTimeout(resolve,impactDelay));
    else await wait(fastCompression?70:140);
    const value=applyDamageToEnemyTarget(enemy,target,damage);
    total+=value;
    if(value>0){
      addBreakDamage(enemy,"sp",skill.element||"無属性",actor);
      const hpBar=beforeNode?.querySelector(".enemy-unit-hp i");
      if(hpBar&&target.ref.maxHp)hpBar.style.width=`${Math.max(0,target.ref.hp)/target.ref.maxHp*100}%`;
      const hpText=beforeNode?.querySelector("small");if(hpText&&target.ref.maxHp)hpText.textContent=`${Math.max(0,target.ref.hp)} / ${target.ref.maxHp}`;
      const mainBar=$("enemy-hp-bar");if(mainBar)mainBar.style.width=`${enemyHpTotal(enemy)/enemy.maxHp*100}%`;
      combatNumber(beforeNode||displayEnemyNode(),`-${value}`,"damage");
      flashEnemyDamage(beforeNode||null);sound("damage",true);
      pushLog(`${actor.name}の${skill.name}！ ${target.ref.displayName||target.ref.name||(target.kind==="clone"?"オオカミの幻影":enemy.name)}に${value}ダメージ。`);
    }else if(lastEnemyAttackMissed){
      pushLog(`${target.ref.displayName||target.ref.name||enemy.name}は魔法攻撃を回避した！`);
    }
    if(fireDuration)await new Promise(resolve=>setTimeout(resolve,fireDuration-impactDelay));
    else await wait(fastCompression?130:260);
    if(display)display.classList.remove("magic-target-active");
    renderBattle();
  }
  return total;
}
async function executeAction(a){const actor=getCharacter(a.actor),enemy=battleState.enemy;if(!actor||actor.hp<=0)return;if(a.type==="imperial-release"){await extImperialRelease(actor);return;}// [EXT]
const stats=effectiveStats(actor);if(actor.id==="mage"&&mageCompressionStacks.mage>0&&a.type!=="skill")mageCompressionStacks.mage=0;if(a.type==="guard"){battleState.guarding[actor.id]=actor.guardCut;flashPartyGuard(actor.id);pushLog(`${actor.name}は防御の構えを取った。`);return;}animatePartyIcon(actor.id);if(a.type==="attack"){const dualSamurai=actor.id==="samurai"&&equipment.samurai?.katana1&&equipment.samurai?.katana2;let d=calcEnemyPhysicalDamage(enemy,dualSamurai?effectiveAttackPowerForSamuraiSlot(actor,"katana1"):effectiveAttackPower(actor));if(actor.id==="warrior")d=Math.floor(d*BATTLE_RULES.passives.warrior.normalDamage);d=Math.floor(d*(1+treeBonus(actor.id,"normal")));d=applyWeaponAttributeDamage(enemy,d,actor);beginEnemyDamagePreview(enemy);const chosen=a.targetId?livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId):livingEnemyTargets(enemy)[0];const dealt=chosen?applyDamageToEnemyTarget(enemy,chosen,d):applyDamageToEnemy(enemy,d);if(!lastEnemyAttackMissed&&dealt>0)addBreakDamage(enemy,"normal",getWeaponPhysicalElement(actor),actor);animatePartyIcon(actor.id);animateEnemyIcons(chosen);chargeGauge(actor);if(dualSamurai&&dealt>0&&enemyHpTotal(enemy)>0){let secondD=calcEnemyPhysicalDamage(enemy,effectiveAttackPowerForSamuraiSlot(actor,"katana2"));secondD=Math.floor(secondD*(1+treeBonus(actor.id,"normal")));secondD=applyWeaponAttributeDamage(enemy,secondD,actor);const secondTarget=(a.targetId?livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId):null)||livingEnemyTargets(enemy)[0];const second=secondTarget?applyDamageToEnemyTarget(enemy,secondTarget,secondD):0;if(second>0)addBreakDamage(enemy,"normal",getWeaponPhysicalElement(actor),actor);pushLog(`二刀流！ 追加で${second}ダメージ！`);combatNumber(displayEnemyNode(),`-${second}`,"damage");}if(lastEnemyAttackMissed){pushLog(`${enemy.name}は攻撃を回避した！`);}else{pushLog(`${actor.name}の攻撃！ ${enemy.name}に${dealt}ダメージ。`);combatNumber(displayEnemyNode(),`-${dealt}`,"damage");showHitEffect(["打撃","壊"].includes(getWeaponPhysicalElement(actor))?"blunt":"slash",enemyHitTargetNode(chosen));flashEnemyDamage();}if(!lastEnemyAttackMissed)playSe(actor.id==="warrior"?"assets/se/senntou/打撃音_3":"assets/se/senntou/斬撃音");return;}if(a.type==="skill"){if(isSkillRestricted(actor)){pushLog(`${actor.name}は装備の適性がないため、SPスキルを使用できない！`);return;}const skill=getCharacterSkills(actor).find(s=>s.id===a.skillId);if(!skill||actor.sp<skill.cost||(skill.hpCost&&actor.hp<=skill.hpCost)){pushLog(`${actor.name}はスキルを使えなかった。`);return;}actor.sp-=Math.max(1,Math.floor(skill.cost*(1-Math.min(.5,uniqueEquippedItems(actor).reduce((n,i)=>n+(i.spCostReduction||0),0)))));if(skill.hpCost)actor.hp-=skill.hpCost;
   if(skill.xj){await extExecuteSkill(actor,skill,a);return;}// [EXT] 新職業のスキル
   const compressionHits=actor.id==="mage"&&mageCompressionStacks.mage>0&&skill.type!=="compression"?(2**mageCompressionStacks.mage):1;
   if(actor.id==="mage"&&skill.type==="compression"){mageCompressionStacks.mage++;chargeGauge(actor);pushLog(`${actor.name}は「術式圧縮」！ 次の行動で魔法攻撃の回数が${2**mageCompressionStacks.mage}倍になる。`);return;}
   if(skill.type==="defense-camp"){battleState.defenseCampTurns=3;battleState._defenseCampLevel=skill.treeLevel||1;chargeGauge(actor);pushLog(`${actor.name}は「防衛陣地」！ 3ターンの間、味方全体の防御力が${50+5*((skill.treeLevel||1)-1)}上昇する。`);return;}
   if(skill.type==="magic-guard"){battleState.magicGuardActive=true;battleState._magicGuardRate=(50+2*((skill.treeLevel||1)-1))/100;chargeGauge(actor);pushLog(`${actor.name}は「マジックガード」！ このターン、味方全体の魔法ダメージを${50+2*((skill.treeLevel||1)-1)}%軽減する。`);return;}
   if(skill.type==="full-guard"){if(battleState.knightFullGuardCooldown>0){pushLog("フルガードはまだ再使用できない。");return;}const reduction=Math.min(.80,.35+.05*(skill.treeLevel||1));battleState.fullGuardActive=true;battleState._fullGuardReduction=reduction;battleState.guarding.knight=reduction;flashPartyGuard(actor.id);chargeGauge(actor);battleState.knightFullGuardCooldown=6;pushLog(`${actor.name}は「フルガード」！ 味方への攻撃を引き受け、防御率${Math.round(reduction*100)}%で守る！`);return;}
   if(skill.type==="line-heal"){const party=getParty(),targets=(a.targetIds||[]).map(id=>party.find(c=>c.id===id)).filter(c=>c&&c.hp>0);let total=0;for(const target of targets){const before=target.hp;const power=effectiveSpAttackPower(actor)*(.55+.08*(skill.treeLevel||1))*BATTLE_RULES.classBonuses.healer.healing*BATTLE_RULES.passives.healer.healing*(1+treeBonus(actor.id,"heal"));target.hp=Math.min(effectiveStats(target).maxHp,target.hp+Math.floor(power*extHealMul(target)));const amount=target.hp-before;total+=amount;renderBattle();if(amount>0){combatNumber(target.id,`+${amount}`,"heal");const card=document.querySelector(`.battle-member[data-party-id="${target.id}"]`);if(card){card.classList.remove("heal-flash");void card.offsetWidth;card.classList.add("heal-flash");setTimeout(()=>card.classList.remove("heal-flash"),battleDelayMs(420));}}sound("heal");await wait(320);}chargeGauge(actor);pushLog(`${actor.name}の「ラインヒール」！ 味方${targets.length}人のHPを合計${total}回復。`);return;}
   if(skill.type==="refresh"){const targets=skill.treeLevel>=5?getParty():[getCharacter(a.target)].filter(Boolean);for(const target of targets){if(target.hp<=0)continue;clearNegativeStatuses(target);}chargeGauge(actor);pushLog(`${actor.name}の「リフレッシュ」！ ${skill.treeLevel>=5?"味方全体":targets[0]?.name||"味方"}の状態異常を解除した。`);sound("heal");return;}
   if(["level-lightning-all","level-lightning-single","level-flare","level-magic-bomb","holy-light","burst-blade"].includes(skill.type)){
     const lv=skill.treeLevel||1,magical=skill.type!=="burst-blade";let raw=skill.type==="burst-blade"?effectiveAttackPower(actor)*(4+.2*(lv-1)):effectiveSpAttackPower(actor);
     if(skill.type==="level-lightning-all")raw*=.60+.10*lv;if(skill.type==="level-lightning-single")raw*=.90+.10*lv;if(skill.type==="level-flare")raw*=.90+.12*lv;if(skill.type==="level-magic-bomb")raw*=.90+.10*lv;if(skill.type==="holy-light")raw*=.50+.12*lv;
     if(magical&&actor.id==="mage")raw*=BATTLE_RULES.passives.mage.spDamage;
     if(magical&&skill.type!=="level-magic-bomb"){raw=calcSp(raw,Number.isFinite(enemy.spDefense)?enemy.spDefense:Math.floor(enemy.defense/2));raw=applyElementalDamage(enemy,raw,skill.element);}
     if(skill.type==="level-magic-bomb")raw=Math.max(1,Math.floor(raw));
     const all=skill.target==="allEnemies",hits=magical?compressionHits:1;let total=0;if(!magical)beginEnemyDamagePreview(enemy);
     for(let h=0;h<hits;h++){
       const targets=all?livingEnemyTargets(enemy):[livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId)||livingEnemyTargets(enemy)[0]].filter(Boolean);
       if(magical){total+=await applySequentialMagicHits(enemy,targets,Math.max(1,Math.floor(raw)),skill,actor,actor.id==="mage"&&compressionHits>=6);}
       else{for(const target of targets){const targetDamage=applyWeaponAttributeDamage(enemy,calcPhysical(raw,Number.isFinite(target.ref.defense)?target.ref.defense:enemy.defense),actor);const dealt=applyDamageToEnemyTarget(enemy,target,Math.max(1,Math.floor(targetDamage)));total+=dealt;if(dealt>0)addBreakDamage(enemy,"sp",getWeaponPhysicalElement(actor),actor);if(enemyHpTotal(enemy)<=0)break;}}
       if(enemyHpTotal(enemy)<=0)break;
     }
     if(actor.id==="mage"&&compressionHits>1)mageCompressionStacks.mage=0;chargeGauge(actor);if(!magical&&total>0){combatNumber(displayEnemyNode(),`-${total}`,"damage");showHitEffect("slash");flashEnemyDamage();}sound("damage",true);return;
   }
   if(actor.id==="mage"&&compressionHits>1)mageCompressionStacks.mage=0;
   if(skill.type==="taunt"){battleState.tauntTarget=actor.id;chargeGauge(actor);pushLog(`${actor.name}は挑発！ 敵の攻撃を引きつける。`);return;}
  if(skill.type==="heal"){const target=getCharacter(a.target);if(!target||target.hp<=0){pushLog("回復対象がいません。");return;}const before=target.hp;const healingPower=effectiveSpAttackPower(actor)*(actor.id==="healer"?BATTLE_RULES.classBonuses.healer.healing*BATTLE_RULES.passives.healer.healing:1)*(1+Math.min(.5,uniqueEquippedItems(actor).reduce((n,i)=>n+(i.healingRate||0),0))+treeBonus(actor.id,"heal"));target.hp=Math.min(effectiveStats(target).maxHp,target.hp+Math.floor(healingPower*extHealMul(target)));chargeGauge(actor);pushLog(`${actor.name}のヒール！ ${target.name}のHPが${target.hp-before}回復。`);combatNumber(target.id,`+${target.hp-before}`,"heal");sound("heal");return;}
  if(skill.type==="revive"){const target=getCharacter(a.target);if(!target||target.hp>0){pushLog("蘇生対象がいません。");return;}target.hp=Math.min(50+Math.floor(50*treeBonus(actor.id,"revive")),effectiveStats(target).maxHp);chargeGauge(actor);chargeGauge(target);pushLog(`${actor.name}の死者蘇生！ ${target.name}がHP${target.hp}で復活。`);sound("heal");return;}
  if(skill.type==="multiSlash"){
    let total=0,actualHits=0;const dualSamurai=!!(equipment.samurai?.katana1&&equipment.samurai?.katana2);const hits=dualSamurai?8:4;beginEnemyDamagePreview(enemy);
    for(let i=0;i<hits;i++){
      const candidates=livingEnemyTargets(enemy);if(!candidates.length)break;
      const target=candidates[Math.floor(Math.random()*candidates.length)];
      const defense=Number.isFinite(target.ref.defense)?target.ref.defense:enemy.defense;
      const weaponSlot=dualSamurai?(i%2===0?"katana1":"katana2"):(equipment.samurai?.katana1?"katana1":"katana2");const d=applyWeaponAttributeDamage(enemy,Math.floor(calcPhysical(effectiveAttackPowerForSamuraiSlot(actor,weaponSlot),defense)*(1+treeBonus(actor.id,"sp"))),actor);
      const dealt=applyDamageToEnemyTarget(enemy,target,d);if(dealt>0)addBreakDamage(enemy,"sp",getWeaponPhysicalElement(actor),actor);total+=dealt;
      if(dealt>0){actualHits++;showHitEffect("samurai",enemyHitTargetNode(target));flashEnemyDamage(enemyHitTargetNode(target));renderBattle();await wait(110);}
    }
    chargeGauge(actor);
    pushLog(`${actor.name}の乱れ斬り！ 生存している敵からランダムに${actualHits}回斬撃！ 合計${total}ダメージ！`);
    if(total>0)combatNumber(displayEnemyNode(),`-${total}`,"damage");
    sound("damage",true);return;
  }
  if(skill.type==="pierce"){const dualSamurai=!!(equipment.samurai?.katana1&&equipment.samurai?.katana2);const mainSlot=equipment.samurai?.katana1?"katana1":"katana2";const d=applyWeaponAttributeDamage(enemy,Math.max(1,Math.floor(effectiveAttackPowerForSamuraiSlot(actor,mainSlot)*1.8*(1+treeBonus(actor.id,"normal")))),actor);beginEnemyDamagePreview(enemy);const chosen=a.targetId?livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId):livingEnemyTargets(enemy)[0];const dealt=chosen?applyDamageToEnemyTarget(enemy,chosen,d):applyDamageToEnemy(enemy,d);let second=0;if(dualSamurai&&dealt>0&&enemyHpTotal(enemy)>0){const offhandD=applyWeaponAttributeDamage(enemy,Math.max(1,Math.floor(effectiveAttackPowerForSamuraiSlot(actor,"katana2")*1.8*(1+treeBonus(actor.id,"normal")))),actor);const next=(a.targetId?livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId):null)||livingEnemyTargets(enemy)[0];if(next)second=applyDamageToEnemyTarget(enemy,next,offhandD);}if(dealt+second>0)addBreakDamage(enemy,"sp",getWeaponPhysicalElement(actor),actor);chargeGauge(actor);pushLog(`${actor.name}の兜割！ 防御を無視して${dealt}${second?`＋${second}`:""}ダメージ！`);combatNumber(displayEnemyNode(),`-${dealt+second}`,"damage");showHitEffect("slash");flashEnemyDamage();sound("damage",true);return;}
  if(skill.type==="spAttack"||skill.type==="charge"){let d=calcSp(effectiveSpAttackPower(actor),skill.type==="charge"&&actor.id==="warrior"?0:(Number.isFinite(enemy.spDefense)?enemy.spDefense:Math.floor(enemy.defense/2)));if(actor.id==="mage")d=Math.floor(d*BATTLE_RULES.passives.mage.spDamage);d=Math.floor(d*(1+treeBonus(actor.id,"sp")));d=Math.floor(d*(1+treeBonus(actor.id,"element")));d=skill.type==="charge"?applyWeaponAttributeDamage(enemy,d,actor):applyElementalDamage(enemy,d,skill.element);if(actor.id!=="mage"||skill.type==="charge")beginEnemyDamagePreview(enemy);if(skill.target==="allEnemies"){let total=0;for(const t of livingEnemyTargets(enemy)){const v=applyDamageToEnemyTarget(enemy,t,d);total+=v;if(v>0)addBreakDamage(enemy,"sp",skill.type==="charge"?getWeaponPhysicalElement(actor):skill.element,actor);if(enemyHpTotal(enemy)<=0)break;}chargeGauge(actor);pushLog(`${actor.name}の${skill.name}！ 敵全体に${total}ダメージ。`);combatNumber(displayEnemyNode(),`-${total}`,"damage");showHitEffect(skill.type==="charge"?"blunt":skill.element==="炎"?"flame":skill.element==="雷"?"lightning":skill.element==="氷"?"ice":"magic");flashEnemyDamage();sound("damage",true);return;}const chosen=a.targetId?livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId):livingEnemyTargets(enemy)[0];const dealt=chosen?applyDamageToEnemyTarget(enemy,chosen,d):applyDamageToEnemy(enemy,d);let second=0;if(actor.id==="samurai"&&equipment.samurai?.katana1&&equipment.samurai?.katana2&&dealt>0&&enemyHpTotal(enemy)>0){const nextTarget=a.targetId?livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId):livingEnemyTargets(enemy)[0];if(nextTarget)second=applyDamageToEnemyTarget(enemy,nextTarget,d);}if(!lastEnemyAttackMissed&&dealt+second>0)addBreakDamage(enemy,"sp",skill.type==="charge"?getWeaponPhysicalElement(actor):skill.element,actor);chargeGauge(actor);if(lastEnemyAttackMissed){pushLog(`${enemy.name}は攻撃を回避した！`);}else{pushLog(`${actor.name}の${skill.name}！ ${enemy.name}に${dealt}${second?`＋${second}`:""}ダメージ。`);combatNumber(displayEnemyNode(),`-${dealt+second}`,"damage");showHitEffect(skill.type==="charge"?"blunt":skill.element==="炎"?"flame":skill.element==="雷"?"lightning":skill.element==="氷"?"ice":"magic",enemyHitTargetNode(chosen));flashEnemyDamage(enemyHitTargetNode(chosen));}sound("damage",true);return;}
  if(skill.type==="elementalSpell"){
    let d;if(actor.id==="mage"){d=calcMageElementalSpellDamage(actor,enemy,skill.element);}else{d=calcSp(effectiveSpAttackPower(actor),Number.isFinite(enemy.spDefense)?enemy.spDefense:Math.floor(enemy.defense/2));d=Math.floor(d*(1+treeBonus(actor.id,"sp")));d=Math.floor(d*(1+treeBonus(actor.id,"element")));d=applyElementalDamage(enemy,d,skill.element);}if(actor.id!=="mage")beginEnemyDamagePreview(enemy);
    const all=skill.target==="allEnemies",hits=actor.id==="mage"?compressionHits:1;let dealt=0;
    for(let h=0;h<hits;h++){
      const targets=all?livingEnemyTargets(enemy):[livingEnemyTargets(enemy).find(t=>t.ref.id===a.targetId||t.kind===a.targetId)||livingEnemyTargets(enemy)[0]].filter(Boolean);
      dealt+=await applySequentialMagicHits(enemy,targets,d,skill,actor);
      if(enemyHpTotal(enemy)<=0)break;
    }
    chargeGauge(actor);sound("damage",true);return;
  }}
 if(a.type==="item"){const it=itemById(a.itemId),target=getCharacter(a.target);if(!it||!target||!(inventory[a.itemId]>0)||target.hp<=0){pushLog("アイテムを使用できませんでした。");return;}inventory[a.itemId]--;if(inventory[a.itemId]<=0)delete inventory[a.itemId];if(it.kind==="heal"){const before=target.hp;target.hp=Math.min(effectiveStats(target).maxHp,target.hp+Math.floor(it.amount*extHealMul(target)));pushLog(`${actor.name}は${it.name}を使用。${target.name}のHPが${target.hp-before}回復。`);combatNumber(target.id,`+${target.hp-before}`,"heal");sound("heal");}else{const before=target.sp;target.sp=Math.min(target.maxSp,target.sp+it.amount);pushLog(`${actor.name}は${it.name}を使用。${target.name}のSPが${target.sp-before}回復。`);combatNumber(target.id,`SP +${target.sp-before}`,"sp");sound("heal");}renderAll();return;}
 if(a.type==="union"){await executeUnion(a);}}
function clearNegativeStatuses(character){
  if(!character)return;
  extClearHarmful(character);// [EXT]
  if(character.id==="mage"&&((character._stunTurns||0)>0||(character._actionDisabledTurns||0)>0||(character.stunTurns||0)>0||(character.actionDisabledTurns||0)>0))mageCompressionStacks.mage=0;
  // Current negative effects are managed in these existing stores.
  delete burnedTurns[character.id];
  character._defenseDown=0;
  character._defenseDownTurns=0;
  // Clear conventional per-character incapacitation counters if a future
  // status implementation adds them; no base stats or equipment are changed.
  for(const key of ["_stunTurns","stunTurns","_actionDisabledTurns","actionDisabledTurns"])if(key in character)character[key]=0;
  for(const key of ["_stunned","stunned","actionDisabled"])if(key in character)character[key]=false;
  // Keep this compatible with an optional structured status list if future
  // ailments use it; explicitly beneficial effects are never removed.
  if(Array.isArray(character.statusEffects)){
    character.statusEffects=character.statusEffects.filter(effect=>!(effect?.beneficial===false||effect?.isBeneficial===false||effect?.negative===true));
  }
  if(character.negativeStatuses&&typeof character.negativeStatuses==="object"){
    Object.keys(character.negativeStatuses).forEach(key=>delete character.negativeStatuses[key]);
  }
}
const unionPortraitFiles={kotama:"kotama.webp",knight:"kishi.webp",warrior:"sennshi.webp",healer:"hi-ra-.webp",mage:"mahoutukai.webp"};
async function showUnionCutin(skill, participants){
  const unionDetail={actorId:participants[0]?.id,participantIds:participants.map(c=>c.id),skillName:skill.name,skillType:skill.type};// [EVT]
  battleEmit("union:start",unionDetail);
  const layer=document.getElementById("union-cutin-layer")||document.createElement("div");
  layer.id="union-cutin-layer";
  layer.className="union-cutin-layer";
  layer.setAttribute("aria-hidden","false");
  const isSamurai=skill.type==="samurai-slash";
  const cards=participants.map((c,i)=>{
    const file=unionPortraitFiles[c.id];
    const portrait=c.image?`<img class="union-cutin-portrait" src="${esc(c.image)}" alt="">`:c.id==="samurai"?`<span class="union-cutin-samurai-mark" aria-label="武士">武</span>`:file?`<img class="union-cutin-portrait" src="assets/characters/${file}" alt="">`:"";
    return `<div class="union-cutin-member" style="--member-index:${i}">${portrait}<span>${esc(c.name)}</span></div>`;
  }).join("");
  layer.innerHTML=`<div class="union-cutin-swipe union-cutin-count-${Math.min(5,participants.length)} ${isSamurai?"samurai-cutin":""} union-v5"><div class="union-cutin-topline"></div><div class="union-cutin-label">${isSamurai?"SPECIAL UNION ATTACK":"UNION SKILL"}</div><div class="union-cutin-members">${cards}</div><div class="union-cutin-skill">${esc(skill.name)}</div><div class="union-v5-charge" aria-hidden="true"><i></i><i></i><i></i></div>${isSamurai?'<div class="samurai-cut-line" aria-hidden="true"></div>':""}<div class="union-cutin-bottomline"></div></div>`;
  if(!layer.isConnected)document.body.appendChild(layer);
  // Re-trigger animation on each use; stagger portraits like an EO V-inspired party cut-in.
  layer.classList.remove("is-active","is-exiting","is-charging");
  void layer.offsetWidth;
  layer.classList.add("is-active");
  playSe("assets/se/unionskill/居合抜き1");
  await wait(280);
  await wait(800);
  layer.classList.add("is-charging");
  await wait(260);
  layer.classList.remove("is-charging");
  layer.classList.remove("is-active");
  layer.classList.add("is-exiting");
  await wait(280);
  layer.classList.remove("is-exiting");
  layer.setAttribute("aria-hidden","true");
  layer.innerHTML="";
  battleEmit("union:end",unionDetail);// [EVT]
}
// Visual-only union attack staging, inspired by EO V's party-wide special attacks.
async function showUnionAttackImpact(skill){
  const type=skill?.type||"";
  const arena=document.querySelector(".battle-arena");
  if(!arena)return;
  const supportive=type==="aegis"||type==="full-heal";
  const stage=document.createElement("div");
  stage.className="union-impact-stage "+(supportive?"union-impact-support":"union-impact-offense");
  stage.setAttribute("aria-hidden","true");
  stage.innerHTML='<i class="union-impact-flare"></i><i class="union-impact-circle"></i><i class="union-impact-cross"></i>';
  arena.appendChild(stage);
  const effects=type==="cross-break"?[]:type==="samurai-slash"?["samurai"]:type==="meteor"?["flame","magic"]:type==="stun"?["lightning","magic"]:[];
  try{
    if(supportive){await wait(420);}
    else{
      for(const kind of effects){showHitEffect(kind);await wait(120);}
      await wait(180);
    }
  }finally{stage.remove();}
}
async function executeUnion(a){const actor=getCharacter(a.actor),u=unionSkills[a.actor],e=battleState.enemy;if(actor&&isSkillRestricted(actor)){pushLog(`${actor.name}は装備の適性がないため、ユニオンスキルを使用できない！`);return;}if(!actor||!u||(battleState.unionGauges[actor.id]||0)<u.requiredHits){pushLog("ユニオンゲージが足りません。");return;}const participants=[actor];if(u.type==="cross-break"){const partner=getCharacter(a.partner);if(!partner||partner.hp<=0||(battleState.unionGauges[partner.id]||0)<unionSkills[partner.id].requiredHits){pushLog("協力者のユニオンゲージが不足しています。");return;}participants.push(partner);}participants.forEach(c=>animatePartyIcon(c.id));await showUnionCutin(u,participants);await showUnionAttackImpact(u);if(!battleState.enemy||enemyHpTotal(battleState.enemy)<=0)return;await wait(160);if(u.type==="stun"){beginEnemyDamagePreview(e);battleState.unionGauges[actor.id]=0;const dealt=applyDamageToEnemy(e,Math.floor(u.damage*(1+treeBonus(actor.id,"union"))));if(lastEnemyAttackMissed){pushLog(`${e.name}は「${u.name}」を回避した！`);renderBattle();return;}if(dealt>0)addBreakDamage(e,"union","無属性",actor);battleState.enemyStunned=true;pushLog(`${actor.name}の「${u.name}」！ ${dealt}ダメージ。敵の次の行動を妨害！`);combatNumber(displayEnemyNode(),`-${dealt}`,"damage");flashEnemyDamage();sound("damage",true);}else if(u.type==="meteor"){beginEnemyDamagePreview(e);battleState.unionGauges[actor.id]=0;const dealt=applyDamageToEnemy(e,Math.floor(u.damage*(1+treeBonus(actor.id,"union"))));if(lastEnemyAttackMissed){pushLog(`${e.name}は「${u.name}」を回避した！`);renderBattle();return;}if(dealt>0)addBreakDamage(e,"union","無属性",actor);pushLog(`${actor.name}の「${u.name}」！ ${dealt}ダメージ！`);combatNumber(displayEnemyNode(),`-${dealt}`,"damage");flashEnemyDamage();playSe("assets/se/unionskill/聖魔法");}else if(u.type==="aegis"){battleState.aegisActive=true;battleState.unionGauges[actor.id]=0;for(const c of livingParty())c.hp=effectiveStats(c).maxHp;pushLog(`${actor.name}の「${u.name}」！ 生存中の味方全員を全回復し、次の敵ターンを無効化！`);sound("heal");}else if(u.type==="full-heal"){
  let sp=0,revived=0;
  for(const c of getParty()){
    const wasDead=c.hp<=0, before=c.hp, beforeSp=c.sp;
    if(wasDead){c.hp=Math.max(1,Math.floor(effectiveStats(c).maxHp*.5));revived++;}
    else c.hp=effectiveStats(c).maxHp;
    if(c.id!==actor.id)c.sp=Math.min(c.maxSp,c.sp+40+Math.floor(40*treeBonus(actor.id,"unionHeal")));
    const recovered=c.hp-before;
    if(c.id!==actor.id)sp+=c.sp-beforeSp;
    if(recovered>0)combatNumber(c.id,`+${recovered}`,"heal");
    clearNegativeStatuses(c);
  }
  battleState.unionGauges[actor.id]=0;
  pushLog(`${actor.name}の「${u.name}」！ 生存者のHP全回復、${revived}人蘇生、SP合計${sp}回復。状態異常も解除した！`);
  sound("heal");
}else if(u.type==="samurai-slash"){beginEnemyDamagePreview(e);battleState.unionGauges[actor.id]=0;const d=applyWeaponAttributeDamage(e,Math.max(1,Math.floor(effectiveStats(actor).attack*4*(1+treeBonus(actor.id,"union")))),actor);const dealt=applyDamageToEnemy(e,d);if(dealt>0)addBreakDamage(e,"union",getWeaponPhysicalElement(actor),actor);pushLog(`${actor.name}の「${u.name}」！ 渾身の一刀で${dealt}ダメージ！（防御無視）`);combatNumber(displayEnemyNode(),`-${dealt}`,"damage");showHitEffect("samurai");flashEnemyDamage();sound("damage",true);}else if(u.type==="cross-break"){const partner=getCharacter(a.partner);beginEnemyDamagePreview(e);let total=0;for(let i=0;i<2;i++){const d=applyWeaponAttributeDamage(e,Math.max(1,Math.floor(actor.spAttack*(1+treeBonus(actor.id,"union")))),actor);const dealt=applyDamageToEnemy(e,d);total+=dealt;if(dealt>0){addBreakDamage(e,"union",getWeaponPhysicalElement(actor),actor);showHitEffect("slash");combatNumber(displayEnemyNode(),`-${dealt}`,"damage");flashEnemyDamage();await wait(115);}if(enemyHpTotal(e)<=0)break;}if(enemyHpTotal(e)>0){const attack=effectiveStats(partner).attack;const d=applyWeaponAttributeDamage(e,Math.floor(calcEnemyPhysicalDamage(e,attack)*(1+treeBonus(partner.id,"union"))),partner);for(let i=0;i<2;i++){const dealt=applyDamageToEnemy(e,d);total+=dealt;if(dealt>0){addBreakDamage(e,"union",getWeaponPhysicalElement(partner),partner);showHitEffect("samurai");combatNumber(displayEnemyNode(),`-${dealt}`,"damage");flashEnemyDamage();await wait(115);}if(enemyHpTotal(e)<=0)break;}}battleState.unionGauges[actor.id]=0;battleState.unionGauges[partner.id]=0;pushLog(`${actor.name}と${partner.name}の「${u.name}」！ 合計${total}ダメージ！`);sound("damage",true);}
 renderBattle();}
async function applyEnemyTurnStatuses(){
  // [EXT] スピード順ラウンド中は、全員の行動後（ラウンド終了時）にまとめて処理する。
  if(battleState._roundActive)return;
  await extEndOfTurnStatuses();
}
function describeEnemyAction(e,turn){
  if(e?.name==="ドラゴン"&&(turn===1||turn%3===0))return "ドラゴンブレス";
  if(e?.name==="ゴブリン"&&goblinCharging)return "強打";
  if(e?.name==="魔王"&&turn===15)return "破滅の光";
  if(e?.name==="魔王"&&[4,8,12].includes(turn))return "瘴気の黒炎";
  return e?.actionName||"通常攻撃";
}
async function enemyTurn(){
  const e=battleState.enemy;
  if(!e)return;
  if(battleState.tutorialMode){
    const phase=tutorialState.battlePhase;
    if(phase==="normal-resolved"){
      pushEvent("このスライムは物理攻撃に強いみたいだ。通常攻撃ではほとんどダメージを与えられないぞ！");tutorialState.battlePhase="sp";
      return;
    }
    if(phase==="sp-resolved"){
      pushEvent("次のターン、強力な攻撃が来るみたいだ……！ 全員で防御しよう。","warning");tutorialState.battlePhase="guard";
      return;
    }
    if(phase==="guard-resolved"){
      pushEvent("スライムaは強力な全体攻撃を準備している！","warning");
      for(const c of livingParty()){
        const raw=Math.max(1,Math.floor(effectiveStats(c).maxHp*.90));
        const reduction=battleState.guarding[c.id]||0;
        const dealt=Math.max(1,Math.floor(raw*(1-reduction)));
        await applyPartyDamageAnimated(c,dealt,{sureHit:true,bypassMitigation:true});
      }
      pushEvent("防御していれば、受けるダメージを大きく抑えられる！");tutorialState.battlePhase="union";
      return;
    }
    if(phase==="union-resolved"){
      pushEvent("模擬戦を修了しました。");tutorialState.battlePhase="retreat";
      return;
    }
    return;
  }
  const aegisForThisTurn=battleState.aegisActive;
  battleState.aegisActive=false;
  pushEvent("―― 敵のターン ――");
  const turn=battleState.turnCount+1;
  // 魔王戦の15ターン目は、ブレイク・スタン・イージスより優先される強制敗北イベント。
  if(e.name==="魔王"&&turn===15){
    pushEvent("終わりの時だ","maou-shake");await wait(2200);
    animateEnemyAttack();document.querySelector(".battle-arena")?.classList.add("maou-dark-flames");setTimeout(()=>document.querySelector(".battle-arena")?.classList.remove("maou-dark-flames"),battleDelayMs(850));
    pushEvent("魔王は「破滅の光」を放った！");sound("damage",true);
    for(const c of livingParty().slice())await applyPartyDamageAnimated(c,c.hp,{sureHit:true,bypassMitigation:true});
    pushEvent("味方全員が倒れた……。");await applyEnemyTurnStatuses();return;
  }
  if(e._brokenTurns>0){
    e._brokenTurns--;battleState.enemyStunned=false;pushEvent(`${e.name}はブレイク状態で行動できない！`);e._breakCurrent=e._breakMax;await applyEnemyTurnStatuses();return;
  }
  if(battleState.enemyStunned){battleState.enemyStunned=false;pushEvent(e.name==="魔王"?"魔王はスタンして行動できなかった！":`${e.name}はスタンして行動できなかった！`);await applyEnemyTurnStatuses();return;}
  if(aegisForThisTurn){pushEvent(`${e.name}は「${describeEnemyAction(e,battleState.turnCount+1)}」を仕掛けた！`);pushEvent("イージスの盾が攻撃を防いだ！");sound("guard",true);await applyEnemyTurnStatuses();return;}
  const alive=livingParty();
  if(!alive.length)return;
  if(e._mixedEncounter&&Array.isArray(e.members)){
  for(const unit of e.members.filter(m=>m.hp>0)){
    if(!livingParty().length)break;
    if(await extEnemyAilmentTurn(unit)){renderBattle();continue;}
    if(extEnemyParalyzed(unit)){pushEvent(`${unit.name}は麻痺して動けない！`);continue;}
    if(unit.ai)await extVariantAction(unit,turn,{preserveTaunt:true});
  }
  battleState.tauntTarget=null;
  await applyEnemyTurnStatuses();renderBattle();return;
 }
 if(e.ai){await extVariantAction(e,turn);await applyEnemyTurnStatuses();return;}// [EXT] 敵バリエーションの行動
  if(e.name==="混沌の幻影"){
    if(e.hp<=e.maxHp*.5&&!e._transformed){e._transformed=true;e.attack=Math.floor(e.attack*1.2);e.spAttack=Math.floor(e.spAttack*1.2);e.defense=Math.floor(e.defense*1.1);e._chaosWaveBonus=1.2;pushEvent("混沌の幻影は姿を変え、力を増した！","warning");document.querySelector(".battle-arena")?.classList.add("boss-transformed");}
    const roll=Math.random();
    if(roll<.2){const target=extPickPartyTarget(alive,{});target._stunTurns=2;target._actionDisabledTurns=2;if(target.id==="mage")mageCompressionStacks.mage=0;pushEvent(`混沌の幻影の「ダークバインド」！ ${target.name}は2ターン行動不能になった！`);}
    else if(roll<.55){pushEvent("混沌の幻影は「カオスウェーブ」を放った！");document.querySelector(".battle-arena")?.classList.add("maou-dark-flames");setTimeout(()=>document.querySelector(".battle-arena")?.classList.remove("maou-dark-flames"),battleDelayMs(850));for(const c of alive.slice()){let d=Math.floor(60*(e._chaosWaveBonus||1));d=Math.floor(d*(1-(battleState.guarding[c.id]||0)));await applyPartyDamageAnimated(c,d,{magic:true});}}
    else {const target=alive.find(c=>c.id===battleState.tauntTarget)||extPickPartyTarget(alive,{});let d=calcPhysical(e.attack,effectiveStats(target).defense,!!battleState.guarding[target.id]);d=Math.floor(d*(1-(battleState.guarding[target.id]||0)));const dealt=await applyPartyDamageAnimated(target,d,{normalAttack:true});if(dealt>0)pushEvent(`混沌の幻影の「混沌の一撃」！ ${target.name}に${dealt}ダメージ。`);}
    battleState.tauntTarget=null;await applyEnemyTurnStatuses();return;
  }
  if(e.name==="ゴブリン"&&e.members){
    const living=e.members.filter(m=>m.hp>0);
    if(goblinTeamAttackPending){
      if(living.length>=3&&!goblinTeamAttackUsed){
      goblinTeamAttackPending=false;goblinTeamAttackUsed=true;animateEnemyAttack();pushEvent("ゴブリンたちは連携攻撃を仕掛けた！","warning");sound("damage",true);
      const totals={};let attacks=0;
      for(let i=0;i<living.length*3;i++){
        const targets=livingParty();if(!targets.length)break;
        const target=extPickPartyTarget(targets,{});
        const raw=calcPhysical(e.attack,effectiveStats(target).defense,false);
        const d=Math.floor(raw*(1-(battleState.guarding[target.id]||0)));
        const dealt=await applyPartyDamageAnimated(target,d,{normalAttack:true});totals[target.name]=(totals[target.name]||0)+dealt;attacks++;
        await wait(160);
      }
      pushEvent(`連携攻撃 ${attacks}回。`);for(const [name,total] of Object.entries(totals))if(total>0)pushEvent(`${name}は合計${total}ダメージを受けた！`);
      await applyEnemyTurnStatuses();return;
      } else {goblinTeamAttackPending=false;pushEvent("ゴブリンの連携は失敗に終わった・・・");await wait(2000);}
    }
    if(living.length>=3&&!goblinTeamAttackUsed&&!goblinTeamAttackPending&&Math.random()<.70){goblinTeamAttackPending=true;pushEvent("ゴブリンたちは連携攻撃の構えを取った！ 次のターンに連携攻撃が来る！","warning");await applyEnemyTurnStatuses();return;}
  }
  if(e.name==="オオカミ"){
    // 警鐘を鳴らした次の敵ターンに、分身がいなければ必ず3体へ分身する。
    if(battleState.wolfSplitPending){
      battleState.wolfSplitPending=false;
      if(!(battleState.wolfClones||[]).some(c=>c.hp>0)){
        battleState.wolfClones=[0,1].map(i=>({id:`wolf-clone-${i}`,hp:e.hp,maxHp:e.maxHp,name:"オオカミ",defense:e.defense,attack:e.attack,isFake:true,_buffs:{evasionTurns:battleState.wolfEvasionTurns}}));
        battleState.wolfCloneTurns=0;
        battleState.wolfDisplayOrder=["wolf-main","wolf-clone-0","wolf-clone-1"];
        for(let i=battleState.wolfDisplayOrder.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[battleState.wolfDisplayOrder[i],battleState.wolfDisplayOrder[j]]=[battleState.wolfDisplayOrder[j],battleState.wolfDisplayOrder[i]];}
        const arena=document.querySelector(".battle-arena");arena?.classList.add("wolf-mist");await wait(620);arena?.classList.remove("wolf-mist");
        pushEvent("霧の中からオオカミが3体に分身した……！");renderBattle();
      }
    }
    if(turn===1){battleState.wolfEvasionTurns=3;battleState.wolfSplitPending=true;pushEvent("オオカミは「警鐘」を鳴らした！ 3ターンの間、攻撃を回避しやすくなった！");await applyEnemyTurnStatuses();return;}
    if(turn>1&&battleState.wolfEvasionTurns<=0&&Math.random()<.80){battleState.wolfEvasionTurns=3;battleState.wolfSplitPending=true;pushEvent("オオカミは再び「警鐘」を鳴らした！ 3ターンの間、攻撃を回避しやすくなった！");await applyEnemyTurnStatuses();return;}
  }
  if(e.name==="ドラゴン"&&(turn===1||turn%3===0)){
    animateEnemyAttack();document.querySelector(".battle-arena")?.classList.add("dragon-breath");setTimeout(()=>document.querySelector(".battle-arena")?.classList.remove("dragon-breath"),battleDelayMs(850));pushEvent(turn===1?"ドラゴンは全体SP攻撃「ドラゴンブレス」を放った！":"ドラゴンは「ドラゴンブレス」を吐いた！");
    playSe("assets/se/tekikoudou/ドラゴンが火を吐く");
    const targets=alive.slice();
    for(const c of targets){
      if(c.hp<=0)continue;
      const guardMultiplier=battleState.fullGuardActive&&c.id==="knight"?1-(battleState._fullGuardReduction||.4):battleState.guarding[c.id]?0.5:1;const raw=calcSp(e.spAttack||80,effectiveSpDefense(c));const d=Math.floor(raw*guardMultiplier);
      await applyPartyDamageAnimated(c,d,{element:"炎",magic:true});
      if(c.hp>0&&Math.random()<(e._burnChance||.30))extInflict(c,"burn",{turns:2});
    }
    await applyEnemyTurnStatuses();return;
  }
  if(e.name==="ゴブリン"&&goblinCharging){const target=alive.find(c=>c.id===battleState.tauntTarget)||extPickPartyTarget(alive,{});const stats=effectiveStats(target);const raw=calcPhysical(e.attack*2.8,stats.defense,false);const d=Math.floor(raw*(1-(battleState.guarding[target.id]||0)));goblinCharging=false;animateEnemyAttack();sound("damage",true);const dealt=await applyPartyDamageAnimated(target,d,{normalAttack:true});if(dealt>0)pushEvent(`ゴブリンの「強打」！ ${target.name}に${dealt}ダメージ。`);await applyEnemyTurnStatuses();return;}
  if(e.name==="ゴブリン"){goblinCharging=true;pushEvent("ゴブリンは棍棒を振り上げた！ 次のターンに強打が来る！","warning");await applyEnemyTurnStatuses();return;}
  if(e.name==="魔王"&&[4,8,12].includes(turn)){
    animateEnemyAttack();document.querySelector(".battle-arena")?.classList.add("maou-dark-flames");setTimeout(()=>document.querySelector(".battle-arena")?.classList.remove("maou-dark-flames"),battleDelayMs(850));
    pushEvent("魔王は「瘴気の黒炎」を放った！");sound("damage",true);
    for(const c of alive.slice()){
      if(c.hp<=0)continue;
      const guardMultiplier=battleState.fullGuardActive&&c.id==="knight"?1-(battleState._fullGuardReduction||.4):battleState.guarding[c.id]?0.5:1;const d=Math.floor((55+Math.floor(effectiveStats(c).maxHp*.20))*guardMultiplier);// [EXT] 魔王の黒炎：闇属性・最大HP割合・呪い
      await applyPartyDamageAnimated(c,d,{element:"闇",magic:true});
      if(c.hp>0&&Math.random()<.6)extInflict(c,"curse",{turns:3,power:.15});
    }
    await applyEnemyTurnStatuses();return;
  }
  if(e.name==="魔王"){if(await extMaouPhaseAction(e,turn,alive)){await applyEnemyTurnStatuses();return;}}// [EXT] 魔王のフェーズ行動
  const taunt=alive.find(c=>c.id===battleState.tauntTarget);
  const rearIds=new Set(["mage","healer"]);
  const rear=alive.filter(c=>rearIds.has(c.id));
  let target=taunt||(e.name==="オオカミ"?(alive.find(c=>c.id===battleState.wolfLastTargetId)||rear[Math.floor(Math.random()*Math.max(1,rear.length))]||extPickPartyTarget(alive,{})):extPickPartyTarget(alive,{}));
  let stats=effectiveStats(target);if(target.id==="kotama"&&target.hp<=stats.maxHp*BATTLE_RULES.passives.kotama.threshold)stats={...stats,defense:Math.floor(stats.defense*BATTLE_RULES.passives.kotama.lowHpDefense)};
  const sp=(e.name==="魔王"&&Math.random()>=.7);
  let damage=sp?calcSp(e.spAttack||0,e.spDefense??Math.floor(e.defense/2),!!battleState.guarding[target.id]):calcPhysical(e.attack,stats.defense,!!battleState.guarding[target.id]);
  if(e.name==="オオカミ"&&battleState.wolfLastTargetId===target.id)damage*=2;
  damage=Math.floor(damage*(1-(battleState.guarding[target.id]||0)));
  // チュートリアルで防御の効果を理解しやすくするため、
  // スライムの通常攻撃を騎士がガードした場合は最大HPの1/5を受ける。
  // 防具未装備なら防御態勢でも最大HPの1/3を受ける。
  if(e.name==="スライム"&&target.id==="knight"&&!sp&&battleState.guarding[target.id]){
    const hasArmor=!!equipment.knight?.armor;
    damage=Math.max(1,Math.floor(effectiveStats(target).maxHp*(hasArmor?1/5:1/3)));
  }
  const finalTarget=battleState.fullGuardActive&&target.id!=="knight"&&getCharacter("knight")?.hp>0?getCharacter("knight"):target;animateEnemyAttack();pushEvent(`${e.name}は「${sp?"ダーククロー":(e.actionName||"攻撃")}」で攻撃した！ ${finalTarget.name}に${damage}ダメージ。`);if(e.name==="スライム")playSe("assets/se/tekikoudou/スライムの攻撃");else if(e.name==="魔王"&&!sp)playSe("assets/se/tekikoudou/16bitアタック");else sound("damage",true);await applyPartyDamageAnimated(target,damage,{normalAttack:!sp,spAttack:sp,magic:sp});if(e.name==="スライム"&&target.hp>0){addStatus(target,"defenseDown",{turns:5,power:5});pushEvent(`${target.name}の防御力が下がった！`);}if(e.name==="オオカミ")battleState.wolfLastTargetId=target.hp>0?target.id:null;
  if(e.name==="オオカミ"&&(battleState.wolfClones||[]).some(c=>c.hp>0)){
    for(const clone of (battleState.wolfClones||[]).filter(c=>c.hp>0)){
      const cloneTarget=livingParty().find(c=>c.id===battleState.wolfLastTargetId)||livingParty().filter(c=>rearIds.has(c.id))[0]||livingParty()[0];
      if(!cloneTarget)break;
      let cd=calcPhysical(e.attack,effectiveStats(cloneTarget).defense,false);
      if(battleState.wolfLastTargetId===cloneTarget.id||battleState.wolfCloneLastTargetId===cloneTarget.id)cd*=2;
      cd=Math.floor(cd*(1-(battleState.guarding[cloneTarget.id]||0)));
      const cloneDealt=await applyPartyDamageAnimated(cloneTarget,cd,{normalAttack:true});
      if(cloneDealt>0)pushEvent(`オオカミの幻影が${cloneTarget.name}を攻撃！ ${cloneDealt}ダメージ。`);
      battleState.wolfCloneLastTargetId=cloneTarget.hp>0?cloneTarget.id:null;
    }
  }
  if(battleState.wolfEvasionTurns>0)battleState.wolfEvasionTurns--;
  battleState.tauntTarget=null;
  await applyEnemyTurnStatuses();
}
async function playEnemyDefeatAnimation(){
  const arena=document.querySelector(".battle-arena"),display=$("battle-enemy"),enemy=battleState.enemy;
  if(!arena||!display)return;
  arena.classList.remove("enemy-defeating","enemy-defeated","enemy-pixel-defeating");void arena.offsetWidth;
  if(enemy?.name!=="魔王"){
    arena.classList.add("enemy-pixel-defeating");await wait(620);arena.classList.remove("enemy-pixel-defeating");arena.classList.add("enemy-defeated");
  }else{arena.classList.add("enemy-defeating");await wait(900);arena.classList.remove("enemy-defeating");arena.classList.add("enemy-defeated");}
}
async function finishStage(){
  if(battleState.tutorialMode){tutorialFinish(true);return;}
  if(battleState.stageFinished)return;
  battleEmit("end",{result:"win"});// [EVT]
  const e=battleState.enemy;
  if(!e)return;
  battleState.stageFinished=true;
  battleState.busy=true;
  if(typeof compendiumRecordDefeat==="function")if(battleState.encounterMode&&e._mixedEncounter&&Array.isArray(e.members))e.members.forEach(unit=>compendiumRecordDefeat(unit));else compendiumRecordDefeat(e);// [COMPENDIUM] 雑魚戦・FOE戦もここを通る
  if(battleState.encounterMode&&typeof fieldFinishEncounter==="function"){await fieldFinishEncounter(e);return;}// [FIELD] 雑魚戦：ステージクリア・ランク・スキルポイントは発生しない
  await playEnemyDefeatAnimation();
  battleState.lastRewardGold=e.gold;
  registerDefeat(e.compendiumAs||e.name);
  totalEnemyDefeats+=Array.isArray(e.members)?e.members.length:1;
  state.gold+=e.gold;
  const rankResult=recordBattleRank();
  awardVictoryAchievements(e,rankResult.turns,rankResult.kos);
  let hiddenBossWasFirstClear=false;if(e.name==="混沌の幻影"){if(!hiddenBossFirstClear){hiddenBossWasFirstClear=true;state.gold+=1000;materials.chaos_crystal=(materials.chaos_crystal||0)+3;inventory["acc-chaos-charm"]=(inventory["acc-chaos-charm"]||0)+1;hiddenBossFirstClear=true;}else state.gold+=100;}
  const droppedItems=awardMaterials(e);
  const levelResult=typeof levelAwardBattleExp==="function"?levelAwardBattleExp(e):null;// [LEVEL]
  if(e.name==="混沌の幻影"&&hiddenBossWasFirstClear)droppedItems.push({id:"chaos_crystal",name:"混沌の結晶",count:3},{id:"acc-chaos-charm",name:"混沌の護符",count:1});
  if(battleState.tutorialMode) await showItemDropAnimation(droppedItems);
  if(!battleState.hiddenBossMode){stageCleared[battleState.stage]=true;state.maxUnlockedStage=Math.min(KotamaReleaseScope.maxArea,Math.max(state.maxUnlockedStage||1,Math.min(battleState.maxStage,battleState.stage+1)));stageSkillPointAwarded[battleState.stage]=stageSkillPointAwarded[battleState.stage]||{};if(battleState.stage>=battleState.maxStage)unlockBgm("ending");}
  const newJobs=extUnlockForClear(battleState.stage,!!battleState.hiddenBossMode);// [EXT] 新しい仲間の解放
  // 討伐記録・報酬・クリア記録・次ステージ解放を、画面遷移前に一括保存する。
  persistAutoSave();
  renderGold();
  renderClearSummary();
  if(battleState.stage>=battleState.maxStage&&!battleState.hiddenBossMode){
    await playMaouClearAnimation();
  }
  await new Promise(resolve=>playStageClearEvent(battleState.stage,!!battleState.hiddenBossMode,resolve));
  if($("bgm-toggle")?.checked)startBgm();
  $("battle-commands").hidden=true;$("battle-commands").replaceChildren();
  $("battle-bottom")?.classList.add("result-shown");
  $("battle-support").hidden=true;
  $("battle-result").hidden=false;
  $("retry-stage-button").hidden=true;$("formation-retry-button").hidden=true;$("return-home-button").hidden=true;
  const rankLine=`戦闘ランク：${rankResult.rank} ／ ${rankResult.turns}ターン ／ 戦闘不能 ${rankResult.kos}人 ／ ランク報酬 +${rankResult.bonus}G`;
  if(battleState.hiddenBossMode){
    $("result-title").textContent="HIDDEN BOSS CLEAR!";$("result-message").textContent=(hiddenBossWasFirstClear?"初回討伐報酬：1000G・混沌の結晶×3・混沌の護符":"再挑戦報酬：100G")+"\n"+rankLine;$("next-stage-button").hidden=true;
  }else if(KotamaReleaseScope.limited && battleState.stage===KotamaReleaseScope.maxArea){
    $("result-title").textContent="第2階層クリア！";
    $("result-message").textContent=`${e.name}を倒した！ ${e.gold}Gを獲得！\n${rankLine}\n今回の冒険範囲を達成しました。ホームへ帰還できます。`;
    $("next-stage-button").hidden=false;
    $("next-stage-button").textContent="ホームへ帰還";
  }else if(battleState.stage>=battleState.maxStage){
    $("result-title").textContent="GAME CLEAR!";
    playSe("assets/se/syouri/アイテムを入手2");
    $("result-message").textContent=`魔王を倒した！ ${e.gold}Gを獲得！\n${rankLine}`;
    $("next-stage-button").hidden=false;
    $("next-stage-button").textContent="ENDINGへ";
  }else{
    $("result-title").textContent="STAGE CLEAR!";
    $("result-message").textContent=`${e.name}を倒した！ ${e.gold}Gを獲得！\n${rankLine}`;
    $("next-stage-button").hidden=false;
    $("next-stage-button").textContent="次へ";
  }
  $("return-home-button").hidden=false;
  if(levelResult)$("result-message").textContent+="\n"+levelResult.text;// [LEVEL]
  if(newJobs.length){$("result-message").textContent+=`\n新しい仲間：${newJobs.join("・")}が加わった！（編成から選べます）`;pushLog(`新しい仲間：${newJobs.join("・")}が加わった。`);}// [EXT]
  pushLog(`${e.name}を倒した！ ${e.gold}G獲得。`);
  if(!battleState.tutorialMode && typeof showVictoryResult==="function") showVictoryResult(levelResult,droppedItems);
}
function finishDefeat(){
  if(battleState.tutorialMode){tutorialFinish(false);return;}
  battleEmit("end",{result:"lose"});// [EVT]
  playSe("assets/se/haiboku/おやすみ");
  battleState.busy=true;
  battleState.stageFinished=true;
  retryContext={stage:battleState.stage,hiddenBossMode:!!battleState.hiddenBossMode,adminBossId:battleState.adminBossId||null};
  $("battle-commands").hidden=true;$("battle-commands").replaceChildren();
  $("battle-bottom")?.classList.add("result-shown");
  $("battle-support").hidden=true;
  $("battle-result").hidden=false;
  $("result-title").textContent="DEFEAT…";
  $("result-message").textContent="仲間が全員倒れてしまった。獲得した報酬・素材・ランクはありません。";
  $("next-stage-button").hidden=true;
  $("retry-stage-button").hidden=true;
  $("formation-retry-button").hidden=true;
  $("return-home-button").hidden=false;
  $("result-message").innerHTML="仲間が全員倒れてしまった。獲得した報酬・素材・ランクはありません。<br><strong class=\"defeat-preparation-warning\">装備、強化は万全ですか？</strong>";
  if(battleState.encounterMode&&typeof fieldOnDefeat==="function")fieldOnDefeat();// [FIELD]
}
function startStageFromRetryContext(){
  if(!retryContext)return;
  const context={...retryContext};retryContext=null;
  resetTransientBattleState();
  battleState.hiddenBossMode=context.hiddenBossMode;
  battleState.adminBossId=context.adminBossId||null;
  battleState.maxStage=context.hiddenBossMode?6:5;
  battleState.stage=context.stage;
  battleState.koCount=0;battleState.rankResult=null;
  battleState.unionGauges={...Object.fromEntries(characters.map(c=>[c.id,0]))};
  getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;c.sp=c.maxSp;});
  beginStage();
}
function retrySameStage(){if(!retryContext)return;startStageFromRetryContext();}
function goFormationForRetry(){if(!retryContext)return;showScreen("formation");setSystemMessage("編成・装備を調整し、「決定」を押すと同じステージを再開します。");}
function startHiddenBoss(options={}){if(KotamaReleaseScope.limited)return false;if(options.admin!==true&&!hiddenBossUnlocked())return;battleBgmSelections={};stageIntroStoryPending=false;retryContext=null;resetTransientBattleState();battleState.koCount=0;battleState.rankResult=null;battleState.hiddenBossMode=true;battleState.stage=6;battleState.maxStage=6;battleState.unionGauges={...Object.fromEntries(characters.map(c=>[c.id,0]))};getParty().forEach(c=>{c.hp=effectiveStats(c).maxHp;c.sp=c.maxSp;});beginStage();}
function nextStage(){if(battleState.encounterMode&&typeof fieldReturnFromBattle==="function"){fieldReturnFromBattle();return;}// [FIELD]
if(battleState.hiddenBossMode){showScreen("home");return;}if(KotamaReleaseScope.limited&&battleState.stage>=KotamaReleaseScope.maxArea){showScreen("home");persistAutoSave();setSystemMessage("第2階層6Fまでの冒険を達成しました。");return;}if(battleState.stage>=battleState.maxStage){showScreen("clear");return;}if(typeof fieldEnterArea==="function"){fieldEnterArea(battleState.stage+1,{afterBoss:true});return;}// [FIELD] ボス撃破後は次のエリアのフィールドへ
battleState.stage++;beginStage();}
function setupBattleButtons(){$("next-stage-button")?.addEventListener("click",nextStage);$("return-home-button")?.addEventListener("click",()=>{retryContext=null;showScreen("home");});$("retry-stage-button")?.addEventListener("click",retrySameStage);$("formation-retry-button")?.addEventListener("click",goFormationForRetry);}
function describeCommand(button){const hint=$("command-hint");if(!hint||!button)return;const action=button.dataset.action,skillId=button.dataset.skill,itemId=button.dataset.item,unionType=button.dataset.union,target=button.dataset.target,partner=button.dataset.partner;let text="コマンドを選択してください。";
 if(action==="attack")text="敵単体を攻撃します。基本の一撃でユニオンゲージも上昇します。";
 else if(action==="guard")text="身構えて、次に受ける攻撃のダメージを軽減します。";
 else if(action==="skill")text="SPを消費して、キャラクター固有の技を使用します。";
 else if(action==="item")text="所持している回復アイテムを使用します。";
 else if(action==="back")text="ひとつ前の選択へ戻ります。";
 else if(skillId){const actor=currentActor(),sk=getCharacterSkills(actor).find(x=>x.id===skillId);if(sk)text=({taunt:"敵の攻撃を引きつけ、仲間を守ります。",heal:"SP攻撃力をもとに、味方1人のHPを回復します。",revive:"倒れた味方1人をHP少量で蘇生します。",spAttack:"魔力を弾丸に変え、敵単体へダメージを与えます。",charge:"HPとSPを代償に、強烈な一撃を放ちます。",elementalSpell:`${sk.element||"属性"}属性の全体魔法です。敵全体に魔力をもとにしたダメージを与えます。属性相性によって最終ダメージが変化します。`})[sk.type]||describeSkill(sk);}
 else if(itemId){const it=itemById(itemId);if(it)text=it.description;}
 else if(unionType){const actor=currentActor(),u=actor&&unionSkills[actor.id];if(u)text=({stun:"至高の魔弾。敵を貫き、次の行動を封じる必殺の一撃。",aegis:"イージスの大盾。仲間を全快させ、敵の次の攻撃を防ぎます。","full-heal":"フルヒーリング。仲間全員を癒やし、SPも回復します。","cross-break":"クロスブレイク。仲間と連携して連続攻撃を放ちます。",meteor:"メテオ。天より隕石を呼び、666の固定ダメージを与えます。"})[u.type]||u.name;}
 else if(target){const c=getCharacter(target);if(c)text=`${c.name}を対象に選びます。HP ${Math.max(0,c.hp)}/${effectiveStats(c).maxHp}、SP ${c.sp}/${c.maxSp}。`;}
 else if(partner){const c=getCharacter(partner);if(c)text=`${c.name}と連携します。協力者のユニオンゲージも消費します。`;}
 hint.textContent=text;
}
let lastHoveredCommand=null, mouseFocusedCommand=null;
document.addEventListener("pointerover",e=>{
  const b=e.target.closest("#battle-commands .command-option");
  if(!b||b.disabled)return;
  if(lastHoveredCommand!==b){sound("move");lastHoveredCommand=b;}
  mouseFocusedCommand=b;
  const opts=[...($("battle-commands")?.querySelectorAll(".command-option")||[])];
  opts.forEach((x,i)=>{
    x.classList.toggle("mouse-focus",x===b);
    if(x!==b)x.classList.remove("keyboard-focus");
    else keyboardCursor=i;
  });
  describeCommand(b);
});
document.addEventListener("pointerout",e=>{
  if(!e.relatedTarget?.closest("#battle-commands .command-option")){
    lastHoveredCommand=null;
    mouseFocusedCommand=null;
    document.querySelectorAll("#battle-commands .command-option.mouse-focus").forEach(x=>x.classList.remove("mouse-focus"));
  }
});
document.addEventListener("focusin",e=>{const b=e.target.closest("#battle-commands .command-option");if(b&&!b.disabled){document.querySelectorAll("#battle-commands .command-option").forEach(x=>x.classList.toggle("keyboard-focus",x===b));describeCommand(b);}});
// Keyboard: battle commands and the post-battle confirmation buttons.
let keyboardCursor=0;
document.addEventListener("keydown",e=>{
  const tutorialOverlayElement=$("tutorial-overlay");
  if(tutorialState.started&&!tutorialState.completed&&tutorialOverlayElement&&!tutorialOverlayElement.hidden){
    if(["Enter"," ","ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Escape"].includes(e.key)){
      e.preventDefault();e.stopImmediatePropagation();
      if((e.key==="Enter"||e.key===" ")&&!$("tutorial-next")?.hidden&&!$("tutorial-next")?.disabled){$("tutorial-next").click();}
    }
    return;
  }
  if(state.screen==="clear"){
    const clearButtons=[...($("clear")?.querySelectorAll("button:not(:disabled):not([hidden])")||[])];
    if((e.key==="Enter"||e.key===" ")&&clearButtons.length){
      const active=document.activeElement;
      if(active===document.body||!clearButtons.includes(active)){e.preventDefault();clearButtons[0].focus();clearButtons[0].click();}
      return;
    }
    if(["ArrowDown","ArrowUp","ArrowRight","ArrowLeft"].includes(e.key)&&clearButtons.length){
      e.preventDefault();const idx=clearButtons.indexOf(document.activeElement);clearButtons[(idx<0?0:(idx+1)%clearButtons.length)].focus();return;
    }
    return;
  }
  if(state.screen!=="battle")return;

  // The result dialog is displayed while battleState.busy remains true;
  // handle its buttons before the regular battle-input lock.
  const result=$("battle-result");
  if(result&&!result.hidden){
    const resultButtons=[...result.querySelectorAll("button:not(:disabled):not([hidden])")];
    if(!resultButtons.length)return;
    const focusedIndex=resultButtons.indexOf(document.activeElement);
    if(["ArrowDown","ArrowUp","ArrowRight","ArrowLeft"].includes(e.key)){
      e.preventDefault();
      const direction=(e.key==="ArrowDown"||e.key==="ArrowRight")?1:-1;
      const nextIndex=focusedIndex<0?0:(focusedIndex+direction+resultButtons.length)%resultButtons.length;
      resultButtons[nextIndex].focus();
      sound("move");
      return;
    }
    if(e.key==="Enter"||e.key===" "){
      e.preventDefault();
      const button=focusedIndex>=0?resultButtons[focusedIndex]:resultButtons[0];
      button.focus();
      button.click();
      return;
    }
    return;
  }

  if(battleState.busy)return;
  const opts=[...($("battle-commands")?.querySelectorAll("button:not(:disabled)")||[])];
  if(!opts.length)return;
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault();
    keyboardCursor=(keyboardCursor+(e.key==="ArrowDown"?1:-1)+opts.length)%opts.length;
    opts.forEach((b,i)=>b.classList.toggle("keyboard-focus",i===keyboardCursor));
    if(battleState.menuMode==="target"){
      const selected=opts[keyboardCursor];
      if(selected?.dataset.enemyTarget)highlightEnemyTarget(selected.dataset.enemyTarget);
      else highlightEnemyTarget(null);
    }
    sound("move");
  }else if(e.key==="Enter"||e.key===" "){
    // Always route Enter/Space to the visibly selected command. Mouse hover takes
    // priority so a stale keyboard focus cannot activate a different command.
    e.preventDefault();
    const hovered=opts.includes(mouseFocusedCommand)&&!mouseFocusedCommand.disabled?mouseFocusedCommand:null;
    const focused=document.activeElement?.closest?.("#battle-commands .command-option");
    const keyboardMarked=opts.find(b=>b.classList.contains("keyboard-focus"));
    const button=hovered||(opts.includes(focused)&&!focused.disabled?focused:null)||(keyboardMarked&&!keyboardMarked.disabled?keyboardMarked:null)||opts[keyboardCursor];
    if(button&&!button.disabled){
      keyboardCursor=opts.indexOf(button);
      opts.forEach((b,i)=>b.classList.toggle("keyboard-focus",i===keyboardCursor));
      button.click();
    }
  }else if(e.key==="Escape"){
    e.preventDefault();
    if(state.screen==="battle"){if(battleState.currentActorIndex>0)undoPrevious();}else showScreen("home");
  }
},true);
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;if(!b.dataset.silentSound&&!b.matches("[data-action],[data-skill],[data-item],[data-target],[data-partner],[data-union]"))sound("select");if($("bgm-toggle")?.checked)startBgm();});

document.addEventListener("DOMContentLoaded",()=>{initAdminTools();setupNavigation();setupBattleButtons();$("stage-select-close")?.addEventListener("click",()=>$("stage-select-dialog").hidden=true);
  restoreAudioSettings(savedAudioSettings());
  applyVolumeControls();
  renderBgmUnlocks();
  const forceNewGame=localStorage.getItem("kotamaStartNewGameNow")==="1";
  if(!forceNewGame&&!new URLSearchParams(location.search).has("skipOpening")&&window.KotamaSacredPlaytest!==true){
    state.screen="opening";document.body.dataset.screen="opening";document.querySelectorAll(".screen").forEach(el=>el.classList.toggle("active",el.id==="opening"));setupOpening();return;
  }
  if(forceNewGame&&!KotamaReleaseScope.canReplace("fantasyRpgSave")){showScreen("opening");setupOpening();$("opening-status").textContent=KotamaReleaseScope.saveMessage;return;}
  if(forceNewGame){
    localStorage.removeItem("kotamaStartNewGameNow");localStorage.removeItem("fantasyRpgSave");
    state.gold=50;state.party=["kotama","knight","mage","healer"];window.kotamaBattleImportRows?.(null);state.maxUnlockedStage=1;state.firstStageStarted=false;state.unlockedJobs=[];
    for(const id of Object.keys(equipment))equipment[id]={weapon:null,armor:null,accessory1:null,accessory2:null,katana1:null,katana2:null};
    equipment.kotama.weapon="sword";equipment.kotama.armor="leather-armor";ensureStarterGear();
    for(const id of Object.keys(inventory))delete inventory[id];
    inventory.sword=1;inventory["mage-staff"]=1;inventory["leather-armor"]=2;inventory.katana=2;inventory["charm-hp"]=1;
  }else{
    const hasPriorSave=!!(localStorage.getItem("fantasyRpgSave")||localStorage.getItem("kotamaSaveSlot1")||localStorage.getItem("kotamaSaveSlot2"));
    if(localStorage.getItem("fantasyRpgSave")){if(!loadGame()){showScreen("opening");setupOpening();return;}}
    else if(hasPriorSave)state.firstStageStarted=true;
    else {ensureStarterGear();inventory.sword=1;inventory["mage-staff"]=1;inventory["leather-armor"]=2;inventory.katana=2;inventory["charm-hp"]=1;}
  }
  syncBattleSpeedUI();showScreen("home");syncTutorialActive();});


function openingRead(key){
 try{const raw=localStorage.getItem(key);if(!raw)return null;const data=JSON.parse(raw),g=data?.game||data;return g?.state&&Array.isArray(g.state.party)&&Number.isFinite(g.state.gold)?{game:g,savedAt:data.savedAt||null,battle:data.battle||null}:null;}catch(_){return null;}
}
function setupOpening(){
 const status=msg=>{$("opening-status").textContent=msg;};
 const showSelection=()=>{
  showScreen("start-select");
  const list=$("opening-save-list");
  const slots=[["fantasyRpgSave","オートセーブ"],["kotamaSaveSlot1","セーブデータ 1"],["kotamaSaveSlot2","セーブデータ 2"]];
  list.innerHTML=slots.map(([key,label],i)=>{const d=openingRead(key);return '<button type="button" class="opening-save-card" data-opening-slot="'+i+'" '+(d?"":"disabled")+'><strong>'+label+'</strong><span>'+(d?esc(saveProgressLabel(d)):"データなし")+'</span><small>'+(d?.savedAt?esc(new Date(d.savedAt).toLocaleString("ja-JP")):d?"続きから":"空きスロット")+'</small></button>';}).join("");
  list.querySelectorAll("[data-opening-slot]").forEach(b=>b.onclick=()=>{
   const [key]=slots[Number(b.dataset.openingSlot)],d=openingRead(key);if(!d)return;
   if(!KotamaReleaseScope.saveAllowed(d.game,d.battle)||!KotamaReleaseScope.canReplace("fantasyRpgSave")){status(KotamaReleaseScope.saveMessage);return;}
   if(!canLoadFieldLayout(d.game)){status("このセーブには第3階層V4対応の開発版が必要です。");return;}
   try{
    if(key!=="fantasyRpgSave"){
     const previous=localStorage.getItem("fantasyRpgSave");
     if(previous&&previous!==JSON.stringify(d.game)&&!confirm("選択したデータをロードしますか？現在のオートセーブは上書きされます。"))return;
     localStorage.setItem("fantasyRpgSave",JSON.stringify(d.game));
    }
    if(!loadGame()){status("セーブデータを読み込めませんでした。");return;}
    showScreen("home");
   }catch(e){status("セーブデータを読み込めませんでした。");}
  });
 };
 $("opening-start").onclick=showSelection;
 $("opening-back").onclick=()=>showScreen("opening");
 $("opening-new").onclick=()=>{
  if(!KotamaReleaseScope.canReplace("fantasyRpgSave")){status(KotamaReleaseScope.saveMessage);return;}
  const hasAuto=!!localStorage.getItem("fantasyRpgSave");
  if(hasAuto&&!confirm("新規作成しますか？現在のオートセーブは初期化されます。手動セーブデータは残ります。"))return;
  try{
   if(hasAuto){const auto=localStorage.getItem("fantasyRpgSave");const free=[1,2].find(n=>!localStorage.getItem("kotamaSaveSlot"+n));if(free&&openingRead("fantasyRpgSave"))localStorage.setItem("kotamaSaveSlot"+free,JSON.stringify({game:JSON.parse(auto),savedAt:new Date().toISOString(),battle:null}));else if(!confirm("現在のオートセーブを置き換えてよいですか？"))return;}
   localStorage.setItem("kotamaStartNewGameNow","1");
   location.reload();
  }catch(e){status("新規作成できませんでした。保存領域を確認してください。");}
 };
}

function carriedCount(){return [inventory,materials].reduce((sum,bag)=>sum+Object.values(bag).reduce((n,v)=>n+Math.max(0,Number(v)||0),0),0);}
function carriedRoom(){return Math.max(0,60-carriedCount());}
function openFieldInventory(){
 if(state.screen!=="field"||fieldState.lock)return;
 const dlg=$("field-inventory-dialog"),list=$("field-inventory-list");
 fieldInput.keys.clear();fieldInput.pad.clear();fieldState.lock=true;
 const render=()=>{ $("field-inventory-count").textContent=carriedCount()+" / 60";
 const rows=[...Object.entries(inventory).map(([id,n])=>({id,n,bag:inventory,name:itemById(id)?.name||id,item:itemById(id)})),...Object.entries(materials).map(([id,n])=>({id,n,bag:materials,name:materialNames[id]||id}))].filter(x=>x.n>0);
 list.innerHTML=rows.map((x,i)=>'<div><button type="button" data-item-detail="'+i+'">'+esc(x.name)+'</button><span>×'+x.n+'</span><button type="button" data-discard="'+i+'">捨てる</button></div>').join("")||"所持品なし";
 list.querySelectorAll("[data-item-detail]").forEach(b=>b.onclick=()=>{const x=rows[Number(b.dataset.itemDetail)],row=b.parentElement,previous=row.querySelector(".field-item-inline-detail");list.querySelectorAll(".field-item-inline-detail").forEach(el=>el.remove());if(previous)return;const info=document.createElement("p");info.className="field-item-inline-detail";info.textContent=x.item?.description||x.item?.effect||(x.bag===materials?"迷宮で入手した素材":"所持アイテム");row.append(info);});

 if(inventory["return-scroll"]>0){const use=document.createElement("button");use.type="button";use.textContent="帰還の書を使う";use.onclick=()=>{if(state.screen!=="field"||!(inventory["return-scroll"]>0)||!confirm("帰還の書を1個使ってホームに戻りますか？"))return;inventory["return-scroll"]--;if(!inventory["return-scroll"])delete inventory["return-scroll"];dlg.close();fieldState.lock=false;fieldLeaveToHome("帰還の書を使用しました。");persistAutoSave();};list.prepend(use);}
 list.querySelectorAll("[data-discard]").forEach(b=>b.onclick=()=>{const x=rows[Number(b.dataset.discard)];if(x&&confirm("1個捨てますか？")){x.bag[x.id]--;if(!x.bag[x.id])delete x.bag[x.id];persistAutoSave();render();}});
 };$("field-inventory-items-tab").onclick=render;$("field-inventory-status-tab").onclick=renderFieldCharacterStatus;$("field-inventory-skills-tab").onclick=renderFieldSkills;$("field-inventory-formation-tab").onclick=renderFieldFormation;$("field-inventory-training-tab").onclick=renderFieldTraining;$("field-inventory-mission-tab").onclick=renderFieldMission;$("field-inventory-settings-tab").onclick=renderFieldSettings;$("field-inventory-suspend-tab").onclick=suspendFieldGame;dlg.querySelectorAll("nav button").forEach(b=>{const action=b.onclick;b.onclick=()=>{restoreFieldTrainingPanel();dlg.dataset.menuTab=b.id; $("field-inventory-count").textContent="";dlg.querySelectorAll("nav button").forEach(x=>x.setAttribute("aria-current",String(x===b)));dlg.querySelector("h2").firstChild.textContent=b.textContent+" ";action();};});$("field-inventory-items-tab").click();dlg.showModal();dlg.onclose=()=>{restoreFieldTrainingPanel();fieldState.lock=false;fieldInput.keys.clear();fieldInput.pad.clear();};
}

function renderFieldCharacterStatus(){
 const list=$("field-inventory-list"),party=getParty();
 $("field-inventory-count").textContent="";
 list.innerHTML='<div class="field-status-switch"><label for="field-status-character">仲間</label><select id="field-status-character">'+party.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join("")+'</select><div class="field-status-party">'+party.map(c=>'<button type="button" data-status-id="'+esc(c.id)+'">'+esc(c.name)+'</button>').join("")+'</div></div><section id="field-status-detail"></section>';
 const select=$("field-status-character"),detail=$("field-status-detail");
 const render=()=>{
  const c=party.find(x=>x.id===select.value);
  if(!c){detail.textContent="編成中の仲間がいません。";return;}
  const v=effectiveStats(c),lv=levelOf(c);
  const meter=(name,now,max,kind)=>'<div class="field-status-meter '+kind+'"><div><strong>'+name+'</strong><b>'+Math.max(0,now)+' <small>/ '+max+'</small></b></div><progress max="'+Math.max(1,max)+'" value="'+Math.max(0,Math.min(now,max))+'" aria-label="'+name+'"></progress></div>';
  const stats=[["攻撃","ATK",v.attack],["SP攻撃","SP ATK",v.spAttack],["防御","DEF",v.defense],["SP防御","SP DEF",v.spDefense],["速度","SPD",v.speed]];
  const statKeys=["attack","spAttack","defense","spDefense","speed"],allStats=party.map(effectiveStatsSafe=>effectiveStats(effectiveStatsSafe));
  const statMax=key=>Math.max(100,Math.ceil(Math.max(...allStats.map(x=>Number(x[key])||0))/50)*50);
  const gear=equipmentSlots(c).map(([slot,label])=>'<div class="field-status-gear-row"><span>'+esc(label)+'</span><strong>'+esc(getEquippedName(c,slot))+'</strong></div>').join("");
  const romanNames={kotama:"KOTAMA",knight:"KNIGHT",healer:"HEALER",warrior:"MONK",mage:"MAGE",samurai:"SAMURAI",assassin:"ASSASSIN",gunner:"GUNNER",highlander:"HIGHLANDER",princess:"PRINCESS",reaper:"REAPER",imperial:"IMPERIAL"};
  const title=romanNames[c.id]||String(c.id).toUpperCase();
  const skills=getCharacterSkills(c);
  const passive=treeNodes(c.id).filter(n=>n&&n.kind==="passive"&&getTreeLevel(c.id,n.id)>0);
  const union=unionSkills[c.id];
  const skillRows=skills.map(skill=>'<div class="field-status-skill-row"><span>'+esc(skill.name)+(skill.treeLevel?' <small>Lv.'+skill.treeLevel+'</small>':'')+'</span><b>SP '+esc(skill.cost??0)+'</b></div>').join("")+
    passive.map(n=>'<div class="field-status-skill-row"><span>'+esc(n.name)+' <small>Lv.'+getTreeLevel(c.id,n.id)+'</small></span><b>PASSIVE</b></div>').join("")+
    (union?'<div class="field-status-skill-row field-status-union"><span>'+esc(union.name)+'</span><b>UNION</b></div>':'');
  detail.innerHTML='<div class="field-status-info"><header class="field-status-name"><div><small>ADVENTURER / STATUS</small><h3>'+esc(c.name)+'</h3></div><b>Lv. <strong>'+lv+'</strong></b></header><div class="field-status-resources">'+meter("HP",c.hp,v.maxHp,"hp")+meter("SP",c.sp,v.maxSp,"sp")+(lv>=LEVEL_CAP?'<div class="field-status-meter"><strong>EXP MAX</strong></div>':meter("EXP",levelExpNow(c),levelExpToNext(lv),"exp"))+'</div><h4><span>01</span> 能力値 <small>ATTRIBUTES</small></h4><div class="field-status-stats">'+stats.map(([label,abbr,value],i)=>'<div><span>'+esc(label)+' <small>'+abbr+'</small></span><strong>'+value+'</strong><progress max="'+statMax(statKeys[i])+'" value="'+Math.max(0,value)+'" aria-label="'+esc(label)+'"></progress></div>').join("")+'</div><h4><span>02</span> 装備 <small>EQUIPMENT</small></h4><div class="field-status-gear">'+gear+'</div><h4><span>03</span> スキル <small>SKILLS</small></h4><div class="field-status-skills">'+(skillRows||'<p>習得済みスキルなし</p>')+'</div><div class="field-status-actions"><button type="button" data-status-open="skills">探索スキル ›</button><button type="button" data-status-open="training">強化・スキルツリー ›</button></div></div><div class="field-status-art"><div class="field-status-art-grid" aria-hidden="true"></div><div class="field-status-wordmark" aria-hidden="true">'+esc(title)+'</div><span class="field-status-art-code" aria-hidden="true">KOTAMA / ADVENTURER<br>NO. '+String(characters.indexOf(c)+1).padStart(2,"0")+'</span>'+getCharacterImage(c).replace('loading="lazy"','loading="eager"')+'<div class="field-status-art-caption"><small>ADVENTURER PROFILE / '+esc(title)+'</small><strong>'+esc(c.name)+'</strong><span>LEVEL '+String(lv).padStart(2,"0")+'</span></div><span class="field-status-art-mark" aria-hidden="true">＋</span></div>';
  detail.querySelectorAll("[data-status-open]").forEach(button=>button.onclick=()=>{
    $("field-inventory-"+button.dataset.statusOpen+"-tab")?.click();
    if(button.dataset.statusOpen==="skills"){const actor=$("field-skill-actor");if(actor){actor.value=c.id;actor.dispatchEvent(new Event("change"));}}
  });
  list.querySelectorAll("[data-status-id]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.statusId===c.id)));
 };
 select.onchange=render;list.querySelectorAll("[data-status-id]").forEach(b=>b.onclick=()=>{select.value=b.dataset.statusId;render();});render();
}

function renderFieldSkills(){
 const list=$("field-inventory-list"),party=getParty();
 list.innerHTML='<label>使用者 <select id="field-skill-actor">'+party.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join("")+'</select></label><div id="field-skill-options"></div>';
 const select=$("field-skill-actor"),box=$("field-skill-options");
 const render=()=>{const actor=party.find(c=>c.id===select.value);if(!actor)return;
 const skills=getCharacterSkills(actor).filter(s=>["heal","revive"].includes(s.type));
 box.innerHTML='<p>SP '+actor.sp+' / '+effectiveStats(actor).maxSp+'</p>';
 if(!skills.length||actor.hp<=0||isSkillRestricted(actor)){box.innerHTML+='<p>探索中に使えるスキルがありません。</p>';return;}
 for(const skill of skills){const row=document.createElement("div"),targets=party.filter(c=>skill.type==="revive"?c.hp<=0:c.hp>0&&c.hp<effectiveStats(c).maxHp);
 const target=document.createElement("select");for(const c of targets){const o=document.createElement("option");o.value=c.id;o.textContent=c.name+" HP "+c.hp;target.append(o);}
 const use=document.createElement("button");use.type="button";use.textContent=skill.name+" SP "+skill.cost;use.disabled=actor.sp<skill.cost||!targets.length;
 use.onclick=()=>{const c=targets.find(x=>x.id===target.value);if(!c||actor.sp<skill.cost||actor.hp<=0||isSkillRestricted(actor))return;if(skill.type==="revive"){if(c.hp>0)return;c.hp=Math.min(effectiveStats(c).maxHp,50+Math.floor(50*treeBonus(actor.id,"revive")));}else{if(c.hp<=0||c.hp>=effectiveStats(c).maxHp)return;const power=effectiveStats(actor).spAttack*(actor.id==="healer"?BATTLE_RULES.classBonuses.healer.healing*BATTLE_RULES.passives.healer.healing:1)*(1+Math.min(.5,uniqueEquippedItems(actor).reduce((n,i)=>n+(i.healingRate||0),0))+treeBonus(actor.id,"heal"));c.hp=Math.min(effectiveStats(c).maxHp,c.hp+Math.max(1,Math.floor(power)));}actor.sp-=skill.cost;persistAutoSave();render();};row.append(use,target);box.append(row);}
 };select.onchange=render;render();
}

function renderFieldFormation(selectedId=null){
 const box=$("field-inventory-list"),party=getParty();
 const supported=typeof window.kotamaBattleExportRows==="function"&&typeof window.kotamaBattleImportRows==="function";
 const positions=supported?window.kotamaBattleExportRows():Object.fromEntries(party.map((c,i)=>[c.id,{row:i<3?"front":"rear",slot:i%3}]));
 const member=(row,slot)=>party.find(c=>positions[c.id]?.row===row&&positions[c.id]?.slot===slot);
 box.innerHTML='<section class="field-formation-board"><h3>戦闘編成 <small>'+party.length+' / '+PARTY_LIMIT+'人</small></h3><p>'+(supported?"仲間を選択し、移動先の枠をクリックすると移動・交代できます。":"現在の表示モードでは配置変更はできません。")+'</p>'+["front","rear"].map(row=>'<section class="field-formation-row"><h4>'+(row==="front"?"前衛 FRONT":"後衛 REAR")+'</h4><div class="field-formation-slots">'+[0,1,2].map(slot=>{const c=member(row,slot);return '<button type="button" data-field-row="'+row+'" data-field-slot="'+slot+'" aria-pressed="'+Boolean(c&&c.id===selectedId)+'" '+(!supported?"disabled":"")+'><small>'+(slot+1)+'</small>'+(c?'<div class="field-formation-art">'+getCharacterImage(c)+'</div><strong>'+esc(c.name)+'</strong><span>Lv.'+levelOf(c)+'</span>':'<div class="field-formation-art field-formation-empty">＋</div><strong>空き枠</strong>')+'</button>';}).join("")+'</div></section>').join("")+'</section>';
 box.querySelectorAll("[data-field-slot]").forEach(b=>b.onclick=()=>{
  const row=b.dataset.fieldRow,slot=Number(b.dataset.fieldSlot),target=member(row,slot);
  if(!selectedId){if(target)renderFieldFormation(target.id);return;}
  if(target?.id===selectedId){renderFieldFormation();return;}
  const source=positions[selectedId];if(!source)return;
  if(target)positions[target.id]={...source};
  positions[selectedId]={row,slot};window.kotamaBattleImportRows(positions);persistAutoSave();renderFieldFormation();
 });
}
function restoreFieldTrainingPanel(){
 const panel=$("progression-panel"),host=$("training");
 if(panel&&host&&panel.closest("#field-inventory-dialog")){
  closeSkillUpgradeDialog();host.insertBefore(panel,host.querySelector(".page-actions"));renderProgressionPanel();
 }
}
function renderFieldTraining(){
 const box=$("field-inventory-list"),panel=$("progression-panel");
 if(!panel)return;
 box.replaceChildren(panel);renderProgressionPanel();
}

function renderFieldMission(){const box=$("field-inventory-list");box.innerHTML="<h3>現在の目的</h3><p>"+esc($("field-area-name").textContent)+" "+esc(fieldFloorLabel(fieldState.area,fieldState.floor))+" を探索する</p><p>階層の奥へ進み、ボスを撃破する。</p><h4>攻略状況</h4>"+Object.entries(stageCleared).filter(([id,v])=>v).map(([id])=>"<p>第"+esc(id)+"ステージ 攻略済み</p>").join("");}
function renderFieldSettings(){
 const box=$("field-inventory-list");box.innerHTML='<section class="field-audio-settings"><h3>サウンド設定</h3></section>';
 const panel=box.firstElementChild;
 for(const [toggleId,volumeId,name] of [["bgm-toggle","bgm-volume","BGM"],["se-toggle","se-volume","SE・効果音"]]){
  const source=$(toggleId),volume=$(volumeId);if(!source||!volume)continue;
  const card=document.createElement("section");card.className="field-audio-card";
  card.innerHTML='<h4>'+name+'</h4><label class="field-audio-toggle"><input type="checkbox">有効</label><label class="field-audio-volume"><span>音量 <output></output></span><input type="range"></label>';
  const toggle=card.querySelector('input[type="checkbox"]'),range=card.querySelector('input[type="range"]'),out=card.querySelector("output");
  toggle.checked=source.checked;range.min=volume.min;range.max=volume.max;range.step=volume.step||"1";range.value=volume.value;out.textContent=range.value+"%";
  toggle.onchange=()=>{source.checked=toggle.checked;source.dispatchEvent(new Event("change"));persistAutoSave();};
  range.oninput=()=>{volume.value=range.value;out.textContent=range.value+"%";volume.dispatchEvent(new Event("input"));};range.onchange=()=>persistAutoSave();
  panel.append(card);
 }
}

function suspendFieldGame(){if(!KotamaReleaseScope.canReplace("kotamaFieldSuspend")||!KotamaReleaseScope.saveAllowed(createSaveData())){setSystemMessage(KotamaReleaseScope.saveMessage);return;}if(state.screen!=="field"||!confirm("現在の探索を一時中断しますか？"))return;try{localStorage.setItem("kotamaFieldSuspend",JSON.stringify(createSaveData()));}catch(e){alert("中断データを保存できませんでした。");return;}$("field-inventory-dialog").close();fieldState.lock=false;showScreen("home");}
function resumeFieldGame(){
  try{
    const raw=localStorage.getItem("kotamaFieldSuspend");
    if(!raw)return;
    const data=JSON.parse(raw);
    if(!KotamaReleaseScope.saveAllowed(data)||!KotamaReleaseScope.canReplace("fantasyRpgSave")){alert(KotamaReleaseScope.saveMessage);return;}
    if(!data?.field||!data.state)throw new Error("Invalid exploration save");
    if(!confirm("中断した探索を再開しますか？ 中断データは消費されます。"))return;
    if(!loadGame(data))throw new Error("Exploration save failed to load");
    fieldShow({returning:true});
    if(!persistAutoSave()){
      alert("再開しましたが、オートセーブに失敗しました。中断データは保持されています。");
      return;
    }
    localStorage.removeItem("kotamaFieldSuspend");
  }catch(e){alert("中断データを再開できませんでした。");}
}

function renderShopSell(box){
 const tabs=$("shop-category-tabs");if(tabs){tabs.innerHTML='<button type="button" id="shop-buy-back">購入に戻る</button><button type="button" class="active">売却</button>';$("shop-buy-back").onclick=()=>{currentCategory="weapon";renderShop();};}
 if($("shop-buyer"))$("shop-buyer").textContent="所持品の売却（装備中の品は対象外）";
 const rows=[...Object.entries(inventory).map(([id,n])=>({id,n,bag:inventory,name:itemById(id)?.name||id,price:Math.max(1,Math.floor((itemById(id)?.price||0)/2))})),...Object.entries(materials).map(([id,n])=>({id,n,bag:materials,name:materialNames[id]||id,price:5}))].filter(x=>Number.isInteger(x.n)&&x.n>0);
 box.innerHTML=rows.map((x,i)=>'<article class="shop-item" data-item-id="'+esc(x.id)+'"><h3>'+esc(x.name)+'</h3><p>所持数：'+x.n+'</p><p class="price">'+x.price+' G / 個</p><label>売却数 <input type="number" min="1" max="'+x.n+'" value="1" style="width:5em"></label><button class="primary-button" type="button" data-sell-row="'+i+'">売却する</button></article>').join("")||'<p class="empty-note">売却できる所持品がありません。</p>';
 box.querySelectorAll("[data-sell-row]").forEach(b=>b.onclick=()=>{if(state.screen!=="shop")return;const x=rows[Number(b.dataset.sellRow)],n=Number(b.closest("article").querySelector("input").value);if(!Number.isInteger(n)||n<1||n>(x.bag[x.id]||0)){alert("所持数以内で指定してください。");return;}const total=n*x.price;if(!confirm(x.name+" ×"+n+" を "+total+" Gで売却しますか？"))return;x.bag[x.id]-=n;if(!x.bag[x.id])delete x.bag[x.id];state.gold+=total;persistAutoSave();renderAll();setSystemMessage(x.name+"を売却しました。 "+total+" G獲得");});
}

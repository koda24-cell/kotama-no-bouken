"use strict";
// Public candidate is fail-closed by default. Existing explicitly isolated
// playtest entry scripts install these flags BEFORE loading the real game.
// Query parameters and adminSkip do not grant unrestricted play.
const KotamaReleaseScope = (() => {
  const isolated = ["KotamaSacredPlaytest","KotamaCityV3Playtest","KotamaIndustrialPlaytest","KotamaRuinsV4Playtest"].some(k => window[k] === true);
  const limited = !isolated;
  const maxArea = limited ? 2 : 5;
  const message = "公開予定の範囲は第2階層6Fまでです。第3階層以降は今後の実装でお楽しみください。";
  const saveMessage = "このセーブは公開予定範囲外の進行を含みます。元データを保持したまま、対応開発版をご利用ください。";
  const allowedArea = n => Number.isInteger(Number(n)) && Number(n) >= 1 && Number(n) <= maxArea;
  const futureTracks = new Set(["arc","overture","ending","dragonDeckrail","dragonDerringer","hiddenZero","hiddenAgainst","hiddenSwirling"]);
  const futureAchievements = new Set(["dragon_slayer","maou_slayer","hidden_boss","compendium_80","all_jobs"]);
  const laterJobs = new Set(["gunner","highlander","princess","reaper","imperial"]);
  const jobAllowed = id => !limited || !laterJobs.has(id);
  const recipeAllowed = r => !limited || ["slime-rod","wolf-fang-sword","goblin-shield","beast-knuckle"].includes(r?.id);
  const trackAllowed = key => !limited || !futureTracks.has(key);
  const achievementAllowed = id => !limited || !futureAchievements.has(id);
  const eventAllowed = e => !limited || (!e?.hiddenBoss && Number(e?.stage || ({ "wolf-intro":3,"dragon-intro":4,"maou-intro":5 }[e?.id] || 1)) <= maxArea);
  const laterKey = k => /^(?:(?:floor|gather|chest|foe|door|side|puzzle):)*(?:[3-9]|\d{2,})-\d|^(?:(?:side|puzzle|door):)*a[3-9]-/.test(k);
  const hasLaterKeys = obj => Object.keys(obj || {}).some(laterKey);
  const hasLaterStages = obj => Object.entries(obj || {}).some(([k,v]) => Number(k)>maxArea && !!v);
  function saveAllowed(game, battle) {
    if (!limited || !game) return true;
    if (Number(game.state?.maxUnlockedStage)>maxArea || Number(game.field?.area)>maxArea ||
        Number(game.field?.checkpoint?.area)>maxArea || Number(game.field?.floor)>2 ||
        game.hiddenBossFirstClear || game.adminCompendiumReveal ||
        battle?.hiddenBossMode || battle?.adminBossId || (battle && Number(battle.stage)>maxArea) ||
        (battle && Number(battle.stage)===2 && !battle.encounterMode && battle.enemy?.variantId!=="crystalia-boss")) return false;
    if (hasLaterStages(game.stageEntered) || hasLaterStages(game.stageCleared) ||
        game.field?.flags?.["f3-layout-v4"] ||
        [game.field?.flags,game.field?.maps,game.field?.manualIcons,game.field?.gatherUsed,game.field?.gatherTimes].some(hasLaterKeys) ||
        (Array.isArray(game.field?.discovered) ? game.field.discovered : []).some(laterKey) ||
        (Array.isArray(game.state?.party) ? game.state.party : []).some(id=>!jobAllowed(id)) ||
        (Array.isArray(game.state?.unlockedJobs) ? game.state.unlockedJobs : []).some(id=>!jobAllowed(id)) ||
        Object.entries(game.bgmUnlocks||{}).some(([k,v])=>v&&!trackAllowed(k)) ||
        Object.entries(game.eventRead||{}).some(([id,v])=>v&&!eventAllowed({id,stage:({"wolf-clear":3,"dragon-clear":4,"maou-clear":5,"hidden-clear":6}[id])})) ||
        ["オオカミ","ドラゴン","魔王","混沌の幻影"].some(n=>game.compendium?.[n]?.defeated) ||
        Object.entries(game.monsterRecords||{}).some(([id,v])=>v?.defeated&&(/^(boss-[3-9]|hidden-boss)$/.test(id)))) return false;
    return true;
  }
  // If an old save is outside the release range (or unreadable), never
  // replace it automatically, through manual save, or through new game.
  function canReplace(key) {
    if (!limited) return true;
    try {
      const raw=localStorage.getItem(key);
      if (!raw) return true;
      const slot=JSON.parse(raw);
      return saveAllowed(slot?.game||slot,slot?.battle);
    } catch (_) { return false; }
  }
  return Object.freeze({limited,maxArea,message,saveMessage,allowedArea,saveAllowed,canReplace,jobAllowed,recipeAllowed,trackAllowed,achievementAllowed,eventAllowed});
})();

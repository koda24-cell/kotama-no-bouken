"use strict";
const assert = require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const scopeSource=fs.readFileSync("release-scope.js","utf8");
const make=(flag)=>{const store=new Map(),ctx={location:{search:"?f3industrial=1&release=full"}, localStorage:{getItem:k=>store.get(k)||null}};ctx.window=ctx;if(flag)ctx[flag]=true;vm.createContext(ctx);vm.runInContext(scopeSource,ctx);return {api:vm.runInContext("KotamaReleaseScope",ctx),store};};
const {api,store}=make();
const base={state:{maxUnlockedStage:2,party:["kotama","knight","mage","healer"],unlockedJobs:["assassin"]},field:{area:2,floor:2,flags:{"floor:2-2":true},maps:{"2-2":"1"}},stageCleared:{1:true,2:true}};
assert.equal(api.maxArea,2);assert.equal(api.allowedArea(2),true);assert.equal(api.allowedArea(3),false);assert.equal(api.saveAllowed(base),true);
const variants=[
 g=>{g.state.maxUnlockedStage=3;},g=>{g.field.area=3;},g=>{g.field.flags["f3-layout-v4"]=true;},g=>{g.field.maps["3-1"]="1";},
 g=>{g.field.checkpoint={area:3};},g=>{g.state.unlockedJobs.push("gunner");},g=>{g.stageEntered={3:true};},g=>{g.bgmUnlocks={arc:true};},g=>{g.eventRead={"wolf-intro":true};}
];
for(const modify of variants){const game=structuredClone(base);modify(game);const raw=JSON.stringify(game);store.set("fantasyRpgSave",raw);assert.equal(api.saveAllowed(game),false);assert.equal(api.canReplace("fantasyRpgSave"),false);assert.equal(store.get("fantasyRpgSave"),raw);}
assert.equal(api.saveAllowed(base,{stage:2,enemy:{name:"ゴブリン親衛隊長"}}),false);
assert.equal(api.saveAllowed(base,{stage:2,enemy:{variantId:"crystalia-boss"}}),true);
assert.equal(api.trackAllowed("arc"),false);assert.equal(api.recipeAllowed({id:"maou-sword"}),false);assert.equal(api.jobAllowed("assassin"),true);assert.equal(api.jobAllowed("gunner"),false);
for(const flag of ["KotamaRuinsV4Playtest","KotamaCityV3Playtest","KotamaIndustrialPlaytest","KotamaSacredPlaytest"]) {const iso=make(flag).api;assert.equal(iso.maxArea,5);assert.equal(iso.allowedArea(3),true);assert.equal(iso.saveAllowed({state:{maxUnlockedStage:3}}),true);}
console.log("Release scope policy: passed (9 incompatible save cases, 4 isolated playtest flags, no input mutation)");

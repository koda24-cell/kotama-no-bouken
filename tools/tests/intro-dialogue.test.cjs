"use strict";
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const path = require("node:path");
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,"../../data/story.js"),"utf8") + "\nObject.assign(globalThis,{STORY_VARIANTS,STORY_DEFAULT_VARIANTS,STORY_ENTRY_PATTERNS,storyBuildIntro,storyNormalizeVariants,storyCleanGuildName});",ctx);
const {STORY_VARIANTS,STORY_DEFAULT_VARIANTS,STORY_ENTRY_PATTERNS,storyBuildIntro,storyNormalizeVariants,storyCleanGuildName}=ctx;
const roles=Object.keys(STORY_DEFAULT_VARIANTS);
const byRole=Object.fromEntries(roles.map(role=>[role,Object.keys(STORY_VARIANTS).filter(id=>STORY_VARIANTS[id].role===role)]));
assert.equal(Object.keys(STORY_VARIANTS).length,20);
for(const role of roles)assert.equal(byRole[role].length,4);
function validate(scene, party, variants={}, guild="") {
  const lines=storyBuildIntro(scene,party,variants,guild);
  const present=new Set(party.map(m=>typeof m==="string"?m:m.role||m.id));
  for(const line of lines){
    assert.ok(present.has(line.who)||["kotama","narration"].includes(line.who),line.who);
    assert.equal(typeof line.text,"string");
    assert.ok(line.text.trim().length);
    assert.ok(!/\{guildName\}|undefined|\[object Object\]/.test(line.text));
    assert.ok(!/広域魔力探知|魔法の石像|災厄|先制攻撃|魔物の間引き/.test(line.text));
  }
  return lines;
}
let n=0, short=0;
for(const missing of roles){
  const rest=roles.filter(r=>r!==missing);
  for(let mask=0;mask<256;mask++){
    const variants=Object.fromEntries(rest.map((r,i)=>[r,byRole[r][(mask>>(2*i))&3]]));
    const party=["kotama",...rest];
    const intro=validate("prologue",party,variants,"試験隊");
    assert.ok(intro[0].text.includes("試験隊"));
    const entry=validate("a1-enter",party,variants);
    const pattern=STORY_ENTRY_PATTERNS.find(p=>p.missing===missing);
    assert.equal(entry[1].who,pattern.roles[0]);assert.equal(entry[2].who,pattern.roles[1]);
    assert.equal(entry[3].who,entry[1].who);
    const first=STORY_VARIANTS[variants[pattern.roles[0]]].index;
    const second=STORY_VARIANTS[variants[pattern.roles[1]]].index;
    assert.equal(entry[1].text,pattern.first[first]);assert.equal(entry[2].text,pattern.second[second]);assert.equal(entry[3].text,pattern.third[first]);
    assert.ok(!entry.some(l=>l.text.includes("衛兵")));
    n++;
  }
}
for(let mask=0;mask<32;mask++){
  const party=["kotama",...roles.filter((_,i)=>mask&(1<<i)),"gunner",null];
  for(const scene of ["prologue","a1-enter"])validate(scene,party);
  short++;
}
const normalized=storyNormalizeVariants({knight:"mage_f1",mage:"mage_m2",warrior:"__proto__"});
assert.equal(normalized.mage,"mage_m2");assert.equal(Object.keys(normalized).length,1);
assert.equal(storyCleanGuildName("  A\nB  "),"AB");
assert.equal(Array.from(storyCleanGuildName("あ".repeat(40))).length,30);
validate("a1-enter",["kotama",{role:"samurai",variantId:"samurai_f2"},{role:"mage",variantId:"mage_m2"}]);
assert.ok(storyBuildIntro("a1-enter",["kotama"],{},"",true).some(l=>l.text.includes("衛兵")));
console.log("PASS: "+n+" full variant compositions, "+short+" partial/legacy/extended compositions, 20 profiles and validation.");

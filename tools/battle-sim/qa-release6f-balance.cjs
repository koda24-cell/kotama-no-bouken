"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const { createGame } = require("./env.js");
const { measure } = require("./sim.js");
const root = process.env.SIM_ROOT || path.resolve(__dirname,"../..");
const game = createGame(root, { seed: 1000, quiet: true });
const manifest = game.run(`FIELD_AREAS[2].floors.map((f, floor)=>({floor,scale:f.encounter.scale||1,ids:f.encounter.table.map(x=>x.enemy)}))`);
const bosses = game.run(`[kotamaVerdiliaData(),kotamaCrystaliaData(),SNOWDRIFT_BOSS_DATA].map(d=>({name:d.name,hp:d.hp,attack:d.attack,weaknesses:d.weaknesses,provisional:d.imageProvisional,behavior:d.behaviorProvisional,member:d.members?.[0]?.hp}))`);
assert.equal(bosses[0].name,"ヴェルディア"); assert.equal(bosses[0].hp,750); assert.equal(bosses[0].attack,38); assert.equal(bosses[0].member,750); assert.equal(bosses[0].provisional,true); assert.equal(bosses[0].behavior,true);
assert.equal(bosses[1].name,"クリスタリア"); assert.equal(bosses[1].hp,1350); assert.equal(bosses[1].attack,55); assert.ok(bosses[1].weaknesses.includes("雷"));
assert.equal(bosses[2].name,"スノードリフト"); assert.equal(bosses[2].hp,2350);
const party = ["kotama","knight","mage","healer"];
(async()=>{
  console.log(JSON.stringify({bosses,manifest}));
  let failed=0, total=0, inBand=0;
  for (const {floor,scale,ids} of manifest) for (const field of ids) {
    const cfg={party,stratum:2,level:8,floor,scale,field,maxTurns:20};
    const result=await measure(cfg,40);
    console.log(JSON.stringify({cfg,result}));
    const within = Object.entries(result.distribution).filter(([k])=>/^win:[123]$/.test(k)).reduce((n,[,count])=>n+count,0);
    inBand+=within; total+=40;
    if(result.win!==1||within<38) failed++;
  }
  for(const [stratum,level,expectedName] of [[1,4,"ヴェルディア"],[2,8,"クリスタリア"]]){
    const cfg={party,stratum,level,floor:2,expectedName,maxTurns:20};
    const result=await measure(cfg,40);
    console.log(JSON.stringify({cfg,result}));
    assert.equal(result.row.enemy,expectedName);
    // Boss outcomes are evidence, not an automatic acceptance guarantee.
  }
  console.log(JSON.stringify({inBand,total,outside:total-inBand,failed}));
  if(failed) throw new Error(failed+" encounter(s) with <95% inside 1–3 turns");
})().catch(e=>{console.error(e);process.exitCode=1});

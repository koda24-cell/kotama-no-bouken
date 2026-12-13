"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const src = fs.readFileSync(path.join(__dirname,"..","battle-ext.js"),"utf8").split("/* SP damage chain pilot.")[1];
assert.ok(src);
const code = "/* SP damage chain pilot."+src;
let passed = 0;
function test(name,fn){fn();passed++;process.stdout.write("PASS "+name+"\n");}
const enemy = {id:"boss",hp:10000,maxHp:10000};
const member = {id:"other",hp:10000,maxHp:10000};
const actor = {id:"mage",hp:100};
const gunner = {id:"gunner",hp:100};
let party=[actor], log=[], pop=[];
const battleState = {turnCount:0,enemy,tutorialMode:false};
const context=vm.createContext({
  battleState,window:{},displayEnemyNode:()=>null,getCharacter:id=>party.find(p=>p.id===id),getParty:()=>party,
  isActionIncapacitated:()=>false,extHasStatus:(unit,s)=>!!unit.status?.includes(s),
  livingEnemyTargets:()=>[enemy,member].filter(x=>x.hp>0).map((ref,i)=>({kind:ref===enemy?"main":"member",ref})),
  enemyHpTotal:()=>enemy.hp+member.hp,enemyElementMultiplier:(unit,e)=>unit.immune===e?0:1,
  pushLog:s=>log.push(s),animatePartyIcon:()=>{},Math:Object.assign(Object.create(Math),{random:()=>.99}),
  applyDamageToEnemyTarget:(e,t,amount)=>{const dealt=Math.min(t.ref.hp,amount);t.ref.hp-=dealt;context.kotamaSpRecord(t.ref===enemy?"enemy":t.ref.id,dealt);return dealt;}
});
vm.runInContext(code,context);
context.kotamaSpPopup=(...args)=>pop.push(args);
context.kotamaSpTotal=()=>{};
function reset(){enemy.hp=member.hp=10000;enemy._brokenTurns=0;enemy.immune=null;enemy.status=[];actor._princessEnchant=null;party=[actor];battleState.turnCount=0;battleState.tutorialMode=false;context.window.kotamaAdminBattleSettings=null;log=[];pop=[];context.kotamaSpReset();}
function action(el,id="enemy",amount=100,kind="sp"){context.kotamaSpStart({side:"party",actorId:actor.id,kind,element:el});const t=id==="enemy"?enemy:member;t.hp-=amount;context.kotamaSpRecord(id,amount);context.kotamaSpFinish();}
test("single hit and real HP",()=>{reset();action("炎");assert.equal(enemy.hp,9900);assert.equal(pop.length,1);});
test("two elements trigger once; repeated element does not",()=>{reset();action("炎");action("氷");assert.equal(enemy.hp,9780);assert.match(log[0],/熱衝撃/);action("炎");assert.equal(enemy.hp,9680);});
test("six unique stages bounded",()=>{reset();for(const e of ["炎","氷","雷","聖","闇","突","斬撃"])action(e);assert.equal(log.length,5);assert.equal(enemy.hp,10000-700-275);});
test("targets independent",()=>{reset();action("炎");action("氷","other");assert.equal(log.length,0);});
test("turn resets chain",()=>{reset();action("炎");battleState.turnCount++;action("氷");assert.equal(log.length,0);});
test("normal / tutorial / admin unchanged",()=>{reset();action("炎","enemy",100,"normal");battleState.tutorialMode=true;action("氷");battleState.tutorialMode=false;context.window.kotamaAdminBattleSettings={oneHitKill:true};action("雷");assert.equal(pop.length,0);assert.equal(log.length,0);});
test("gunner follow-up once per turn; no recursion",()=>{reset();party.push(gunner);action("炎");action("炎");assert.equal(enemy.hp,9780);assert.equal(log.length,1);assert.equal(pop.length,3);});
test("enchant can add distinct element and reaction",()=>{reset();actor._princessEnchant={turns:3,element:"氷"};action("炎");assert.equal(enemy.hp,9865);assert.equal(pop.length,3);});
test("immunity blocks enchant",()=>{reset();enemy.immune="氷";actor._princessEnchant={turns:3,element:"氷"};action("炎");assert.equal(enemy.hp,9900);});
test("death prevents bonuses",()=>{reset();party.push(gunner);enemy.hp=100;action("炎");assert.equal(enemy.hp,0);assert.equal(log.length,0);});
test("critical multiplier only on active SP",()=>{reset();context.Math.random=()=>0;assert.equal(context.kotamaSpCritical(100),100);context.kotamaSpStart({side:"party",actorId:"mage",kind:"sp",element:"炎"});assert.equal(context.kotamaSpCritical(100),150);context.Math.random=()=>.99;context.kotamaSpFinish();});
test("all displayed amounts equal real HP loss",()=>{reset();party.push(gunner);actor._princessEnchant={turns:3,element:"氷"};action("炎");assert.equal(pop.reduce((n,p)=>n+p[1],0),10000-enemy.hp);});
process.stdout.write(passed+" tests passed\n");

"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"..","script.js"),"utf8");
const block=source.split("/* SP damage UI only:")[1].split("/* End SP damage UI only. */")[0];
const callbacks={}, timers=new Map();
let nextTimer=0;
class Node{
  constructor(){this.children=[];this.parentElement=null;this.className="";this.dataset={};this.style={setProperty:(k,v)=>{this.style[k]=v;}};}
  setAttribute(){}
  appendChild(n){n.remove();n.parentElement=this;this.children.push(n);return n;}
  remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null;}}
  contains(n){return this===n||this.children.some(c=>c.contains(n));}
  get firstElementChild(){return this.children[0];}
  querySelectorAll(sel){const match=n=>sel==="[data-enemy-id]"?n.dataset.enemyId!==undefined:sel.startsWith(".")?n.className.split(" ").includes(sel.slice(1)):false;return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(sel)]);}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  getBoundingClientRect(){return {left:0,top:0,width:400,height:240};}
}
const host=new Node(),unit=new Node(),partyNode=new Node();unit.dataset.enemyId="m1";host.appendChild(unit);
const doc={createElement:()=>new Node(),addEventListener:(name,cb)=>callbacks[name]=cb};
const ctx=vm.createContext({document:doc,displayEnemyNode:()=>host,getCharacter:()=>({id:"mage"}),getCharacterSkills:()=>[{id:"ice",xj:{element:"氷"}}],getWeaponPhysicalElement:()=>"斬撃",setTimeout:cb=>{timers.set(++nextTimer,cb);return nextTimer;},clearTimeout:id=>timers.delete(id)});
vm.runInContext("/* SP damage UI only:"+block,ctx);
const sp={side:"party",kind:"sp",actorId:"mage",skillId:"ice"}, normal={side:"party",kind:"normal"};
const send=(name,detail)=>callbacks["battle:"+name]({detail});
const hit=(amount,extra={})=>send("damage:applied",{side:"enemy",targetId:"m1",amount,action:sp,...extra});
const hits=()=>host.querySelectorAll(".sp-damage-hit");
const total=()=>host.querySelector(".sp-damage-total");
const reset=()=>send("start",{});
let n=0;function test(name,fn){reset();fn();n++;process.stdout.write("PASS "+name+"\n");}
test("SP individual real hits and totals",()=>{send("action:start",sp);hit(120);hit(45);assert.equal(hits().length,2);assert.equal(total().children[1].textContent,"165");assert.equal(total().children[2].textContent,"2 HIT");});
test("ordinary attack no overlay",()=>{send("action:start",normal);hit(10,{action:normal});assert.equal(hits().length,0);});
test("miss and status excluded",()=>{send("action:start",sp);hit(0);hit(10,{statusDamage:true});assert.equal(hits().length,0);});
test("enemy to party excluded",()=>{send("action:start",sp);hit(100,{side:"party"});assert.equal(hits().length,0);});
test("legacy duplicate suppression only on enemy",()=>{send("action:start",sp);assert.equal(ctx.spDamageUiSuppress(host,"-50","damage"),false);hit(50);assert.equal(ctx.spDamageUiSuppress(host,"-50","damage"),true);assert.equal(ctx.spDamageUiSuppress(unit,"-50","damage"),true);assert.equal(ctx.spDamageUiSuppress(partyNode,"-50","damage"),false);assert.equal(ctx.spDamageUiSuppress(host,"MISS","miss"),false);assert.equal(ctx.spDamageUiSuppress(host,"+50","heal"),false);send("action:end",sp);assert.equal(ctx.spDamageUiSuppress(host,"-50","damage"),false);});
test("critical label only real metadata",()=>{send("action:start",sp);hit(120);hit(240,{critical:true});assert.equal(hits()[0].children.length,1);assert.equal(hits()[1].children[0].textContent,"CRITICAL!");assert.equal(hits()[1].children[1].textContent,"240!!");});
test("element color from existing skill",()=>{send("action:start",sp);hit(120);assert.equal(hits()[0].style["--sp-hit-color"],"#66eaff");});
test("24 active number cap with exact totals",()=>{send("action:start",sp);for(let i=0;i<30;i++)hit(10);assert.equal(hits().length,24);assert.equal(total().children[1].textContent,"300");assert.equal(total().children[2].textContent,"30 HIT");});
test("new action resets counter",()=>{send("action:start",sp);hit(10);send("action:end",sp);send("action:start",sp);hit(20);assert.equal(total().children[1].textContent,"20");assert.equal(total().children[2].textContent,"1 HIT");});
test("new battle and retreat remove overlay",()=>{send("action:start",sp);hit(10);send("end",{result:"retreat"});assert.equal(hits().length,0);assert.equal(total(),null);});
test("timed cleanup",()=>{send("action:start",sp);hit(10);for(const cb of timers.values())cb();assert.equal(hits().length,0);assert.equal(total(),null);});
process.stdout.write(n+" tests passed\n");

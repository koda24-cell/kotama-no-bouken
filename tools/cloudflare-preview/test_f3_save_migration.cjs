'use strict';
const assert=require('node:assert/strict');
const {migrateField}=require('./f3_save_migration.js');
const rows=['#######','#P.TG.#','#..S..#','#.?B..#','#######'];
const newRows=['########','#P.....#','#..TG..#','#...S..#','#.?B...#','########'];
const oldFloors=Array.from({length:3},()=>({map:rows,chests:[{gold:10}]}));
const layouts=Object.fromEntries(['7F','8F','9F'].map(k=>[k,{rows:newRows,h:newRows.map(r=>[...r].map(()=>0))}]));
const center=(x,y)=>({x:x*32+16,y:y*32+20});
const original={
 area:3,floor:2,x:99,y:99,positioned:true,dir:'up',
 flags:{'floor:3-2':true,'chest:3-0:3:1':true,'puzzle:a3':true,'side:a3':true},
 checkpoint:{area:3,floor:2,x:12,y:34},maps:{'3-0':'ab','1-0':'cd'},
 manualIcons:{'3-0':{'1,1':'test'},'1-0':{'1,1':'test'}},
 gatherUsed:{'gather:3-0:4:1':1},gatherTimes:{'gather:3-0:4:1':1000},
 discovered:['chest:3-0:3:1','gather:3-0:4:1','npc:3:statue']
};
const before=JSON.stringify(original);
const result=migrateField(original,oldFloors,layouts,center);
assert.equal(JSON.stringify(original),before);
assert.equal(result.flags['f3-layout-v4'],true);
assert.equal(result.flags['chest:3-0:3:2'],true);
assert.equal(result.flags['chest:3-0:3:1'],undefined);
assert.equal(result.flags['floor:3-2'],true);
assert.equal(result.flags['puzzle:a3'],true);
assert.equal(result.flags['side:a3'],true);
assert.equal(result.gatherUsed['gather:3-0:4:2'],1);
assert.equal(result.gatherTimes['gather:3-0:4:2'],1000);
assert.ok(result.discovered.includes('npc:3:statue'));
assert.ok(result.discovered.includes('chest:3-0:3:2'));
assert.deepEqual(result.maps,{'1-0':'cd'});
assert.deepEqual(result.manualIcons,{'1-0':{'1,1':'test'}});
assert.equal(result.floor,2);
assert.equal(result.positioned,false);
assert.deepEqual({x:result.x,y:result.y},center(1,1));
assert.equal(result.checkpoint.floor,2);
assert.deepEqual({x:result.checkpoint.x,y:result.checkpoint.y},center(4,4));
const elsewhere={...original,area:1,floor:0,checkpoint:{area:1,floor:0,x:11,y:12}};
const retained=migrateField(elsewhere,oldFloors,layouts,center);
assert.equal(retained.positioned,true);
assert.equal(retained.x,99);
assert.deepEqual(retained.checkpoint,elsewhere.checkpoint);
assert.throws(()=>migrateField(result,oldFloors,layouts,center),/not a legacy save/);
assert.throws(()=>migrateField({...original,flags:{...original.flags,'chest:3-0:99:99':true}},oldFloors,layouts,center),/unrecognized/);
assert.throws(()=>migrateField(original,oldFloors,{...layouts,'9F':{rows:newRows.map(r=>r.replace('S','.')),h:layouts['9F'].h}},center),/count mismatch/);
console.log('PASS migration fixtures: preservation, relocation, duplicate prevention, unsupported save rejection');

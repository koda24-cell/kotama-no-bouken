import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../../field/field-3d-view.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('const loadTimingEnabled ='),source.indexOf('const loader = new GLTFLoader();'));
let now=0;
const make=search=>{const ctx=vm.createContext({URLSearchParams,location:{search},performance:{now:()=>now},g:{}});vm.runInContext(helpers,ctx);return ctx;};
const off=make('');assert.equal(off.beginLoadTiming('a',1,1),null);assert.equal(off.loadTimingReport(),null);
const on=make('?f3dTiming=1'),t=on.beginLoadTiming('a',1,1);
on.g.loadingTiming=t;now=10;on.markLoadTiming(t,'assets');now=50;on.markLoadTiming(t,'map-ready');
on.addLoadTimingAsset(t,'attempts',1);on.addLoadTimingAsset(t,'bytes',100);
assert.equal(t.phases[1].intervalMs,40);assert.equal(t.assets.bytes,100);
now=55;on.closeLoadTiming(t,'complete');now=60;on.closeLoadTiming(t,'failed');assert.equal(t.status,'complete');assert.equal(t.phases.length,3);
const report=on.loadTimingReport();report.assets.bytes=0;assert.equal(t.assets.bytes,100);
for(const status of ['failed','aborted']){const bad=on.beginLoadTiming('b',2,1);on.closeLoadTiming(bad,status);assert.equal(bad.status,status);}
for(const label of ['shared-assets-ready','base-terrain','nature-decoration','daylight-decoration','map-ready','first-frame-start','first-frame-prepared','first-render-returned'])assert.ok(source.includes("'"+label+"'"));
assert.ok(!source.includes('g.renderer.getContext().finish('));
console.log('Muse timing helpers: unit/source assertions passed (not real GPU QA)');

// Run locally with existing Playwright + Chromium. Synthetic fixture; no deployment.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const pageHtml = execFileSync('python3',['-B','-c',`
import sys
sys.path.insert(0,'tools/cloudflare-preview')
from f3_normal_qa_entry import render
from test_f3_normal_qa_entry import INDEX, SCOPE
from pathlib import Path
scope=Path("release-scope.js").read_text(encoding="utf-8") + "\\nwindow.fixtureScope={limited:KotamaReleaseScope.limited,maxArea:KotamaReleaseScope.maxArea};"
print(render(INDEX, scope))
`],{encoding:'utf8'});
const server = createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(req.url.startsWith('/f3-normal-qa') ? pageHtml : '<!doctype html><title>ordinary fixture</title><script>'+readFileSync('release-scope.js','utf8')+'</script>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const ordinary=await browser.newContext();
  const p=await ordinary.newPage();
  await p.goto(base);
  assert.equal(await p.evaluate(()=>KotamaReleaseScope.allowedArea(3)),false);
  assert.equal(await p.evaluate(()=>KotamaReleaseScope.saveAllowed({field:{area:3}})),false);
  await p.evaluate(()=>localStorage.setItem('fantasyRpgSave','original-sentinel'));
  await p.goto(base+'/f3-normal-qa.html?qa=1');
  assert.equal(await p.evaluate(()=>window.fixtureReady),undefined);
  assert.equal(await p.evaluate(()=>localStorage.getItem('fantasyRpgSave')),'original-sentinel');
  await p.evaluate(()=>sessionStorage.setItem('kotamaF3CleanProfileQA','start'));
  await p.reload();
  assert.equal(await p.evaluate(()=>window.fixtureReady),undefined);
  assert.equal(await p.evaluate(()=>localStorage.getItem('fantasyRpgSave')),'original-sentinel');
  assert.match(await p.locator('#qa-status').innerText(),/停止/);
  const clean=await browser.newContext();
  const q=await clean.newPage();
  await q.goto(base);
  await q.evaluate(()=>sessionStorage.setItem('kotamaF3CleanProfileQA','start'));
  await q.goto(base+'/f3-normal-qa.html');
  await q.waitForFunction(()=>window.fixtureReady===true);
  assert.deepEqual(await q.evaluate(()=>window.fixtureScope),{limited:false,maxArea:3});
  assert.equal(await q.evaluate(()=>KotamaReleaseScope.allowedArea(3)),true);
  assert.equal(await q.evaluate(()=>KotamaReleaseScope.allowedArea(4)),false);
  assert.equal(await q.evaluate(()=>KotamaReleaseScope.saveAllowed({field:{area:3}})),true);
  await q.evaluate(()=>localStorage.setItem('fantasyRpgSave','synthetic-migration-fixture'));
  await q.reload();
  await q.waitForFunction(()=>window.fixtureReady===true);
  assert.equal(await q.evaluate(()=>localStorage.getItem('fantasyRpgSave')),'synthetic-migration-fixture');
  assert.equal(await p.evaluate(()=>localStorage.getItem('fantasyRpgSave')),'original-sentinel');
  console.log('PASS 3/3: no marker, dirty profile rejected, clean native storage survives reload; original sentinel unchanged');
  await ordinary.close();await clean.close();
} finally {
  if(browser) await browser.close();
  await new Promise(r=>server.close(r));
}

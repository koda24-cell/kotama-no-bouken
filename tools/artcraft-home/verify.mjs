import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('home-browser-evidence',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const records=[];
try {
 for(const viewport of [{width:1366,height:768},{width:844,height:390}]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:viewport.width<1000,hasTouch:viewport.width<1000});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/index.html?skipOpening',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof showScreen==='function'&&document.body.dataset.screen==='home',null,{timeout:90000});
  // A new game may legitimately begin with the tutorial command and focus.
  const initial=await page.locator('#start-button').innerText();
  assert.match(initial,/^(チュートリアル開始|冒険へ出発)$/);
  assert.match(await page.locator('#start-button').evaluate(el=>getComputedStyle(el).backgroundImage),/home-artcraft\/command.svg/);
  await page.evaluate(()=>{tutorialState.completed=true;tutorialState.started=false;tutorialState.phase='complete';tutorialClose();document.body.classList.remove('tutorial-home-focus','tutorial-active');showScreen('home');});

  await page.locator('#tutorial-overlay').waitFor({state:'hidden'});
  for(const name of ['command','nav','card','crest']){
   const response=await page.request.get('http://127.0.0.1:8000/assets/ui/home-artcraft/'+name+'.svg');
   assert.equal(response.status(),200);
  }
  const button=page.locator('#start-button');await button.waitFor({state:'visible'});
  assert.match(await button.evaluate(el=>getComputedStyle(el).backgroundImage),/home-artcraft\/command.svg/);
  assert.equal(await button.innerText(),initial); // Presentation does not change the game's command label.
  const nav=page.locator('#home-nav-slot .main-nav button');assert.equal(await nav.count(),5);
  const party=await page.locator('#home-party .home-poster-member').count();
  assert.ok(party>0);
  assert.ok(await page.locator('#home-party .home-poster-member .character-art img').evaluateAll(imgs=>imgs.every(i=>!getComputedStyle(i).filter.includes('brightness(0)'))));
  await button.scrollIntoViewIfNeeded();
  assert.ok(await button.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;}));
  const layout=await page.evaluate(()=>{
    const btn=document.querySelector('#start-button'),range=document.createRange();
    range.selectNodeContents(btn);
    const textRects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0);
    const br=btn.getBoundingClientRect();
    const cards=[...document.querySelectorAll('#home-party .home-poster-member')].map(card=>{
      const c=card.getBoundingClientRect(),label=card.querySelector('.home-member-label'),l=label.getBoundingClientRect();
      return {slot:card.dataset.homeSlot,width:c.width,height:c.height,labelInside:l.left>=c.left+c.width*.08-1&&l.right<=c.right-c.width*.08+1&&l.bottom<=c.bottom-c.height*.06+1,labelWidth:l.width};
    });
    return {lines:textRects.length,buttonTextFits:textRects.every(r=>r.left>=br.left&&r.right<=br.right),cards};
  });
  assert.equal(layout.lines,1,'Command label wraps');
  assert.ok(layout.buttonTextFits,'Command label clipped');
  assert.ok(layout.cards.every(c=>c.labelInside),'Card labels cross frame');
  await page.screenshot({path:'home-browser-evidence/home-'+viewport.width+'.png'});
  for(const name of ['formation','shop','training','settings']){
   const el=page.locator('#home-nav-slot .main-nav button[data-screen="'+name+'"]');
   await el.click();
   await page.waitForFunction(n=>document.body.dataset.screen===n,name);
   await page.evaluate(()=>showScreen('home'));
   await page.waitForFunction(()=>document.body.dataset.screen==='home');
  }
  assert.equal(await page.locator('#home-nav-slot .main-nav').count(),1);
  records.push({viewport,party,layout,errors});assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{fs.writeFileSync('home-browser-evidence/report.json',JSON.stringify(records,null,2));await browser.close();}

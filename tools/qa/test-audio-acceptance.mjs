import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const base = process.env.KOTAMA_SMOKE_URL || 'http://127.0.0.1:8000';
const results = [];
const closeEnough = (a,b) => typeof a==='number' && Math.abs(a-b)<1e-6;
const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1366,height:768},{width:844,height:390},{width:667,height:375}]) {
    const mobile=viewport.width<1000;
    const tab=await browser.newPage({viewport,screen:viewport,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
    const out={viewport,checks:[],errors:[]}; results.push(out);
    tab.on('pageerror',e=>out.errors.push(e.message));
    let frame;
    const check=async(name,fn)=>{
      try { const value=await fn(); out.checks.push({name,...value}); }
      catch(e){out.checks.push({name,status:'blocked',reason:String(e.message||e).slice(0,250)});}
    };
    const load=async()=>{
      await tab.goto(base+'/index.html?skipOpening',{waitUntil:'domcontentloaded',timeout:30000});
      frame=tab.mainFrame();
      if(mobile){await tab.locator('#kotama-mobile-game').waitFor({state:'attached'});frame=await (await tab.locator('#kotama-mobile-game').elementHandle()).contentFrame();}
      await frame.waitForFunction(()=>document.body.dataset.screen==='home',{},{timeout:10000});
      await frame.locator('#tutorial-overlay').waitFor({state:'hidden',timeout:10000});
    };
    const click=async(sel)=>{
      const loc=frame.locator(sel);
      if(mobile)await loc.tap({timeout:5000});else await loc.click({timeout:5000});
    };
    const settings=async()=>{
      await click('.main-nav button[data-screen="settings"]');
      await click('[data-settings-section="sound"]');
    };
    const volume=async(p,v)=>frame.locator('#'+p+'-volume').fill(String(v));
    const terms=async(screen)=>{
      const selector='#'+screen+' [data-audio-terms]';
      await click(selector);
      const data=await frame.evaluate(()=>{
        const d=$('audio-terms-dialog'),r=d.getBoundingClientRect(),t=d.textContent;
        return {open:d.open,within:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,prohibited:t.includes('抽出・保存')&&t.includes('別の作品や用途'),request:t.includes('本規約を守って'),response:t.includes('取り下げを要請'),credit:t.includes('Sunny day shopping')&&t.includes('Yuli Audio Craft')&&t.includes('照合中'),source:!!d.querySelector('a[href="https://dova-s.jp/bgm/detail/22156"]')};
      });
      await click('#audio-terms-dialog form button');
      const closed=await frame.evaluate(()=>!$('audio-terms-dialog').open);
      return {status:Object.values(data).every(Boolean)&&closed?'passed':'failed',data:{...data,closed}};
    };
    try {
      await check('title-audio-terms',async()=>{
        await tab.goto(base+'/index.html',{waitUntil:'domcontentloaded',timeout:30000});
        frame=tab.mainFrame();
        if(mobile){await tab.locator('#kotama-mobile-game').waitFor({state:'attached'});frame=await (await tab.locator('#kotama-mobile-game').elementHandle()).contentFrame();}
        await frame.locator('#opening.active').waitFor({state:'visible',timeout:10000});
        const url=await frame.evaluate(()=>[...document.scripts].find(s=>s.src.includes('/script.js'))?.src||'');
        if(!url.includes('v=20261219-shop-audio'))return {status:'failed',data:{scriptVersion:url}};
        return terms('opening');
      });
      await load(); await settings();
      await check('default-and-lock',async()=>{
        const data=await frame.evaluate(()=>({bgm:+$('bgm-volume').value,se:+$('se-volume').value,tracks:document.querySelectorAll('.track-preview').length,locked:document.querySelectorAll('.track-preview:disabled').length}));
        return {status:data.bgm===15&&data.se===20&&data.tracks===17&&data.locked===14?'passed':'failed',data};
      });
      await click('#settings-track-play');
      await check('synth-levels-real-web-audio',async()=>{
        const data=[];
        for(const p of [0,5,15,50,100]){
          await volume('bgm',p); await volume('se',p);
          data.push(await frame.evaluate(async p=>{
            const b=previewPlayback, a=b.gain.context.createAnalyser(); a.fftSize=2048;b.gain.connect(a);
            let sum=0,count=0,peak=0; const buf=new Float32Array(a.fftSize);
            for(let i=0;i<18;i++){await new Promise(r=>setTimeout(r,65));a.getFloatTimeDomainData(buf);
              for (const x of buf){sum+=x*x;count++;peak=Math.max(peak,Math.abs(x));}}
            b.gain.disconnect(a);
            const se=playSe('assets/se/home/決定ボタンを押す33');
            let sePlaying=false;try {await new Promise(r=>setTimeout(r,120));sePlaying=!!se&&!se.paused&&se.readyState>=2;}finally{se?.pause();}
            return {p,bgmLabel:$('bgm-volume-value').textContent,seLabel:$('se-volume-value').textContent,context:b.gain.context.state,gain:b.gain.gain.value,rmsDbfs:Math.round(20*Math.log10(Math.max(1e-12,Math.sqrt(sum/count)))*100)/100,peak,mediaVolume:se?.volume,sePlaying};
          },p));
        }
        return {status:data.every(x=>x.context==='running'&&closeEnough(x.gain,.021875*x.p/100)&&closeEnough(x.mediaVolume,x.p/600)&&x.bgmLabel===x.p+'%'&&x.seLabel===x.p+'%'&&x.sePlaying&&(x.p===0?x.peak<1e-7:x.peak>0))?'passed':'failed',data};
      });
      await check('synth-se-real-graph',async()=>{
        const data=[];
        for(const p of [0,5,15,50,100]){
          await volume('se',p);
          data.push(await frame.evaluate(async p=>{
            // Side tap a GainNode created by the REAL sound() function, in this isolated fixture only.
            stopPreview(false);stopBgm();lastMp3SeAt=-Infinity;prioritySoundUntil=0;
            const original=AudioNode.prototype.connect, taps=[];
            try {
              AudioNode.prototype.connect=function(...args){
                const ret=original.apply(this,args);
                if(this instanceof GainNode&&args[0]===this.context.destination){
                  const a=this.context.createAnalyser();a.fftSize=2048;original.call(this,a);taps.push(a);
                }
                return ret;
              };
              sound('select',true);
            } finally{AudioNode.prototype.connect=original;}
            let peak=0;const buf=new Float32Array(2048);
            for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,5));for(const a of taps){a.getFloatTimeDomainData(buf);for(const x of buf)peak=Math.max(peak,Math.abs(x));}}
            return {p,taps:taps.length,peak};
          },p));
        }
        return {status:data.every(x=>x.taps===1&&(x.p===0?x.peak<.0002:x.peak>0))?'passed':'failed',data};
      });
      await check('previous-next-stop-and-mute',async()=>{
        await click('#settings-track-next');
        const next=await frame.evaluate(()=>({selected:selectedSoundtrack,level:previewPlayback?.level,playing:!!previewPlayback}));
        await click('#settings-track-prev');
        const prev=await frame.evaluate(()=>({selected:selectedSoundtrack,playing:!!previewPlayback}));
        await click('#settings-track-play');
        const stop=await frame.evaluate(()=>({preview:!!previewPlayback,key:currentBgmKey}));
        await click('#bgm-toggle');await click('#se-toggle');
        const off=await frame.evaluate(()=>({bgm:!!bgmPlayback,preview:!!previewPlayback,se:!!playSe('assets/se/home/決定ボタンを押す33')}));
        await click('#bgm-toggle');await click('#se-toggle');
        return {status:next.selected==='normal'&&next.playing&&prev.selected==='home'&&prev.playing&&!stop.preview&&!off.bgm&&!off.preview&&!off.se?'passed':'failed',data:{next,prev,stop,off}};
      });
      await check('save-reload',async()=>{
        await volume('bgm',5);await volume('se',15);
        const saved=await frame.evaluate(()=>JSON.parse(localStorage.getItem('kotamaAudioSettings')));
        await load();await settings();
        const restored=await frame.evaluate(()=>({bgm:+$('bgm-volume').value,se:+$('se-volume').value,bgmGain:bgmPlayback?.gain?.gain.value,bgmOn:$('bgm-toggle').checked,seOn:$('se-toggle').checked}));
        return {status:saved?.bgmVolume===.05&&saved?.seVolume===.15&&restored.bgm===5&&restored.se===15&&restored.bgmOn&&restored.seOn?'passed':'failed',data:{saved,restored}};
      });
      await check('save-reload-disabled',async()=>{
        await click('#bgm-toggle');await click('#se-toggle');
        const saved=await frame.evaluate(()=>JSON.parse(localStorage.getItem('kotamaAudioSettings')));
        await load();await settings();
        const restored=await frame.evaluate(()=>({bgm:+$('bgm-volume').value,se:+$('se-volume').value,bgmOn:$('bgm-toggle').checked,seOn:$('se-toggle').checked,bgmPlaying:!!bgmPlayback}));
        await click('#bgm-toggle');await click('#se-toggle');
        return {status:saved?.bgmEnabled===false&&saved?.seEnabled===false&&!restored.bgmOn&&!restored.seOn&&!restored.bgmPlaying&&restored.bgm===5&&restored.se===15?'passed':'failed',data:{saved,restored}};
      });
      await check('landscape-ui',async()=>{
        const data=await frame.evaluate(()=>({width:innerWidth,height:innerHeight,controls:['bgm-volume','se-volume','settings-track-play','settings-track-prev','settings-track-next'].map(id=>{const e=$(id),r=e.getBoundingClientRect();return {id,x:r.x,y:r.y,w:r.width,h:r.height,withinX:r.x>=-1&&r.right<=innerWidth+1,withinY:r.y>=-1&&r.bottom<=innerHeight+1};})}));
        // Separate visible-on-screen from scrollable: do not silently pass clipped controls.
        return {status:data.controls.every(x=>x.w>0&&x.h>0&&x.withinX&&x.withinY)?'passed':'failed',data};
      });
      await check('real-hub-transitions',async()=>{
        await click('#settings-track-play');
        await click('.main-nav button[data-screen="home"]');
        const home=await frame.evaluate(()=>({key:currentBgmKey,preview:!!previewPlayback}));
        await click('.main-nav button[data-screen="shop"]');
        await frame.waitForFunction(()=>bgmPlayback?.audio?.readyState>=2&&bgmPlayback.audio.currentTime>0,{},{timeout:15000});
        const shop=await frame.evaluate(()=>({key:currentBgmKey,preview:!!previewPlayback,path:decodeURI(bgmPlayback.audio.currentSrc),loop:bgmPlayback.audio.loop,paused:bgmPlayback.audio.paused,duration:bgmPlayback.audio.duration,gain:bgmPlayback.gain?.gain.value??bgmPlayback.audio.volume}));
        await check('shop-audio-terms',()=>terms('shop'));
        await settings();
        const s=await frame.evaluate(()=>({key:currentBgmKey,preview:!!previewPlayback}));
        return {status:home.key==='home'&&!home.preview&&shop.key==='shop'&&!shop.preview&&shop.path.endsWith('Sunny_day_shopping.mp3')&&shop.loop&&!shop.paused&&shop.duration>120&&closeEnough(shop.gain,.01)&&s.key==='normal'&&!s.preview?'passed':'failed',data:{home,shop,settings:s}};
      });
      await check('settings-audio-terms',()=>terms('settings'));
      await check('shop-track-preview-levels-loop',async()=>{
        await frame.locator('.track-preview[data-track="shop"]').check({timeout:5000});
        await frame.waitForFunction(()=>previewPlayback?.audio?.readyState>=2&&previewPlayback.audio.currentTime>0,{},{timeout:15000});
        const data=[];
        for(const p of [0,5,15,50,100]){
          await volume('bgm',p);
          data.push(await frame.evaluate(p=>({p,gain:previewPlayback.gain?.gain.value??previewPlayback.audio.volume,paused:previewPlayback.audio.paused,seconds:previewPlayback.audio.currentTime}),p));
        }
        const media=await frame.evaluate(async()=>{
          const a=previewPlayback.audio,d=a.duration;
          a.currentTime=d-.20;let wrapped=false;const deadline=performance.now()+3500;
          while(performance.now()<deadline){await new Promise(r=>setTimeout(r,60));if(a.currentTime<2&&!a.seeking){wrapped=true;break;}}
          return {path:decodeURI(a.currentSrc),duration:d,loop:a.loop,wrapped,paused:a.paused};
        });
        await click('#settings-track-play');
        const stopped=await frame.evaluate(()=>!previewPlayback&&currentBgmKey==='normal');
        return {status:media.path.endsWith('Sunny_day_shopping.mp3')&&media.loop&&media.wrapped&&!media.paused&&stopped&&data.every(x=>closeEnough(x.gain,.2*x.p/100)&&!x.paused&&x.seconds>0)?'passed':'failed',data:{levels:data,media,stopped}};
      });
      if(!mobile){
        await check('mp3-soundtrack-all-15-loop',async()=>{
          // Unlock ONLY in this throwaway local browser; this is playback coverage, not unlock-progression proof.
          const keys=await frame.evaluate(()=>{for(const k of BGM_TRACK_KEYS)bgmUnlocks[k]=true;renderBgmUnlocks();return BGM_TRACK_KEYS.filter(k=>!['home','normal'].includes(k));});
          await volume('bgm',100);const data=[];
          for(const key of keys){
            try {
              await frame.locator('.track-preview[data-track="'+key+'"]').check({timeout:3000});
              await frame.waitForFunction(()=>previewPlayback?.audio?.readyState>=2&&previewPlayback.audio.currentTime>0,{},{timeout:10000});
              const item=await frame.evaluate(async key=>{
                const b=previewPlayback,a=b.audio,d=a.duration;
                const gain=b.gain?.gain.value??a.volume;
                a.currentTime=Math.max(0,d-.20);
                const deadline=performance.now()+2500;let wrapped=false;
                while(performance.now()<deadline){await new Promise(r=>setTimeout(r,60));if(a.currentTime<2&&!a.seeking){wrapped=true;break;}}
                return {key,loaded:!!a.currentSrc,duration:d,gain,loop:a.loop,wrapped,paused:a.paused};
              },key); data.push(item);
            }catch(e){data.push({key,blocked:String(e.message||e).slice(0,120)});}
          }
          return {status:data.length===15&&data.every(x=>x.loaded&&x.loop&&x.wrapped&&!x.paused&&x.gain>0)?'passed':'failed',data};
        });
        await check('all-18-source-se-playback',async()=>{
          await volume('se',100);
          const names=["assets/se/bukikyouka/決定ボタンを押す10.mp3","assets/se/haiboku/おやすみ.mp3","assets/se/home/決定ボタンを押す33.mp3","assets/se/senntou/ダメージ.mp3","assets/se/senntou/打撃音_3.mp3","assets/se/senntou/斬撃音.mp3","assets/se/senntou/決定ボタンを押す15.mp3","assets/se/shop/決定ボタンを押す14.mp3","assets/se/syouri/アイテムを入手2.mp3","assets/se/tekikoudou/16bitアタック.mp3","assets/se/tekikoudou/スライムの攻撃.mp3","assets/se/tekikoudou/ドラゴンが火を吐く.mp3","assets/se/tekikoudou/ドラゴンの鳴き声1.mp3","assets/se/tekikoudou/ドラゴンの鳴き声2.mp3","assets/se/unionskill/キラーン！.mp3","assets/se/unionskill/居合抜き1.mp3","assets/se/unionskill/聖魔法.mp3","assets/se/レトロアクション.mp3"];
          const data=[];
          for(const file of names){
            try{
              data.push(await frame.evaluate(async file=>{
                const a=playSe(file);const until=performance.now()+2500;
                while(a&&performance.now()<until&&a.readyState<2){await new Promise(r=>setTimeout(r,30));}
                const row={file,ready:a?.readyState??0,volume:a?.volume,paused:a?.paused,error:a?.error?.code??null};
                a?.pause();return row;
              },file));
            }catch(e){data.push({file,blocked:String(e.message||e).slice(0,120)});}
          }
          return {status:data.length===18&&data.every(x=>x.ready>=2&&!x.paused&&x.error===null&&closeEnough(x.volume,1/6))?'passed':'failed',data};
        });
        await check('mp3-volume-real-graph',async()=>{
          await frame.locator('.track-preview[data-track="arc"]').check({timeout:3000});
          await frame.waitForFunction(()=>previewPlayback?.audio?.readyState>=2,{},{timeout:10000});
          const data=[];
          for(const p of [0,5,15,50,100]){
            await volume('bgm',p);
            data.push(await frame.evaluate(async p=>{
              const b=previewPlayback,a=b.audio,an=b.gain.context.createAnalyser();an.fftSize=2048;b.gain.connect(an);a.currentTime=10;
              await new Promise(r=>setTimeout(r,350));
              const buf=new Float32Array(an.fftSize);let sum=0,count=0,peak=0;
              for(let i=0;i<8;i++){await new Promise(r=>setTimeout(r,35));an.getFloatTimeDomainData(buf);for(const x of buf){sum+=x*x;count++;peak=Math.max(peak,Math.abs(x));}}
              b.gain.disconnect(an);return {p,gain:b.gain.gain.value,rmsDbfs:Math.round(20*Math.log10(Math.max(1e-12,Math.sqrt(sum/count)))*100)/100,peak};
            },p));
          }
          return {status:data.every(x=>closeEnough(x.gain,.65625*x.p/100)&&(x.p===0?x.peak<1e-7:x.peak>0))?'passed':'failed',data};
        });
        await check('all-five-field-media-loop',async()=>{
          await volume('bgm',100);
          const data=[];
          for(const area of [1,2,3,4,5]) {
            try {
              await frame.evaluate(area=>{stopPreview(false);stopBgm();state.screen='field';fieldState.area=area;startBgm();},area);
              await frame.waitForFunction(()=>bgmPlayback?.audio?.readyState>=2&&bgmPlayback.audio.currentTime>0,{},{timeout:8000});
              const row=await frame.evaluate(async area=>{
                const b=bgmPlayback,a=b.audio,d=a.duration;
                a.currentTime=d-.20;let wrapped=false;const deadline=performance.now()+2500;
                while(performance.now()<deadline){await new Promise(r=>setTimeout(r,60));if(a.currentTime<2&&!a.seeking){wrapped=true;break;}}
                return {area,key:currentBgmKey,duration:d,loop:a.loop,wrapped,paused:a.paused,gain:b.gain?.gain.value??a.volume};
              },area); data.push(row);
            }catch(e){data.push({area,blocked:String(e.message||e).slice(0,200)});}
          }
          await frame.evaluate(()=>{stopBgm();state.screen='settings';startBgm();});
          return {status:data.length===5&&data.every(x=>x.loop&&x.wrapped&&!x.paused&&closeEnough(x.gain,.2))?'passed':'failed',data};
        });
        await check('actual-field-encounter-return-story',async()=>{
          // Existing gameplay functions on isolated new game. Entry uses test-only adminSkip to avoid lengthy story; no production save.
          await frame.evaluate(async()=>{stopPreview(false);showScreen('home');await fieldEnterArea(1,{adminSkip:true,fromHome:true});});
          await frame.waitForFunction(()=>document.body.dataset.screen==='field'&&currentBgmKey==='field1'&&bgmPlayback?.audio?.readyState>=2,{},{timeout:12000});
          const field=await frame.evaluate(()=>({screen:document.body.dataset.screen,key:currentBgmKey,playing:!bgmPlayback.audio.paused,slot:fieldState.area}));
          const enemy=await frame.evaluate(()=>{const id=fieldPickEnemyId();if(!id)throw Error('no encounter candidate');fieldStartEncounterBattle(id);return id;});
          await frame.waitForFunction(()=>document.body.dataset.screen==='battle'&&currentBgmKey==='normal'&&!battleState.busy,{},{timeout:15000});
          const battle=await frame.evaluate(()=>({screen:document.body.dataset.screen,key:currentBgmKey,encounter:battleState.encounterMode,entity:battleState.enemy?.name,connected:!!bgmPlayback?.gain}));
          await frame.evaluate(()=>fieldReturnFromBattle({retreat:true}));
          await frame.waitForFunction(()=>document.body.dataset.screen==='field'&&currentBgmKey==='field1'&&bgmPlayback?.audio?.readyState>=2,{},{timeout:12000});
          const back=await frame.evaluate(()=>({screen:document.body.dataset.screen,key:currentBgmKey,playing:!bgmPlayback.audio.paused}));
          await frame.evaluate(()=>{fieldLeaveToHome('');openEvent(stageEvents.find(e=>e.id==='forest-intro'));});
          await frame.waitForFunction(()=>!!activeEvent&&storyPlayback?.audio?.readyState>=2,{},{timeout:12000});
          const story=await frame.evaluate(()=>({modal:!$('story-event').hidden,key:activeEvent?.id,story:!storyPlayback.audio.paused,bgm:!!bgmPlayback}));
          await click('#story-event');
          await frame.waitForFunction(()=>!activeEvent&&!fadingStoryPlayback&&currentBgmKey==='home',{},{timeout:8000});
          const home=await frame.evaluate(()=>({screen:document.body.dataset.screen,key:currentBgmKey,story:!!storyPlayback}));
          return {status:field.playing&&battle.encounter&&battle.connected&&back.playing&&story.modal&&story.story&&!story.bgm&&!home.story&&home.key==='home'?'passed':'failed',data:{field,enemy,battle,back,story,home}};
        });
        await check('field-story-battle-audio-routing',async()=>{
          // Isolated fixture exercises the real routing functions; it does not certify actual exploration/combat progression.
          const data=await frame.evaluate(async()=>{
            stopPreview(false);stopBgm();const rows=[];
            for(const area of [1,2,3,4,5]){
              state.screen='field';fieldState.area=area;startBgm();
              const a=bgmPlayback?.audio;await new Promise(r=>setTimeout(r,100));
              rows.push({kind:'field',area,key:currentBgmKey,path:a?.src,gain:bgmPlayback?.level,loop:a?.loop});
            }
            state.screen='battle';battleState.encounterMode=true;startBgm();rows.push({kind:'encounter',key:currentBgmKey,level:bgmPlayback?.level});
            stopBgm();startStoryBgm();rows.push({kind:'story',path:storyPlayback?.audio?.src,level:storyPlayback?.level,loop:storyPlayback?.audio?.loop});
            stopStoryBgm();state.screen='opening';startBgm();rows.push({kind:'title',key:currentBgmKey,playing:!!bgmPlayback});
            state.screen='settings';startBgm();return rows;
          });
          return {status:data.filter(x=>x.kind==='field').every(x=>x.path&&x.loop&&x.gain===.2)&&data.find(x=>x.kind==='encounter')?.key==='normal'&&data.find(x=>x.kind==='story')?.level===.27&&!data.find(x=>x.kind==='title')?.playing?'passed':'failed',data};
        });
      }
    }catch(e){out.checks.push({name:'startup',status:'blocked',reason:String(e.message||e).slice(0,250)});}
    finally{await tab.close();}
  }
} finally{await browser.close();}
const report={timestamp:new Date().toISOString(),results};
fs.mkdirSync('qa-output',{recursive:true});
fs.writeFileSync(path.join('qa-output','audio-acceptance.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
if(results.some(x=>x.errors.length||x.checks.some(y=>y.status!=='passed')))process.exitCode=1;

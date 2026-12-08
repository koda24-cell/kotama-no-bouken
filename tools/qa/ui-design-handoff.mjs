import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT=1500;
const styles=['display','position','flexDirection','flexWrap','justifyContent','alignItems','gridTemplateColumns','gap','paddingTop','paddingRight','paddingBottom','paddingLeft','fontFamily','fontSize','fontWeight','lineHeight','textAlign','color','backgroundColor','borderTopColor','borderTopWidth','borderRadius','opacity','overflowX','overflowY','objectFit'];
const safeName=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(s)?s:null;
const rect=r=>{
  assert.ok(r&&['x','y','width','height'].every(k=>Number.isFinite(r[k])));
  assert.ok(r.width>=0&&r.height>=0);
  return Object.fromEntries(['x','y','width','height'].map(k=>[k,Math.round(r[k]*100)/100]));
};
export function normalize(data){
  assert.ok(Array.isArray(data.nodes)&&data.nodes.length>0&&data.nodes.length<=LIMIT);
  assert.equal(typeof data.truncated,'boolean');
  const seen=new Set();
  const nodes=data.nodes.map((n,i)=>{
    assert.equal(n.index,i);
    assert.ok(i===0?n.parent===null:seen.has(n.parent));
    seen.add(i);
    const style={};
    for(const key of styles){
      const value=n.style?.[key];
      // No arbitrary attributes, CSS URLs, input values, or text content.
      if(typeof value==='string'&&value.length<=240&&!/url\s*\(|https?:|data:|blob:/i.test(value))style[key]=value;
    }
    return {index:i,parent:n.parent,tag:safeName(n.tag),id:safeName(n.id),
      classes:Array.isArray(n.classes)?n.classes.map(safeName).filter(Boolean).slice(0,12):[],
      role:safeName(n.role),rect:rect(n.rect),style,
      kind:['image','canvas','text','control','container'].includes(n.kind)?n.kind:'container'};
  });
  return {truncated:data.truncated,viewport:rect(data.viewport),nodes};
}
export async function writeDesignHandoff({tab,page,viewport,name,captureDir}){
  assert.match(name,/^[a-z0-9-]+$/);
  for(const url of [tab.url(),page.url()]){
    const u=new URL(url);
    assert.ok(['http:','https:'].includes(u.protocol)&&['127.0.0.1','localhost','[::1]'].includes(u.hostname),'local fixture only');
  }
  const raw=await page.evaluate(({limit,styles})=>{
    const nodes=[];let truncated=false;
    const root=document.querySelector('.game');
    if(!root)throw Error('game root missing');
    const visit=(el,parent)=>{
      const s=getComputedStyle(el);
      if(el.hidden||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return;
      if(nodes.length>=limit){truncated=true;return;}
      const r=el.getBoundingClientRect(),index=nodes.length;
      const tag=el.tagName.toLowerCase();
      const kind=tag==='img'?'image':tag==='canvas'?'canvas':
        ['button','input','select','textarea'].includes(tag)?'control':
        [...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())?'text':'container';
      nodes.push({index,parent,tag,id:el.id,classes:[...el.classList],role:el.getAttribute('role'),
        rect:{x:r.x,y:r.y,width:r.width,height:r.height},
        style:Object.fromEntries(styles.map(k=>[k,s[k]])),kind});
      for(const child of el.children)visit(child,index);
    };
    visit(root,null);
    return {nodes,truncated,viewport:{x:0,y:0,width:innerWidth,height:innerHeight}};
  },{limit:LIMIT,styles});
  const payload=normalize(raw);
  const iframe=page===tab.mainFrame()?null:await tab.locator('#kotama-mobile-game').boundingBox();
  if(page!==tab.mainFrame())assert.ok(iframe,'mobile iframe missing');
  const output={version:1,screen:name,outerViewport:rect({x:0,y:0,...viewport}),
    coordinateSpace:'game-frame CSS pixels; iframe outer bounds are separate; do not assume 1:1 scaling',
    iframe:iframe?rect(iframe):null,...payload};
  const filename=viewport.width+'x'+viewport.height+'-'+name+'.structure.json';
  writeFileSync(path.join(captureDir,filename),JSON.stringify(output,null,2)+'\n',{flag:'wx'});
  assert.ok(!payload.truncated,'structure limit exceeded; incomplete output');
  return {count:payload.nodes.length,truncated:payload.truncated};
}
export function selfTest(){
  const root={index:0,parent:null,tag:'div',id:'game',classes:['game'],kind:'container',rect:{x:0,y:0,width:20,height:20},style:{color:'rgb(1, 2, 3)',fontFamily:'url(secret)',backgroundImage:'url(secret)'},value:'private',text:'secret',src:'secret'};
  const input={nodes:[root,{...root,index:1,parent:0,tag:'button'}],viewport:root.rect,truncated:false};
  const out=normalize(input);
  assert.equal(out.nodes.length,2);
  assert.deepEqual(out.nodes[0].style,{color:'rgb(1, 2, 3)'});
  assert.ok(!JSON.stringify(out).includes('secret')&&!('value' in out.nodes[0]));
  assert.throws(()=>normalize({...input,nodes:[root,{...root,index:1,parent:9}]}));
  assert.throws(()=>normalize({...input,nodes:[{...root,rect:{...root.rect,width:-1}}]}));
  assert.throws(()=>normalize({...input,nodes:Array(1501).fill(root)}));
  assert.equal(normalize({...input,truncated:true}).truncated,true);
  return '6 structure fixture checks passed';
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)&&process.argv.includes('--self-test'))console.log(selfTest());

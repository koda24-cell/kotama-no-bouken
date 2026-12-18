/* Legacy save conversion for authenticated normal V4 only. No private layout data here. */
(function(root){
  'use strict';
  const flag='f3-layout-v4', backupPrefix='kotamaF3MigrationBackup:';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const cells=(rows,c)=>rows.flatMap((row,y)=>[...row].flatMap((v,x)=>v===c?[[x,y]]:[]));
  const coordinateKey=(kind,f,p)=>kind+':3-'+f+':'+p[0]+':'+p[1];
  const coordRecord=/^(chest|gather|save|sign):3-[012]:/;
  const mapRecord=/^3-[012](?::\d+)?$/;
  const walkable=c=>'.,_Pw=o/*'.includes(c||'\0');
  function start(rows){
    for(const c of ['P','E','<']){const p=cells(rows,c);if(p.length===1)return p[0];}
    throw Error('migration start unavailable');
  }
  function checkpoint(layout){
    const lamps=cells(layout.rows,'S');
    if(lamps.length!==1)throw Error('migration checkpoint unavailable');
    const [x,y]=lamps[0], h=layout.h[y][x];
    for(const [xx,yy]of [[x,y+1],[x-1,y],[x+1,y],[x,y-1]]){
      const c=layout.rows[yy]?.[xx];
      if(walkable(c)&&layout.h[yy]?.[xx]===h)return [xx,yy];
    }
    throw Error('migration checkpoint has no safe adjacent tile');
  }
  function migrateField(source,oldFloors,layouts,center){
    if(!source||typeof source!=='object'||source.flags?.[flag]===true)throw Error('not a legacy save');
    const result=copy(source),aliases=new Map();
    const oldKeys=new Set(),newKeys=new Set();
    const fields=['7F','8F','9F'];
    for(let f=0;f<3;f++){
      const old=oldFloors[f],next=layouts[fields[f]];
      if(!old?.map||!next?.rows)throw Error('migration layout missing');
      for(const [kind,c]of [['chest','T'],['gather','G'],['save','S'],['sign','?']]){
        const a=cells(old.map,c), b=cells(next.rows,c);
        if(a.length>b.length||(kind==='chest'&&b.length>(old.chests||[]).length))throw Error('migration reward or object count mismatch');
        for(let i=0;i<a.length;i++){
          const from=coordinateKey(kind,f,a[i]),to=coordinateKey(kind,f,b[i]);
          if(oldKeys.has(from)||newKeys.has(to))throw Error('ambiguous migration keys');
          oldKeys.add(from);newKeys.add(to);aliases.set(from,to);
        }
      }
    }
    function key(k){
      if(!coordRecord.test(k))return k;
      if(!aliases.has(k))throw Error('unrecognized legacy coordinate record');
      return aliases.get(k);
    }
    function dictionary(input){
      const out={};
      for(const [k,v]of Object.entries(input||{})){
        const next=key(k);
        if(Object.hasOwn(out,next))throw Error('migration key collision');
        out[next]=v;
      }
      return out;
    }
    result.flags=dictionary(result.flags);result.flags[flag]=true;
    result.gatherUsed=dictionary(result.gatherUsed);
    result.gatherTimes=dictionary(result.gatherTimes);
    result.discovered=[...new Set((result.discovered||[]).map(key))];
    // The full unmodified pre-migration game is stored separately before any live changes.
    // Old coordinate-based minimap bits and annotations cannot be applied to new geometry.
    for(const prop of ['maps','manualIcons']){
      result[prop]=Object.fromEntries(Object.entries(result[prop]||{}).filter(([k])=>!mapRecord.test(k)));
    }
    if(Number(result.area)===3){
      const layout=layouts[fields[Number(result.floor)]];
      if(!layout)throw Error('legacy floor invalid');
      Object.assign(result,center(...start(layout.rows)),{positioned:false});
    }
    if(Number(result.checkpoint?.area)===3){
      const layout=layouts[fields[Number(result.checkpoint.floor)]];
      if(!layout)throw Error('legacy checkpoint floor invalid');
      Object.assign(result.checkpoint,center(...checkpoint(layout)));
    }
    return result;
  }

  if(typeof module==='object'&&module.exports){module.exports={migrateField};return;}
  const api=root.KotamaF3Normal;
  if(!api)return;
  function backup(game,kind){
    let i=0,key;
    do{key=backupPrefix+Date.now()+':'+i++;}while(localStorage.getItem(key)!==null);
    const raw=JSON.stringify({kind,savedAt:new Date().toISOString(),game});
    localStorage.setItem(key,raw);
    if(localStorage.getItem(key)!==raw)throw Error('backup verification failed');
    return key;
  }
  function backups(){
    const list=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(backupPrefix))continue;
      try{const d=JSON.parse(localStorage.getItem(key));if(d.kind==='legacy'&&d.game?.field&&!d.game.field.flags?.[flag])list.push({key,savedAt:d.savedAt});}catch{}
    }
    return list.sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)));
  }
  function migrate(){
    if(state.screen!=='home'||!api.available||api.normal()||!api.legacyProgress())return false;
    if(!root.confirm('第3層 霧に沈む遺跡街をV4へ切り替えます。現在のセーブを丸ごとバックアップし、宝箱・採集・解放済みの階・イベントは引き継ぎます。地形が異なるため第3層の踏破地図と手書きマークは新地図では未探索となり、同じ階の開始地点から再開します。続けますか？'))return false;
    let original,changed=false;
    try{
      original=createSaveData();
      const next=migrateField(original.field,FIELD_AREAS[3].floors,api.layoutData(),fieldTileCenter);
      backup(original,'legacy');
      changed=true;fieldDeserialize(next);
      if(!api.normal()||!fieldArea(3,0).floor.ruinsV4)throw Error('migration state failed');
      if(next.checkpoint&&["area","floor","x","y"].some(k=>fieldState.checkpoint?.[k]!==next.checkpoint[k]))throw Error('migration checkpoint failed');
      for(const [k,v]of Object.entries(next.flags))if(v===true&&!fieldState.flags[k])throw Error('migration flag lost');
      if(!persistAutoSave())throw Error('migration save failed');
      return true;
    }catch(_){
      if(changed&&original)try{fieldDeserialize(original.field);}catch{}
      root.alert('移行できませんでした。現在のセーブは切り替えていません。');
      return false;
    }
  }
  function restore(key){
    if(state.screen!=='home')return false;
    let current,changed=false;
    try{
      const record=JSON.parse(localStorage.getItem(key)||'null');
      if(record?.kind!=='legacy'||!record.game?.field||record.game.field.flags?.[flag])return false;
      if(!root.confirm('選んだ移行前のバックアップに戻します。現在のセーブも別途バックアップしてから復元します。続けますか？'))return false;
      current=createSaveData();backup(current,'before-restore');
      changed=true;
      if(!loadGame(record.game)||!persistAutoSave())throw Error('restore failed');
      return true;
    }catch(_){
      if(changed&&current)try{loadGame(current);}catch{}
      root.alert('復元できませんでした。保存済みデータは上書きしていません。');
      return false;
    }
  }
  api.addMigrationControls=function(box){
    if(!api.available||state.screen!=='home'||api.use()&&!api.normal())return;
    const section=document.createElement('div');
    section.className='stage-select-card';
    function button(label,callback){
      const b=document.createElement('button');b.type='button';b.className='secondary-button';b.textContent=label;
      b.onclick=()=>{if(callback()){fieldOpenFloorSelect();setSystemMessage('第3層 霧に沈む遺跡街のセーブを切り替えました。');}};
      section.append(b);
    }
    if(!api.normal()&&api.legacyProgress())button('第3層 霧に沈む遺跡街をV4へ移行（バックアップ付き）',migrate);
    try{
      for(const record of backups().slice(0,5))button('移行前のセーブを復元 '+new Date(record.savedAt).toLocaleString('ja-JP'),()=>restore(record.key));
    }catch{}
    if(section.childElementCount)box.append(section);
  };
})(globalThis);

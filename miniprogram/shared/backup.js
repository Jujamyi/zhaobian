(function(root){
  const Pets=typeof module!=='undefined'&&module.exports?require('./pets'):root.Pets;
  const Planet=typeof module!=='undefined'&&module.exports?require('./planet'):root.PetPlanet;
  const maxBytes=2*1024*1024;
  function stamp(value){return typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;}
  function checkSize(text){if(typeof text!=='string'||text.length>maxBytes)throw new Error('备份文件需为不超过2 MB的JSON文本');let bytes=0;for(const c of text){const n=c.codePointAt(0);bytes+=n<128?1:n<2048?2:n<65536?3:4;}if(bytes>maxBytes)throw new Error('备份文件不能超过2 MB');}
  function records(input){
    if(!input||input.version!==1||!Array.isArray(input.pets)||!Array.isArray(input.events)||!Array.isArray(input.memorials))throw new Error('备份档案格式不完整');
    const textFields=(item,fields)=>{if(!item||fields.some(k=>typeof item[k]!=='string'))throw new Error('备份文字或日期字段格式错误');};
    const event=e=>{textFields(e,['type','date','note']);if(e.type==='weight'?typeof e.weight!=='number':e.weight!==null)throw new Error('备份体重字段格式错误');};
    input.pets.forEach(p=>textFields(p,['id','name','species','breed','birthday']));
    input.events.forEach(e=>{textFields(e,['id','petId']);event(e);});
    input.memorials.forEach(m=>{textFields(m,['id','petId','title','message','createdAt','updatedAt']);if(!stamp(m.createdAt)||!stamp(m.updatedAt))throw new Error('纪念页备份时间格式错误');if(!Array.isArray(m.memories))throw new Error('备份回忆格式错误');m.memories.forEach(e=>{textFields(e,['sourceEventId']);event(e);});});
    const data={version:1,pets:input.pets,events:input.events,memorials:input.memorials};
    return Pets.createStore({getItem:()=>JSON.stringify(data)}).snapshot();
  }
  function validate(input){
    if(!input||input.format!=='zhaobian-backup'||input.version!==1||input.scope!=='pets-and-planet'||!stamp(input.createdAt)||!input.data)throw new Error('无法识别此备份文件或备份版本');
    const data=records(input.data.records),style=input.data.appearance;if(!style||style.version!==1)throw new Error('备份外观格式错误');
    return {format:'zhaobian-backup',version:1,scope:'pets-and-planet',createdAt:input.createdAt,data:{records:data,appearance:Planet.validateStyle(style)}};
  }
  function parse(text){checkSize(text);let input;try{input=JSON.parse(text.replace(/^\uFEFF/,''));}catch(error){throw new Error('文件不是有效的JSON备份');}return validate(input);}
  function summary(backup){const r=backup.data.records;return {pets:r.pets.length,events:r.events.length,memorials:r.memorials.length,createdAt:backup.createdAt,theme:Planet.themes.find(t=>t.id===backup.data.appearance.theme).label,decoration:Planet.decorations.find(d=>d.id===backup.data.appearance.decoration).label};}
  function createService(adapter){
    const petStore=Pets.createStore(adapter),styleStore=Planet.createStyleStore(adapter);
    function exportFile(){const snapshot=petStore.snapshot();const data={records:{version:1,pets:snapshot.pets,events:snapshot.events,memorials:snapshot.memorials},appearance:styleStore.read()};const backup=validate({format:'zhaobian-backup',version:1,scope:'pets-and-planet',createdAt:new Date().toISOString(),data});const text=JSON.stringify(backup,null,2);checkSize(text);return {text,summary:summary(backup),fileName:'zhaobian-backup-'+backup.createdAt.replace(/[:.]/g,'-')+'.json'};}
    function preview(text){const backup=parse(text);return {text,summary:summary(backup),baseline:adapter.getItem(Pets.key),styleBaseline:adapter.getItem(Planet.styleKey)};}
    function restore(text,previewed){const backup=parse(text);if(!previewed||previewed.text!==text||adapter.getItem(Pets.key)!==previewed.baseline||adapter.getItem(Planet.styleKey)!==previewed.styleBaseline)throw new Error('文件或本机数据已变化，请重新选择文件并预览后再恢复');const merged={...backup.data.records,planetStyle:backup.data.appearance};adapter.setItem(Pets.key,JSON.stringify(merged));return summary(backup);}
    return {exportFile,preview,restore};
  }
  const api={maxBytes,parse,summary,createService};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PetBackup=api;
})(typeof globalThis!=='undefined'?globalThis:this);

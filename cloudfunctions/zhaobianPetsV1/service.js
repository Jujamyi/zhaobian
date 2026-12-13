const crypto=require('crypto');
const Pets=require('./pets');
const Planet=require('./planet');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
function problem(code,message){const e=new Error(message);e.businessCode=code;throw e;}
function fields(input){if(!input||typeof input.name!=='string'||typeof input.species!=='string'||(input.breed!==undefined&&typeof input.breed!=='string')||(input.birthday!==undefined&&typeof input.birthday!=='string'))problem('INVALID','请检查宠物资料格式');try{return Pets.validate(input);}catch(error){problem('INVALID',error.message);}}
function eventFields(input){if(!input||typeof input.date!=='string'||typeof input.note!=='string')problem('INVALID','成长记录格式无效');try{return Pets.validateEvent(input);}catch(error){problem('INVALID',error.message);}}
function validId(id){return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);}
function createHandler(repo,{getIdentity,storageEnabled=false,now=()=>new Date().toISOString()}={}){
  return async function handle(event={}){try{
    const context=await getIdentity();if(!context||typeof context.OPENID!=='string'||!context.OPENID||typeof context.APPID!=='string'||!context.APPID)problem('AUTH','无法验证微信身份，请重新登录');
    const userId=hash(context.APPID+'\0'+context.OPENID);
    if(event.action==='identity')return {ok:true,userId,storageEnabled};
    if(event.expectedUserId!==userId)problem('AUTH','微信身份已变化，请重新登录');
    if(!storageEnabled)problem('SETUP','云端档案尚未配置完成，请稍后重试');
    if(!['list','save','remove','import','saveEvent','removeEvent','saveMemorial','removeMemorial','saveProfile','savePlanetStyle'].includes(event.action))problem('INVALID','不支持的操作');
    const current=await repo.get(userId);
    if(current&&(current.ownerId!==userId||current.schemaVersion!==1||!Number.isSafeInteger(current.revision)||current.revision<1||!Array.isArray(current.pets)||current.pets.length>100))problem('DATA','云端档案格式异常，请联系支持');
    const pets=current?current.pets.map(p=>{if(!p||!validId(p.id))problem('DATA','云端档案格式异常');return {...fields(p),id:p.id};}):[];
    if(new Set(pets.map(p=>p.id)).size!==pets.length)problem('DATA','云端档案编号异常');
    const storedEvents=current&&current.events!==undefined?current.events:[];
    if(!Array.isArray(storedEvents)||storedEvents.length>200)problem('DATA','云端成长记录格式异常');
    let events=storedEvents.map(e=>{if(!e||!validId(e.id)||!pets.some(p=>p.id===e.petId))problem('DATA','成长记录关联异常');return {...eventFields(e),id:e.id,petId:e.petId};});
    if(new Set(events.map(e=>e.id)).size!==events.length)problem('DATA','成长记录编号重复');
    let memorials=current&&current.memorials!==undefined?current.memorials:[];
    if(!Array.isArray(memorials)||memorials.length>100)problem('DATA','云端纪念页格式异常');
    const seen=new Set();for(const m of memorials){if(!m||!validId(m.id)||seen.has(m.petId)||!pets.some(p=>p.id===m.petId)||m.visibility!=='private'||!Array.isArray(m.memories)||m.memories.length>20||typeof m.petName!=='string'||!Number.isFinite(Date.parse(m.createdAt))||!Number.isFinite(Date.parse(m.updatedAt)))problem('DATA','云端纪念页格式异常');seen.add(m.petId);try{Pets.validateMemorial(m);}catch(e){problem('DATA','纪念文字格式异常');}const ids=new Set();for(const memory of m.memories){if(!memory||ids.has(memory.sourceEventId)||!events.some(e=>e.id===memory.sourceEventId&&e.petId===m.petId))problem('DATA','云端回忆关联异常');ids.add(memory.sourceEventId);eventFields(memory);}}
    let planetStyle;try{if(current&&current.planetStyle!==undefined&&current.planetStyle.version!==1)throw new Error();planetStyle=current&&current.planetStyle!==undefined?Planet.validateStyle(current.planetStyle):Planet.defaultStyle();}catch(error){problem('DATA','云端星球外观格式异常');}
    let profile;
    try{profile=current&&current.profile!==undefined?Pets.profile(current.profile):{nickname:'',avatar:''};}
    catch(error){problem('DATA','个人资料读取失败');}
    const revision=current?current.revision:0;
    if(event.action==='list')return {ok:true,userId,revision,pets,events,memorials,planetStyle,profile};
    if(!Number.isSafeInteger(event.expectedRevision)||event.expectedRevision!==revision)problem('CONFLICT','云端资料已变化，请刷新后重试；你的输入已保留');
    let next=pets.slice(),added=0,skipped=0;
    if(event.action==='save'){
      const input=fields(event.input);
      if(event.id){const i=next.findIndex(p=>p.id===event.id);if(i<0)problem('NOT_FOUND','这份云端档案已不存在');next[i]={...next[i],...input,id:event.id};}
      else{if(typeof event.requestId!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(event.requestId))problem('INVALID','保存请求无效，请重新打开编辑');const id='pet-'+hash(userId+':'+event.requestId).slice(0,40);if(next.some(p=>p.id===id))problem('CONFLICT','这份档案可能已保存，请刷新查看');next.push({...input,id});}
    }
    if(event.action==='remove'){if(!validId(event.id)||!next.some(p=>p.id===event.id))problem('NOT_FOUND','这份云端档案已不存在');next=next.filter(p=>p.id!==event.id);events=events.filter(e=>e.petId!==event.id);}
    if(event.action==='import'){
      if(!Array.isArray(event.items)||!event.items.length||event.items.length>100)problem('INVALID','一次迁移需选择1至100份本机档案');const ids=new Set();
      for(const item of event.items){if(!item||!validId(item.id)||ids.has(item.id))problem('INVALID','本机档案编号无效或重复');ids.add(item.id);const input=fields(item),id='local-'+hash(userId+':'+item.id).slice(0,40);if(next.some(p=>p.id===id)){skipped++;continue;}next.push({...input,id});added++;}
    }
    if(['saveEvent','removeEvent'].includes(event.action)){
      if(!pets.some(p=>p.id===event.petId))problem('NOT_FOUND','云端宠物档案已不存在');
      if(event.action==='saveEvent'){const input=eventFields(event.input);if(event.id){const i=events.findIndex(e=>e.id===event.id&&e.petId===event.petId);if(i<0)problem('NOT_FOUND','这条成长记录已不存在');if(event.input.care===undefined&&events[i].care&&input.type==='daily')input.care=eventFields({...input,care:events[i].care}).care;if(event.input.photo===undefined&&events[i].photo)input.photo=events[i].photo;events[i]={...input,id:event.id,petId:event.petId};}
      else{if(typeof event.requestId!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(event.requestId))problem('INVALID','保存请求无效');const id='event-'+hash(userId+':'+event.requestId).slice(0,40);if(events.some(e=>e.id===id))problem('CONFLICT','记录可能已保存，请刷新查看');events.push({...input,id,petId:event.petId});}}
      else{if(!events.some(e=>e.id===event.id&&e.petId===event.petId))problem('NOT_FOUND','这条成长记录已不存在');events=events.filter(e=>e.id!==event.id);}
    }
    if(event.action==='remove')memorials=memorials.filter(m=>m.petId!==event.id);
    if(event.action==='removeEvent')memorials=memorials.map(m=>({...m,memories:m.memories.filter(x=>x.sourceEventId!==event.id)}));
    if(['saveMemorial','removeMemorial'].includes(event.action)){
      const pet=pets.find(p=>p.id===event.petId);if(!pet)problem('NOT_FOUND','云端宠物档案已不存在');
      const old=memorials.find(m=>m.petId===event.petId);
      if(event.action==='removeMemorial'){if(!old)problem('NOT_FOUND','纪念页已不存在');memorials=memorials.filter(m=>m.petId!==event.petId);}
      else{const input=event.input;if(!input||typeof input.title!=='string'||typeof input.message!=='string'||!Array.isArray(input.eventIds)||input.eventIds.length>20||new Set(input.eventIds).size!==input.eventIds.length)problem('INVALID','请选择最多20条不重复的成长记录');let fields;try{fields=Pets.validateMemorial(input);}catch(e){problem('INVALID',e.message);}const memories=input.eventIds.map(id=>{const e=events.find(e=>e.id===id&&e.petId===event.petId);if(!e)problem('INVALID','所选成长记录已不存在或不属于这只宠物');return {sourceEventId:e.id,...eventFields({...e,photo:''})};});const time=now();const record={...fields,id:old?old.id:'memorial-'+hash(userId+':'+event.petId).slice(0,40),petId:event.petId,petName:pet.name,visibility:'private',memories,createdAt:old?old.createdAt:time,updatedAt:time};memorials=[...memorials.filter(m=>m.petId!==event.petId),record];}
    }
    if(event.action==='saveProfile'){
      try{profile=Pets.profile(event.input);}catch(e){problem('INVALID',e.message);}
    }
    if(event.action==='savePlanetStyle'){try{planetStyle=Planet.validateStyle(event.input);}catch(error){problem('INVALID',error.message);}}
    if(events.length>200)problem('LIMIT','本轮每个账号最多200条云端成长记录');
    if(Buffer.byteLength(JSON.stringify({pets:next,events,memorials,profile,planetStyle}),'utf8')>700000)problem('LIMIT','云端记录容量已满，请精简记录');
    if(next.length>100)problem('LIMIT','本轮最多保存100份云端档案');
    if(event.action==='import'&&!added)return {ok:true,userId,revision,pets,events,memorials,planetStyle,profile,added,skipped};
    const committed=await repo.commit(userId,revision,next,now(),events,memorials,planetStyle,profile);if(!committed)problem('CONFLICT','其他设备刚刚修改了资料，请刷新后重试；你的输入已保留');
    return {ok:true,userId,revision:revision+1,pets:next,events,memorials,planetStyle,profile,added,skipped};
  }catch(error){return {ok:false,code:error.businessCode||'UNAVAILABLE',message:error.businessCode?error.message:'云端服务暂不可用，请稍后重试'};}};
}
module.exports={createHandler};

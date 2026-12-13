const config=require('./cloud-config');
const Pets=require('./pets');
const Planet=require('./planet');
function validResponse(result,action){
  if(!result||typeof result.userId!=='string'||!/^[a-f0-9]{64}$/.test(result.userId))return false;
  if(action==='identity')return typeof result.storageEnabled==='boolean';
  if(!Number.isSafeInteger(result.revision)||result.revision<0||!Array.isArray(result.pets)||result.pets.length>100)return false;
  const ids=new Set();try{for(const p of result.pets){if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id))return false;ids.add(p.id);Pets.validate(p);}}catch(error){return false;}
  if(result.events!==undefined){if(!Array.isArray(result.events)||result.events.length>200)return false;const eventIds=new Set();try{for(const e of result.events){if(!e||!e.id||eventIds.has(e.id)||!ids.has(e.petId))return false;eventIds.add(e.id);Pets.validateEvent(e);}}catch(error){return false;}}
  if(result.memorials!==undefined){try{Pets.createStore({getItem:()=>JSON.stringify({version:1,pets:result.pets,events:result.events||[],memorials:result.memorials})}).snapshot();}catch(error){return false;}}
  if(result.planetStyle!==undefined){try{if(result.planetStyle.version!==1)return false;Planet.validateStyle(result.planetStyle);}catch(error){return false;}}
  if(result.profile!==undefined){try{Pets.profile(result.profile);}catch(e){return false;}}
  return action!=='import'||(Number.isSafeInteger(result.added)&&result.added>=0&&Number.isSafeInteger(result.skipped)&&result.skipped>=0);
}
function createClient(wxApi){let initialized=false,userId=null;
  async function request(action,data={}){if(!wxApi.cloud||!config.envId)throw new Error('当前微信或云端配置不可用，请稍后重试');if(!initialized){wxApi.cloud.init({env:config.envId,traceUser:false});initialized=true;}let result;try{const response=await wxApi.cloud.callFunction({name:config.functionName,data:{...data,action,expectedUserId:userId}});result=response.result;}catch(error){throw new Error('无法连接云端，请检查网络后重试');}if(!result||!result.ok){const error=new Error(result&&result.message||'云端返回异常，请重试');error.code=result&&result.code;throw error;}if(!validResponse(result,action))throw new Error('云端资料格式异常，请重试');if(action==='identity'){userId=result.userId;}else if(result.userId!==userId){userId=null;throw new Error('微信身份已变化，请重新登录');}return result;}
  return {login:()=>request('identity'),list:()=>request('list'),save:(input,id,requestId,revision)=>request('save',{input,id,requestId,expectedRevision:revision}),remove:(id,revision)=>request('remove',{id,expectedRevision:revision}),importPets:(items,revision)=>request('import',{items,expectedRevision:revision}),saveEvent:(petId,input,id,requestId,revision)=>request('saveEvent',{petId,input,id,requestId,expectedRevision:revision}),removeEvent:(petId,id,revision)=>request('removeEvent',{petId,id,expectedRevision:revision}),saveMemorial:(petId,input,revision)=>request('saveMemorial',{petId,input,expectedRevision:revision}),removeMemorial:(petId,revision)=>request('removeMemorial',{petId,expectedRevision:revision}),savePlanetStyle:(input,revision)=>request('savePlanetStyle',{input,expectedRevision:revision}),saveProfile:(input,revision)=>request('saveProfile',{input,expectedRevision:revision}),logout(){userId=null;}};
}
module.exports={createClient};

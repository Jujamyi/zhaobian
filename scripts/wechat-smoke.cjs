// Run explicitly against an already-open local WeChat simulator; never upload or publish.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const runtime=process.env.WECHAT_AUTOMATOR_DIR;
if(!runtime)throw new Error('Set WECHAT_AUTOMATOR_DIR to the installed miniprogram-automator package directory');
const automator=require(path.resolve(runtime));
const output=path.resolve(process.env.WECHAT_REPORT_DIR||'artifacts/wechat-smoke');
const marker='验收-'+Date.now().toString(36);
const report={checks:[],exceptions:[],warnings:[],cleanup:[],device:'simulator',selection:process.env.WECHAT_SMOKE_ONLY||'all',startedAt:new Date().toISOString()};
const petsKey='zhaobian.pets.v1',postsKey='zhaobian.community.v1',matchKey='zhaobian.matching.v1';
const styleKey='zhaobian.planet-style.v1';
let originalStyleRaw,originalEmbeddedStyle,lastTestStyle,styleObserved=false;
const backupFiles=[];
let mp,petId,postId,matchId,originalDraft,originalMatchRaw,matchStorageObserved=false;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function timed(promise,label,ms=15000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('SDK timeout: '+label)),ms);})]);}finally{clearTimeout(timer);}}
function bounded(target,label){return new Proxy(target,{get(object,key){
  // SDK 0.12.1 Page query/data hooks time out with this IDE/library combination.
  // Use its supported AppService evaluate API for page state/handler checks.
  if(object.path&&key==='data')return field=>mp.evaluate((route,field)=>{const page=getCurrentPages().find(p=>p.route===route);if(!page)throw new Error('Page unavailable');return field?field.split('.').reduce((v,k)=>v&&v[k],page.data):page.data;},object.path,field||'');
  if(object.path&&key==='setData')return data=>mp.evaluate((route,data)=>{const p=getCurrentPages().find(p=>p.route===route);if(!p)throw new Error('Page unavailable');p.setData(data);return true;},object.path,data);
  if(object.path&&key==='callMethod')return(method,...args)=>mp.evaluate((route,method,args)=>{const p=getCurrentPages().find(p=>p.route===route);if(!p||typeof p[method]!=='function')throw new Error('Handler unavailable: '+route+'.'+method);p[method](...args);return true;},object.path,method,args);
  const value=Reflect.get(object,key);if(typeof value!=='function')return value;if(['on','disconnect'].includes(key))return value.bind(object);return async(...args)=>{const result=await timed(value.apply(object,args),label+'.'+String(key));return result&&typeof result.path==='string'&&typeof result.data==='function'?bounded(result,result.path):result;};
}});}
async function until(fn,label){const end=Date.now()+12000;while(Date.now()<end){const value=await fn();if(value)return value;await wait(150);}throw new Error('Timed out: '+label);}
async function check(name,fn){if(process.env.WECHAT_SMOKE_ONLY&&!name.includes(process.env.WECHAT_SMOKE_ONLY)&&!name.includes('uncaught'))return;console.log('RUN '+name);await fn();report.checks.push({name,status:'passed'});console.log('PASS '+name);}
async function current(expected){return until(async()=>{const p=await mp.currentPage();return p&&p.path===expected?p:null;},expected);}
async function read(key){const result=await mp.evaluate(key=>({value:wx.getStorageSync(key)}),key);return result.value?JSON.parse(result.value):null;}
async function input(page,selector,value){
  const match=selector.match(/data-field="([^"]+)"/);let field=match&&match[1];
  if(!field)field=selector==='textarea'?(page.path.includes('community-edit')?'text':'note'):'query';
  if(field==='query')await page.callMethod('search',{detail:{value}});
  else await page.callMethod('field',{currentTarget:{dataset:{field}},detail:{value}});
}
async function tap(page,selector){assert.equal(selector,'button');await page.callMethod('save');}
async function screenshot(name){await mp.screenshot({path:path.join(output,name+'.png')});}
async function cleanup(){
  // Read the latest payload and remove only IDs created by this run. Never clear storage.
  if(!petId){try{const data=await read(petsKey);const own=data&&data.pets.find(p=>p.name===marker||p.name===marker+'改');if(own)petId=own.id;}catch(error){report.cleanup.push({key:petsKey,status:'failed',message:error.message});}}
  for(const [key,field,id] of [[postsKey,'posts',postId],[petsKey,'pets',petId],[matchKey,'history',matchId]]){
    if(!id)continue;
    try{const data=await read(key);if(!data)continue;data[field]=data[field].filter(x=>x.id!==id);if(key===petsKey){data.events=(data.events||[]).filter(e=>e.petId!==id);if(data.memorials)data.memorials=data.memorials.filter(m=>m.petId!==id);}if(key===postsKey)data.favorites=(data.favorites||[]).filter(x=>x!==id);await mp.callWxMethod('setStorageSync',key,JSON.stringify(data));report.cleanup.push({key,status:'passed'});}catch(error){report.cleanup.push({key,status:'failed',message:error.message});}
  }
  if(matchStorageObserved){try{const data=await read(matchKey);if(data){const unchangedDraft=JSON.stringify(data.draft)===JSON.stringify(report.testDraft);if(unchangedDraft){data.draft=originalDraft||{answers:{},step:0};if(!originalMatchRaw&&data.history.length===0)await mp.callWxMethod('removeStorageSync',matchKey);else await mp.callWxMethod('setStorageSync',matchKey,JSON.stringify(data));}report.cleanup.push({key:'matching-draft',status:unchangedDraft?'passed':'skipped-concurrent-change'});}}catch(error){report.cleanup.push({key:'matching-draft',status:'failed',message:error.message});}}
  delete report.testDraft;
  if(styleObserved&&lastTestStyle){try{if(originalEmbeddedStyle!==undefined){const data=await read(petsKey);if(data&&JSON.stringify(data.planetStyle)===lastTestStyle){data.planetStyle=originalEmbeddedStyle;await mp.callWxMethod('setStorageSync',petsKey,JSON.stringify(data));report.cleanup.push({key:styleKey,status:'passed'});}else report.cleanup.push({key:styleKey,status:'skipped-concurrent-change'});}else{const result=await mp.evaluate(key=>({value:wx.getStorageSync(key)}),styleKey);if(result.value===lastTestStyle){if(originalStyleRaw)await mp.callWxMethod('setStorageSync',styleKey,originalStyleRaw);else await mp.callWxMethod('removeStorageSync',styleKey);report.cleanup.push({key:styleKey,status:'passed'});}else report.cleanup.push({key:styleKey,status:'skipped-concurrent-change'});}}catch(error){report.cleanup.push({key:styleKey,status:'failed',message:error.message});}}
  for(const filePath of backupFiles){try{await mp.evaluate(filePath=>{if(!filePath.startsWith(wx.env.USER_DATA_PATH+'/zhaobian-backup-')||!filePath.endsWith('.json'))throw new Error('Unexpected test file path');wx.getFileSystemManager().unlinkSync(filePath);return true;},filePath);report.cleanup.push({key:'test-backup-file',status:'passed'});}catch(error){report.cleanup.push({key:'test-backup-file',status:'failed',message:error.message});}}
}
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 try{
  console.log('CONNECT local WeChat simulator');
  mp=bounded(await timed(automator.connect({wsEndpoint:process.env.WECHAT_WS_ENDPOINT||'ws://localhost:9420'}),'connect'),'MiniProgram');
  const firstPage=await mp.currentPage();assert.ok(firstPage.path.startsWith('pages/'));report.execution='AppService handler/state checks; native element-hook E2E unavailable';
  mp.on('exception',e=>report.exceptions.push(String(e.message||e.description||'Unhandled app exception').slice(0,300)));
  mp.on('console',e=>{if(['warn','warning','error'].includes(e.level||e.type))report.warnings.push({level:e.level||e.type,summary:JSON.stringify(e.args||e.message||'').slice(0,300)});});
  await check('five primary tabs load their page state without page errors',async()=>{for(const tab of ['community','nearby','match','planet','profile']){const p=await mp.switchTab('/pages/'+tab+'/index');assert.equal(p.path,'pages/'+tab+'/index');assert.ok(await p.data());assert.ok(!(await p.data('loadError')));}});
  await check('community search and category combine',async()=>{const p=await mp.switchTab('/pages/community/index');await input(p,'input','不存在-'+marker);assert.equal((await p.data('shownPosts')).length,0);await input(p,'input','');await p.callMethod('filter',{currentTarget:{dataset:{value:'用品实测'}}});assert.ok((await p.data('shownPosts')).every(x=>x.category==='用品实测'));});
  await check('pet form validation create edit and reload',async()=>{
   await mp.switchTab('/pages/profile/index');let p=await mp.navigateTo('/pages/pet-edit/index');await tap(p,'button');assert.ok(await p.data('error'));
   await input(p,'input[data-field="name"]',marker);await input(p,'input[data-field="breed"]','验收品种');await tap(p,'button');p=await current('pages/profile/index');
   const pet=await until(async()=>(await p.data('pets')).find(x=>x.name===marker),'created pet');petId=pet.id;
   p=await mp.navigateTo('/pages/pet-edit/index?id='+encodeURIComponent(petId));await input(p,'input[data-field="name"]',marker+'改');await tap(p,'button');p=await current('pages/profile/index');assert.ok((await p.data('pets')).some(x=>x.id===petId&&x.name===marker+'改'));
  });
  await check('growth daily weight edit and persistent reload',async()=>{
   let p=await mp.navigateTo('/pages/growth/index?petId='+encodeURIComponent(petId));await p.callMethod('add');await p.callMethod('save');assert.ok(await p.data('error'));await input(p,'textarea','模拟器验收记录');await p.callMethod('save');assert.equal((await p.data('events')).length,1);
   await p.callMethod('add');await p.setData({typeIndex:1,weight:'26.50',note:'体重验收'});await p.callMethod('save');assert.equal((await p.data('events')).length,2);
   const weight=(await p.data('events')).find(e=>e.type==='weight');await p.callMethod('edit',{currentTarget:{dataset:{id:weight.id}}});await p.setData({weight:'26.60'});await p.callMethod('save');await mp.navigateBack();p=await mp.navigateTo('/pages/growth/index?petId='+encodeURIComponent(petId));assert.ok((await p.data('events')).some(e=>e.weight===26.6));
  });
  await check('community publish disclosure edit and persistence',async()=>{
   await mp.switchTab('/pages/community/index');let p=await mp.navigateTo('/pages/community-edit/index');await p.callMethod('save');assert.ok(await p.data('error'));await input(p,'input[data-field="title"]',marker+'实测');await input(p,'textarea','模拟器自动验收，仅用于本机测试。');await p.setData({categoryIndex:1,commercialIndex:2,usageDays:'14'});await p.callMethod('save');p=await current('pages/community/index');
   await p.callMethod('filter',{currentTarget:{dataset:{value:'全部'}}});await p.callMethod('search',{detail:{value:marker}});const post=(await p.data('shownPosts')).find(x=>x.title===marker+'实测');assert.ok(post);postId=post.id;assert.equal(post.commercial,'yes');assert.equal(post.usageDays,14);
   p=await mp.navigateTo('/pages/community-edit/index?id='+encodeURIComponent(postId));await input(p,'input[data-field="title"]',marker+'修改');await p.callMethod('save');p=await current('pages/community/index');assert.ok((await p.data('shownPosts')).some(x=>x.title===marker+'修改'));
  });
  await check('native map marker filtering and detail route',async()=>{
   let p=await mp.switchTab('/pages/nearby/index');await p.callMethod('switchMode',{currentTarget:{dataset:{mode:'demo'}}});assert.equal(await p.data('error'),'');await p.callMethod('category',{currentTarget:{dataset:{value:'用品店'}}});const stores=await p.data('stores');assert.equal((await p.data('markers')).length,stores.length);assert.ok(stores.length);const wanted=stores[0].id;await screenshot('nearby-map');await p.callMethod('marker',{detail:{markerId:1}});p=await current('pages/store-detail/index');assert.equal((await p.data('store')).id,wanted);assert.equal(await p.data('error'),'');
  });
  await check('questionnaire progression hard gates history and persistence',async()=>{
   const before=await read(matchKey);matchStorageObserved=true;originalMatchRaw=before;originalDraft=before&&before.draft;
   let p=await mp.switchTab('/pages/match/index');await p.setData({answers:{},step:0,index:0,view:'form',busy:false});await p.callMethod('sync');await p.callMethod('next');assert.ok(await p.data('error'));
   const answers={housing:'no',family:'yes',allergy:'no',area:'60',children:'no',minutes:'120',walk:'90',budget:'1500',travel:'no',backup:'yes',preference:'either',experience:'experienced',existing:'none'};
   for(const [id,value] of Object.entries(answers)){
     assert.equal(await p.data('questionId'),id);
     await p.callMethod('choose',{currentTarget:{dataset:{id,value}}});
     await until(async()=>!(await p.data('busy')),'question flip');
   }
   await p.callMethod('next');assert.equal(await p.data('view'),'result');const record=await p.data('record');matchId=record.id;report.testDraft={answers,step:2};assert.equal(record.result.outcome,'defer');assert.equal(record.result.candidates.length,0);await screenshot('matching-result');await p.callMethod('showHistory');assert.ok((await p.data('history')).some(x=>x.id===matchId));
  });
  await check('memorial preview private save edit and persistent reload',async()=>{
   report.stage='open profile';
   await mp.switchTab('/pages/profile/index');
   report.stage='create test pet';
   if(!petId){report.stage='navigate pet editor';let p=await mp.navigateTo('/pages/pet-edit/index');report.stage='fill test pet';await input(p,'input[data-field="name"]',marker);report.stage='save test pet';await p.callMethod('save');report.stage='read created test pet';p=await current('pages/profile/index');petId=(await until(async()=>(await p.data('pets')).find(x=>x.name===marker),'memorial test pet')).id;}
   report.stage='create test growth';
   let p=await mp.navigateTo('/pages/growth/index?petId='+encodeURIComponent(petId));
   if(!(await p.data('events')).length){await p.callMethod('add');await p.setData({note:'一起晒太阳'});await p.callMethod('save');}
   const eventId=(await p.data('events'))[0].id;report.stage='open memorial editor';await mp.switchTab('/pages/planet/index');p=await mp.navigateTo('/pages/memorial/index?petId='+encodeURIComponent(petId)+'&edit=1');
   await p.setData({title:''});await p.callMethod('save');assert.ok(await p.data('error'));await p.setData({title:marker+'的回忆',message:'谢谢你，陪我走过这些日子。'});await p.callMethod('select',{detail:{value:[eventId]}});
   const before=await read(petsKey);await p.callMethod('preview');assert.equal(await p.data('mode'),'preview');assert.deepEqual(await read(petsKey),before);assert.equal((await p.data('record')).memories.length,1);
   await p.callMethod('back');await p.callMethod('save');assert.equal(await p.data('mode'),'detail');let record=await p.data('record');assert.equal(record.visibility,'private');assert.equal(record.memories[0].sourceEventId,eventId);await screenshot('memorial-private');
   await p.callMethod('edit');await p.setData({title:marker+'珍藏'});await p.callMethod('save');await mp.navigateBack();p=await mp.navigateTo('/pages/memorial/index?id='+encodeURIComponent(record.id));record=await p.data('record');assert.equal(record.title,marker+'珍藏');assert.equal(record.memories.length,1);
   await mp.navigateBack();p=await mp.switchTab('/pages/planet/index');assert.ok((await p.data('memorials')).some(m=>m.id===record.id));
   report.stage='planet viewport';const sky=await p.data('sky');await p.callMethod('changeSky',{currentTarget:{dataset:{page:sky.pageCount-1}}});assert.ok((await p.data('sky')).nodes.some(n=>n.id===record.id));await p.callMethod('toggleMotion');assert.equal(await p.data('motion'),false);await screenshot('planet-paused');await p.callMethod('toggleMotion');assert.equal(await p.data('motion'),true);
   await p.callMethod('zoom',{currentTarget:{dataset:{delta:.25}}});assert.equal(await p.data('zoomLabel'),125);await p.callMethod('touchStart',{touches:[{clientX:50,clientY:150}]});await p.callMethod('touchMove',{touches:[{clientX:85,clientY:175}]});await p.callMethod('touchEnd',{touches:[]});assert.ok((await p.data('camera')).x>0);await p.callMethod('enterStar',{currentTarget:{dataset:{id:record.id}}});assert.equal(await p.data('openingId'),'');assert.equal((await mp.currentPage()).path,'pages/planet/index');await screenshot('planet-zoomed');await p.callMethod('resetView');assert.equal(await p.data('zoomLabel'),100);assert.equal((await p.data('camera')).x,0);
   const original=await mp.evaluate(key=>({value:wx.getStorageSync(key)}),styleKey);originalStyleRaw=original.value;originalEmbeddedStyle=(await read(petsKey))?.planetStyle;styleObserved=true;
   for(const [field,value] of [['theme','night'],['decoration','moon']]){const previous=await p.data('appearance');lastTestStyle=JSON.stringify({version:1,theme:field==='theme'?value:previous.theme,decoration:field==='decoration'?value:previous.decoration});await p.callMethod('chooseStyle',{currentTarget:{dataset:{field,value}}});assert.equal((await p.data('appearance'))[field],value);assert.equal(await p.data('styleError'),'');}
   await mp.switchTab('/pages/community/index');p=await mp.switchTab('/pages/planet/index');assert.equal((await p.data('appearance')).theme,'night');assert.equal((await p.data('appearance')).decoration,'moon');await screenshot('planet-style');await screenshot('planet-2d');await p.callMethod('enterStar',{currentTarget:{dataset:{id:record.id}}});p=await current('pages/memorial/index');assert.equal((await p.data('record')).id,record.id);
  });
  await check('backup file export preview and cancellation preserve storage',async()=>{
   report.stage='backup file export';const before=await mp.evaluate((pets,style)=>({pets:wx.getStorageSync(pets),style:wx.getStorageSync(style)}),petsKey,styleKey);
   await mp.switchTab('/pages/profile/index');let p=await mp.navigateTo('/pages/backup/index');await p.callMethod('exportBackup');await until(async()=>(await p.data('exportName'))&&!await p.data('busy'),'backup exported');assert.equal(await p.data('error'),'');
   const file=await mp.evaluate(()=>{const p=getCurrentPages().find(p=>p.route==='pages/backup/index');return {path:p.exportPath,name:p.data.exportName,summary:p.data.exportSummary};});backupFiles.push(file.path);
   report.stage='backup file preview';await p.callMethod('previewFile',{path:file.path,name:file.name,size:0});await until(async()=>!(await p.data('busy')),'backup read');assert.equal(await p.data('error'),'');assert.equal((await p.data('preview')).pets,file.summary.pets);await screenshot('backup-preview');
   report.stage='backup text fallback';try{await mp.mockWxMethod('setClipboardData',{errMsg:'setClipboardData:ok'});await p.callMethod('copyBackupText');assert.match(await p.data('notice'),/已复制/);}finally{await mp.restoreWxMethod('setClipboardData');}
   await mp.evaluate(()=>{const page=getCurrentPages().find(p=>p.route==='pages/backup/index');page.textField({detail:{value:page.exportText}});page.previewText();return true;});assert.equal((await p.data('preview')).pets,file.summary.pets);assert.equal(await p.data('error'),'');
   try{await mp.mockWxMethod('showModal',{confirm:false,cancel:true});await p.callMethod('confirmRestore');}finally{await mp.restoreWxMethod('showModal');}
   const after=await mp.evaluate((pets,style)=>({pets:wx.getStorageSync(pets),style:wx.getStorageSync(style)}),petsKey,styleKey);assert.deepEqual(after,before);
  });
  await check('runtime has no uncaught app exceptions',async()=>{assert.deepEqual(report.exceptions,[]);assert.deepEqual(report.warnings.filter(x=>x.level==='error'),[]);});
 }catch(error){report.failure={message:error.message,stack:String(error.stack).split('\n').slice(0,5)};process.exitCode=1;console.error('FAIL '+error.message);}
 finally{
  if(mp){await cleanup();try{const p=await mp.switchTab('/pages/community/index');await p.callMethod('filter',{currentTarget:{dataset:{value:'全部'}}});await p.callMethod('search',{detail:{value:''}});}catch(error){}mp.disconnect();}
  if(report.cleanup.some(x=>x.status==='failed'))process.exitCode=1;
  report.finishedAt=new Date().toISOString();report.status=process.exitCode?'failed':'passed';fs.writeFileSync(path.join(output,'latest.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,passed:report.checks.length,exceptions:report.exceptions.length,warnings:report.warnings.length,cleanup:report.cleanup,report:path.join(output,'latest.json')}));
 }
})().catch(error=>{console.error(error.message);process.exitCode=1;});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createHandler}=require('../cloudfunctions/zhaobianPetsV1/service');
const {createClient}=require('../miniprogram/shared/cloud-pets');
const pet={name:'豆豆',species:'dog',breed:'',birthday:''};
function fixture(enabled=true){
  const docs=new Map();let context={OPENID:'person-a',APPID:'app-a'},calls=0;
  const repo={async get(id){calls++;return docs.has(id)?structuredClone(docs.get(id)):null;},async commit(id,rev,pets,time,events,memorials,planetStyle,profile){const old=docs.get(id);if((old?old.revision:0)!==rev)return false;docs.set(id,{ownerId:id,schemaVersion:1,revision:rev+1,pets:structuredClone(pets),events:structuredClone(events),memorials:structuredClone(memorials),planetStyle:structuredClone(planetStyle),profile:structuredClone(profile),updatedAt:time});return true;}};
  const handler=createHandler(repo,{getIdentity:()=>context,storageEnabled:enabled});
  return {handler,docs,repo,setContext:v=>context=v,get calls(){return calls;}};
}
async function session(f){const identity=await f.handler({action:'identity'});return {identity,call:(action,data={})=>f.handler({...data,action,expectedUserId:identity.userId})};}
test('identity is trusted per request and scoped by app and user',async()=>{
  const f=fixture(),a=await session(f);assert.equal(a.identity.ok,true);assert.ok(!JSON.stringify(a.identity).includes('person-a'));
  f.setContext({OPENID:'person-b',APPID:'app-a'});const b=await session(f);assert.notEqual(a.identity.userId,b.identity.userId);assert.equal((await a.call('list')).code,'AUTH');
  f.setContext({OPENID:'person-a',APPID:'app-b'});assert.notEqual((await session(f)).identity.userId,a.identity.userId);
  f.setContext({OPENID:42,APPID:'app-a'});assert.equal((await f.handler({action:'identity',OPENID:'spoof'})).code,'AUTH');
});
test('disabled deployment allows identity but never accesses storage',async()=>{const f=fixture(false),s=await session(f);assert.equal(s.identity.storageEnabled,false);assert.equal((await s.call('list')).code,'SETUP');assert.equal(f.calls,0);});
test('enabled deployment advertises cloud storage and permits authenticated list',async()=>{
  const {storageEnabled}=require('../cloudfunctions/zhaobianPetsV1/deployment');
  assert.equal(storageEnabled,true);
  const f=fixture(storageEnabled),s=await session(f);assert.equal(s.identity.storageEnabled,true);
  const result=await s.call('list');assert.equal(result.ok,true);assert.equal(result.revision,0);assert.deepEqual(result.pets,[]);
});
test('CRUD persists revisions; stale and foreign edits do not overwrite',async()=>{
  const f=fixture(),a=await session(f);let r=await a.call('save',{input:pet,requestId:'request-0001',expectedRevision:0});assert.equal(r.revision,1);const id=r.pets[0].id;
  assert.equal((await a.call('save',{input:{...pet,name:'覆盖'},id,expectedRevision:0})).code,'CONFLICT');
  f.setContext({OPENID:'b',APPID:'app-a'});const b=await session(f);assert.deepEqual((await b.call('list')).pets,[]);assert.equal((await b.call('remove',{id,expectedRevision:0})).code,'NOT_FOUND');assert.equal((await b.call('save',{id,input:pet,expectedRevision:0})).code,'NOT_FOUND');
  f.setContext({OPENID:'person-a',APPID:'app-a'});r=await a.call('save',{id,input:{...pet,name:'新名字'},expectedRevision:1});assert.equal(r.pets[0].name,'新名字');assert.equal(r.revision,2);
  r=await a.call('remove',{id,expectedRevision:2});assert.equal(r.revision,3);assert.deepEqual(r.pets,[]);
});
test('simultaneous writes use compare and swap; retry never duplicates creates',async()=>{
  const f=fixture(),s=await session(f),req={input:pet,requestId:'request-0001',expectedRevision:0};
  const results=await Promise.all([s.call('save',req),s.call('save',req)]);assert.equal(results.filter(x=>x.ok).length,1);assert.equal(results.filter(x=>x.code==='CONFLICT').length,1);
  assert.equal((await s.call('save',req)).code,'CONFLICT');assert.equal((await s.call('save',{...req,expectedRevision:1})).code,'CONFLICT');assert.equal((await s.call('list')).pets.length,1);
});
test('migration strips local data and repeated migration preserves cloud edits',async()=>{
  const f=fixture(),s=await session(f),items=[{...pet,id:'local-1',memorial:{secret:'local-only'}}];let r=await s.call('import',{items,expectedRevision:0});assert.equal(r.added,1);assert.equal(r.skipped,0);assert.equal(r.pets[0].memorial,undefined);
  const id=r.pets[0].id;await s.call('save',{id,input:{...pet,name:'云端名字'},expectedRevision:1});r=await s.call('import',{items,expectedRevision:2});assert.equal(r.added,0);assert.equal(r.skipped,1);assert.equal(r.revision,2);assert.equal(r.pets[0].name,'云端名字');
});
test('invalid migration and fields are atomic; limits enforced',async()=>{
  const f=fixture(),s=await session(f);for(const items of [[],[{...pet,id:'a'},{...pet,id:'a'}],[{...pet,id:'a'},{...pet,id:'b',birthday:'2024-02-30'}],Array.from({length:101},(_,i)=>({...pet,id:'p'+i}))])assert.equal((await s.call('import',{items,expectedRevision:0})).code,'INVALID');assert.equal(f.docs.size,0);
  assert.equal((await s.call('save',{input:{...pet,name:3},requestId:'request-0001',expectedRevision:0})).code,'INVALID');
  let r=await s.call('import',{items:Array.from({length:100},(_,i)=>({...pet,id:'p'+i})),expectedRevision:0});assert.equal(r.pets.length,100);assert.equal((await s.call('save',{input:pet,requestId:'request-0001',expectedRevision:1})).code,'LIMIT');
});
test('corrupt cloud documents cannot be overwritten and internal errors stay private',async()=>{
  const f=fixture(),s=await session(f);f.docs.set(s.identity.userId,{ownerId:'another',schemaVersion:1,revision:1,pets:[]});assert.equal((await s.call('list')).code,'DATA');
  f.repo.get=async()=>{throw new Error('secret-stack-openid');};const r=await s.call('list');assert.equal(r.code,'UNAVAILABLE');assert.ok(!JSON.stringify(r).includes('secret'));
});
test('client lazily initializes and transmits server identity and revision',async()=>{
  const f=fixture(),calls=[],inits=[];const client=createClient({cloud:{init:x=>inits.push(x),callFunction:async x=>{calls.push(x);return {result:await f.handler(x.data)};}}});assert.equal(inits.length,0);await client.login();await client.save(pet,null,'request-0001',0);assert.equal(inits.length,1);assert.equal(inits[0].traceUser,false);assert.equal(calls[1].data.expectedRevision,0);assert.equal(calls[1].data.expectedUserId,calls[0].data.expectedUserId|| (await session(f)).identity.userId);
  f.setContext({OPENID:'other',APPID:'app-a'});await assert.rejects(client.list(),/重新登录/);
});
test('client rejects malformed responses and transport failures',async()=>{
  for(const result of [{ok:true},{ok:true,userId:'a'.repeat(64),storageEnabled:'yes'}]){const client=createClient({cloud:{init(){},callFunction:async()=>({result})}});await assert.rejects(client.login(),/格式异常/);}
  const client=createClient({cloud:{init(){},callFunction:async()=>{throw new Error('private-network-detail');}}});await assert.rejects(client.login(),e=>!/private/.test(e.message)&&/网络/.test(e.message));
});
function pageFixture(client,raw=''){
  let definition,modal;const wx={getStorageSync:()=>raw,setStorageSync(){throw new Error('Local data must stay unchanged');},showModal:x=>modal=x};
  const mod={exports:{}};
  vm.runInNewContext(fs.readFileSync('miniprogram/shared/account.js','utf8'),{module:mod,require:p=>p.includes('cloud-pets')?{createClient:()=>client}:require('../miniprogram/shared/'+p.slice(2)),Date,Math,JSON});
  definition=mod.exports(wx);
  const page={...definition,data:structuredClone(definition.data),setData(x){Object.assign(this.data,x);}};page.onLoad();return {page,get modal(){return modal;}};
}
test('page list failure offers retry without presenting empty success',async()=>{const f=pageFixture({login:async()=>({storageEnabled:true}),list:async()=>{throw new Error('读取失败');}});await f.page.login();assert.equal(f.page.data.loaded,false);assert.equal(f.page.data.error,'读取失败');});
test('page preserves inputs on failed save and refreshes revision for explicit conflict resolution',async()=>{
  const f=pageFixture({save:async()=>{throw new Error('版本冲突');},list:async()=>({pets:[{...pet,id:'p1',name:'另一设备'}],revision:9})});Object.assign(f.page.data,{loggedIn:true,pets:[{...pet,id:'p1'}],revision:1});f.page.edit({currentTarget:{dataset:{id:'p1'}}});f.page.data.name='我的输入';await f.page.save();assert.equal(f.page.data.name,'我的输入');assert.equal(f.page.data.editor,true);await f.page.refresh();assert.equal(f.page.editRevision,9);assert.equal(f.page.data.name,'我的输入');assert.match(f.page.data.notice,/另一设备/);
});
test('migration preview and cancellation never upload or modify local data',async()=>{
  let uploads=0;const raw=JSON.stringify({version:1,pets:[{...pet,id:'p1'}],events:[],memorials:[]});const f=pageFixture({importPets:async()=>{uploads++;}},raw);f.page.previewMigration();assert.equal(f.page.data.migration.count,1);assert.equal(uploads,0);f.page.confirmMigration();await f.modal.success({confirm:false});assert.equal(uploads,0);
});
test('cloud validation domain matches local domain',()=>assert.equal(fs.readFileSync('cloudfunctions/zhaobianPetsV1/pets.js','utf8').replace(/\r\n/g,'\n'),fs.readFileSync('demo/pets.js','utf8').replace(/\r\n/g,'\n')));
test('cloud growth CRUD survives pet edits and cascades only with its own pet',async()=>{
  const f=fixture(),s=await session(f);let r=await s.call('import',{items:[{...pet,id:'one'},{...pet,id:'two'}],expectedRevision:0});const [a,b]=r.pets;
  const input={type:'daily',date:'2026-01-01',note:'散步'};r=await s.call('saveEvent',{petId:a.id,input,requestId:'growth-0001',expectedRevision:1});assert.equal(r.events.length,1);const id=r.events[0].id;
  assert.equal((await s.call('removeEvent',{petId:b.id,id,expectedRevision:2})).code,'NOT_FOUND');
  r=await s.call('saveEvent',{petId:a.id,id,input:{...input,type:'weight',weight:'3.25'},expectedRevision:2});assert.equal(r.events[0].weight,3.25);
  r=await s.call('save',{id:a.id,input:{...pet,name:'改名'},expectedRevision:3});assert.equal(r.events.length,1);
  r=await s.call('remove',{id:b.id,expectedRevision:4});assert.equal(r.events.length,1);
  r=await s.call('removeEvent',{petId:a.id,id,expectedRevision:5});assert.equal(r.events.length,0);
  r=await s.call('saveEvent',{petId:a.id,input,requestId:'growth-0002',expectedRevision:6});assert.equal(r.events.length,1);
  r=await s.call('remove',{id:a.id,expectedRevision:7});assert.equal(r.events.length,0);
});
test('cloud growth validates ownership, stale revisions, retries and invalid fields',async()=>{
  const f=fixture(),s=await session(f);const p=await s.call('save',{input:pet,requestId:'growth-pet01',expectedRevision:0}),petId=p.pets[0].id;
  const req={petId,input:{type:'weight',date:'2026-01-01',note:'',weight:'2.33'},requestId:'growth-0001',expectedRevision:1};
  for(const input of [{...req.input,weight:'2.333'},{...req.input,weight:0},{...req.input,date:'2026-02-30'},{...req.input,type:'daily',note:''}])assert.equal((await s.call('saveEvent',{...req,input})).code,'INVALID');
  const results=await Promise.all([s.call('saveEvent',req),s.call('saveEvent',req)]);assert.equal(results.filter(x=>x.ok).length,1);assert.equal((await s.call('saveEvent',{...req,expectedRevision:2})).code,'CONFLICT');
  f.setContext({APPID:'app-a',OPENID:'outsider'});const other=await session(f);assert.equal((await other.call('saveEvent',{...req,expectedRevision:0})).code,'NOT_FOUND');assert.deepEqual((await other.call('list')).events,[]);
});
test('cloud growth refuses corrupt associations and excessive records',async()=>{
  const f=fixture(),s=await session(f);const r=await s.call('save',{input:pet,requestId:'growth-pet01',expectedRevision:0}),petId=r.pets[0].id,doc=f.docs.get(s.identity.userId);
  const input={type:'daily',date:'2026-01-01',note:'日常'};doc.events=[{...input,id:'event1',petId:'missing'}];assert.equal((await s.call('list')).code,'DATA');
  doc.events=Array.from({length:200},(_,i)=>({...input,id:'e'+i,petId}));const x=await s.call('saveEvent',{petId,input,requestId:'growth-limit',expectedRevision:1});assert.equal(x.code,'LIMIT');assert.equal(doc.events.length,200);
});
test('cloud growth page preserves failed input and shows latest record on conflict refresh',async()=>{
  let definition;const client={login:async()=>({storageEnabled:true}),list:async()=>({revision:8,pets:[{...pet,id:'p'}],events:[{id:'e',petId:'p',type:'daily',date:'2026-01-01',note:'其他设备'}]}),saveEvent:async()=>{throw new Error('版本冲突');}};
  vm.runInNewContext(fs.readFileSync('miniprogram/pages/cloud-growth/index.js','utf8'),{wx:{},Page:p=>definition=p,require:p=>p.includes("growth-view")?require("../miniprogram/shared/growth-view"):{createClient:()=>client},Date,Math,Error,Number});
  const p={...definition,data:structuredClone(definition.data),setData(x){Object.assign(this.data,x);},alive:true,petId:'p'};await p.refresh();p.edit({currentTarget:{dataset:{id:'e'}}});p.data.note='我的输入';await p.save();assert.equal(p.data.editor,true);assert.equal(p.data.note,'我的输入');await p.refresh();assert.equal(p.editRevision,8);assert.match(p.data.notice,/其他设备/);assert.equal(p.data.note,'我的输入');
});
test('database adapter scopes CAS update and replaces arrays instead of merging',async()=>{
  const predicates=[],updates=[];let main,context={APPID:'test-app',OPENID:'test-person'},stored=null;
  const collection={where:q=>{predicates.push(q);return {limit:()=>({get:async()=>({data:stored?[stored]:[]})}),update:async x=>{updates.push(x);return {stats:{updated:0}};}};},add:async({data})=>{stored=data;}};
  const sdk={DYNAMIC_CURRENT_ENV:'dynamic',init:x=>assert.equal(x.env,'dynamic'),getWXContext:()=>context,database:()=>({collection:n=>{assert.equal(n,'zhaobian_pet_accounts_v1');return collection;},command:{set:x=>({replace:x})}})};
  const exports={};vm.runInNewContext(fs.readFileSync('cloudfunctions/zhaobianPetsV1/index.js','utf8'),{exports,require:p=>p==='wx-server-sdk'?sdk:p==='./deployment'?{storageEnabled:true}:require('../cloudfunctions/zhaobianPetsV1/service')});main=exports.main;
  const identity=await main({action:'identity'}),data={expectedUserId:identity.userId,input:pet,requestId:'request-adapter'};
  const first=await main({...data,action:'save',expectedRevision:0});assert.equal(first.ok,true);assert.equal(stored.ownerId,identity.userId);
  const result=await main({...data,action:'remove',id:first.pets[0].id,expectedRevision:1});assert.equal(result.code,'CONFLICT');assert.deepEqual(JSON.parse(JSON.stringify(predicates.at(-1))),{_id:identity.userId,ownerId:identity.userId,revision:1});assert.deepEqual(JSON.parse(JSON.stringify(updates[0].data.pets)),{replace:[]});
});
test('confirmed migration uploads basic data once; local store stays unchanged',async()=>{
  const f=fixture(),s=await session(f);let uploads=0;const raw=JSON.stringify({version:1,pets:[{...pet,id:'p1'}],events:[],memorials:[]});
  const p=pageFixture({importPets:async(items,revision)=>{uploads++;return s.call('import',{items,expectedRevision:revision});}},raw);p.page.previewMigration();p.page.confirmMigration();await p.modal.success({confirm:true});assert.equal(uploads,1);assert.equal(p.page.data.pets.length,1);assert.equal(p.page.data.migration,null);assert.match(p.page.data.notice,/本机数据已保留/);
});
test('client rejects invalid list payload instead of presenting empty data',async()=>{
  let result={ok:true,userId:'a'.repeat(64),storageEnabled:true};const c=createClient({cloud:{init(){},callFunction:async()=>({result})}});await c.login();
  for(const fields of [{pets:[],revision:-1},{pets:[{...pet,id:'same'},{...pet,id:'same'}],revision:1},{pets:[{...pet,id:'x',birthday:'2030-02-30'}],revision:1}]){result={ok:true,userId:'a'.repeat(64),...fields};await assert.rejects(c.list(),/格式异常/);}
});

test('memorial saves server snapshots, isolates selection and preserves data across legacy operations',async()=>{
 const f=fixture(),s=await session(f);let r=await s.call('import',{items:[{...pet,id:'a'},{...pet,id:'b'}],expectedRevision:0});const [a,b]=r.pets;const call=async(action,data)=>{r=await s.call(action,{...data,expectedRevision:r.revision});assert.equal(r.ok,true,r.message);return r;};
 await call('saveEvent',{petId:a.id,input:{type:'daily',date:'2026-01-01',note:'原始回忆'},requestId:'mem-event01'});const eid=r.events[0].id;
 const input={title:'纪念',message:'一直记得',eventIds:[eid]};assert.equal((await s.call('saveMemorial',{petId:b.id,input,expectedRevision:r.revision})).code,'INVALID');
 await call('saveMemorial',{petId:a.id,input});assert.equal(r.memorials[0].memories[0].note,'原始回忆');assert.equal(r.memorials[0].visibility,'private');
 await call('saveEvent',{petId:a.id,id:eid,input:{type:'daily',date:'2026-01-01',note:'后来修改'}});assert.equal(r.memorials[0].memories[0].note,'原始回忆');
 await call('save',{id:a.id,input:{...pet,name:'改名'}});assert.equal(r.memorials.length,1);
 assert.equal((await s.call('saveMemorial',{petId:a.id,input,expectedRevision:1})).code,'CONFLICT');
 await call('saveMemorial',{petId:a.id,input:{...input,title:'新标题'}});assert.equal(r.memorials.length,1);
 await call('removeEvent',{petId:a.id,id:eid});assert.equal(r.memorials[0].memories.length,0);
 await call('removeMemorial',{petId:a.id});assert.equal(r.memorials.length,0);assert.equal(r.pets.length,2);
 await call('saveMemorial',{petId:a.id,input:{...input,eventIds:[]}});await call('remove',{id:a.id});assert.equal(r.memorials.length,0);
});
test('memorial rejects foreign identity, duplicate selections and invalid text atomically',async()=>{
 const f=fixture(),s=await session(f);const r=await s.call('save',{input:pet,requestId:'mem-pet01',expectedRevision:0}),petId=r.pets[0].id;
 for(const input of [{title:'',message:'',eventIds:[]},{title:'纪念',message:'',eventIds:['x','x']},{title:'纪念',message:'',eventIds:['missing']},{title:'纪念',message:'字'.repeat(2001),eventIds:[]}])assert.equal((await s.call('saveMemorial',{petId,input,expectedRevision:1})).code,'INVALID');
 assert.deepEqual((await s.call('list')).memorials,[]);f.setContext({APPID:'app-a',OPENID:'foreign'});const other=await session(f);assert.equal((await other.call('removeMemorial',{petId,expectedRevision:0})).code,'NOT_FOUND');
});
test('memorial page keeps unsaved text after failure and refresh',async()=>{
 let definition;const client={login:async()=>({storageEnabled:true}),list:async()=>({revision:8,pets:[{...pet,id:'p'}],events:[],memorials:[]}),saveMemorial:async()=>{throw new Error('冲突');}};
 vm.runInNewContext(fs.readFileSync('miniprogram/pages/cloud-memorial/index.js','utf8'),{wx:{},Page:p=>definition=p,require:p=>p.includes('cloud-pets')?{createClient:()=>client}:require('../miniprogram/shared/pets'),Date,Math,JSON,Error});
 const p={...definition,data:structuredClone(definition.data),setData(x){Object.assign(this.data,x);}};p.onLoad({petId:'p'});await new Promise(r=>setImmediate(r));p.data.title='保留标题';p.data.message='保留文字';await p.save();assert.equal(p.data.message,'保留文字');assert.equal(p.data.mode,'edit');await p.refresh();assert.equal(p.data.title,'保留标题');assert.match(p.data.notice,/暂无纪念页/);p.preview();assert.equal(p.data.mode,'preview');
});

test('cloud planet defaults, validates, conflicts and survives profile writes',async()=>{
 const f=fixture(),s=await session(f);let r=await s.call('list');assert.deepEqual(r.planetStyle,{version:1,theme:'forest',decoration:'none'});
 r=await s.call('savePlanetStyle',{input:{theme:'night',decoration:'moon'},expectedRevision:0});assert.equal(r.ok,true);assert.equal(r.planetStyle.theme,'night');
 assert.equal((await s.call('savePlanetStyle',{input:{theme:'dusk',decoration:'clouds'},expectedRevision:0})).code,'CONFLICT');
 assert.equal((await s.call('savePlanetStyle',{input:{theme:'bad',decoration:'moon'},expectedRevision:1})).code,'INVALID');
 r=await s.call('save',{input:pet,requestId:'planet-test1',expectedRevision:1});assert.equal(r.planetStyle.decoration,'moon');
 f.setContext({APPID:'app-a',OPENID:'other'});const b=await session(f);assert.equal((await b.call('list')).planetStyle.theme,'forest');
});
test('cloud planet page keeps appearance on failure and maps memorial to cloud pet',async()=>{
 let definition,url;const client={savePlanetStyle:async()=>{throw new Error('版本冲突');}};
 vm.runInNewContext(fs.readFileSync('miniprogram/pages/cloud-planet/index.js','utf8'),{wx:{navigateTo:x=>url=x.url},Page:x=>definition=x,require:p=>p.includes('cloud-pets')?{createClient:()=>client}:require('../demo/planet'),Math,Number,encodeURIComponent,setTimeout,clearTimeout});
 const p={...definition,data:structuredClone(definition.data),setData(x){Object.assign(this.data,x);},alive:true};p.apply({revision:1,pets:[],memorials:[{id:'mem1',petId:'pet1',petName:'豆豆',memories:[],createdAt:'2026-01-01'}],planetStyle:{version:1,theme:'dusk',decoration:'clouds'}});
 await p.chooseStyle({currentTarget:{dataset:{field:'theme',value:'night'}}});assert.equal(p.data.appearance.theme,'dusk');assert.match(p.data.styleError,/版本冲突/);p.view({currentTarget:{dataset:{id:'mem1'}}});assert.equal(url,'/pages/cloud-memorial/index?petId=pet1');
});
test('server and client planet domains match',()=>assert.equal(fs.readFileSync('cloudfunctions/zhaobianPetsV1/planet.js','utf8').replace(/\r\n/g,'\n'),fs.readFileSync('demo/planet.js','utf8').replace(/\r\n/g,'\n')));

test('profile is private, versioned and preserved by legacy updates',async()=>{
 const f=fixture(),s=await session(f),avatar='/9j/2Q==';
 const profile={nickname:'  星星  ',avatar};
 let r=await s.call('saveProfile',{input:profile,expectedRevision:0});
 assert.equal(r.profile.nickname,'星星');assert.equal(r.profile.avatar,avatar);
 assert.equal((await s.call('saveProfile',{input:profile,expectedRevision:0})).code,'CONFLICT');
 r=await s.call('save',{input:{...pet,sex:'female',arrived:'2024-05-02',avatar},requestId:'profile-pet',expectedRevision:1});
 const id=r.pets[0].id;
 r=await s.call('save',{input:{...pet,name:'旧端修改'},id,expectedRevision:2});
 assert.equal(r.pets[0].avatar,avatar);assert.equal(r.pets[0].arrived,'2024-05-02');assert.equal(r.pets[0].sex,'female');
 assert.equal(r.profile.nickname,'星星');
 for(const input of [{nickname:'长'.repeat(21),avatar:''},{nickname:'昵称',avatar:'https://example.org/p.jpg'},{nickname:'昵称',avatar:'/9j/'+ 'A'.repeat(33000)}]){
  assert.equal((await s.call('saveProfile',{input,expectedRevision:3})).code,'INVALID');
 }
 f.setContext({OPENID:'person-b',APPID:'app-a'});const b=await session(f);assert.deepEqual((await b.call('list')).profile,{nickname:'',avatar:''});
});
test('local backup restores new pet attributes, rejects invalid dates and external photo URLs',()=>{
 const pets=require('../demo/pets'),backup=require('../demo/backup'),data=new Map();
 const adapter={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const store=pets.createStore(adapter),input={...pet,birthday:'2023-04-05',arrived:'2024-02-29',sex:'female',avatar:'/9j/2Q=='};
 for(const patch of [{sex:'bad'},{arrived:'2023-02-29'},{arrived:'2020-01-01'},{arrived:'2999-01-01'},{avatar:'file://bad'}])assert.throws(()=>store.save({...input,...patch}));
 store.save(input);const service=backup.createService(adapter),original=store.list(),file=service.exportFile();store.remove(original[0].id);service.restore(file.text,service.preview(file.text));assert.deepEqual(store.list(),original);
});
test('calendar age and inclusive companionship handle year and month boundaries',()=>{
 const {describe}=require('../miniprogram/shared/portrait');
 const now=new Date(2026,0,1);
 assert.equal(describe({birthday:'2024-01-02'},now).age,'1岁11个月');
 assert.equal(describe({arrived:'2025-12-31'},now).days,'相伴第 2 天');
 assert.equal(describe({arrived:'2026-01-01'},now).days,'相伴第 1 天');
 assert.equal(describe({},now).age,'');
});
test('cancelled and failed image choices retain previous avatar and unlock form',()=>{
 const {methods}=require('../miniprogram/shared/portrait');
 const p={data:{avatar:'existing'},setData(x){Object.assign(this.data,x);}};
 try{for(const errMsg of ['chooseMedia:fail cancel','permission denied']){
 global.wx={chooseMedia:args=>args.fail({errMsg})};methods.choosePhoto.call(p);assert.equal(p.data.avatar,'existing');assert.equal(p.data.busy,false);assert.equal(!!p.data.error,!errMsg.includes('cancel'));
 }}finally{delete global.wx;}
});

test('cloud journal validates photos, preserves them for older clients and removes explicitly',async()=>{
  const s=await session(fixture());
  const {pets:[{id:petId}]}=await s.call('save',{input:pet,requestId:'request-0001',expectedRevision:0});
  const input={type:'daily',note:'公园',date:'2026-01-02'},photo='/9j/2Q==';
  const request={petId,requestId:'journal-0001',expectedRevision:1};
  for(const bad of ['file://test','/9j/'+'a'.repeat(65536),42]){
    assert.equal((await s.call('saveEvent',{...request,input:{...input,photo:bad}})).code,'INVALID');
  }
  const result=await s.call('saveEvent',{...request,input:{...input,photo}});
  const id=result.events[0].id;
  assert.equal((await s.call('list')).events[0].photo,photo);
  const edited=await s.call('saveEvent',{petId,id,input,expectedRevision:2});
  assert.equal(edited.events[0].photo,photo);
  const cleared=await s.call('saveEvent',{petId,id,input:{...input,photo:''},expectedRevision:3});
  assert.equal(cleared.events[0].photo,undefined);
});

test('cloud care records validate and round trip, including legacy edits and clearing reminders',async()=>{
  const s=await session(fixture());
  const {pets:[{id:petId}]}=await s.call('save',{input:pet,requestId:'request-0001',expectedRevision:0});
  const input={type:'daily',note:'',date:'2025-01-01',care:{name:'项目 A',kind:'vaccine',due:'2026-01-01'}};
  const req={petId,requestId:'health-0001',expectedRevision:1};
  assert.equal((await s.call('saveEvent',{...req,input:{...input,care:{...input.care,due:'2025-02-30'}}})).code,'INVALID');
  const {events:[{id}]}=await s.call('saveEvent',{...req,input});
  assert.deepEqual((await s.call('list')).events[0].care,input.care);
  const legacy={type:'daily',date:input.date,note:'备注'};
  const edited=await s.call('saveEvent',{petId,id,input:legacy,expectedRevision:2});
  assert.deepEqual(edited.events[0].care,input.care);
  const cleared=await s.call('saveEvent',{petId,id,input:{...input,care:{...input.care,due:''}},expectedRevision:3});
  assert.equal(cleared.events[0].care.due,'');
});

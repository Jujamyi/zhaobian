const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const P=require('../demo/pets');
function fixture(){let raw=null,writes=0;const adapter={getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++;}};const store=P.createStore(adapter);const a=store.save({name:'米粒',species:'cat'})[0].id;const b=store.save({name:'芝麻',species:'dog'})[1].id;store.saveEvent(a,{type:'daily',date:'2026-01-01',note:'一起晒太阳'});store.saveEvent(b,{type:'weight',date:'2026-01-01',weight:5});return {store,adapter,a,b,event:store.events(a)[0].id,other:store.events(b)[0].id,raw:()=>raw,writes:()=>writes};}
test('memorial preview never writes; create edit reload force private with one page per pet',()=>{
 const f=fixture(),input={title:' 米粒的回忆 ',message:' 陪伴 ',eventIds:[f.event],visibility:'public'};const before=f.raw(),writes=f.writes();
 assert.equal(f.store.previewMemorial(f.a,input).visibility,'private');assert.equal(f.raw(),before);assert.equal(f.writes(),writes);
 const m=f.store.saveMemorial(f.a,input);assert.equal(m.title,'米粒的回忆');assert.equal(m.visibility,'private');assert.equal(m.memories.length,1);
 const reloaded=P.createStore(f.adapter);assert.deepEqual(reloaded.getMemorial(m.id),m);assert.throws(()=>reloaded.saveMemorial(f.a,input),/已有/);
 const edited=reloaded.saveMemorial(f.a,{title:'新的标题',eventIds:[]},m.id);assert.equal(edited.createdAt,m.createdAt);assert.equal(edited.memories.length,0);assert.equal(edited.id,m.id);assert.equal(reloaded.memorials().length,1);
});
test('memorial rejects cross-pet, duplicate, stale records and stale page edits without writing',()=>{
 const f=fixture(),before=f.raw();
 for(const eventIds of [[f.other],[f.event,f.event],['missing'],'bad'])assert.throws(()=>f.store.saveMemorial(f.a,{title:'回忆',eventIds}));
 assert.throws(()=>f.store.saveMemorial('missing',{title:'回忆'}));assert.throws(()=>f.store.saveMemorial(f.a,{title:'回忆'},'missing'));assert.equal(f.raw(),before);
 const m=f.store.saveMemorial(f.a,{title:'回忆'});const after=f.raw();assert.throws(()=>f.store.saveMemorial(f.b,{title:'回忆'},m.id));assert.equal(f.raw(),after);
});
test('saved memories retain snapshots; source removal removes only its linked memory',()=>{
 const f=fixture(),m=f.store.saveMemorial(f.a,{title:'回忆',eventIds:[f.event]});f.store.saveEvent(f.a,{type:'daily',date:'2026-01-01',note:'改过的文字'},f.event);
 assert.equal(f.store.getMemorial(m.id).memories[0].note,'一起晒太阳');const writes=f.writes();f.store.removeEvent(f.a,f.event);assert.equal(f.writes(),writes+1);assert.equal(f.store.getMemorial(m.id).memories.length,0);assert.equal(f.store.events(f.b).length,1);
});
test('delete memorial preserves source data; deleting pet cascades atomically to only own page',()=>{
 const f=fixture(),input={title:'回忆',eventIds:[f.event]},m=f.store.saveMemorial(f.a,input);f.store.removeMemorial(m.id);assert.equal(f.store.list().length,2);assert.equal(f.store.events(f.a).length,1);assert.throws(()=>f.store.getMemorial(m.id));
 f.store.saveMemorial(f.a,input);const other=f.store.saveMemorial(f.b,{title:'芝麻的回忆',eventIds:[f.other]});const writes=f.writes();f.store.remove(f.a);assert.equal(f.writes(),writes+1);assert.equal(f.store.memorials().length,1);assert.equal(f.store.getMemorial(other.id).petId,f.b);assert.equal(f.store.events(f.b).length,1);
});
test('legacy envelopes gain memorials without losing pets or growth; malformed pages are protected',()=>{
 const f=fixture(),legacy=JSON.parse(f.raw());delete legacy.memorials;f.adapter.setItem(P.key,JSON.stringify(legacy));f.store.saveMemorial(f.a,{title:'回忆'});assert.equal(f.store.events(f.a).length,1);assert.equal(f.store.list().length,2);
 for(const change of [m=>{m.visibility='public';},m=>{m.memories=[{sourceEventId:f.other,type:'daily',date:'2026-01-01',note:'错宠物'}];},m=>{m.createdAt='bad';}]){const data=JSON.parse(f.raw());change(data.memorials[0]);const raw=JSON.stringify(data);f.adapter.setItem(P.key,raw);assert.throws(()=>f.store.save({name:'改名',species:'cat'},f.a));assert.equal(f.raw(),raw);f.adapter.setItem(P.key,JSON.stringify({...legacy,memorials:[]}));f.store.saveMemorial(f.a,{title:'回忆'});}
});
test('memorial Unicode boundaries and failed storage preserve saved version',()=>{
 const f=fixture();assert.equal(P.validateMemorial({title:'🐈'.repeat(40),message:'🐈'.repeat(2000)}).title.length,80);for(const input of [{title:' '},{title:'猫'.repeat(41)},{title:'回忆',message:'字'.repeat(2001)}])assert.throws(()=>P.validateMemorial(input));
 const m=f.store.saveMemorial(f.a,{title:'回忆'}),before=f.raw();f.adapter.setItem=()=>{throw new Error('quota');};const failing=P.createStore(f.adapter);assert.throws(()=>failing.saveMemorial(f.a,{title:'修改'},m.id),/quota/);assert.equal(f.raw(),before);
});
test('native memorial controller validates, previews, saves, reloads and deletes with confirmation',()=>{
 const f=fixture();let definition,confirmation,back=0;const wx={getStorageSync:()=>f.raw(),setStorageSync:f.adapter.setItem,showModal:o=>{confirmation=o;},navigateBack:()=>{back++;}};
 const source=fs.readFileSync(path.join(__dirname,'../miniprogram/pages/memorial/index.js'),'utf8');
 const create=options=>{vm.runInNewContext(source,{require:()=>P,wx,Page:p=>{definition=p;}});const p=definition;p.setData=function(update){Object.assign(this.data,update);};p.onLoad(options);return p;};
 const p=create({petId:f.a,edit:'1'});p.field({currentTarget:{dataset:{field:'title'}},detail:{value:''}});p.save();assert.match(p.data.error,/标题/);p.field({currentTarget:{dataset:{field:'title'}},detail:{value:'一起走过'}});p.select({detail:{value:[f.event]}});const before=f.raw();p.preview();assert.equal(p.data.mode,'preview');assert.equal(f.raw(),before);assert.equal(p.data.record.memories.length,1);p.back();assert.equal(p.data.title,'一起走过');p.save();assert.equal(p.data.mode,'detail');assert.equal(p.data.saved,true);
 const q=create({id:p.memorialId});assert.equal(q.data.mode,'detail');q.edit();assert.equal(q.data.choices[0].checked,true);q.remove();confirmation.success({confirm:false});assert.equal(f.store.memorials().length,1);q.remove();confirmation.success({confirm:true});assert.equal(back,1);assert.equal(f.store.memorials().length,0);assert.equal(f.store.events(f.a).length,1);
 const missing=create({petId:'missing'});assert.equal(missing.data.loadError,true);assert.ok(missing.data.error);
});

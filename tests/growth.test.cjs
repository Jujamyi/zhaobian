const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../demo/pets');
function setup(){const data={};const adapter={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;}};const store=P.createStore(adapter);const a=store.save({name:'米粒',species:'dog'})[0];const b=store.save({name:'芝麻',species:'cat'})[1];return {data,adapter,store,a,b};}
const daily={type:'daily',date:'2024-01-01',note:'第一次散步'};
test('timeline CRUD is persistent, date sorted and isolated per pet',()=>{
 const {adapter,store,a,b}=setup();store.saveEvent(a.id,daily);store.saveEvent(a.id,{...daily,date:'2025-01-01'});store.saveEvent(b.id,{...daily,note:'另一只宠物'});
 const reloaded=P.createStore(adapter);assert.equal(reloaded.events(a.id).length,2);assert.equal(reloaded.events(a.id)[0].date,'2025-01-01');
 const id=reloaded.events(a.id)[0].id;reloaded.saveEvent(a.id,{type:'weight',date:'2025-01-02',weight:'26.50',note:''},id);
 assert.equal(store.events(a.id)[0].weight,26.5);assert.equal(store.events(b.id)[0].note,'另一只宠物');
 assert.throws(()=>store.saveEvent(b.id,daily,id));assert.throws(()=>store.removeEvent(b.id,id));
 store.removeEvent(a.id,id);assert.equal(store.events(a.id).length,1);
 assert.throws(()=>store.saveEvent('missing',daily));
});
test('record validation rejects empty, future, impossible, negative and overprecise values',()=>{
 for(const x of [{...daily,note:' '},{...daily,note:'字'.repeat(1001)},{...daily,date:''},{...daily,date:'9999-01-01'},{...daily,date:'2025-02-29'},{...daily,type:'unknown'}])assert.throws(()=>P.validateEvent(x));
 for(const weight of ['','0','-1','NaN','Infinity','300.01','1.001','1e2'])assert.throws(()=>P.validateEvent({...daily,type:'weight',weight}));
 for(const weight of ['0.01','300','26.50'])assert.equal(P.validateEvent({...daily,type:'weight',weight}).weight,Number(weight));
 assert.equal(P.validateEvent({...daily,weight:'99'}).weight,null);
});
test('legacy pets migrate without losing records when a pet is edited',()=>{
 const {data,store,a}=setup();const old=JSON.parse(data[P.key]);delete old.events;data[P.key]=JSON.stringify(old);
 assert.deepEqual(store.events(a.id),[]);store.saveEvent(a.id,daily);store.save({name:'新名字',species:'dog'},a.id);
 assert.equal(store.events(a.id)[0].note,daily.note);
});
test('pet removal cascades only own events in one atomic storage write',()=>{
 const {store,adapter,a,b}=setup();store.saveEvent(a.id,daily);store.saveEvent(b.id,daily);
 let count=0;const original=adapter.setItem;adapter.setItem=(...args)=>{count++;original(...args);};store.remove(a.id);
 assert.equal(count,1);assert.equal(store.events(b.id).length,1);assert.throws(()=>store.events(a.id));
});
test('storage failures and corrupt event data preserve the saved payload',()=>{
 const {data,adapter,store,a}=setup();store.saveEvent(a.id,daily);const before=data[P.key];
 adapter.setItem=()=>{throw new Error('quota');};assert.throws(()=>store.saveEvent(a.id,{...daily,note:'新记录'}));assert.equal(data[P.key],before);
 assert.throws(()=>store.remove(a.id));assert.equal(data[P.key],before);
 const broken=JSON.parse(before);broken.events[0].petId='missing';data[P.key]=JSON.stringify(broken);
 assert.throws(()=>store.events(a.id));assert.throws(()=>store.save({name:'测试',species:'cat'}));
});

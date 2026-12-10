const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const P=require('../demo/pets');
function storage(){const data={};return {data,getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;}};}
const pet={name:' 米粒 ',species:'dog',breed:'金毛',birthday:'2024-02-29'};
test('create edit delete and reload persist without changing other pets',()=>{
 const memory=storage(),a=P.createStore(memory);assert.deepEqual(a.list(),[]);
 const first=a.save(pet)[0];a.save({...pet,name:'芝麻',species:'cat'});
 const b=P.createStore(memory);assert.equal(b.list().length,2);
 b.save({...pet,name:'米粒新名字'},first.id);assert.equal(b.list()[0].name,'米粒新名字');
 assert.equal(b.list()[1].name,'芝麻');b.remove(first.id);assert.equal(a.list().length,1);
 a.remove(a.list()[0].id);assert.deepEqual(P.createStore(memory).list(),[]);
});
test('invalid fields and invalid or future dates fail before writing',()=>{
 const now=new Date('2026-12-10T12:00:00');
 for(const update of [{name:' '},{name:'猫'.repeat(21)},{species:'bird'},{birthday:'2024-02-30'},{birthday:'2026-12-11'},{birthday:'abc'},{breed:'猫'.repeat(41)}])assert.throws(()=>P.validate({...pet,...update},now));
 assert.equal(P.validate({...pet,birthday:''},now).birthday,'');
 assert.equal(P.validate(pet,now).name,'米粒');
 assert.equal(P.validate({...pet,name:'🐈'.repeat(20)},now).name.length,40);
});
test('corrupt storage cannot be silently overwritten',()=>{
 const memory=storage();memory.setItem(P.key,'broken');const before=memory.data[P.key];
 const store=P.createStore(memory);assert.throws(()=>store.list());assert.throws(()=>store.save(pet));
 assert.equal(memory.data[P.key],before);
 memory.setItem(P.key,JSON.stringify({version:2,pets:[]}));assert.throws(()=>store.list());
});
test('failed write and stale edit do not mutate the last saved record',()=>{
 const memory=storage(),store=P.createStore(memory);const original=store.save(pet);
 memory.setItem=()=>{throw new Error('quota exceeded');};
 const failed=P.createStore(memory);assert.throws(()=>failed.save({...pet,name:'修改'},original[0].id));
 assert.deepEqual(store.list(),original);assert.throws(()=>store.save(pet,'missing'));assert.throws(()=>store.remove('missing'));
});
test('native and browser pet domain code match',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');
 assert.equal(read('demo/pets.js'),read('miniprogram/shared/pets.js'));
});

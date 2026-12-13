const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const file=path.resolve(__dirname,'../miniprogram/pages/pet-home/index.js');
function page(wx={}){
  let definition;
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{
    Page:p=>definition=p,wx,require:require('node:module').createRequire(file)
  });
  definition.setData=function(patch){Object.assign(this.data,patch)};
  return definition;
}
const pet={id:'p',name:'团子',species:'cat',birthday:'2023-01-01',arrived:'2023-02-01'};
const state={version:1,pets:[pet,{...pet,id:'other'}],events:[],memorials:[]};
test('local home refreshes on return and clears removed pets',async()=>{
  let value=state;
  const p=page({getStorageSync:()=>JSON.stringify(value)});
  p.onLoad({source:'local',petId:'p'});
  await p.onShow();
  assert.ok(p.data.pet.age&&p.data.pet.days);
  assert.equal(p.data.trend,null);
  value={...state,pets:[]};
  await p.onShow();
  assert.equal(p.data.pet,null);
  assert.ok(p.data.error);
});
test('summary isolates pets, limits newest photos, and sorts the two nearest reminders',()=>{
  const p=page();
  p.onLoad({source:'local',petId:'p'});
  const events=[1,2,3,4].map(i=>({petId:'p',id:String(i),date:'2025-01-0'+i,photo:'photo'+i,
    type:'daily',care:{kind:'vaccine',name:'A'+i,due:'2026-01-0'+i}}));
  events.push({petId:'other',type:'weight',weight:10,photo:'private',date:'2026-02-01'});
  p.showPet({...state,events});
  assert.equal(p.data.count,4);
  assert.equal(p.data.trend,null);
  assert.equal(p.data.photoCount,4);
  assert.equal(p.data.photos.length,3);
  assert.equal(p.data.photos[0].photo,'photo4');
  assert.equal(p.data.reminderCount,4);
  assert.equal(p.data.upcoming.length,2);
  assert.equal(p.data.upcoming[0].name,'A1');
  assert.ok(!JSON.stringify(p.data).includes('private'));
});
test('cloud links retain the source and refuse to fall back to local storage on error',async()=>{
  let url;
  const p=page({navigateTo:o=>url=o.url});
  p.onLoad({source:'cloud',petId:'p'});
  p.client={login:async()=>({storageEnabled:true}),list:async()=>state};
  await p.onShow();
  for(const target of ['health','album','weight','memorial']){
    p.open({currentTarget:{dataset:{target}}});
    assert.equal(url,target==='memorial'?'/pages/cloud-memorial/index?petId=p':'/pages/cloud-growth/index?petId=p&filter='+target);
  }
  p.client.list=async()=>{throw Error('offline')};
  await p.onShow();
  assert.equal(p.data.error,'offline');
  assert.equal(p.data.pet,null);
});

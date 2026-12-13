const {test}=require('node:test');
const assert=require('node:assert/strict');
const menu=require('../miniprogram/shared/archive-menu');
for(const cloud of [true,false])test((cloud?'cloud':'local')+' menu routes to the chosen pet and does not act on cancel or stale selections',()=>{
 const calls=[],page={data:{pets:[{id:'first'},{id:'second'}]}};
 for(const name of ['edit','remove','editPet','deletePet'])page[name]=e=>calls.push([name,e.currentTarget.dataset.id]);
 let sheet;const api={showActionSheet:x=>sheet=x};
 const open=()=>menu(page,{currentTarget:{dataset:{id:'second'}}},cloud,api);
 open();assert.deepEqual(calls,[]);
 sheet.success({tapIndex:0});open();sheet.success({tapIndex:1});
 assert.deepEqual(calls,[[cloud?'edit':'editPet','second'],[cloud?'remove':'deletePet','second']]);
 open();page.data.pets.pop();sheet.success({tapIndex:1});assert.equal(calls.length,2);
});

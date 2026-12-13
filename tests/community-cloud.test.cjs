const test=require('node:test');
const assert=require('node:assert/strict');
const {createService}=require('../cloudfunctions/zhaobianCommunityV1/service');
const input={category:'用品实测',title:'测试',text:'体验',usageDays:5,commercial:'no',photo:'/9j/2Q=='};
const submit={action:'submit',input,requestId:'example-001'};
function fixture(){
  const docs=new Map();
  const match=(row,q)=>row&&Object.keys(q).every(k=>row[k]===q[k]);
  const repo={
    async add(row){if(docs.has(row._id))throw Error('duplicate');docs.set(row._id,row);},
    async find(q){return Array.from(docs.values()).filter(row=>match(row,q));},
    async remove(q){return match(docs.get(q._id),q)&&docs.delete(q._id);}
  };
  const user=OPENID=>createService(repo,()=>({APPID:'app',OPENID}));
  return {docs,a:user('first'),b:user('second'),guest:user('')};
}
test('cloud submissions stay private until an administrator approves and exclude private fields',async()=>{
  const {docs,a,b,guest}=fixture();
  assert.equal((await guest(submit)).ok,false);
  const {id}=await a({...submit,input:{...input,status:'approved',owner:'second',pets:['private']}});
  assert.equal(docs.get(id).status,'pending');
  assert.equal((await a({action:'mine'})).posts[0].photo,input.photo);
  assert.deepEqual((await b({action:'mine',owner:docs.get(id).owner})).posts,[]);
  assert.deepEqual((await b({action:'feed'})).posts,[]);
  assert.equal((await b({action:'remove',id})).ok,false);
  docs.get(id).status='approved';
  const [post]=(await b({action:'feed'})).posts;
  assert.equal(post.own,false);
  assert.equal(post.owner,undefined);
  assert.equal(post.pets,undefined);
  assert.equal((await a({action:'remove',id})).ok,true);
  assert.equal(docs.size,0);
});
test('submission retries are idempotent and malformed posts never persist',async()=>{
  const {docs,a}=fixture();
  for(const patch of [{photo:'file:///private'},{photo:'/9j/'+'a'.repeat(65536)},{usageDays:0},{commercial:''}]){
    assert.equal((await a({...submit,input:{...input,...patch}})).ok,false);
  }
  assert.equal(docs.size,0);
  assert.deepEqual(await a(submit),await a(submit));
  assert.equal((await a({...submit,input:{...input,title:'不同内容'}})).ok,false);
  assert.equal(docs.size,1);
});
test('server and mini program share submission validation',()=>{
  const fs=require('node:fs');
  const read=p=>fs.readFileSync(p,'utf8').replace(/\r/g,'');
  assert.equal(read('miniprogram/shared/community.js'),read('cloudfunctions/zhaobianCommunityV1/community.js'));
});
test('cancelled publication never uploads and submission only sends the selected fields',async t=>{
  let page,modal,calls=0,submitted=false;
  const file=require.resolve('../miniprogram/pages/community-edit/index');
  t.after(()=>{delete global.wx;delete global.Page;delete require.cache[file];});
  global.Page=p=>page=p;
  global.wx={showModal:o=>modal=o,navigateBack(){},cloud:{init(){},async callFunction({data}){
    calls++;assert.deepEqual(data.input,input);return {result:{ok:true}};
  }}};
  require(file);
  page.setData=d=>Object.assign(page.data,d);
  page.getOpenerEventChannel=()=>({emit:event=>submitted=event==='submitted'});
  page.onLoad({cloud:'1'});
  page.setData({...input,categoryIndex:1,commercialIndex:1,private:'do not publish'});
  page.save();
  await modal.success({confirm:false});
  assert.equal(calls,0);
  assert.equal(page.data.busy,false);
  page.save();
  await modal.success({confirm:true});
  assert.equal(calls,1);
  assert.ok(submitted);
});

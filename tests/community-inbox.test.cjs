const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function pageWith(request){
  let page;
  const urls=[];
  const wx={navigateTo:({url})=>urls.push(url),showToast(){},stopPullDownRefresh(){}};
  vm.runInNewContext(fs.readFileSync('miniprogram/pages/community-inbox/index.js','utf8'),{
    Page:p=>page=p,require:()=>request,wx
  });
  page.setData=d=>Object.assign(page.data,d);
  return {page,urls};
}
const messages=['post','profile'].map((target,i)=>({id:'msg'+i,type:i?'follow':'like',target,read:false,createdAt:'2026-12-13T01:00:00Z'}));
const tap=i=>({currentTarget:{dataset:{id:'msg'+i}}});
test('tap marks only one item, follows its link, and read all updates remaining rows',async()=>{
  const {page,urls}=pageWith(async action=>{
    if(action==='inbox')return {messages,more:false,unread:2};
    return {unread:action==='readAll'?0:1};
  });
  await page.onShow();
  await page.read(tap(0));
  assert.equal(page.data.unread,1);
  assert.equal(page.data.messages[1].read,false);
  assert.match(urls[0],/mode=message&id=msg0/);
  await page.readAll();
  assert.equal(page.data.unread,0);
  assert.ok(page.data.messages.every(m=>m.read));
  await page.read(tap(1));
  assert.equal(urls[1],'/pages/community-author/index');
});
test('read failures keep the unread state and stale responses cannot reopen a hidden page',async()=>{
  let resolve;
  const {page,urls}=pageWith(async action=>{
    if(action==='inbox')return {messages,more:false,unread:2};
    if(action==='readAll')throw Error('offline');
    return new Promise(done=>resolve=done);
  });
  await page.onShow();
  await page.readAll();
  assert.equal(page.data.unread,2);
  assert.equal(page.data.busy,false);
  const pending=page.read(tap(0));
  page.onHide();
  resolve({unread:1});
  await pending;
  assert.equal(urls.length,0);
});

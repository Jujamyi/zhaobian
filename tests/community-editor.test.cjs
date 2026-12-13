const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const C=require('../miniprogram/shared/community');
const src=fs.readFileSync('miniprogram/pages/community-edit/index.js','utf8');
function editor(storage,options={},request=()=>{},api={}){
  let page;
  const wx={getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,structuredClone(v)),
    removeStorageSync:k=>storage.delete(k),pageScrollTo(){},navigateBack(){},...api};
  const modules={'../../shared/community':C,'../../shared/model':{posts:[]},
    '../../shared/community-client':request,'../../shared/portrait':{}};
  vm.runInNewContext(src,{wx,Page:p=>page=p,require:p=>modules[p],clearTimeout,setTimeout});
  page.setData=patch=>Object.assign(page.data,patch);
  page.getOpenerEventChannel=()=>({emit(){}});
  page.onLoad(options);
  return page;
}
const photos=['/9j/AA==','/9j/BA==','/9j/CA=='];
const fields={title:'日记',text:'小满',commercialIndex:1,photos};
const tap=(index,action)=>({currentTarget:{dataset:{index,action}}});
test('reordering, preview, and local draft restore keep the intended cover and text',()=>{
  const storage=new Map(),page=editor(storage);
  page.update(fields);
  page.changePhoto(tap(2,'left'));
  page.changePhoto(tap(1,'cover'));
  page.onUnload();
  const next=editor(storage);
  assert.equal(next.data.photoCount,3);
  assert.ok(next.data.slots[0].cover);
  assert.equal(next.data.slots[1].canMove,false);
  assert.ok(next.data.slots[2].canMove);
  assert.deepEqual(Array.from(next.data.photos),[photos[2],photos[0],photos[1]]);
  assert.equal(editor(storage,{cloud:'1'}).data.title,'');
  next.previewPost();
  assert.equal(next.data.preview.title,fields.title);
  assert.equal(storage.has(C.key),false);
  next.resume();next.save();
  assert.equal(storage.has(next.key),false);
  const [post]=JSON.parse(storage.get(C.key)).posts;
  assert.equal(post.photo,photos[2]);
  const edit=editor(storage,{id:post.id});
  edit.changePhoto(tap(2,'remove'));
  edit.changePhoto(tap(1,'remove'));
  edit.previewPost();edit.save();
  assert.equal(JSON.parse(storage.get(C.key)).posts[0].extraPhotos,undefined);
});
test('a failed cloud submission retains the draft and request token until success',async()=>{
  const storage=new Map(),calls=[];
  let modal;
  const request=async(action,data)=>{calls.push(data);if(calls.length===1)throw Error('offline');};
  const open=()=>editor(storage,{cloud:'1'},request,{showModal:o=>modal=o});
  const page=open();page.update(fields);page.previewPost();page.save();
  await modal.success({confirm:true});
  assert.equal(page.data.error,'offline');
  page.onUnload();
  const next=open();next.previewPost();next.save();await modal.success({confirm:true});
  assert.equal(calls[0].requestId,calls[1].requestId);
  assert.deepEqual(Array.from(calls[1].input.extraPhotos),photos.slice(1));
  assert.equal(storage.size,0);
});
test('discard needs confirmation and storage failures remain visible',()=>{
  const storage=new Map();let modal;
  const page=editor(storage,{},undefined,{showModal:o=>modal=o});
  page.update(fields);page.onHide();page.discard();modal.success({confirm:false});
  assert.equal(storage.size,1);
  page.discard();modal.success({confirm:true});page.onUnload();
  assert.equal(storage.size,0);
  const full=editor(storage,{},undefined,{setStorageSync(){throw Error('quota')}});
  full.update(fields);full.onHide();
  assert.match(full.data.draftStatus,/失败/);
});

test('review waits for every distinct picture and fails closed on an image error',async()=>{
  let page,modal;
  const post={id:'example',photo:photos[0],extraPhotos:photos.slice(1)};
  vm.runInNewContext(fs.readFileSync('miniprogram/pages/community-review/index.js','utf8'),{
    Page:p=>page=p,require:()=>async()=>({posts:[post],more:false}),wx:{showModal:o=>modal=o}
  });
  page.setData=patch=>{
    for(const [key,value] of Object.entries(patch)){
      if(key.startsWith('posts[0].'))post[key.split('.')[1]]=value;
      else page.data[key]=value;
    }
  };
  await page.onShow();
  const image=index=>({currentTarget:{dataset:{id:post.id,index}}});
  const approve=()=>page.decide({currentTarget:{dataset:{id:post.id,decision:'approved'}}});
  for(const index of [0,1,1])page.photoLoaded(image(index));
  approve();assert.equal(modal,undefined);
  page.photoLoaded(image(2));approve();assert.ok(modal);
  await modal.success({confirm:false});modal=undefined;
  page.photoError(image(2));approve();assert.equal(modal,undefined);
});

test('signing is opt-in per submission and never restored from drafts',async()=>{
  const storage=new Map(),calls=[];
  let modal;
  const request=async(action,data)=>{
    if(action==='myProfile')return {profile:{id:'author-id',name:'小满'}};
    calls.push(data);
  };
  const open=()=>editor(storage,{cloud:'1'},request,{showModal:o=>modal=o});
  const page=open();
  await page.onShow();
  page.update(fields);
  page.sign({detail:{value:true}});
  page.onUnload();
  const next=open();
  await next.onShow();
  assert.equal(next.data.signed,false);
  next.save();
  assert.match(modal.content,/匿名/);
  await modal.success({confirm:false});
  next.sign({detail:{value:true}});
  next.save();
  assert.match(modal.content,/小满/);
  await modal.success({confirm:true});
  assert.equal(calls[0].byline,'author-id');
});

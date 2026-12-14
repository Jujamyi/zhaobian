const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const album=require('../miniprogram/shared/memory-album');
const event=dataset=>({currentTarget:{dataset}});

function player(source=''){
  let page,now=0,tick,media,receive;
  vm.runInNewContext(fs.readFileSync(require.resolve('../miniprogram/pages/memory-album/index'),'utf8'),{
    Page:p=>{page=p;},require:()=>album,Date:{now:()=>now},
    wx:{chooseMedia:opts=>{media=opts;}},
    setTimeout:(callback,delay)=>{tick={callback,delay};return 1;},
    clearTimeout:()=>{tick=null;}
  });
  page.setData=patch=>Object.assign(page.data,patch);
  page.getOpenerEventChannel=()=>({on:(name,fn)=>{assert.equal(name,'memories');receive=fn;}});
  page.onLoad({source});
  return {page,tick:()=>tick,elapsed:n=>{now+=n;},media:()=>media,receive};
}

test('album uses selected snapshots and current photos of the same pet in date order',()=>{
  const r={title:'一起',petName:'小满',petId:'p',message:'想你',memories:[
    {sourceEventId:'late',date:'2025-12-12',note:'那天',type:'daily'},
    {sourceEventId:'early',date:'2024-10-11',note:'',type:'weight',weight:4.5}
  ]};
  const slides=album.fromRecord(r,[
    {petId:'p',id:'late',note:'已经改过',photo:'jpeg'},
    {petId:'other',id:'early',photo:'private'},
    {petId:'p',id:'unselected',photo:'skip'}
  ]);
  assert.deepEqual(slides.map(s=>s.text),['一起','4.5 kg','那天','想你']);
  assert.equal(slides[1].src,'');
  assert.equal(slides[2].src,'data:image/jpeg;base64,jpeg');
  assert.equal(r.memories[0].sourceEventId,'late');
  assert.equal(album.fromRecord({...r,message:'',memories:[]},[]).length,1);
});

test('pause accounts for elapsed time and backgrounding stops playback',()=>{
  const {page,tick,elapsed}=player();
  elapsed(1800);
  page.toggle();
  assert.equal(tick(),null);
  page.toggle();
  assert.equal(tick().delay,3200);
  tick().callback();
  assert.equal(page.data.index,1);
  page.onHide();
  page.onShow();
  assert.equal(tick(),null);
  page.step(event({delta:1}));
  assert.equal(page.data.index,2);
  assert.equal(page.data.playing,false);
  page.failed(event({serial:1}));
  assert.equal(page.data.broken,false);
  page.failed(event({serial:page.data.serial}));
  assert.equal(page.data.broken,true);
  page.replay();
  assert.equal(page.data.index,0);
  assert.equal(page.data.broken,false);
  for(let i=0;i<page.data.total;i++)tick().callback();
  assert.equal(page.data.ended,true);
  page.toggle();
  assert.equal(page.data.index,0);
  page.onUnload();
  assert.equal(tick(),null);
});

test('long memorial captions are paginated without losing characters',()=>{
  const {page,receive}=player('memorial');
  const text='想你🐾'.repeat(100);
  receive({title:'回忆',slides:[{text,date:'今天',src:''}]});
  assert.equal(page.slides.map(s=>s.text).join(''),text);
  assert.equal(page.data.total,6);
  assert.ok(page.slides.every(s=>Array.from(s.text).length<=54));
});

test('temporary photos can be cancelled or replaced without modifying the original film',()=>{
  const {page,media,receive,tick}=player('memorial');
  receive({title:'原相册',slides:[{text:'原文',date:'',src:''}]});
  page.choose();
  media().fail({errMsg:'chooseMedia:fail cancel'});
  assert.equal(page.data.error,'');
  assert.equal(page.data.frame.text,'原文');
  page.choose();
  page.onHide();
  media().success({tempFiles:[{tempFilePath:'a'},{tempFilePath:'b'}]});
  assert.equal(tick(),null);
  page.onShow();
  assert.equal(page.data.playing,true);
  assert.equal(page.data.frame.src,'a');
  tick().callback();
  assert.equal(page.data.frame.src,'b');
  page.restore();
  assert.equal(page.data.title,'原相册');
  assert.equal(page.data.frame.text,'原文');
  page.choose();
  media().fail({errMsg:'not available'});
  assert.ok(page.data.error);
  page.choose();
  page.onUnload();
  media().success({tempFiles:[{tempFilePath:'late'}]});
  assert.equal(tick(),null);
});

test('local and cloud memorials send only selected memories over the page channel',()=>{
  for(const pageName of ['memorial','cloud-memorial']){
    const {page,receive}=player('memorial');
    let parent;
    const wx={navigateTo(opts){
      assert.equal(opts.url,'/pages/memory-album/index?source=memorial');
      opts.success({eventChannel:{emit(name,payload){
        assert.equal(name,'memories');
        assert.ok(!JSON.stringify(payload).includes('unselected'));
        receive(payload);
      }}});
    }};
    const file=require.resolve('../miniprogram/pages/'+pageName+'/index');
    vm.runInNewContext(fs.readFileSync(file,'utf8'),{
      Page:p=>{parent=p;},wx,
      require:id=>id.endsWith('memory-album')?album:{createStore:()=>({}),createClient:()=>({})}
    });
    parent.data.record={title:'相册',petName:'小满',petId:'a',memories:[
      {sourceEventId:'event',date:'2025-05-01',note:'一起散步'}
    ]};
    parent.data.choices=[{id:'event',petId:'a',photo:'chosen'},{id:'other',petId:'a',photo:'unselected'}];
    parent.openAlbum();
    assert.equal(page.data.total,2);
    page.step(event({delta:1}));
    assert.equal(page.data.frame.text,'一起散步');
    assert.equal(page.data.frame.src,'data:image/jpeg;base64,chosen');
  }
});

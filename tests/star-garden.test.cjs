const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function garden(storage=new Map(),scope="local") {
  let definition, timer;
  const source=fs.readFileSync(path.join(__dirname,'../miniprogram/components/star-garden/index.js'),'utf8');
  const lightAt=vm.runInNewContext(source+";lightAt",{
    wx:{
      getStorageSync:key=>storage.get(key),
      setStorageSync:(key,value)=>storage.set(key,value),
      showModal:o=>{definition.confirm=o.success;}
    },
    clearInterval:()=>{},
    Component: c=>{definition=c;},
    setTimeout: fn=>{timer=fn;return 1;},
    clearTimeout: ()=>{timer=null;}
  });
  definition.data.scope=scope;
  const component={
    lightAt,
    confirm:()=>definition.confirm({confirm:true}),
    ...definition.methods,data:definition.data,
    setData(patch){Object.assign(this.data,patch);},
    load(nodes,pets){definition.observers['nodes, pets, scope'].call(this,nodes,pets,this.data.scope);},
    pause(){definition.observers.paused.call(this,true);},
    detach(){definition.lifetimes.detached.call(this);},
    pending:()=>timer
  };
  component.load([],[]);
  return component;
}
const tap=action=>({currentTarget:{dataset:{action}}});

test('sample pets have transient species-specific feedback',()=>{
  const g=garden();
  g.load([], [{id:'private',name:'未建纪念页'}]);
  assert.equal(g.data.friend.demo,true);
  g.react(tap('pat'));
  assert.match(g.data.message,/蹭/);
  g.react(tap('star'));
  assert.equal(g.data.action,'pat');
  g.nextFriend();
  assert.equal(g.pending(),null);
  assert.equal(g.data.friend.species,'dog');
  g.react(tap('pat'));
  assert.match(g.data.message,/尾巴/);
  g.pending()();
  assert.equal(g.data.action,'');
  g.react(tap('star'));
  assert.match(g.data.message,/点亮/);
  g.pause();
  assert.equal(g.pending(),null);
  g.react(tap('star'));
  g.detach();
  assert.equal(g.pending(),null);
});

test('only current memorials appear and pagination clears old reactions',()=>{
  const g=garden();
  const nodes=[{id:'m1',petId:'1'},{id:'m2',petId:'2'}];
  const pets=[{id:'2',name:'球球',species:'dog'},{id:'1',name:'糖糖',species:'cat'}];
  g.load(nodes,pets);
  assert.equal(g.data.friend.name,'糖糖');
  assert.equal(g.data.friend.demo,false);
  g.nextFriend();
  g.load(nodes,pets);
  assert.equal(g.data.friend.name,'球球');
  g.react(tap('star'));
  g.load(nodes.slice(0,1),pets);
  assert.equal(g.data.friend.name,'糖糖');
  assert.equal(g.data.message,'');
  assert.equal(g.pending(),null);
  g.load([],[]);
  assert.equal(g.data.friend.demo,true);
});

test('both planets register the same garden with motion and visibility controls',()=>{
  for(const page of ['planet','cloud-planet']){
    const root=path.join(__dirname,'../miniprogram/pages',page,'index');
    assert.equal(require(root+'.json').usingComponents['star-garden'],'/components/star-garden/index');
    assert.ok(fs.readFileSync(root+'.wxml','utf8').includes('decoration="{{appearance.decoration}}"'));
    assert.match(fs.readFileSync(root+'.wxml','utf8'),/<star-garden .*paused="{{!motion \|\| !sceneVisible}}"/);
  }
});

test('rest lasts until the pet is woken; quiet gardening preserves sleep',()=>{
  const g=garden();
  g.react(tap('sleep'));
  assert.equal(g.data.sleeping,true);
  assert.equal(g.pending(),null);
  for(const action of ['plant','star']){
    g.react(tap(action));
    assert.equal(g.data.sleeping,true);
    g.pending()();
    assert.equal(g.data.sleeping,true);
  }
  g.react(tap('pat'));
  assert.equal(g.data.sleeping,false);
  g.react(tap('sleep'));
  g.react(tap('sleep'));
  assert.equal(g.data.sleeping,false);
});

test('play and feeding wake a pet and stop on sleep, pause or detach',()=>{
  const g=garden();
  for(const action of ['feed','play']){
    g.react(tap('sleep'));
    g.react(tap(action));
    assert.equal(g.data.sleeping,false);
    assert.equal(g.data.action,action);
    g.react(tap('sleep'));
    assert.equal(g.pending(),null);
    assert.equal(g.data.action,'');
    g.react(tap(action));
    g.pause();
    assert.equal(g.pending(),null);
  }
  g.react(tap('play'));
  g.detach();
  assert.equal(g.pending(),null);
});

test('flower beds are bounded, per companion and isolated across devices',()=>{
  const g=garden();
  for(let n=1;n<=7;n++){
    g.react(tap('plant'));
    g.react(tap('plant'));
    assert.equal(g.data.flowers.length,Math.min(n,6));
    if(n===7)assert.match(g.data.message,/开满/);
    g.pending()();
  }
  g.react(tap('sleep'));
  g.nextFriend();
  assert.equal(g.data.sleeping,false);
  assert.equal(g.data.flowers.length,0);
  g.react(tap('plant'));
  g.nextFriend();
  assert.equal(g.data.flowers.length,6);
  g.nextFriend();
  assert.equal(g.data.flowers.length,1);
  g.load([{id:'m1',petId:'p1'}],[{id:'p1',name:'小满',species:'cat'}]);
  assert.equal(g.data.flowers.length,0);
  g.load([],[]);
  assert.equal(g.data.flowers.length,6);
  assert.equal(garden().data.flowers.length,0);
});

test('garden survives reopening and stays scoped to the account and pet',()=>{
  const db=new Map();
  function open(account,id='p'){
    const g=garden(db,account);
    g.load([{id:'m',petId:id}],[{id,name:'猫猫',species:'cat'}]);
    return g;
  }
  const g=open('local');
  g.react(tap('plant'));
  g.inputLetter({detail:{value:' 想你了。 '}});
  g.saveLetter();
  assert.equal(g.data.draft,'');
  const again=open('local');
  assert.equal(again.data.flowers.length,1);
  assert.equal(again.data.letters[0].body,'想你了。');
  assert.equal(open('local','q').data.letters.length,0);
  const cloud=open('a'.repeat(64));
  assert.equal(cloud.data.flowers.length,0);
  cloud.inputLetter({detail:{value:'另一封信'}});
  cloud.saveLetter();
  assert.equal(open('b'.repeat(64)).data.letters.length,0);
  again.removeLetter({currentTarget:{dataset:{id:again.data.letters[0].id}}});
  again.confirm();
  assert.equal(open('local').data.letters.length,0);
  assert.equal(open('local').data.flowers.length,1);
  assert.equal(open('a'.repeat(64)).data.letters.length,1);
});

test('invalid, stale and failed writes preserve existing letters and draft',()=>{
  const db=new Map();
  const first=garden(db),second=garden(db);
  first.load([],[]);second.load([],[]);
  first.inputLetter({detail:{value:'  '}});
  first.saveLetter();
  assert.equal(db.size,0);
  first.inputLetter({detail:{value:'原文'}});
  first.saveLetter();
  second.inputLetter({detail:{value:'草稿'}});
  second.saveLetter();
  assert.ok(second.data.error);
  assert.equal(second.data.draft,'草稿');
  const key=first.key;
  assert.equal(JSON.parse(db.get(key)).letters[0].body,'原文');
  db.set(key,'broken');
  second.load([],[]);
  second.react(tap('plant'));
  assert.equal(db.get(key),'broken');
  assert.equal(second.data.flowers.length,0);
  first.nextFriend();
  db.set=()=>{throw Error('quota');};
  first.inputLetter({detail:{value:'保留我'}});
  first.saveLetter();
  assert.equal(first.data.draft,'保留我');
  assert.equal(first.data.letters.length,0);
  assert.match(first.data.error,/未能保存/);
});

test('time and weather cycle independently without location or cloud calls',()=>{
  const g=garden();
  assert.deepEqual([5,6,16,17,18,19].map(h=>g.lightAt(0,h)),['midnight','day','day','sunset','sunset','midnight']);
  for(const light of ['day','sunset','midnight']){
    g.cycleDay();
    assert.equal(g.data.light,light);
  }
  g.cycleDay();
  assert.equal(g.data.mode,0);
  for(const weather of [1,2,0]){
    g.cycleWeather();
    assert.equal(g.data.weather,weather);
  }
});


test('an unsaved draft and a pending delete cannot move to a different pet',()=>{
  const g=garden();
  g.inputLetter({detail:{value:'留给小满'}});
  g.saveLetter();
  g.inputLetter({detail:{value:'待续'}});
  g.removeLetter({currentTarget:{dataset:{id:g.data.letters[0].id}}});
  g.nextFriend();
  g.confirm();
  assert.equal(g.data.draft,'');
  assert.equal(g.data.letters.length,0);
  g.nextFriend();
  assert.equal(g.data.draft,'待续');
  assert.equal(g.data.letters[0].body,'留给小满');
});

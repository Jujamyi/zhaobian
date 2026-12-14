const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function garden() {
  let definition, timer;
  const source=fs.readFileSync(path.join(__dirname,'../miniprogram/components/star-garden/index.js'),'utf8');
  vm.runInNewContext(source,{
    Component: c=>{definition=c;},
    setTimeout: fn=>{timer=fn;return 1;},
    clearTimeout: ()=>{timer=null;}
  });
  return {
    ...definition.methods,data:definition.data,
    setData(patch){Object.assign(this.data,patch);},
    load(nodes,pets){definition.observers['nodes, pets'].call(this,nodes,pets);},
    pause(){definition.observers.paused.call(this,true);},
    detach(){definition.lifetimes.detached.call(this);},
    pending:()=>timer
  };
}
const tap=action=>({currentTarget:{dataset:{action}}});

test('sample pets have transient, species-specific feedback and no storage access',()=>{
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

test('flower beds are bounded, per companion and confined to the open garden',()=>{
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

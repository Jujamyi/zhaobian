const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const P=require('../demo/pets');
const planet=require('../demo/planet');
function clock(){const jobs=new Map();let id=0;return {setTimeout:fn=>{jobs.set(++id,fn);return id;},clearTimeout:id=>jobs.delete(id),run:()=>{const callbacks=[...jobs.values()];jobs.clear();callbacks.forEach(fn=>fn());},size:()=>jobs.size};}
function fixture(){let raw=null,writes=0;const adapter={getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++;}},store=P.createStore(adapter);const pet=store.save({name:'米粒',species:'cat'})[0];const m=store.saveMemorial(pet.id,{title:'米粒的回忆'});return {store,m,adapter,raw:()=>raw,writes:()=>writes};}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('native star feedback blocks duplicate entry and cancels on hide, page change and unload',()=>{
 const f=fixture(),time=clock();let p,navigations=0,toasts=0,fail=false;vm.runInNewContext(read('miniprogram/pages/planet/index.js'),{require:n=>n.includes('pets')?P:planet,...time,Page:definition=>{p=definition;},wx:{getStorageSync:f.raw,setStorageSync:f.adapter.setItem,navigateTo:o=>{navigations++;if(fail)o.fail();},showToast:()=>{toasts++;}}});p.setData=function(update){Object.assign(this.data,update);};p.onShow();const count=f.writes(),event={currentTarget:{dataset:{id:f.m.id}}};p.enterStar(event);p.enterStar(event);assert.equal(time.size(),1);assert.equal(navigations,0);assert.equal(p.data.openingId,f.m.id);time.run();assert.equal(navigations,1);assert.equal(p.data.openingId,'');
 for(const cancel of [()=>p.onHide(),()=>p.changeSky({currentTarget:{dataset:{page:0}}}),()=>p.onUnload(),()=>p.toggleMotion()]){p.enterStar(event);cancel();time.run();assert.equal(navigations,1);assert.equal(p.data.openingId,'');}
 assert.equal(p.data.motion,false);p.onShow();assert.equal(p.data.sceneVisible,true);assert.equal(p.data.motion,false);fail=true;p.enterStar(event);time.run();assert.equal(toasts,1);assert.equal(p.data.openingId,'');assert.equal(f.writes(),count);p.enterStar({currentTarget:{dataset:{id:'missing'}}});assert.equal(time.size(),0);
});
test('browser star feedback opens once, clears selection and cancels detached or hidden entries',()=>{
 const f=fixture(),time=clock(),handlers={};let opened=0,html='',renders=0;const context={localStorage:{getItem:()=>null,setItem:()=>{}},...time,PetUI:{store:f.store,escape:s=>String(s)},PetPlanet:planet,window:{},document:{hidden:false,addEventListener:(name,fn)=>{handlers[name]=fn;}},modal:s=>{opened++;html=s;},toast:()=>{},render:()=>{renders++;}};vm.runInNewContext(read('demo/memorial-ui.js'),context);
 const label={textContent:'0 条回忆 · 点击进入'},classes=new Set(),attributes={};const button={dataset:{planetOpen:f.m.id,count:0},isConnected:true,hasAttribute:()=>false,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},setAttribute:(k,v)=>{attributes[k]=v;},removeAttribute:k=>{delete attributes[k];},querySelector:()=>label};const click=b=>handlers.click({target:{closest:()=>b}});
 click(button);click(button);assert.equal(time.size(),1);assert.equal(opened,0);assert.equal(attributes['aria-busy'],'true');assert.ok(classes.has('pet-world-selected'));time.run();assert.equal(opened,1);assert.ok(html.includes('米粒的回忆'));assert.equal(classes.size,0);assert.equal(attributes['aria-busy'],undefined);assert.equal(label.textContent,'0 条回忆 · 点击进入');
 click(button);button.isConnected=false;time.run();assert.equal(opened,1);button.isConnected=true;click(button);context.document.hidden=true;handlers.visibilitychange();time.run();assert.equal(opened,1);
 click(button);click({dataset:{skyPage:'0'},hasAttribute:()=>false});time.run();assert.equal(opened,1);assert.equal(renders,1);
 click({dataset:{},hasAttribute:name=>name==='data-motion-toggle'});assert.ok(context.window.MemorialUI.home().includes('pet-sky-paused'));assert.ok(context.window.MemorialUI.home().includes('开启动效'));
});

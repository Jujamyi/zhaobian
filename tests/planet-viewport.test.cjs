const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const planet=require('../demo/planet');
const P=require('../demo/pets');
test('camera clamps invalid input, scale and panning, and reset restores every coordinate',()=>{
 for(const value of [NaN,Infinity,-Infinity])assert.deepEqual(planet.camera({scale:value,x:value,y:value}),{scale:1,x:0,y:0});const c=planet.createViewport();for(let i=0;i<20;i++)c.zoom(.25);assert.equal(c.get().scale,2);c.start([{x:0,y:0}]);c.move([{x:10000,y:-10000}],300,358);assert.deepEqual(c.get(),{scale:2,x:53,y:-53});c.zoom(-100);assert.deepEqual(c.get(),{scale:1,x:18,y:-18});assert.deepEqual(c.reset(),{scale:1,x:0,y:0});
});
test('drag threshold keeps taps intact; dragging suppresses only its generated click',()=>{
 const c=planet.createViewport();c.start([{x:30,y:40}]);c.move([{x:34,y:43}],300,358);c.end();assert.deepEqual(c.get(),{scale:1,x:0,y:0});assert.equal(c.allowClick(),true);c.start([{x:30,y:40}]);c.move([{x:60,y:75.8}],300,358);assert.ok(Math.abs(c.get().x-10)<.001);assert.ok(Math.abs(c.get().y-10)<.001);assert.equal(c.allowClick(),false);c.end();assert.equal(c.allowClick(),false);assert.equal(c.allowClick(),true);c.start([{x:10,y:10}]);c.end();assert.equal(c.allowClick(),true);
});
test('pinching scales relative to start and rebases smoothly when changing between one and two fingers',()=>{
 const c=planet.createViewport();c.start([{x:0,y:100},{x:100,y:100}]);c.move([{x:-50,y:100},{x:150,y:100}],300,358);assert.equal(c.get().scale,2);c.end([{x:150,y:100}]);const before=c.get();c.move([{x:180,y:100}],300,358);assert.equal(c.get().scale,2);assert.equal(c.get().x,before.x+10);c.end();assert.equal(c.allowClick(),false);c.start([{x:0,y:0},{x:100,y:0}]);c.move([{x:0,y:0},{x:50,y:0}],300,358);assert.equal(c.get().scale,1);c.end();assert.equal(c.allowClick(),false);
});
test('bad viewport geometry and cancellation preserve a finite camera without later movement',()=>{
 const c=planet.createViewport();c.start([{x:0,y:0}]);c.move([{x:20,y:20}],0,0);assert.deepEqual(c.get(),{scale:1,x:0,y:0});c.cancel();c.move([{x:100,y:100}],300,358);assert.deepEqual(c.get(),{scale:1,x:0,y:0});c.start([{x:NaN,y:2}]);assert.deepEqual(c.move([{x:4,y:3}],300,358),{scale:1,x:0,y:0});c.start([{x:0,y:0},{x:0,y:0}]);assert.ok(Number.isFinite(c.move([{x:10,y:0},{x:20,y:0}],300,358).scale));
});
test('native touch handlers block dragged star entry, keep real taps working and never write storage',()=>{
 let raw=null,writes=0,page;const store=P.createStore({getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++;}});const pet=store.save({name:'米粒',species:'cat'})[0],record=store.saveMemorial(pet.id,{title:'回忆'});let timer=null,route='';const source=fs.readFileSync(path.join(__dirname,'../miniprogram/pages/planet/index.js'),'utf8');vm.runInNewContext(source,{require:n=>n.includes('pets')?P:planet,Page:p=>{page=p;},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},wx:{getStorageSync:()=>raw,navigateTo:o=>{route=o.url;}}});page.setData=function(update){Object.assign(this.data,update);};page.skyBounds={width:300,height:358};page.onShow();const before=raw,count=writes,event={currentTarget:{dataset:{id:record.id}}},touch=(x,y)=>({touches:[{clientX:x,clientY:y}]});page.touchStart(touch(30,30));page.touchMove(touch(60,60));page.touchEnd({touches:[]});page.enterStar(event);assert.equal(timer,null);assert.equal(route,'');assert.ok(page.data.camera.x>0);page.touchStart(touch(60,60));page.touchEnd({touches:[]});page.enterStar(event);assert.ok(timer);timer();assert.ok(route.endsWith(record.id));page.zoom({currentTarget:{dataset:{delta:.25}}});assert.equal(page.data.zoomLabel,125);page.changeSky({currentTarget:{dataset:{page:0}}});assert.equal(page.data.zoomLabel,100);assert.equal(page.data.camera.x,0);assert.equal(raw,before);assert.equal(writes,count);
});

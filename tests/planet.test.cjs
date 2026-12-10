const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const planet=require('../demo/planet');
const P=require('../demo/pets');
const pages=n=>Array.from({length:n},(_,i)=>({id:'m'+String(i).padStart(2,'0'),petId:'p'+i,petName:'米粒'+i,title:'回忆'+i,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z',memories:Array.from({length:i},()=>({}))}));
test('2D scene pages every memorial exactly once with stable positions and bounded pagination',()=>{
 for(const count of [0,1,4,5,13]){const input=pages(count).reverse(),before=JSON.stringify(input),first=planet.layout(input),all=[];for(let i=0;i<first.pageCount;i++){const scene=planet.layout(input,i);assert.ok(scene.nodes.length<=4);assert.equal(new Set(scene.nodes.map(n=>n.x+','+n.y)).size,scene.nodes.length);for(const n of scene.nodes){assert.ok(n.x>0&&n.x<100&&n.y>0&&n.y<100);all.push(n.id);}}assert.deepEqual(all,pages(count).map(m=>m.id));assert.equal(planet.layout(input,999).page,first.pageCount-1);assert.equal(planet.layout(input,-2).page,0);assert.equal(planet.layout(input,NaN).page,0);assert.equal(JSON.stringify(input),before);}
});
test('editing text does not move planets; deleting the last page falls back to available space',()=>{
 const input=pages(5),before=planet.layout(input);input[0].title='新标题';input[0].updatedAt='2026-12-10T00:00:00.000Z';const after=planet.layout(input);assert.deepEqual(after.nodes.map(n=>[n.id,n.x,n.y]),before.nodes.map(n=>[n.id,n.x,n.y]));assert.equal(after.nodes[0].title,'新标题');assert.equal(after.nodes[3].count,3);assert.equal(planet.layout(input.slice(0,4),1).page,0);
});
test('native planet scene opens the matching memorial and refreshes after source deletion without writing',()=>{
 let raw=null,writes=0,definition,url;const adapter={getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++;}},store=P.createStore(adapter);for(let i=0;i<5;i++){const pet=store.save({name:'宠物'+i,species:'cat'}).at(-1);store.saveMemorial(pet.id,{title:'回忆'+i});}
 const source=fs.readFileSync(path.join(__dirname,'../miniprogram/pages/planet/index.js'),'utf8');vm.runInNewContext(source,{require:name=>name.includes('pets')?P:planet,Page:p=>{definition=p;},wx:{getStorageSync:()=>raw,setStorageSync:adapter.setItem,navigateTo:o=>{url=o.url;}}});const p=definition;p.setData=function(update){Object.assign(this.data,update);};const count=writes;p.onShow();assert.equal(p.data.sky.pageCount,2);p.changeSky({currentTarget:{dataset:{page:1}}});assert.equal(p.data.sky.nodes.length,1);const node=p.data.sky.nodes[0];p.view({currentTarget:{dataset:{id:node.id}}});assert.equal(url,'/pages/memorial/index?id='+encodeURIComponent(node.id));assert.equal(writes,count);store.removeMemorial(node.id);p.onShow();assert.equal(p.data.sky.page,0);assert.equal(p.data.sky.nodes.length,4);assert.equal(p.data.memorials.length,4);
});
test('browser and native planet layout and styles share the same source',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');assert.equal(read('demo/planet.js'),read('miniprogram/shared/planet.js'));assert.equal(read('demo/planet.css'),read('miniprogram/shared/planet.wxss'));
});

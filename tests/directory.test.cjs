const {test}=require('node:test');const assert=require('node:assert/strict');
const D=require('../demo/directory');
function setup(){const data={};const adapter={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;}};return {data,adapter,favorites:D.createFavorites(adapter)};}
test('city radius category and keyword filters compose with inclusive radius boundaries',()=>{
 assert.equal(D.query().length,5);assert.equal(D.query({radius:1}).length,1);assert.equal(D.query({radius:10}).length,6);
 assert.equal(D.query({city:D.cities[1],category:'用品店',radius:3,keyword:'清洁'}).length,1);
 assert.equal(D.query({city:D.cities[1],category:'用品店',radius:1}).length,0);
 assert.equal(D.query({radius:0,keyword:' 小森林 '})[0].id,'a-shop-far');
 const radius1200=D.query({radius:3}).find(s=>s.id==='a-shop');assert.equal(radius1200.distanceLabel,'1.2 km');
 assert.equal(D.query()[0].distanceLabel,'800 m');
 for(const x of [{city:'未知城市'},{category:'未知分类'},{radius:-1},{sort:'hot'}])assert.throws(()=>D.query(x));
});
test('sorting is stable and returned records cannot mutate the directory',()=>{
 const list=D.query({radius:0});assert.deepEqual(list.map(s=>s.distanceMeters),[800,1200,2100,3600,4600,7200]);
 const sorted=D.query({radius:0,sort:'name'});assert.deepEqual(sorted.map(s=>s.name),sorted.map(s=>s.name).sort((a,b)=>a.localeCompare(b,'zh-CN')));
 const s=D.get('a-shop');s.name='篡改';assert.notEqual(D.get('a-shop').name,'篡改');assert.throws(()=>D.get('missing'));
 assert.ok(list.every(s=>s.demo&&s.verification==='未核验'&&s.source==='虚构演示目录'));
});
test('favorites persist, toggle reversibly and filter without crossing city boundaries',()=>{
 const {favorites,adapter}=setup();favorites.toggle('a-shop');favorites.toggle('b-shop');
 const reloaded=D.createFavorites(adapter);assert.equal(reloaded.list().length,2);
 assert.deepEqual(D.query({favoritesOnly:true,favoriteIds:reloaded.list()}).map(s=>s.id),['a-shop']);
 favorites.toggle('a-shop');assert.equal(D.query({favoritesOnly:true,favoriteIds:reloaded.list()}).length,0);
 assert.throws(()=>favorites.toggle('missing'));assert.equal(reloaded.list().length,1);
});
test('corrupt storage and failed writes preserve original favorites',()=>{
 const {favorites,adapter,data}=setup();favorites.toggle('a-shop');const original=data[D.key];adapter.setItem=()=>{throw new Error('quota');};
 assert.throws(()=>favorites.toggle('a-market'));assert.equal(data[D.key],original);
 data[D.key]='broken';assert.throws(()=>favorites.list());assert.throws(()=>favorites.toggle('a-shop'));assert.equal(data[D.key],'broken');
});
test('native nearby controller applies filters and keeps the selected city on reset',()=>{
 const {adapter}=setup();let page;
 global.Page=p=>{page=p;};global.wx={getStorageSync:adapter.getItem,setStorageSync:adapter.setItem};
 const filename=require.resolve('../miniprogram/pages/nearby/index');delete require.cache[filename];
 try{require(filename);page.data.demo=true;page.setData=function(x){Object.assign(this.data,x);};page.onShow();assert.equal(page.data.stores.length,5);
 page.field({currentTarget:{dataset:{field:'cityIndex'}},detail:{value:'1'}});assert.equal(page.data.stores.length,5);
 page.field({currentTarget:{dataset:{field:'keyword'}},detail:{value:'不存在'}});assert.equal(page.data.stores.length,0);
 page.reset();assert.equal(page.data.cityIndex,'1');assert.equal(page.data.stores.length,5);
 }finally{delete global.Page;delete global.wx;delete require.cache[filename];}
});
test('browser and native directory share the same source',()=>{
 const fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');
 assert.equal(read('demo/directory.js'),read('miniprogram/shared/directory.js'));
});

test('both competition cities cover every category within five kilometres',()=>{
 for(const city of D.cities){
   assert.equal(D.query({city,radius:0}).length,6);
   for(const category of D.categories.slice(1))assert.ok(D.query({city,keyword:category}).length);
   assert.equal(D.query({city,keyword:'夜间急诊'}).length,1);
 }
});

const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const M=require('../demo/map-data'),D=require('../demo/directory');
test('each filtered store produces one native marker with stable detail mapping',()=>{
 const stores=D.query({category:'用品店'}),model=M.nativeModel(stores,0);
 assert.equal(model.markers.length,stores.length);assert.deepEqual(model.markerStoreIds,stores.map(s=>s.id));
 assert.equal(new Set(model.markers.map(m=>m.id)).size,stores.length);
 assert.ok(model.markers.every(m=>m.latitude>30&&m.longitude>120&&m.callout.content.includes('示例')));
 assert.ok(fs.existsSync(path.join(__dirname,'..','miniprogram',model.markers[0].iconPath)));
 assert.deepEqual(M.nativeModel([],1).markers,[]);assert.equal(M.nativeModel([],1).includePoints.length,1);
});
test('demo point distances agree with the listed fixed demo reference',()=>{
 for(let city=0;city<2;city++)for(const store of D.query({city:D.cities[city],radius:0})){
 const c=M.center(city),p=M.location(store.id),r=Math.PI/180;
 const a=Math.sin((p.latitude-c.latitude)*r/2)**2+Math.cos(c.latitude*r)*Math.cos(p.latitude*r)*Math.sin((p.longitude-c.longitude)*r/2)**2;
 const meters=6371000*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));assert.ok(Math.abs(meters-store.distanceMeters)<0.1);
 }
 assert.throws(()=>M.location('missing'));assert.throws(()=>M.center(5));
});
test('WGS84 to GCJ02 conversion matches known Beijing reference and preserves points outside China',()=>{
 const p=M.toGCJ02({latitude:39.915,longitude:116.404});assert.ok(Math.abs(p.latitude-39.9164042815)<1e-7);assert.ok(Math.abs(p.longitude-116.4102444992)<1e-7);
 assert.deepEqual(M.toGCJ02({latitude:51.5,longitude:-0.1}),{latitude:51.5,longitude:-0.1});
});
test('native marker click opens the corresponding filtered store',()=>{
 let page,url;global.Page=p=>{page=p;};global.wx={getStorageSync:()=>'',navigateTo:o=>{url=o.url;}};
 const file=require.resolve('../miniprogram/pages/nearby/index');delete require.cache[file];
 try{require(file);page.data.demo=true;page.setData=function(v){Object.assign(this.data,v);};page.category({currentTarget:{dataset:{value:'用品店'}}});page.marker({detail:{markerId:1}});assert.equal(url,'/pages/store-detail/index?id=a-shop');assert.equal(page.data.markers.length,1);
 }finally{delete global.Page;delete global.wx;delete require.cache[file];}
});
test('native and browser map data match; map assets and native map bindings exist',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');assert.equal(read('demo/map-data.js'),read('miniprogram/shared/map-data.js'));
 const wxml=read('miniprogram/pages/nearby/index.wxml');assert.match(wxml,/<map /);assert.match(wxml,/bindmarkertap="marker"/);assert.match(read('demo/index.html'),/NearbyUI\.mount\(\)/);
 for(const p of ['demo/vendor/leaflet/leaflet.js','demo/vendor/leaflet/leaflet.css','demo/vendor/leaflet/LICENSE'])assert.ok(fs.statSync(path.join(__dirname,'..',p)).size>0);
});

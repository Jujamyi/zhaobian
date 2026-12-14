const test = require('node:test');
const assert = require('node:assert/strict');
const {search} = require('../cloudfunctions/zhaobianNearbyV1/service');
const {model} = require('../miniprogram/shared/nearby');
const origin = {latitude:30, longitude:120};
const query = {...origin, radius:3000, keyword:'宠物医院'};
const shop = {...origin, latitude:30.01, name:'小店', address:'地址'};
const event = dataset => ({currentTarget:{dataset}});

function loadPage(t, api, live=true) {
  let page;
  global.wx = api;
  global.Page = p => {page = p;};
  const file = require.resolve('../miniprogram/pages/nearby/index');
  delete require.cache[file];
  require(file);
  t.after(()=>{delete global.wx;delete global.Page;delete require.cache[file];});
  page.setData = data => Object.assign(page.data,data);
  if(page.onLoad)page.onLoad();
  page.onShow();
  if(live)page.switchMode(event({mode:"live"}));
  return page;
}

test('location permission declarations and distance order',()=>{
  const app=require('../miniprogram/app.json');
  assert.ok(app.permission['scope.userLocation'].desc);
  for(const api of ['getLocation','chooseLocation'])assert.ok(app.requiredPrivateInfos.includes(api));
  const view=model(origin,[shop,{...shop,latitude:30.001},{latitude:91,longitude:0}]);
  assert.deepEqual(view.rows.map(r=>r.distance),[111,1112]);
  assert.equal(view.pins[0].latitude,30.001);
  assert.equal(view.points.length,3);
  assert.equal(model(null,[shop]).rows[0].distance,null);
});

test('cloud validates input, keeps secrets on server and filters malformed places',async()=>{
  for(const bad of [{latitude:NaN},{longitude:181},{radius:50000},{keyword:' '},{keyword:['x']}])
    assert.equal((await search({...query,...bad})).code,'INPUT');
  assert.equal((await search(query)).code,'CONFIG');
  let params;
  const item={title:shop.name,address:shop.address,location:{lat:shop.latitude,lng:shop.longitude},extra:'private'};
  const response=await search(query,'secret',async q=>{
    params=q;
    return {status:0,data:[null,{},item,item,{...item,location:{lat:92,lng:1}}]};
  });
  assert.equal(params.get('boundary'),'nearby(30,120,3000,0)');
  assert.equal(params.get('keyword'),query.keyword);
  assert.deepEqual(response,{ok:true,places:[shop]});
  assert.deepEqual(await search(query,'secret',async()=>{throw Error('secret');}),{ok:false,code:'PROVIDER'});
});

test('manual map works after location denial and failed cloud search',async t=>{
  let calls=0,opened,selector;
  const p=loadPage(t,{
    getLocation(o){calls++;o.fail({errMsg:'auth deny'});},
    chooseLocation(o){o.success(calls++===1?origin:shop);},
    cloud:{init(){},async callFunction(){return {result:{ok:false,code:'CONFIG'}};}},
    openLocation(o){opened=o;},pageScrollTo(o){selector=o.selector;}
  });
  assert.equal(calls,0);
  p.locate();
  assert.equal(p.data.denied,true);
  p.choose(event({start:'yes'}));
  p.choose(event({start:'no'}));
  await p.searchPlaces(event({term:query.keyword}));
  assert.match(p.data.notice,/微信地图/);
  p.pin({detail:{markerId:1}});
  assert.equal(selector,'#place-0');
  p.navigate(event({index:0}));
  assert.equal(opened.latitude,shop.latitude);
  assert.equal(opened.name,shop.name);
});

test('late search result cannot overwrite demo or reopen navigation',async t=>{
  let finish,request,opened=false;
  const p=loadPage(t,{getStorageSync(){},getLocation(o){o.success(origin);},
    cloud:{init(){},callFunction(o){request=o;return new Promise(resolve=>{finish=resolve;});}},
    openLocation(){opened=true;}});
  p.locate();
  p.setRadius(event({value:1}));
  const pending=p.searchPlaces(event({term:query.keyword}));
  assert.deepEqual(request.data,query);
  p.switchMode(event({mode:'demo'}));
  finish({result:{ok:true,places:[shop]}});
  await pending;
  assert.equal(p.data.origin,null);
  assert.deepEqual(p.data.rows,[]);
  p.navigate(event({index:0}));
  assert.equal(opened,false);
  p.switchMode(event({mode:'live'}));
  assert.equal(p.data.center,null);
});

test('manual pin survives successful searches without duplicate markers', async t=>{
  const p=loadPage(t,{
    chooseLocation(o){o.success(shop);},
    cloud:{init(){},async callFunction(){return {result:{ok:true,places:[shop,{...shop,latitude:30.001}]}};}}
  });
  p.choose(event({start:'no'}));
  p.setCenter(origin,'中心');
  await p.searchPlaces(event({term:query.keyword}));
  assert.equal(p.data.rows.length,2);
  assert.equal(p.data.rows[1].manual,true);
  assert.equal(p.data.pins.length,3);
});

test('opted-in cold start searches once, radius and center refresh without extra location requests',async t=>{
  const calls=[];
  let locations=0;
  const p=loadPage(t,{
    getStorageSync(){return true;},
    getLocation(o){locations++;o.success(origin);},
    cloud:{init(){},async callFunction({data}){calls.push(data);return {result:{ok:true,places:[shop]}};}}
  });
  await Promise.resolve();
  p.onShow();
  assert.deepEqual(calls,[{...query,radius:5000}]);
  await p.setRadius(event({value:1}));
  assert.deepEqual(calls[1],query);
  await p.setCenter(shop,'自选中心');
  assert.equal(calls[2].latitude,shop.latitude);
  assert.equal(locations,1);
});

test('switch stores only preference and ignores location after opt-out',t=>{
  const saved=[];
  let success;
  const p=loadPage(t,{
    setStorageSync(key,value){saved.push([key,value]);},
    getLocation(o){success=o.success;}
  });
  assert.equal(success,undefined);
  p.toggleAuto({detail:{value:true}});
  p.toggleAuto({detail:{value:false}});
  success(origin);
  assert.equal(p.data.busy,false);
  assert.equal(p.data.origin,null);
  assert.deepEqual(saved,[['zhaobian.nearby.auto.v1',true],['zhaobian.nearby.auto.v1',false]]);
});

test('automatic search stops on denial and can use a manually chosen center',async t=>{
  let calls=0;
  const p=loadPage(t,{
    getStorageSync(){return true;},
    getLocation(o){o.fail({errMsg:'auth deny'});},
    chooseLocation(o){o.success(origin);},
    cloud:{init(){},async callFunction(){calls++;return {result:{ok:false,code:'CONFIG'}};}}
  });
  assert.equal(p.data.denied,true);
  assert.equal(calls,0);
  p.choose(event({start:'yes'}));
  await Promise.resolve();
  assert.equal(calls,1);
  assert.match(p.data.notice,/暂未配置/);
});

test('competition opens locally even with a saved live preference',t=>{
  let calls=0;
  const p=loadPage(t,{
    getStorageSync(key){return key==='zhaobian.nearby.auto.v1'?true:'';},
    getLocation(){calls++;},cloud:{init(){calls++;}}
  },false);
  assert.equal(p.data.demo,true);
  assert.equal(p.data.markers.length,5);
  p.field({currentTarget:{dataset:{field:'cityIndex'}},detail:{value:1}});
  p.category(event({value:'猫狗市场'}));
  assert.equal(p.data.stores[0].id,'b-market');
  assert.equal(calls,0);
  p.switchMode(event({mode:'live'}));
  assert.equal(calls,1);
});

const {test} = require('node:test');
const assert = require('node:assert/strict');
const D = require('../miniprogram/shared/directory');
const M = require('../miniprogram/shared/map-data');

function load(t, options, storage={}) {
  let page;
  global.wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key,value) => { storage[key]=value; },
    redirectTo: ({url}) => { page.redirect=url; }
  };
  global.Page = value => { page=value; };
  const file = require.resolve('../miniprogram/pages/store-detail/index');
  delete require.cache[file];
  require(file);
  t.after(()=>{ delete global.Page; delete global.wx; delete require.cache[file]; });
  page.setData = values => Object.assign(page.data,values);
  page.onLoad(options);
  return page;
}

test('each competition shop uses the original simulated marker and a same-city alternative',t=>{
  for(const city of D.cities) {
    for(const store of D.query({city,radius:0})) {
      const {data} = load(t,{id:store.id});
      assert.equal(data.error,'');
      assert.equal(data.markers.length,2);
      for (const point of data.points) {
        assert.ok(data.bounds[0].latitude < point.latitude && point.latitude < data.bounds[1].latitude);
        assert.ok(data.bounds[0].longitude <= point.longitude && point.longitude <= data.bounds[1].longitude);
      }
      assert.deepEqual(data.points[1],M.toGCJ02(M.location(store.id)));
      assert.equal(data.start.latitude,M.toGCJ02(M.center(D.cities.indexOf(city))).latitude);
      assert.deepEqual(data.lines[0].points,data.points);
      assert.equal(data.lines[0].dottedLine,true);
      assert.notEqual(data.alternative.id,store.id);
      assert.equal(data.alternative.city,city);
      assert.equal(data.alternative.category,store.category);
    }
  }
});

test('preview durations and saved favorites survive a comparison',t=>{
  const storage={};
  const p=load(t,{id:'a-hospital'},storage);
  assert.equal(p.data.minutes,10);
  p.changeMode({currentTarget:{dataset:{index:1}}});
  assert.equal(p.data.minutes,4);
  assert.equal(p.data.otherMinutes,9);
  p.toggle();
  assert.equal(p.data.favorite,true);
  p.compare();
  assert.equal(p.redirect,'/pages/store-detail/index?id=a-night&travel=1');
  const other=load(t,{id:'a-night',travel:'1'},storage);
  assert.equal(other.data.minutes,9);
  assert.equal(other.data.favorite,false);
  assert.equal(other.data.otherMinutes,4);
  const back=load(t,{id:'a-hospital',travel:'2'},storage);
  assert.equal(back.data.minutes,2);
  assert.equal(back.data.favorite,true);
  back.toggle();
  assert.equal(back.data.favorite,false);
});

test('invalid store and damaged favorites stay isolated',t=>{
  const storage={[D.key]:'broken'};
  const p=load(t,{id:'b-market',travel:'99'},storage);
  assert.equal(p.data.mode,0);
  assert.ok(p.data.favoriteError);
  assert.equal(p.data.store.id,'b-market');
  p.toggle();
  assert.equal(storage[D.key],'broken');
  const missing=load(t,{id:'missing'});
  assert.equal(missing.data.store,null);
  assert.ok(missing.data.error);
});

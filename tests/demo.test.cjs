const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const model = require('../demo/model');
test('short companionship defers instead of recommending a pet', () => {
  assert.match(model.recommend(0).title, /先/);
  assert.match(model.recommend(29).title, /先/);
  assert.match(model.recommend(30).title, /成年猫/);
  for (const x of [-1, NaN, Infinity]) assert.throws(() => model.recommend(x));
});
test('like toggle is reversible without inflating counts', () => {
  const a = model.toggleLike(false, 128);
  assert.deepEqual(a, { liked: true, count: 129 });
  assert.deepEqual(model.toggleLike(a.liked, a.count), { liked: false, count: 128 });
});
test('native app routes and tab routes point to complete pages', () => {
  const app = JSON.parse(fs.readFileSync(path.join(root,'miniprogram/app.json')));
  assert.equal(app.pages.length, 18);
  assert.equal(new Set(app.pages).size, 18);
  for(const tab of app.tabBar.list) assert.ok(app.pages.includes(tab.pagePath));
  for(const page of app.pages) for(const ext of ['js','json','wxml']) {
    const file = path.join(root,'miniprogram',`${page}.${ext}`);
    assert.ok(fs.existsSync(file),file);
    if(ext==='json') JSON.parse(fs.readFileSync(file));
  }
});
test('native and browser mock models stay identical', () => {
  assert.equal(fs.readFileSync(path.join(root,'demo/model.js'),'utf8').replace(/\r\n/g,'\n'), fs.readFileSync(path.join(root,'miniprogram/shared/model.js'),'utf8').replace(/\r\n/g,'\n'));
});
test('native page filters, picker and collection work using mocked platform', () => {
  const createPage = require('../miniprogram/shared/page');
  const page = createPage(0);
  page.setData = function(update){ Object.assign(this.data,update); };
  page.filter({currentTarget:{dataset:{value:'用品实测'}}});
  assert.equal(page.data.shownPosts.length,1);
  page.search({detail:{value:'不存在'}});
  assert.equal(page.data.shownPosts.length,0);
  page.filterStore({currentTarget:{dataset:{value:'宠物医院'}}});
  assert.equal(page.data.shownStores.length,1);
  let shown;
  global.wx={showModal: options=>{shown=options;}};
  page.time({detail:{value:'0'}});page.match();
  assert.match(shown.title,/先/);
  page.data.liked={1:true};page.favorites();assert.match(shown.content,/把饭好好吃/);
  delete global.wx;
});
test('browser scripts compile and all local script files exist', () => {
  const html=fs.readFileSync(path.join(root,'demo/index.html'),'utf8');
  for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
  for(const match of html.matchAll(/(?:<script src|<link rel="stylesheet" href)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root,'demo',match[1].split('?')[0])));
  assert.ok(!/https?:\/\//.test(html),'Preview should work offline');
});
test('collection is shared between native community and profile tabs', () => {
  const createPage = require('../miniprogram/shared/page');
  const app = { globalData: { liked: {} } };
  global.getApp = () => app;
  global.wx = { showModal: options => options.success && options.success({confirm:true}) };
  try {
    const community = createPage(0), profile = createPage(4);
    for(const page of [community,profile]) page.setData = function(update){Object.assign(this.data,update);};
    community.onShow();
    community.post({currentTarget:{dataset:{id:1}}});
    profile.onShow();
    assert.equal(profile.data.liked[1],true);
    community.post({currentTarget:{dataset:{id:1}}});
    profile.onShow();
    assert.equal(profile.data.liked[1],false);
  } finally { delete global.wx; delete global.getApp; }
});

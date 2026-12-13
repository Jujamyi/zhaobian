const {test}=require('node:test');const assert=require('node:assert/strict');
const C=require('../demo/community'),M=require('../demo/model');
function setup(){const data={};const adapter={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;}};return {data,adapter,store:C.createStore(adapter,M.posts)};}
const post={title:' 新的散步经验 ',text:'一起去公园走走。',category:'日常护理',commercial:'no'};
test('local publication persists, filters, edits, and leaves examples immutable',()=>{
 const {store,adapter}=setup();assert.equal(store.list().length,2);store.save(post);const id=store.list()[0].id;
 const reload=C.createStore(adapter,M.posts);assert.equal(reload.list('日常护理','公园').length,1);assert.equal(reload.list('饮食日记','公园').length,0);
 assert.equal(reload.list('全部',' 新的散步经验 ').length,1);
 reload.save({...post,title:'修改后的标题'},id);assert.equal(store.list()[0].title,'修改后的标题');
 assert.throws(()=>store.save(post,'1'));assert.throws(()=>store.remove('1'));assert.throws(()=>store.save(post,'missing'));
 assert.equal(store.list().find(p=>p.id==='1').title,M.posts[0].title);
});
test('commercial disclosure and usage duration are required and retained',()=>{
 for(const x of [{title:''},{title:'字'.repeat(41)},{text:' '},{text:'字'.repeat(3001)},{category:'未知'},{commercial:''},{category:'用品实测',usageDays:''},{category:'用品实测',usageDays:'1.5'}])assert.throws(()=>C.validate({...post,...x}));
 const {store}=setup();store.save({...post,category:'用品实测',usageDays:'14',commercial:'yes'});
 assert.equal(store.list()[0].commercial,'yes');assert.equal(store.list()[0].usageDays,14);
 assert.equal(C.validate({...post,title:'🐈'.repeat(40)}).title.length,80);
});
test('favorites survive reload and deletion removes only the matching reference',()=>{
 const {store,adapter}=setup();store.save(post);const id=store.list()[0].id;
 store.toggleFavorite(id);store.toggleFavorite('1');assert.equal(C.createStore(adapter,M.posts).list().filter(p=>p.favorite).length,2);
 store.toggleFavorite('1');assert.equal(store.list().filter(p=>p.favorite).length,1);
 store.remove(id);assert.equal(store.list().filter(p=>p.favorite).length,0);assert.equal(store.list().length,2);assert.throws(()=>store.toggleFavorite(id));
});
test('failed writes and malformed storage do not overwrite saved content',()=>{
 const {store,data,adapter}=setup();store.save(post);const original=data[C.key];
 adapter.setItem=()=>{throw new Error('quota');};assert.throws(()=>store.save({...post,title:'失败'}));assert.equal(data[C.key],original);
 data[C.key]='bad';assert.throws(()=>store.list());assert.throws(()=>store.save(post));assert.equal(data[C.key],'bad');
});
test('browser and native community domain files are identical',()=>{
 const fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');
 assert.equal(read('demo/community.js'),read('miniprogram/shared/community.js'));
});
test('native page publication can be filtered and viewed via the actual page controller',()=>{
 const {adapter,store}=setup();store.save(post);let config,shown;
 global.Page=p=>{config=p;};global.wx={getStorageSync:adapter.getItem,setStorageSync:adapter.setItem,navigateTo:p=>{shown=p;},showToast:()=>{}};
 const file=require.resolve('../miniprogram/pages/community/index');delete require.cache[file];
 try{require(file);config.setData=function(value){Object.assign(this.data,value);};config.onShow();assert.equal(config.data.shownPosts.length,3);
 assert.deepEqual(config.data.shownPosts.map(p=>p.column),[0,1,1]);
 assert.equal(config.data.shownPosts[2].caption,'一只挑剔小猫\n的猫窝测评');
 assert.equal(config.data.shownPosts[2].art,'cat');
 config.search({detail:{value:'公园'}});assert.equal(config.data.shownPosts.length,1);config.filter({currentTarget:{dataset:{value:'饮食日记'}}});assert.equal(config.data.shownPosts.length,0);
 config.filter({currentTarget:{dataset:{value:'全部'}}});
 const id=store.list()[0].id;
 config.view({currentTarget:{dataset:{id}}});
 assert.equal(shown.url,'/pages/community-detail/index?mode=local&id='+id);
 const detail=require.resolve('../miniprogram/pages/community-detail/index');
 delete require.cache[detail];require(detail);delete require.cache[detail];
 config.setData=function(v){Object.assign(this.data,v);};
 config.onLoad({mode:'local',id});config.onShow();
 assert.equal(config.data.post.label,'仅本机可见');
 config.favorite();assert.equal(config.data.post.favorite,true);
 }finally{delete global.Page;delete global.wx;delete require.cache[file];}
});

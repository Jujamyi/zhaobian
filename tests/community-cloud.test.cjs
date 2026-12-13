const test=require('node:test');
const assert=require('node:assert/strict');
const {createService}=require('../cloudfunctions/zhaobianCommunityV1/service');
const input={category:'用品实测',title:'测试',text:'体验',usageDays:5,commercial:'no',photo:'/9j/2Q=='};
const submit={action:'submit',input,requestId:'example-001'};
function fixture(){
  const docs=new Map();
  const match=(row,q)=>row&&Object.keys(q).every(k=>row[k]===q[k]);
  const repo={
    async add(row){if(docs.has(row._id))throw Error('duplicate');docs.set(row._id,row);},
    async find(q,offset=0,limit=10){return Array.from(docs.values()).filter(row=>match(row,q)).slice(offset,offset+limit);},
    async count(q){return Array.from(docs.values()).filter(row=>match(row,q)).length;},
    async markRead(q){for(const row of docs.values())if(match(row,q))row.read=true;},
    async hideReported(report,post,change,messages=[]){
      if(![post,report].every(q=>match(docs.get(q._id),q)))return false;
      for(const q of [post,report])Object.assign(docs.get(q._id),change);
      for(const m of messages)await this.add(m);
      return true;
    },
    async patch(q,change,messages){return this.review(q,change,messages);},
    async review(q,change,messages=[]){
      const row=docs.get(q._id);
      if(!match(row,q))return false;
      Object.assign(row,change);for(const m of messages)await this.add(m);return true;
    },
    async remove(q){return match(docs.get(q._id),q)&&docs.delete(q._id);}
  };
  const user=OPENID=>createService(repo,()=>({APPID:'app',OPENID}));
  const admins=[];
  const moderator=createService(repo,()=>({APPID:'app',OPENID:'reviewer'}),admins);
  return {admins,moderator,docs,a:user('first'),b:user('second'),guest:user('')};
}
test('cloud submissions stay private until an administrator approves and exclude private fields',async()=>{
  const {docs,a,b,guest}=fixture();
  assert.equal((await guest(submit)).ok,false);
  const {id}=await a({...submit,input:{...input,status:'approved',owner:'second',pets:['private']}});
  assert.equal(docs.get(id).status,'pending');
  assert.equal((await a({action:'mine'})).posts[0].photo,input.photo);
  assert.deepEqual((await b({action:'mine',owner:docs.get(id).owner})).posts,[]);
  assert.deepEqual((await b({action:'feed'})).posts,[]);
  assert.equal((await b({action:'remove',id})).ok,false);
  docs.get(id).status='approved';
  const [post]=(await b({action:'feed'})).posts;
  assert.equal(post.own,false);
  assert.equal(post.owner,undefined);
  assert.equal(post.pets,undefined);
  assert.equal((await a({action:'remove',id})).ok,true);
  assert.equal(docs.size,0);
});
test('submission retries are idempotent and malformed posts never persist',async()=>{
  const {docs,a}=fixture();
  for(const patch of [{photo:'file:///private'},{photo:'/9j/'+'a'.repeat(65536)},{usageDays:0},{commercial:''}]){
    assert.equal((await a({...submit,input:{...input,...patch}})).ok,false);
  }
  assert.equal(docs.size,0);
  assert.deepEqual(await a(submit),await a(submit));
  assert.equal((await a({...submit,input:{...input,title:'不同内容'}})).ok,false);
  assert.equal(docs.size,1);
});
test('server and mini program share submission validation',()=>{
  const fs=require('node:fs');
  const read=p=>fs.readFileSync(p,'utf8').replace(/\r/g,'');
  assert.equal(read('miniprogram/shared/community.js'),read('cloudfunctions/zhaobianCommunityV1/community.js'));
});
test('cancelled publication never uploads and submission only sends the selected fields',async t=>{
  let page,modal,calls=0,submitted=false;
  const file=require.resolve('../miniprogram/pages/community-edit/index');
  t.after(()=>{delete global.wx;delete global.Page;delete require.cache[file];});
  global.Page=p=>page=p;
  global.wx={getStorageSync(){},removeStorageSync(){},showModal:o=>modal=o,navigateBack(){},cloud:{init(){},async callFunction({data}){
    calls++;assert.deepEqual(data.input,input);return {result:{ok:true}};
  }}};
  require(file);
  page.setData=d=>Object.assign(page.data,d);
  page.getOpenerEventChannel=()=>({emit:event=>submitted=event==='submitted'});
  page.onLoad({cloud:'1'});
  page.setData({...input,photos:[input.photo],categoryIndex:1,commercialIndex:1,private:'do not publish'});
  page.save();
  await modal.success({confirm:false});
  assert.equal(calls,0);
  assert.equal(page.data.busy,false);
  page.save();
  await modal.success({confirm:true});
  assert.equal(calls,1);
  assert.ok(submitted);
});

test('review permissions come from server identity and are checked on every action',async()=>{
  const {a,moderator,admins,docs}=fixture();
  const {id}=await a(submit);
  const list={action:'reviewList',status:'pending',admin:true};
  assert.equal((await a(list)).ok,false);
  admins.push((await moderator({action:'mine'})).accountId);
  assert.equal((await moderator({action:'mine'})).admin,true);
  const [post]=(await moderator(list)).posts;
  assert.equal(post.owner,undefined);
  const action={action:'moderate',id,createdAt:post.createdAt,decision:'approved'};
  assert.equal((await a({...action,admin:true,accountId:admins[0]})).ok,false);
  admins.pop();
  assert.equal((await moderator(action)).ok,false);
  assert.equal(docs.get(id).status,'pending');
});
test('only valid review transitions succeed and feedback stays private',async()=>{
  const {a,b,moderator,admins,docs}=fixture();
  admins.push((await moderator({action:'mine'})).accountId);
  const {id}=await a(submit);
  const cmd={action:'moderate',id,createdAt:docs.get(id).createdAt};
  const decide=(decision,reason)=>moderator({...cmd,decision,reason});
  assert.equal((await decide('hidden','x')).ok,false);
  assert.equal((await decide('rejected',' ')).ok,false);
  assert.equal((await decide('approved')).ok,true);
  assert.equal((await decide('rejected','stale')).ok,false);
  const [publicPost]=(await b({action:'feed'})).posts;
  assert.equal(publicPost.reason,undefined);
  assert.equal(publicPost.reviewer,undefined);
  assert.equal((await decide('hidden','请补充说明')).ok,true);
  assert.equal((await a({action:'mine'})).posts[0].reason,'请补充说明');
  assert.equal((await b({action:'feed'})).posts.length,0);
  assert.equal((await decide('approved')).ok,false);
});
test('review queue paginates, records rejection, and checks original submission timestamp',async()=>{
  const {a,moderator,admins}=fixture();
  admins.push((await moderator({action:'mine'})).accountId);
  for(let i=0;i<9;i++)await a({...submit,requestId:'test-post-'+i});
  const q={action:'reviewList',status:'pending'};
  const first=await moderator(q);
  assert.equal(first.posts.length,8);
  assert.equal(first.more,true);
  const {posts:[post],more}=await moderator({...q,offset:8});
  assert.equal(more,false);
  const cmd={action:'moderate',id:post.id,decision:'rejected',reason:'信息不完整'};
  assert.equal((await moderator({...cmd,createdAt:'2000-01-01'})).ok,false);
  assert.equal((await moderator({...cmd,createdAt:post.createdAt})).ok,true);
  assert.equal((await moderator({...q,status:'rejected'})).posts[0].reason,cmd.reason);
});

test('review page keeps private rows off screen on exit and requires confirmation',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  let page,modal,calls=0;
  const post={id:'test',createdAt:'2026-01-01',title:'投稿',photo:'image'};
  const request=async action=>{
    if(action==='reviewList')return {posts:[post],more:false};
    calls++;return {ok:true};
  };
  vm.runInNewContext(fs.readFileSync('miniprogram/pages/community-review/index.js','utf8'),{
    Page:p=>page=p,require:()=>request,wx:{showModal:o=>modal=o,showToast(){}}
  });
  page.setData=d=>Object.assign(page.data,d);
  await page.onShow();
  const tap=decision=>page.decide({currentTarget:{dataset:{id:post.id,decision}}});
  tap('approved');
  assert.equal(modal,undefined);
  post.photoReady=true;
  tap('approved');
  await modal.success({confirm:false});
  tap('rejected');
  await modal.success({confirm:true,content:' '});
  assert.equal(calls,0);
  tap('approved');
  await modal.success({confirm:true});
  assert.equal(calls,1);
  page.onHide();
  assert.equal(page.data.posts.length,0);
});

async function published(){
  const f=fixture();
  const {id}=await f.a(submit);
  f.admins.push((await f.moderator({action:'mine'})).accountId);
  const {createdAt}=f.docs.get(id);
  assert.equal((await f.moderator({action:'moderate',id,decision:'approved',createdAt})).ok,true);
  return {...f,id};
}
test('likes are idempotent, favorites private, and hidden posts no longer accessible',async()=>{
  const {a,b,id,moderator,docs}=await published();
  for(const action of ['like','favorite']){
    for(let i=0;i<2;i++)assert.ok((await b({action,id,enabled:true})).ok);
  }
  const result=await a({action:'thread',id});
  assert.equal(result.likes,1);
  assert.equal(result.liked,false);
  assert.equal((await a({action:'favorites'})).posts.length,0);
  assert.equal((await b({action:'favorites'})).posts[0].id,id);
  await b({action:'like',id,enabled:false});
  assert.equal((await b({action:'thread',id})).likes,0);
  await moderator({action:'moderate',decision:'hidden',id,reason:'测试',createdAt:docs.get(id).createdAt});
  assert.equal((await b({action:'favorites'})).posts.length,0);
  assert.equal((await b({action:'thread',id})).ok,false);
  assert.equal((await a({action:'like',id,enabled:true})).ok,false);
});
test('comments require review and duplicates cannot bypass moderation',async()=>{
  const {a,b,id,moderator}=await published();
  const input={action:'comment',id,text:'体会',requestId:'comment-0001',status:'approved'};
  assert.equal((await b({...input,text:' '.repeat(3)})).ok,false);
  assert.equal((await b({...input,text:'x'.repeat(301)})).ok,false);
  await b(input);await b(input);
  assert.deepEqual((await a({action:'thread',id})).comments,[]);
  const q={action:'queue',scope:'comment'};
  assert.equal((await b(q)).ok,false);
  const {posts}=await moderator(q);
  assert.equal(posts.length,1);
  const cmd={action:'resolve',scope:'comment',id:posts[0].id,decision:'approved'};
  assert.equal((await a(cmd)).ok,false);
  assert.equal((await moderator(cmd)).ok,true);
  assert.equal((await moderator(cmd)).ok,false);
  const [comment]=(await a({action:'thread',id})).comments;
  assert.equal(comment.text,'体会');
  assert.equal(comment.own,false);
  assert.equal(comment.owner,undefined);
  assert.equal((await b({action:'thread',id})).comments[0].own,true);
});
test('reports are private and resolution only applies to the reported post',async()=>{
  const {a,b,id,moderator}=await published();
  const report={action:'report',id,text:'举报说明'};
  assert.ok((await b(report)).ok);
  assert.equal((await b(report)).ok,false);
  assert.ok(!JSON.stringify(await a({action:'mine'})).includes(report.text));
  const q={action:'queue',scope:'report'};
  assert.equal((await a(q)).ok,false);
  const [row]=(await moderator(q)).posts;
  assert.equal(row.text,report.text);
  const cmd={action:'resolve',scope:'report',id:row.id,decision:'hidden',reason:'披露不完整'};
  assert.equal((await moderator({...cmd,scope:'comment'})).ok,false);
  assert.ok((await moderator(cmd)).ok);
  assert.equal((await moderator(q)).posts.length,0);
  assert.equal((await a({action:'feed'})).posts.length,0);
  assert.equal((await a({action:'mine'})).posts[0].reason,cmd.reason);
});

test('cloud interaction controls reload counts and remove a saved post without affecting local favorites',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const {b,id}=await published();
  let page;
  const request=async(action,params)=>b({action,...params});
  const modules={
    '../../shared/community-client':request,
    '../../shared/community':require('../miniprogram/shared/community'),
    '../../shared/model':require('../miniprogram/shared/model')
  };
  vm.runInNewContext(fs.readFileSync('miniprogram/pages/community/index.js','utf8'),{
    Page:p=>page=p,require:name=>modules[name],wx:{showToast:()=>assert.fail('unexpected error')}
  });
  page.setData=d=>Object.assign(page.data,d);
  const tap=dataset=>({currentTarget:{dataset}});
  await page.switchMode(tap({mode:'feed'}));
  const feed=page;
  feed.setData=d=>Object.assign(feed.data,d);
  vm.runInNewContext(fs.readFileSync('miniprogram/pages/community-detail/index.js','utf8'),{
    Page:p=>page=p,require:name=>modules[name],wx:{showToast:()=>assert.fail('unexpected error')}
  });
  page.setData=d=>Object.assign(page.data,d);
  page.onLoad({id,mode:'feed'});
  await page.onShow();
  assert.equal(page.data.post.id,id);
  await page.mark(tap({action:'like'}));
  assert.equal(page.data.thread.likes,1);
  await page.mark(tap({action:'favorite'}));
  await feed.switchMode(tap({mode:'favorites'}));
  assert.equal(feed.data.shownPosts[0].id,id);
  page.onLoad({id,mode:'favorites'});
  await page.onShow();
  await page.mark(tap({action:'favorite'}));
  await feed.onShow();
  assert.equal(feed.data.shownPosts.length,0);
  assert.equal(page.data.working,false);
});

test('three photos survive retries, review, feed, and saved list in original order',async()=>{
  const {a,b,admins,moderator,docs}=fixture();
  admins.push((await moderator({action:'mine'})).accountId);
  const extraPhotos=['/9j/AA==','/9j/BA=='];
  const post={...submit,input:{...input,extraPhotos}};
  for(const invalid of [null,'bad',[...extraPhotos,input.photo],[''],['/9j/'+'a'.repeat(65532)]]){
    assert.equal((await a({...submit,input:{...input,extraPhotos:invalid}})).ok,false);
  }
  const {id}=await a(post);
  assert.equal((await a(post)).id,id);
  assert.equal((await a(submit)).ok,false);
  const [row]=(await moderator({action:'reviewList',status:'pending'})).posts;
  assert.deepEqual(row.extraPhotos,extraPhotos);
  const decision={action:'moderate',decision:'approved',id,createdAt:docs.get(id).createdAt};
  assert.equal((await moderator(decision)).ok,false);
  assert.equal((await moderator({...decision,photoCount:3})).ok,true);
  await b({action:'favorite',id,enabled:true});
  for(const action of ['feed','favorites']){
    const [result]=(await b({action})).posts;
    assert.equal(result.photo,input.photo);
    assert.deepEqual(result.extraPhotos,extraPhotos);
  }
});

const newProfile={action:'saveProfile',version:'',name:'小满日记',avatar:'/9j/2Q=='};
async function approvedProfile(){
  const f=fixture();
  f.admins.push((await f.moderator({action:'mine'})).accountId);
  assert.ok((await f.a(newProfile)).ok);
  const [row]=(await f.moderator({action:'profileQueue'})).posts;
  const decision={action:'profileReview',decision:'approved',version:row.version,id:row.id};
  assert.ok((await f.moderator(decision)).ok);
  return {...f,me:await f.a({action:'myProfile'}),decision};
}
test('public profiles are opt-in, reviewed, versioned, and independent of private account fields',async()=>{
  const {a,b,moderator,admins}=fixture();
  admins.push((await moderator({action:'mine'})).accountId);
  assert.equal((await a({action:'myProfile'})).profile,null);
  for(const bad of [{name:' '},{name:'x'.repeat(17)},{avatar:'file://secret'},{avatar:'/9j/'+'a'.repeat(16384)}])
    assert.equal((await a({...newProfile,...bad})).ok,false);
  assert.ok((await a({...newProfile,visible:true,pets:['secret']})).ok);
  const pending=await a({action:'myProfile'});
  assert.equal(pending.profile,null);
  assert.equal((await b({action:'profileQueue',admin:true})).ok,false);
  const [row]=(await moderator({action:'profileQueue'})).posts;
  assert.equal(row.owner,undefined);
  const cmd={action:'profileReview',decision:'approved',id:row.id,version:row.version};
  assert.equal((await b(cmd)).ok,false);
  assert.ok((await a({...newProfile,version:pending.version,name:'新昵称'})).ok);
  assert.equal((await moderator(cmd)).ok,false);
  const current=await a({action:'myProfile'});
  assert.equal((await moderator({...cmd,version:current.version,decision:'rejected'})).ok,false);
  assert.ok((await moderator({...cmd,version:current.version,decision:'rejected',reason:'请修改'})).ok);
  assert.equal((await a({action:'myProfile'})).reason,'请修改');
});
test('only explicitly signed posts appear on a public home, and a different account cannot impersonate the author',async()=>{
  const {a,b,moderator,me,docs}=await approvedProfile();
  const byline=me.profile.id;
  assert.equal((await b({...submit,byline})).ok,false);
  for(const signed of [true,false]){
    const {id}=await a({...submit,byline:signed?byline:'',requestId:signed?'signed-001':'unsigned-001'});
    const createdAt=docs.get(id).createdAt;
    assert.ok((await moderator({action:'moderate',id,createdAt,decision:'approved'})).ok);
  }
  const author=await b({action:'author',id:byline});
  assert.equal(author.posts.length,1);
  assert.deepEqual(Object.keys(author.profile).sort(),['avatar','id','name']);
  const feed=await b({action:'feed'});
  assert.equal(feed.posts.filter(p=>p.writer).length,1);
  assert.equal(feed.posts.find(p=>p.writer).writer.name,newProfile.name);
  assert.ok((await a({...newProfile,name:'待审昵称',version:me.version})).ok);
  assert.equal((await b({action:'author',id:byline})).profile.name,newProfile.name);
  const version=(await a({action:'myProfile'})).version;
  assert.ok((await a({action:'hideProfile',version})).ok);
  assert.equal((await b({action:'author',id:byline})).ok,false);
  const after=(await b({action:'feed'})).posts;
  assert.equal(after.length,2);
  assert.ok(after.every(p=>!p.writer&&!p.byline));
});
test('follow state is private, idempotent, reversible and excludes deactivated profiles',async()=>{
  const {a,b,me}=await approvedProfile();
  const id=me.profile.id,follow={action:'follow',id,enabled:true};
  assert.equal((await a(follow)).ok,false);
  assert.ok((await b(follow)).ok);
  assert.ok((await b(follow)).ok);
  assert.equal((await a({action:'author',id})).fans,1);
  assert.equal((await a({action:'following'})).people.length,0);
  assert.equal((await b({action:'following'})).people[0].id,id);
  assert.ok((await b({...follow,enabled:false})).ok);
  assert.equal((await b({action:'author',id})).following,false);
  await b(follow);
  await a({action:'hideProfile',version:me.version});
  assert.deepEqual((await b({action:'following'})).people,[]);
});

test('closing and reopening a homepage does not reconnect past followers or bylines',async()=>{
  const {a,b,me,moderator,docs}=await approvedProfile();
  const byline=me.profile.id;
  await b({action:'follow',enabled:true,id:byline});
  const {id}=await a({...submit,byline});
  await moderator({action:'moderate',decision:'approved',id,createdAt:docs.get(id).createdAt});
  await a({action:'hideProfile',version:me.version});
  const hidden=await a({action:'myProfile'});
  assert.ok((await a({...newProfile,version:hidden.version})).ok);
  const [row]=(await moderator({action:'profileQueue'})).posts;
  assert.ok((await moderator({action:'profileReview',decision:'approved',id:row.id,version:row.version})).ok);
  const reopened=(await a({action:'myProfile'})).profile;
  assert.notEqual(reopened.id,byline);
  const home=await b({action:'author',id:reopened.id});
  assert.equal(home.following,false);
  assert.equal(home.fans,0);
  assert.equal(home.posts.length,0);
  assert.equal((await b({action:'feed'})).posts[0].writer,undefined);
});

test('inbox restricts reads and deep links to the recipient; likes retract and private actions never notify',async()=>{
  const {a,b,id}=await published();
  const initial=await a({action:'inbox'});
  assert.equal(initial.unread,1);
  assert.equal(initial.messages[0].title,'投稿已通过');
  await a({action:'readAll'});
  const like={action:'like',id,enabled:true};
  await a(like);
  await b({action:'favorite',id,enabled:true});
  await b({action:'report',id,text:'私密原因'});
  assert.equal((await a({action:'unread'})).unread,0);
  await b(like);await b(like);
  const result=await a({action:'inbox'});
  assert.equal(result.unread,1);
  const item=result.messages.find(m=>m.type==='like');
  assert.ok(!JSON.stringify(result).includes('私密原因'));
  assert.deepEqual(Object.keys(item).sort(),['body','createdAt','id','read','target','title','type']);
  for(const action of ['readMessage','messagePost']){
    assert.equal((await b({action,id:item.id,recipient:(await a({action:'mine'})).accountId})).ok,false);
  }
  assert.equal((await a({action:'messagePost',id:item.id})).posts[0].id,id);
  assert.equal((await a({action:'readMessage',id:item.id})).unread,0);
  await b({...like,enabled:false});
  assert.equal((await a({action:'inbox'})).messages.length,1);
});
test('approved comments notify author and commenter separately; rejected comments stay private',async()=>{
  const {a,b,moderator,id,docs}=await published();
  await a({action:'readAll'});
  for(const decision of ['rejected','approved']){
    await b({action:'comment',id,requestId:'comment-'+decision,text:'留言'+decision});
    assert.equal((await a({action:'unread'})).unread,0);
    const [entry]=(await moderator({action:'queue',scope:'comment'})).posts;
    const resolve={action:'resolve',scope:'comment',id:entry.id,decision,reason:'请修改'};
    assert.ok((await moderator(resolve)).ok);
    assert.equal((await moderator(resolve)).ok,false);
  }
  const author=await a({action:'inbox'});
  assert.equal(author.unread,1);
  assert.equal(author.messages.find(m=>m.type==='comment').body,'留言approved');
  assert.ok(!JSON.stringify(author).includes('留言rejected'));
  const replies=await b({action:'inbox'});
  assert.equal(replies.unread,2);
  assert.ok(replies.messages.some(m=>m.body.includes('请修改')));
  const link={action:'messagePost',id:replies.messages[0].id};
  assert.ok((await b(link)).ok);
  await moderator({action:'moderate',id,decision:'hidden',reason:'下架测试',createdAt:docs.get(id).createdAt});
  assert.equal((await b(link)).ok,false);
  assert.equal((await b({action:'readAll'})).unread,0);
  assert.equal((await a({action:'unread'})).unread,2);
});
test('profile review and anonymous follows appear once, without identifying followers',async()=>{
  const {a,b,me}=await approvedProfile();
  const follow={action:'follow',id:me.profile.id,enabled:true};
  await b(follow);await b(follow);
  const inbox=await a({action:'inbox'});
  assert.equal(inbox.unread,2);
  assert.ok(inbox.messages.every(m=>m.target==='profile'));
  assert.ok(inbox.messages.some(m=>m.title==='公开资料已通过'));
  await b({...follow,enabled:false});
  assert.equal((await a({action:'unread'})).unread,1);
  assert.equal((await b({action:'inbox'})).messages.length,0);
});
test('inbox pagination and mark-all cover more than one page',async()=>{
  const {a,b,id,moderator}=await published();
  for(let i=0;i<16;i++){
    await b({action:'comment',id,requestId:'message-page-'+i,text:'消息'+i});
    const [row]=(await moderator({action:'queue',scope:'comment'})).posts;
    await moderator({action:'resolve',scope:'comment',id:row.id,decision:'approved'});
  }
  const first=await a({action:'inbox'});
  assert.equal(first.messages.length,15);
  assert.equal(first.more,true);
  assert.equal(first.unread,17);
  const next=await a({action:'inbox',offset:15});
  assert.equal(next.messages.length,2);
  assert.equal(next.more,false);
  assert.equal((await a({action:'inbox',offset:-1})).ok,false);
  assert.equal((await a({action:'readAll'})).unread,0);
  assert.equal((await b({action:'unread'})).unread,16);
});

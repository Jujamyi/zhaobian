const inbox=require('./inbox');
const profiles=require('./profiles');
const interact=require('./interactions');
const crypto=require('crypto');
const {validate}=require('./community');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const kind='community.post.v1';
function postFields(input){
  if(!input||typeof input.title!=='string'||typeof input.text!=='string')throw Error('请检查投稿内容');
  return {photo:'',...validate(input)};
}
function expose(p,owner,privateView){
  return {...postFields(p),...(p.byline?{byline:p.byline}:{}),id:p._id,status:p.status,own:p.owner===owner,date:p.createdAt.slice(0,10),
    ...(privateView?{reason:p.reason||'',reviewedAt:p.reviewedAt||'',createdAt:p.createdAt}:{})};
}
function createService(repo,identity,admins=[]){
  return async function handle(event={}){
    const {OPENID,APPID}=identity();
    if(!OPENID||!APPID)return {ok:false,message:'无法确认微信身份'};
    const owner=hash('community:'+APPID+':'+OPENID);
    const reviewer=hash(APPID+'\0'+OPENID);
    const admin=admins.includes(reviewer);
    const mine=event.action==='mine';
    try{
      if(['unread','inbox','readMessage','readAll','messagePost'].includes(event.action)){
        return await inbox.handle(repo,event,{owner,kind,expose,profiles});
      }
      if(['myProfile','saveProfile','hideProfile','author','follow','following','profileQueue','profileReview'].includes(event.action)){
        return await profiles.handle(repo,event,{owner,reviewer,admin,kind,expose});
      }
      if(['favorites','thread','like','favorite','comment','report','queue','resolve'].includes(event.action)){
        const result=await interact(repo,event,{owner,reviewer,admin,kind,expose});
        if(event.action==='favorites'&&result.ok)result.posts=await profiles.decorate(repo,result.posts);
        return result;
      }
      if(event.action==='reviewList'||event.action==='moderate'){
        if(!admin)return {ok:false,message:'仅社区管理员可审核'};
        if(event.action==='reviewList'){
          const {status,offset=0}=event;
          if(!['pending','approved','rejected','hidden'].includes(status)||!Number.isSafeInteger(offset)||offset<0)
            return {ok:false,message:'审核列表参数无效'};
          const rows=await repo.find({kind,status},offset,9);
          return {ok:true,more:rows.length>8,posts:rows.slice(0,8).map(p=>expose(p,owner,true))};
        }
        const {id,decision,createdAt}=event;
        const reason=typeof event.reason==='string'?event.reason.trim():'';
        if(typeof id!=='string'||!/^post-[a-f0-9]{64}$/.test(id)||typeof createdAt!=='string'||!Number.isFinite(Date.parse(createdAt))||
          !['approved','rejected','hidden'].includes(decision))return {ok:false,message:'审核参数无效'};
        if(decision!=='approved'&&(!reason||Array.from(reason).length>120))return {ok:false,message:'请填写 1 至 120 字原因'};
        const status=decision==='hidden'?'approved':'pending';
        const [post]=await repo.find({kind,_id:id,createdAt,status});
        if(!post)return {ok:false,message:'投稿已变动，请刷新后重新核对'};
        if(decision==='approved'){
          if(post&&post.extraPhotos&&post.extraPhotos.length&&event.photoCount!==post.extraPhotos.length+1)
            return {ok:false,message:'请更新小程序并核对全部照片'};
        }
        const reviewedAt=new Date().toISOString();
        const change={status:decision,reason:decision==='approved'?'':reason,reviewedAt,reviewer};
        const updated=await repo.review({kind,_id:id,status,createdAt},change,[inbox.reviewNotice(post,decision,change.reason,post)]);
        return updated?{ok:true}:{ok:false,message:'投稿已变动，请刷新后重新核对'};
      }
      if(event.action==='submit'){
        if(typeof event.requestId!=='string'||!/^[a-z0-9-]{10,80}$/.test(event.requestId))return {ok:false,message:'请重新进入投稿页面'};
        let input;
        try{input=postFields(event.input);}catch(e){return {ok:false,message:e.message};}
        const id='post-'+hash(owner+':'+event.requestId);
        const doc={_id:id,kind,owner,status:'pending',createdAt:new Date().toISOString(),...input};
        if(event.byline){
          const profile=await profiles.getOwn(repo,owner);
          if(!profile||!profile.visible||profile.publicId!==event.byline)return {ok:false,message:'公开资料已变化，请重新确认署名'};
          doc.byline=profile.publicId;
        }
        try{await repo.add(doc);}catch(e){
          const old=await repo.find({kind,owner,_id:id});
          if(!old.length)throw e;
          if(old[0].byline!==doc.byline||JSON.stringify(postFields(old[0]))!==JSON.stringify(input))return {ok:false,message:'上次投稿已收到，请在我的投稿中查看'};
        }
        return {ok:true,id};
      }
      if(event.action==='remove'&&typeof event.id==='string'&&/^post-[a-f0-9]{64}$/.test(event.id)){
        return await repo.remove({kind,owner,_id:event.id})?{ok:true}:{ok:false,message:'投稿不存在或无法删除'};
      }
      if(!mine&&event.action!=='feed')return {ok:false,message:'操作无效'};
      const docs=await repo.find(mine?{kind,owner}:{kind,status:'approved'});
      const posts=docs.filter(p=>p.kind===kind&&(mine?p.owner===owner:p.status==='approved')).map(p=>expose(p,owner,mine));
      return {ok:true,posts:await profiles.decorate(repo,posts),...(mine?{admin,accountId:reviewer}:{})};
    }catch(e){return {ok:false,message:'社区暂不可用，请稍后重试'};}
  };
}
module.exports={createService};

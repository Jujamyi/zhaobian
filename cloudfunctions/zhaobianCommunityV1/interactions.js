const inbox=require('./inbox');
const crypto=require('crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const types={like:'community.like.v1',favorite:'community.favorite.v1',comment:'community.comment.v1',report:'community.report.v1'};
const fail=message=>({ok:false,message});
const postId=id=>typeof id==='string'&&/^post-[a-f0-9]{64}$/.test(id);
const textOf=e=>typeof e.text==='string'?e.text.trim():'';

async function interact(repo,event,context){
  const {owner,reviewer,admin,kind,expose}=context;
  const {action,id,offset=0}=event;
  const parent=async row=>{
    const [post]=await repo.find({kind,_id:row.postId,status:'approved',createdAt:row.postDate});
    return post;
  };
  if(action==='favorites'){
    const saved=await repo.find({kind:types.favorite,owner});
    const posts=await Promise.all(saved.map(parent));
    return {ok:true,posts:posts.filter(Boolean).map(p=>expose(p,owner,false))};
  }
  if(action==='queue'||action==='resolve'){
    if(!admin)return fail('仅社区管理员可审核');
    const {scope,decision}=event;
    if(!['comment','report'].includes(scope))return fail('类型无效');
    const query={kind:types[scope],status:'pending'};
    if(action==='queue'){
      if(!Number.isSafeInteger(offset)||offset<0)return fail('页码无效');
      const rows=await repo.find(query,offset,9);
      const posts=await Promise.all(rows.slice(0,8).map(async row=>{
        const p=await parent(row);
        return {id:row._id,date:row.createdAt.slice(0,10),category:scope==='report'?'举报':'评论',
          title:p?p.title:'原帖已不可见',text:row.text,original:p?p.text:'',photo:p?p.photo:'',extraPhotos:p&&p.extraPhotos||[],missing:!p};
      }));
      return {ok:true,posts,more:rows.length>8};
    }
    if(typeof id!=='string'||!/^interaction-[a-f0-9]{64}$/.test(id))return fail('记录无效');
    const allowed=scope==='comment'?['approved','rejected']:['dismissed','hidden'];
    if(!allowed.includes(decision))return fail('审核操作无效');
    const reason=typeof event.reason==='string'?event.reason.trim():'';
    if(decision!=='approved'&&(!reason||Array.from(reason).length>120))return fail('请填写 1 至 120 字原因');
    const [row]=await repo.find({...query,_id:id});
    if(!row)return fail('已处理，请刷新');
    const reviewedAt=new Date().toISOString();
    const change={reviewer,reviewedAt,reason,status:decision};
    const source=await parent(row);
    if((decision==='approved'||decision==='hidden')&&!source)return fail('原帖已不可见');
    if(decision==='hidden'){
      const updated=await repo.hideReported({...query,_id:id},{kind,_id:row.postId,createdAt:row.postDate,status:'approved'},change,[inbox.reviewNotice(source,decision,reason,source)]);
      return updated?{ok:true}:fail('举报或原帖已变动，请刷新');
    }
    const messages=[];
    if(scope==='comment'){
      messages.push(inbox.reviewNotice(row,decision,decision==='approved'?'':reason,source));
      if(decision==='approved'&&source.owner!==row.owner){
        messages.push(inbox.message(source.owner,'comment','有人评论了《'+source.title+'》',row.text,source));
      }
    }
    return await repo.review({...query,_id:id},change,messages)?{ok:true}:fail('已处理，请刷新');
  }
  if(!postId(id))return fail('无效投稿');
  const [post]=await repo.find({kind,_id:id,status:'approved'});
  if(!post)return fail('投稿已不可见，请刷新');
  const ref={postId:id,postDate:post.createdAt};
  const key=(type,extra='')=>'interaction-'+hash([owner,id,post.createdAt,type,extra].join(':'));
  if(action==='thread'){
    const [likes,liked,saved,rows]=await Promise.all([
      repo.count({...ref,kind:types.like}),
      repo.find({_id:key('like'),owner,kind:types.like}),
      repo.find({_id:key('favorite'),owner,kind:types.favorite}),
      repo.find({...ref,kind:types.comment,status:'approved'},0,20)
    ]);
    return {ok:true,likes,liked:!!liked.length,saved:!!saved.length,
      comments:rows.map(r=>({id:r._id,own:r.owner===owner,text:r.text,date:r.createdAt.slice(0,10)}))};
  }
  const mark=action==='like'||action==='favorite';
  if(mark&&typeof event.enabled!=='boolean')return fail('状态无效');
  const text=textOf(event);
  if(!mark&&(!text||Array.from(text).length>300))return fail('请填写 1 至 300 字');
  if(action==='comment'&&(typeof event.requestId!=='string'||!/^[a-z0-9-]{10,80}$/.test(event.requestId)))return fail('评论编号无效');
  const match={kind:types[action],owner,_id:key(action,action==='comment'?event.requestId:'')};
  if(mark&&!event.enabled){await repo.remove(match);return {ok:true};}
  const doc={...match,...ref,createdAt:new Date().toISOString(),...(mark?{}:{text,status:'pending'})};
  if(action==='like'&&post.owner!==owner){
    Object.assign(doc,inbox.notice(post.owner,'like','收到点赞','有人赞了《'+post.title+'》',post));
  }
  try{await repo.add(doc);}catch(error){
    const [existing]=await repo.find(match);
    if(!existing)throw error;
    if(action==='report')return fail('你已举报过该帖子');
    if(!mark&&existing.text!==text)return fail('评论已提交，请刷新');
  }
  return {ok:true};
}
module.exports=interact;

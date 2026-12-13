const crypto=require('crypto');
const inbox='community.inbox.v1';
function notice(recipient,type,title,body,post){
  return {inbox,recipient,type,title,body,read:false,
    ...(post?{postId:post._id,postDate:post.createdAt}:{})};
}
function message(...args){
  return {...notice(...args),_id:'notice-'+crypto.randomBytes(16).toString('hex'),
    kind:inbox,createdAt:new Date().toISOString()};
}
function reviewNotice(subject,decision,reason,post){
  const labels={approved:'已通过',rejected:'未通过',hidden:'已下架'};
  const name=subject===post?'投稿':subject.kind==='community.profile.v1'?'公开资料':'评论';
  const context=subject===post?'《'+post.title+'》':name==='评论'?subject.text:subject.pendingName;
  return {...message(subject.owner,'review',name+labels[decision],context+(reason?' · '+reason:''),post),
    profileResult:name==='公开资料'};
}
async function handle(repo,event,{owner,kind,expose,profiles}){
  const {action,id,offset=0}=event;
  const query={inbox,recipient:owner};
  const unread=()=>repo.count({...query,read:false});
  const invalid={ok:false,message:'消息不存在或已失效'};
  if(action==='unread')return {ok:true,unread:await unread()};
  if(action==='inbox'){
    if(!Number.isSafeInteger(offset)||offset<0)return invalid;
    const [rows,count]=await Promise.all([repo.find(query,offset,16),unread()]);
    const messages=rows.slice(0,15).map(row=>({
      id:row._id,type:row.type,title:row.title,body:row.body,read:row.read,createdAt:row.createdAt,
      target:row.postId?'post':row.type==='follow'||row.profileResult?'profile':''
    }));
    return {ok:true,messages,more:rows.length>15,unread:count};
  }
  if(action==='readAll'){
    await repo.markRead({...query,read:false});
    return {ok:true,unread:await unread()};
  }
  if(typeof id!=='string'||!/^(notice|interaction|follow)-[a-f0-9]{32,64}$/.test(id))return invalid;
  const [row]=await repo.find({...query,_id:id});
  if(!row)return invalid;
  if(action==='readMessage'){
    await repo.markRead({...query,_id:id});
    return {ok:true,unread:await unread()};
  }
  if(!row.postId)return invalid;
  const [post]=await repo.find({kind,_id:row.postId,createdAt:row.postDate});
  if(!post||(post.owner!==owner&&post.status!=='approved'))return {ok:false,message:'这篇手记已不可见'};
  const posts=await profiles.decorate(repo,[expose(post,owner,post.owner===owner)]);
  return {ok:true,posts};
}
module.exports={notice,message,reviewNotice,handle};

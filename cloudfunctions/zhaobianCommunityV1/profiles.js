const inbox=require('./inbox');
const crypto=require('crypto');
const profileKind='community.profile.v1',followKind='community.follow.v1';
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const key=owner=>'profile-'+hash(owner);
const token=()=>crypto.randomBytes(16).toString('hex');
const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const fail=message=>({ok:false,message});
const card=p=>({id:p.publicId,name:p.name,avatar:p.avatar});
const getOwn=async(repo,owner)=>(await repo.find({kind:profileKind,_id:key(owner),owner}))[0];
const published=async(repo,id)=>valid(id)?(await repo.find({kind:profileKind,publicId:id,visible:true}))[0]:null;
async function decorate(repo,posts){
  const profiles=new Map();
  return Promise.all(posts.map(async post=>{
    const {byline,...fields}=post;
    if(!valid(byline))return fields;
    if(!profiles.has(byline))profiles.set(byline,published(repo,byline));
    const profile=await profiles.get(byline);
    return profile?{...fields,writer:card(profile)}:fields;
  }));
}
async function handle(repo,event,{owner,admin,reviewer,kind,expose}){
  const {action,id}=event;
  if(action==='profileQueue'||action==='profileReview'){
    if(!admin)return fail('仅社区管理员可审核');
    const offset=event.offset||0;
    if(!Number.isSafeInteger(offset)||offset<0)return fail('页码无效');
    const query={kind:profileKind,status:'pending'};
    if(action==='profileQueue'){
      const rows=await repo.find(query,offset,9);
      return {ok:true,more:rows.length>8,posts:rows.slice(0,8).map(p=>({
        id:p._id,version:p.version,title:p.pendingName,photo:p.pendingAvatar,category:'公开资料',
        date:p.createdAt.slice(0,10),text:'请核对公开昵称与头像'
      }))};
    }
    if(typeof id!=='string'||!/^profile-[a-f0-9]{64}$/.test(id)||!valid(event.version))return fail('无效资料');
    const match={...query,_id:id,version:event.version};
    const [p]=await repo.find(match);
    if(!p)return fail('资料已变化，请刷新');
    const approved=event.decision==='approved';
    const reason=typeof event.reason==='string'?event.reason.trim():'';
    if(!approved&&(event.decision!=='rejected'||!reason||Array.from(reason).length>120))return fail('请填写驳回原因');
    const patch={status:event.decision,reason:approved?'':reason,reviewedAt:new Date().toISOString(),reviewer,
      version:token(),pendingName:'',pendingAvatar:''};
    if(approved)Object.assign(patch,{name:p.pendingName,avatar:p.pendingAvatar,visible:true});
    return await repo.patch(match,patch,[inbox.reviewNotice(p,event.decision,patch.reason)])?{ok:true}:fail('资料已变化，请刷新');
  }
  if(action==='following'){
    const rows=await repo.find({kind:followKind,owner},0,30);
    const people=await Promise.all(rows.map(row=>published(repo,row.target)));
    return {ok:true,people:people.filter(Boolean).map(card)};
  }
  if(action==='author'||action==='follow'){
    const profile=await published(repo,id);
    if(!profile)return fail('该主页暂未公开');
    const own=profile.owner===owner;
    const relation={kind:followKind,owner,target:id,_id:'follow-'+hash(owner+':'+id)};
    if(action==='follow'){
      if(own||typeof event.enabled!=='boolean')return fail('无法关注该账号');
      if(event.enabled){
        try{await repo.add({...relation,...inbox.notice(profile.owner,'follow','新增关注','有用户关注了你的社区主页'),createdAt:new Date().toISOString()});}
        catch(e){if(!(await repo.find(relation)).length)throw e;}
      }else await repo.remove(relation);
      return {ok:true};
    }
    const rows=await repo.find({kind,owner:profile.owner,status:'approved',byline:id});
    return {ok:true,profile:card(profile),own,following:!!(await repo.find(relation)).length,
      fans:await repo.count({kind:followKind,target:id}),
      posts:rows.map(p=>expose(p,owner,false))};
  }
  const own=await getOwn(repo,owner);
  if(action==='myProfile'){
    return {ok:true,profile:own&&own.visible?card(own):null,status:own?own.status:'private',
      reason:own&&own.reason||'',pendingName:own&&own.pendingName||'',pendingAvatar:own&&own.pendingAvatar||'',
      version:own?own.version:''};
  }
  const match={_id:key(owner),kind:profileKind,owner};
  if(event.version!==(own?own.version:''))return fail('资料已更新，请重新打开主页');
  if(action==='hideProfile'){
    if(!own)return fail('没有可关闭的主页');
    const patch={visible:false,status:'private',version:token(),name:'',avatar:'',publicId:token(),
      pendingName:'',pendingAvatar:'',reason:''};
    return await repo.patch({...match,version:own.version},patch)?{ok:true}:fail('资料已变化，请刷新');
  }
  if(action!=='saveProfile')return fail('操作无效');
  const name=typeof event.name==='string'?event.name.trim():'';
  const avatar=event.avatar;
  if(!name||Array.from(name).length>16||/[\x00-\x1f]/.test(name))return fail('公开昵称需要 1 至 16 个字');
  if(typeof avatar!=='string'||avatar.length>16384||avatar.length%4||
     (avatar&&!/^[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(avatar)))return fail('请更换较小的头像');
  const patch={status:'pending',version:token(),pendingName:name,pendingAvatar:avatar,reason:'',createdAt:new Date().toISOString()};
  if(!own)await repo.add({...match,...patch,visible:false,publicId:token()});
  else if(!await repo.patch({...match,version:own.version},patch))return fail('资料已变化，请刷新');
  return {ok:true};
}
module.exports={handle,decorate,getOwn};

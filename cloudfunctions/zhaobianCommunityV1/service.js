const crypto=require('crypto');
const {validate}=require('./community');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const kind='community.post.v1';
function postFields(input){
  if(!input||typeof input.title!=='string'||typeof input.text!=='string')throw Error('请检查投稿内容');
  const fields=validate(input);
  const photo=input.photo===undefined?'':input.photo;
  if(typeof photo!=='string'||photo.length>65536||photo.length%4||
    (photo&&!/^[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(photo)))throw Error('请重新选择照片');
  return {...fields,photo};
}
function createService(repo,identity){
  return async function handle(event={}){
    const {OPENID,APPID}=identity();
    if(!OPENID||!APPID)return {ok:false,message:'无法确认微信身份'};
    const owner=hash('community:'+APPID+':'+OPENID);
    const mine=event.action==='mine';
    try{
      if(event.action==='submit'){
        if(typeof event.requestId!=='string'||!/^[a-z0-9-]{10,80}$/.test(event.requestId))return {ok:false,message:'请重新进入投稿页面'};
        let input;
        try{input=postFields(event.input);}catch(e){return {ok:false,message:e.message};}
        const id='post-'+hash(owner+':'+event.requestId);
        const doc={_id:id,kind,owner,status:'pending',createdAt:new Date().toISOString(),...input};
        try{await repo.add(doc);}catch(e){
          const old=await repo.find({kind,owner,_id:id});
          if(!old.length)throw e;
          if(!Object.keys(input).every(k=>old[0][k]===input[k]))return {ok:false,message:'上次投稿已收到，请在我的投稿中查看'};
        }
        return {ok:true,id};
      }
      if(event.action==='remove'&&typeof event.id==='string'&&/^post-[a-f0-9]{64}$/.test(event.id)){
        return await repo.remove({kind,owner,_id:event.id})?{ok:true}:{ok:false,message:'投稿不存在或无法删除'};
      }
      if(!mine&&event.action!=='feed')return {ok:false,message:'操作无效'};
      const docs=await repo.find(mine?{kind,owner}:{kind,status:'approved'});
      const posts=docs.filter(p=>p.kind===kind&&(mine?p.owner===owner:p.status==='approved')).map(p=>({
        ...postFields(p),id:p._id,status:p.status,own:p.owner===owner,date:p.createdAt.slice(0,10)
      }));
      return {ok:true,posts};
    }catch(e){return {ok:false,message:'社区暂不可用，请稍后重试'};}
  };
}
module.exports={createService};

const cloud=require('wx-server-sdk');
const {createService}=require('./service');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
// Direct client access is disabled. All post operations are scoped to a separate document kind.
const db=cloud.database();
const name='zhaobian_pet_accounts_v1';
const collection=db.collection(name);
const admins=(process.env.COMMUNITY_ADMINS||'').split(',').map(s=>s.trim()).filter(Boolean);
if(process.env.COMMUNITY_ADMINS===undefined&&require('fs').existsSync(__dirname+'/admin.local.json')){
  const local=require('./admin.local.json');
  if(Array.isArray(local))admins.push(...local);
}
exports.main=createService({
  async count(where){return (await collection.where(where).count()).total;},
  add:data=>collection.add({data}),
  async find(where,offset=0,limit=10){
    return (await collection.where(where).orderBy('createdAt','desc').orderBy('_id','desc').skip(offset).limit(limit).get()).data;
  },
  async markRead(where){
    await collection.where(where).update({data:{read:true}});
  },
  async hideReported(report,post,change,messages){
    return commit([report,post],change,true,messages);
  },
  async patch(where,data,messages){
    if(messages)return commit([where],data,false,messages);
    return (await collection.where(where).update({data})).stats.updated===1;
  },
  async review(where,change,messages){
    return commit([where],change,true,messages);
  },
  async remove(where){return (await collection.where(where).remove()).stats.removed===1;}
},()=>cloud.getWXContext(),admins);

// Commit a decision and its notifications together, after rechecking the reviewed version.
function commit(matches,change,history,messages=[]){
  return db.runTransaction(async tx=>{
    const items=tx.collection(name);
    for(const match of matches){
      const {data}=await items.doc(match._id).get();
      if(!data||!Object.keys(match).every(k=>data[k]===match[k]))return false;
    }
    for(const match of matches){
      const data=history?{...change,history:db.command.push([change])}:change;
      await items.doc(match._id).update({data});
    }
    for(const {_id,...data} of messages)await items.doc(_id).set({data});
    return true;
  });
}

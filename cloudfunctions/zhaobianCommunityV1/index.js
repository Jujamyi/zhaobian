const cloud=require('wx-server-sdk');
const {createService}=require('./service');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
// Direct client access is disabled. All post operations are scoped to a separate document kind.
const collection=cloud.database().collection('zhaobian_pet_accounts_v1');
const admins=(process.env.COMMUNITY_ADMINS||'').split(',').map(s=>s.trim()).filter(Boolean);
if(process.env.COMMUNITY_ADMINS===undefined&&require('fs').existsSync(__dirname+'/admin.local.json')){
  const local=require('./admin.local.json');
  if(Array.isArray(local))admins.push(...local);
}
exports.main=createService({
  add:data=>collection.add({data}),
  async find(where,offset=0,limit=10){
    return (await collection.where(where).orderBy('createdAt','desc').orderBy('_id','desc').skip(offset).limit(limit).get()).data;
  },
  async review(where,change){
    const result=await collection.where(where).update({data:{...change,history:cloud.database().command.push([change])}});
    return result.stats.updated===1;
  },
  async remove(where){return (await collection.where(where).remove()).stats.removed===1;}
},()=>cloud.getWXContext(),admins);

const cloud=require('wx-server-sdk');
const {createService}=require('./service');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
// Direct client access is disabled. All post operations are scoped to a separate document kind.
const collection=cloud.database().collection('zhaobian_pet_accounts_v1');
exports.main=createService({
  add:data=>collection.add({data}),
  async find(where){return (await collection.where(where).orderBy('createdAt','desc').limit(10).get()).data;},
  async remove(where){return (await collection.where(where).remove()).stats.removed===1;}
},()=>cloud.getWXContext());

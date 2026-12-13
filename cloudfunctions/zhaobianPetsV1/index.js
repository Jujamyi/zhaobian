const cloud=require('wx-server-sdk');
const {createHandler}=require('./service');
const {storageEnabled}=require('./deployment');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const db=cloud.database(),collection=db.collection('zhaobian_pet_accounts_v1');
const repo={
  async get(id){const result=await collection.where({_id:id}).limit(1).get();return result.data[0]||null;},
  async commit(id,revision,pets,time,events,memorials,planetStyle,profile){
    if(revision===0){try{await collection.add({data:{_id:id,ownerId:id,schemaVersion:1,revision:1,pets,events,memorials,planetStyle,profile,createdAt:time,updatedAt:time}});return true;}catch(error){const message=String(error.code||'')+' '+String(error.errMsg||error.message||'');if(/DATABASE_DUPLICATE_WRITE|duplicate key|already exist/i.test(message))return false;throw error;}}
    const result=await collection.where({_id:id,ownerId:id,revision}).update({data:{pets:db.command.set(pets),events:db.command.set(events),memorials:db.command.set(memorials),planetStyle:db.command.set(planetStyle),profile:db.command.set(profile),revision:revision+1,updatedAt:time}});return result.stats.updated===1;
  }
};
exports.main=createHandler(repo,{getIdentity:()=>cloud.getWXContext(),storageEnabled});

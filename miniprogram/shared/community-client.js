const {envId}=require('./cloud-config');
let ready=false;
module.exports=async function request(action,data={}){
  let result;
  try{
    if(!ready){wx.cloud.init({env:envId,traceUser:false});ready=true;}
    result=(await wx.cloud.callFunction({name:'zhaobianCommunityV1',data:{action,...data}})).result;
  }catch(error){throw Error('未能连接社区，请检查网络后重试');}
  if(!result||!result.ok)throw Error(result&&result.message||'社区暂不可用');
  return result;
};

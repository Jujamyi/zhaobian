const portrait=require('./portrait');
const Pets=require('./pets');
module.exports=function createAccount(wx){
const client=require('./cloud-pets').createClient(wx);
const local=require('./pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
return {
  ...portrait.methods,
  editPerson(){
    if(this.data.busy)return;
    this.setData({personEditor:true,nickname:this.data.profile.nickname,avatar:this.data.profile.avatar,error:'',notice:''});
  },
  cancelPerson(){if(!this.data.busy)this.setData({personEditor:false,avatar:'',error:''});},
  async savePerson(){
    if(this.data.busy)return;
    this.setData({busy:true,error:''});
    try{
      const profile=Pets.profile({nickname:this.data.nickname,avatar:this.data.avatar});
      const state=await client.saveProfile(profile,this.data.revision);
      if(this.alive){this.apply(state);this.setData({personEditor:false,avatar:'',notice:'个人资料已保存'});}
    }catch(e){if(this.alive)this.setData({error:e.message});}
    finally{if(this.alive)this.setData({busy:false});}
  },
  petHome(e){
    const id=e.currentTarget.dataset.id;
    if(this.data.busy||!this.data.pets.some(p=>p.id===id))return;
    const source=this.data.unified&&!this.data.cloudMode?'local':'cloud';
    wx.navigateTo({url:'/pages/pet-home/index?source='+source+'&petId='+encodeURIComponent(id)});
  },
  managePet(e){require('./archive-menu')(this,e,true,wx);},
  cloudPlanet(){wx.navigateTo({url:'/pages/cloud-planet/index'});},
  data:{profile:{nickname:"",avatar:""},avatar:"",personEditor:false,sex:"",arrived:"",loggedIn:false,storageEnabled:false,loaded:false,busy:false,error:'',notice:'',pets:[],revision:0,editor:false,name:'',breed:'',birthday:'',speciesIndex:0,speciesLabels:['狗狗','猫咪'],migration:null},
  onLoad(){this.alive=true;},onUnload(){this.alive=false;},
  async login(){if(this.data.busy)return;this.setData({busy:true,loaded:false,error:'',notice:''});try{const result=await client.login();if(!this.alive)return;this.setData({loggedIn:true,storageEnabled:result.storageEnabled});if(result.storageEnabled){const state=await client.list();if(this.alive)this.apply(state);}else this.setData({notice:'微信身份已验证，云端档案配置完成后即可使用。'});}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}},
  apply(state){this.setData({profile:state.profile||{nickname:"",avatar:""},pets:state.pets.map(p=>portrait.describe(p)),petCount:state.pets.length,revision:state.revision,loaded:true,error:''});},
  async refresh(){if(this.data.busy)return;this.setData({busy:true,error:''});try{const state=await client.list();if(this.alive){this.apply(state);if(this.data.editor){const latest=state.pets.find(p=>p.id===this.editId);this.editRevision=state.revision;this.editMissing=!!this.editId&&!latest;this.setData({notice:latest?'最新云端资料：'+latest.name+' / '+latest.species+' / '+(latest.breed||'未填品种')+' / '+(latest.birthday||'未填生日')+'。当前输入已保留，核对后可再次保存。':this.editMissing?'这份档案已被删除，当前输入保留；请取消编辑后新建。':'已刷新，当前输入已保留。'});}this.setData({migration:null});this.migration=null;}}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}},
  edit(e){if(this.data.busy)return;const id=e.currentTarget.dataset.id,pet=id?this.data.pets.find(p=>p.id===id):null;if(id&&!pet)return;this.editMissing=false;this.editId=id||null;this.requestId='save-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);this.editRevision=this.data.revision;this.setData({editor:true,avatar:pet&&pet.avatar||'',sex:pet&&pet.sex||'',arrived:pet&&pet.arrived||'',name:pet?pet.name:'',breed:pet?pet.breed:'',birthday:pet?pet.birthday:'',speciesIndex:pet&&pet.species==='cat'?1:0,error:'',notice:''});},
  field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
  cancel(){if(!this.data.busy)this.setData({editor:false,error:''});},
  async save(){if(this.data.busy||!this.data.loggedIn)return;if(this.editMissing){this.setData({error:'这份档案已被删除，请取消编辑后新建'});return;}this.setData({busy:true,error:''});try{const state=await client.save({avatar:this.data.avatar,sex:this.data.sex,arrived:this.data.arrived,name:this.data.name,breed:this.data.breed,birthday:this.data.birthday,species:Number(this.data.speciesIndex)===1?'cat':'dog'},this.editId,this.requestId,this.editRevision);if(this.alive){this.apply(state);this.setData({editor:false,avatar:'',notice:'云端档案已保存。'});}}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}},
  previewMigration(){if(this.data.busy)return;try{const items=local.list();if(!items.length)throw new Error('当前没有本机宠物档案');if(items.length>100)throw new Error('本轮最多迁移100份档案');this.migration={items,baseline:JSON.stringify(items),revision:this.data.revision};this.setData({migration:{count:items.length,names:items.map(p=>p.name).join('、')},error:'',notice:''});}catch(error){this.setData({error:error.message});}},
  confirmMigration(){if(this.data.busy||!this.migration)return;const pending=this.migration;wx.showModal({title:'迁移这些基本档案到云端？',content:'上传名字、物种、品种、生日、性别、到家日期和头像缩略图。本机档案会保留，成长记录、纪念页和外观本轮不上传；已迁移的相同档案保留云端版本。建议先完成本地备份。',success:async r=>{if(!r.confirm||!this.alive||this.migration!==pending)return;this.setData({busy:true,error:''});try{if(JSON.stringify(local.list())!==pending.baseline)throw new Error('本机档案已变化，请重新预览迁移');const state=await client.importPets(pending.items,pending.revision);if(this.alive){this.apply(state);this.migration=null;this.setData({migration:null,notice:'迁移完成：新增'+state.added+'份，跳过已迁移的'+state.skipped+'份；本机数据已保留。'});}}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}}});},
  remove(e){if(this.data.busy)return;const id=e.currentTarget.dataset.id,revision=this.data.revision;wx.showModal({title:'删除这份云端基本档案？',content:'删除云端宠物、云端成长记录及云端纪念页。本机档案、成长记录和纪念页会保留。',success:async r=>{if(!r.confirm||!this.alive)return;this.setData({busy:true,error:''});try{const state=await client.remove(id,revision);if(this.alive)this.apply(state);}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}}});},
  memorial(e){if(!this.data.busy)wx.navigateTo({url:'/pages/cloud-memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)});},
  growth(e){if(!this.data.busy)wx.navigateTo({url:'/pages/cloud-growth/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)});},
  localMode(){if(this.data.busy)return;client.logout();this.setData({profile:{nickname:'',avatar:''},avatar:'',personEditor:false});this.migration=null;this.setData({loggedIn:false,storageEnabled:false,loaded:false,pets:[],editor:false,migration:null,error:'',notice:'已返回本机模式，云端资料仍会保留。'});}
};
};

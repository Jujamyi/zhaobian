const Pets=require('../../shared/pets');
const portrait=require('../../shared/portrait');
const growth=require('../../shared/growth-view');
const cloud=require('../../shared/cloud-pets');

Page({
  data:{busy:true,error:'',pet:null,cloud:false},
  onLoad(options){
    this.petId=options.petId;
    this.source=options.source;
    this.setData({cloud:this.source==='cloud'});
    if(this.data.cloud)this.client=cloud.createClient(wx);
  },
  onUnload(){this.request=null;},
  onShow(){return this.refresh();},
  async refresh(){
    const request=this.request={};
    this.setData({busy:true,error:'',pet:null,photos:[],trend:null,upcoming:[]});
    try{
      let state;
      if(this.source==='cloud'){
        const identity=await this.client.login();
        if(!identity.storageEnabled)throw new Error('云端档案暂不可用');
        state=await this.client.list();
      }else if(this.source==='local'){
        state=Pets.createStore({getItem:key=>wx.getStorageSync(key)}).snapshot();
      }else throw new Error('请从宠物档案进入主页');
      if(this.request!==request)return;
      this.showPet(state);
    }catch(error){
      if(this.request===request)this.setData({error:error.message,busy:false});
    }
  },
  showPet(state){
    const pet=state.pets.find(p=>p.id===this.petId);
    if(!pet)throw new Error('找不到这份档案，请返回档案列表');
    const events=(state.events||[]).filter(e=>e.petId===pet.id).sort((a,b)=>b.date.localeCompare(a.date));
    const photos=events.filter(e=>e.photo);
    const reminders=growth.reminders(events);
    this.setData({
      busy:false,error:'',pet:portrait.describe(pet),trend:growth.trend(events),
      upcoming:reminders.slice(0,2),reminderCount:reminders.length,
      photoCount:photos.length,photos:photos.slice(0,3).map(e=>({id:e.id,photo:e.photo})),
      count:events.length
    });
  },
  selectPoint:growth.methods.selectPoint,
  open(e){
    if(this.data.busy||!this.data.pet)return;
    const target=e.currentTarget.dataset.target;
    const prefix=this.data.cloud?'cloud-':'';
    const page=target==='memorial'?'memorial':'growth';
    const filter=['album','health','weight'].includes(target)?'&filter='+target:'';
    wx.navigateTo({url:'/pages/'+prefix+page+'/index?petId='+encodeURIComponent(this.petId)+filter});
  }
});

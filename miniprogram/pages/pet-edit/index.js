const Pets = require('../../shared/pets');
const store = Pets.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
  ...require('../../shared/portrait').methods,
  onUnload(){this.alive=false;},
  data:{avatar:'',sex:'',arrived:'',name:'',breed:'',birthday:'',speciesIndex:0,speciesLabels:['狗狗','猫咪'],error:'',busy:false,loadError:false},
  onLoad(options){
    this.petId=options.id||null;
    if(this.petId){try{const pet=store.list().find(p=>p.id===this.petId);if(!pet)throw new Error('档案已不存在，请返回');this.setData({...pet,speciesIndex:pet.species==='cat'?1:0});}catch(error){this.setData({error:error.message,loadError:true});}}
    wx.setNavigationBarTitle({title:this.petId?'编辑宠物档案':'添加宠物档案'});
  },
  field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
  species(e){this.setData({speciesIndex:Number(e.detail.value)});},
  clearBirthday(){this.setData({birthday:''});},
  save(){
    if(this.data.busy||this.data.loadError)return;
    this.setData({busy:true,error:''});
    try{store.save({...this.data,species:this.data.speciesIndex===0?'dog':'cat'},this.petId);wx.navigateBack();}
    catch(error){this.setData({busy:false,error:error.message});}
  }
});

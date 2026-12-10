const store=require('../../shared/pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
const planet=require('../../shared/planet');
Page({
  data:{pets:[],memorials:[],sky:{page:0,pageCount:1,total:0,nodes:[]},error:'',loadError:false},
  onShow(){try{const memorials=store.memorials();this.setData({pets:store.list(),memorials,sky:planet.layout(memorials,this.data.sky.page),error:'',loadError:false});}catch(error){this.setData({error:error.message,loadError:true});}},
  changeSky(e){try{const memorials=store.memorials();this.setData({memorials,sky:planet.layout(memorials,Number(e.currentTarget.dataset.page)),error:'',loadError:false});}catch(error){this.setData({error:error.message,loadError:true});}},
  profile(){wx.switchTab({url:'/pages/profile/index'});},
  edit(e){wx.navigateTo({url:'/pages/memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)+'&edit=1'});},
  view(e){wx.navigateTo({url:'/pages/memorial/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});}
});

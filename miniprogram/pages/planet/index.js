const store=require('../../shared/pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
  data:{pets:[],memorials:[],error:'',loadError:false},
  onShow(){try{this.setData({pets:store.list(),memorials:store.memorials(),error:'',loadError:false});}catch(error){this.setData({error:error.message,loadError:true});}},
  profile(){wx.switchTab({url:'/pages/profile/index'});},
  edit(e){wx.navigateTo({url:'/pages/memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)+'&edit=1'});},
  view(e){wx.navigateTo({url:'/pages/memorial/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});}
});

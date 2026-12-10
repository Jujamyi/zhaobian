const D=require('../../shared/directory');
const favorites=D.createFavorites({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
 data:{store:null,favorite:false,error:''},
 onLoad(options){this.storeId=options.id;this.refresh();},
 refresh(){try{this.setData({store:D.get(this.storeId),favorite:favorites.list().includes(this.storeId),error:''});}catch(error){this.setData({store:null,error:error.message});}},
 toggle(){try{favorites.toggle(this.storeId);this.refresh();}catch(error){wx.showToast({title:error.message,icon:'none'});}}
});

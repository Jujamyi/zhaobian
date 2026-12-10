const store=require('../../shared/pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
const planet=require('../../shared/planet');
Page({
  data:{pets:[],memorials:[],sky:{page:0,pageCount:1,total:0,nodes:[]},error:'',loadError:false,motion:true,sceneVisible:true,openingId:''},
  onShow(){this.cancelEntry();try{const memorials=store.memorials();this.setData({pets:store.list(),memorials,sky:planet.layout(memorials,this.data.sky.page),error:'',loadError:false,sceneVisible:true});}catch(error){this.setData({error:error.message,loadError:true});}},
  cancelEntry(){if(this.entryTimer){clearTimeout(this.entryTimer);this.entryTimer=null;}this.setData({openingId:''});},
  onHide(){this.cancelEntry();this.setData({sceneVisible:false});},
  onUnload(){this.cancelEntry();},
  toggleMotion(){this.cancelEntry();this.setData({motion:!this.data.motion});},
  enterStar(e){const id=e.currentTarget.dataset.id;if(this.data.openingId||!this.data.sky.nodes.some(n=>n.id===id))return;this.setData({openingId:id});this.entryTimer=setTimeout(()=>{this.entryTimer=null;this.view({currentTarget:{dataset:{id}}});},180);},
  changeSky(e){this.cancelEntry();try{const memorials=store.memorials();this.setData({memorials,sky:planet.layout(memorials,Number(e.currentTarget.dataset.page)),error:'',loadError:false});}catch(error){this.setData({error:error.message,loadError:true});}},
  profile(){wx.switchTab({url:'/pages/profile/index'});},
  edit(e){wx.navigateTo({url:'/pages/memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)+'&edit=1'});},
  view(e){this.cancelEntry();wx.navigateTo({url:'/pages/memorial/index?id='+encodeURIComponent(e.currentTarget.dataset.id),fail:()=>{this.setData({openingId:''});wx.showToast({title:'暂时无法打开，请重试',icon:'none'});}});}
});

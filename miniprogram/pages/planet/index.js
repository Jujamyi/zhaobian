const store=require('../../shared/pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
const planet=require('../../shared/planet');
const styleStore=planet.createStyleStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
  openAlbum(){wx.navigateTo({url:'/pages/memory-album/index'});},
  cloudPlanet(){wx.navigateTo({url:'/pages/cloud-planet/index'});},
  data:{pets:[],memorials:[],sky:{page:0,pageCount:1,total:0,nodes:[]},error:'',loadError:false,motion:true,sceneVisible:true,openingId:'',camera:{scale:1,x:0,y:0},zoomLabel:100,appearance:planet.defaultStyle(),themes:planet.themes,decorations:planet.decorations,styleError:''},
  readStyle(){try{this.setData({appearance:styleStore.read(),styleError:''});}catch(error){this.setData({styleError:error.message});}},
  chooseStyle(e){this.cancelEntry();this.viewport().cancel();const field=e.currentTarget.dataset.field;if(!['theme','decoration'].includes(field))return;try{const appearance=styleStore.save({[field]:e.currentTarget.dataset.value});this.setData({appearance,styleError:''});}catch(error){this.setData({styleError:error.message});}},
  resetStyle(){this.cancelEntry();wx.showModal({title:'恢复默认外观？',content:'仅重置星空主题和装饰，宠物档案与纪念页会保留。',success:r=>{if(!r.confirm)return;try{this.setData({appearance:styleStore.reset(),styleError:''});}catch(error){this.setData({styleError:error.message});}}});},
  viewport(){if(!this.skyViewport)this.skyViewport=planet.createViewport();return this.skyViewport;},
  onReady(){this.measureSky();},
  measureSky(){if(!wx.createSelectorQuery)return;wx.createSelectorQuery().in(this).select('.pet-sky').boundingClientRect(rect=>{if(rect)this.skyBounds=rect;}).exec();},
  points(e){return (e.touches||[]).map(p=>({x:p.clientX,y:p.clientY}));},
  touchStart(e){this.cancelEntry();this.viewport().start(this.points(e));},
  touchMove(e){const rect=this.skyBounds;if(!rect)return;this.updateCamera(this.viewport().move(this.points(e),rect.width,rect.height));},
  touchEnd(e){this.viewport().end(this.points(e));},
  touchCancel(){this.viewport().cancel();},
  updateCamera(camera){this.setData({camera,zoomLabel:Math.round(camera.scale*100)});},
  zoom(e){this.cancelEntry();this.updateCamera(this.viewport().zoom(Number(e.currentTarget.dataset.delta)));},
  resetView(){this.cancelEntry();this.updateCamera(this.viewport().reset());},
  onShow(){this.cancelEntry();this.readStyle();try{const memorials=store.memorials();this.setData({pets:store.list(),memorials,sky:planet.layout(memorials,this.data.sky.page),error:'',loadError:false,sceneVisible:true},()=>this.measureSky());}catch(error){this.setData({error:error.message,loadError:true});}},
  cancelEntry(){if(this.entryTimer){clearTimeout(this.entryTimer);this.entryTimer=null;}this.setData({openingId:''});},
  onHide(){this.cancelEntry();this.viewport().cancel();this.setData({sceneVisible:false});},
  onUnload(){this.cancelEntry();this.viewport().cancel();},
  toggleMotion(){this.cancelEntry();this.setData({motion:!this.data.motion});},
  enterStar(e){const id=e.currentTarget.dataset.id;if(!this.viewport().allowClick()||this.data.openingId||!this.data.sky.nodes.some(n=>n.id===id))return;this.setData({openingId:id});this.entryTimer=setTimeout(()=>{this.entryTimer=null;this.view({currentTarget:{dataset:{id}}});},180);},
  changeSky(e){this.resetView();try{const memorials=store.memorials();this.setData({memorials,sky:planet.layout(memorials,Number(e.currentTarget.dataset.page)),error:'',loadError:false});}catch(error){this.setData({error:error.message,loadError:true});}},
  profile(){wx.switchTab({url:'/pages/profile/index'});},
  edit(e){wx.navigateTo({url:'/pages/memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)+'&edit=1'});},
  view(e){this.cancelEntry();wx.navigateTo({url:'/pages/memorial/index?id='+encodeURIComponent(e.currentTarget.dataset.id),fail:()=>{this.setData({openingId:''});wx.showToast({title:'暂时无法打开，请重试',icon:'none'});}});}
});

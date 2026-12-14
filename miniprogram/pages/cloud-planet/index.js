const planet=require('../../shared/planet');
const client=require('../../shared/cloud-pets').createClient(wx);
Page({
  data:{pets:[],memorials:[],sky:{page:0,pageCount:1,total:0,nodes:[]},error:'',loadError:true,busy:false,motion:true,sceneVisible:true,openingId:'',camera:{scale:1,x:0,y:0},zoomLabel:100,appearance:planet.defaultStyle(),themes:planet.themes,decorations:planet.decorations,styleError:''},
  async chooseStyle(e){if(this.data.busy||this.data.loadError)return;const field=e.currentTarget.dataset.field;if(!['theme','decoration'].includes(field))return;this.cancelEntry();this.viewport().cancel();this.setData({busy:true,styleError:''});try{const state=await client.savePlanetStyle({...this.data.appearance,[field]:e.currentTarget.dataset.value},this.revision);if(this.alive)this.apply(state);}catch(error){if(this.alive)this.setData({styleError:error.message+'；当前外观保留，请刷新后再选择。'});}finally{if(this.alive)this.setData({busy:false});}},
  resetStyle(){if(this.data.busy||this.data.loadError)return;wx.showModal({title:'恢复云端默认外观？',content:'同步重置为森林主题与纯净星空，纪念内容会保留。',success:async r=>{if(!r.confirm||!this.alive||this.data.busy)return;this.setData({busy:true,styleError:''});try{const state=await client.savePlanetStyle(planet.defaultStyle(),this.revision);if(this.alive)this.apply(state);}catch(error){if(this.alive)this.setData({styleError:error.message});}finally{if(this.alive)this.setData({busy:false});}}});},
  apply(state){this.revision=state.revision;this.setData({gardenScope:state.userId,pets:state.pets,memorials:state.memorials||[],sky:planet.layout(state.memorials||[],this.data.sky.page),appearance:state.planetStyle||planet.defaultStyle(),error:'',loadError:false,styleError:'',sceneVisible:true},()=>this.measureSky());},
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
  async onShow(){if(this.data.busy)return;this.alive=true;this.cancelEntry();this.setData({busy:true,error:''});try{const identity=await client.login();if(!identity.storageEnabled)throw new Error('云档案暂不可用');const state=await client.list();if(this.alive)this.apply(state);}catch(error){if(this.alive)this.setData({error:error.message,loadError:true});}finally{if(this.alive)this.setData({busy:false});}},
  cancelEntry(){if(this.entryTimer){clearTimeout(this.entryTimer);this.entryTimer=null;}this.setData({openingId:''});},
  onHide(){this.cancelEntry();this.viewport().cancel();this.setData({sceneVisible:false});},
  onUnload(){this.alive=false;this.cancelEntry();this.viewport().cancel();},
  toggleMotion(){this.cancelEntry();this.setData({motion:!this.data.motion});},
  enterStar(e){const id=e.currentTarget.dataset.id;if(!this.viewport().allowClick()||this.data.openingId||!this.data.sky.nodes.some(n=>n.id===id))return;this.setData({openingId:id});this.entryTimer=setTimeout(()=>{this.entryTimer=null;this.view({currentTarget:{dataset:{id}}});},180);},
  changeSky(e){this.resetView();this.setData({sky:planet.layout(this.data.memorials,Number(e.currentTarget.dataset.page))});},
  profile(){wx.navigateTo({url:'/pages/account/index'});},
  edit(e){wx.navigateTo({url:'/pages/cloud-memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)});},
  view(e){this.cancelEntry();const record=this.data.memorials.find(m=>m.id===e.currentTarget.dataset.id);if(record)wx.navigateTo({url:'/pages/cloud-memorial/index?petId='+encodeURIComponent(record.petId)});}
});

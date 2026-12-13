const growthView=require('../../shared/growth-view');
const store=require('../../shared/pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
Page({
  ...growthView.methods,
  data:{journal:true,photo:'',album:[],previewIndex:-1,cloud:false,filter:'all',events:[],petName:'',editor:false,error:'',loadError:false,busy:false,typeIndex:0,types:['日常','体重','疫苗','驱虫'],careName:'',due:'',reminders:[],date:'',note:'',weight:''},
  onUnload(){this.alive=false;},
  onLoad(options){this.petId=options.petId;if(['health','album','weight'].includes(options.filter))this.setData({filter:options.filter});},
  onShow(){if(this.data.editor)return;try{const pet=store.list().find(p=>p.id===this.petId);if(!pet)throw new Error('宠物档案已不存在');this.setData({petName:pet.name,...growthView.present(store.events(this.petId),this.data.filter),loadError:false});}catch(error){this.setData({error:error.message,loadError:true});}},
  add(){this.eventId=null;this.setData({editor:true,photo:'',typeIndex:this.data.filter==='health'?2:this.data.filter==='weight'?1:0,careName:'',due:'',date:today(),note:'',weight:'',error:'',busy:false});},
  edit(e){try{const event=store.events(this.petId).find(x=>x.id===e.currentTarget.dataset.id);if(!event)throw new Error('成长记录已不存在');this.eventId=event.id;this.setData({editor:true,photo:event.photo||'',...growthView.editFields(event),date:event.date,weight:event.weight??'',error:'',busy:false});}catch(error){wx.showToast({title:error.message,icon:'none'});}},
  field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
  cancel(){this.setData({editor:false,photo:'',error:''});},
  save(){if(this.data.busy||this.data.loadError)return;this.setData({busy:true,error:''});try{store.saveEvent(this.petId,growthView.entry(this.data),this.eventId);this.setData({editor:false,photo:'',busy:false,filter:'all'});this.onShow();}catch(error){this.setData({busy:false,error:error.message});}},
  remove(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除这条成长记录？',content:'删除后不能恢复；若已选入纪念页，对应回忆也会一并移除。',success:r=>{if(r.confirm){try{store.removeEvent(this.petId,id);this.onShow();}catch(error){wx.showToast({title:error.message,icon:'none'});}}}});}
});

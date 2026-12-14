const store=require('../../shared/pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
  openAlbum(){
    if(this.data.busy||!this.data.record)return;
    require('../../shared/memory-album').open(wx,this.data.record,this.data.choices);
  },
  data:{mode:'edit',petName:'',title:'',message:'',choices:[],eventIds:[],record:null,error:'',loadError:false,busy:false,saved:false},
  onLoad(options){try{
    const record=options.id?store.getMemorial(options.id):store.memorials().find(m=>m.petId===options.petId);
    this.petId=record?record.petId:options.petId;this.memorialId=record?record.id:null;
    const pet=store.list().find(p=>p.id===this.petId);if(!pet)throw new Error('宠物档案已不存在');
    this.setData({petName:pet.name});this.loadEditor(record);
    if(record&&options.edit!=='1')this.setData({mode:'detail',record,saved:true});
  }catch(error){this.setData({error:error.message,loadError:true});}},
  loadEditor(record){
    const eventIds=record?record.memories.map(e=>e.sourceEventId):[];
    const choices=store.events(this.petId).map(e=>({...e,checked:eventIds.includes(e.id),label:e.date+' · '+(e.care?e.care.name:e.type==='weight'?e.weight+' kg':'日常')}));
    this.setData({title:record?record.title:this.data.petName+'的回忆',message:record?record.message:'',choices,eventIds,mode:'edit',error:'',busy:false});
  },
  field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
  select(e){const eventIds=e.detail.value;this.setData({eventIds,choices:this.data.choices.map(x=>({...x,checked:eventIds.includes(x.id)}))});},
  input(){return {title:this.data.title,message:this.data.message,eventIds:this.data.eventIds};},
  preview(){if(this.data.loadError)return;try{const record=store.previewMemorial(this.petId,this.input());this.setData({record,mode:'preview',saved:false,error:''});}catch(error){this.setData({error:error.message});}},
  back(){this.setData({mode:'edit',error:''});},
  edit(){try{this.loadEditor(store.getMemorial(this.memorialId));}catch(error){this.setData({error:error.message});}},
  save(){if(this.data.busy||this.data.loadError)return;this.setData({busy:true,error:''});try{const record=store.saveMemorial(this.petId,this.input(),this.memorialId);this.memorialId=record.id;this.setData({record,mode:'detail',saved:true,busy:false});}catch(error){this.setData({error:error.message,busy:false});}},
  remove(){if(this.data.busy||!this.memorialId)return;wx.showModal({title:'删除这份纪念页？',content:'删除后无法恢复；宠物档案和原始成长记录会保留。',success:r=>{if(!r.confirm)return;try{store.removeMemorial(this.memorialId);this.memorialId=null;this.setData({record:null,saved:false});wx.navigateBack();}catch(error){this.setData({error:error.message});}}});}
});

const Pets=require('../../shared/pets');
const client=require('../../shared/cloud-pets').createClient(wx);
Page({
  openAlbum(){
    if(this.data.busy||!this.data.record)return;
    require('../../shared/memory-album').open(wx,this.data.record,this.data.choices);
  },
  data:{mode:'edit',petName:'',title:'',message:'',choices:[],eventIds:[],record:null,error:'',loadError:true,busy:false,notice:'',saved:false},
  onLoad(options){this.petId=options.petId;this.alive=true;this.state={version:1,pets:[],events:[],memorials:[]};this.store=Pets.createStore({getItem:()=>JSON.stringify(this.state)});this.refresh();},onUnload(){this.alive=false;},
  async refresh(){if(this.data.busy)return;this.setData({busy:true,error:''});try{await client.login();const state=await client.list();if(!this.alive)return;this.hydrate(state);const record=this.store.memorials().find(m=>m.petId===this.petId);this.memorialId=record?record.id:null;if(!this.loaded||this.data.mode==='detail'){this.loadEditor(record);this.setData({record:record||null,mode:record?'detail':'edit',saved:!!record});}else{this.setData({notice:'最新云端纪念文字：'+(record?record.title+' / '+record.message:'暂无纪念页')+'。当前输入保留，请核对后再保存；若记录已删除，请取消勾选。'});}this.loaded=true;}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}},
  hydrate(state){this.state={version:1,pets:state.pets,events:state.events||[],memorials:state.memorials||[]};this.store.snapshot();const pet=state.pets.find(p=>p.id===this.petId);if(!pet)throw new Error('云端宠物已不存在');this.revision=state.revision;this.setData({petName:pet.name,loadError:false});},
  loadEditor(record){
    const eventIds=record?record.memories.map(e=>e.sourceEventId):[];
    const choices=this.store.events(this.petId).map(e=>({...e,checked:eventIds.includes(e.id),label:e.date+' · '+(e.care?e.care.name:e.type==='weight'?e.weight+' kg':'日常')}));
    this.setData({title:record?record.title:this.data.petName+'的回忆',message:record?record.message:'',choices,eventIds,mode:'edit',error:'',busy:false});
  },
  field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
  select(e){const eventIds=e.detail.value;this.setData({eventIds,choices:this.data.choices.map(x=>({...x,checked:eventIds.includes(x.id)}))});},
  input(){return {title:this.data.title,message:this.data.message,eventIds:this.data.eventIds};},
  preview(){if(this.data.loadError)return;try{const record=this.store.previewMemorial(this.petId,this.input());this.setData({record,mode:'preview',saved:false,error:''});}catch(error){this.setData({error:error.message});}},
  back(){this.setData({mode:'edit',error:''});},
  edit(){try{this.loadEditor(this.store.getMemorial(this.memorialId));}catch(error){this.setData({error:error.message});}},
  async save(){if(this.data.busy||this.data.loadError)return;this.setData({busy:true,error:''});try{const state=await client.saveMemorial(this.petId,this.input(),this.revision);if(this.alive){this.hydrate(state);const record=this.store.memorials().find(m=>m.petId===this.petId);this.memorialId=record.id;this.setData({record,mode:'detail',saved:true,notice:''});}}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}},
  remove(){if(this.data.busy||!this.memorialId)return;const revision=this.revision;wx.showModal({title:'删除云端纪念页？',content:'删除后，云端宠物与原始成长记录仍保留。本机纪念页不变。',success:async r=>{if(!r.confirm||!this.alive||this.data.busy)return;this.setData({busy:true,error:''});try{const state=await client.removeMemorial(this.petId,revision);if(this.alive){this.hydrate(state);this.memorialId=null;this.loadEditor(null);this.setData({record:null,saved:false});}}catch(error){if(this.alive)this.setData({error:error.message});}finally{if(this.alive)this.setData({busy:false});}}});}
});

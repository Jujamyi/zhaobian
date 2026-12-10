const M=require('../../shared/matching');
const store=M.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
 data:{step:0,stepTitle:'',fields:[],answers:{},view:'form',history:[],record:null,error:'',busy:false,loadError:false},
 onLoad(){try{const d=store.read();this.setData({step:d.draft.step,answers:d.draft.answers});this.sync();}catch(error){this.setData({loadError:true,error:error.message});}},
 sync(){const s=M.steps[this.data.step];this.setData({stepTitle:s.title,fields:s.fields.map(f=>{const options=[['','请选择'],...f.options];return {id:f.id,label:f.label,labels:options.map(o=>o[1]),selectedIndex:Math.max(0,options.findIndex(o=>o[0]===this.data.answers[f.id]))};})});},
 field(e){try{const id=e.currentTarget.dataset.id,field=M.steps[this.data.step].fields.find(f=>f.id===id),value=[['','请选择'],...field.options][Number(e.detail.value)][0],answers={...this.data.answers,[id]:value};store.draft(answers,this.data.step);this.setData({answers,error:''});this.sync();}catch(error){this.setData({error:error.message});this.sync();}},
 prev(){try{store.draft(this.data.answers,this.data.step-1);this.setData({step:this.data.step-1,error:''});this.sync();}catch(error){this.setData({error:error.message});}},
 next(){if(this.data.busy||this.data.loadError)return;this.setData({busy:true,error:''});try{M.validate(this.data.answers,this.data.step);if(this.data.step<2){store.draft(this.data.answers,this.data.step+1);this.setData({step:this.data.step+1,busy:false});this.sync();}else{this.setData({record:store.save(this.data.answers),view:'result',busy:false});}}catch(error){this.setData({busy:false,error:error.message});}},
 showHistory(){try{this.setData({history:store.read().history,view:'history',error:''});}catch(error){this.setData({error:error.message});}},
 showRecord(e){try{const record=store.read().history.find(r=>r.id===e.currentTarget.dataset.id);if(!record)throw new Error('历史结果已不存在');this.setData({record,view:'result',error:''});}catch(error){this.setData({error:error.message});}},
 back(){this.setData({view:'form',error:''});},
 adjust(){try{store.draft(this.data.record.answers,0);this.setData({answers:this.data.record.answers,step:0,view:'form',error:''});this.sync();}catch(error){this.setData({error:error.message});}},
 remove(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除这份历史结果？',content:'删除后无法恢复，不影响当前草稿。',success:r=>{if(r.confirm){try{store.remove(id);this.showHistory();}catch(error){this.setData({error:error.message});}}}});}
});

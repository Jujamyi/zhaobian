const M=require('../../shared/matching');
const store=M.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
const questions=M.steps.flatMap((group,step)=>group.fields.map(f=>({...f,step,group:group.title})));
const titles={
 housing:'你住的地方允许养宠物吗？',family:'和你一起住的人都同意养宠吗？',
 area:'能给宠物多大的室内空间？',minutes:'每天能稳定陪伴它多久？',
 walk:'每天能留出多久遛宠？',budget:'每月最多能为它花多少钱？',
 backup:'离家时，有人能帮你照顾它吗？',experience:'你有过养宠经验吗？',existing:'家里已经有宠物了吗？'
};
const labels={
 housing:['允许养宠','不允许养宠','还需要确认'],family:['都同意，或我独居','有人不同意','还没商量好'],
 allergy:['有过敏情况','没有过敏情况','还不清楚'],children:['有儿童','没有儿童','不确定'],
 travel:['经常离家','很少离家','时间不固定'],backup:['有可靠的人选','暂时没有','还不确定']
};
Page({
 data:{step:0,index:0,total:questions.length,answers:{},view:'form',history:[],record:null,error:'',busy:false,loadError:false,phase:''},
 onLoad(){
   try{
     const {draft}=store.read();
     const missing=questions.findIndex(q=>!draft.answers[q.id]);
     let index=questions.findIndex(q=>q.id===draft.questionId&&q.step===draft.step);
     if(index<0)index=missing<0?questions.length-1:missing;
     if(missing>=0)index=Math.min(index,missing);
     this.setData({answers:draft.answers});this.sync(index);
   }catch(error){this.setData({loadError:true,error:error.message});}
 },
 sync(index=this.data.index){
   const q=questions[index];
   const options=q.options.map(([value,label],i)=>({value,label:labels[q.id]?labels[q.id][i]:label,letter:'ABCD'[i]}));
   this.setData({index,step:q.step,group:q.group,questionId:q.id,title:titles[q.id]||q.label,options,selected:this.data.answers[q.id]||'',progress:Math.round(100*(index+1)/questions.length)});
 },
 choose(e){
   if(this.data.busy||this.data.loadError||this.data.view!=='form')return;
   const {id,value}=e.currentTarget.dataset;
   if(id!==this.data.questionId||!this.data.options.some(o=>o.value===value))return;
   const answers={...this.data.answers,[id]:value};
   this.move(Math.min(this.data.index+1,questions.length-1),answers);
 },
 move(index,answers){
   const target=questions[index];if(!target||this.data.busy)return;
   try{store.draft(answers,target.step,target.id);}catch(error){this.setData({error:error.message});return;}
   this.setData({answers,selected:answers[this.data.questionId]||'',error:''});
   if(index===this.data.index)return;
   const direction=index>this.data.index?'forward':'reverse';
   this.target=index;this.setData({busy:true});
   this.timer=setTimeout(()=>{
     this.setData({phase:direction+'-out'});
     this.timer=setTimeout(()=>{
       this.sync(index);this.setData({phase:direction+'-in'});
       this.timer=setTimeout(()=>this.finish(),180);
     },150);
   },direction==='forward'?140:0);
 },
 finish(){
   clearTimeout(this.timer);
   if(this.target!==undefined)this.sync(this.target);
   this.target=undefined;this.setData({busy:false,phase:''});
 },
 onHide(){if(this.data.busy)this.finish();},
 onUnload(){clearTimeout(this.timer);},
 prev(){if(this.data.index>0)this.move(this.data.index-1,this.data.answers);},
 next(){
   if(this.data.busy||this.data.loadError||this.data.view!=='form')return;
   if(!this.data.selected){this.setData({error:'请选择一个答案'});return;}
   if(this.data.index<questions.length-1)return this.move(this.data.index+1,this.data.answers);
   try{this.openReport(store.save(this.data.answers));}
   catch(error){this.setData({error:error.message});}
 },
 previewReport(){
   if(this.data.busy)return;
   const answers={housing:'yes',family:'yes',allergy:'no',area:'60',children:'no',
     minutes:'120',walk:'90',budget:'1500',travel:'no',backup:'yes',
     preference:'dog',experience:'new',existing:'none'};
   this.openReport({answers,result:M.evaluate(answers)},true);
 },
 openReport(record,preview=false){
   this.setData({record,preview,selectedIndex:0,candidate:record.result.candidates[0]||null,view:'result',error:''});
   if(wx.pageScrollTo)wx.pageScrollTo({scrollTop:0,duration:0});
 },
 selectCandidate(e){
   const selectedIndex=Number(e.currentTarget.dataset.index);
   const candidate=this.data.record.result.candidates[selectedIndex];
   if(candidate)this.setData({candidate,selectedIndex});
 },
 showHistory(){if(this.data.busy)return;try{this.setData({history:store.read().history,view:'history',error:''});}catch(error){this.setData({error:error.message});}},
 showRecord(e){try{const record=store.read().history.find(r=>r.id===e.currentTarget.dataset.id);if(!record)throw new Error('历史结果已不存在');this.openReport(record);}catch(error){this.setData({error:error.message});}},
 back(){this.setData({view:'form',error:''});},
 adjust(){try{store.draft(this.data.record.answers,0,questions[0].id);this.setData({answers:this.data.record.answers,step:0,view:'form',error:''});this.sync(0);}catch(error){this.setData({error:error.message});}},
 remove(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除这份历史结果？',content:'删除后无法恢复，不影响当前草稿。',success:r=>{if(r.confirm){try{store.remove(id);this.showHistory();}catch(error){this.setData({error:error.message});}}}});}
});

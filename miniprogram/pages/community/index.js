const request=require('../../shared/community-client');
const M=require('../../shared/model'),C=require('../../shared/community');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
Page({
 data:{expanded:'',working:false,thread:null,admin:false,mode:'local',busy:false,tabs:[{id:'local',title:'本机'},{id:'feed',title:'社区'},{id:'favorites',title:'云收藏'},{id:'mine',title:'我的投稿'}],shownPosts:[],category:'全部',query:'',categories:['全部',...C.categories],error:''},
 onShow(){return this.reload();},
 onHide(){this.ticket=null;},
 switchMode(e){
   this.setData({mode:e.currentTarget.dataset.mode,category:'全部',query:''});
   return this.reload();
 },
 async reload(){
   const ticket=this.ticket={};
   const mode=this.data.mode;
   this.posts=[];
   this.setData({expanded:'',working:false,thread:null});
   this.setData({admin:false,busy:mode!=='local',error:'',shownPosts:[]});
   if(mode==='local')return this.renderPosts();
   try{
     const result=await request(mode);
     if(ticket!==this.ticket)return;
     if(mode==='mine')this.setData({admin:result.admin===true});
     const labels={pending:'待审核',approved:'已公开',rejected:'未通过',hidden:'已隐藏'};
     this.posts=result.posts.map(p=>({...p,label:labels[p.status]||'不可见'}));
     this.renderPosts();
   }catch(e){if(ticket===this.ticket)this.setData({error:e.message,busy:false});}
 },
 renderPosts(){
   const {mode,category,query}=this.data;
   try{
     const shownPosts=mode==='local'?store.list(category,query):this.posts.filter(p=>
       (category==='全部'||category===p.category)&&(p.title+p.text).toLowerCase().includes(query.trim().toLowerCase()));
     this.setData({shownPosts,busy:false,error:''});
   }catch(e){this.setData({shownPosts:[],busy:false,error:e.message});}
 },
 search(e){this.setData({query:e.detail.value});if(!this.data.busy&&!this.data.error)this.renderPosts();},
 filter(e){this.setData({category:e.currentTarget.dataset.value});if(!this.data.busy&&!this.data.error)this.renderPosts();},
 async expand(e){
   if(this.data.working)return;
   const id=e.currentTarget.dataset.id;
   if(this.data.expanded===id){this.setData({expanded:'',thread:null});return;}
   this.setData({expanded:id,thread:null});
   return this.interact('thread');
 },
 mark(e){
   const action=e.currentTarget.dataset.action;
   const thread=this.data.thread;
   if(!thread||this.data.working)return;
   return this.interact(action,{enabled:!(action==='like'?thread.liked:thread.saved)});
 },
 compose(e){
   if(this.data.working)return;
   const action=e.currentTarget.dataset.action;
   const report=action==='report',id=this.data.expanded;
   wx.showModal({
     editable:true,title:report?'举报这篇经验':'写下评论',
     placeholderText:report?'请说明原因，仅管理员可见':'审核通过后公开，最多 300 字',
     confirmText:report?'提交举报':'提交审核',
     success:r=>{
       if(!r.confirm||this.data.expanded!==id)return;
       const text=(r.content||'').trim();
       if(!text||Array.from(text).length>300)return wx.showToast({title:'请填写 1 至 300 字',icon:'none'});
       if(!this.draft||this.draft.id!==id||this.draft.text!==text||this.draft.action!==action)
         this.draft={id,text,action,requestId:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
       return this.interact(action,{text,requestId:this.draft.requestId});
     }
   });
 },
 async interact(action,params={}){
   const id=this.data.expanded,ticket=this.ticket;
   if(!id||this.data.working)return;
   this.setData({working:true});
   try{
     if(action!=='thread'){
       await request(action,{id,...params});
       if(this.ticket!==ticket)return;
       if(action==='comment'||action==='report'){
         this.draft=null;
         wx.showToast({title:action==='comment'?'评论已提交审核':'举报已提交',icon:'none'});
         return;
       }
       if(action==='favorite'&&!params.enabled&&this.data.mode==='favorites')return this.reload();
     }
     const thread=await request('thread',{id});
     if(this.ticket===ticket)this.setData({thread});
   }catch(error){
     if(this.ticket===ticket){
       if(!this.data.thread)this.setData({expanded:''});
       wx.showToast({title:error.message,icon:'none'});
     }
   }finally{if(this.ticket===ticket)this.setData({working:false});}
 },
 review(){
   if(this.data.admin&&this.data.mode==='mine')wx.navigateTo({url:'/pages/community-review/index'});
 },
 publish(){
   const cloud=this.data.mode!=='local';
   wx.navigateTo({url:'/pages/community-edit/index'+(cloud?'?cloud=1':''),
     events:{submitted:()=>this.setData({mode:'mine',category:'全部',query:''})}});
 },
 withdraw(e){
   const id=e.currentTarget.dataset.id;
   wx.showModal({title:'删除这篇投稿？',content:'删除后将从我的投稿和公共列表移除，无法恢复。',success:async r=>{
     if(!r.confirm)return;
     try{await request('remove',{id});this.reload();}
     catch(error){wx.showToast({title:error.message,icon:'none'});}
   }});
 },
 edit(e){wx.navigateTo({url:'/pages/community-edit/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});},
 view(e){try{const p=store.list().find(p=>p.id===e.currentTarget.dataset.id);if(!p)throw new Error('内容已不存在');wx.showModal({title:p.title,content:(p.commercial==='yes'?'商业合作':'非商业合作')+' · '+(p.own?'仅本机可见':'模拟内容')+(p.usageDays?' · 使用'+p.usageDays+'天':'')+'\n'+p.text,confirmText:p.favorite?'取消收藏':'收藏经验',success:r=>{if(r.confirm){try{store.toggleFavorite(p.id);this.onShow();}catch(error){wx.showToast({title:error.message,icon:'none'});}}}});}catch(error){wx.showToast({title:error.message,icon:'none'});}},
 remove(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除这篇本地经验？',content:'删除后无法恢复，同时移除对应收藏。',success:r=>{if(r.confirm){try{store.remove(id);this.onShow();}catch(error){wx.showToast({title:error.message,icon:'none'});}}}});}
});

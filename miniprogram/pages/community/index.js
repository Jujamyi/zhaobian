const request=require('../../shared/community-client');
const M=require('../../shared/model'),C=require('../../shared/community');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
Page({
 data:{admin:false,mode:'local',busy:false,tabs:[{id:'local',title:'本机'},{id:'feed',title:'社区'},{id:'mine',title:'我的投稿'}],shownPosts:[],category:'全部',query:'',categories:['全部',...C.categories],error:''},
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

const request=require('../../shared/community-client');
const M=require('../../shared/model'),C=require('../../shared/community');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
Page({
 data:{mode:'',post:null,thread:null,expanded:'',working:false,error:'',loading:true},
 onLoad({mode,id,writer}){
   this.id=id;this.writer=writer;this.messageId=mode==='message'?id:'';
   this.setData({mode});
 },
 onShow(){return this.reload();},
 onUnload(){this.ticket=null;},
 async reload(){
   const ticket=this.ticket={};
   const mode=this.data.mode;
   this.setData({loading:true,error:'',thread:null,working:false,post:null});
   try{
     if(!['local','feed','mine','favorites','author','message'].includes(mode))throw Error('请从社区进入');
     const author=mode==='author'?await request('author',{id:this.writer}):null;
     const message=this.messageId?await request('messagePost',{id:this.messageId}):null;
     const posts=message?message.posts:author?author.posts:mode==='local'?store.list():(await request(mode)).posts;
     if(ticket!==this.ticket)return;
     const post=message?posts[0]:posts.find(p=>p.id===this.id);
     if(!post)throw Error('列表已更新，请返回社区查看');
     if(message)this.id=post.id;
     if(author)post.writer=author.profile;
     const art=post.art==='cat'||(!post.art&&post.category==='用品实测')?'cat':'dog';
     const label={pending:'待审核',approved:'已公开',rejected:'未通过',hidden:'已下架'}[post.status];
     this.setData({post:{...post,art,author:post.writer?post.writer.name:post.own?'我':post.author||'爪边用户',label:label||(post.own?'仅本机可见':'示例')},expanded:post.id,loading:false});
     if(mode!=='local'&&post.status==='approved')await this.interact('thread');
   }catch(error){if(ticket===this.ticket)this.setData({error:error.message,loading:false});}
 },
 openAuthor(){
   if(!this.data.post.writer)return;
   if(this.data.mode==='author')return wx.navigateBack();
   wx.navigateTo({url:'/pages/community-author/index?id='+this.data.post.writer.id});
 },
 favorite(){
   try{store.toggleFavorite(this.id);this.reload();}
   catch(error){wx.showToast({title:error.message,icon:'none'});}
 },
 edit(){wx.navigateTo({url:'/pages/community-edit/index?id='+encodeURIComponent(this.id)});},
 remove(){
   if(this.data.working||!this.data.post.own)return;
   wx.showModal({title:'删除这篇经验？',content:'删除后无法恢复。',success:async r=>{
     if(!r.confirm||this.data.working)return;
     this.setData({working:true});
     try{
       if(this.data.mode==='local')store.remove(this.id);
       else await request('remove',{id:this.id});
       wx.navigateBack();
     }catch(error){this.setData({working:false,error:error.message});}
   }});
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

     }
     const thread=await request('thread',{id});
     if(this.ticket===ticket)this.setData({thread,error:''});
   }catch(error){
     if(this.ticket===ticket){
       this.setData({error:error.message});
       wx.showToast({title:error.message,icon:'none'});
     }
   }finally{if(this.ticket===ticket)this.setData({working:false});}
 }
});

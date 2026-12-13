const request=require('../../shared/community-client');
const M=require('../../shared/model'),C=require('../../shared/community');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
Page({
 data:{unread:0,columns:[0,1],admin:false,mode:'local',busy:false,tabs:[{id:'local',title:'本机'},{id:'feed',title:'社区'},{id:'favorites',title:'云收藏'},{id:'mine',title:'我的投稿'}],shownPosts:[],category:'全部',query:'',categories:['全部',...C.categories],error:''},
 onShow(){return this.reload();},
 openInbox(){
   this.cloudSeen=true;
   wx.navigateTo({url:'/pages/community-inbox/index'});
 },
 async refreshBadge(ticket){
   try{
     const {unread}=await request('unread');
     if(this.ticket===ticket)this.setData({unread});
   }catch(error){if(this.ticket===ticket)this.setData({unread:0});}
 },
 onHide(){this.ticket=null;},
 switchMode(e){
   this.setData({mode:e.currentTarget.dataset.mode,category:'全部',query:''});
   return this.reload();
 },
 async reload(){
   const ticket=this.ticket={};
   const mode=this.data.mode;
   if(mode!=='local')this.cloudSeen=true;
   if(this.cloudSeen||wx.getStorageSync('zhaobian.preferCloud')===true)this.refreshBadge(ticket);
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
     const heights=[0,0];
     const cards=shownPosts.map((p,i)=>{
       const column=heights[0]<=heights[1]?0:1;
       const height=[362,278,302,386][i%4];
       const length=Array.from(p.title).length;
       const balance=length>=10&&length<=14&&/^[一-龥，。！？、]+$/.test(p.title);
       heights[column]+=height+175+(length>=10?42:0)+(p.commercial==='yes'||mode==='mine'?40:0);
       const art=p.art==='cat'||(!p.art&&p.category==='用品实测')?'cat':'dog';
       const split=Math.ceil(length/2);
       const caption=balance?p.title.slice(0,split)+'\n'+p.title.slice(split):p.title;
       return {...p,column,height,caption,art,photoCount:p.photo?1+(p.extraPhotos||[]).length:0,author:p.writer?p.writer.name:p.own?'我':p.author||'爪边用户'};
     });
     this.setData({shownPosts:cards,busy:false,error:''});
   }catch(e){this.setData({shownPosts:[],busy:false,error:e.message});}
 },
 search(e){this.setData({query:e.detail.value});if(!this.data.busy&&!this.data.error)this.renderPosts();},
 filter(e){this.setData({category:e.currentTarget.dataset.value});if(!this.data.busy&&!this.data.error)this.renderPosts();},
 view(e){
   const id=e.currentTarget.dataset.id;
   if(!this.data.shownPosts.some(p=>p.id===id))return;
   wx.navigateTo({url:'/pages/community-detail/index?mode='+this.data.mode+'&id='+encodeURIComponent(id)});
 },
 author(e){
   const id=e.currentTarget.dataset.writer;
   wx.navigateTo({url:'/pages/community-author/index'+(id?'?id='+encodeURIComponent(id):'')});
 },
 review(){
   if(this.data.admin&&this.data.mode==='mine')wx.navigateTo({url:'/pages/community-review/index'});
 },
 publish(){
   const cloud=this.data.mode!=='local';
   wx.navigateTo({url:'/pages/community-edit/index'+(cloud?'?cloud=1':''),
     events:{submitted:()=>this.setData({mode:'mine',category:'全部',query:''})}});
 }
});

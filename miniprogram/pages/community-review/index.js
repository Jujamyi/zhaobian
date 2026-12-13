const request=require('../../shared/community-client');
const labels={pending:'待审核',approved:'已公开',rejected:'已驳回',hidden:'已下架'};
const actions={approved:'通过',rejected:'驳回',hidden:'下架',dismissed:'忽略'};
Page({
  data:{scope:'post',tabs:Object.keys(labels).map(id=>({id,title:labels[id]})),status:'pending',
    posts:[],busy:false,offset:0,more:false,error:''},
  onShow(){this.active=true;return this.load();},
  onHide(){this.active=false;this.ticket=null;this.setData({posts:[],busy:false});},
  onUnload(){this.active=false;this.ticket=null;},
  async load(){
    const ticket=this.ticket={};
    const {status,offset,scope}=this.data;
    this.loadedPhotos=new Map();
    this.setData({busy:true,error:'',posts:[],more:false});
    try{
      const {posts,more}=await request(scope==='post'?'reviewList':scope==='profile'?'profileQueue':'queue',{scope,status,offset});
      if(ticket!==this.ticket)return;
      if(!posts.length&&offset){
        this.setData({offset:0});
        return this.load();
      }
      this.setData({posts,more,busy:false});
    }catch(error){
      if(ticket===this.ticket)this.setData({busy:false,error:error.message});
    }
  },
  switchScope(e){
    if(this.data.busy)return;
    this.setData({scope:e.currentTarget.dataset.scope,status:'pending',offset:0});
    return this.load();
  },
  select(e){
    if(this.data.busy)return;
    this.setData({status:e.currentTarget.dataset.id,offset:0});
    return this.load();
  },
  turn(e){
    if(this.data.busy)return;
    this.setData({offset:Math.max(0,this.data.offset+Number(e.currentTarget.dataset.step))});
    return this.load();
  },
  photoLoaded(e){
    const index=this.data.posts.findIndex(p=>p.id===e.currentTarget.dataset.id);
    if(index<0)return;
    const post=this.data.posts[index];
    const seen=this.loadedPhotos.get(post.id)||new Set();
    seen.add(Number(e.currentTarget.dataset.index));
    this.loadedPhotos.set(post.id,seen);
    if(seen.size===1+(post.extraPhotos||[]).length)this.setData({['posts['+index+'].photoReady']:true});
  },
  photoError(e){
    const index=this.data.posts.findIndex(p=>p.id===e.currentTarget.dataset.id);
    if(index>=0)this.setData({['posts['+index+'].photoFailed']:true});
  },
  decide(e){
    if(this.data.busy)return;
    const {id,decision}=e.currentTarget.dataset;
    const post=this.data.posts.find(p=>p.id===id);
    if(!post||!actions[decision])return;
    const approve=decision==='approved',scope=this.data.scope;
    const target=scope==='profile'?'公开资料':scope==='post'?'投稿':scope==='comment'?'评论':decision==='hidden'?'被举报的原帖':'举报';
    if(approve&&post.photo&&(!post.photoReady||post.photoFailed))return;
    this.setData({busy:true});
    wx.showModal({
      title:actions[decision]+target+'？',
      content:approve?(scope==='profile'?'该昵称与头像将公开展示。':scope==='comment'?'这条评论将公开展示。':'《'+post.title+'》的文字及配图将公开展示。'):'',
      editable:!approve,placeholderText:decision==='hidden'?'给原作者的原因，勿含举报人信息':'填写处理原因（最多 120 字）',
      confirmText:approve?'确认公开':actions[decision],
      fail:()=>this.setData({busy:false}),
      success:async result=>{
        if(!this.active)return;
        if(!result.confirm){this.setData({busy:false});return;}
        const reason=(result.content||'').trim();
        if(!approve&&(!reason||Array.from(reason).length>120)){
          this.setData({busy:false});
          wx.showToast({title:'请填写 1 至 120 字原因',icon:'none'});return;
        }
        try{
          if(scope==='post')await request('moderate',{id,createdAt:post.createdAt,decision,reason,photoCount:post.photo?1+(post.extraPhotos||[]).length:0});
          else if(scope==='profile')await request('profileReview',{id,version:post.version,decision,reason});
          else await request('resolve',{scope,id,decision,reason});
          if(!this.active)return;
          wx.showToast({title:'已'+actions[decision]});
          return this.load();
        }catch(error){
          if(this.active)this.setData({busy:false,posts:[],error:error.message});
        }
      }
    });
  }
});

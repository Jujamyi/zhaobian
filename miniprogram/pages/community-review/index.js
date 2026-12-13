const request=require('../../shared/community-client');
const labels={pending:'待审核',approved:'已公开',rejected:'已驳回',hidden:'已下架'};
const actions={approved:'通过',rejected:'驳回',hidden:'下架'};
Page({
  data:{tabs:Object.keys(labels).map(id=>({id,title:labels[id]})),status:'pending',
    posts:[],busy:false,offset:0,more:false,error:''},
  onShow(){this.active=true;return this.load();},
  onHide(){this.active=false;this.ticket=null;this.setData({posts:[],busy:false});},
  onUnload(){this.active=false;this.ticket=null;},
  async load(){
    const ticket=this.ticket={};
    const {status,offset}=this.data;
    this.setData({busy:true,error:'',posts:[],more:false});
    try{
      const {posts,more}=await request('reviewList',{status,offset});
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
    if(index>=0)this.setData({['posts['+index+'].photoReady']:true});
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
    const approve=decision==='approved';
    if(approve&&post.photo&&!post.photoReady)return;
    this.setData({busy:true});
    wx.showModal({
      title:actions[decision]+'这篇投稿？',
      content:approve?'《'+post.title+'》的文字及配图将公开展示。':'',
      editable:!approve,placeholderText:'填写给作者的原因（最多 120 字）',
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
          await request('moderate',{id,createdAt:post.createdAt,decision,reason});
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

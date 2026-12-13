const request=require('../../shared/community-client');
const {choosePhoto,preparePhoto,clearPhoto}=require('../../shared/portrait').methods;
const statusText={private:'尚未公开',pending:'资料审核中',approved:'已公开',rejected:'审核未通过'};
Page({
  choosePhoto,preparePhoto,clearPhoto,
  data:{profile:null,own:false,manage:false,editing:false,busy:false,loading:true,posts:[],people:[],
    avatar:'',name:'',error:'',notice:'',following:false,fans:0},
  onLoad(options){this.id=options.id||'';this.alive=true;this.setData({manage:!this.id});},
  onShow(){if(!this.data.editing&&!this.data.busy)return this.load();},
  onUnload(){this.alive=false;this.ticket=null;},
  async load(){
    const ticket=this.ticket={};
    this.setData({loading:true,error:'',profile:null,posts:[],people:[],fans:0});
    try{
      const me=this.id?null:await request('myProfile');
      const id=this.id||(me.profile&&me.profile.id);
      const [home,list]=await Promise.all([
        id?request('author',{id}):null,
        me?request('following'):null
      ]);
      if(ticket!==this.ticket)return;
      this.me=me;
      this.setData({loading:false,own:!this.id||home.own,profile:home?home.profile:null,
        posts:home?home.posts.map(p=>({id:p.id,title:p.title,date:p.date,category:p.category})):[],
        fans:home?home.fans:0,following:home?home.following:false,people:list?list.people:[],
        status:me?me.status:'',statusText:me?statusText[me.status]:'',reason:me?me.reason:'',
        pendingName:me?me.pendingName:''});
    }catch(error){if(ticket===this.ticket)this.setData({loading:false,error:error.message});}
  },
  edit(){
    if(this.data.busy||!this.me)return;
    const pending=this.me.status==='pending';
    const current=this.me.profile||{};
    this.setData({editing:true,name:pending?this.me.pendingName:current.name||'',
      avatar:pending?this.me.pendingAvatar:current.avatar||'',error:'',notice:''});
  },
  cancel(){if(!this.data.busy)this.setData({editing:false,error:'',name:'',avatar:''});},
  nameInput(e){this.setData({name:e.detail.value});},
  save(){
    if(this.data.busy||!this.me)return;
    const name=this.data.name.trim(),avatar=this.data.avatar;
    if(!name||Array.from(name).length>16)return this.setData({error:'请填写 1 至 16 个字的昵称'});
    if(avatar.length>16384)return this.setData({error:'头像过大，请换一张照片'});
    wx.showModal({title:'提交公开资料审核？',content:'审核通过后，昵称和头像会显示在社区主页和署名帖中。请勿填写私人信息。',
      confirmText:'提交审核',success:r=>{if(r.confirm)this.change('saveProfile',{version:this.me.version,name,avatar},'资料已提交审核');}});
  },
  hide(){
    if(this.data.busy||!this.me)return;
    wx.showModal({title:'关闭公开主页？',content:'将撤回待审资料并取消原有署名。原帖保留，原有粉丝关系无法恢复。',
      confirmText:'关闭主页',success:r=>{if(r.confirm)this.change('hideProfile',{version:this.me.version},'已关闭公开主页');}});
  },
  follow(){
    if(this.data.own||!this.id||this.data.busy)return;
    return this.change('follow',{id:this.id,enabled:!this.data.following},this.data.following?'已取消关注':'已关注');
  },
  async change(action,data,notice){
    if(!this.alive||this.data.busy)return;
    this.setData({busy:true,error:'',notice:''});
    try{
      await request(action,data);
      if(!this.alive)return;
      this.setData({editing:false,name:'',avatar:'',notice});
      await this.load();
    }catch(error){if(this.alive)this.setData({error:error.message});}
    finally{if(this.alive)this.setData({busy:false});}
  },
  openAuthor(e){wx.navigateTo({url:'/pages/community-author/index?id='+e.currentTarget.dataset.id});},
  openPost(e){wx.navigateTo({url:'/pages/community-detail/index?mode=author&writer='+this.data.profile.id+'&id='+e.currentTarget.dataset.id});}
});

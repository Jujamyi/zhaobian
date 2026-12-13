const request=require('../../shared/community-client');
const labels={like:'赞',comment:'评',follow:'关',review:'审'};
function stamp(iso){
  const d=new Date(iso);
  const pad=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'/'+pad(d.getMonth()+1)+'/'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());
}
Page({
  data:{messages:[],unread:0,offset:0,more:false,busy:false,error:''},
  onShow(){this.active=true;return this.load(this.data.offset);},
  onHide(){this.active=false;this.ticket=null;this.setData({busy:false});},
  onUnload(){this.active=false;this.ticket=null;},
  async onPullDownRefresh(){
    try{if(!this.data.busy)await this.load(0);}finally{wx.stopPullDownRefresh();}
  },
  retry(){return this.load(0);},
  turn(e){
    if(!this.data.busy)return this.load(Math.max(0,this.data.offset+Number(e.currentTarget.dataset.step)));
  },
  async load(offset){
    const ticket=this.ticket={};
    this.setData({busy:true,error:''});
    try{
      const result=await request('inbox',{offset});
      if(this.ticket!==ticket)return;
      if(offset&&!result.messages.length)return this.load(0);
      const messages=result.messages.map(m=>({...m,label:labels[m.type],time:stamp(m.createdAt)}));
      this.setData({messages,unread:result.unread,offset,more:result.more,busy:false});
    }catch(error){
      if(this.ticket===ticket)this.setData({messages:[],unread:0,error:error.message,busy:false,more:false,offset:0});
    }
  },
  async read(e){
    const id=e.currentTarget.dataset.id;
    const item=this.data.messages.find(m=>m.id===id);
    if(!item||this.data.busy)return;
    if(!item.read&&!await this.mark(id))return;
    if(!this.active)return;
    if(item.target==='post')wx.navigateTo({url:'/pages/community-detail/index?mode=message&id='+encodeURIComponent(id)});
    if(item.target==='profile')wx.navigateTo({url:'/pages/community-author/index'});
  },
  readAll(){if(this.data.unread&&!this.data.busy)return this.mark();},
  async mark(id){
    const ticket=this.ticket;
    this.setData({busy:true});
    try{
      const {unread}=id?await request('readMessage',{id}):await request('readAll');
      if(this.ticket!==ticket)return false;
      const messages=this.data.messages.map(m=>!id||m.id===id?{...m,read:true}:m);
      this.setData({unread,messages});
      return true;
    }catch(error){
      if(this.ticket===ticket)wx.showToast({title:error.message,icon:'none'});
      return false;
    }finally{if(this.ticket===ticket)this.setData({busy:false});}
  }
});

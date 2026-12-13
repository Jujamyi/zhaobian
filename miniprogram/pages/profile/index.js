const local=require('../../shared/page')(4);
const cloud=require('../../shared/account')(wx);
const portrait=require('../../shared/portrait');
const page={
  ...local,...cloud,
  data:{...local.data,...cloud.data,unified:true,cloudMode:false},
  onLoad(){
    this.alive=true;
    if(wx.getStorageSync('zhaobian.preferCloud')===true)this.switchCloud();
  },
  onShow(){
    if(this.data.cloudMode){
      if(this.data.loaded&&!this.data.editor&&!this.data.personEditor&&!this.data.busy)this.refresh();
      return;
    }
    local.onShow.call(this);
    this.setData({pets:this.data.pets.map(p=>portrait.describe(p)),petCount:this.data.pets.length});
  },
  async switchCloud(){
    if(this.data.busy||this.data.cloudMode)return;
    this.setData({cloudMode:true,pets:[],petCount:0,petsError:''});
    await this.login();
  },
  async login(){
    await cloud.login.call(this);
    if(this.alive&&this.data.loaded)wx.setStorageSync('zhaobian.preferCloud',true);
  },
  switchLocal(){
    if(this.data.busy||!this.data.cloudMode)return;
    cloud.localMode.call(this);
    wx.removeStorageSync('zhaobian.preferCloud');
    this.setData({cloudMode:false,notice:''});this.onShow();
  },
  managePet(e){require('../../shared/archive-menu')(this,e,this.data.cloudMode,wx);},
  memorial(e){return (this.data.cloudMode?cloud.memorial:local.memorialPage).call(this,e);},
  growth(e){return (this.data.cloudMode?cloud.growth:local.growth).call(this,e);}
};
Page(page);

const C=require('../../shared/community'),M=require('../../shared/model');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
Page({
 data:{title:'',text:'',categoryIndex:0,categories:C.categories,commercialIndex:0,commercials:['请选择','无商业合作','有商业合作'],usageDays:'',error:'',busy:false,loadError:false},
 onLoad(options){this.postId=options.id||null;if(this.postId){try{const p=store.list().find(p=>p.id===this.postId&&p.own);if(!p)throw new Error('只能编辑本机发布的经验');this.setData({...p,categoryIndex:C.categories.indexOf(p.category),commercialIndex:p.commercial==='yes'?2:1,usageDays:p.usageDays??''});}catch(error){this.setData({error:error.message,loadError:true});}}},
 field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
 save(){if(this.data.busy||this.data.loadError)return;this.setData({busy:true,error:''});try{store.save({title:this.data.title,text:this.data.text,category:C.categories[Number(this.data.categoryIndex)],commercial:['','no','yes'][Number(this.data.commercialIndex)],usageDays:this.data.usageDays},this.postId);wx.navigateBack();}catch(error){this.setData({busy:false,error:error.message});}}
});

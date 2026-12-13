const C=require('../../shared/community'),M=require('../../shared/model');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
const request=require('../../shared/community-client');
const {choosePhoto,preparePhoto}=require('../../shared/portrait').methods;
Page({
 choosePhoto,preparePhoto,
 removePhoto(){if(!this.data.busy)this.setData({photo:''});},
 onUnload(){this.alive=false;},
 data:{journal:true,cloud:false,photo:'',title:'',text:'',categoryIndex:0,categories:C.categories,commercialIndex:0,commercials:['请选择','无商业合作','有商业合作'],usageDays:'',error:'',busy:false,loadError:false},
 onLoad(options){
   if(options.cloud==='1'){
     this.setData({cloud:true});
     this.requestId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
     return;
   }
   this.postId=options.id||null;if(this.postId){try{const p=store.list().find(p=>p.id===this.postId&&p.own);if(!p)throw new Error('只能编辑本机发布的经验');this.setData({...p,categoryIndex:C.categories.indexOf(p.category),commercialIndex:p.commercial==='yes'?2:1,usageDays:p.usageDays??''});}catch(error){this.setData({error:error.message,loadError:true});}}},
 field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
 save(){
   if(this.data.busy||this.data.loadError)return;
   const d=this.data;
   let input;
   try{
     input=C.validate({title:d.title,text:d.text,category:C.categories[Number(d.categoryIndex)],
       commercial:['','no','yes'][Number(d.commercialIndex)],usageDays:d.usageDays});
   }catch(error){this.setData({error:error.message});return;}
   if(!d.cloud){
     try{store.save(input,this.postId);this.setData({busy:true});wx.navigateBack();}
     catch(error){this.setData({error:error.message});}
     return;
   }
   this.setData({busy:true,error:''});
   wx.showModal({title:'提交社区审核？',content:'文字和所选照片会上传云端，审核通过后所有社区用户都能看到。请确认没有私人信息。',confirmText:'提交审核',
     fail:()=>this.setData({busy:false}),
     success:async r=>{
       if(!r.confirm){this.setData({busy:false});return;}
       try{
         await request('submit',{input:{...input,photo:d.photo},requestId:this.requestId});
         if(this.alive===false)return;
         this.getOpenerEventChannel().emit('submitted');
         wx.navigateBack();
       }catch(error){if(this.alive!==false)this.setData({busy:false,error:error.message});}
     }});
 }
});

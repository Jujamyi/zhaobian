const C=require('../../shared/community'),M=require('../../shared/model');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
const request=require('../../shared/community-client');
const {thumbnail}=require('../../shared/portrait');
const empty=()=>({title:'',text:'',categoryIndex:0,commercialIndex:0,usageDays:'',photos:[]});
const requestId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function layout(photos){
  return {photos,photoCount:photos.length,slots:photos.map((_,position)=>({
    position,cover:position===0,canMove:position>1
  }))};
}
Page({
 data:{...empty(),...layout([]),cloud:false,categories:C.categories,commercials:['请选择','无商业合作','有商业合作'],
   writer:null,signed:false,preview:null,draftStatus:'',error:'',busy:false,loadError:false},
 onLoad(options){
   const cloud=options.cloud==='1';
   this.postId=cloud?null:options.id||null;
   this.key='zhaobian.draft.v1.'+(cloud?'cloud':this.postId?'edit.'+this.postId:'local');
   this.requestId=requestId();
   this.setData({cloud});
   this.initial=empty();
   try{
     if(this.postId){
       const p=store.list().find(p=>p.id===this.postId&&p.own);
       if(!p)throw Error('只能编辑本机发布的经验');
       this.initial={title:p.title,text:p.text,categoryIndex:C.categories.indexOf(p.category),
         commercialIndex:p.commercial==='yes'?2:1,usageDays:p.usageDays??'',photos:p.photo?[p.photo,...p.extraPhotos||[]]:[]};
       this.setData({...this.initial,...layout(this.initial.photos)});
     }
     const draft=wx.getStorageSync(this.key);
     if(!draft)return;
     const {title,text,categoryIndex,commercialIndex,usageDays,photos,token}=draft;
     if(!Array.isArray(photos)||photos.length>3||typeof title!=='string'||typeof text!=='string'||typeof token!=='string')
       throw Error('本机草稿格式异常，未覆盖原内容');
     this.requestId=token;
     this.setData({title,text,categoryIndex,commercialIndex,usageDays,...layout(photos),draftStatus:'已恢复本机草稿'});
   }catch(error){this.setData({error:error.message,loadError:true});}
 },
 async onShow(){
   if(!this.data.cloud||this.checkedWriter)return;
   this.checkedWriter=true;
   try{
     const {profile}=await request('myProfile');
     if(this.alive!==false)this.setData({writer:profile});
   }catch(e){if(this.alive!==false)this.setData({writerError:true});}
 },
 sign(e){if(!this.data.busy&&this.data.writer)this.setData({signed:e.detail.value});},
 onHide(){this.flush();},
 onUnload(){this.alive=false;this.flush();},
 update(patch){
   this.setData({...patch,...(patch.photos?layout(patch.photos):{}),error:'',draftStatus:'正在保存…'});
   this.dirty=true;
   clearTimeout(this.timer);
   this.timer=setTimeout(()=>this.flush(),400);
 },
 flush(){
   clearTimeout(this.timer);
   if(!this.dirty||this.saved||this.data.loadError)return;
   const {title,text,categoryIndex,commercialIndex,usageDays,photos}=this.data;
   try{
     wx.setStorageSync(this.key,{title,text,categoryIndex,commercialIndex,usageDays,photos,token:this.requestId});
     this.dirty=false;
     if(this.alive!==false)this.setData({draftStatus:'草稿已存本机'});
   }catch(e){if(this.alive!==false)this.setData({draftStatus:'草稿保存失败，请检查本机空间'});}
 },
 discard(){
   if(this.data.busy)return;
   wx.showModal({title:'放弃本次草稿？',content:'已发布的内容不会改变。',success:r=>{
     if(!r.confirm)return;
     try{
       wx.removeStorageSync(this.key);
       this.dirty=false;
       this.requestId=requestId();
       this.setData({...this.initial,...layout(this.initial.photos),signed:false,draftStatus:'',error:'',preview:null});
     }catch(e){this.setData({error:'草稿清除失败，请重试'});}
   }});
 },
 select(e){
   if(!this.data.busy)this.update({[e.currentTarget.dataset.field]:Number(e.currentTarget.dataset.index)});
 },
 field(e){
   if(!this.data.busy)this.update({[e.currentTarget.dataset.field]:e.detail.value});
 },
 choosePhoto(){
   const count=3-this.data.photos.length;
   if(this.data.busy||count<=0)return;
   this.setData({busy:true,error:''});
   const fail=e=>this.setData({busy:false,error:/cancel/i.test(e.errMsg||'')?'':'无法选择照片，请检查权限'});
   try{
     wx.chooseMedia({count,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed'],fail,
       success:async r=>{
         try{
           const photos=this.data.photos.slice();
           for(const file of r.tempFiles.slice(0,count)){
             photos.push(await thumbnail(this,file.tempFilePath,true,480,21844));
           }
           if(this.alive!==false)this.update({photos});
         }catch(error){if(this.alive!==false)this.setData({error:error.message});}
         finally{if(this.alive!==false)this.setData({busy:false});}
       }});
   }catch(error){fail(error);}
 },
 changePhoto(e){
   if(this.data.busy)return;
   const {index,action}=e.currentTarget.dataset;
   const photos=this.data.photos.slice(),i=Number(index);
   if(!photos[i])return;
   if(action==='remove')photos.splice(i,1);
   else if(action==='left'&&i>0)[photos[i-1],photos[i]]=[photos[i],photos[i-1]];
   else if(action==='cover')photos.unshift(photos.splice(i,1)[0]);
   else return;
   this.update({photos});
 },
 fields(){
   const d=this.data;
   return C.validate({title:d.title,text:d.text,category:C.categories[Number(d.categoryIndex)],
     commercial:['','no','yes'][Number(d.commercialIndex)],usageDays:d.usageDays,
     photo:d.photos[0]||'',extraPhotos:d.photos.slice(1)});
 },
 previewPost(){
   if(this.data.busy||this.data.loadError)return;
   try{
     const {title,text,category,commercial,usageDays}=this.fields();
     this.flush();
     this.setData({preview:{title,text,category,commercial,usageDays},error:''});
     wx.pageScrollTo({scrollTop:0,duration:0});
   }catch(error){this.setData({error:error.message});}
 },
 resume(){this.setData({preview:null,error:''});wx.pageScrollTo({scrollTop:0,duration:0});},
 finish(){
   this.saved=true;this.dirty=false;clearTimeout(this.timer);
   try{wx.removeStorageSync(this.key);}catch(e){wx.showToast({title:'已保存，草稿未清除',icon:'none'});}
   if(this.alive===false)return;
   if(this.data.cloud)this.getOpenerEventChannel().emit('submitted');
   wx.navigateBack();
 },
 save(){
   if(this.data.busy||this.data.loadError)return;
   let input;
   try{input=this.fields();}catch(error){this.setData({error:error.message});return;}
   this.flush();
   this.setData({busy:true,error:''});
   if(!this.data.cloud){
     try{store.save(input,this.postId);this.finish();}
     catch(error){this.setData({busy:false,error:error.message});}
     return;
   }
   const byline=this.data.signed&&this.data.writer?this.data.writer.id:'';
   const attribution=byline?'使用「'+this.data.writer.name+'」署名并关联公开主页。':'本篇匿名发布。';
   wx.showModal({title:'提交社区审核？',content:attribution+'审核通过后文字和照片将公开，请确认没有私人信息。',confirmText:'提交审核',
     fail:()=>this.setData({busy:false}),
     success:async r=>{
       if(!r.confirm){this.setData({busy:false});return;}
       try{
         await request('submit',{input,requestId:this.requestId,byline});
         this.finish();
       }catch(error){if(this.alive!==false)this.setData({busy:false,error:error.message});}
     }});
 }
});

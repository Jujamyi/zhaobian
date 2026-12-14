const D=require('../../shared/directory'),MapData=require('../../shared/map-data');
const favorites=D.createFavorites({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
const nearby=require('../../shared/nearby');
const env=require('../../shared/cloud-config').envId;
const autoKey='zhaobian.nearby.auto.v1';
Page({
 enterLive(){
   let auto=false;
   try{auto=wx.getStorageSync(autoKey)===true;}catch{}
   if(auto){
     this.setData({auto:true});
     this.locate();
   }
 },
 onUnload(){this.task=null;},
 toggleAuto(e){
   const auto=e.detail.value;
   try{wx.setStorageSync(autoKey,auto);}catch{
     this.setData({auto:this.data.auto,notice:'无法保存偏好，请检查本机存储。'});
     return;
   }
   this.task=null;
   this.setData({auto,busy:false,notice:''});
   if(!auto)return;
   if(!this.data.origin)return this.locate();
   return this.refreshPlaces();
 },
 refreshPlaces(){
   return this.searchPlaces({currentTarget:{dataset:{term:this.data.term.trim()||this.data.terms[0]}}});
 },
 switchMode(e){
   const demo=e.currentTarget.dataset.mode==='demo';
   if(demo===this.data.demo)return;
   this.task=null;
   this.setData({demo,busy:false,notice:'',denied:false,origin:null,originLabel:'',...nearby.model(null,[])});
   if(!demo)return this.enterLive();
   this.onShow();
 },
 input(e){this.setData({term:e.detail.value});},
 setRadius(e){
   const range=Number(e.currentTarget.dataset.value);
   if(this.data.busy||range===this.data.range)return;
   this.setData({range});
   if(this.data.auto&&this.data.origin)return this.refreshPlaces();
 },
 locateForSearch(){
   if(this.data.auto)return this.locate();
   this.setData({notice:'请先定位或选择搜索中心，也可以直接用微信地图搜店。'});
 },
 locate(){
   if(this.data.demo||this.data.busy)return;
   const task=this.task={};
   this.setData({busy:true,notice:'',denied:false});
   const fail=err=>{
     if(task!==this.task)return;
     const denied=/auth deny|auth denied|permission denied/i.test(err.errMsg||'');
     this.setData({busy:false,denied,notice:denied?'未授权定位，可改用地图选点。':'定位不可用，请检查位置服务或改用地图选点。'});
   };
   try{wx.getLocation({type:'gcj02',success:p=>{
     if(task!==this.task)return;
     if(!nearby.valid(p))return fail({});
     this.setCenter(p,'当前位置');
   },fail});}catch(e){fail(e);}
 },
 settings(){
   const task=this.task={};
   wx.openSetting({success:r=>{if(this.task===task&&r.authSetting['scope.userLocation'])this.locate();}});
 },
 setCenter(p,label){
   const origin=nearby.point(p);
   const manual=this.data.rows.filter(row=>row.manual);
   this.setData({origin,originLabel:label,notice:'',busy:false,denied:false,...nearby.model(origin,manual)});
   if(this.data.auto)return this.refreshPlaces();
 },
 choose(e){
   if(this.data.demo||this.data.busy)return;
   const start=e.currentTarget.dataset.start==='yes';
   const task=this.task={};
   this.setData({busy:true,notice:''});
   const fail=err=>{
     if(this.task===task)this.setData({busy:false,notice:/cancel/i.test(err.errMsg||'')?'':'无法打开选点，请检查微信位置接口和隐私授权。'});
   };
   try{wx.chooseLocation({...this.data.origin,success:p=>{
     if(this.task!==task)return;
     if(!nearby.valid(p))return fail({});
     if(start)return this.setCenter(p,p.name||p.address||'自选位置');
     const selected={...nearby.point(p),name:p.name||'所选地点',address:p.address||'',manual:true};
     const rows=this.data.rows.filter(row=>row.latitude!==p.latitude||row.longitude!==p.longitude);
     this.setData({busy:false,...nearby.model(this.data.origin,[selected,...rows.filter(r=>r.manual).slice(0,19),...rows.filter(r=>!r.manual)])});
   },fail});}catch(error){fail(error);}
 },
 async searchPlaces(e){
   if(this.data.demo||this.data.busy)return;
   const keyword=String(e.currentTarget.dataset.term||this.data.term).trim();
   if(!keyword)return this.setData({notice:'请输入关键词或选择下方分类。'});
   this.setData({term:keyword});
   if(!this.data.origin)return this.locateForSearch();
   const task=this.task={};
   this.setData({busy:true,notice:'',...nearby.model(this.data.origin,this.data.rows.filter(row=>row.manual))});
   try{
     wx.cloud.init({env,traceUser:false});
     const {result}=await wx.cloud.callFunction({name:'zhaobianNearbyV1',data:{...this.data.origin,keyword,radius:this.data.ranges[this.data.range]*1000}});
     if(this.task!==task)return;
     if(!result||!result.ok)throw Error(result&&result.code==='CONFIG'?'自动搜索暂未配置，请用微信地图搜店。':'附近搜索暂不可用，请用微信地图搜店。');
     const manual=this.data.rows.filter(row=>row.manual);
     const found=result.places.filter(p=>!manual.some(m=>m.latitude===p.latitude&&m.longitude===p.longitude));
     const view=nearby.model(this.data.origin,[...manual,...found]);
     this.setData({...view,busy:false,notice:result.places.length?'':'未找到相关地点，请扩大范围或换个关键词。'});
   }catch(error){
     if(this.task===task)this.setData({busy:false,notice:error.message&&error.message.startsWith('自动搜索')?error.message:'附近搜索暂不可用，请用微信地图搜店。'});
   }
 },
 pin(e){
   const index=Number(e.detail.markerId)-1;
   if(this.data.rows[index])wx.pageScrollTo({selector:'#place-'+index,duration:260});
 },
 navigate(e){
   const row=this.data.rows[e.currentTarget.dataset.index];
   if(this.data.demo||!nearby.valid(row))return;
   const fail=()=>this.setData({notice:'无法打开地图，请复制门店地址。'});
   try{wx.openLocation({...nearby.point(row),name:row.name,address:row.address,scale:17,fail});}catch(error){fail();}
 },
 copy(e){
   const row=this.data.rows[e.currentTarget.dataset.index];
   if(row)wx.setClipboardData({data:row.address||row.name});
 },
 data:{auto:false,demo:true,busy:false,denied:false,origin:null,center:null,rows:[],pins:[],points:[],term:'',notice:'',
   terms:['宠物医院','宠物用品','宠物市场'],ranges:[1,3,5,10],range:2,cities:['上海','杭州'],cityIndex:0,category:'全部',categories:D.categories,radiusIndex:2,radii:['1公里','3公里','5公里','10公里','不限距离'],sortIndex:0,sorts:['演示距离由近到远','名称排序'],keyword:'',favoritesOnly:false,stores:[],error:''},
 onShow(){if(!this.data.demo)return;try{const s=this.data;const stores=D.query({city:D.cities[Number(s.cityIndex)],category:s.category,radius:[1,3,5,10,0][Number(s.radiusIndex)],sort:['distance','name'][Number(s.sortIndex)],keyword:s.keyword,favoritesOnly:s.favoritesOnly,favoriteIds:favorites.list()});this.setData({stores,...MapData.nativeModel(stores,Number(s.cityIndex)),error:''});}catch(error){this.setData({stores:[],error:error.message});}},
 field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});this.onShow();},
 category(e){this.setData({category:e.currentTarget.dataset.value});this.onShow();},
 toggle(){this.setData({favoritesOnly:!this.data.favoritesOnly});this.onShow();},
 reset(){this.setData({category:'全部',radiusIndex:2,sortIndex:0,keyword:'',favoritesOnly:false});this.onShow();},
 marker(e){const id=this.data.markerStoreIds[Number(e.detail.markerId)-1];if(id)wx.navigateTo({url:'/pages/store-detail/index?id='+encodeURIComponent(id)});},
 fit(){const c=wx.createMapContext('nearbyMap',this);c.includePoints({points:this.data.includePoints,padding:[40,40,40,40]});},
 detail(e){wx.navigateTo({url:'/pages/store-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});}
});

const M = require('./model');
const pets = require('./pets').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
module.exports = function(tab) { return {
 data: {tab, posts:M.posts, stores:M.stores, shownPosts:M.posts, shownStores:M.stores, category:'全部', storeCategory:'全部', liked:{}, timeIndex:1, times:['少于30分钟','30分钟至2小时','2小时以上']},
 memorialPage(e){wx.navigateTo({url:'/pages/memorial/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)+'&edit=1'});},
 backup(){wx.navigateTo({url:'/pages/backup/index'});},
 account(){wx.navigateTo({url:'/pages/account/index'});},
 growth(e){wx.navigateTo({url:'/pages/growth/index?petId='+encodeURIComponent(e.currentTarget.dataset.id)});},
 addPet(){wx.navigateTo({url:'/pages/pet-edit/index'});},
 editPet(e){wx.navigateTo({url:'/pages/pet-edit/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});},
 deletePet(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除宠物档案？',content:'将同时删除该宠物的成长记录和纪念页，删除后无法恢复。',success:r=>{if(r.confirm){try{pets.remove(id);this.onShow();}catch(error){wx.showToast({title:error.message,icon:'none'});}}}});},
 onShow(){if(tab===4){try{this.setData({pets:pets.list(),petsError:''});}catch(error){this.setData({pets:[],petsError:error.message});}}if(typeof getApp==='function')this.setData({liked:getApp().globalData.liked});},
 filter(e){ const category=e.currentTarget.dataset.value; this.setData({category,shownPosts:M.posts.filter(p=>category==='全部'||p.category===category)}); },
 search(e){const q=e.detail.value;this.setData({shownPosts:M.posts.filter(p=>(this.data.category==='全部'||p.category===this.data.category)&&(p.title+p.text).includes(q))});},
 filterStore(e){const storeCategory=e.currentTarget.dataset.value;this.setData({storeCategory,shownStores:M.stores.filter(s=>storeCategory==='全部'||s.category===storeCategory)});},
 post(e){const p=M.posts.find(p=>p.id===Number(e.currentTarget.dataset.id));wx.showModal({title:p.title,content:p.text+'（模拟内容，非商业合作）',confirmText:this.data.liked[p.id]?'取消收藏':'收藏经验',success:r=>{if(r.confirm){const liked=Object.assign({},this.data.liked,{[p.id]:!this.data.liked[p.id]});this.setData({liked});if(typeof getApp==='function')getApp().globalData.liked=liked;}}});},
 store(e){const s=M.stores.find(s=>s.id===Number(e.currentTarget.dataset.id));wx.showModal({title:s.name,content:s.note+'。模拟门店，距离为示例，不提供真实导航。',showCancel:false});},
 time(e){this.setData({timeIndex:Number(e.detail.value)});},
 match(){const r=M.recommend([15,60,180][this.data.timeIndex]);wx.showModal({title:r.title,content:r.text,showCancel:false});},
 memorial(){wx.showModal({title:'谢谢你，来过我的世界',content:'纪念页示例：保存共同的照片、平凡的小事，以及想慢慢说的话。仅自己可见。',confirmText:'点亮星星',success:r=>{if(r.confirm)wx.showToast({title:'温暖的回忆已点亮',icon:'none'});}});},
 favorites(){try{const titles=(typeof wx.getStorageSync==='function'?require('./community').createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts).list().filter(p=>p.favorite):M.posts.filter(p=>this.data.liked[p.id])).map(p=>p.title).join('；');wx.showModal({title:'社区收藏',content:titles||'去社区收藏一份喜欢的经验吧。',showCancel:false});}catch(error){wx.showToast({title:error.message,icon:'none'});}},
 pet(){wx.showModal({title:'米粒的成长档案',content:'金毛 · 2岁 · 在世。档案编辑和持久保存将在下一轮实现。',showCancel:false});},
 placeholder(){wx.showToast({title:'框架预览，编辑功能后续实现',icon:'none'});}
}; };

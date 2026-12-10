const M=require('../../shared/model'),C=require('../../shared/community');
const store=C.createStore({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)},M.posts);
Page({
 data:{shownPosts:[],category:'全部',query:'',categories:['全部',...C.categories],error:''},
 onShow(){try{this.setData({shownPosts:store.list(this.data.category,this.data.query),error:''});}catch(error){this.setData({shownPosts:[],error:error.message});}},
 search(e){this.setData({query:e.detail.value});this.onShow();},
 filter(e){this.setData({category:e.currentTarget.dataset.value});this.onShow();},
 publish(){wx.navigateTo({url:'/pages/community-edit/index'});},
 edit(e){wx.navigateTo({url:'/pages/community-edit/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});},
 view(e){try{const p=store.list().find(p=>p.id===e.currentTarget.dataset.id);if(!p)throw new Error('内容已不存在');wx.showModal({title:p.title,content:(p.commercial==='yes'?'商业合作':'非商业合作')+' · '+(p.own?'仅本机可见':'模拟内容')+(p.usageDays?' · 使用'+p.usageDays+'天':'')+'\n'+p.text,confirmText:p.favorite?'取消收藏':'收藏经验',success:r=>{if(r.confirm){try{store.toggleFavorite(p.id);this.onShow();}catch(error){wx.showToast({title:error.message,icon:'none'});}}}});}catch(error){wx.showToast({title:error.message,icon:'none'});}},
 remove(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除这篇本地经验？',content:'删除后无法恢复，同时移除对应收藏。',success:r=>{if(r.confirm){try{store.remove(id);this.onShow();}catch(error){wx.showToast({title:error.message,icon:'none'});}}}});}
});

const D=require('../../shared/directory');
const favorites=D.createFavorites({getItem:k=>wx.getStorageSync(k),setItem:(k,v)=>wx.setStorageSync(k,v)});
Page({
 data:{cities:D.cities,cityIndex:0,category:'全部',categories:D.categories,radiusIndex:2,radii:['1公里','3公里','5公里','10公里','不限距离'],sortIndex:0,sorts:['演示距离由近到远','名称排序'],keyword:'',favoritesOnly:false,stores:[],error:''},
 onShow(){try{const s=this.data;this.setData({stores:D.query({city:D.cities[Number(s.cityIndex)],category:s.category,radius:[1,3,5,10,0][Number(s.radiusIndex)],sort:['distance','name'][Number(s.sortIndex)],keyword:s.keyword,favoritesOnly:s.favoritesOnly,favoriteIds:favorites.list()}),error:''});}catch(error){this.setData({stores:[],error:error.message});}},
 field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});this.onShow();},
 category(e){this.setData({category:e.currentTarget.dataset.value});this.onShow();},
 toggle(){this.setData({favoritesOnly:!this.data.favoritesOnly});this.onShow();},
 reset(){this.setData({category:'全部',radiusIndex:2,sortIndex:0,keyword:'',favoritesOnly:false});this.onShow();},
 detail(e){wx.navigateTo({url:'/pages/store-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)});}
});

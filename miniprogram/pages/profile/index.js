const page=require('../../shared/page')(4);
page.managePet=function(e){require('../../shared/archive-menu')(this,e,false,wx);};
page.memorial=page.memorialPage;
const show=page.onShow;
page.onShow=function(){show.call(this);this.setData({petCount:this.data.pets.length});};
Page(page);

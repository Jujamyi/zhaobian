(function(root){
  const key='zhaobian.store-favorites.v1';
  const cities=['示例城市A','示例城市B'],categories=['全部','宠物医院','用品店','猫狗市场'];
  const stores=[
    {id:'a-hospital',city:cities[0],category:'宠物医院',name:'暖爪动物医院',distanceMeters:800,address:'示例城区 · 演示街道01号',hours:'示例营业时间 09:00—21:00',services:'犬猫诊疗、健康检查'},
    {id:'a-shop',city:cities[0],category:'用品店',name:'尾巴生活宠物店',distanceMeters:1200,address:'示例城区 · 演示街道02号',hours:'示例营业时间 10:00—20:00',services:'日常用品、洗护服务'},
    {id:'a-market',city:cities[0],category:'猫狗市场',name:'城市宠物服务集市',distanceMeters:3600,address:'示例城区 · 演示街道03号',hours:'示例营业时间 09:00—18:00',services:'目录介绍，不提供活体交易'},
    {id:'a-shop-far',city:cities[0],category:'用品店',name:'小森林宠物用品',distanceMeters:7200,address:'示例城区 · 演示街道04号',hours:'示例营业时间 10:00—18:00',services:'食品、出行用品'},
    {id:'b-hospital',city:cities[1],category:'宠物医院',name:'安心动物健康中心',distanceMeters:600,address:'示例新区 · 演示街道05号',hours:'示例营业时间 09:00—18:00',services:'健康检查、基础护理'},
    {id:'b-shop',city:cities[1],category:'用品店',name:'绒绒宠物生活馆',distanceMeters:2400,address:'示例新区 · 演示街道06号',hours:'示例营业时间 10:00—20:00',services:'食品、玩具、清洁用品'},
    {id:'a-night',city:cities[0],category:'宠物医院',name:'星灯宠物夜间医院',distanceMeters:2100,address:'月桂路 16 号',hours:'示例营业时间 18:00—次日 08:00',services:'夜间急诊、影像检查'},
    {id:'a-fair',city:cities[0],category:'猫狗市场',name:'梧桐周末宠物集市',distanceMeters:4600,address:'梧桐里 7 号',hours:'示例营业时间 周末 10:00—17:00',services:'领养咨询、养宠课堂'},
    {id:'b-market',city:cities[1],category:'猫狗市场',name:'湖畔爪印集市',distanceMeters:950,address:'风荷里 8 号',hours:'示例营业时间 周日 09:00—16:00',services:'领养咨询、犬猫互动'},
    {id:'b-night',city:cities[1],category:'宠物医院',name:'松果动物医院',distanceMeters:1800,address:'青松巷 21 号',hours:'示例营业时间 全天开放',services:'夜间急诊、犬猫诊疗'},
    {id:'b-supply',city:cities[1],category:'用品店',name:'小满宠物补给站',distanceMeters:4100,address:'稻香路 12 号',hours:'示例营业时间 10:00—21:00',services:'主粮、零食、出行用品'},
    {id:'b-fair',city:cities[1],category:'猫狗市场',name:'白露宠物市集',distanceMeters:6500,address:'白露街 32 号',hours:'示例营业时间 周末 10:00—17:00',services:'养宠课堂、领养咨询'}
  ].map(s=>({...s,source:'虚构演示目录',updatedOn:'2026-12-14',verification:'未核验',demo:true}));
  function distance(meters){return meters<1000?meters+' m':(meters/1000).toFixed(1)+' km';}
  function query(options={}){
    const {city=cities[0],category='全部',radius=5,keyword='',sort='distance',favoritesOnly=false,favoriteIds=[]}=options;
    if(!cities.includes(city)||!categories.includes(category)||![0,1,3,5,10].includes(Number(radius))||!['distance','name'].includes(sort))throw new Error('筛选条件无效');
    const q=String(keyword).trim().toLowerCase(),favorites=new Set(favoriteIds);
    return stores.filter(s=>s.city===city&&(category==='全部'||s.category===category)&&(!Number(radius)||s.distanceMeters<=Number(radius)*1000)&&(!q||(s.name+s.address+s.services+s.category).toLowerCase().includes(q))&&(!favoritesOnly||favorites.has(s.id))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'zh-CN')||a.id.localeCompare(b.id):a.distanceMeters-b.distanceMeters||a.id.localeCompare(b.id)).map(s=>({...s,distanceLabel:distance(s.distanceMeters),favorite:favorites.has(s.id)}));
  }
  function get(id){const store=stores.find(s=>s.id===id);if(!store)throw new Error('门店不存在');return {...store,distanceLabel:distance(store.distanceMeters)};}
  function createFavorites(adapter){
    function list(){const raw=adapter.getItem(key);if(raw===undefined||raw===null||raw==='')return [];let data;try{data=JSON.parse(raw);}catch(error){throw new Error('门店收藏读取失败，请保留原数据');}if(!data||data.version!==1||!Array.isArray(data.ids)||data.ids.some(id=>!stores.some(s=>s.id===id))||new Set(data.ids).size!==data.ids.length)throw new Error('门店收藏格式异常');return data.ids;}
    function toggle(id){get(id);const ids=list();const next=ids.includes(id)?ids.filter(x=>x!==id):ids.concat(id);adapter.setItem(key,JSON.stringify({version:1,ids:next}));return next;}
    return {list,toggle};
  }
  const api={cities,categories,query,get,createFavorites,key};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Directory=api;
})(typeof globalThis!=='undefined'?globalThis:this);

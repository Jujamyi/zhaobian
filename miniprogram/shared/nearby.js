function valid(p){
  return !!p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&
    Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
}
function point(p){return {latitude:p.latitude,longitude:p.longitude};}
function meters(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((b.latitude-a.latitude)*rad/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-a.longitude)*rad/2)**2;
  return Math.round(12742000*Math.asin(Math.sqrt(Math.min(1,h))));
}
function model(origin,places){
  const rows=places.filter(valid).map(p=>{
    const distance=origin?meters(origin,p):null;
    const label=distance===null?'':distance<1000?distance+' 米':(distance/1000).toFixed(2)+' 公里';
    return {...p,distance,label};
  }).sort((a,b)=>a.distance-b.distance);
  const center=origin||rows[0];
  const pins=rows.map((p,i)=>({...point(p),id:i+1,iconPath:'/assets/map-pin.png',width:28,height:36,
    callout:{content:p.name,display:rows.length<=3?'ALWAYS':'BYCLICK',padding:6,borderRadius:8,fontSize:12}}));
  if(origin)pins.push({...point(origin),id:1000,iconPath:'/assets/map-pin.png',width:22,height:29,
    callout:{content:'搜索中心',display:'ALWAYS',bgColor:'#285447',color:'#ffffff',padding:6,borderRadius:8}});
  return {rows,pins,center:center?point(center):null,points:pins.map(point)};
}
module.exports={valid,point,meters,model};

(function(root){
  const centers=[{latitude:31.2304,longitude:121.4737,label:'上海示例区域'},{latitude:30.2741,longitude:120.1551,label:'杭州示例区域'}];
  function center(cityIndex){const c=centers[cityIndex];if(!c)throw new Error('地图区域不存在');return {...c};}
  function point(cityIndex,meters,bearing){
    const c=center(cityIndex),r=Math.PI/180,d=meters/6371000,b=bearing*r,a=c.latitude*r,l=c.longitude*r;
    const lat=Math.asin(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(b));
    const lng=l+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(lat));
    return {latitude:lat/r,longitude:lng/r};
  }
  // Standard GCJ-02 offset for the native WeChat map. Browser OSM uses WGS84.
  function toGCJ02(p){
    const lng=p.longitude,lat=p.latitude;
    if(lng<72.004||lng>137.8347||lat<0.8293||lat>55.8271)return {...p};
    const x=lng-105,y=lat-35,pi=Math.PI;
    let dy=-100+2*x+3*y+0.2*y*y+0.1*x*y+0.2*Math.sqrt(Math.abs(x));
    dy+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;
    dy+=(20*Math.sin(y*pi)+40*Math.sin(y/3*pi))*2/3;
    dy+=(160*Math.sin(y/12*pi)+320*Math.sin(y*pi/30))*2/3;
    let dx=300+x+2*y+0.1*x*x+0.1*x*y+0.1*Math.sqrt(Math.abs(x));
    dx+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;
    dx+=(20*Math.sin(x*pi)+40*Math.sin(x/3*pi))*2/3;
    dx+=(150*Math.sin(x/12*pi)+300*Math.sin(x/30*pi))*2/3;
    const rad=lat*pi/180,sin=Math.sin(rad),magic=1-0.00669342162296594323*sin*sin,sqrt=Math.sqrt(magic),a=6378245;
    return {latitude:lat+dy*180/((a*(1-0.00669342162296594323))/(magic*sqrt)*pi),longitude:lng+dx*180/(a/sqrt*Math.cos(rad)*pi)};
  }
  function location(id){const refs={'a-hospital':[0,800,40],'a-shop':[0,1200,100],'a-market':[0,3600,220],'a-shop-far':[0,7200,300],'b-hospital':[1,600,45],'b-shop':[1,2400,130],
    'a-night':[0,2100,320],'a-fair':[0,4600,165],'b-market':[1,950,245],
    'b-night':[1,1800,325],'b-supply':[1,4100,190],'b-fair':[1,6500,75]};const ref=refs[id];if(!ref)throw new Error('示例点位不存在');return point(...ref);}
  function nativeModel(stores,cityIndex){
    const c=toGCJ02(center(cityIndex));
    const markers=stores.map((s,i)=>({id:i+1,...toGCJ02(location(s.id)),width:28,height:36,iconPath:'/assets/map-pin.png',callout:{content:s.name+'（示例）',display:'ALWAYS',padding:6,borderRadius:6,fontSize:11}}));
    return {latitude:c.latitude,longitude:c.longitude,markers,includePoints:markers.length?markers.map(m=>({latitude:m.latitude,longitude:m.longitude})):[c],markerStoreIds:stores.map(s=>s.id)};
  }
  const api={center,location,toGCJ02,nativeModel};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MapData=api;
})(typeof globalThis!=='undefined'?globalThis:this);

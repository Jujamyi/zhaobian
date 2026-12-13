const {choosePhoto,preparePhoto}=require('./portrait').methods;
function trend(events){
  // Dates have no timestamps. Group same-day measurements instead of inferring an order.
  const days=new Map();
  for(const e of events){
    if(e.type!=='weight')continue;
    const d=days.get(e.date)||{date:e.date,sum:0,count:0};
    d.sum+=Math.round(Number(e.weight)*100);
    d.count++;
    days.set(e.date,d);
  }
  const series=Array.from(days.values()).sort((a,b)=>a.date.localeCompare(b.date)).slice(-7);
  if(!series.length)return null;
  const values=series.map(d=>Math.round(d.sum/d.count));
  const high=Math.max(...values),low=Math.min(...values);
  const range=Math.max(10,high-low);
  const points=series.map((day,i)=>({
    date:day.date,label:day.date.slice(5).replace('-','/'),count:day.count,
    weight:values[i]/100,
    x:series.length===1?276:Math.round(i*552/(series.length-1)),
    y:90-Math.round((values[i]-(high+low)/2)*136/range)
  }));
  const lines=points.slice(1).map((p,i)=>{
    const a=points[i],dx=p.x-a.x,dy=p.y-a.y;
    return {date:a.date,x:a.x,y:a.y,width:Math.sqrt(dx*dx+dy*dy),angle:Math.atan2(dy,dx)*180/Math.PI};
  });
  return {points,lines,focus:points[points.length-1]};
}
function timeline(events,filter){
  const sorted=events.slice().sort((a,b)=>b.date.localeCompare(a.date));
  let previous='';
  return sorted.map(e=>{
    const visible=filter==='all'||filter===e.type;
    const month=e.date.slice(0,7);
    const heading=visible&&previous!==month?month.replace('-','年')+'月':'';
    if(visible)previous=month;
    return {...e,heading,visible,day:e.date.slice(8)};
  });
}
function countRows(rows,filter){
  return rows.filter(e=>filter==='album'?e.photo:e.visible).length;
}
function present(events,filter='all'){
  const rows=timeline(events,filter);
  const album=rows.map((e,i)=>e.photo?i:-1).filter(i=>i>=0);
  return {album,photoCount:album.length,previewIndex:-1,events:rows,trend:trend(events),filter,shownCount:countRows(rows,filter)};
}
const methods={
  choosePhoto,preparePhoto,
  removePhoto(){if(!this.data.busy)this.setData({photo:''});},
  openPhoto(e){
    const previewIndex=this.data.album.indexOf(Number(e.currentTarget.dataset.index));
    if(previewIndex>=0)this.setData({previewIndex});
  },
  changePhoto(e){if(this.data.previewIndex>=0)this.setData({previewIndex:e.detail.current});},
  closePhoto(){this.setData({previewIndex:-1});},
  selectPoint(e){
    const graph=this.data.trend;
    if(!graph)return;
    const point=graph.points.find(p=>p.date===e.currentTarget.dataset.date);
    if(point)this.setData({trend:{...graph,focus:point}});
  },
  filterEvents(e){
    const filter=e.currentTarget.dataset.filter;
    if(!['all','daily','weight','album'].includes(filter))return;
    const events=timeline(this.data.events,filter);
    this.setData({events,filter,shownCount:countRows(events,filter)});
  },
  eventMenu(e){
    if(this.data.busy)return;
    const id=e.currentTarget.dataset.id;
    wx.showActionSheet({itemList:['编辑记录','删除记录'],success:({tapIndex})=>{
      if(this.data.busy||!this.data.events.some(x=>x.id===id))return;
      if(tapIndex===0)this.edit(e);
      if(tapIndex===1)this.remove(e);
    }});
  },
  pickType(e){if(!this.data.busy)this.setData({typeIndex:Number(e.currentTarget.dataset.index)});}
};
module.exports={trend,present,methods};

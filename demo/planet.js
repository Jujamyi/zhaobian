(function(root){
  const size=4;
  function layout(memorials,index=0){
    const ordered=memorials.slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
    const total=ordered.length,pageCount=Math.max(1,Math.ceil(total/size));
    const page=Math.min(pageCount-1,Math.max(0,Number.isInteger(index)?index:0));
    const slots=[{x:27,y:33,theme:'sand'},{x:73,y:33,theme:'sage'},{x:27,y:73,theme:'rose'},{x:73,y:73,theme:'mist'}];
    return {page,pageCount,total,nodes:ordered.slice(page*size,(page+1)*size).map((m,i)=>({id:m.id,petId:m.petId,petName:m.petName,title:m.title,count:m.memories.length,...slots[i]}))};
  }
  function camera(input={}){const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;const scale=Math.min(2,Math.max(1,finite(input.scale,1))),limit=18+(scale-1)*35;return {scale,x:Math.min(limit,Math.max(-limit,finite(input.x,0))),y:Math.min(limit,Math.max(-limit,finite(input.y,0)))};}
  function createViewport(){
    let view=camera(),origin=null,moved=false,suppress=false;
    const clean=points=>points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,2).map(p=>({x:p.x,y:p.y}));
    const center=points=>({x:points.reduce((s,p)=>s+p.x,0)/points.length,y:points.reduce((s,p)=>s+p.y,0)/points.length});
    const distance=points=>points.length===2?Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y):0;
    function start(points){const next=clean(points);if(!next.length)return;if(!origin){moved=false;suppress=false;}if(next.length>1)moved=true;origin={points:next,view:{...view}};}
    function move(points,width,height){const next=clean(points);if(!origin||!next.length||!(width>0&&height>0))return {...view};if(next.length!==origin.points.length){start(next);return {...view};}const a=center(origin.points),b=center(next),dx=b.x-a.x,dy=b.y-a.y;const before=distance(origin.points),after=distance(next);if(Math.hypot(dx,dy)>=8||next.length===2)moved=true;if(!moved)return {...view};const scale=before>0?origin.view.scale*after/before:origin.view.scale;view=camera({scale,x:origin.view.x+dx/width*100,y:origin.view.y+dy/height*100});return {...view};}
    function end(points=[]){if(points.length){start(points);return;}suppress=moved;origin=null;}
    function cancel(){origin=null;moved=false;suppress=false;}
    return {start,move,end,cancel,get:()=>({...view}),allowClick(){if(origin&&moved)return false;if(suppress){suppress=false;return false;}return true;},zoom(delta){cancel();view=camera({...view,scale:view.scale+delta});return {...view};},reset(){cancel();view=camera();return {...view};}};
  }
  const api={layout,camera,createViewport};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PetPlanet=api;
})(typeof globalThis!=='undefined'?globalThis:this);

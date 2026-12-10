(function(root){
  const size=4;
  function layout(memorials,index=0){
    const ordered=memorials.slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
    const total=ordered.length,pageCount=Math.max(1,Math.ceil(total/size));
    const page=Math.min(pageCount-1,Math.max(0,Number.isInteger(index)?index:0));
    const slots=[{x:27,y:33,theme:'sand'},{x:73,y:33,theme:'sage'},{x:27,y:73,theme:'rose'},{x:73,y:73,theme:'mist'}];
    return {page,pageCount,total,nodes:ordered.slice(page*size,(page+1)*size).map((m,i)=>({id:m.id,petId:m.petId,petName:m.petName,title:m.title,count:m.memories.length,...slots[i]}))};
  }
  const api={layout};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PetPlanet=api;
})(typeof globalThis!=='undefined'?globalThis:this);

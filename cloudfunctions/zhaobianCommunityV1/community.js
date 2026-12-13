(function(root){
  const key='zhaobian.community.v1',categories=['饮食日记','用品实测','日常护理'];
  function validate(input){
    const title=String(input.title||'').trim(),text=String(input.text||'').trim();
    if(!title||Array.from(title).length>40)throw new Error('标题需要1至40个字');
    if(!text||Array.from(text).length>3000)throw new Error('正文需要1至3000个字');
    if(!categories.includes(input.category))throw new Error('请选择经验分类');
    if(!['yes','no'].includes(input.commercial))throw new Error('请声明是否存在商业合作');
    let usageDays=null;
    if(input.category==='用品实测'){
      if(!/^\d+$/.test(String(input.usageDays))||Number(input.usageDays)<1||Number(input.usageDays)>36500)throw new Error('用品实测请填写1至36500的整数使用天数');
      usageDays=Number(input.usageDays);
    }
    const fields={title,text,category:input.category,commercial:input.commercial,usageDays};
    if(input.photo!==undefined||input.extraPhotos!==undefined){
      const photo=input.photo===undefined?'':input.photo;
      const extra=input.extraPhotos===undefined?[]:input.extraPhotos;
      if(!Array.isArray(extra)||extra.length>2||(!photo&&extra.length))throw Error('每篇最多添加 3 张照片，第一张为封面');
      const photos=photo===''?[]:[photo,...extra];
      let total=0;
      for(const value of photos){
        if(typeof value!=='string'||(total+=value.length)>65536||value.length%4||
          !/^[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('照片过大或无效，请重新选择照片');
      }
      fields.photo=photo;
      if(extra.length)fields.extraPhotos=extra;
    }
    return fields;
  }
  function createStore(adapter,seeds){
    const seedPosts=(seeds||[]).map(p=>({...p,id:String(p.id),own:false,commercial:'no',usageDays:p.category==='用品实测'?14:null}));
    function read(){
      const raw=adapter.getItem(key);if(raw===null||raw===undefined||raw==='')return {version:1,posts:[],favorites:[]};
      let data;try{data=JSON.parse(raw);}catch(error){throw new Error('社区本地数据读取失败，请勿清理或覆盖原数据');}
      if(!data||data.version!==1||!Array.isArray(data.posts)||!Array.isArray(data.favorites))throw new Error('社区数据格式无法读取');
      const ids=new Set(seedPosts.map(p=>p.id));
      for(const p of data.posts){if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.createdAt!=='string'||!Number.isFinite(Date.parse(p.createdAt)))throw new Error('社区记录异常');validate(p);ids.add(p.id);}
      if(data.favorites.some(id=>typeof id!=='string'||!ids.has(id))||new Set(data.favorites).size!==data.favorites.length)throw new Error('社区收藏数据异常');
      return data;
    }
    function persist(data){adapter.setItem(key,JSON.stringify(data));}
    function list(category='全部',query=''){
      const data=read(),favorites=new Set(data.favorites);
      return data.posts.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id)).map(p=>({...p,own:true,author:'我',art:'dog',color:'peach'})).concat(seedPosts).map(p=>({...p,favorite:favorites.has(p.id)})).filter(p=>(category==='全部'||p.category===category)&&(!query||(p.title+p.text).toLowerCase().includes(query.trim().toLowerCase())));
    }
    function save(input,id){
      const fields=validate(input),data=read();
      if(id){const p=data.posts.find(p=>p.id===id);if(!p)throw new Error('只能编辑本机发布的内容');if(input.photo!==undefined)delete p.extraPhotos;Object.assign(p,fields,{updatedAt:new Date().toISOString()});}
      else data.posts.push({...fields,id:'local-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12),createdAt:new Date().toISOString()});
      persist(data);
    }
    function remove(id){const data=read();if(!data.posts.some(p=>p.id===id))throw new Error('只能删除本机发布的内容');data.posts=data.posts.filter(p=>p.id!==id);data.favorites=data.favorites.filter(x=>x!==id);persist(data);}
    function toggleFavorite(id){const data=read();if(!list().some(p=>p.id===id))throw new Error('内容已不存在');data.favorites=data.favorites.includes(id)?data.favorites.filter(x=>x!==id):data.favorites.concat(id);persist(data);}
    return {list,save,remove,toggleFavorite};
  }
  const api={createStore,validate,categories,key};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Community=api;
})(typeof globalThis!=='undefined'?globalThis:this);

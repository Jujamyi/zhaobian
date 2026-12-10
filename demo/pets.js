(function(root){
  const key='zhaobian.pets.v1';
  function validate(input,today){
    const name=String(input.name||'').trim();
    const breed=String(input.breed||'').trim();
    const birthday=String(input.birthday||'');
    if(!name||Array.from(name).length>20)throw new Error('宠物名字需要1至20个字');
    if(!['cat','dog'].includes(input.species))throw new Error('请选择猫或狗');
    if(Array.from(breed).length>40)throw new Error('品种最多40个字');
    const now=today||new Date();
    const limit=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    if(birthday){
      const date=new Date(birthday+'T12:00:00');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(birthday)||!Number.isFinite(date.getTime())||date.getFullYear()!==Number(birthday.slice(0,4))||date.getMonth()+1!==Number(birthday.slice(5,7))||date.getDate()!==Number(birthday.slice(8,10))||birthday>limit)throw new Error('生日需要是有效日期，且不能晚于今天');
    }
    return {name,species:input.species,breed,birthday};
  }
  function createStore(adapter){
    function list(){
      const raw=adapter.getItem(key);
      if(raw===null||raw===undefined||raw==='')return [];
      let data;try{data=JSON.parse(raw);}catch(e){throw new Error('本地档案读取失败，请保留数据并联系支持');}
      if(!data||data.version!==1||!Array.isArray(data.pets))throw new Error('本地档案版本无法读取');
      const ids=new Set();
      return data.pets.map(p=>{if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id))throw new Error('本地档案记录异常');ids.add(p.id);return Object.assign({},validate(p),{id:p.id});});
    }
    function persist(pets){adapter.setItem(key,JSON.stringify({version:1,pets}));return pets;}
    function save(input,id){
      const fields=validate(input),pets=list();
      if(id){const i=pets.findIndex(p=>p.id===id);if(i<0)throw new Error('档案已不存在，请返回刷新');pets[i]=Object.assign({id},fields);}
      else pets.push(Object.assign({id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)},fields));
      return persist(pets);
    }
    function remove(id){const pets=list();if(!pets.some(p=>p.id===id))throw new Error('档案已不存在');return persist(pets.filter(p=>p.id!==id));}
    return {list,save,remove};
  }
  const api={validate,createStore,key};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Pets=api;
})(typeof globalThis!=='undefined'?globalThis:this);

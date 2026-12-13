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
    const pet={name,species:input.species,breed,birthday};
    if(input.sex!==undefined){
      if(!['','male','female'].includes(input.sex))throw new Error('请选择有效性别');
      pet.sex=input.sex;
    }
    if(input.arrived!==undefined){
      if(typeof input.arrived!=='string')throw new Error('到家日期格式错误');
      if(input.arrived){
        try{validate({name,species:input.species,birthday:input.arrived},now);}catch(e){throw new Error('到家日期需有效且不能晚于今天');}
        if(birthday&&input.arrived<birthday)throw new Error('到家日期不能早于生日');
      }
      pet.arrived=input.arrived;
    }
    if(input.avatar!==undefined)pet.avatar=validateAvatar(input.avatar);
    return pet;
  }
  function validateAvatar(value){
    if(value==='')return '';
    if(typeof value!=='string'||value.length>32768||value.length%4!==0||!/^[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error('请选择较小的 JPEG 头像');
    return value;
  }
  function profile(input){
    if(!input||typeof input.nickname!=='string'||Array.from(input.nickname.trim()).length>20)throw new Error('昵称最多20个字');
    return {nickname:input.nickname.trim(),avatar:validateAvatar(input.avatar)};
  }
  function createStore(adapter){
    function read(){
      const raw=adapter.getItem(key);
      if(raw===null||raw===undefined||raw==='')return {version:1,pets:[],events:[],memorials:[]};
      let data;try{data=JSON.parse(raw);}catch(e){throw new Error('本地档案读取失败，请保留数据并联系支持');}
      if(!data||data.version!==1||!Array.isArray(data.pets))throw new Error('本地档案版本无法读取');
      const ids=new Set();
      const pets=data.pets.map(p=>{if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id))throw new Error('本地档案记录异常');ids.add(p.id);return Object.assign({},validate(p),{id:p.id});});
      const events=data.events===undefined?[]:data.events;
      if(!Array.isArray(events))throw new Error('成长记录读取失败');
      const eventIds=new Set();
      for(const e of events){if(!e||typeof e.id!=='string'||!e.id||eventIds.has(e.id)||!ids.has(e.petId))throw new Error('成长记录关联异常');eventIds.add(e.id);validateEvent(e);}
      const memorials=data.memorials===undefined?[]:data.memorials;
      if(!Array.isArray(memorials))throw new Error('纪念页读取失败');
      const memorialIds=new Set(),memorialPets=new Set();
      for(const m of memorials){
        if(!m||typeof m.id!=='string'||!m.id||memorialIds.has(m.id)||memorialPets.has(m.petId)||!ids.has(m.petId)||m.visibility!=='private'||!Array.isArray(m.memories)||!Number.isFinite(Date.parse(m.createdAt))||!Number.isFinite(Date.parse(m.updatedAt)))throw new Error('纪念页关联或格式异常');
        validateMemorial(m);memorialIds.add(m.id);memorialPets.add(m.petId);
        const selected=new Set();
        for(const memory of m.memories){if(!memory||selected.has(memory.sourceEventId)||!events.some(e=>e.id===memory.sourceEventId&&e.petId===m.petId))throw new Error('纪念回忆关联异常');validateEvent(memory);selected.add(memory.sourceEventId);}
      }
      return {version:1,pets,events,memorials,...(data.planetStyle===undefined?{}:{planetStyle:data.planetStyle})};
    }
    function list(){return read().pets;}
    function persist(data){adapter.setItem(key,JSON.stringify(data));return data.pets;}
    function save(input,id){
      const fields=validate(input),data=read(),pets=data.pets;
      if(id){const i=pets.findIndex(p=>p.id===id);if(i<0)throw new Error('档案已不存在，请返回刷新');pets[i]=Object.assign({id},fields);}
      else pets.push(Object.assign({id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)},fields));
      return persist(data);
    }
    function remove(id){const data=read();if(!data.pets.some(p=>p.id===id))throw new Error('档案已不存在');data.pets=data.pets.filter(p=>p.id!==id);data.events=data.events.filter(e=>e.petId!==id);data.memorials=data.memorials.filter(m=>m.petId!==id);return persist(data);}
    function events(petId){const data=read();if(!data.pets.some(p=>p.id===petId))throw new Error('宠物档案已不存在');return data.events.filter(e=>e.petId===petId).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));}
    function saveEvent(petId,input,id){
      const fields=validateEvent(input),data=read();
      if(!data.pets.some(p=>p.id===petId))throw new Error('宠物档案已不存在');
      if(id){const i=data.events.findIndex(e=>e.id===id&&e.petId===petId);if(i<0)throw new Error('成长记录已不存在');if(input.care===undefined&&data.events[i].care&&input.type==='daily')fields.care=validateCare(data.events[i].care,input.date);if(input.photo===undefined&&data.events[i].photo)fields.photo=data.events[i].photo;data.events[i]={...fields,id,petId};}
      else data.events.push({...fields,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12),petId});
      persist(data);
    }
    function removeEvent(petId,id){const data=read();if(!data.events.some(e=>e.id===id&&e.petId===petId))throw new Error('成长记录已不存在');data.events=data.events.filter(e=>!(e.id===id&&e.petId===petId));data.memorials=data.memorials.map(m=>m.petId===petId?{...m,memories:m.memories.filter(x=>x.sourceEventId!==id)}:m);persist(data);}
    function memorials(){const data=read();return data.memorials.map(m=>({...m,petName:data.pets.find(p=>p.id===m.petId).name})).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));}
    function getMemorial(id){const m=memorials().find(m=>m.id===id);if(!m)throw new Error('纪念页已不存在');return m;}
    function previewMemorial(petId,input){
      const fields=validateMemorial(input),data=read(),pet=data.pets.find(p=>p.id===petId);if(!pet)throw new Error('宠物档案已不存在');
      const selected=input.eventIds||[];if(!Array.isArray(selected)||new Set(selected).size!==selected.length)throw new Error('请选择有效且不重复的成长记录');
      const memories=selected.map(id=>{const e=data.events.find(e=>e.id===id&&e.petId===petId);if(!e)throw new Error('所选成长记录已不存在或不属于这只宠物');return {sourceEventId:e.id,...validateEvent({...e,photo:''})};});
      return {...fields,petId,petName:pet.name,visibility:'private',memories};
    }
    function saveMemorial(petId,input,id){
      const page=previewMemorial(petId,input),data=read(),now=new Date().toISOString();
      if(id){const i=data.memorials.findIndex(m=>m.id===id&&m.petId===petId);if(i<0)throw new Error('纪念页已不存在或不属于这只宠物');data.memorials[i]={...page,id,createdAt:data.memorials[i].createdAt,updatedAt:now};}
      else{if(data.memorials.some(m=>m.petId===petId))throw new Error('这只宠物已有纪念页，请编辑已有页面');id='memorial-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);data.memorials.push({...page,id,createdAt:now,updatedAt:now});}
      persist(data);return getMemorial(id);
    }
    function removeMemorial(id){const data=read();if(!data.memorials.some(m=>m.id===id))throw new Error('纪念页已不存在');data.memorials=data.memorials.filter(m=>m.id!==id);persist(data);}
    return {list,save,remove,events,saveEvent,removeEvent,memorials,getMemorial,previewMemorial,saveMemorial,removeMemorial,snapshot:()=>read()};
  }
  function validatePhoto(value){
    if(typeof value!=='string'||value.length>65536||value.length%4!==0||!/^[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(value))
      throw new Error('照片过大或格式无效，请换一张照片');
    return value;
  }
  function validateCare(care,date){
    if(!care||!['vaccine','deworm'].includes(care.kind))throw new Error('请选择疫苗或驱虫');
    const name=typeof care.name==='string'?care.name.trim():'';
    if(!name||Array.from(name).length>40)throw new Error('请填写 1 至 40 个字的健康项目名称');
    const due=care.due;
    if(due!==''){
      const parsed=new Date(String(due)+'T00:00:00Z');
      if(typeof due!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(due)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==due||due<=date)
        throw new Error('下次提醒日期须为完成日期之后的有效日期');
    }
    return {kind:care.kind,name,due};
  }
  function validateEvent(input){
    if(!['daily','weight'].includes(input.type))throw new Error('请选择日常或体重记录');
    if(!input.date)throw new Error('请选择记录日期');
    try{validate({name:'校验',species:'cat',birthday:input.date});}catch(error){throw new Error('记录日期需要有效且不能晚于今天');}
    const care=input.care==null?null:validateCare(input.care,input.date);
    if(care&&input.type!=='daily')throw new Error('体重记录不能设置健康提醒');
    const note=String(input.note||'').trim()||(care?care.name:'');
    if(Array.from(note).length>1000)throw new Error('记录文字最多1000个字');
    if(input.type==='daily'&&!note)throw new Error('写下一点今天的小事吧');
    let weight=null;
    if(input.type==='weight'){
      const raw=String(input.weight??'').trim();
      if(!/^\d+(\.\d{1,2})?$/.test(raw)||Number(raw)<=0||Number(raw)>300)throw new Error('体重需大于0且不超过300 kg，最多两位小数');
      weight=Number(raw);
    }
    const fields={type:input.type,date:input.date,note,weight};
    if(care)fields.care=care;
    if(input.photo!==undefined&&input.photo!=='')fields.photo=validatePhoto(input.photo);
    return fields;
  }
  function validateMemorial(input){const title=String(input.title||'').trim(),message=String(input.message||'').trim();if(!title||Array.from(title).length>40)throw new Error('纪念页标题需要1至40个字');if(Array.from(message).length>2000)throw new Error('纪念文字最多2000个字');return {title,message};}
  const api={validate,profile,validateAvatar,validatePhoto,validateEvent,validateMemorial,createStore,key};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Pets=api;
})(typeof globalThis!=='undefined'?globalThis:this);

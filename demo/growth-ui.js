(function(){
  const esc=PetUI.escape,store=PetUI.store;
  function timeline(petId){
    try{
      const pet=store.list().find(p=>p.id===petId);if(!pet)throw new Error('宠物档案已不存在');
      const events=store.events(petId);
      modal(`<h2>${esc(pet.name)}的成长时间线</h2><p>仅本机保存 · 按记录日期从新到旧排列</p><button class="primary" data-growth-new="${esc(petId)}">＋ 添加成长记录</button>`+(events.length?events.map(e=>`<div class="soft"><span class="tag">${esc(e.date)} · ${e.type==='weight'?'体重':'日常'}</span>${e.type==='weight'?`<h3 style="margin-top:12px">${e.weight} kg</h3>`:''}<p style="white-space:pre-wrap">${esc(e.note)}</p><button class="secondary" data-growth-edit="${esc(e.id)}" data-growth-pet="${esc(petId)}">编辑记录</button> <button class="secondary" data-growth-delete="${esc(e.id)}" data-growth-pet="${esc(petId)}">删除记录</button></div>`).join(''):'<div class="soft"><p>还没有成长记录。记下一次散步、一顿好饭或今天的体重吧。</p></div>'));
    }catch(error){toast(error.message);}
  }
  function editor(petId,id){
    let item={type:'daily',date:new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10),note:'',weight:''};
    try{if(id){item=store.events(petId).find(e=>e.id===id);if(!item)throw new Error('成长记录已不存在');}}catch(error){toast(error.message);return;}
    modal(`<h2>${id?'编辑':'添加'}成长记录</h2><form id="growthForm"><label for="growthType">记录类型</label><select id="growthType" name="type"><option value="daily" ${item.type==='daily'?'selected':''}>日常</option><option value="weight" ${item.type==='weight'?'selected':''}>体重</option></select><label for="growthDate">发生日期 *</label><input class="search" id="growthDate" name="date" type="date" required value="${esc(item.date)}"><div id="weightFields" ${item.type==='weight'?'':'hidden'}><label for="growthWeight">体重 kg *</label><input class="search" id="growthWeight" name="weight" type="number" min="0.01" max="300" step="0.01" value="${item.weight??''}"></div><label for="growthNote">${item.type==='daily'?'今天的小事 *':'备注（选填）'}</label><textarea id="growthNote" class="search" name="note" maxlength="2000" rows="4">${esc(item.note)}</textarea><p id="growthError" role="alert" style="color:#b3553a"></p><button type="submit" class="primary">保存记录</button><button type="button" class="secondary" id="backTimeline">返回时间线</button></form>`);
    document.querySelector('#growthType').addEventListener('change',e=>{const weight=e.target.value==='weight';document.querySelector('#weightFields').hidden=!weight;document.querySelector('label[for="growthNote"]').textContent=weight?'备注（选填）':'今天的小事 *';});
    document.querySelector('#backTimeline').addEventListener('click',()=>timeline(petId));
    const form=document.querySelector('#growthForm');let saved=false;
    form.addEventListener('submit',e=>{e.preventDefault();if(saved)return;try{store.saveEvent(petId,Object.fromEntries(new FormData(form)),id);saved=true;timeline(petId);toast('成长记录已保存');}catch(error){document.querySelector('#growthError').textContent=error.message;}});
  }
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.growthOpen)timeline(b.dataset.growthOpen);if(b.dataset.growthNew)editor(b.dataset.growthNew);if(b.dataset.growthEdit)editor(b.dataset.growthPet,b.dataset.growthEdit);if(b.dataset.growthDelete){const petId=b.dataset.growthPet,id=b.dataset.growthDelete;modal('<h2>删除这条成长记录？</h2><p>删除后不能恢复；若已选入纪念页，对应回忆也会一并移除。</p><button class="primary" id="confirmGrowthDelete">确认删除记录</button><button class="secondary" id="keepGrowth">保留记录</button>');document.querySelector('#keepGrowth').addEventListener('click',()=>timeline(petId));document.querySelector('#confirmGrowthDelete').addEventListener('click',()=>{try{store.removeEvent(petId,id);timeline(petId);toast('记录已删除');}catch(error){toast(error.message);}});}});
})();

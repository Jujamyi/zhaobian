(function(){
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const store=Pets.createStore({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
  function profile(art){
    let pets;try{pets=store.list();}catch(e){return '<div class="soft"><h3>档案暂时无法读取</h3><p>'+escape(e.message)+'</p><p>原始数据未被覆盖。请勿清理浏览器数据。</p></div>';}
    return '<div class="profile"><span class="avatar">☀</span><div><h2>我的毛孩子</h2><small>演示账号 · 档案仅保存在当前浏览器</small></div></div><button class="primary" data-pet-new>＋ 添加宠物档案</button>'+(pets.length?pets.map(p=>`<div class="soft"><div class="petrow">${art(p.species==='dog'?'dog':'cat')}<div><h3>${escape(p.name)}</h3><p>${p.species==='dog'?'狗狗':'猫咪'} · ${escape(p.breed||'品种未填写')}<br>${p.birthday?'生日 '+escape(p.birthday):'生日未填写'}</p></div></div><div style="display:flex;gap:10px;margin-top:12px"><button class="secondary" data-pet-edit="${escape(p.id)}">编辑档案</button><button class="secondary" data-pet-delete="${escape(p.id)}">删除</button></div></div>`).join(''):'<div class="soft"><h3>从一个名字开始，记录相伴。</h3><p>还没有宠物档案。添加你的第一位毛孩子吧。</p></div>')+'<div class="soft"><p>本轮支持基本资料编辑。成长记录将在下一轮加入。清理浏览器数据会移除本地档案，暂不支持跨设备同步。</p></div><button class="secondary" data-action="favorites">查看本次演示收藏</button>';
  }
  function editor(id){
    let pet={name:'',species:'dog',breed:'',birthday:''};
    try{if(id){pet=store.list().find(p=>p.id===id);if(!pet)throw new Error('档案已不存在');}}catch(e){toast(e.message);return;}
    modal(`<h2>${id?'编辑':'添加'}宠物档案</h2><form id="petForm"><label for="petName">宠物名字 *</label><input class="search" id="petName" name="name" required maxlength="40" value="${escape(pet.name)}"><label for="petSpecies">物种 *</label><select id="petSpecies" name="species"><option value="dog" ${pet.species==='dog'?'selected':''}>狗狗</option><option value="cat" ${pet.species==='cat'?'selected':''}>猫咪</option></select><label for="petBreed">品种（选填）</label><input class="search" id="petBreed" name="breed" maxlength="40" value="${escape(pet.breed)}"><label for="petBirthday">生日（选填）</label><input class="search" type="date" id="petBirthday" name="birthday" value="${escape(pet.birthday)}"><p id="petError" role="alert" style="color:#b3553a"></p><button class="primary" type="submit">保存档案</button><p>仅保存在此浏览器，不上传资料。</p></form>`);
    const form=document.querySelector('#petForm');let saved=false;
    form.addEventListener('submit',e=>{e.preventDefault();if(saved)return;try{store.save(Object.fromEntries(new FormData(form)),id);saved=true;document.querySelector('#modal').hidden=true;render();toast('宠物档案已保存');}catch(error){document.querySelector('#petError').textContent=error.message;}});
  }
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-pet-new'))editor();if(b.dataset.petEdit)editor(b.dataset.petEdit);if(b.dataset.petDelete){const id=b.dataset.petDelete;modal('<h2>删除这份宠物档案？</h2><p>本轮仅删除基本资料，删除后不能恢复。</p><button class="primary" id="confirmPetDelete">确认删除</button><button class="secondary" data-action="close">保留档案</button>');document.querySelector('#confirmPetDelete').addEventListener('click',()=>{try{store.remove(id);document.querySelector('#modal').hidden=true;render();toast('档案已删除');}catch(error){toast(error.message);}});}});
  window.PetUI={profile};
})();

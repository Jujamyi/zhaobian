(function(){
  const esc=PetUI.escape,store=Community.createStore({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},Zhaobian.posts);
  let category='全部',query='';
  function disclosure(p){return p.commercial==='yes'?'商业合作':'非商业合作';}
  function cards(){
    try{const posts=store.list(category,query);return posts.length?'<div class="grid">'+posts.map(p=>`<button class="card" data-community-view="${esc(p.id)}"><div class="art ${p.color}">${art(p.art)}</div><div class="cardcopy"><span class="tag">${esc(p.category)} · ${disclosure(p)}</span><h3>${esc(p.title)}</h3><div class="byline"><span>${p.own?'我 · 仅本机可见':esc(p.author)+' · 示例'}</span><span>${p.favorite?'♥':'♡'}</span></div></div></button>`).join('')+'</div>':'<div class="soft"><p>暂无相关经验，换个关键词或分享你的第一篇吧。</p></div>';}catch(error){return '<div class="soft"><p>'+esc(error.message)+'</p></div>';}
  }
  function home(){return '<div class="kicker">LITTLE MOMENTS, BIG LOVE</div><h1 class="headline">今天，也要好好陪伴。</h1><input class="search" id="communitySearch" aria-label="搜索社区经验" placeholder="搜索标题或正文" value="'+esc(query)+'"><div class="hero"><small>THE EVERYDAY COLLECTION</small><h2>它的小日子，<br>你的大幸福。</h2>'+art('dog')+'</div><div class="chips">'+['全部',...Community.categories].map(c=>`<button class="chip ${c===category?'active':''}" data-community-category="${c}">${c}</button>`).join('')+'</div><div class="sectiontitle">真实经验，从分享开始 <button class="publish" data-community-new>＋ 分享经验</button></div><p class="badge">本地演示 · 内容仅本机可见 · 未经线上审核</p><div id="communityCards">'+cards()+'</div>';}
  function detail(id){try{const p=store.list().find(p=>p.id===id);if(!p)throw new Error('内容已不存在');modal(`<span class="tag">${esc(p.category)} · ${disclosure(p)} · ${p.own?'仅本机可见':'模拟内容'}</span><h2>${esc(p.title)}</h2>${p.usageDays?`<p>使用时长：${p.usageDays} 天</p>`:''}<p style="white-space:pre-wrap">${esc(p.text)}</p><button class="primary" data-community-favorite="${esc(id)}">${p.favorite?'♥ 取消收藏':'♡ 收藏经验'}</button>${p.own?`<button class="secondary" data-community-edit="${esc(id)}">编辑经验</button> <button class="secondary" data-community-delete="${esc(id)}">删除经验</button>`:''}`);}catch(error){toast(error.message);}}
  function editor(id){
    let p={title:'',text:'',category:'饮食日记',commercial:'',usageDays:''};
    try{if(id){p=store.list().find(p=>p.id===id&&p.own);if(!p)throw new Error('只能编辑自己发布的经验');}}catch(error){toast(error.message);return;}
    modal(`<h2>${id?'编辑':'分享'}养宠经验</h2><form id="communityForm"><label for="postTitle">标题 *</label><input class="search" id="postTitle" name="title" maxlength="80" required value="${esc(p.title)}"><label for="postCategory">分类 *</label><select id="postCategory" name="category">${Community.categories.map(c=>`<option ${c===p.category?'selected':''}>${c}</option>`).join('')}</select><label for="postBody">正文 *</label><textarea class="search" id="postBody" name="text" rows="5" maxlength="6000" required>${esc(p.text)}</textarea><div id="usageFields" ${p.category==='用品实测'?'':'hidden'}><label for="usageDays">使用天数 *</label><input class="search" id="usageDays" name="usageDays" type="number" min="1" max="36500" step="1" value="${p.usageDays??''}"></div><label for="commercial">是否存在商业合作 *</label><select id="commercial" name="commercial" required><option value="">请选择</option><option value="no" ${p.commercial==='no'?'selected':''}>无商业合作</option><option value="yes" ${p.commercial==='yes'?'selected':''}>有商业合作</option></select><p id="postError" role="alert" style="color:#b3553a"></p><button class="primary" type="submit">保存到本机社区</button><p>这是本地发布演示，不上传或对其他用户公开。关闭编辑窗口会放弃未保存内容。</p></form>`);
    document.querySelector('#postCategory').addEventListener('change',e=>document.querySelector('#usageFields').hidden=e.target.value!=='用品实测');
    const form=document.querySelector('#communityForm');let saved=false;
    form.addEventListener('submit',e=>{e.preventDefault();if(saved)return;try{store.save(Object.fromEntries(new FormData(form)),id);saved=true;category='全部';query='';document.querySelector('#modal').hidden=true;render();toast('经验已保存到本机');}catch(error){document.querySelector('#postError').textContent=error.message;}});
  }
  function favorites(){try{const list=store.list().filter(p=>p.favorite);modal('<h2>我的社区收藏</h2>'+(list.length?list.map(p=>`<button class="card soft" data-community-view="${esc(p.id)}">${esc(p.title)}</button>`).join(''):'<p>还没有收藏，去社区发现喜欢的经验吧。</p>'));}catch(error){toast(error.message);}}
  document.addEventListener('input',e=>{if(e.target.id==='communitySearch'){query=e.target.value;document.querySelector('#communityCards').innerHTML=cards();}});
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;try{
    if(b.hasAttribute('data-community-new'))editor();
    if(b.dataset.communityCategory){category=b.dataset.communityCategory;render();}
    if(b.dataset.communityView)detail(b.dataset.communityView);
    if(b.dataset.communityEdit)editor(b.dataset.communityEdit);
    if(b.dataset.communityFavorite){store.toggleFavorite(b.dataset.communityFavorite);render();detail(b.dataset.communityFavorite);}
    if(b.hasAttribute('data-community-favorites'))favorites();
    if(b.dataset.communityDelete){const id=b.dataset.communityDelete;modal('<h2>删除这篇本地经验？</h2><p>删除后无法恢复，同时移除对应收藏。</p><button class="primary" id="confirmPostDelete">确认删除经验</button><button class="secondary" data-action="close">暂不删除</button>');document.querySelector('#confirmPostDelete').addEventListener('click',()=>{try{store.remove(id);document.querySelector('#modal').hidden=true;render();toast('经验已删除');}catch(error){toast(error.message);}});}
  }catch(error){toast(error.message);}});
  window.CommunityUI={home,favorites};
})();

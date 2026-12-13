const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const P=require('../demo/pets');
const root=path.resolve(__dirname,'..');
function view(store){let click,html='';const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const context={localStorage:{getItem:()=>null,setItem:()=>{}},PetPlanet:require('../demo/planet'),PetUI:{store,escape},window:{},document:{addEventListener:(name,handler)=>{if(name==='click')click=handler;}},modal:s=>{html=s;},toast:()=>{}};vm.runInNewContext(fs.readFileSync(path.join(root,'demo/memorial-ui.js'),'utf8'),context);return {home:()=>context.window.MemorialUI.home(),open:id=>{click({target:{closest:()=>({dataset:{memorialView:id},hasAttribute:()=>false})}});return html;}};}
test('styled memorial renders real text and both memory types safely without writing',()=>{
 let raw=null,writes=0;const store=P.createStore({getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++;}});const pet=store.save({name:'<米粒>',species:'cat'})[0];store.saveEvent(pet.id,{type:'daily',date:'2026-01-01',note:'<script>alert(1)</script>\n一起晒太阳'});store.saveEvent(pet.id,{type:'weight',date:'2026-01-02',weight:4.25,note:'健康长大'});const page=store.saveMemorial(pet.id,{title:'"我们的回忆" <img src=x>',message:'第一行\n第二行 & 陪伴',eventIds:store.events(pet.id).map(e=>e.id)});const before=raw,count=writes,v=view(store),html=v.open(page.id);
 assert.ok(html.includes('&lt;img src=x&gt;'));assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('给 &lt;米粒&gt; 的一封信'));assert.ok(html.includes('第一行\n第二行 &amp; 陪伴'));assert.ok(html.includes('4.25 kg'));assert.ok(html.includes('2 条回忆'));assert.ok(html.includes('私密'));assert.ok(v.home().includes('1 份珍藏'));assert.equal(raw,before);assert.equal(writes,count);
});
test('empty memorial and empty gallery show honest guidance without invented memories',()=>{
 let raw=null;const store=P.createStore({getItem:()=>raw,setItem:(k,v)=>{raw=v;}});const v=view(store);assert.ok(v.home().includes('去添加宠物'));const pet=store.save({name:'米粒',species:'dog'})[0];assert.ok(v.home().includes('还没有纪念页'));const page=store.saveMemorial(pet.id,{title:'回忆'});const html=v.open(page.id);assert.ok(html.includes('0 条回忆'));assert.ok(html.includes('回忆可以慢慢整理'));assert.ok(html.includes('把想说的话，慢慢写下来。'));assert.doesNotMatch(html,/\d+(?:\.\d+)? kg/);
});
test('browser and native memorial presentation styles remain identical and local',()=>{
 const browser=fs.readFileSync(path.join(root,'demo/memorial.css'),'utf8').replace(/\r\n/g,'\n');const native=fs.readFileSync(path.join(root,'miniprogram/shared/memorial.wxss'),'utf8').replace(/\r\n/g,'\n');assert.equal(browser,native);assert.ok(!/https?:\/\//.test(browser));
});

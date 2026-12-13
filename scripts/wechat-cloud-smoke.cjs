// Explicit simulator check. Uses only unique fixtures; never migrates local data.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const automator=require(process.env.WECHAT_AUTOMATOR_DIR||'C:/Users/ASUS/AppData/Local/Temp/zhaobian-wechat-runtime/node_modules/miniprogram-automator');
const config=require('../miniprogram/shared/cloud-config');
const mode=process.env.WECHAT_CLOUD_MODE||'permissions';
const out=path.resolve('artifacts/wechat-smoke/cloud-'+mode+'.json');
const marker='cloud-'+Date.now().toString(36);
let mp,createdId,originalStyle,lastTestStyle;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function bounded(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(new Error('SDK timeout')),20000))]);}finally{clearTimeout(timer);}}
async function state(){return bounded(mp.evaluate(()=>{const p=getCurrentPages().slice(-1)[0];return {route:p.route,...p.data};}));}
async function untilDone(){for(let i=0;i<100;i++){const s=await state();if(!s.busy)return s;await wait(300);}throw new Error('Cloud request timeout');}
async function method(name,arg){await bounded(mp.evaluate((name,arg)=>{const p=getCurrentPages().slice(-1)[0];p[name](arg);return true;},name,arg));return untilDone();}
async function request(action,data={}){
  await bounded(mp.evaluate((config,action,data)=>{const p=getCurrentPages().slice(-1)[0];p.setData({busy:true,probe:null});wx.cloud.init({env:config.envId,traceUser:false});wx.cloud.callFunction({name:config.functionName,data:{...data,action}}).then(r=>p.setData({busy:false,probe:r.result}),e=>p.setData({busy:false,probe:{ok:false,message:String(e.errMsg||e.message)}}));return true;},config,action,data));
  return (await untilDone()).probe;
}
(async()=>{const report={mode,checks:[],device:'simulator',startedAt:new Date().toISOString()};try{
  mp=await bounded(automator.connect({wsEndpoint:'ws://localhost:9420'}));await bounded(mp.navigateTo('/pages/account/index'));await wait(500);
  if(mode==='permissions'){
    await bounded(mp.evaluate((env,marker)=>{const p=getCurrentPages().slice(-1)[0];p.setData({busy:true,probe:null});wx.cloud.init({env,traceUser:false});const col=wx.cloud.database().collection('zhaobian_pet_accounts_v1');const result={};const error=e=>String(e.errCode||e.code||'')+' '+String(e.errMsg||e.message||'');
      col.where({_id:marker}).limit(1).get().then(()=>{result.read='ALLOWED';},e=>{result.read=error(e);}).then(()=>col.doc(marker).set({data:{probe:true}}).then(()=>{result.write='ALLOWED';return col.doc(marker).remove().then(()=>{result.cleanup='removed';},e=>{result.cleanup=error(e);});},e=>{result.write=error(e);})).then(()=>p.setData({busy:false,probe:result}),e=>p.setData({busy:false,probe:{error:error(e)}}));return true;},config.envId,marker));
    report.result=(await untilDone()).probe;assert.match(report.result.read,/permission.?denied|DATABASE_PERMISSION_DENIED/i);assert.match(report.result.write,/permission.?denied|DATABASE_PERMISSION_DENIED/i);report.checks.push('direct client read and write both denied');
  }else if(mode==='identity'){
    const s=await method('login');assert.equal(s.loggedIn,true,s.error);assert.equal(s.error,'');report.checks.push('trusted WeChat identity');report.storageEnabled=s.storageEnabled;
  }else if(mode==='portrait'){
    let s=await method('login');assert.equal(s.loaded,true,s.error);
    await method('edit',{currentTarget:{dataset:{}}});
    await wait(500);
    await bounded(mp.evaluate(marker=>{
      const p=getCurrentPages().slice(-1)[0];
      p.setData({busy:true,name:marker,sex:'female',birthday:'2023-01-01',arrived:'2024-02-29'});
      wx.createSelectorQuery().in(p).select('#avatarCanvas').node(r=>{
        if(!r||!r.node){p.setData({busy:false,error:'No canvas'});return;}
        const canvas=r.node;canvas.width=220;canvas.height=180;
        const ctx=canvas.getContext('2d');ctx.fillStyle='#ffce8b';ctx.fillRect(0,0,220,180);
        ctx.fillStyle='#305b4b';ctx.fillRect(55,35,110,110);
        wx.canvasToTempFilePath({canvas,success:x=>p.preparePhoto(x.tempFilePath),fail:e=>p.setData({busy:false,error:e.errMsg})},p);
      }).exec();return true;
    },marker));
    s=await untilDone();assert.equal(s.error,'');assert.ok(s.avatar.startsWith('/9j/'));const avatar=s.avatar;
    report.checks.push('canvas thumbnail');
    s=await method('save');assert.equal(s.error,'');const pet=s.pets.find(p=>p.name===marker);assert.ok(pet);createdId=pet.id;
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/account/index'));s=await method('login');
    const item=s.pets.find(p=>p.id===createdId);assert.ok(item.avatar===avatar&&item.age&&item.days&&item.sex==='female');
    report.checks.push('cloud portrait and dates reload');
    const who=await request('identity');
    const removed=await request('remove',{id:createdId,expectedUserId:who.userId,expectedRevision:s.revision});
    assert.equal(removed.ok,true,removed.message);createdId=null;report.checks.push('remove test pet');
    await bounded(mp.switchTab('/pages/profile/index'));await wait(500);
    s=await untilDone();assert.equal(s.unified,true);report.checks.push('unified profile tab');
  }else{
    let s=await method('login');assert.equal(s.loggedIn,true,s.error);assert.equal(s.loaded,true,s.error);assert.equal(s.error,'');report.checks.push('trusted identity and list');
    await method('edit',{currentTarget:{dataset:{}}});await bounded(mp.evaluate(marker=>{getCurrentPages().slice(-1)[0].setData({name:marker,breed:'模拟器临时验收',birthday:'',speciesIndex:0});return true;},marker));s=await method('save');assert.equal(s.error,'');const own=s.pets.find(p=>p.name===marker);assert.ok(own);createdId=own.id;report.checks.push('create cloud pet');
    await method('edit',{currentTarget:{dataset:{id:createdId}}});await bounded(mp.evaluate(marker=>{getCurrentPages().slice(-1)[0].setData({name:marker+'改'});return true;},marker));s=await method('save');assert.equal(s.error,'');
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/account/index'));s=await method('login');assert.ok(s.pets.some(p=>p.id===createdId&&p.name===marker+'改'));report.checks.push('edit and page reload persist');
    await bounded(mp.navigateTo('/pages/cloud-growth/index?petId='+encodeURIComponent(createdId)));s=await untilDone();assert.equal(s.loadError,false,s.error);
    await method('add');await bounded(mp.evaluate(()=>{getCurrentPages().slice(-1)[0].setData({note:'云端日常验收'});return true;}));s=await method('save');assert.equal(s.error,'');const daily=s.events.find(e=>e.note==='云端日常验收');assert.ok(daily);
    await method('add');await bounded(mp.evaluate(()=>{getCurrentPages().slice(-1)[0].setData({typeIndex:1,weight:'4.25',note:'体重验收'});return true;}));s=await method('save');assert.equal(s.error,'');const weight=s.events.find(e=>e.note==='体重验收');assert.equal(weight.weight,4.25);
    await method('edit',{currentTarget:{dataset:{id:weight.id}}});await bounded(mp.evaluate(()=>{getCurrentPages().slice(-1)[0].setData({weight:'4.50'});return true;}));s=await method('save');assert.equal(s.error,'');
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/cloud-growth/index?petId='+encodeURIComponent(createdId)));s=await untilDone();assert.ok(s.events.some(e=>e.id===weight.id&&e.weight===4.5));report.checks.push('daily and weight create edit and reload');
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/cloud-memorial/index?petId='+encodeURIComponent(createdId)));s=await untilDone();assert.equal(s.loadError,false,s.error);
    await bounded(mp.evaluate(id=>{getCurrentPages().slice(-1)[0].setData({title:'验收纪念页',message:'云端纪念文字',eventIds:[id]});return true;},weight.id));s=await method('preview');assert.equal(s.mode,'preview');s=await method('save');assert.equal(s.error,'');assert.equal(s.record.memories.length,1);
    await method('edit');await bounded(mp.evaluate(()=>{getCurrentPages().slice(-1)[0].setData({message:'修改后的纪念文字'});return true;}));s=await method('save');assert.equal(s.error,'');
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/cloud-memorial/index?petId='+encodeURIComponent(createdId)));s=await untilDone();assert.equal(s.record.message,'修改后的纪念文字');assert.equal(s.record.memories[0].weight,4.5);report.checks.push('memorial preview save edit and reload');
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/cloud-planet/index'));s=await untilDone();assert.equal(s.loadError,false,s.error);originalStyle=s.appearance;report.originalStyle=originalStyle;fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));lastTestStyle={version:1,theme:originalStyle.theme==='night'?'dusk':'night',decoration:originalStyle.decoration};
    s=await method('chooseStyle',{currentTarget:{dataset:{field:'theme',value:lastTestStyle.theme}}});assert.equal(s.styleError,'');assert.equal(s.appearance.theme,lastTestStyle.theme);
    await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/cloud-planet/index'));s=await untilDone();assert.equal(s.appearance.theme,lastTestStyle.theme);const node=s.memorials.find(m=>m.petId===createdId);assert.ok(node);await method('view',{currentTarget:{dataset:{id:node.id}}});for(let i=0;i<100;i++){s=await state();if(s.route==='pages/cloud-memorial/index'&&!s.busy&&s.record)break;await wait(200);}assert.equal(s.route,'pages/cloud-memorial/index');assert.equal(s.error,'');assert.equal(s.record.petId,createdId);report.checks.push('cloud planet style reload and linked memorial');await bounded(mp.navigateBack());await bounded(mp.navigateBack());await bounded(mp.navigateTo('/pages/cloud-memorial/index?petId='+encodeURIComponent(createdId)));s=await untilDone();
    const who=await request('identity');let latest=await request('list',{expectedUserId:who.userId});let removed=await request('removeEvent',{expectedUserId:who.userId,petId:createdId,id:daily.id,expectedRevision:latest.revision});assert.equal(removed.ok,true,removed.message);assert.ok(!removed.events.some(e=>e.id===daily.id));report.checks.push('remove cloud growth record');
    await bounded(mp.navigateBack());s=await method('refresh');
    const identity=await request('identity');let r=await request('remove',{id:createdId,expectedUserId:identity.userId,expectedRevision:s.revision});assert.equal(r.ok,true,r.message);createdId=null;assert.ok(!r.pets.some(p=>p.id===own.id));report.checks.push('remove own fixture');
  }
  report.status='passed';console.log(JSON.stringify(report));
}catch(e){report.status='failed';report.error=e.message;console.error(e.stack);process.exitCode=1;}
finally{
  if(mp&&originalStyle&&lastTestStyle){try{const who=await request('identity');const state=await request('list',{expectedUserId:who.userId});if(JSON.stringify(state.planetStyle)===JSON.stringify(lastTestStyle)){const restored=await request('savePlanetStyle',{expectedUserId:who.userId,input:originalStyle,expectedRevision:state.revision});report.styleCleanup=restored.ok?'restored':restored.code;}else report.styleCleanup='skipped concurrent change';}catch(e){report.styleCleanup=e.message;process.exitCode=1;}}
  if(mp&&createdId){try{const identity=await request('identity');const current=await request('list',{expectedUserId:identity.userId});const r=await request('remove',{id:createdId,expectedUserId:identity.userId,expectedRevision:current.revision});report.cleanup=r.ok?'removed own fixture':r.code;}catch(e){report.cleanup=e.message;}}
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));if(mp)mp.disconnect();
}})();

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Backup=require('../demo/backup'),Pets=require('../demo/pets');
function setup(platform,overrides={}){const data=new Map(),files=new Map();let p,confirmation;const calls={disk:0,share:0,clipboard:''};const adapter={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const store=Pets.createStore(adapter),pet=store.save({name:'米粒',species:'cat'})[0];const wx={getStorageSync:adapter.getItem,setStorageSync:adapter.setItem,getDeviceInfo:()=>({platform}),canIUse:()=>true,env:{USER_DATA_PATH:'wxfile://usr'},getFileSystemManager:()=>({writeFile:o=>{files.set(o.filePath,o.data);o.success();}}),saveFileToDisk:o=>{calls.disk++;o.success();},shareFileMessage:o=>{calls.share++;o.success();},setClipboardData:o=>{calls.clipboard=o.data;o.success();},showModal:o=>{confirmation=o;},...overrides};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../miniprogram/pages/backup/index.js'),'utf8'),{require:()=>Backup,wx,Page:page=>{p=page;}});p.setData=function(update){Object.assign(this.data,update);};p.onLoad();return {p,wx,calls,store,pet,adapter,confirmation:()=>confirmation};}
test('phones never select PC file save even when canIUse reports it available',()=>{
 for(const platform of ['ios','android','ohos','unknown']){const f=setup(platform);f.p.exportBackup();f.p.saveExport();assert.equal(f.calls.disk,0);assert.equal(f.calls.share,1);assert.equal(f.p.data.exportAction,'发送备份文件');assert.equal(f.p.data.error,'');}
});
test('desktop selects disk save and unsupported or thrown file APIs show a usable alternative',()=>{
 for(const platform of ['windows','mac','devtools']){const f=setup(platform);f.p.exportBackup();f.p.saveExport();assert.equal(f.calls.disk,1);assert.equal(f.calls.share,0);}
 for(const api of [undefined,()=>{throw new Error('not supported');},o=>o.fail({errMsg:'shareFileMessage:fail not supported'})]){const f=setup('ios',{shareFileMessage:api});f.p.exportBackup();assert.doesNotThrow(()=>f.p.saveExport());assert.match(f.p.data.error,/复制备份文本/);}
 const f=setup('ios',{shareFileMessage:o=>o.fail({errMsg:'shareFileMessage:fail cancel'})});f.p.exportBackup();f.p.saveExport();assert.equal(f.p.data.error,'');assert.match(f.p.data.notice,/已取消/);
});
test('copy fallback works without file generation and pasted backup requires preview and confirmation',()=>{
 const f=setup('ios'),before=f.adapter.getItem(Pets.key);f.p.copyBackupText();assert.equal(Backup.parse(f.calls.clipboard).data.records.pets[0].name,'米粒');assert.equal(f.adapter.getItem(Pets.key),before);f.store.save({name:'改过的名字',species:'cat'},f.pet.id);f.p.toggleTextImport();f.p.textField({detail:{value:f.calls.clipboard}});f.p.previewText();assert.equal(f.p.data.preview.pets,1);assert.equal(f.store.list()[0].name,'改过的名字');f.p.confirmRestore();f.confirmation().success({confirm:false});assert.equal(f.store.list()[0].name,'改过的名字');f.p.confirmRestore();f.confirmation().success({confirm:true});assert.equal(f.store.list()[0].name,'米粒');assert.match(f.p.data.notice,/恢复成功/);
});
test('failed file writes still allow copying while invalid or edited pasted data cannot restore',()=>{
 const f=setup('ios',{getFileSystemManager:()=>({writeFile:o=>o.fail()})});const before=f.adapter.getItem(Pets.key);f.p.exportBackup();assert.equal(f.p.data.busy,false);assert.match(f.p.data.error,/复制备份文本/);f.p.copyBackupText();assert.equal(Backup.parse(f.calls.clipboard).data.records.pets.length,1);f.p.textField({detail:{value:f.calls.clipboard}});f.p.previewText();assert.ok(f.p.pending);f.p.textField({detail:{value:'invalid'}});assert.equal(f.p.pending,null);assert.equal(f.p.data.preview,null);f.p.previewText();assert.ok(f.p.data.error);assert.equal(f.adapter.getItem(Pets.key),before);
});

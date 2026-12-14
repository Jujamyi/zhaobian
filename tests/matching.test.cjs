const {test}=require('node:test');const assert=require('node:assert/strict');
const M=require('../demo/matching');
const answers={housing:'yes',family:'yes',allergy:'no',area:'60',children:'no',minutes:'120',walk:'90',budget:'1500',travel:'no',backup:'yes',preference:'either',experience:'experienced',existing:'none'};
function setup(){const data={};const adapter={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;}};return {data,adapter,store:M.createStore(adapter)};}
test('questionnaire steps have unique required fields and validate step independently',()=>{
 const fields=M.steps.flatMap(s=>s.fields);assert.equal(fields.length,13);assert.equal(new Set(fields.map(f=>f.id)).size,13);
 assert.throws(()=>M.validate({}));M.validate(Object.fromEntries(M.steps[0].fields.map(f=>[f.id,answers[f.id]])),0);
 for(const f of fields)assert.throws(()=>M.validate({...answers,[f.id]:'invalid'}));
});
test('hard conditions win over preference and unknown answers never become satisfied',()=>{
 for(const change of [{housing:'no'},{family:'no'},{allergy:'yes'},{travel:'yes',backup:'no'}]){const r=M.evaluate({...answers,...change,preference:'dog'});assert.equal(r.outcome,'defer');assert.equal(r.candidates.length,0);assert.ok(r.reasons.length);}
 const incomplete=M.evaluate({...answers,area:'unknown'});assert.equal(incomplete.outcome,'incomplete');assert.equal(incomplete.candidates.length,0);
 assert.equal(M.evaluate({...answers,housing:'no',area:'unknown'}).outcome,'defer');
});
test('time walking and budget exclude candidates instead of filling slots',()=>{
 assert.equal(M.evaluate({...answers,minutes:'15'}).candidates.length,0);assert.equal(M.evaluate({...answers,budget:'200'}).outcome,'defer');
 const r=M.evaluate({...answers,walk:'0'});assert.equal(r.candidates.length,1);assert.equal(r.candidates[0].species,'cat');
 const low=M.evaluate({...answers,budget:'600'});assert.equal(low.candidates.length,2);
});
test('weighted scoring is deterministic and includes explanations and preparation',()=>{
 assert.equal(M.weightedScore({space:80,time:60,budget:100,experience:70,preference:90}),79);
 assert.deepEqual(M.evaluate(answers),M.evaluate(answers));const result=M.evaluate(answers);assert.equal(result.candidates.length,3);
 for(const c of result.candidates){assert.ok(c.score>=0&&c.score<=100);assert.equal(c.dimensions.length,5);assert.ok(c.reasons.length);assert.ok(c.concerns.length);}
 assert.ok(result.preparation.length);assert.equal(result.ruleVersion,M.version);
});
test('drafts and history survive reload without replacing old result snapshots',()=>{
 const {store,adapter}=setup();store.draft({housing:'yes'},0);assert.equal(M.createStore(adapter).read().draft.answers.housing,'yes');
 store.draft(answers,2);const first=store.save(answers);store.save({...answers,housing:'no'});
 const reload=M.createStore(adapter).read();assert.equal(reload.history.length,2);assert.deepEqual(reload.history[1],first);assert.equal(reload.history[0].result.outcome,'defer');
 store.remove(first.id);assert.equal(store.read().history.length,1);assert.equal(store.read().draft.answers.housing,'no');
});
test('storage errors preserve saved state and corrupt data is not overwritten',()=>{
 const {store,adapter,data}=setup();store.save(answers);const original=data[M.key];adapter.setItem=()=>{throw new Error('quota');};assert.throws(()=>store.draft({housing:'no'},0));assert.equal(data[M.key],original);
 data[M.key]='bad';assert.throws(()=>store.save(answers));assert.equal(data[M.key],'bad');
 const broken=JSON.parse(original);broken.history[0].result.reasons=null;data[M.key]=JSON.stringify(broken);assert.throws(()=>store.read());
});
test('history capacity requires explicit removal rather than silently dropping records',()=>{
 const {store}=setup();for(let i=0;i<20;i++)store.save(answers);const before=store.read();assert.throws(()=>store.save(answers));assert.deepEqual(store.read(),before);store.remove(before.history[0].id);store.save(answers);assert.equal(store.read().history.length,20);
});
test('native questionnaire restores draft and saves a result using actual controller',()=>{
 const {store,adapter}=setup();store.draft(answers,2);let page;
 global.Page=p=>{page=p;};global.wx={getStorageSync:adapter.getItem,setStorageSync:adapter.setItem};
 const file=require.resolve('../miniprogram/pages/match/index');delete require.cache[file];
 try{require(file);page.setData=function(v){Object.assign(this.data,v);};page.onLoad();assert.equal(page.data.step,2);page.next();assert.equal(page.data.view,'result');assert.equal(page.data.record.result.outcome,'matched');assert.equal(store.read().history.length,1);page.adjust();assert.equal(page.data.step,0);assert.equal(page.data.answers.housing,'yes');}
 finally{delete global.Page;delete global.wx;delete require.cache[file];}
});
test('browser and native matching rules match',()=>{
 const fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');assert.equal(read('demo/matching.js'),read('miniprogram/shared/matching.js'));
});
test('card quiz restores exact question, handles back, double taps and explicit final save',()=>{
 const {store,adapter}=setup();let page;
 global.Page=p=>{page=p;};global.wx={getStorageSync:adapter.getItem,setStorageSync:adapter.setItem};
 const file=require.resolve('../miniprogram/pages/match/index');
 function load(){delete require.cache[file];require(file);page.setData=function(v){Object.assign(this.data,v);};page.onLoad();}
 const choose=value=>page.choose({currentTarget:{dataset:{id:page.data.questionId,value}}});
 try{
   load();choose('no');choose('yes');assert.equal(page.data.answers.housing,'no');page.onHide();assert.equal(page.data.index,1);
   load();assert.equal(page.data.questionId,'family');page.prev();page.finish();assert.equal(page.data.selected,'no');
   for(const field of M.steps.flatMap(s=>s.fields)){assert.equal(page.data.questionId,field.id);choose(answers[field.id]);page.finish();}
   assert.equal(store.read().history.length,0);assert.equal(page.data.index,12);page.next();page.next();assert.equal(store.read().history.length,1);
   page.adjust();assert.equal(page.data.index,0);assert.equal(page.data.selected,answers.housing);
   global.wx.setStorageSync=()=>{throw Error('写入失败');};choose('no');assert.equal(page.data.index,0);assert.equal(page.data.selected,answers.housing);assert.match(page.data.error,/写入失败/);
 }finally{delete global.Page;delete global.wx;delete require.cache[file];}
});

test('sample reports balance monthly costs and reflect household details',()=>{
 const result=M.evaluate({...answers,children:'yes',existing:'cat',experience:'new',travel:'yes',budget:'600'});
 assert.equal(result.candidates.length,2);
 for(const c of result.candidates){
   assert.equal(c.food+c.supplies,c.monthly);
   assert.equal(c.monthly+c.remaining,600);
   assert.ok(c.remaining>=0);
   assert.ok(c.reasons.some(r=>r.includes('60 ㎡')));
   assert.deepEqual(c.plan.map(item=>item.label),['接宠前','每一天','离家时','家人','多宠']);
   assert.ok(c.reasons.some(r=>r.includes('少 3 分')));
   assert.ok(c.reasons.some(r=>r.includes('低于评分目标')));
   assert.match(c.plan[0].text,/首次/);
   assert.match(c.plan[2].text,/出差/);
   assert.match(c.plan[4].text,/猫咪/);
 }
 assert.equal(new Set(M.evaluate(answers).candidates.map(c=>c.breed)).size,3);
 assert.equal(M.evaluate({...answers,budget:'unknown'}).candidates.length,0);
});
test('report preview leaves current draft and legacy history untouched',()=>{
 const {store,adapter,data}=setup();
 const record=store.save(answers);
 const legacy=store.read();
 legacy.history[0].result.ruleVersion='demo-rules-1';
 for(const c of legacy.history[0].result.candidates){
   for(const field of ['breed','monthly','food','supplies','remaining','plan'])delete c[field];
 }
 data[M.key]=JSON.stringify(legacy);
 store.draft({housing:'yes'},0,'family');
 const before=data[M.key];
 let page;
 global.Page=p=>{page=p;};
 global.wx={getStorageSync:adapter.getItem,setStorageSync:adapter.setItem};
 const file=require.resolve('../miniprogram/pages/match/index');
 delete require.cache[file];
 try{
   require(file);
   page.setData=v=>Object.assign(page.data,v);
   page.onLoad();
   page.previewReport();
   assert.equal(page.data.preview,true);
   assert.equal(page.data.candidate.breed,'比熊犬');
   page.selectCandidate({currentTarget:{dataset:{index:1}}});
   assert.equal(page.data.candidate,page.data.record.result.candidates[1]);
   page.back();
   assert.equal(page.data.questionId,'family');
   page.showRecord({currentTarget:{dataset:{id:record.id}}});
   assert.equal(page.data.preview,false);
   assert.equal(page.data.selectedIndex,0);
   assert.equal(page.data.candidate.breed,undefined);
   assert.equal(page.data.record.result.ruleVersion,'demo-rules-1');
   assert.equal(data[M.key],before);
 }finally{delete global.Page;delete global.wx;delete require.cache[file];}
});

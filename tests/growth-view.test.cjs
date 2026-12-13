const test=require('node:test');
const assert=require('node:assert/strict');
const {trend,present,methods}=require('../miniprogram/shared/growth-view');
const weight=(date,weight)=>({type:'weight',date,weight});
const daily=date=>({type:'daily',date,note:'5 kg'});
const tap=dataset=>({currentTarget:{dataset}});
function journal(events){
  return {...methods,data:present(events),setData(data){Object.assign(this.data,data)}};
}

test('daily notes never imply weight, one day shows the rounded mean without a line',()=>{
  const note=daily('2026-12-01');
  assert.equal(trend([note]),null);
  const graph=trend([note,weight(note.date,4.11),weight(note.date,4.12)]);
  assert.equal(graph.focus.weight,4.12);
  assert.equal(graph.focus.count,2);
  assert.equal(graph.focus.x,276);
  assert.deepEqual(graph.lines,[]);
});

test('chart uses latest seven distinct dates and keeps flat and extreme lines in bounds',()=>{
  const records=Array.from({length:8},(_,i)=>weight('2026-11-0'+(8-i),4));
  const flat=trend(records);
  assert.deepEqual(flat.points.map(p=>p.label),['11/02','11/03','11/04','11/05','11/06','11/07','11/08']);
  assert.equal(flat.lines.length,6);
  assert.ok(flat.lines.every(l=>l.angle===0));
  const graph=trend([weight('2026-11-01',0.01),weight('2026-11-02',300)]);
  assert.ok(graph.points.every(p=>p.y>=0&&p.y<=180));
  assert.ok(graph.lines[0].angle<0);
});

test('filter regroups months without changing the selected reading or source records',()=>{
  const records=[daily('2025-12-31'),weight('2026-01-03',4),daily('2026-01-02'),daily('2026-01-01'),weight('2026-02-01',5)];
  const original=JSON.stringify(records);
  const page=journal(records);
  page.selectPoint(tap({date:'2026-01-03'}));
  page.filterEvents(tap({filter:'daily'}));
  assert.equal(page.data.shownCount,3);
  assert.deepEqual(page.data.events.filter(e=>e.visible).map(e=>e.heading),['2026年01月','','2025年12月']);
  assert.equal(page.data.trend.focus.weight,4);
  page.filterEvents(tap({filter:'all'}));
  assert.equal(page.data.shownCount,5);
  assert.equal(JSON.stringify(records),original);
});

test('record menu dispatches the chosen action and ignores stale selections',t=>{
  t.after(()=>{delete global.wx});
  let menu;
  global.wx={showActionSheet(options){menu=options}};
  const page=journal([{...daily('2026-12-01'),id:'d'}]);
  const calls=[];
  page.edit=e=>calls.push('edit '+e.currentTarget.dataset.id);
  page.remove=e=>calls.push('remove '+e.currentTarget.dataset.id);
  page.eventMenu(tap({id:'d'}));
  assert.deepEqual(calls,[]);
  menu.success({tapIndex:0});
  menu.success({tapIndex:1});
  page.data.events=[];
  menu.success({tapIndex:1});
  assert.deepEqual(calls,['edit d','remove d']);
});

test('album orders photos by date, opens the tapped photo and tracks swipes',()=>{
  const photo='/9j/2Q==';
  const page=journal([{...daily('2026-01-01'),photo},daily('2026-01-02'),{...weight('2026-01-03',3),photo}]);
  page.filterEvents(tap({filter:'album'}));
  assert.deepEqual(page.data.album,[0,2]);
  assert.equal(page.data.photoCount,2);
  assert.equal(page.data.shownCount,2);
  assert.ok(page.data.events.every(e=>!e.visible));
  page.openPhoto(tap({index:2}));
  assert.equal(page.data.previewIndex,1);
  page.changePhoto({detail:{current:0}});
  assert.equal(page.data.previewIndex,0);
  page.closePhoto();
  assert.equal(page.data.previewIndex,-1);
});

test('local photos follow their event and stay out of other pets and memorial snapshots',()=>{
  const Pets=require('../miniprogram/shared/pets');
  let raw;
  const store=Pets.createStore({getItem:()=>raw,setItem:(k,v)=>{raw=v}});
  store.save({species:'cat',name:'咪咪'});
  store.save({species:'dog',name:'豆豆'});
  const [cat,dog]=store.list();
  const input=daily('2026-01-01'),photo='/9j/2Q==';
  store.saveEvent(cat.id,{...input,photo});
  const [event]=store.events(cat.id);
  assert.equal(event.photo,photo);
  assert.deepEqual(store.events(dog.id),[]);
  store.saveEvent(cat.id,input,event.id);
  assert.equal(store.events(cat.id)[0].photo,photo);
  const snapshot=store.previewMemorial(cat.id,{title:'猫',message:'回忆',eventIds:[event.id]});
  assert.equal(snapshot.memories[0].photo,undefined);
  store.removeEvent(cat.id,event.id);
  assert.deepEqual(present(store.events(cat.id)).album,[]);
});

const {reminders,entry,editFields}=require('../miniprogram/shared/growth-view');
const Pets=require('../miniprogram/shared/pets');
function care(name,due,date='2024-02-01',kind='vaccine'){
  return {type:'daily',id:name+date,petId:'a',date,note:'',care:{kind,name,due}};
}
test('health countdown spans leap day and sorts upcoming and overdue reminders',()=>{
  const rows=['2024-03-08','2024-02-28','2024-03-07','2024-02-29'].map(d=>care(d,d));
  const list=reminders(rows,'2024-02-29');
  assert.deepEqual(list.map(r=>r.days),[-1,0,7,8]);
  assert.deepEqual(list.map(r=>r.status),['已逾期 1 天','今天到期','7 天后到期','计划中']);
});
test('new completion retires the same reminder only for that pet, kind and name',()=>{
  const first=care('A','2024-02-20');
  const rows=[care('A','','2024-02-10'),first,{...first,petId:'b'},care('A','2024-03-01','2024-02-10','deworm')];
  assert.equal(reminders(rows).length,2);
  assert.equal(reminders(rows.slice(1)).length,3);
});
test('health forms validate calendar and preserve history when following up',()=>{
  const original=care('体外驱虫','2024-03-01','2024-02-20','deworm');
  const data=editFields(original);
  assert.equal(data.typeIndex,3);
  assert.deepEqual(Pets.validateEvent(entry({...data,date:original.date})).care,original.care);
  for(const patch of [{name:' '},{kind:'unknown'},{due:'2024-02-30'},{due:original.date},{due:'2024-01-31'}])
    assert.throws(()=>Pets.validateEvent({...original,care:{...original.care,...patch}}));
  const page=journal([original,daily('2024-02-18')]);
  page.filterEvents(tap({filter:'health'}));
  assert.equal(page.data.shownCount,1);
  page.add=()=>page.setData({due:'',note:'',photo:''});
  page.followUp(tap({id:original.id}));
  assert.equal(page.data.careName,'体外驱虫');
  assert.equal(page.data.due,'');
  assert.equal(page.data.events[0].care.due,'2024-03-01');
});

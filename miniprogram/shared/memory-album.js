function fromRecord(record, events) {
  const photos = new Map(events.filter(e => e.petId === record.petId && e.photo)
    .map(e => [e.id,'data:image/jpeg;base64,' + e.photo]));
  const slides = record.memories.slice().sort((a,b) => a.date.localeCompare(b.date)).map(m => {
    const label = m.type === 'weight' ? m.weight + ' kg' : m.care ? m.care.name : '';
    return {
      date:m.date, src:photos.get(m.sourceEventId) || '',
      text:[label,m.note === label ? '' : m.note].filter(Boolean).join(' · ')
    };
  });
  slides.unshift({ date:'给 ' + record.petName, text:record.title, src:'' });
  if (record.message) slides.push({ date:'写给 ' + record.petName, text:record.message, src:'' });
  return slides;
}

function example() {
  return [
    {date:'2024.03.16',text:'小满第一次来家里，躲在窗帘后面。',src:'/assets/archive/cat-cover.svg'},
    {date:'2024.06.01',text:'那天，豆包把最喜欢的小球推给了你。',src:'/assets/archive/dog-cover.svg'},
    {date:'2025.03.16',text:'一年了，窗台最暖和的地方，还是留给你。',src:'/assets/archive/cat-cover.svg'},
    {date:'写给小满',text:'那些一起晒过太阳的午后，我都记得。',src:''}
  ];
}
function open(api,record,events){
  const slides=fromRecord(record,events);
  api.navigateTo({
    url:'/pages/memory-album/index?source=memorial',
    success:res=>res.eventChannel.emit('memories',{title:record.title,slides}),
    fail:()=>api.showToast({title:'相册打开失败，请重试',icon:'none'})
  });
}
module.exports={fromRecord,example,open};

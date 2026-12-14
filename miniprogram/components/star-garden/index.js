const samples = [
  { id: 'demo-cat', name: '小满', species: 'cat', demo: true },
  { id: 'demo-dog', name: '豆包', species: 'dog', demo: true }
];

const blooms = [
  { x: 13, y: 414, color: '#ffbd99' }, { x: 85, y: 396, color: '#fff1a6' },
  { x: 22, y: 417, color: '#f8dfa5' }, { x: 92, y: 425, color: '#ffb8bf' },
  { x: 7, y: 377, color: '#eee0ff' }, { x: 76, y: 413, color: '#ffcf93' }
];

const dayLabels = ['自动','白昼','黄昏','夜晚'];
function lightAt(mode,hour) {
  return ['','day','sunset','midnight'][mode] ||
    (hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'sunset' : 'midnight');
}
function readBed(key) {
  if (!key) throw Error('missing account');
  const raw = wx.getStorageSync(key);
  if (raw === '' || raw == null) return {version:1,count:0,letters:[]};
  const bed = JSON.parse(raw);
  if (!bed || bed.version !== 1 || !Number.isInteger(bed.count) || bed.count < 0 ||
      bed.count > blooms.length || !Array.isArray(bed.letters) ||
      bed.letters.some(l => !l || typeof l.body !== 'string' || !l.body.trim() ||
        l.body.length > 300 || !Number.isSafeInteger(l.id) || typeof l.date !== 'string')) throw Error('invalid garden');
  return bed;
}
Component({
  properties: {
    pets: Array, nodes: Array, scope: String, theme: String, decoration: String, paused: Boolean
  },
  data: {
    dayLabels, weatherLabels:['晴天','细雨','初雪'], mode:0, weather:0,
    light: lightAt(0,new Date().getHours()),
    drops:Array.from({length:24},(_,i)=>({x:(i*37)%100,delay:(i*13%40)/10})),
    letters:[], composer:false, draft:'', error:'', inbox:false,
    friends: samples, friend: samples[0], index: 0, flowers: [], sleeping: false, action: '', message: '' },
  observers: {
    'nodes, pets, scope'(nodes, pets, scope) {
      const friends = [];
      for (const node of nodes || []) {
        const pet = (pets || []).find(p => p.id === node.petId);
        if (pet) friends.push({ id: node.id, petId: pet.id, name: pet.name, species: pet.species, demo: false });
      }
      if (!friends.length) friends.push(...samples);
      const index = Math.max(0, friends.findIndex(p => p.id === this.data.friend.id));
      this.clearReaction();
      this.selectFriend(friends, index, scope);
    },
    paused(value) { if (value) this.clearReaction(); }
  },
  lifetimes: {
    attached() { this.startClock(); },
    detached() { this.gone=true; clearTimeout(this.timer); clearInterval(this.clock); }
  },
  pageLifetimes: {
    hide() { clearInterval(this.clock); this.setData({inbox:false,composer:false}); },
    show() { this.startClock(); }
  },
  methods: {
    clearReaction() {
      clearTimeout(this.timer);
      this.setData({action: '', message: ''});
    },
    startClock() {
      clearInterval(this.clock);
      this.updateLight();
      this.clock=setInterval(()=>this.updateLight(),60000);
    },
    updateLight() {
      const light=lightAt(this.data.mode,new Date().getHours());
      if (light!==this.data.light) this.setData({light});
    },
    cycleDay() {
      const mode=(this.data.mode+1)%dayLabels.length;
      this.setData({mode,light:lightAt(mode,new Date().getHours())});
    },
    cycleWeather() { this.setData({weather:(this.data.weather+1)%3}); },
    selectFriend(friends, index, scope=this.data.scope) {
      const friend=friends[index];
      const key=scope ? 'zhaobian.garden.v1.'+scope+'.'+(friend.demo?'sample.':'pet.')+(friend.petId||friend.id) : '';
      const changed=key!==this.key;
      if (changed && this.key && this.data.draft) {
        if (!this.drafts) this.drafts=new Map();
        this.drafts.set(this.key,this.data.draft);
      }
      this.key=key;
      const update={friends,index,friend,sleeping:false,error:''};
      if(changed) {
        const draft=this.drafts && this.drafts.get(key);
        Object.assign(update,{composer:false,inbox:false,draft:draft||''});
        if (this.drafts) this.drafts.delete(key);
      }
      try {
        const bed=readBed(key);
        this.snapshot=JSON.stringify(bed);
        this.setData({...update,flowers:blooms.slice(0,bed.count),letters:bed.letters});
      } catch {
        this.snapshot=null;
        this.setData({...update,flowers:[],letters:[],error:'花园读取失败，原数据已保留，请重新进入。'});
      }
    },
    persist(count, letters) {
      try {
        if(!this.snapshot || JSON.stringify(readBed(this.key))!==this.snapshot) {
          this.setData({error:'花园数据已变化或无法读取，请重新进入。'});
          return false;
        }
        const next=JSON.stringify({version:1,count,letters});
        wx.setStorageSync(this.key,next);
        this.snapshot=next;
        this.setData({letters,error:''});
        return true;
      } catch {
        this.setData({error:'未能保存，请检查本机存储后重试。'});
        return false;
      }
    },
    compose() { this.setData({composer:!this.data.composer,inbox:false}); },
    readLetters() { this.setData({inbox:!this.data.inbox,composer:false}); },
    inputLetter(e) { this.setData({draft:e.detail.value.slice(0,300)}); },
    saveLetter() {
      const {draft,letters,flowers}=this.data;
      const body=draft.trim();
      if (!body) return this.setData({error:'请先写下想说的话。'});
      const now=new Date();
      const date=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('.');
      const id=Math.max(now.getTime(),letters.length?letters[0].id+1:0);
      if(this.persist(flowers.length,[{id,date,body},...letters])) {
        this.setData({composer:false,draft:'',inbox:true});
      }
    },
    removeLetter(e) {
      const key=this.key,id=Number(e.currentTarget.dataset.id);
      if(!this.data.letters.some(l=>l.id===id))return;
      wx.showModal({title:'删除这封信？',content:'删除后无法恢复。',confirmText:'删除',success:res=>{
        if(res.confirm&&!this.gone&&this.key===key) {
          this.persist(this.data.flowers.length,this.data.letters.filter(l=>l.id!==id));
        }
      }});
    },
    nextFriend() {
      this.clearReaction();
      const index = (this.data.index + 1) % this.data.friends.length;
      this.selectFriend(this.data.friends, index);
    },
    react(e) {
      const action = e.currentTarget.dataset.action;
      const { friend, sleeping, flowers } = this.data;
      const { name, species } = friend;
      if (action === 'sleep' || (sleeping && action === 'pat')) {
        this.clearReaction();
        this.setData({ sleeping: !sleeping });
        return;
      }
      if (this.data.action) return;
      const messages = {
        pat: name + (species === 'dog' ? '开心地摇了摇尾巴' : '轻轻蹭了蹭你的手'),
        star: '为' + name + '点亮了一颗星',
        feed: name + '凑过来，尝了一口小零食',
        play: name + '接住了你抛来的小球',
        plant: '为' + name + '种下了第 ' + (flowers.length + 1) + ' 朵花'
      };
      if (!Object.prototype.hasOwnProperty.call(messages, action)) return;
      const update = { action, message: messages[action] };
      if (action === 'play' || action === 'feed') update.sleeping = false;
      if (action === 'plant') {
        if (flowers.length < blooms.length) {
          update.flowers = blooms.slice(0, flowers.length + 1);
          if (!this.persist(update.flowers.length,this.data.letters)) return;
        } else {
          update.message = name + '的小花园已经开满了花';
        }
      }
      this.setData(update);
      this.timer = setTimeout(() => this.clearReaction(), action === 'plant' ? 1100 : 2400);
    }
  }
});

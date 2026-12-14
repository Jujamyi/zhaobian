const samples = [
  { id: 'demo-cat', name: '小满', species: 'cat', demo: true },
  { id: 'demo-dog', name: '豆包', species: 'dog', demo: true }
];

const blooms = [
  { x: 13, y: 414, color: '#ffbd99' }, { x: 85, y: 396, color: '#fff1a6' },
  { x: 22, y: 417, color: '#f8dfa5' }, { x: 92, y: 425, color: '#ffb8bf' },
  { x: 7, y: 377, color: '#eee0ff' }, { x: 76, y: 413, color: '#ffcf93' }
];

Component({
  properties: {
    pets: Array, nodes: Array, theme: String, decoration: String, paused: Boolean
  },
  data: { friends: samples, friend: samples[0], index: 0, flowers: [], sleeping: false, action: '', message: '' },
  observers: {
    'nodes, pets'(nodes, pets) {
      const friends = [];
      for (const node of nodes || []) {
        const pet = (pets || []).find(p => p.id === node.petId);
        if (pet) friends.push({ id: node.id, name: pet.name, species: pet.species, demo: false });
      }
      if (!friends.length) friends.push(...samples);
      const index = Math.max(0, friends.findIndex(p => p.id === this.data.friend.id));
      this.clearReaction();
      this.selectFriend(friends, index);
    },
    paused(value) { if (value) this.clearReaction(); }
  },
  lifetimes: { detached() { clearTimeout(this.timer); } },
  methods: {
    clearReaction() {
      clearTimeout(this.timer);
      this.setData({action: '', message: ''});
    },
    selectFriend(friends, index) {
      const friend = friends[index];
      const count = this.beds ? this.beds.get(friend.id) || 0 : 0;
      this.setData({ friends, index, friend, sleeping: false, flowers: blooms.slice(0, count) });
    },
    nextFriend() {
      this.clearReaction();
      const index = (this.data.index + 1) % this.data.friends.length;
      this.selectFriend(this.data.friends, index);
    },
    react(e) {
      const action = e.currentTarget.dataset.action;
      const { friend, sleeping, flowers } = this.data;
      const { name, species, id } = friend;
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
          if (!this.beds) this.beds = new Map();
          this.beds.set(id, update.flowers.length);
        } else {
          update.message = name + '的小花园已经开满了花';
        }
      }
      this.setData(update);
      this.timer = setTimeout(() => this.clearReaction(), action === 'plant' ? 1100 : 2400);
    }
  }
});

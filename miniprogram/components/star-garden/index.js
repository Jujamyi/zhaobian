const samples = [
  { id: 'demo-cat', name: '小满', species: 'cat', demo: true },
  { id: 'demo-dog', name: '豆包', species: 'dog', demo: true }
];

Component({
  properties: {
    pets: Array, nodes: Array, theme: String, decoration: String, paused: Boolean
  },
  data: { friends: samples, friend: samples[0], index: 0, action: '', message: '' },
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
      this.setData({ friends, index, friend: friends[index] });
    },
    paused(value) { if (value) this.clearReaction(); }
  },
  lifetimes: { detached() { clearTimeout(this.timer); } },
  methods: {
    clearReaction() {
      clearTimeout(this.timer);
      this.setData({action: '', message: ''});
    },
    nextFriend() {
      this.clearReaction();
      const index = (this.data.index + 1) % this.data.friends.length;
      this.setData({ index, friend: this.data.friends[index] });
    },
    react(e) {
      const action = e.currentTarget.dataset.action;
      if (!['pat','star'].includes(action) || this.data.action) return;
      const {name, species} = this.data.friend;
      const message = action === 'star' ? '为' + name + '点亮了一颗星' :
        name + (species === 'dog' ? '开心地摇了摇尾巴' : '轻轻蹭了蹭你的手');
      this.setData({action, message});
      this.timer = setTimeout(() => this.clearReaction(), 2400);
    }
  }
});

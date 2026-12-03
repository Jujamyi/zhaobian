(function (root) {
  const tabs = ['社区', '附近', '选宠', '星球', '我的'];
  const posts = [
    { id: 1, category: '饮食日记', title: '把饭好好吃，把日子慢慢过', author: '米粒的饲养员', pet: '米粒 · 金毛 · 2岁', likes: 128, color: 'peach', art: 'dog', text: '最近给米粒换了慢食碗，吃饭终于不再像按了快进键。记录一点我们的小变化，也欢迎分享你的喂养经验。' },
    { id: 2, category: '用品实测', title: '一只挑剔小猫的猫窝测评', author: '小满和它的猫', pet: '芝麻 · 家猫 · 1岁', likes: 86, color: 'sage', art: 'cat', text: '买了三个猫窝，最后它最爱窗边的软垫。试用了两周，分享清洁、支撑和摆放的小心得。' }
  ];
  const stores = [
    { id: 1, category: '宠物医院', name: '暖爪动物医院', distance: '800 m', note: '犬猫诊疗 · 09:00—21:00', icon: '✚' },
    { id: 2, category: '用品店', name: '尾巴生活宠物店', distance: '1.2 km', note: '日常用品 · 洗护服务', icon: '⌂' },
    { id: 3, category: '猫狗市场', name: '城市宠物服务集市', distance: '3.6 km', note: '目录示例 · 资料待核验', icon: '◇' }
  ];
  function recommend(minutes) {
    const n = Number(minutes);
    if (!Number.isFinite(n) || n < 0) throw new Error('陪伴时间无效');
    if (n < 30) return { title: '先为陪伴留一点时间', text: '建议先安排稳定照护，再考虑养宠。也可以先从了解养宠知识开始。' };
    return { title: '先认识性格稳定的成年猫', text: '这是基于陪伴时间的演示结果。正式匹配还需评估预算、家庭共识、居住许可和宠物个体需求。' };
  }
  function toggleLike(liked, count) { return { liked: !liked, count: count + (liked ? -1 : 1) }; }
  const model = { tabs, posts, stores, recommend, toggleLike };
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
  else root.Zhaobian = model;
})(typeof globalThis !== 'undefined' ? globalThis : this);

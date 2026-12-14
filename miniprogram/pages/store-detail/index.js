const D = require('../../shared/directory');
const MapData = require('../../shared/map-data');
const favorites = D.createFavorites({
  getItem: key => wx.getStorageSync(key),
  setItem: (key, value) => wx.setStorageSync(key, value)
});
const modes = [
  { name: '步行', speed: 5 },
  { name: '骑行', speed: 15 },
  { name: '驾车', speed: 30 }
];

function preview(store, alternative, mode) {
  const speed = modes[mode].speed;
  const minutes = place => Math.ceil(place.distanceMeters * 60 / (speed * 1000));
  return { mode, minutes: minutes(store), otherMinutes: alternative ? minutes(alternative) : null };
}

Page({
  data: { store: null, favorite: false, error: '', modes, mode: 0 },
  onLoad(options) {
    try {
      const store = D.get(options.id);
      const cityIndex = D.cities.indexOf(store.city);
      const alternative = D.query({ city: store.city, category: store.category, radius: 0 })
        .find(item => item.id !== store.id) || null;
      const map = MapData.nativeModel([store], cityIndex);
      const start = { latitude: map.latitude, longitude: map.longitude };
      const points = [start, map.includePoints[0]];
      // Reserve space for the pin and its callout even on short maps.
      const lat = (start.latitude + points[1].latitude) / 2;
      const lng = (start.longitude + points[1].longitude) / 2;
      const span = Math.max(Math.abs(start.latitude - points[1].latitude),
        Math.abs(start.longitude - points[1].longitude) / 2);
      const bounds = [
        {latitude: lat - span, longitude: lng - span},
        {latitude: lat + span * 1.6, longitude: lng + span}
      ];
      const markers = [...map.markers, {
        id: 2, ...start, iconPath: '/assets/map-pin.png', width: 22, height: 28,
        callout: { content: '模拟起点', display: 'ALWAYS', color: '#ffffff',
          bgColor: '#25483f', padding: 5, borderRadius: 6, fontSize: 11 }
      }];
      const mode = modes.findIndex((_, i) => String(i) === options.travel);
      this.setData({
        store, alternative, city: ['上海', '杭州'][cityIndex],
        hours: store.hours.replace(/^示例营业时间 /, ''),
        services: store.services.split('、'), start, points, bounds, markers,
        lines: [{ points, color: '#25483f', width: 4, dottedLine: true }],
        ...preview(store, alternative, mode < 0 ? 0 : mode)
      });
    } catch (error) {
      this.setData({ error: error.message });
      return;
    }
    try {
      this.setData({ favorite: favorites.list().includes(options.id) });
    } catch (error) {
      this.setData({ favoriteError: error.message });
    }
  },
  changeMode(event) {
    const mode = Number(event.currentTarget.dataset.index);
    const { store, alternative } = this.data;
    if (store && modes[mode]) this.setData(preview(store, alternative, mode));
  },
  compare() {
    const { alternative, mode } = this.data;
    if (!alternative) return;
    const url = '/pages/store-detail/index?id=' + encodeURIComponent(alternative.id)
      + '&travel=' + mode;
    wx.redirectTo({ url });
  },
  toggle() {
    if (!this.data.store || this.data.favoriteError) return;
    try {
      const id = this.data.store.id;
      this.setData({ favorite: favorites.toggle(id).includes(id) });
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    }
  }
});

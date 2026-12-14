const https = require('https');

function fetchPlaces(query) {
  return new Promise((resolve, reject) => {
    const req = https.get('https://apis.map.qq.com/ws/place/v1/search?' + query, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('error', reject);
      res.on('data', chunk => {
        body += chunk;
        if (body.length > 1024 * 1024) res.destroy(new Error('size'));
      });
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error('http'));
        try { resolve(JSON.parse(body)); } catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.setTimeout(4500, () => req.destroy(new Error('timeout')));
  });
}

function valid(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

async function search(event, key, request = fetchPlaces) {
  const { latitude, longitude, radius, keyword } = event || {};
  if (!valid(latitude, longitude) || ![1000,3000,5000,10000].includes(radius) ||
      typeof keyword !== 'string' || !keyword.trim() || keyword.length > 40) {
    return { ok: false, code: 'INPUT' };
  }
  if (!key) return { ok: false, code: 'CONFIG' };
  try {
    const result = await request(new URLSearchParams({
      key, keyword: keyword.trim(), boundary: 'nearby(' + [latitude, longitude, radius, 0].join(',') + ')',
      page_size: 20, page_index: 1, orderby: '_distance', output: 'json'
    }));
    if (result.status !== 0 || !Array.isArray(result.data)) throw new Error('provider');
    const places = [];
    const seen = new Set();
    for (const item of result.data) {
      if (!item || typeof item.title !== 'string' || !item.title.trim()) continue;
      const { lat, lng } = item.location || {};
      const id = [lat, lng, item.title].join(',');
      if (!valid(lat, lng) || seen.has(id)) continue;
      seen.add(id);
      places.push({ latitude: lat, longitude: lng, name: item.title,
        address: typeof item.address === 'string' ? item.address : '' });
      if (places.length === 20) break;
    }
    return { ok: true, places };
  } catch {
    return { ok: false, code: 'PROVIDER' };
  }
}

module.exports = { search };

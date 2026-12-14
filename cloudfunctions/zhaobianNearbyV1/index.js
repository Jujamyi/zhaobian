const cloud = require('wx-server-sdk');
const { search } = require('./service');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async event => {
  if (!cloud.getWXContext().OPENID) return { ok: false, code: 'AUTH' };
  return search(event, process.env.TENCENT_MAP_KEY);
};

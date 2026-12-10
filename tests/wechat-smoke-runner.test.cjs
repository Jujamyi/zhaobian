const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const runner=path.resolve(__dirname,'../scripts/wechat-smoke.cjs');
test('simulator runner requires an explicit automation SDK location before connecting',()=>{
  const env={...process.env};delete env.WECHAT_AUTOMATOR_DIR;
  const result=spawnSync(process.execPath,[runner],{env,encoding:'utf8',timeout:5000,windowsHide:true});
  assert.equal(result.status,1);
  assert.match(result.stderr,/Set WECHAT_AUTOMATOR_DIR/);
  assert.doesNotMatch(result.stdout,/CONNECT/);
});
test('simulator runner parses without executing any device actions',()=>{
  const result=spawnSync(process.execPath,['--check',runner],{encoding:'utf8',timeout:5000,windowsHide:true});
  assert.equal(result.status,0,result.stderr);
});

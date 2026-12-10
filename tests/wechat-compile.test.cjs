const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../miniprogram');
const compilerDir=process.env.WECHAT_COMPILER_DIR||'C:\\Program Files (x86)\\Tencent\\微信web开发者工具\\code\\package.nw\\node_modules\\wcc-exec';

function filesWithExtension(directory,extension){
  return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const file=path.join(directory,entry.name);
    return entry.isDirectory()?filesWithExtension(file,extension):file.endsWith(extension)?[path.relative(root,file).split(path.sep).join('/')]:[];
  });
}
function compile(t,exe,extension){
  const compiler=path.join(compilerDir,exe);
  if(!fs.existsSync(compiler)){t.skip('微信编译器未安装；设置 WECHAT_COMPILER_DIR 后执行原生编译检查');return;}
  const files=filesWithExtension(root,extension);
  assert.ok(files.length>0,'No source files found');
  const tempRoot=fs.realpathSync(os.tmpdir());
  const tempDirectory=fs.mkdtempSync(path.join(tempRoot,'zhaobian-compile-'));
  const output=path.join(tempDirectory,'compiled.js');
  try{
    const result=spawnSync(compiler,['-o',output,...files],{cwd:root,encoding:'utf8',timeout:30000,windowsHide:true,maxBuffer:2*1024*1024});
    assert.ifError(result.error);
    assert.equal(result.status,0,(result.stderr||'')+'\n'+(result.stdout||''));
    assert.ok(fs.statSync(output).size>0,'Compiler produced empty output');
    t.diagnostic(`${exe}: ${files.length} source files compiled successfully`);
  }finally{
    // Remove only the two explicit temporary artifacts; never recurse into a computed path.
    if(fs.existsSync(output))fs.unlinkSync(output);
    fs.rmdirSync(tempDirectory);
  }
}
test('WeChat native WXML compiler accepts every page template',t=>compile(t,'wcc.exe','.wxml'));
test('WeChat native WXSS compiler accepts project styles',t=>compile(t,'wcsc.exe','.wxss'));

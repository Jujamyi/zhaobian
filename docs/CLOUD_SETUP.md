# 微信身份与云端基本档案（原型迭代）

2026-12-11 已完成新集合客户端读写拒绝检查，`storageEnabled:true` 已部署；模拟器真实微信身份下新增、编辑、重新进入页面读取和删除临时档案均通过。真机与双设备验收仍待完成。

## 范围与技术

入口为「我的 → 微信登录与云档案」。用户主动连接后，以微信云开发原生 `wx.cloud.callFunction` 调用 `zhaobianPetsV1`。本轮采用 CloudBase 云函数和文档数据库验证跨设备基本档案，属于 PRD 中 NestJS、HTTP 会话方案之前的原型实现；没有实现自建服务器、手机登录、头像授权或自定义登录令牌。

云函数每次从 `wx-server-sdk.getWXContext()` 取得可信 APPID、OPENID，组合后 SHA-256 得到内部用户编号。客户端提供的 OPENID、ownerId 不作为身份凭据，原始微信标识不返回客户端。连接身份只保存在内存；「返回本机模式」清除当前页面身份状态，不删除云端数据、不撤销微信账号授权。

宠物名字、猫狗物种、品种、生日，以及用户在云端成长页主动填写的日常、体重记录上传。每个账号最多100份基本档案、200条成长记录，整体业务数据不超过700000字节。本机成长记录、照片、纪念页、星球外观不上传；云端档案与本机档案分别编辑，尚未实现自动双向同步。

## 资源与部署

- 环境：`cloud1-d1g2djlyr9a8e758d`，配置位于 `miniprogram/shared/cloud-config.js`，环境编号不是密钥。
- 独立云函数：`cloudfunctions/zhaobianPetsV1`，依赖 `wx-server-sdk@4.0.2`。
- 独立集合：`zhaobian_pet_accounts_v1`，只供云函数访问。
- 在控制台创建集合，将权限设为「仅管理员可读写」，等效规则见函数目录 `database.rules.json`。此文件是配置说明，不会由函数部署自动应用。
- 不修改环境内已有云函数或其他集合权限。

先运行权限检查，确认客户端读、写都返回权限拒绝，再将函数 `deployment.js` 的 `storageEnabled` 设为 true 并部署。未启用时仅验证身份，所有存储操作返回 SETUP。

```powershell
$env:WECHAT_CLOUD_MODE='permissions'
node scripts/wechat-cloud-smoke.cjs
& 'C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat' cloud functions deploy --env cloud1-d1g2djlyr9a8e758d --paths 'C:\Users\ASUS\Desktop\爪边宠物\cloudfunctions\zhaobianPetsV1' --remote-npm-install --project 'C:\Users\ASUS\Desktop\爪边宠物\miniprogram'
```

项目 AppID 保留用户本地配置。部署通过绝对 `--paths` 指定函数，无需改写 `project.config.json`。开发者工具需登录且开启本机自动化端口9420。模拟器脚本依赖已安装的 miniprogram-automator；可用 `WECHAT_AUTOMATOR_DIR` 指定包路径。

## 数据结构与并发

一名用户一份文档：`_id/ownerId` 为用户编号，`schemaVersion:1`、递增 `revision`、`pets` 数组、`createdAt/updatedAt` ISO 时间。宠物为 `{id,name,species,breed,birthday}`，服务端白名单清洗字段，复用本机校验规则。

接口 action 为 identity、list、save、remove、import、saveEvent、removeEvent。除 identity 外，客户端传入上一次身份的 expectedUserId，服务端与当前微信身份比较。修改同时要求 expectedRevision 匹配。数据库更新包含 `_id + ownerId + revision` 条件，以一次原子更新处理并发；首次创建使用固定文档编号防止竞争创建。其他设备修改会返回 CONFLICT，不覆盖数据。

新建宠物使用 requestId 派生稳定编号，重试不会重复新增。编辑失败保留输入；编辑中刷新会展示最新云端字段并保留当前输入，用户核对后再次保存。删除云端宠物同时删除其云端成长记录；本机数据不变。

## 迁移交互

「预览本机档案迁移」仅读取本机，显示数量和名字；确认弹窗后才上传。确认时再次检查本机基本档案未变化，且使用预览时云端 revision。每个本机档案编号与当前用户组合生成稳定云端编号，重复迁移跳过已存在项，保留云端编辑。整批校验、容量检查通过后才写入，失败不部分迁移。本机数据始终保留，迁移前建议使用现有备份功能。

## 验证

`node --test tests/*.test.cjs` 覆盖服务端账号隔离、并发冲突、迁移去重、字段限制、错误隐藏、客户端协议及页面输入保留。模板测试编译原生 WXML/WXSS。

`scripts/wechat-cloud-smoke.cjs` 权限模式以随机测试编号检查读写拒绝，不读取业务档案；若意外允许测试写入，只清理该次测试文档并失败。`WECHAT_CLOUD_MODE=crud` 使用真实微信身份，通过页面执行新增、编辑、重进读取，再经云函数删除该次随机测试档案；不会迁移本机档案。报告保存在忽略提交的 `artifacts/wechat-smoke/cloud-*.json`。

模拟器通过不代表 iOS、Android 与双手机切换均已验收。后续真机验证应检查同一微信基本档案一致、不同微信互不可见，以及断网保存后输入保留。完整云备份、纪念资料同步、账号删除和服务端数据恢复属于后续迭代。

## 云端成长记录

从「我的 → 微信登录与云档案 → 对应宠物 → 云端成长记录」进入，支持日常文字和体重（kg，0.01至300、最多两位小数）。日期有效且不晚于今天，文字最多1000字；日常文字必填。按日期降序显示，同日以编号稳定排列。

同一用户文档新增 `events` 数组，元素 `{id,petId,type,date,note,weight}`；旧文档缺少该数组按空记录读取。基本档案更新、迁移与成长记录更新使用同一个 revision 原子提交，避免跨设备修改互相覆盖。所有成长操作验证宠物及记录归属。旧版客户端调用基本档案接口也会保留新成长记录。

页面进入和主动刷新读取云端，不在本机持久缓存。断网或冲突时保留输入，编辑中刷新展示云端最新版本供核对，再由用户明确保存。云端宠物被删除后禁止继续保存。已有本机成长记录暂不自动迁移，本轮不上传纪念资料。

## 云端纪念页（2026-12-13，已部署）

入口为云档案对应宠物下的「云端纪念页」。支持标题（1至40字）、文字（最多2000字）、最多20条云端成长回忆，私密保存；预览只在内存构建。旧本机纪念页不自动上传，星球仍使用原有本机数据。

用户文档新增 `memorials` 数组，旧文档缺失时按空数组处理。每只宠物最多一页：`{id,petId,petName,title,message,visibility:'private',memories,createdAt,updatedAt}`。保存时服务端验证所选记录归属，复制当前内容为快照；编辑成长记录不自动改写纪念回忆，删除原记录会同步移除该回忆。删除宠物级联清理纪念页；单独删除纪念页保留宠物及原记录。所有修改沿用账号文档 revision 比较和700000字节容量限制。

新增 `saveMemorial`、`removeMemorial` 接口。所有基本档案和成长记录接口均保留纪念数组。客户端校验服务端关联完整性；刷新中保留未保存输入，展示最新云端文字供用户核对，确认后再保存。

111项自动测试通过，含原生模板编译。用户开启开发者工具服务端口后，部署成功。`WECHAT_CLOUD_MODE=crud` 模拟器真实云端验证通过，覆盖纪念页预览、保存、编辑和重新进入读取；111项自动测试通过。手机及双设备验收待用户完成。

## 云端宠物星球（2026-12-13）

「星球」Tab和云档案页提供「进入云端宠物星球」入口。本机星球与本机主题保持独立，进入云端时不会上传本机数据。云端星球使用当前微信账号的纪念页生成节点，点击后按对应petId进入云端纪念页，继续支持分页、拖动、缩放与动效开关。

用户文档新增 `planetStyle:{version:1,theme,decoration}`，支持forest/dusk/night与none/moon/clouds，旧文档缺失时默认forest/none。`savePlanetStyle`沿用身份与revision校验，服务端验证枚举；所有旧接口保留云端外观字段。服务端与客户端共用相同星球校验模块。

选择外观会直接请求云端；成功后更新画面，失败保持原外观并提示刷新。恢复默认须确认，刷新会读取其他设备的设置。镜头位置、缩放和动效开关本轮不跨设备同步；纪念页内容和外观分别保存。

模拟器脚本临时改变主题后，检查重进读取及纪念页跳转；结束时仅在云端外观仍等于测试值时用最新revision恢复原设置，遇到并发修改不覆盖。

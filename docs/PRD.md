# 爪边微信小程序产品需求文档

版本：V0.1 评审稿

日期：2026年12月1日

产品形态：微信小程序，配套独立 Web 运营后台。

当前工作范围：需求与技术设计。本文不启动页面搭建、后端开发、数据库部署或模型训练。

## 1 产品定位与目标

爪边为准备养宠、正在养宠和经历宠物离世的主人，提供从选择、养护、成长记录到纪念的连续服务。通过真实经验社区帮助用户判断用品与养护方式，通过附近服务缩短寻找医院和商店的路径，通过生活条件匹配帮助用户评估养宠准备，通过成长档案和数字纪念保存共同经历。

产品理念为“信息透明、服务就近、匹配科学、告别有温度”。“科学匹配”落实为可说明依据、可识别不适合条件、可更新知识的决策支持；匹配分数不表示养宠成功概率，首版不以“大数据模型”作为已有能力宣传。

### 1.1 用户与角色

| 角色 | 核心需求 | 权限范围 |
| --- | --- | --- |
| 游客 | 浏览养护经验、了解品种、寻找服务 | 浏览已公开内容；操作收藏、发布、建档前登录 |
| 准备养宠用户 | 判断是否适合养宠、选择适配品种 | 填写问卷、保存结果、查看准备清单 |
| 宠物主人 | 分享体验、记录成长、寻找服务 | 管理自己的宠物、帖子、档案和收藏 |
| 纪念用户 | 保存回忆、决定分享对象、定制纪念品 | 管理自己的纪念页、影像任务和订单 |
| 商家 | 展示服务、获得有效到店线索 | 经审核管理自己的门店资料、核销与账单；无法获取用户档案 |
| 运营与审核人员 | 内容治理、资料维护、售后处理 | 按岗位授权；敏感导出和财务操作分权 |
| 平台管理员 | 账号权限、配置和审计 | 管理后台权限；高风险操作保留审计记录 |

### 1.2 目标与观察指标

以下是上线后采集的指标定义，当前不设缺乏基线的增长承诺。试点运行两周后按真实数据制定目标。

| 目标 | 指标定义 | 观察方式 |
| --- | --- | --- |
| 完成初次价值体验 | 新登录用户7日内完成建档、匹配或收藏任一行为的人数 / 新登录人数 | 按注册日分组，事件去重 |
| 经验可用 | 获收藏的已发布帖子数 / 被浏览的已发布帖子数 | 区分自然内容与商业合作 |
| 服务就近 | 门店详情访问后24小时内导航、拨号或领券的用户数 / 详情访客数 | 导航点击不计为真实到店 |
| 匹配可理解 | 完成问卷后查看解释并保存结果的用户数 / 完成问卷人数 | 同时记录不推荐养宠的结果 |
| 档案持续使用 | 7日内新增成长记录的主人 / 有宠物档案的活跃主人 | 使用账号与宠物分别去重 |
| 纪念自主性 | 纪念页创建完成率、隐私设置成功率、投诉处理时长 | 不用悲伤程度或祭奠频率刺激付费 |
| 收入可核对 | 已结算佣金、实物订单毛利、会员净收入 | 收入减退款；不同业务分账统计 |

## 2 范围与版本

本文中的 P0 为建议首期范围，P1 为业务扩展，P2 为后续探索；这是本次需求设计的排期建议，尚不代表已经确认预算或上线时间。

| 能力 | P0 首期 | P1 扩展 | P2 探索 |
| --- | --- | --- | --- |
| 账号 | 微信登录、自设头像昵称、隐私管理、注销 | 跨设备导出体验完善 | 家庭共同管理 |
| 社区 | 图文经验、评论、点赞收藏、搜索举报、商业披露 | 视频、关注动态、门店消费评价 | 个性化内容推荐 |
| 附近服务 | 医院、用品店、猫狗市场目录；地图与列表；导航拨号 | 商家入驻、优惠券核销、导流结算 | 预约与服务订单 |
| 养宠匹配 | 猫狗范围问卷、规则匹配、适配理由、养育清单 | 结果反馈、专家审核知识库 | 有数据和评估方案后研究模型 |
| 成长档案 | 多宠建档、图文时间线、体重、疫苗与驱虫记录 | 用户主动订阅提醒、导出相册 | 授权家庭协作 |
| 纪念 | 私密纪念页、选取回忆、2D宠物星球、分享与留言审核 | AI纪念影像、更多展示模板 | 经性能验证再考虑3D空间 |
| 商业化 | 基础能力免费；商家合作意向登记由运营处理 | 实物纪念品闭环、核销佣金、会员权益 | 多供应商商城与复杂分账 |
| 运营后台 | 内容审核、品种规则、门店目录、举报、账号与审计 | 入驻审核、订单售后、佣金会员管理 | 商家自助后台 |

首期包含基础纪念能力，使生命周期定位能够成立。交易、会员和AI影像仍在本文完整定义，但只在依赖满足后进入开发验收。原生APP、在线诊疗、活体宠物交易、宠物繁殖撮合、自动医疗建议、即时聊天、自研生成模型均不纳入当前范围。

## 3 信息架构与导航

底部使用五个主入口：社区、附近、选宠、星球、我的。发布图文使用社区内按钮；成长档案从“我的”宠物卡片进入，星球提供“成长回忆”快捷入口。将普通养护与纪念入口明确区分，避免用户在日常浏览时被动进入离世内容。

| 页面组 | 主要页面 | 关键出口 |
| --- | --- | --- |
| 社区 | 推荐列表、分类搜索、帖子详情、发布编辑、作者主页 | 收藏、评论、关联宠物或用品 |
| 附近 | 城市选择、地图列表、门店详情、纠错 | 导航、拨号；P1领券 |
| 选宠 | 介绍、分步问卷、结果列表、品种详情、准备清单、历史结果 | 修改条件、保存结果、创建宠物档案 |
| 星球 | 我的星球、纪念页预览编辑、访客纪念页 | 选择回忆、分享管理；P1影像与纪念品 |
| 我的 | 个人资料、宠物列表、成长时间线、收藏、设置 | 新增宠物、隐私、反馈、注销；P1订单会员 |
| 后台 | 审核队列、门店、品种知识、规则版本、举报、权限与日志 | 审核详情、操作记录；P1商业管理 |

```mermaid
flowchart TD
  A[进入爪边] --> B[社区与附近浏览]
  A --> C[选宠问卷]
  C --> D[适配解释与准备清单]
  D --> E[我的宠物档案]
  A --> E
  E --> F[成长时间线]
  F --> G[用户主动创建纪念页]
  G --> H[私密宠物星球]
  H --> I[用户选择分享]
  H --> J[P1纪念影像与纪念品]
```

### 3.1 通用交互

1. 首次进入展示基础说明，可先浏览；触发保存、发布等操作时登录，成功后回到原页面并保留草稿。
2. 定位、媒体读取、通知订阅均在具体操作触发时申请。拒绝定位后可手动选城市，拒绝订阅后仍可使用档案。
3. 列表区分首屏加载、加载更多、空数据、网络失败；加载失败保留已有内容和重试入口。无登录态与无数据使用不同提示。
4. 表单提交按钮在请求中禁用；服务器使用幂等键防止重复创建。成功后清除草稿，失败保留输入。
5. 编辑页离开时提示保存草稿或放弃。删除、标记离世、公开纪念页和注销均展示影响范围；离世状态允许纠正。
6. 分享只包含被允许公开的资源标识，不含手机号、精确位置、病历原图或内部身份标识。每次打开分享入口都由服务端重新检查权限。
7. 普通操作提供明确成功或失败提示；纪念文案使用“保存回忆”“点亮星星”，不设置连续打卡、倒计时祭奠或情绪恐吓提示。

## 4 功能需求

每项需求由稳定编号标识。异常路径和验收场景见第11节。

### 4.1 账号与权限

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-01 | 登录与资料 | 小程序登录换取平台会话，使用内部用户ID；昵称头像由用户主动设置；不强制手机号；登录失败返回原操作并保留草稿 | P0 |
| FR-02 | 隐私与账号管理 | 查看授权、管理分享、导出个人资料、申请注销；注销撤销会话与分享，提供处理状态；未完成订单进入人工处理流程 | P0 |

后台独立账号体系并启用多因素认证。宠物、档案、问卷、订单和生成任务必须逐条校验所有者；隐藏按钮不能替代服务端鉴权。公开作者主页只展示公开资料与已审核帖子，不展示养宠条件或消费信息。

### 4.2 真实经验社区

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-03 | 浏览搜索 | 按猫狗、饮食、用品实测、护理分类浏览；关键词搜索标题正文；按发布时间或明确标识的热度排序 | P0 |
| FR-04 | 图文发布 | 标题1至40字、正文1至3000字、图片0至9张；实测类必须填写使用时长和适用宠物，可选品牌、花费；必须选择是否存在商业合作 | P0 |
| FR-05 | 互动与治理 | 点赞、收藏可撤销；评论1至500字；举报选择原因；作者可删除自己的内容，运营按原因下架并提供申诉入口 | P0 |

发布流程：编辑草稿 → 上传素材 → 校验字段 → 提交审核 → 通过后展示。内容修改生成新修订并重新审核，旧的已批准版本继续展示；新版本通过后替换，发现严重违规时立即下架。审核不通过返回具体修改原因，不清空草稿。

图片上传时压缩并去除EXIF定位信息。正文、图片、评论、头像昵称都进入内容安全流程。审核服务失败时进入待处理队列，不直接公开。未审核内容仅作者和审核人员可见，评论亦同。已下架帖子不进入搜索和公开分享。

“实测”表示作者自述，不自动标为已消费认证；后续可依据真实订单增加“已购”标识。商业合作必须在卡片和详情显著标识；排序不得把赞助内容伪装成自然口碑。病例讨论不输出诊断与用药处方。

### 4.3 附近医院与门店

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-06 | 附近检索 | 首次使用主动定位；按类型、距离和营业信息筛选；默认5公里，可切换1、3、10公里；无定位时按所选城市展示，不伪造当前位置距离 | P0 |
| FR-07 | 门店详情与可信标识 | 展示地址、电话、营业时间、服务类型、信息来源、更新时间和审核状态；提供导航、拨号、纠错；合作与推广独立标识 | P0 |
| FR-08 | 商家入驻与导流核销 | 商家提交主体与门店资料，运营审核后上线；用户领券、到店核销、产生归因订单、确认佣金和处理争议 | P1 |

地图数据采用GCJ-02坐标，地点来源需遵循地图供应商许可。位置只用于本次检索，默认不保存精确位置轨迹。默认同类型门店按距离升序；手动选城时按行政区域与资料完整度排序，显式显示排序方式。支持地图视图与列表切换，筛选条件保持一致。

门店分“地图收录”“平台资料审核通过”“合作商家”；POI存在不等于资质审核通过。“正规猫狗市场”以材料审核和有效期为依据，未完成审核仅展示“资料待核验”，不得承诺正规。医院资质类型和审核清单在试点地区上线前确定。资质过期撤销审核标识，严重投诉可暂停展示；养宠市场仅做目录介绍，不发布活体报价或下单入口。

导航和拨号点击只计线索。P1以平台签发的一次性核销码和商家确认的合格消费金额作为佣金证据：有效核销 → 待结算 → 争议期结束 → 可结算 → 已结算。退款、重复核销、自刷或申诉成立使该笔转为无效或产生冲正。建议7日争议期，比例与周期由商家协议配置，不预设佣金收入。

### 4.4 养宠适配与养育方案

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-09 | 条件问卷 | 采集猫狗偏好、居住面积区间、房屋养宠许可、家庭共识、每天可陪伴与遛宠时间、月预算区间、过敏情况、经验、儿童及现有宠物、出差与备用照护 | P0 |
| FR-10 | 可解释匹配 | 先检查硬性条件，再输出最多3个候选、相对适配分、逐项理由、冲突、资料依据和养育清单；条件不足时输出暂缓养宠建议 | P0 |

问卷分“家庭与居住”“时间与预算”“偏好与经验”三步，显示进度，可返回修改，草稿绑定当前账号；未知项可以选择“不确定”，不得自动视为满足。结果保存问卷版本、知识库版本与规则版本，旧结果标注生成日期；修改答案创建新结果，历史结果不被覆盖。

首期采用人工整理并经专业人员复核的猫狗品种知识库和规则引擎，不训练模型。品种偏好是软条件；不因用户偏好绕过照护限制。知识库不完整时显示资料待补充，不能用随机推荐填满结果。

**硬性条件：**明确不允许养宠、家庭明确不同意、完全无稳定照护安排时返回“建议先解决条件再养宠”；有明确宠物过敏时提示先咨询专业人员，不推荐所谓绝对低敏品种。候选的最低活动与照护要求超过可提供时间、最低养护预算超过预算上限时排除候选。条件不确定时先补充信息；没有候选时不强行给出第一名。

**软评分设计：**空间20%、日常时间30%、预算25%、养宠经验15%、偏好10%。每维依据可配置分段规则产生0至100分，最终分数为加权和并四舍五入。例：五维为80、60、100、70、90，结果为16＋18＋25＋10.5＋9＝78.5，显示79分。评分仅比较通过硬条件的候选，不表示统计概率。阈值、维度映射与理由模板由规则版本固化；首版使用统一必答维度，不对缺失维度擅自重分配权重。

结果页提供：适配点、需要准备的条件、日常照护与运动建议、支出项目清单、常见健康关注点、信息来源日期。预算按日常与一次性支出区分并标明估算地区与范围，不直接生成医疗方案。并列候选按规则预设的稳定编号排序，避免结果来回变化。用户可反馈“不符合实际”并选择原因，为知识修订积累证据。

未来数据积累满足质量、授权和评估要求后，再单独立项验证排序模型；本阶段仅预留策略版本字段和反馈数据，不搭建或调用训练管线。

### 4.5 成长数字档案

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-11 | 多宠建档与时间线 | 名称1至20字，物种必填；品种、性别、生日或估计年龄、到家日期、头像选填；记录图文、体重、疫苗、驱虫、就医等事件 | P0 |
| FR-12 | 档案提醒与导出 | 主人设置下次事项日期，主动订阅后发送允许的模板提醒；可下载个人档案与原始媒体索引 | P1 |

档案默认私密，社区关联宠物仅展示主人主动公开的昵称、物种与头像，不能直接打开私密时间线。体重单位统一kg，支持小数两位，数值须大于0且不超过300，超出范围提示确认并转人工反馈；不同事件使用独立字段校验。生日与事件发生日期不得晚于当前日期，计划提醒单独使用未来日期字段。估计年龄与精确生日不能混为同一字段。

编辑记录保留更新时间；删除移出时间线，媒体在无其他有效引用后进入清理任务。疫苗和驱虫日期由用户录入，不推算处方与剂量。P0提供站内待办，P1订阅提醒遵循用户实际授权次数和平台能力，失败显示站内记录而不承诺必达。

### 4.6 数字纪念与宠物星球

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-13 | 纪念页与2D星球 | 用户主动标记离世，可补充离世日期且允许保密；选取回忆、写纪念文字、生成私密纪念页；每只宠物一颗星，以2D星空承载相册和时间线 | P0 |
| FR-14 | 分享与纪念留言 | 默认仅自己；可生成可撤销的链接分享，或主动公开；访客留言先经内容审核及主人确认；主人可关闭留言、撤销分享 | P0 |
| FR-15 | AI纪念影像 | 主人选择已授权照片、模板与文字，预览告知后单独同意AI处理，异步生成带标识的纪念影像，支持取消、失败恢复额度和删除 | P1 |

标记离世前说明将暂停未来养护提醒，可选择保留档案；确认后暂停该宠物提醒并进入纪念编辑页。离世日期未知可留空；已知时不得早于已知生日或晚于当前日期。误标可恢复为在世，原提醒需主人重新确认后启用，纪念页转为隐藏，分享同时撤销。历史成长记录不被改写。

分享模式为 `private`、`link`、`public`：`private` 仅主人；`link` 持有效高强度随机令牌者可访问，令牌仅保存哈希且可撤销，明确提示链接可被转发；`public` 允许小程序内访问与分享。首期不建公共纪念推荐流。主人可为链接设置有效期，过期、撤销、删除或改私密后，即使旧二维码仍存在，后端也拒绝读取。公开页只提供选定回忆，不暴露原始档案接口。

2D星球支持点选星星进入纪念页、拖动查看、减少动画设置；每屏限制动画数量，低性能设备提供静态列表。鲜花或点亮行为免费且无排行榜，不显示付费越多越爱宠的暗示。

AI影像输入为3至10张本人拥有使用权的宠物照片、1个模板与可选文字。只制作回忆相册与轻量影像，不提供模拟逝去宠物持续对话或克隆人声。第三方处理方、数据用途、保存期限和删除方式在提交前说明；用户素材不得默认进入供应商训练。第三方无法满足约定时不开放该功能。

任务状态为 `queued → running → succeeded / failed`；排队时可取消并释放额度，运行中取消进入 `cancel_requested`，待确认停机后释放额度，若已产出则丢弃结果并按统一取消政策处理。每个任务预占一次额度，成功后核销；失败或有效取消仅恢复一次，重试创建新任务并关联原任务。回调和轮询均校验任务归属、供应商任务ID及状态，重复回调不重复扣减。结果默认私密、先审核后可分享，明确标记AI生成，保留原图且不覆盖。

### 4.7 纪念品电商与会员

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-16 | 实物纪念品定制 | 商品详情、规格、照片和刻字预览、地址、服务端计价、微信支付、制作确认、物流、售后退款；首版单订单单SKU | P1 |
| FR-17 | 会员与权益 | 展示明确价格周期与配额，购买成功后开通权益，到期保留基础档案与纪念页访问；免费基础能力不因会员到期消失 | P1 |

实物流程：选商品 → 上传素材 → 校验定制内容 → 预览 → 确认地址与价格 → 支付 → 确认定制稿 → 制作 → 发货 → 签收。定制稿修改形成版本，进入制作前必须记录用户最终确认，无法确认时保持待确认并提供取消或客服入口。后台不能悄悄替换用户已经确认的图稿。

付款前展示制作时间、运费、售后条件及定制确认节点。退款规则按商品和生产状态显示并由售后处理，不能简单设为“一律不退”。收货信息仅履约人员和必要供应商可见，完成履约后按约定期限清理。交易类小程序须完成适用的订单发货管理接入，再开放实物支付。[微信支付开发指引](https://pay.wechatpay.cn/doc/v3/merchant/4012791911)

实物订单、AI影像权益、会员属于不同业务类型，不能把数字权益伪装成实物商品支付。会员与数字影像先分别核查当前小程序类目、主体资质、虚拟商品支付路径及iOS、Android适用规则，未核定前关闭购买入口，提供基础免费能力，不引导用户绕过限制外部付款。会员首版采用用户主动购买固定期限方案，不默认自动续费。价格、容量、模板和生成额度均后台版本化配置，本文不虚构售价。

会员到期后，已保存的成长档案和基础纪念页继续可读；若存储超出免费额度，暂停新增超额媒体并提供导出、清理或续购入口，不自动删除历史内容。会员赠送的未使用生成额度在所属周期结束时过期，独立补偿额度按其有效期处理；已成功生成的作品不因会员到期被删除。重复购买将新周期接在当前有效期之后，权益使用购买时的版本快照。退款以批准渠道的规则为准，批准后撤销对应购买产生的剩余期限及未使用额度，已发生消费由售后核定，不扣除其他购买来源的权益。

### 4.8 运营管理

| 编号 | 功能 | 行为与业务规则 | 优先级 |
| --- | --- | --- | --- |
| FR-18 | 运营后台 | 管理内容举报、商家资料、品种知识、规则版本、账号申诉与权限；P1扩展订单、退款、佣金、会员和AI异常任务；所有高风险操作可审计 | P0及P1 |

内容审核记录对象、版本、结果、原因与操作人；门店审核与商业合作状态独立；知识库记录来源与复核人。规则发布先预览样例结果，经另一名有权限的审核者确认后生效，回滚仅改变新请求采用的版本，保留历史结果。

审核员不具备退款与批量导出权限；财务可看账单但不能任意修改公开内容。管理员停用账号会撤销会话；账号处罚保留理由、时限与申诉渠道。

## 5 核心交互与状态

### 5.1 用户主路径

| 场景 | 操作顺序 | 成功反馈 | 失败与返回路径 |
| --- | --- | --- | --- |
| 分享用品经验 | 社区发布 → 登录 → 填写内容与披露 → 提交审核 | 显示待审核，可在我的帖子查看 | 上传失败可重传单张；审核拒绝可修改原草稿 |
| 寻找医院 | 附近 → 定位或选城 → 类型筛选 → 门店 → 导航 | 打开地图位置，保留筛选 | 拒绝定位进入选城；地图失败可复制地址 |
| 评估养宠 | 选宠 → 三步问卷 → 提交 → 结果解释 → 保存 | 展示候选或暂缓建议 | 信息不全定位至题目；服务失败保留答案并重试 |
| 记录成长 | 我的 → 选择宠物 → 添加事件 → 保存 | 时间线新增事件 | 校验失败标注字段；断网保留草稿 |
| 创建纪念 | 宠物详情 → 标记离世 → 确认影响 → 选回忆 → 私密预览 | 星球出现专属星星 | 允许退出不创建；误标恢复并撤销分享 |
| 分享纪念 | 纪念管理 → 选择分享范围 → 预览公开字段 → 创建链接 | 提供分享卡片和撤销入口 | 未通过审核的内容阻止分享并说明原因 |
| 定制纪念品 | 纪念页 → 商品 → 预览 → 支付 → 确认稿 → 查询物流 | 每阶段状态清晰 | 支付结果未知显示确认中；不重复创建订单 |

### 5.2 状态规则

| 对象 | 状态与流转 | 不允许的行为 |
| --- | --- | --- |
| 帖子修订 | draft → pending → approved / rejected；已发布对象可 hidden / deleted | 待审核修订直接替换公开正文 |
| 宠物 | alive ↔ deceased；可归档或删除 | 非主人标记离世；恢复后自动恢复全部提醒 |
| 纪念页 | draft → active → hidden / deleted；可恢复为draft | 宠物恢复在世时仍维持公开分享 |
| 门店审核 | unverified → reviewing → verified / rejected → expired / suspended | 地图收录自动等于审核通过 |
| 实物订单 | pending_payment → paid → awaiting_proof → producing → shipped → completed；未支付可closed；已支付可进入售后 | 前端支付成功回调直接标记paid；未确认稿进入制作 |
| 退款 | requested → reviewing → processing → succeeded / failed；审核可rejected | 申请退款即记为已退款；退款额超过可退金额 |
| 佣金 | pending → disputing / eligible / invalid；eligible → settled；已结算退款生成adjustment | 对导航点击直接结算；修改历史已结算金额 |
| AI任务 | queued → running → succeeded / failed；queued → cancelled；running → cancel_requested → cancelled / failed | 重复扣额度；取消后仍公开交付结果 |

订单付款、生产、售后分别保存状态，不将“退款处理中”和“运输中”挤在单一枚举中。制作期间退款成功必须停止生产派单或记录无法停止原因并转人工。支付超时关闭前先查单并调用关单，确认关闭才释放库存；遇到已支付结果按支付成功处理。

## 6 数据结构设计

### 6.1 通用约定

采用关系数据库保存业务实体，对象存储保存媒体；以下是逻辑数据结构，不是建表脚本。所有主键使用服务端生成的不连续ID，对外用字符串传输。通用字段为 `id`、`created_at`、`updated_at`；需可恢复的业务记录增加 `deleted_at`。时间在服务端按UTC保存，客户端按Asia/Shanghai展示；生日等日历日期使用DATE。金额均为人民币分整数，比例用基点整数；不使用浮点存钱。

标记 `?` 的字段允许为空；未标记字段必填。列表字段仅对少量不可独立查询的快照使用JSON，关系与互动独立成表。状态字段必须使用服务端枚举与流转校验。精确位置、地址、手机号、会话凭据等敏感数据单独控制访问与日志脱敏。

### 6.2 账号与内容实体

| 数据表 | 核心字段及类型 | 约束与用途 |
| --- | --- | --- |
| users | id:ID; nickname:varchar(40)?; avatar_asset_id:ID?; status:enum; last_login_at:datetime? | 公开资料与内部身份分离 |
| wechat_identities | id:ID; user_id:ID; app_id:string; openid:string; unionid:string? | UNIQUE(app_id,openid)；openid不作为公开用户ID |
| auth_sessions | id:ID; user_id:ID; token_hash:string; expires_at:datetime; revoked_at:datetime? | 仅保存令牌哈希，可撤销；不下发微信session_key |
| user_consents | id:ID; user_id:ID; purpose:enum; policy_version:string; action:grant/revoke; occurred_at:datetime | 保留同意与撤回历史；AI授权单独用途 |
| account_requests | id:ID; user_id:ID; type:export/deletion; status:enum; requested_at:datetime; completed_at:datetime?; result_asset_id:ID? | 跟踪导出与注销，导出链接短时有效 |
| assets | id:ID; owner_id:ID; storage_key:string; media_type:enum; size_bytes:int; checksum:string; review_status:enum; lifecycle:enum | 私有桶；资源使用关系决定访问，不靠猜测URL防护 |
| asset_links | id:ID; asset_id:ID; resource_type:enum; resource_id:ID; purpose:string | UNIQUE(asset_id,resource_type,resource_id,purpose)；控制引用和清理 |
| posts | id:ID; author_id:ID; pet_id:ID?; category:enum; status:enum; published_revision_id:ID? | 只公开指向批准修订 |
| post_revisions | id:ID; post_id:ID; revision:int; title:varchar(40); body:text; experience:json?; commercial_disclosure:enum; review_status:enum | UNIQUE(post_id,revision)；experience含品牌、使用天数、花费分等 |
| post_interactions | id:ID; user_id:ID; post_id:ID; type:like/favorite | UNIQUE(user_id,post_id,type)；重复点赞返回当前状态 |
| comments | id:ID; post_id:ID; author_id:ID; parent_id:ID?; body:varchar(500); status:enum | 最多两级；父评论必须同帖，删除显示占位 |
| reports | id:ID; reporter_id:ID; resource_type:enum; resource_id:ID; reason:enum; detail:text?; status:enum; resolved_at:datetime? | 多态目标由服务端验证存在且可举报 |
| moderation_reviews | id:ID; resource_type:enum; resource_id:ID; revision:string; decision:enum; reason:text?; operator_id:ID?; provider_ref:string? | 自动和人工结果留痕，审核按内容版本生效 |
| appeals | id:ID; user_id:ID; review_id:ID?; penalty_ref:string?; reason:text; status:enum; response:text? | 内容和账号处罚申诉 |

### 6.3 宠物与匹配实体

| 数据表 | 核心字段及类型 | 约束与用途 |
| --- | --- | --- |
| pets | id:ID; owner_id:ID; name:varchar(20); species:cat/dog; breed_id:ID?; sex:enum; birth_date:date?; estimated_age_months:int?; age_estimated_on:date?; arrived_on:date?; life_status:enum; deceased_on:date?; avatar_asset_id:ID? | 已知生日与估计年龄互斥，估计年龄带基准日期 |
| growth_events | id:ID; pet_id:ID; type:enum; occurred_on:date; title:string; note:text?; weight_kg:decimal(5,2)?; details:json? | 按pet_id与occurred_on倒序；体重仅weight类必填 |
| reminders | id:ID; pet_id:ID; owner_id:ID; type:enum; due_at:datetime; status:enum; subscription_ref:string? | 订阅凭据与用户同意关联；离世后暂停 |
| breeds | id:ID; species:enum; name:string; version:string; minimums:json; traits:json; care_guide:json; sources:json; reviewed_by:ID; reviewed_at:datetime; status:enum | 来源含标题、URL、更新时间；版本发布后不可原地改 |
| questionnaire_versions | id:ID; version:string; questions:json; status:enum | question_id、类型、选项、必填和单位；版本唯一 |
| matching_rule_versions | id:ID; version:string; hard_rules:json; scoring_rules:json; weights:json; approved_by:ID; status:enum | 权重合计100；发布版本不可改写，回滚改激活版本 |
| matching_submissions | id:ID; user_id:ID; questionnaire_version:ID; answers:json; status:draft/submitted; submitted_at:datetime? | 答案按稳定question_id保存，提交后不可覆盖 |
| matching_results | id:ID; submission_id:ID; rule_version_id:ID; breed_version_refs:json; outcome:matched/defer/incomplete; reasons:json; plan_snapshot:json | 保留完整知识版本引用和方案快照 |
| matching_candidates | id:ID; result_id:ID; breed_id:ID; rank:int; score:int; dimension_scores:json; reasons:json; concerns:json | UNIQUE(result_id,rank)；最多3条；不含被硬过滤候选 |
| matching_feedback | id:ID; result_id:ID; user_id:ID; rating:enum; reasons:json; note:text? | 用于规则复核，不自动变成训练集 |

answers示例字段为 `species_preference`、`housing_area_band`、`housing_permission`、`family_agreement`、`daily_companion_minutes`、`daily_walk_minutes`、`monthly_budget_min_fen`、`monthly_budget_max_fen`、`allergy_status`、`care_experience`、`has_children`、`existing_pets`、`travel_frequency`、`backup_care`。不采集具体家庭住址或成员身份。所有枚举版本与问卷一起冻结，数值在服务端校验单位与上下界。

### 6.4 门店与导流实体

| 数据表 | 核心字段及类型 | 约束与用途 |
| --- | --- | --- |
| merchants | id:ID; legal_name:string; status:enum; contact_encrypted:string; agreement_version:string? | 商家主体，不等于支付平台二级商户 |
| merchant_members | id:ID; merchant_id:ID; user_id:ID; role:enum; status:enum | UNIQUE(merchant_id,user_id)，P1核销操作鉴权 |
| stores | id:ID; merchant_id:ID?; category:enum; name:string; city_code:string; address:string; phone:string?; lng:decimal; lat:decimal; coordinate_system:GCJ02; opening_hours:json?; source:string; source_poi_id:string?; verified_at:datetime?; verification_status:enum; cooperation_status:enum | (source,source_poi_id)去重；营业状态未知时明确提示 |
| merchant_qualifications | id:ID; merchant_id:ID; store_id:ID?; type:string; certificate_asset_id:ID; valid_until:date?; review_status:enum; reviewer_id:ID? | 证件私有，不能直接在公开详情提供原图 |
| store_corrections | id:ID; store_id:ID; user_id:ID; fields:json; evidence_asset_id:ID?; status:enum | 运营确认后更新门店，不直接覆盖 |
| referrals | id:ID; user_id:ID; store_id:ID; channel:enum; event_type:enum; occurred_at:datetime | 线索事件不直接生成佣金 |
| coupons | id:ID; store_id:ID; title:string; benefit:json; valid_from:datetime; valid_until:datetime; issue_limit:int; status:enum | P1按活动维护适用条件与库存 |
| coupon_claims | id:ID; coupon_id:ID; user_id:ID; referral_id:ID?; code_hash:string; status:enum; expires_at:datetime | 同用户同券限领规则；不保存明文核销码 |
| redemptions | id:ID; claim_id:ID; store_id:ID; operator_id:ID; consumed_amount_fen:int; evidence_ref:string; verified_at:datetime; status:enum | UNIQUE(claim_id)，金额及消费证据须由协议定义 |
| commission_entries | id:ID; redemption_id:ID; merchant_id:ID; eligible_amount_fen:int; rate_bps:int; commission_fen:int; status:enum; settlement_id:ID?; reversal_of:ID? | 保存协议费率快照；冲正指向原记录 |
| settlements | id:ID; merchant_id:ID; period_start:date; period_end:date; total_fen:int; status:enum; paid_at:datetime?; payment_ref:string? | 核对入账与收款证据；P1人工对账，不自动微信分账 |

### 6.5 纪念与交易实体

| 数据表 | 核心字段及类型 | 约束与用途 |
| --- | --- | --- |
| memorials | id:ID; pet_id:ID; owner_id:ID; title:string; message:text?; cover_asset_id:ID?; theme_id:string; visibility:enum; status:enum; review_status:enum | UNIQUE(pet_id)；星球从有效纪念页派生，不复制宠物实体 |
| memorial_items | id:ID; memorial_id:ID; source_event_id:ID?; asset_id:ID?; event_snapshot:json?; caption:text?; sort_order:int | 选入纪念页时保存事件日期、类型和正文快照；原记录删除时明确询问是否同时移除纪念副本 |
| memorial_share_tokens | id:ID; memorial_id:ID; token_hash:string; expires_at:datetime?; revoked_at:datetime? | 可同时撤销所有令牌；缓存不得绕过权限 |
| memorial_messages | id:ID; memorial_id:ID; author_id:ID; body:varchar(500); moderation_status:enum; owner_approval:enum | 双重通过才对访客展示，主人可关闭 |
| ai_jobs | id:ID; owner_id:ID; memorial_id:ID; provider:string; provider_job_id:string?; template_version:string; input_snapshot:json; consent_id:ID; status:enum; result_asset_id:ID?; failure_code:string?; parent_job_id:ID? | provider_job_id按供应商唯一；输入和结果全部鉴权 |
| quota_ledger | id:ID; user_id:ID; ai_job_id:ID?; source_purchase_id:ID?; grant_entry_id:ID?; type:grant/reserve/consume/release/expire/revoke; quantity:int; idempotency_key:string; expires_at:datetime? | 幂等键唯一；来源批次关联购买或补偿，退款仅撤销对应批次；预占、核销或释放均需原子操作 |
| products | id:ID; title:string; type:physical; description:text; status:enum; aftersale_policy_version:string | 商品信息与交易订单快照分离 |
| product_skus | id:ID; product_id:ID; specs:json; price_fen:int; stock:int; lead_time_days:int; customization_schema:json | 库存不得小于0；价格与库存版本控制 |
| addresses | id:ID; user_id:ID; recipient_encrypted:string; phone_encrypted:string; region_codes:json; detail_encrypted:string | 只在实物履约需要时采集 |
| orders | id:ID; order_no:string; user_id:ID; sku_id:ID; quantity:int; item_snapshot:json; customization_snapshot:json; address_snapshot_encrypted:text; amount_fen:int; shipping_fen:int; payable_fen:int; payment_status:enum; fulfillment_status:enum; aftersale_status:enum; expires_at:datetime | order_no唯一；单订单单SKU，不包含会员或AI数字商品 |
| customization_proofs | id:ID; order_id:ID; revision:int; proof_asset_id:ID; status:enum; confirmed_by:ID?; confirmed_at:datetime? | UNIQUE(order_id,revision)；制作只使用最终确认版本 |
| payments | id:ID; order_id:ID; payment_no:string; channel:string; provider_transaction_id:string?; amount_fen:int; status:enum; paid_at:datetime? | payment_no唯一；供应商交易号唯一，重复通知不重复履约 |
| refunds | id:ID; order_id:ID; payment_id:ID; refund_no:string; amount_fen:int; reason:text; status:enum; provider_refund_id:string? | refund_no唯一；累积退款和在途预占不可超出实付 |
| shipments | id:ID; order_id:ID; carrier:string; tracking_no:string; shipped_at:datetime; delivered_at:datetime?; status:enum | 发货与平台上报结果分别跟踪 |
| membership_plans | id:ID; version:string; name:string; period_days:int; price_fen:int; benefits:json; status:enum | 权益包含存储上限、模板范围及生成额度，发布后冻结 |
| membership_purchases | id:ID; user_id:ID; plan_id:ID; plan_snapshot:json; payable_fen:int; approved_channel:string; provider_order_id:string?; status:enum | 专用数字权益购买单，渠道核准前禁止创建付费单 |
| membership_refunds | id:ID; purchase_id:ID; refund_no:string; amount_fen:int; provider_refund_id:string?; status:enum; entitlement_adjustment:json | 数字权益退款独立记录；成功回调按来源幂等回收，金额不超过可退余额 |
| user_memberships | id:ID; user_id:ID; purchase_id:ID; starts_at:datetime; ends_at:datetime; benefit_snapshot:json; status:enum | 同一购买单只开通一次；退款按实际生效策略回收权益 |

### 6.6 平台支撑实体

| 数据表 | 核心字段及类型 | 约束与用途 |
| --- | --- | --- |
| admin_users | id:ID; login_name:string; credential_ref:string; mfa_enabled:bool; status:enum | 不复用普通用户会话 |
| roles | id:ID; name:string; permissions:json | 采用明确资源和动作权限 |
| admin_user_roles | id:ID; admin_user_id:ID; role_id:ID | UNIQUE(admin_user_id,role_id) |
| audit_logs | id:ID; actor_type:enum; actor_id:ID; action:string; resource_type:string; resource_id:ID; reason:text?; changed_fields:json; trace_id:string | 脱敏记录关键变更，限制修改与删除权限 |
| notification_deliveries | id:ID; reminder_id:ID?; user_id:ID; channel:enum; template_version:string; status:enum; retry_count:int; dedupe_key:string | 去重键唯一，订阅不足不重复骚扰 |
| idempotency_records | id:ID; actor_id:ID; route:string; request_key:string; request_hash:string; response_ref:string; expires_at:datetime | UNIQUE(actor_id,route,request_key)；同键不同请求拒绝 |
| outbox_events | id:ID; topic:string; aggregate_id:ID; payload:json; status:enum; retry_count:int; next_retry_at:datetime | 数据变更与事件写入同一事务，异步可靠处理 |

多态字段如 `resource_type + resource_id` 使用类型白名单并由服务端校验目标和归属；其他ID关联实施外键或等效事务约束。核心索引包括帖子状态与发布时间、门店城市类型与空间坐标、宠物事件日期、任务状态与重试时间、订单用户与创建时间。列表使用游标分页，避免新增数据造成翻页重复。

### 6.7 关系与删除规则

```mermaid
erDiagram
  users ||--o{ pets : owns
  users ||--o{ posts : writes
  posts ||--|{ post_revisions : versions
  pets ||--o{ growth_events : records
  pets ||--o| memorials : commemorates
  memorials ||--o{ memorial_items : selects
  memorials ||--o{ ai_jobs : generates
  users ||--o{ matching_submissions : answers
  matching_submissions ||--o| matching_results : produces
  matching_results ||--o{ matching_candidates : ranks
  merchants ||--o{ stores : operates
  stores ||--o{ coupons : offers
  coupons ||--o{ coupon_claims : claimed
  coupon_claims ||--o| redemptions : redeems
  users ||--o{ orders : places
  orders ||--o{ payments : pays
  payments ||--o{ refunds : refunds
```

删除宠物前分别列出成长记录、纪念页、AI结果的处理选项，并阻止孤立公开资源。删除原始成长内容时如存在纪念副本，应展示“同时删除纪念副本”选项；默认一并移除，主人明确选择保留时副本独立存在。社区已公开帖子需另行确认是否删除，解绑宠物后不可再展示其私密字段。

注销立即停用会话、关闭公开分享、停止非履约任务；无未完事项的个人内容和媒体建议30日内清理，备份按既定周期滚动淘汰。交易凭证、审计与争议材料按上线前核定的适用保留期限隔离保存，不继续用于推荐或商业营销。删除期与备份周期须在隐私政策中明确，不承诺无法执行的“全网即时删除”。

## 7 服务接口与前后端契约

### 7.1 通用协议

接口使用HTTPS与JSON，基础路径 `/api/v1`。成功响应包含 `data` 与 `trace_id`，失败包含 `code`、面向用户的 `message`、可选 `field_errors` 与 `trace_id`。分页包含 `items`、`next_cursor`、`has_more`，默认20条、最多50条。客户端不传 `owner_id` 决定归属，服务端从会话推导。

采用标准HTTP状态：401需重新登录；403无权限；404资源不存在或不可见；409版本冲突与幂等冲突；422字段校验；429频率限制；503依赖不可用。业务码示例为 `LOCATION_UNAVAILABLE`、`CONTENT_PENDING_REVIEW`、`RULE_VERSION_UNAVAILABLE`、`SHARE_EXPIRED`、`PAYMENT_CONFIRMING`、`QUOTA_INSUFFICIENT`。不向用户暴露服务端堆栈和密钥。

### 7.2 关键接口清单

以下是接口设计，不是已可调用的实现；P1接口随对应业务开启。

| 方法与路径 | 输入重点 | 输出与规则 |
| --- | --- | --- |
| POST /auth/wechat | code、幂等键 | 内部会话与用户资料；服务端交换身份凭据 |
| GET /posts | keyword、category、sort、cursor | 只含已发布且未下架的公开修订 |
| POST /posts | 标题正文、素材ID、实测信息、商业披露 | post_id与pending状态，校验素材归属 |
| PATCH /posts/{id} | 新修订内容、expected_revision | 新审核版本，不覆盖现网批准版本 |
| PUT及DELETE /posts/{id}/interactions/{type} | type | 幂等设置或撤销点赞收藏 |
| POST /posts/{id}/comments | body、parent_id? | 待审核评论，不直接公开 |
| POST /reports | 对象、原因与证据 | 举报编号与处理状态 |
| GET /stores | city、坐标?、radius、category、cursor | 距离及可信标识；精确坐标不写常规请求日志 |
| GET /stores/{id} | store_id | 可公开的详情、来源与更新时间 |
| GET /matching/questionnaire | 可选version | 题目、字段类型和枚举 |
| POST /matching/submissions | answers、questionnaire_version | 问卷编号与状态 |
| POST /matching/results | submission_id、幂等键 | 规则知识版本、候选、理由与养育方案 |
| POST /pets及PATCH /pets/{id} | 基础资料、版本 | 宠物详情，校验所有者 |
| POST /pets/{id}/events | type、occurred_on、类型字段 | 新事件，素材按归属关联 |
| POST /pets/{id}/life-status | 状态、日期?、影响确认、expected_version | 事务更新宠物、纪念可见性与提醒状态 |
| POST /memorials | pet_id、选定回忆、主题、文字 | 默认private和draft |
| POST及DELETE /memorials/{id}/shares | 范围、有效期或待撤销令牌ID | 创建或撤销令牌，立即影响后续访问 |
| GET /memorials/{id}/view | 会话或share_token | 每次鉴权，媒体用短时授权或代理读取 |
| POST /ai/jobs | memorial_id、素材、模板、consent_id、幂等键 | job_id与queued；原子预占额度 |
| GET /ai/jobs/{id}及POST /ai/jobs/{id}/cancel | 任务ID | 仅所有者查看或取消 |
| POST /orders | sku_id、quantity、定制信息、地址ID、幂等键 | 服务端报价与库存预占，返回订单有效期 |
| POST /orders/{id}/pay | 幂等键 | 支付参数，金额从订单读取 |
| GET /orders/{id} | 订单ID | 服务端已确认的支付、制作和售后状态 |
| POST /orders/{id}/proofs/{revision}/confirm | 稿件版本、确认动作 | 锁定最终版本，可进入制作 |
| POST /orders/{id}/refunds | 原因、申请额、幂等键 | 退款申请，进入审核或处理 |
| POST /payments/wechat/notify | 微信签名头与原始报文 | 验签解密、核对订单、幂等持久化后应答 |
| POST /merchant/redemptions | 核销码、消费金额、凭证 | 校验门店操作权、一次性核销 |
| POST /membership/purchases | plan_version、已批准渠道、幂等键 | 单独数字权益购买记录，不复用实物支付假定 |
| POST /account/requests | export或deletion、确认 | 请求编号与处理状态 |

上传采用服务端签发短时凭据，客户端上传至私有暂存区，服务端核查真实文件类型、大小、所有权和安全结果后转正式引用；用户不能自行指定任意存储路径。上传后未被引用的草稿文件建议24小时后清理。所有修改接口均执行资源级鉴权、字段白名单校验和频控。

## 8 技术方案

### 8.1 建议架构

以下为便于估算与讨论的技术选型，不锁定框架版本或立即安装依赖。

| 层次 | 建议技术 | 采用原因与边界 |
| --- | --- | --- |
| 小程序端 | 微信原生小程序、TypeScript、WXML、WXSS | 当前只做微信端，直接使用地图、分享、登录等原生能力；按社区、纪念和交易分包 |
| 运营后台 | Vue 3、TypeScript、组件库 | 表格、审核、权限与表单操作；与小程序共享接口契约，不共享用户会话 |
| 服务端 | Node.js长期支持版本、TypeScript、NestJS；模块化单体 | 账号、内容、门店、匹配、档案、纪念、交易按模块组织；初期避免微服务运维负担 |
| 主数据库 | PostgreSQL，附近查询采用PostGIS | 外键、事务、JSON快照、空间索引；上线前验证GCJ-02距离精度与展示口径 |
| 缓存与限流 | Redis | 热门列表、短期会话辅助、幂等锁与频控；资金与额度以数据库为准 |
| 文件 | 国内区域对象存储、私有桶、CDN | 图片原件与缩略图分开；私密媒体不经公共长期缓存 |
| 异步任务 | 数据库outbox、后台Worker，规模上来后接消息队列 | 内容审核、通知、影像生成、媒体删除、支付补偿；失败重试与死信人工处理 |
| 地图与位置 | 腾讯位置服务等具备小程序支持的合规供应商 | POI检索、地址解析与地图展示；Key限制来源与配额，商用授权单独核定 |
| 内容安全 | 微信内容安全能力与人工审核台 | 对文本媒体分流审核，按实际开放接口、类目和权限确认接入 |
| AI影像 | 可替换第三方供应商适配层 | 仅P1接入现有生成服务；审查数据条款、成本、删除能力与输出标识 |
| 支付 | 实物采用微信支付API v3；数字权益另行核准渠道 | 下单、验签、查单、退款、对账闭环；服务端保管商户凭据 |
| 运维 | 容器化服务、HTTPS网关、日志与告警、自动备份 | 开发、测试、生产隔离，配置与密钥分离 |

小程序包中不能包含AppSecret、商户私钥、AI服务密钥或数据库连接信息。登录由 `wx.login` 获取临时code后交给服务端完成身份交换，服务端再发放自有会话；小程序侧只保存必要的会话数据。具体API权限和隐私授权流程在微信公众平台配置时复核，相关官方入口见第12节。

### 8.2 业务模块与依赖

```mermaid
flowchart LR
  C[微信小程序] --> G[HTTPS业务接口]
  A[运营后台] --> G
  G --> U[账号与权限]
  G --> B[社区 门店 匹配 档案 纪念]
  G --> T[P1订单 佣金 会员]
  B --> DB[(PostgreSQL)]
  T --> DB
  U --> DB
  G --> R[(Redis)]
  G --> O[私有对象存储]
  DB --> W[Outbox与Worker]
  W --> S[内容安全与人工队列]
  W --> N[订阅通知]
  W --> AI[P1影像供应商]
  T --> P[微信支付与数字权益批准渠道]
```

### 8.3 一致性与安全实现要求

支付以前端返回结果作为“待确认”信号，由服务器验签后的通知或主动查单确认。验签后仍需比对AppID、商户号、订单号、币种和金额；重复、乱序和延迟通知只能触发一次权益或履约事件。通知可靠入库后再应答，业务事件采用outbox处理。每日对账发现漏单进入补偿队列。[微信支付接入检查](https://pay.wechatpay.cn/doc/v3/merchant/4061594155)

库存预占、额度预占、一次性券核销通过数据库事务和唯一约束完成；Redis锁只能降低并发，不能承担最终资金正确性。退款额度在申请时预占，失败后释放，成功后永久核销。会员开通使用购买单作为唯一来源，重复回调不延长两次。

公开内容缓存只缓存已审核版本；撤销分享和删除纪念页后禁止从旧缓存返回内容。链接令牌不进入分析平台或普通日志，页面设置与分享方式避免令牌泄漏。敏感媒体使用即时鉴权代理或极短有效签名，撤销后新请求立即失效，已下载到访客设备的内容无法远程收回，分享前明确提示。

## 9 隐私 内容与运营约束

1. 定位仅用于附近服务，问卷仅用于匹配，照片仅用于档案纪念及已授权生成；用途扩展需重新取得相应授权，不默认合并为营销画像。
2. 社区与纪念页默认不公开病历、订单地址和问卷答案。用户上传病历时提醒遮挡个人资料，媒体去除EXIF位置。
3. 服务端落实资源归属检查、防刷、文件类型校验、注入防护、访问控制与敏感字段加密；后台查看证件、收货信息和导出均记录审计。
4. 运营建立内容举报、商家纠错、申诉与售后值班机制。建议普通举报24小时内首次处理，紧急违规2小时内响应；正式时效以实际运营配置和人员保障为准。
5. AI输入和输出均审核，结果明确标记AI生成；不得将照片上传至未批准供应商。素材授权撤回后停止新处理，并按任务状态执行取消与供应商删除请求。
6. 资质、隐私政策、用户协议、社区规范、商家协议、售后规则、第三方清单在上线前形成可访问版本；具体法律保留期限与地区要求由上线责任人核定，本文不替代法务结论。
7. 商业推广不改变品种硬性过滤或适配分；合作商家与推广位显著标识，不能购买“最适合你的宠物”名次。

## 10 非功能需求与埋点

### 10.1 初始验收目标

以下数值是建议验收预算，需在开发前通过试点规模确认，并用真实设备与约定环境测量。

| 项目 | 验收目标与口径 |
| --- | --- |
| 测试负载 | 10万条可见帖子、1万家门店，100个并发活跃会话；业务比例按测试计划固定 |
| 首屏 | 中端真机、稳定4G、冷启动10次，P95进入可操作列表不超过3秒；图片占位不阻塞文字 |
| 常规查询 | 上述负载下服务端P95不超过500毫秒，附近检索不超过1秒，第三方耗时另报 |
| 匹配 | 已加载规则知识时P95不超过2秒；失败可重试，不展示伪造分数 |
| AI任务 | 5秒内返回任务受理状态；完成时长由供应商实测确定，展示排队状态，不承诺即时生成 |
| 可用性 | 正式运营月度目标99.5%，监控可用率与第三方依赖故障分别统计 |
| 备份恢复 | 数据每日全量并启用可用的增量恢复，目标RPO不超过1小时、RTO不超过4小时；上线前做恢复演练 |
| 安全 | 越权、伪造支付、重复核销等阻断性用例全部通过；无未修复高风险问题 |
| 兼容 | iOS与Android各至少两档真机；基础库最低版本在开发前依据选用API确定；低性能星球可切换静态模式 |
| 可访问性 | 正文可读、按钮点击区域充分；状态不仅靠颜色表达；提供减少动画选项 |

### 10.2 事件设计

事件包含 `event_id`、`event_name`、内部匿名分析ID、会话ID、时间、页面、版本、对象ID和必要属性。服务端事件用于交易、核销和生成成功，客户端点击仅用于行为分析；按event_id去重。公开页面访问人数与登录用户数分别统计，不强行识别游客真实身份。

| 事件 | 关键属性 | 用途 |
| --- | --- | --- |
| login_completed | entry、is_new | 激活分母 |
| post_viewed / post_favorited | post_id、category、commercial_label | 内容价值与合作披露 |
| store_viewed / store_action_clicked | store_id、action、location_mode | 附近服务漏斗 |
| questionnaire_started / questionnaire_completed | version、submission_id | 问卷流失 |
| match_result_saved / match_feedback_submitted | result_id、outcome、rule_version | 匹配解释与改进 |
| pet_created / growth_event_created | species、event_type | 档案使用 |
| memorial_created / memorial_visibility_changed | visibility、theme_id | 纪念创建与隐私管理 |
| ai_job_completed / ai_job_failed | job_id、template_version、duration、failure_code | 成本、耗时与失败率 |
| order_paid / refund_succeeded | order_id、金额分、业务类型 | 支付与退款对账 |
| redemption_confirmed / commission_settled | store_id、业务凭证ID、金额分 | 导流收入确认 |

埋点不得附带问卷原文、精确坐标、分享令牌、宠物离世叙述、手机号、收货地址或原始照片URL。情绪内容不进入广告定向维度。

## 11 测试与验收标准

本节为未来产品实现的验收规范，尚未执行产品测试。当前仓库仅对文档结构、需求编号与验收关联执行检查，不表示支付、定位或模型能力已经实现。

### 11.1 功能验收用例

| 用例 | 关联需求 | 场景与通过标准 | 阶段 |
| --- | --- | --- | --- |
| TC-01 | FR-01 | 游客发帖触发登录；登录成功返回草稿，失败保留输入；接口不返回session_key | P0 |
| TC-02 | FR-02 | 注销后会话和分享立即失效；存在未完成订单时显示处理流程；导出链接仅本人短时可用 | P0 |
| TC-03 | FR-03 | 搜索和分类只返回批准版本，下架内容不能经列表、搜索或旧详情访问 | P0 |
| TC-04 | FR-04 | 9张图片和字段边界正确；缺少实测时长或商业披露不能提交；审核失败可修改 | P0 |
| TC-05 | FR-04 | 编辑已公开帖子时新版本待审，旧版本保持；新审核通过后替换；待审图片不泄露 | P0 |
| TC-06 | FR-05 | 重复点赞不增加多次；评论先审后展示；举报可追踪；越权删除被拒绝 | P0 |
| TC-07 | FR-06 | 拒绝定位后可选城；结果不展示虚构距离；改变半径与类型时地图列表一致 | P0 |
| TC-08 | FR-07 | 地图收录不显示审核通过；证件过期撤标；导航失败仍可复制地址；纠错先审后更新 | P0 |
| TC-09 | FR-08 | 同券并发核销仅一次成功；非本店员工被拒；无真实核销不结算；退款生成冲正 | P1 |
| TC-10 | FR-09 | 问卷返回上一步答案保留；不确定项不会转为满足；问卷版本与历史答案可追溯 | P0 |
| TC-11 | FR-10 | 家庭不同意或无照护条件时不推荐；低预算候选被过滤；无候选返回准备建议 | P0 |
| TC-12 | FR-10 | 固定样例80、60、100、70、90加权为79分；同版本同输入结果一致，全部候选有理由和方案 | P0 |
| TC-13 | FR-11 | 多宠时间线隔离；非法日期体重被拒；非主人不能读取事件和私有媒体 | P0 |
| TC-14 | FR-12 | 未订阅不发微信通知；离世后暂停；导出仅包含本人档案且链接会过期 | P1 |
| TC-15 | FR-13 | 新纪念页默认私密；误标恢复在世后隐藏纪念页、撤销分享、提醒待重新确认 | P0 |
| TC-16 | FR-14 | 撤销、过期或改私密后旧链接二维码无法读取；缓存不能绕过；留言双重通过后显示 | P0 |
| TC-17 | FR-15 | 未AI授权不能提交；重复回调仅扣一次；失败取消仅释放一次；取消结果不交付且私密媒体不泄露 | P1 |
| TC-18 | FR-16 | 客户端篡改价格无效；并发库存不为负；支付伪造验签失败不更新；重复通知不重复生产 | P1 |
| TC-19 | FR-16 | 支付结果未知展示确认中；漏通知可查单补偿；关闭前遇已支付正确转成功；未确认稿不能生产 | P1 |
| TC-20 | FR-16 | 重复退款和并发申请不超额；物流可追踪；删除地址不改变订单履约快照 | P1 |
| TC-21 | FR-17 | 未获准渠道关闭购买；成功购买仅开通一次；到期保留基础纪念档案；不默认续费 | P1 |
| TC-22 | FR-18 | 审核员不能退款；后台关键操作有日志；规则未经复核不能发布，回滚不改变历史结果 | P0 |
| TC-23 | FR-02、FR-11、FR-14 | 删除原成长记录时默认移除纪念副本；选择保留后独立鉴权；注销覆盖引用媒体清理 | P0 |
| TC-24 | FR-03、FR-06、FR-13 | 达到约定数据负载下首屏与查询性能目标；低性能设备星球静态列表可操作 | P0 |

### 11.2 测试方法与发布门槛

开发阶段为规则硬过滤、金额计算、状态流转、资源权限编写单元测试；为审核回调、支付退款、库存并发、核销、额度恢复和分享撤销编写集成测试；在微信开发者工具与真机执行登录、定位、导航、上传、分享及交易完整流程。微信支付、内容安全和生成服务使用测试环境与可控失败桩，不能只验证成功路径。

P0发布须通过全部P0用例及隐私、权限、性能与备份恢复检查；P1按实际开放模块增加相应用例。失败测试、高风险安全问题、支付对账差异和未闭环数据删除问题不得带入上线版本。每次后续改动更新相关测试并通过全部适用检查，再创建对应Git commit。

## 12 外部依赖与上线前决策

### 12.1 决策清单

以下问题不阻止当前PRD成稿，但对应业务开发前需要落实。

| 决策 | 当前设计假设 | 需要确认的事项 |
| --- | --- | --- |
| 试点地区与团队 | 中国大陆单城市起步，先覆盖猫狗 | 试点城市、运营审核人数、客户支持时段与预算 |
| 小程序主体 | 使用具备相应能力的企业主体 | AppID、认证、服务类目、隐私接口权限及备案等实际要求 |
| 门店目录 | 地图信息加平台人工维护 | 供应商商用授权、医院与市场资质审核清单、更新责任 |
| 品种知识 | 人工整理与专业复核 | 可合法使用的来源、兽医或专业顾问、每季度复核机制 |
| 数字权益支付 | 渠道核准前不售卖 | 当前平台类目、虚拟支付政策、各系统适用入口与退款机制 |
| 实物履约 | 平台与单一供应商合作，首版不做购物车 | 谁是销售主体、开票、制作时效、质检、售后与隐私协议 |
| 导流佣金 | 按可验证核销消费结算，初期人工对账 | 费率、退款冲正、争议期、账期、开票与收款责任 |
| AI影像供应商 | P1第三方接口，不自训模型 | 素材授权、数据所在地、保留期限、删除SLA、标识、单次成本 |
| 会员定价 | 保留免费基本档案与纪念功能 | 免费存储限额、会员容量、生成配额、到期超额处理与退款策略 |
| 数据保存 | 个人删除建议30日内，交易审计隔离保留 | 具体保留期限、备份淘汰周期与可执行删除SLA |
| 开发排期 | 当前只完成需求阶段 | PRD评审后估算人力、阶段与验收，不在本文承诺开发日期 |

### 12.2 官方资料与核验状态

支付流程依据以下已查阅的官方文档；微信开发者文档入口在本次检索中未能读取全文，因此只列为接入复核入口，不将接口开放状态、权限或版本范围作为已经确认的上线承诺。

| 来源 | 用途与状态 |
| --- | --- |
| [微信支付 小程序开发指引](https://pay.wechatpay.cn/doc/v3/merchant/4012791911) | 已查阅；下单、前端返回后查单、支付通知、退款及发货管理要求 |
| [微信支付 开发接入检查](https://pay.wechatpay.cn/doc/v3/merchant/4061594155) | 已查阅；验签与金额、商户及订单归属核对 |
| [微信小程序 登录说明](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html) | 接入前复核；登录身份交换与凭据管理 |
| [微信小程序 获取位置](https://developers.weixin.qq.com/miniprogram/dev/api/location/wx.getLocation.html) | 接入前复核；接口资格、授权和坐标参数 |
| [微信小程序 隐私授权](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html) | 接入前复核；隐私声明、弹窗与能力调用条件 |
| [微信小程序 内容安全](https://developers.weixin.qq.com/miniprogram/dev/server/API/sec-check/sec-check/api_msgseccheck.html) | 接入前复核；正文与媒体所需接口、适用权限与异步结果机制 |

平台规则与接口可能调整；开发与提审时以当时官方文档和账号实际权限为准。首期范围确认后，下一步交付应为页面原型、接口细化和开发任务拆分，再进入实现。

## 13 本地演示版备份迭代

当前本机演示版增加宠物档案、成长记录、私密纪念页和星空外观的文件备份，不等同于云端账号的数据导出或全量平台备份。导入先预览并确认覆盖；格式、关联或写入失败保留原数据。文件结构、覆盖范围、原子写入方案及验收范围以[本地备份与恢复说明](BACKUP.md)为准，社区、收藏与选宠数据不在该迭代范围。

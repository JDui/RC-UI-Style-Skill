# 来源、权重与项目例外

原有风格提炼日期：2026-10-29；Kiseki 扩展日期：2026-10-31。早期确认过的整体视觉方向保留在正文规则中；旧确认图和低分辨率预览已在 2026-11-28 的 2.2 更新中移除，改为可运行 HTML 与真实截图。下列六个原有项目使用提炼时固定版本的证据；Kiseki 使用对应取证记录。后续接入具体项目须复查其当前最终样式。

## VideoRecBack-Docker

版本 `7e2f07ef6510cb5a0b3b1f0df2b668a2bc7184f0`。

- [最终玻璃](https://github.com/JDui/VideoRecBack-Docker/blob/7e2f07ef6510cb5a0b3b1f0df2b668a2bc7184f0/app/static/liquid-glass.css)、[交互覆盖](https://github.com/JDui/VideoRecBack-Docker/blob/7e2f07ef6510cb5a0b3b1f0df2b668a2bc7184f0/app/static/archive-ui.css)、[动效覆盖](https://github.com/JDui/VideoRecBack-Docker/blob/7e2f07ef6510cb5a0b3b1f0df2b668a2bc7184f0/app/static/motion.css)。注意基础样式之后的覆盖关系，不取旧绿色主题为最终风格。
- 浅底`#f0f1f4`，正文`#1d1d1f`，强调`#007aff`；白表面约44%→hover60%，24px blur。
- 输入12px，卡片12/18px，面板20–26px；顶部动作/主导航可胶囊。
- 时长160/280/380ms，常用淡入Y6px+scale.98，选中底板约220ms，按下scale.985。
- 证据权重：成品实现。并未据此确认深色主题；本skill深色方向来自其他项目。

## RC-WebGallery

版本 `dfb56683322ae0320a9aeb214b3c134fb3caa800`。

- [圆角tokens](https://github.com/JDui/RC-WebGallery/blob/dfb56683322ae0320a9aeb214b3c134fb3caa800/docker_app/app/static/ui-tokens.css)、[组件玻璃](https://github.com/JDui/RC-WebGallery/blob/dfb56683322ae0320a9aeb214b3c134fb3caa800/docker_app/app/static/liquid-glass.css)、[动态主题](https://github.com/JDui/RC-WebGallery/blob/dfb56683322ae0320a9aeb214b3c134fb3caa800/docker_app/app/theme.py)。
- 内嵌8px、控件10px、卡片12px、面板18px、组13px；普通操作为圆角矩形。
- 玻璃64–86%渐变、24px blur；hover上移2px，press回落并scale.975。
- 150/240/360ms，常用`.16,1,.3,1`。系统减少动效和低性能降级有对应处理。
- CSS原始蓝色会经主题接口变换；默认hue337、saturation.5、value1为低饱和玫瑰方向，实际部署保存值未知。不能据旧BiliGallery截图或基准CSS断言最终配色。

## wechat-selkies

分别看Windows客户端和容器默认分支，不混淆：

- AXIVER-Client `4a53968c2604c4c034e9da8cad9827d04f9bf5f8`：[shell.css](https://github.com/JDui/wechat-selkies/blob/4a53968c2604c4c034e9da8cad9827d04f9bf5f8/axiver-client/ui/shell.css)、[shell.js](https://github.com/JDui/wechat-selkies/blob/4a53968c2604c4c034e9da8cad9827d04f9bf5f8/axiver-client/ui/shell.js)。
- 最终面板17px、卡片12px、输入/按钮9px，tab选中块8px；状态26px高/13px圆角。淡青`#a5f3fc`与灰蓝玻璃。面板blur12px，胶囊7.2px。
- 控件160–180ms；Tab底板320ms；面板入场300ms（Y-7px/scale.97），离场160ms；Tab内容240ms/Y7px。
- 胶囊400ms展开，72%处超目标宽3px再归位；320ms收起，离开0.5s后收起。这是允许克制弹性的具体依据，不应概括成“全局禁止回弹”。
- 默认AXiVer `9266690ffd505a7611d6683a17439e644d847448`：[Dock实现](https://github.com/JDui/wechat-selkies/blob/9266690ffd505a7611d6683a17439e644d847448/root/usr/share/selkies/selkies-dashboard/src/selkies-dock-download.js)，34px容器、26px图标按钮、6px blur。拖入目标时才出现扫光。
- 已查看的测试截图背景大字属于夹具，不是设计元素。按钮按下可仅亮度增强，不据此强制全局缩放。

## chatgpt-model-meter

版本 `5af72b53a82bacd5878bd8a2eb6be839e21107e4`。

- [主控件](https://github.com/JDui/chatgpt-model-meter/blob/5af72b53a82bacd5878bd8a2eb6be839e21107e4/widget.js)、[状态标记](https://github.com/JDui/chatgpt-model-meter/blob/5af72b53a82bacd5878bd8a2eb6be839e21107e4/model-ui.js)。
- 紧凑236px卡片，主卡12px、控件7–8px、徽标5px；13px字体、等宽数字、右对齐数值。
- 浅色`#fafafa`/深色`#232323`约92%不透明，12px blur；青绿或灰紫进度，非霓虹高饱和主题。
- 位置120ms、尺寸140ms、箭头160ms、进度220ms；拖动取消过渡。
- 渐进披露保留关键额度，透明命中桥防误收起；没有把所有按钮做发光/弹簧的依据。

## Geargrade-Docker

版本 `fa1f71c70264a8c5c8e6fccd434ba03cada48ca7`。

- [index.css](https://github.com/JDui/Geargrade-Docker/blob/fa1f71c70264a8c5c8e6fccd434ba03cada48ca7/frontend/src/index.css)、[AppShell](https://github.com/JDui/Geargrade-Docker/blob/fa1f71c70264a8c5c8e6fccd434ba03cada48ca7/frontend/src/components/layout/AppShell.tsx)、[已查看截图](https://github.com/JDui/Geargrade-Docker/blob/fa1f71c70264a8c5c8e6fccd434ba03cada48ca7/docs/screenshots/dashboard-home.png)。
- 深底`#0B1018`、面板`#111926`、强调`#5CC8FF`；亮底`#F4F7FB`与`#007ACC`。弱网格、低噪声、约90%不透明卡片。
- 控件12px、常规面板16px，大仪表盘面板约28.8px/hero32px。不能用其大标题/大圆角覆盖小型悬浮工具。
- hover220ms，照片入场260ms/Y8px；页面520ms/Y18px；大卡720ms/Y22px；抽屉360ms/32px，退出220ms。常用`.22,1,.36,1`。
- 未发现统一press缩放；“低强度按压反馈”是合成规范，不能标为此仓已有行为。

## Core-AgentLink

版本 `941f0c989050ab73dacd8b4e97d4c72564beec22`。

- [教学示例样式](https://github.com/JDui/Core-AgentLink/blob/941f0c989050ab73dacd8b4e97d4c72564beec22/examples/local_agentlink/web/style.css)、[交互说明](https://github.com/JDui/Core-AgentLink/blob/941f0c989050ab73dacd8b4e97d4c72564beec22/docs/04-ui-and-takeover.md)。
- 深slate/teal；按钮6px、面板12px、状态pill20px。属于教学示例，视觉权重低于成品项目。
- 工作中4s teal↔lavender边框呼吸，隐藏暂停、终态停止；减少动效关闭。
- 已生成prompt的渐进呈现并不是真实推理流，复制/编辑立即显全。
- 彩虹窗口边框、低透明代码词背景、完成按钮短呼吸属于可增加设计意图，**不作为已实现的全局风格**。

## Kiseki

来源：[kiseki.blog](https://kiseki.blog/)。本次用户要求提炼站点的大部分效果并融合入现有 skill；这是新的效果来源，不将其所有色值、角色形象、内容或交互自动视作 RC 的默认样式。

- 页面与状态、实际观测、代码可证项目、未验证项目及逐项融合决策，见 [Kiseki 效果目录](kiseki-effects.md)。实现建议与可用资产边界见 [实现配方](effects-recipes.md)。
- 抽取材料层级、环境色场、局部指针响应、导航与内容切换、卡片编排和媒体关联等可复用机制。具体效果是否出现在站点、如何触发，以目录证据为准，不能凭设计流派推测。
- `restrained / expressive / showcase`、材质与主题的独立选择、性能预算及降级是本包的 RC 适配规范，不声称是参考站原有 API 或原始命名。
- 现站可能随时变化。只有能够验证的源码版本才可写提交 SHA；无法固定源码版本时保留观测日期、页面、资源定位与证据限制，不编造永久版本。
- 自行实现可复用机制，不复制角色、头像、插画、音乐、文章、字体或第三方源码。不将参考站的服务请求、账号数据与播放器内容接入通用模板。

## 摄影玻璃

森林展品与首页照片工具栏参考 dazecoop/liquid-glass 的 Clear 材质，移植圆弧倒角、局部法线、折射与定向边光到已知照片上。设计比较还参考了 shayann07 的 Web 组件。该组件分别提供实时 HTML 折射和基于指定图像的 CanvasKit 渲染路径。[光学模型及许可](liquid-glass-3.md#照片展品的光学实现) · [备选实现的引擎说明](https://github.com/shayann07/liquidglass/blob/9effb52bcb9d36e8048666b935f9d4ac46b99b47/ports/npm/README.md)

## 合成与确认的边界

六项目共同支持轻玻璃、细边框、分级圆角、紧凑对齐、低饱和环境色与克制反馈。强调色、实际blur、圆角大小、动效节奏及是否采用深色存在差异。Kiseki 扩展可选氛围、布局与过渡方式，按用途和强度融入此基底。本包保留共同语言，具体接入按用途选择；不可声称用户逐项批准了每个CSS数值、全部新效果或所有项目例外。

## RC UI 2.3 HTML 参考与截图

[当前参考页](../assets/reference.html) 由本包的视觉和文案规则实现，采用本地 HTML、CSS、JavaScript 与示例照片；[参考说明](visual-reference.md) 记录截图环境、操作入口与证明范围。截图是该示例的浏览器渲染结果，不是 Kiseki 或六个源项目的运行截图，也不是对它们当前状态的重新验证。

界面图标由内联 SVG 绘制，使用系统中文字体；示例摄影素材的下载来源与独立许可见 [照片来源](../assets/reference-media/SOURCES.md)。这些照片仅用于说明媒体布局与原色显示，不声称由本包作者拍摄。修改参考样式后从源码重新截图，不使用生成图或后期改字代替实现。执行时仍以 [文案规范](content-style.md) 和 [动效连续性规范](motion-v2.md) 为准。

2.3 新增 [工作台](../assets/workbench.html) 的任务队列、项目文件和内容编辑场景；数据为明确标识的本地示例，任务计数不代表真实后台服务，草稿只保存于当前浏览器。跨分辨率的检查方法见 [专项审查](audit-responsive.md)，已执行的具体条件与结果见 [参考说明](visual-reference.md)。折叠视口采用 Chrome DevTools 官方预设作为代表，不声称替代真机。

2.3 同时新增 [SNS 聊天](../assets/chat.html)、[数字资产管理](../assets/asset-manager.html) 与 [3D 视窗](../assets/viewport3d.html)。这些界面和示例对象由本包实现，3D 参考图由实际运行画布截图；不将本地演示结果宣称为外部服务、真实文件资产库或硬件GPU性能验证。

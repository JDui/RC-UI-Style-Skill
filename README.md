# RC UI Style Skill 2.1

RedialC 的个人 UI 风格技能包：轻磨砂、分级圆角矩形、细描边、紧凑对齐，并融合 [Kiseki](https://kiseki.blog/) 的氛围、导航、卡片与内容动效模式。

这是可复制到不同 Agent 工作流的文件型 Skill。2.1 延续 2.0 的视觉、简洁文案与动效连续性要求，增加全面 UI 审查流程、操作往返逻辑、动效逐帧检查、对齐与留白测量、组件状态矩阵和可追溯报告。历史确认图保留在 [style-confirmation.png](skills/rc-ui-style/assets/style-confirmation.png)；其文字和数值不作为精确规格。

## 2.1 审查扩展

| 专题 | 检查内容 |
|---|---|
| [全面审查流程](skills/rc-ui-style/references/audit-workflow.md) | 枚举页面/组件/路径，安排环境与状态覆盖，区分证据，按影响分级并复验 |
| [往返逻辑审查](skills/rc-ui-style/references/audit-navigation.md) | 从哪里来到哪里去；多入口来源、同级与下级、关闭/取消/完成、历史返回、上下文恢复与来源失效回退 |
| [动效逐帧审查](skills/rc-ui-style/references/audit-motion.md) | 来源与目标、层级进退、上下媒体切换、首末帧、交接、中断反向、闪帧/跳变/错帧、加载竞争与合成性能 |
| [布局与留白审查](skills/rc-ui-style/references/audit-layout.md) | 边缘/中心/基线与光学重心、容器与网格、分组留白、密度、浮层锚点、响应式与字体/媒体边界 |
| [组件状态审查](skills/rc-ui-style/references/audit-components.md) | 命中与点穿、二次确认、浮层焦点、表单/IME、列表虚拟化、播放器、拖拽、状态和生命周期 |
| [审查报告模板](skills/rc-ui-style/references/audit-report-template.md) | 环境、过渡关系、检查账本、问题卡、相邻采样帧、几何值、修复与复验；覆盖率和通过比例分开 |

检查项包含操作方法、通过判据和证据要求；检查结论限于实际覆盖的环境与路径。静态截图、源码或平均 FPS 不能单独证明动画没有闪烁。保留真实数据、功能、媒体色彩和既有主题；新增文档不表示示例资产已经通过全部审查。

**往返关系是核心要求。** 对“入口 → 进入 → 同级切换 → 子层操作 → 关闭/取消/完成 → 返回”逐段核对，返回目标、筛选/排序、滚动、选择、焦点、对象身份和动画方向应相互对应。来源失效或深链直达时使用明确的父级回退，不统一跳首页或盲目退历史。

## 2.0 参考图

![RC UI Style Lab 2.0 布局与材质参考](skills/rc-ui-style/assets/style-reference-v2.webp)

图像为压缩构图预览。参考布局、玻璃分层、导航与卡片组合；不以图片中的文字、数据或动画表述作为产品要求。实际界面文案遵循 [2.0 文案规范](skills/rc-ui-style/references/content-style.md)，动画遵循 [2.0 连续性规范](skills/rc-ui-style/references/motion-v2.md)。

## 使用

完整复制 `skills/rc-ui-style/`，保留内部相对路径，放到目标 Agent 支持的技能目录。支持项目级 Codex skills 的环境可放入项目的 `.agents/skills/rc-ui-style/`；其他客户端按各自说明选择目录。复制文件不代表目标客户端已经加载成功，请在目标环境确认。

可直接对支持显式 skill 调用的 Agent 说：

> 使用 $rc-ui-style 改善当前界面，保留业务功能和既有主题。先说明采用的组件与动效规则，再实现并验收。

全面审查可用：

> 使用 $rc-ui-style 2.1 全面检查当前 GUI。先列页面、组件、状态与完整往返清单，遵循从哪里来到哪里去，核对返回目标、上下文恢复和层级衔接；再检查闪帧/跳变/错帧、元素对齐、视觉重心、留白和浮层命中。每项记录复现步骤与证据，区分已确认问题和未验证项。

审查并修复可用：

> 使用 $rc-ui-style 2.1 审查并修复当前界面的 UI 规范问题，保留业务和既有视觉方向。按严重度处理共同根因，复验原路径、连续操作与降级，交付修改、覆盖范围和残余问题。

不支持自动发现 skills 的 Agent，可让它先阅读 `skills/rc-ui-style/SKILL.md`。本仓库本身不向个人技能目录安装任何东西。

## 选择表现强度

2026-10-31 的 Kiseki 融合扩展了可选择的效果，不替换原有六个项目归纳出的基础语言。先按界面用途选择强度，再为每项效果确定用途与降级：

| 强度 | 常见用途 | 选择原则 |
|---|---|---|
| `restrained` | 编辑器、设置、桌面工具 | 短反馈、清晰状态、紧凑布局，默认不加持续装饰 |
| `expressive` | 图库、内容页、仪表盘 | 选择局部光晕、导航岛、Bento、内容过渡等适用机制 |
| `showcase` | 主页、作品入口 | 可加强环境与编排，内容仍立即可用，动效可关闭 |

材质 `glass / solid / outline / flat` 与浅深主题分别选择。光标聚光、局部视差等属于渐进增强；触摸、键盘、减少动效和低性能路径必须保持完整功能。原有组件页用于查看基础状态，新增效果页用于查看可选增强，不要求将整页示例移植到产品。

## 内容

- `SKILL.md`：工作入口、风格原则与引用路由。
- `references/visual-system.md`：配色、材质、圆角、密度与排版。
- `references/components.md`：按钮、导航、输入、卡片、状态与布局细节。
- `references/motion.md`：基础动效节奏与项目例外。
- `references/motion-v2.md`：2.0 场景连续性、中断、状态与性能验收。
- `references/content-style.md`：2.0 UI 文案写法、禁止项及验收。
- `references/audit-workflow.md`：2.1 全面 UI 审查入口、六轮检查、覆盖策略、证据和问题分级。
- `references/audit-navigation.md`：操作往返、真实来源、上下文恢复、层级/历史与返回回退。
- `references/audit-motion.md`：动画合理性、来源去向、逐帧连续性、中断与性能诊断。
- `references/audit-layout.md`：对齐、视觉重心、间距留白、定位、响应式与可读性检查。
- `references/audit-components.md`：控件、浮层、表单、媒体、列表等组件的状态和边界检查。
- `references/audit-report-template.md`：对象清单、覆盖账本、问题卡、帧与几何记录及复验模板。
- `references/acceptance.md`：视觉、交互、响应式及可访问性验收，含独立子线程分模块评分、证据覆盖率、阻断规则和复验模板。
- `references/source-map.md`：六个原有参考项目的固定版本证据，以及 Kiseki 的来源边界与例外。
- `references/kiseki-effects.md`：Kiseki 效果目录、证据等级、适用场景与融合矩阵。
- `references/effects-recipes.md`：增强效果的实现配方、接口、生命周期与降级约定。
- `assets/rc-ui.css`：可选、局部作用域的 CSS 起始模板。
- `assets/components.html`：无需依赖的组件状态示例，直接用浏览器打开。
- `assets/rc-effects.css`、`assets/rc-effects.js`：显式启用的增强效果；接入方式见实现配方。
- `assets/effects.html`：增强效果交互示例，配合基础资产直接使用。
- `assets/style-confirmation.png`：历史风格确认图。
- `assets/style-reference-v2.webp`：2.0 构图参考压缩预览；不作为文案或像素级验收依据。

## 边界

不把所有控件改成胶囊，不锁死蓝色，不让玻璃压过可读性，不把教学示例当产品规范。小型悬浮工具、大型仪表盘和媒体图库保留各自密度与圆角差异。装饰氛围与业务忙碌状态分开；减少动效、隐藏页暂停、触摸与低性能回退是实现的一部分。图片、视频及其他作品本体保持真实色彩，不随主题或氛围统一滤色。

本包不包含第三方项目源码复制、字体或图标依赖；来源链接用于追溯。未指定开源许可证，不据此授予其他参考项目的许可。

# RC UI Style Skill 2.5

RedialC 的个人 UI 风格技能包：轻磨砂、分级圆角矩形、细描边、紧凑对齐，并融合 [Kiseki](https://kiseki.blog/) 的氛围、导航、卡片与内容动效模式。

这是可复制到不同 Agent 工作流的文件型 Skill。2.5 将字体基线切换为 MiSans，新增 Liquid Glass 3.0 与扫掠动画规范，并将可运行 HTML 范例扩展为按产品任务区分的场景设计库。此前版本的跨分辨率衔接、操作一致性与八种可操作场景继续保留。

## 字体渲染对比

每次 UI 审查都将项目现有方案与 **MiSans** 在同一目标环境下对照。现有方案有可复核的可读性优势且布局稳定时保留；持平、效果较差或缺少对比证据时，采用 MiSans 并核对实际命中的字面。

历史截图来自 Linux Chromium 131 的 1280 × 720 视口、DPR 1，记录的是旧字体对照；它不能证明当前 MiSans 页面已完成浏览器截图或真实字体命中验证。请打开当前 HTML，在目标环境检查 Rendered Fonts 与实际字形。

[HTML 对照样本](skills/rc-ui-style/assets/font-comparison.html) · [审查与选用规则](skills/rc-ui-style/references/typography.md#字体选择与字形覆盖) · [MiSans 字体规范](skills/rc-ui-style/references/typography.md#字体选择与字形覆盖)

## 2.5 更新

- 字体基线切换为 MiSans，地区字形与代码字体按实际覆盖回退。
- 新增 Liquid Glass 3.0 分层材质、折射/高光、性能与无障碍降级规范。
- 新增扫掠动画的单次触发、时长、节流、中断与验收指导。
- 更新全部可操作 HTML 范例，按图库、SNS、资产管理、3D、工作台和展示首页采用不同材质密度；新增场景总览与统一扫掠事件桥。

## 2.4 更新

- **字体有明确标准**：新增 [字体渲染规范与 FNT-01～FNT-16](skills/rc-ui-style/references/typography.md)，从真实字面、字重、中日文回退、字号/行高/字距，到对比度、加载、缩放和动画终态逐项验收。
- **区分实现能力**：网页保留平台原生抗锯齿，落实字体选择和排版；原生或自绘界面单独检查覆盖率、颜色空间、DPI 和字形缓存。可变字重、光学尺寸与 Grade 只在字体真实支持时使用，不以 CSS 声明冒充渲染算法。
- **柔和同时保持清晰**：工具正文从 14px、约 1.6 行高起步，阅读正文 15–16px、1.65–1.75，辅助信息 12–13px；保留有依据的密集界面例外，禁止用模糊、描边、重影或降低文字不透明度制造质感。
- **实际页面对照**：新增 [字体预览](skills/rc-ui-style/assets/typography.html) 和 [局部字体基线](skills/rc-ui-style/assets/rc-typography.css)，统一现有示例的字体请求与排版规则。对照页支持明暗、字样及排版参数检查，不额外下载字体。
- **进入审查闭环**：主流程、三个示例 prompt、验收与报告模板均纳入字体证据。支持 Windows 的桌面项目重点检查 Win11、2560×1440 显示器、系统/浏览器 100%，并单列实际可用视口；Linux 截图与 DPR 模拟不能代替该平台实测。

本次 [2.4 检查记录](skills/rc-ui-style/assets/screenshots/typography-review.json) 覆盖源码审阅、脚本语法、本地链接、CSS 括号配对和明确实色组合的对比度计算。独立审查发现的语言继承、预览相对字号、3D 选中态文字对比度问题已修正并完成静态复验。该次检查未完成浏览器渲染、交互和 Windows 实测，也未生成新的截图；因此 2.4 的字体视觉效果及更新后的场景布局保持“未验证”。

## 2.3 更新

- **跨分辨率衔接**：新增 [RSP-01～RSP-12](skills/rc-ui-style/references/audit-responsive.md)，在同一页面实例中双向缩放、跨断点、旋转和改变高度；检查搜索、选择、草稿、焦点、滚动锚点与浮层是否连续。
- **操作逻辑一致**：新增 CON-01～CON-08，核对不同布局下同一动作的对象、范围、确认、结果、返回和副作用；收纳入口不能改变业务语义或造成重复执行。
- **覆盖具体屏幕形态**：矩阵包含 5K 与 1080P 高度带鱼屏、1080P～4K 常规显示器、折叠内外屏、手机长短竖屏和小窗。物理像素、CSS 视口、DPR、缩放与真实设备证据分别记录。
- **图库外示例**：新增 SNS 聊天、数字资产管理、真实 3D 视窗，以及任务队列、项目文件和内容编辑器，保留可操作状态、桌面与触控布局及截图源码；三个完整 prompt 同步加入上述审查要求。

2.3 的历史 [运行记录](skills/rc-ui-style/assets/screenshots/verification-report.json) 包含 **312 个配置用例，312 通过、0 失败**：280 个布局用例与 32 个同实例操作流程，后者记录 4,588 次尺寸切换；另有 19 张原始浏览器截图。这些记录只对其源码哈希、环境和路径有效，不能用于声明 2.4 修改后的字体或全部示例已经通过。

## 2.2 更新

- **真实界面参考**：同一份 HTML 展示浅色图库、深色设置和窄屏布局；字体、控件、照片与文字均由浏览器实际渲染。保留源文件、截图脚本、环境记录和照片来源。
- **按钮与文案审查**：按 TXT-01～TXT-08 核对动作、对象、危险确认、设置描述、状态、术语与复验；默认值、范围、保留期限和生效时机必须有实现依据。
- **三个可复制 prompt**：[按钮、文案与描述](skills/rc-ui-style/references/example-prompts.md#prompt-1)、[布局、层级与响应式](skills/rc-ui-style/references/example-prompts.md#prompt-2)、[往返逻辑与动画连续性](skills/rc-ui-style/references/example-prompts.md#prompt-3)。均要求完成已授权的实现和必要复验。

## 审查专题

| 专题 | 检查内容 |
|---|---|
| [全面审查流程](skills/rc-ui-style/references/audit-workflow.md) | 枚举页面/组件/路径，安排环境与状态覆盖，区分证据，按影响分级并复验 |
| [往返逻辑审查](skills/rc-ui-style/references/audit-navigation.md) | 从哪里来到哪里去；多入口来源、同级与下级、关闭/取消/完成、历史返回、上下文恢复与来源失效回退 |
| [动效逐帧审查](skills/rc-ui-style/references/audit-motion.md) | 来源与目标、层级进退、上下媒体切换、首末帧、交接、中断反向、闪帧/跳变/错帧、加载竞争与合成性能 |
| [分辨率衔接与操作一致性](skills/rc-ui-style/references/audit-responsive.md) | 同实例双向变形、断点/短高度/折叠、状态与焦点保持、动作契约、单次副作用与下一步操作 |
| [布局与留白审查](skills/rc-ui-style/references/audit-layout.md) | 边缘/中心/基线与光学重心、容器与网格、分组留白、密度、浮层锚点、响应式与字体/媒体边界 |
| [字体渲染与排版](skills/rc-ui-style/references/typography.md) | 实际字面与字重、中日文回退、明暗笔画与对比度、加载、DPI/缩放、动效终态和原生合成 |
| [Liquid Glass 3.0 与扫掠动画](skills/rc-ui-style/references/liquid-glass-3.md) | 玻璃分层、折射能力边界、边缘高光、扫掠触发、性能与无障碍降级 |
| [组件状态审查](skills/rc-ui-style/references/audit-components.md) | 命中与点穿、二次确认、浮层焦点、表单/IME、列表虚拟化、播放器、拖拽、状态和生命周期 |
| [按钮、文案与描述审查](skills/rc-ui-style/references/content-style.md) | 动作与真实副作用、危险确认、默认值和生效范围、可访问名称、结果未知与部分完成 |
| [审查报告模板](skills/rc-ui-style/references/audit-report-template.md) | 环境、过渡关系、检查账本、问题卡、相邻采样帧、几何值、修复与复验；覆盖率和通过比例分开 |

检查项包含操作方法、通过判据和证据要求；检查结论限于实际覆盖的环境与路径。静态截图、源码或平均 FPS 不能单独证明动画没有闪烁。保留真实数据、功能、媒体色彩和既有主题；新增文档不表示示例资产已经通过全部审查。

**往返关系是核心要求。** 对“入口 → 进入 → 同级切换 → 子层操作 → 关闭/取消/完成 → 返回”逐段核对，返回目标、筛选/排序、滚动、选择、焦点、对象身份和动画方向应相互对应。来源失效或深链直达时使用明确的父级回退，不统一跳首页或盲目退历史。

## 可运行 HTML 示例与截图

新增 [场景设计总览](skills/rc-ui-style/assets/scenarios.html)：以统一的 MiSans 基线展示图库、SNS、资产管理、3D 工作区、任务工作台与展示首页六种不同设计策略。每张预览卡都链接到可实际操作的独立范例。

### 在线预览

仓库已配置 GitHub Pages 工作流，发布目录为 `skills/rc-ui-style/`，入口为 `skills/rc-ui-style/index.html`。首次启用需在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**；启用后由 Actions 自动发布，后续 `skills/rc-ui-style/` 的更新会自动部署。

完整下载仓库后，本地打开下表对应 HTML，并保留配套 CSS、JavaScript 和素材。页面不需要构建或联网；GitHub 文件页只展示源码。

| 场景 | 本地入口参数 | 可以实际操作 |
|---|---|---|
| 场景设计总览 | [scenarios.html](skills/rc-ui-style/assets/scenarios.html) | 六种产品形态的视觉策略、材质范围与实际范例入口 |
| 基础组件 | [components.html](skills/rc-ui-style/assets/components.html) | 控件状态、主题切换、性能降级与 Liquid Glass 3.0 表面 |
| 效果实验室 | [effects.html](skills/rc-ui-style/assets/effects.html) | 材质切换、表现强度、扫掠高光、运行时初始化与销毁 |
| 字体对照 | [typography.html](skills/rc-ui-style/assets/typography.html) | 明暗切换、中日英与数字字样、字号/行高对照和恢复默认 |
| SNS 聊天 | [chat.html](skills/rc-ui-style/assets/chat.html) | 会话切换、独立消息草稿、本地发送、资料与返回 |
| 数字资产管理 | [asset-manager.html](skills/rc-ui-style/assets/asset-manager.html) | 目录与分类、筛选多选、资产属性、审核状态与清单导出 |
| 3D 视窗 | [viewport3d.html](skills/rc-ui-style/assets/viewport3d.html) | 实际渲染场景、相机操作、对象选择、变换与显示设置 |
| 图库 | `reference.html?scene=gallery` | 搜索、排序、收藏、多选、查看详情和下载照片 |
| 设置 | `reference.html?scene=settings` | 外观预览、保存、取消和恢复默认 |
| 任务队列 | `workbench.html?scene=tasks` | 筛选、选择、本地任务开始/暂停/继续与取消确认 |
| 项目文件 | `workbench.html?scene=files` | 搜索、排序、选择、详情、下载文本和导出所选清单 |
| 内容编辑 | `workbench.html?scene=editor` | 草稿输入、排版预览、校验、保存与还原 |

入口均支持 `theme=light` / `theme=dark`。示例记录与业务状态的作用范围见 [参考说明](skills/rc-ui-style/references/visual-reference.md)。

### 历史场景截图（2.3 捕获）

以下场景截图及屏幕形态表来自 2.3 的捕获清单，用于保留布局与任务结构参考。2.4/2.5 已调整字体与材质，当前视觉效果应打开最新 HTML 并按 [字体规范](skills/rc-ui-style/references/typography.md) 验收，不将这些旧图视为当前像素结果。

### SNS 聊天

![SNS聊天：会话、消息、编辑区和资料](skills/rc-ui-style/assets/screenshots/chat-desktop.png)

### 数字资产管理

![数字资产管理：目录分类、资源、选择和属性检查器](skills/rc-ui-style/assets/screenshots/assets-desktop.png)

### 3D 视窗

![真实3D视窗：场景树、渲染画布、工具栏和变换属性](skills/rc-ui-style/assets/screenshots/viewport3d-desktop.png)

### 任务队列

![任务队列：状态统计、任务列表、执行记录与批量操作](skills/rc-ui-style/assets/screenshots/tasks-desktop.png)

### 项目文件

![项目文件：非图片资源列表、搜索排序、文件信息与操作](skills/rc-ui-style/assets/screenshots/files-desktop.png)

### 内容编辑

![内容编辑器：表单、未保存状态和同源预览](skills/rc-ui-style/assets/screenshots/editor-desktop.png)

### 屏幕形态参考

| 形态 | CSS 视口 | 原始浏览器截图 |
|---|---:|---|
| 5K 宽屏 | 5120 × 1440 | [3D 视窗](skills/rc-ui-style/assets/screenshots/viewport3d-ultrawide.png)、[任务队列](skills/rc-ui-style/assets/screenshots/tasks-ultrawide-5k.png) |
| 1080P 高度带鱼屏 | 2560 × 1080 | [项目文件](skills/rc-ui-style/assets/screenshots/files-ultrawide-1080.png) |
| 折叠展开视口 | 690 × 829 | [项目文件](skills/rc-ui-style/assets/screenshots/files-foldable.png) |
| 手机短竖屏 | 390 × 640 | [任务队列](skills/rc-ui-style/assets/screenshots/tasks-phone-short.png) |
| 手机长竖屏 | 390 × 844 | [编辑器](skills/rc-ui-style/assets/screenshots/editor-phone-long.png) |
| 手机小窗 | 360 × 480 | [3D 视窗](skills/rc-ui-style/assets/screenshots/viewport3d-small-window.png)、[编辑器](skills/rc-ui-style/assets/screenshots/editor-small-window.png) |
| 折叠近方形 | 836 × 842 | [数字资产管理](skills/rc-ui-style/assets/screenshots/assets-foldable.png) |
| 聊天长竖屏 | 390 × 844 | [SNS 聊天](skills/rc-ui-style/assets/screenshots/chat-phone-long.png) |

这些截图采用 DPR 1，便于查看 CSS 布局；不会把截图尺寸冒充真机像素、系统缩放或折叠硬件验证。完整检查矩阵另含 5120 × 2160、3840 × 1080、3840 × 2160、2560 × 1440、1920 × 1080、多组折叠预设和最小 320 × 360 窗口，见 [机器可读矩阵](skills/rc-ui-style/scripts/reference_matrix.json)。

<details>
<summary>图库与设置参考</summary>

#### 浅色桌面图库

![浅色桌面图库](skills/rc-ui-style/assets/screenshots/gallery-light.png)

#### 深色设置

![深色桌面设置](skills/rc-ui-style/assets/screenshots/settings-dark.png)

#### 窄屏图库

<img src="skills/rc-ui-style/assets/screenshots/gallery-mobile.png" alt="窄屏图库：双列照片与触控入口" width="390">

</details>

更新参考图时先改 HTML、CSS 或 JavaScript，再重新截图；不能通过修图掩盖文字、对齐或布局问题。图片只证明记录的静态状态，操作一致性还需要在同一实例中执行“操作 → 变化尺寸 → 继续操作 → 返回”。[截图和复验说明](skills/rc-ui-style/references/visual-reference.md) 包含命令、来源校验和验证边界。

## 使用

完整复制 `skills/rc-ui-style/`，保留内部相对路径，放到目标 Agent 支持的技能目录。支持项目级 Codex skills 的环境可放入项目的 `.agents/skills/rc-ui-style/`；其他客户端按各自说明选择目录。复制文件不代表目标客户端已经加载成功，请在目标环境确认。

可直接对支持显式 skill 调用的 Agent 说：

> 使用 $rc-ui-style 改善当前界面，保留业务功能和既有主题。先说明采用的组件与动效规则，再实现并验收。

## 三个示例 prompt

下面是三个任务的开头；完整版本包含读取文件、覆盖清单、具体检查、实施、复验与交付要求，可从各自链接直接复制。

### 1. 按钮、文案与描述

> 使用【https://github.com/JDui/RC-UI-Style-Skill】的审查流程，检查当前目标项目全部 GUI 部分的按钮、文案、描述规则，并直接完成有依据的修正。

[复制完整 prompt 1](skills/rc-ui-style/references/example-prompts.md#prompt-1)。重点核对动作与副作用、危险确认、描述事实、状态反馈、可访问名称、字体可读性和跨布局语义。

### 2. 布局、分辨率衔接与操作一致性

> 使用【https://github.com/JDui/RC-UI-Style-Skill】的规范，对当前目标项目全部 GUI 进行布局、层级、对齐、视觉重心、留白与响应式审查，并完成有证据支持的修复。

[复制完整 prompt 2](skills/rc-ui-style/references/example-prompts.md#prompt-2)。覆盖字体渲染、实际支持的屏幕形态、缩放与短高度，在同一实例双向跨断点并继续操作，用字面、状态、对象和几何证据复验。

### 3. 往返逻辑与动画连续性

> 使用【https://github.com/JDui/RC-UI-Style-Skill】的审查流程，检查当前目标项目所有适用的 GUI 操作往返、层级衔接、动画连续性与状态竞争，并修复已确认的问题。

[复制完整 prompt 3](skills/rc-ui-style/references/example-prompts.md#prompt-3)。覆盖真实来源、上下文恢复、首末帧、交接、中断、乱序、快速往返、字体加载与动画终态清晰度。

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
- `references/liquid-glass-3.md`：Liquid Glass 3.0 分层材质、折射/高光、扫掠动画、性能与无障碍降级。
- `references/typography.md`：字体、字重与变量轴、中日文混排、平台渲染边界、原生合成和 FNT-01～FNT-16 验收。
- `references/components.md`：按钮、导航、输入、卡片、状态与布局细节。
- `references/motion.md`：基础动效节奏与项目例外。
- `references/motion-v2.md`：2.0 场景连续性、中断、状态与性能验收。
- `references/content-style.md`：UI 文案、按钮语义、危险确认、描述事实、状态与专项审查。
- `references/example-prompts.md`：三个可独立复制的审查并修复 prompt。
- `references/visual-reference.md`：真实 HTML 参考说明、规则映射、截图复现与验证边界。
- `references/audit-workflow.md`：2.1 全面 UI 审查入口、六轮检查、覆盖策略、证据和问题分级。
- `references/audit-navigation.md`：操作往返、真实来源、上下文恢复、层级/历史与返回回退。
- `references/audit-motion.md`：动画合理性、来源去向、逐帧连续性、中断与性能诊断。
- `references/audit-responsive.md`：跨分辨率、缩放与折叠衔接，以及动作对象、范围和副作用一致性。
- `references/audit-layout.md`：对齐、视觉重心、间距留白、定位、响应式与可读性检查。
- `references/audit-components.md`：控件、浮层、表单、媒体、列表等组件的状态和边界检查。
- `references/audit-report-template.md`：对象清单、覆盖账本、问题卡、帧与几何记录及复验模板。
- `references/acceptance.md`：视觉、交互、响应式及可访问性验收，含独立子线程分模块评分、证据覆盖率、阻断规则和复验模板。
- `references/source-map.md`：六个原有参考项目的固定版本证据，以及 Kiseki 的来源边界与例外。
- `references/kiseki-effects.md`：Kiseki 效果目录、证据等级、适用场景与融合矩阵。
- `references/liquid-glass-3.md`：Liquid Glass 3.0 材质分层、折射边界、扫掠动画、性能与无障碍规范。
- `references/effects-recipes.md`：增强效果的实现配方、接口、生命周期与降级约定。
- `assets/rc-ui.css`：可选、局部作用域的 CSS 起始模板。
- `assets/rc-typography.css`：显式启用的字体与排版基线，映射到目标项目 token 后使用。
- `assets/typography.html`、`assets/typography.css`、`assets/typography.js`：真实 HTML 字样、明暗与排版对照，无网络字体依赖。
- `assets/components.html`：无需依赖的组件状态示例，直接用浏览器打开。
- `assets/rc-effects.css`、`assets/rc-effects.js`、`assets/rc-effects-boot.js`：增强材质、生命周期与统一扫掠触发；接入方式见实现配方。
- `assets/scenarios.html`、`assets/scenarios.css`、`assets/scenarios.js`：六种不同产品场景的响应式设计总览与入口。
- `assets/effects.html`：增强效果交互示例，配合基础资产直接使用。
- `assets/reference.html`、`assets/reference.css`、`assets/reference.js`：可直接打开的响应式参考界面。
- `assets/workbench.html`、`assets/workbench.css`、`assets/workbench.js`：任务队列、项目文件、内容编辑三种非图库参考。
- `assets/chat.html`、`assets/chat.css`、`assets/chat.js`：SNS 会话、消息与独立草稿。
- `assets/asset-manager.html`、`assets/asset-manager.css`、`assets/asset-manager.js`：数字资产分类、选择与属性编辑。
- `assets/viewport3d.html`、`assets/viewport3d.css`、`assets/viewport3d.js`：真实 3D 渲染、相机和对象操作。
- `assets/reference-media/`：离线示例照片及来源说明。
- `assets/screenshots/`：参考 HTML 的原始浏览器截图和捕获清单。
- `assets/screenshots/verification-report.json`：2.3 历史配置用例、状态摘要、尺寸路径和源码校验值。
- `assets/screenshots/typography-review.json`：2.4 字体静态检查、修正记录与运行验证限制。
- `scripts/capture_references.py`：按矩阵生成原始浏览器截图。
- `scripts/verify_references.py`：多视口布局、同实例双向缩放、折叠尺寸迁移和真实操作检查。
- `scripts/reference_matrix.json`：32 组代表性视口与 19 个截图场景。
- `scripts/reference_runtime.py`：共用的浏览器、资源检查、尺寸测量和来源校验。

## 边界

不把所有控件改成胶囊，不锁死蓝色，不让玻璃压过可读性，不把教学示例当产品规范。小型悬浮工具、大型仪表盘和媒体图库保留各自密度与圆角差异。装饰氛围与业务忙碌状态分开；减少动效、隐藏页暂停、触摸与低性能回退是实现的一部分。图片、视频及其他作品本体保持真实色彩，不随主题或氛围统一滤色。

本包不包含第三方项目源码复制、外部字体或图标依赖。参考页的示例照片按 [来源与许可说明](skills/rc-ui-style/assets/reference-media/SOURCES.md) 本地保存；这些照片的许可与本包代码分开。未指定本包开源许可证，不据此授予其他参考项目的许可。

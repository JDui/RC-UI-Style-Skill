# RC UI Style Skill · 2.9

RedialC 的界面设计与审查技能包。**窗口收窄时，抬头保持一行。** 先省去重复信息，再把次要操作分组放进“更多”。放宽窗口，原控件和正在编辑的内容回到栏内。

**[打开交互展示台][demo]**　·　[图标与浮窗][components]　·　[试用色散玻璃][effects]　·　[安装与使用](#安装与使用)　·　[设计规范][skill]

<a href="https://jdui.github.io/RC-UI-Style-Skill/"><img src="skills/rc-ui-style/assets/screenshots/studio-overview.jpg" width="760" alt="RC UI Studio 2.9 的单行工具栏、山谷照片、铜色低多边形光环和场景索引"></a>

## 逛展示台

| 应用示例 | 操作 |
| --- | --- |
| [AgentLink](https://jdui.github.io/RC-UI-Style-Skill/#agentlink) | 编辑和复制 Prompt，回放模拟接管、进度合并、画面抽检与空闲重载 |
| [器材时间树](https://jdui.github.io/RC-UI-Style-Skill/#clist) | 三键平移、指针缩放、适应画板、点击节点展开详情 |
| [拍摄数据分析](https://jdui.github.io/RC-UI-Style-Skill/#analytics) | 切换五个分析分区，点击月份、器材组合与日历联动筛选 |
| [视频输出预设](https://jdui.github.io/RC-UI-Style-Skill/#composer) | 预设拖放、队列勾选、参数调节、匹配连线与覆盖确认 |

三个场景均为本地演示。[实现与验收](skills/rc-ui-style/references/linked-scenes.md)


[卡片删除与撤销](skills/rc-ui-style/references/card-delete.md) · 在影像图库点垃圾桶，再原位确认，10 秒内可翻回。演示只影响本页样例，可重置。

[影像图库](https://jdui.github.io/RC-UI-Style-Skill/#gallery) · 宽屏下把鼠标停在照片上 375 毫秒，查看[同组多图预览](skills/rc-ui-style/references/cover-preview.md)。可在外观设置中关闭。

用[界面去冗余十项检查](skills/rc-ui-style/references/interface-review.md)对照外观设置的整行开关、图库详情的图片占位，以及资产和任务列表的异常提示。

点击顶部的**自适应**，在手机、横屏、小窗、平板、方形、笔记本、桌面和超宽屏之间切换，也可以输入宽高、互换方向。场景按指定的 CSS 尺寸重新排版，预览外框等比缩小。在尺寸面板可查看缩放比例。预览保留当前任务，设备像素比与输入方式仍来自所在浏览器。

| 想看什么 | 可以试试 |
| --- | --- |
| [组件排版与对齐][alignment] | 打开「自适应」，对照宽高输入框、交换键、应用键与下方预设的两列边线。[查看桌面](skills/rc-ui-style/assets/screenshots/size-picker.png) · [查看 320px 触屏](skills/rc-ui-style/assets/screenshots/size-picker-touch.png) |
| [图标与浮窗][components] | 在第一行点按四芒星、爱心、图钉和书签。点「预览浮窗」，比较八种图标在明暗底纹上的轮廓。[查看展开与收回动图][focus-motion] |
| [分级收纳][components] | 拖动容器宽度，观察“显示格式”和筛选组依次收起。点“切换方向”比较三种过渡的中断与反向。 |
| [排版实验室][typography] | 开关对齐参考线，调整曝光、色温与角度，检查数字末位、单位与文字基线。 |
| [图库][gallery] | 搜索照片、切换排序，打开大图后回到原来的位置。 |
| [聊天][chat] | 点输入栏左侧的图片加号，添加图片或文件。切换会话再回来，点纸飞机发送。消息和附件只在当前页面保留。 |
| [3D 视窗][viewport] | 旋转相机、选择对象，调整窗口比例后继续操作。 |
| [Liquid Glass 3.0 · 切窗扫掠][effects] | 点击不同底图，从落点观察单圈干涉色和消退的网点。点「重播扫掠」从中心播放，暂停后拖动「扫掠进度」逐帧查看。[动图](skills/rc-ui-style/assets/screenshots/glass-sweep.webp) · [切窗范本](https://github.com/JDui/wechat-selkies/blob/b378f57b375ac340f1f5377107a8911b849e892e/root/usr/share/selkies/selkies-dashboard/src/selkies-aggregate.js#L125-L361) |

每个表面最多选一种底纹。浅色优先点阵，暗色优先网格。侧栏和抬头留素，波段只在实验室的折射样本中出现。工具栏的几何图形按钮可关闭装饰，浏览器记住选择。

<details>
<summary>查看 2.9 的控件、聊天、实验室和侧栏截图</summary>

**[任务队列](https://jdui.github.io/RC-UI-Style-Skill/#tasks)**　使用鼠标时，工具栏控件统一为 28px 高，间隔 6px。下拉文字与箭头各距边框 10px。触控保留 44px 高的操作区。

![任务队列工具栏](skills/rc-ui-style/assets/screenshots/compact-tasks.png)

**[会话消息][chat]**　会话行高 56px，间隔 2px。名称与时间对齐，第二行放预览和未读数。读完后预览可以用满第二行。

![紧凑会话列表的选中和未读状态](skills/rc-ui-style/assets/screenshots/compact-chat-list.png)

悬浮输入栏默认一行，桌面高 40px，窄屏和触控高 48px。左侧添加图片或文件，右侧用纸飞机发送。附件在上方单行排列，可逐个移除，也能单独发送。

![桌面悬浮输入栏与左侧账户行的中心对齐](skills/rc-ui-style/assets/screenshots/compact-chat.png)

![深色手机界面中的图片缩略图、文件和发送按钮](skills/rc-ui-style/assets/screenshots/compact-chat-files.png)

**[动效实验室][effects]**　首行对齐折射玻璃与材质参数。试试「波段」底图，依次切换磨砂 0、2、4 档，观察斜线、弧线与倒角。

![实验室首行](skills/rc-ui-style/assets/screenshots/compact-effects.jpg)

同一视口下的 2 档磨砂。照片按需生成 mipmap，再做横向、纵向两次快速高斯近似。拖动和点击波纹共用滤好的像素，倒角绘制精度独立于磨砂强度。[采样规则][glass] · [渲染代码][lens]

| 旧版单次缩图 | 逐级缩图与快速高斯 |
| --- | --- |
| ![旧版波段斜线的台阶](skills/rc-ui-style/assets/screenshots/frost-before.png) | ![预滤波后的波段斜线与倒角](skills/rc-ui-style/assets/screenshots/frost-mipmap.png) |

**[内容编辑](https://jdui.github.io/RC-UI-Style-Skill/#editor)**　侧栏从品牌下方向下排列。组内间隔 2px，组间留 12px，余量留在末项下方。短窗可以单独滚动侧栏。双栏编辑区上下对齐，预览独立滚动。

![编辑器与侧栏分组](skills/rc-ui-style/assets/screenshots/compact-editor.png)

</details>

打开右上角「自适应」或图库大图，观察背景从浮窗中心向远角虚化。按 Esc 返回。减少动效模式直接呈现终态，低性能模式用静态遮罩。

任务列表将操作与名称对齐，文件列表在窄窗中合并类型、大小和位置。

同页还有资产管理、任务队列、项目文件、内容编辑、设置与字形对照。首页的铜色几何体只在入场、转动和交互时绘制。可关闭展示动效，或跟随系统减少动态效果。

## 复用实现

| 目标 | 规范与代码 |
| --- | --- |
| 单行工具栏 | [分级与宽度预算][bar] · [样式][bar-css] · [布局与焦点][bar-js] · [各场景接入][adapters] |
| 文字与对齐 | [混排、数值和单位][type] · [局部字体样式][type-css] |
| 玻璃与扫光 | [材质分层][glass] · [照片采样与倒角][lens] · [波峰与色散][spectrum] · [裁剪与网格][sweep-css] · [触发与取消][sweep-js] |
| 底纹与图标 | [表面选择][identity] · [SVG 语义映射][symbols] · [交互样例][symbol-demo] |
| SNS 悬浮输入栏 | [尺寸与行为](skills/rc-ui-style/references/components.md#sns-悬浮输入栏) · [结构](skills/rc-ui-style/assets/chat.html) · [样式](skills/rc-ui-style/assets/chat.css) · [附件和独立草稿](skills/rc-ui-style/assets/chat.js) |
| 临时浮窗 | [径向遮罩][focus-css] · [定位与交接][focus-js] · [动效规范][continuity] |
| 场景与几何 | [交接与中断][continuity] · [切换实现][shell] · [按需绘制的低多边形][optics] |

## 安装与使用

1. 下载仓库，把完整的 [`skills/rc-ui-style/`][folder] 复制到目标客户端的技能目录。Codex 项目可放在 `.agents/skills/rc-ui-style/`。
2. 在目标项目里调用 `$rc-ui-style`，说明要改的界面和希望保留的交互。也可以让 Agent 直接阅读 [SKILL.md][skill]。

> 使用 $rc-ui-style 调整这个资产浏览器。宽屏要能同时看清资源和属性，窄屏收起属性后要保留选择。给切换和保存加上可辨认的反馈，再验证这两条操作路径。

## 按任务查规范

- **组件对齐**　[32 种排版场景][alignment]列出外框、浮层、表单、数值和内容组件该对齐的边线，以及宽度、字号和状态变化后的处理方式。
- **布局与密度**　规划列表、画布和侧栏分别占多少空间，检查窗口变化时选择和焦点能否延续。[视觉系统][visual] · [跨分辨率衔接][responsive]
- **材质与文字**　决定哪些表面使用玻璃、扫光在何时出现，以及中日文混排采用哪些字形。[Liquid Glass 3.0][glass] · [字体与排版][type]
- **动效与验收**　检查打开、返回和快速反向切换时的画面交接，按实际操作记录问题。[动效审查][motion] · [审查流程][audit] · [示例指令][prompts]

## 在本地复验

安装 Python、Playwright 与 Chromium，在仓库根目录运行。也可用 `--browser` 指定 Chromium 路径。

```sh
python -m pip install playwright
python -m playwright install chromium
python skills/rc-ui-style/scripts/verify_studio.py --alignment
python skills/rc-ui-style/scripts/verify_studio.py
python skills/rc-ui-style/scripts/verify_studio.py --benchmark
python skills/rc-ui-style/scripts/verify_references.py --output verification-local.json
```

`--alignment` 单独复验外框。发布前用鼠标和模拟触控各检查 17 组窗口与字号，指定共边、等高或共中心的元素偏差超过 1 CSS px 会阻止发布。

[展示台测试][studio-test]覆盖按像素双向缩放、焦点与选区、草稿旋转、加载与反向切换、连续换图、原图往返、径向扫掠的进度连续性、磨砂斜线误差与缓存复用、两侧色散与波纹采样预算、抬头等高、选择框内缩、侧栏上对齐与分组间距、会话行高与未读标记、悬浮输入栏与末条消息的间距、底纹互斥、图标一致性、浮窗首帧与快速反向，以及鼠标和触控模拟下的场景尺寸抽查。独立页面沿用[原有矩阵和操作验证][reference]。浏览器测试不能代替目标系统字体、触屏、输入法与 GPU 实测。

`--benchmark` 单独测量同一张森林照片上移动 580 × 226 像素玻璃的绘制成本。每种 DPR 预热 15 次、采样 100 次，输出画布实际尺寸、单次调用中位数和 P95。比较不同版本时，用同一台设备、同一浏览器和 `--url` 指向各自的展示台根目录。该数据不含页面合成，不能推算整页帧率。

<details>
<summary>参考来源与历史记录</summary>

[风格来源与项目例外][sources] 收录了原始项目和 Kiseki 的引用依据。[参考说明][reference] 保留了 2.3 的浏览器截图、运行记录与复验方法。[2.4 字体检查记录][font-report] 列出了当时检查的源码、链接与对比度。每份记录都对应其标注的版本和环境。

</details>

[demo]: https://jdui.github.io/RC-UI-Style-Skill/
[gallery]: https://jdui.github.io/RC-UI-Style-Skill/#gallery
[chat]: https://jdui.github.io/RC-UI-Style-Skill/#chat
[viewport]: https://jdui.github.io/RC-UI-Style-Skill/#viewport3d
[identity]: skills/rc-ui-style/assets/rc-identity.css
[symbols]: skills/rc-ui-style/assets/rc-symbols.js
[symbol-demo]: skills/rc-ui-style/assets/studio-symbols.js
[focus-css]: skills/rc-ui-style/assets/rc-focus.css
[focus-js]: skills/rc-ui-style/assets/rc-focus.js
[focus-motion]: skills/rc-ui-style/assets/screenshots/focus-reveal.webp
[effects]: https://jdui.github.io/RC-UI-Style-Skill/#effects
[folder]: skills/rc-ui-style/
[skill]: skills/rc-ui-style/SKILL.md
[visual]: skills/rc-ui-style/references/visual-system.md
[responsive]: skills/rc-ui-style/references/audit-responsive.md
[glass]: skills/rc-ui-style/references/liquid-glass-3.md
[type]: skills/rc-ui-style/references/typography.md
[motion]: skills/rc-ui-style/references/audit-motion.md
[audit]: skills/rc-ui-style/references/audit-workflow.md
[prompts]: skills/rc-ui-style/references/example-prompts.md
[sources]: skills/rc-ui-style/references/source-map.md
[reference]: skills/rc-ui-style/references/visual-reference.md
[font-report]: skills/rc-ui-style/assets/screenshots/typography-review.json

[components]: https://jdui.github.io/RC-UI-Style-Skill/#components
[typography]: https://jdui.github.io/RC-UI-Style-Skill/#typography
[bar]: skills/rc-ui-style/references/adaptive-header.md
[bar-css]: skills/rc-ui-style/assets/rc-bar.css
[bar-js]: skills/rc-ui-style/assets/rc-bar.js
[adapters]: skills/rc-ui-style/assets/studio-bars.js
[type-css]: skills/rc-ui-style/assets/rc-typography.css
[lens]: skills/rc-ui-style/assets/studio-glass.js
[spectrum]: skills/rc-ui-style/assets/studio-spectrum.js
[sweep-css]: skills/rc-ui-style/assets/rc-effects.css
[sweep-js]: skills/rc-ui-style/assets/rc-effects-boot.js
[continuity]: skills/rc-ui-style/references/motion-v2.md
[shell]: skills/rc-ui-style/assets/studio.js
[optics]: skills/rc-ui-style/assets/studio-optics.js
[alignment]: skills/rc-ui-style/references/alignment.md
[studio-test]: skills/rc-ui-style/scripts/verify_studio.py

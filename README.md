# RC UI Style Skill · 2.7

RedialC 的界面设计与审查技能包。**窗口收窄时，抬头保持一行。** 先省去重复信息，再把次要操作分组放进“更多”。放宽窗口，原控件和正在编辑的内容回到栏内。

**[打开交互展示台][demo]**　·　[试用色散玻璃][effects]　·　[安装与使用](#安装与使用)　·　[设计规范][skill]

<a href="https://jdui.github.io/RC-UI-Style-Skill/"><img src="skills/rc-ui-style/assets/screenshots/studio-overview.jpg" width="760" alt="RC UI Studio 2.7 的单行工具栏、山谷照片、铜色低多边形光环和场景索引"></a>

## 逛展示台

点击顶部的**自适应**，在手机、横屏、小窗、平板、方形、笔记本、桌面和超宽屏之间切换，也可以输入宽高、互换方向。场景按指定的 CSS 尺寸重新排版，预览外框等比缩小。在尺寸面板可查看缩放比例。预览保留当前任务，设备像素比与输入方式仍来自所在浏览器。

| 想看什么 | 可以试试 |
| --- | --- |
| [分级收纳][components] | 拖动容器宽度，观察“显示格式”和筛选组依次收起。点“切换方向”比较三种过渡的中断与反向。 |
| [排版实验室][typography] | 开关对齐参考线，调整曝光、色温与角度，检查数字末位、单位与文字基线。 |
| [图库][gallery] | 搜索照片、切换排序，打开大图后回到原来的位置。 |
| [聊天][chat] | 在两个会话里分别留下草稿，再切回来继续输入。 |
| [3D 视窗][viewport] | 旋转相机、选择对象，调整窗口比例后继续操作。 |
| [Liquid Glass 3.0 · 扫掠高光][effects] | 选择第二张底图「波段」，把色散从 0 拖到 100。点按玻璃观察波纹，再暂停、对照原图、返回玻璃，检查光带的位置。[查看扫光动图][sweep-recording] |

工具栏上的几何图形按钮可以开关网格、波段和网点。偏好保存在当前浏览器。任务列表将操作与名称对齐，文件列表在窄窗中合并类型、大小和位置。

同页还有资产管理、任务队列、项目文件、内容编辑、设置与字形对照。首页的铜色几何体只在入场、转动和交互时绘制。可关闭展示动效，或跟随系统减少动态效果。

## 复用实现

| 目标 | 规范与代码 |
| --- | --- |
| 单行工具栏 | [分级与宽度预算][bar] · [样式][bar-css] · [布局与焦点][bar-js] · [各场景接入][adapters] |
| 文字与对齐 | [混排、数值和单位][type] · [局部字体样式][type-css] |
| 玻璃与扫光 | [材质分层][glass] · [照片采样与倒角][lens] · [波峰与色散][spectrum] · [反射带][sweep-css] · [触发与取消][sweep-js] |
| 场景与几何 | [交接与中断][continuity] · [切换实现][shell] · [按需绘制的低多边形][optics] |

## 安装与使用

1. 下载仓库，把完整的 [`skills/rc-ui-style/`][folder] 复制到目标客户端的技能目录。Codex 项目可放在 `.agents/skills/rc-ui-style/`。
2. 在目标项目里调用 `$rc-ui-style`，说明要改的界面和希望保留的交互。也可以让 Agent 直接阅读 [SKILL.md][skill]。

> 使用 $rc-ui-style 调整这个资产浏览器。宽屏要能同时看清资源和属性，窄屏收起属性后要保留选择。给切换和保存加上可辨认的反馈，再验证这两条操作路径。

## 按任务查规范

- **布局与密度**　规划列表、画布和侧栏分别占多少空间，检查窗口变化时选择和焦点能否延续。[视觉系统][visual] · [跨分辨率衔接][responsive]
- **材质与文字**　决定哪些表面使用玻璃、扫光在何时出现，以及中日文混排采用哪些字形。[Liquid Glass 3.0][glass] · [字体与排版][type]
- **动效与验收**　检查打开、返回和快速反向切换时的画面交接，按实际操作记录问题。[动效审查][motion] · [审查流程][audit] · [示例指令][prompts]

## 在本地复验

安装 Python、Playwright 与 Chromium，在仓库根目录运行。也可用 `--browser` 指定 Chromium 路径。

```sh
python -m pip install playwright
python -m playwright install chromium
python skills/rc-ui-style/scripts/verify_studio.py
python skills/rc-ui-style/scripts/verify_studio.py --benchmark
python skills/rc-ui-style/scripts/verify_references.py --output verification-local.json
```

[展示台测试][studio-test]覆盖按像素双向缩放、焦点与选区、草稿旋转、加载与反向切换、连续换图、原图往返、双向扫光的位置连续性、边缘色散与波纹采样预算，以及鼠标和触控模拟下的场景尺寸抽查。独立页面沿用[原有矩阵和操作验证][reference]。浏览器测试不能代替目标系统字体、触屏、输入法与 GPU 实测。

`--benchmark` 单独测量同一张森林照片上移动 580 × 226 像素玻璃的绘制成本。每种 DPR 预热 15 次、采样 100 次，输出画布实际尺寸、单次调用中位数和 P95。比较不同版本时，用同一台设备、同一浏览器和 `--url` 指向各自的展示台根目录。该数据不含页面合成，不能推算整页帧率。

<details>
<summary>参考来源与历史记录</summary>

[风格来源与项目例外][sources] 收录了原始项目和 Kiseki 的引用依据。[参考说明][reference] 保留了 2.3 的浏览器截图、运行记录与复验方法。[2.4 字体检查记录][font-report] 列出了当时检查的源码、链接与对比度。每份记录都对应其标注的版本和环境。

</details>

[demo]: https://jdui.github.io/RC-UI-Style-Skill/
[gallery]: https://jdui.github.io/RC-UI-Style-Skill/#gallery
[chat]: https://jdui.github.io/RC-UI-Style-Skill/#chat
[viewport]: https://jdui.github.io/RC-UI-Style-Skill/#viewport3d
[sweep-recording]: skills/rc-ui-style/assets/screenshots/glass-sweep.webp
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
[studio-test]: skills/rc-ui-style/scripts/verify_studio.py

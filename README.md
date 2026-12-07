# RC UI Style Skill

RedialC 的界面设计与审查技能包。用 MiSans、细描边和紧凑的间距组织工具界面，用轻磨砂、扫光与过渡提示选中、切换和操作完成。

**[打开交互展示台][demo]**　·　[安装与使用](#安装与使用)　·　[设计规范][skill]

<a href="https://jdui.github.io/RC-UI-Style-Skill/"><img src="skills/rc-ui-style/assets/screenshots/studio-overview.jpg" width="760" alt="RC UI Studio 实际首屏：标签导航、山谷摄影预览、动态光环与场景索引"></a>

## 逛展示台

所有场景都在同一页，通过标签切换。可以先选一个场景，边操作边改变窗口比例，观察内容区和工具的位置。

| 想看什么 | 可以试试 |
| --- | --- |
| [图库][gallery] | 搜索照片、切换排序，打开大图后回到原来的位置。 |
| [聊天][chat] | 在两个会话里分别留下草稿，再切回来继续输入。 |
| [3D 视窗][viewport] | 旋转相机、选择对象，调整窗口比例后继续操作。 |
| [Liquid Glass 3.0 · 扫掠高光][effects] | 拖动高光位置，或切换原图对照。[查看扫光实录][sweep-recording] |

同页还有资产管理、任务队列、项目文件、内容编辑、设置、组件与字体样本。

## 安装与使用

1. 下载仓库，把完整的 [`skills/rc-ui-style/`][folder] 复制到目标客户端的技能目录。Codex 项目可放在 `.agents/skills/rc-ui-style/`。
2. 在目标项目里调用 `$rc-ui-style`，说明要改的界面和希望保留的交互。也可以让 Agent 直接阅读 [SKILL.md][skill]。

> 使用 $rc-ui-style 调整这个资产浏览器。宽屏要能同时看清资源和属性，窄屏收起属性后要保留选择。给切换和保存加上可辨认的反馈，再验证这两条操作路径。

## 按任务查规范

- **布局与密度**　规划列表、画布和侧栏分别占多少空间，检查窗口变化时选择和焦点能否延续。[视觉系统][visual] · [跨分辨率衔接][responsive]
- **材质与文字**　决定哪些表面使用玻璃、扫光在何时出现，以及中日文混排采用哪些字形。[Liquid Glass 3.0][glass] · [字体与排版][type]
- **动效与验收**　检查打开、返回和快速反向切换时的画面交接，按实际操作记录问题。[动效审查][motion] · [审查流程][audit] · [示例指令][prompts]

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

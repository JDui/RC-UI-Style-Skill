# 字体渲染与排版

把“柔和、精美”落实为稳定的笔画、开放的字腔、均匀的灰度、清楚的层级和连续的阅读节奏。保留小字辨识能力；不把发虚、细到断笔或低对比度当作柔和。本页是 RC 2.7 的实现与审查约定，尺寸和字重是设计起点，不是浏览器标准保证的视觉结果。

## 目录

- [先确认渲染边界](#先确认渲染边界)
- [字体选择与字形覆盖](#字体选择与字形覆盖)
- [字号字重与阅读节奏](#字号字重与阅读节奏)
- [Web 实施顺序](#web-实施顺序)
- [字体加载与布局稳定](#字体加载与布局稳定)
- [DPI缩放与动效清晰度](#dpi缩放与动效清晰度)
- [原生与自绘渲染管线](#原生与自绘渲染管线)
- [禁止的伪优化](#禁止的伪优化)
- [FNT验收矩阵](#fnt验收矩阵)
- [取证与交付](#取证与交付)
- [第一手依据](#第一手依据)

## 先确认渲染边界

| 技术形态 | 可控制内容 | 实施边界 |
|---|---|---|
| 浏览器、WebView、Electron、Tauri 的 DOM 界面 | 字体文件、匹配、语言、字号、字重、排版、颜色、加载和合成层组织 | 字形栅格化由浏览器和平台实现；CSS 不能选用统一的 DirectWrite、CoreText 或 FreeType 算法，也不能保证不同系统逐像素一致 |
| Canvas 2D 文字 | 字体与排版属性、逻辑/物理画布尺寸、绘制变换 | 仍使用宿主文字系统；`imageSmoothingEnabled` 不是文字抗锯齿开关；Canvas 绘制不自动提供 DOM 的文本选择和辅助技术语义 |
| 原生文本控件、Skia 或已有 Rust UI 框架 | 框架暴露的字体、shaping、栅格化、DPI 与缓存配置 | 先沿用受维护的文本后端；核对框架实际行为，不在输出上重复 gamma 校正、模糊或加粗 |
| 自有 FreeType / GPU 字形图集管线 | shaping、glyph coverage、hinting、图集、混合和颜色空间 | 只有这里才按下文实现和验证底层算法；不能用本页的架构约定冒充已经落地的渲染引擎 |

`-webkit-font-smoothing` 与 `-moz-osx-font-smoothing` 是 macOS 的非标准控制，不是 Windows 抗锯齿补丁。默认保留平台选择；若某个 macOS 表面确有经过同环境对照的需要，局部启用并记录该例外。[S1]

## 字体选择与字形覆盖

MiSans 是 RC 的首选 UI 字体。简体中文优先使用 MiSans；按实际字库包的 family/face 名称配置，不臆造 MiSans SC、MiSans TC 等未确认的家族名。繁体中文和日文分别检查地区字形，若实际版本不满足字形规范，则按语言回退到 PingFang TC、Microsoft JhengHei、Hiragino Sans、Yu Gothic UI 或 Noto CJK 对应字面。代码与路径继续使用等宽字体。目标环境未预装时，按项目许可与分发策略自托管或提供安装说明，并在干净环境复验实际命中。

1. 每次 UI 审查抽取正文、最小标签与数字，固定内容、字号、字重、行高、背景、视口和缩放，将目标环境字体与 MiSans 并排截图。检查难辨字符、密集笔画、明暗底字腔、换行、裁切和加载跳动。低分辨率取 720p/1080p、100% 原尺寸样本。持平、较差或缺少同条件证据时采用 MiSans；目标环境未预装时按许可自托管或提供安装说明，并在干净环境复验实际命中。简体中文以 MiSans 为首选；繁体中文、日文和代码按真实语言与覆盖情况回退。可复用样式见 [rc-typography.css](../assets/rc-typography.css)。
2. 中文界面声明 `lang="zh-CN"`；日文与繁体片段标注真实语言，并选用相应字形回退。语言标记不能凭空补足缺字，也不能保证某个显式置前的字体自动改用另一地区字形。
3. 西文/UI 字体、简中、繁中、日文和等宽数字/代码分别考虑。混排核对 x-height、汉字字面、标点、基线及数字宽度；不要用 `transform: translateY()` 逐字修理错误字体配对。
4. 需要跨设备更一致的字形时，选择授权明确、可自行托管的字体包；记录来源、版本、许可证、文件大小、覆盖语言、真实样式与 variable axes。随项目发布实际文件，再启用对应 CSS；不把机器上的商业系统字库复制进仓库。
5. 按实际使用范围选择静态字重或可变字体。请求 `500`、`600` 不等于系统一定提供对应字面；只有 Regular/Bold 的字体可能匹配到相同结果。`550`、`650` 也不会让静态字体产生中间轮廓。[S2]
6. 受控 UI 避免合成粗体、斜体。禁用合成前确认所需真实样式或可接受的替代字面存在；富文本的 `strong` / `em` 不能因样式缺失而失去可感知的强调。不要对整个已有产品盲目追加 `font-synthesis: none`。[S3]
7. 图标继续使用项目已有 SVG/图标体系；正文、按钮名称、价格、数量和错误说明保留真实文本。缺字时先修字体覆盖，不把文字转为图片或路径。

验收字样至少含：`摄影设置，导出图像。爱蜜莉雅与髙桥 / ひらがな・カタカナ / Agjpqy Il1 O0 rn m / 0123456789 / ¥1,299.00 / 23:59 / −0.01 / 100%`。根据产品补充繁体、组合音标、罕见文件名和实际支持的其他文字；不以有限字样宣称覆盖全部 Unicode。

## 字号字重与阅读节奏

以下像素值指 100% 页面缩放、默认根字号下的 CSS px；实现优先使用 `rem` 和无单位行高，保留浏览器及用户放大能力。已有高密度工具的例外需真实任务依据和低 DPI 取证。

| 角色 | RC 起点 | 请求字重 | 约束 |
|---|---|---|---|
| 按钮、导航、表单、工具正文 | 14px，行高 1.55–1.6 | 400；重点 500/600 | 靠尺寸、颜色和间距形成层级；不存在的字重必须核实匹配结果 |
| 聊天、说明、连续阅读正文 | 15–16px，行高 1.65–1.75 | 400 | 独立阅读容器限制行长；桌面中文可从约 32–42 个全角字一行试起，再按内容调整 |
| 辅助说明、时间、单位、元数据 | 12–13px，行高 1.5–1.65 | 400/500 | 不承载仅靠缩小才能放下的关键决策；10–11px 不再作为常规辅助信息默认值 |
| 分组标题 | 16–18px，行高 1.4–1.5 | 600 | 与正文有可辨差异，避免满屏粗体 |
| 页面标题 | 24–28px，行高 1.3–1.45 | 600 | 跟随页面层级；不扩大到每个工具栏或小浮层 |
| 数值、路径、代码 | 随所在角色 | 400/500 | 对齐数值可用 `tabular-nums`；正文不全局等宽，不把金额的小数点挤出列 |

- 中文普通文本字距默认 `normal` 或 `0`。不要全局使用负字距，也不要为“空气感”把中文正文每字拉开。孤立西文大标题可有经验证的字距例外，不能继承到中文、按钮或数据列。
- 控件使用相同字体规则并按基线或明确的光学规则对齐。输入框、select、textarea 不依赖浏览器默认字体；多行说明不使用只够一行的固定高度。
- 深色优先使用偏柔和的浅灰正文和稳定暗底，浅色使用深灰正文；不能只靠整体 `opacity` 变淡。实际前景/背景组合仍须达到普通文本 4.5:1，大号文本 3:1 的最低对比度要求；大号定义沿用 WCAG，不能把任何标题都算大号。[S4]
- 12–13px 的细笔画文字即使名义对比度达标也要检查实图。玻璃、照片、渐变背景分别核对最不利叠底，必要时增加底板遮盖，而非给字加光晕。
- 遵循用户字体大小、强制颜色和高对比度偏好；不把 `font-size: 62.5%`、页面 scale 或禁用缩放当密度控制。

### 字面、数值与单位的对齐

打开[排版实验室](../index.html#typography)的“对齐参考线”，拖动曝光补偿、色温和角度。横线取文字排版基线，竖线标记数值列右边界。逐行对照“曝光补偿 −0.35 EV”“色温 5,600 K”和“旋转角度 2.75°”。关闭参考线再看字面重心。

1. **先定行盒。** 组件标题从 18/25、工具文字从 14/22、紧凑标签从 13/18、注释从 12/19 逻辑像素起步。正文保持相对字号和无单位行高。内部节奏以 4px 为主，基线以真实字体度量为准。
2. **区分盒与字。** 图标、开关和滑杆相对命中框居中，主标签、状态、数字与单位用 first baseline 对齐。混合字面检查“永、国、あ、Ag、0、1、°、−”的上下沿与下伸部。优先改字体、度量和整套图框，避免逐字偏移。
3. **建立数值列。** 相同量纲固定精度，右对齐并启用 lining-nums、tabular-nums。精度不一且需比较小数时，将整数、小数点和小数分轨对齐，保留连续可复制的文本及可访问值。字面不支持等宽数字时，给数值列单独选择经过检查的数字字体。
4. **单位独立。** 按同组最长值和最长单位保留两列，覆盖负号、千分位、溢出、空值和动态更新。行文中数字与常规单位用不换行空格连接，角度符号随数值，按产品地区格式显示。精度与舍入遵循业务逻辑，不截掉有效位。
5. **控制行长。** 标题、路径和正文各自确定换行策略。中文不全局加负字距，日文使用正确 lang 和禁则处理。路径允许按段省略，保留完整值的访问方式。正文尽量避免单个尾字，长链接允许断行。

[局部样式](../assets/rc-typography.css)提供 `.rc-type-inline`、`.rc-type-section`、`.rc-measure`、`.rc-type-numeric`、`.rc-type-unit`。在 `.rc-type` 内使用。三列数值行依次是标签、读数与单位，用 `--rc-value-width` 和 `--rc-unit-width` 为同一组声明共同预算。实时值变化不得引起工具位移。

### 可变字体的能力分开处理

| 能力 | 使用条件 | 不能宣称 |
|---|---|---|
| `font-weight` / `wght` | 文件有对应静态字面或声明正确的连续字重轴 | 任意数字都能生成真实中间字重 |
| `font-optical-sizing: auto` / `opsz` | 字体确有 optical size 轴；优先高级属性 | 所有字体都因此变柔和，或 `opsz` 等同字号放大 |
| `GRAD` | 文件明确含 grade 轴，核实范围与默认值 | 没有该轴也能调笔画；所有字体使用同一数值 |
| `font-kerning: normal` | 字体提供相关排版信息，核对实际混排效果 | kerning 能修复字体本身或代替 CJK 间距设计 |

`opsz` 按尺寸调整字形设计；`GRAD` 在有该轴的字体上可调整笔画强度并尽量保持字面布局，但需核实该字体实现。先使用 `font-weight`、`font-stretch`、`font-optical-sizing` 等高级属性；低级 `font-variation-settings` 只设置确有需要的轴，避免覆盖继承的字重或光学尺寸。[S5][S6]

## Web 实施顺序

1. **确认最终字体**：检查 CSS 继承、字体请求、字形回退和浏览器 Rendered Fonts；先修错字体、缺字、错误地区字形与假粗体。
2. **建立角色 token**：映射正文、辅助、标题、控件和数字角色，统一字号、真实字重策略、行高、字距和颜色；不要全局替换每一个组件的字号。
3. **确认合成关系**：将玻璃与阴影留在表面/装饰层。文字层保持清楚，不在祖先上长期保留非单位缩放、整层滤镜或不必要的 GPU 层提示。
4. **验证真实状态**：按钮、标签、表格、输入、菜单、错误、toast、tooltip 与混排正文均取样；有 portal 的界面要确保新挂载的浮层获得同一字体 token。
5. **补加载与缩放路径**：根据下两节处理冷启动、字体失败、浏览器放大、DPR 变化和动效结束后的清晰度。

独立基线使用 `.rc-type` 显式启用；已有 `.rc-ui` 基线仍能单独运行。导入时核对层叠顺序，组件中的 `font` shorthand 会重置行高及部分字体属性，不可假设根节点设置一次就能覆盖全部。

可直接运行 [字体对照页](../assets/typography.html)，对比真实旧样式与新样式、调整阅读字号和行高。对照应同时保留相同文本、相同容器与主题；说明改变了哪些变量。不能故意让旧版模糊或低对比来夸大效果；静态 CSS 声明不等于实际平台字面和抗锯齿模式。

## 字体加载与布局稳定

- 无外部字体依赖的系统栈不添加虚假的下载阶段。确需 Web Font 时采用同源 WOFF2，按真实字符集划分 `unicode-range`，避免首页一次加载全部 CJK、所有字重与无用语言。预加载只覆盖首屏确实使用的关键文件，并控制总字节预算。
- `font-display: swap` 保证很快显示回退字，但允许随后替换；`optional` 可以保留回退字而避免本次替换，不能承诺始终显示品牌字体。按界面目标选择并记录，不把单一策略写成所有产品的最佳答案。[S7]
- 只有实测目标字体和回退字体度量后，才设置 `size-adjust`、`ascent-override`、`descent-override` 和 `line-gap-override`。这些是具体 `@font-face` 的描述符，不是通用 `body` 属性；不能把某一字体的百分比复制给所有系统字库。[S8]
- 度量校正减少替换时的跳动，不能保证每个字符宽度完全相同。首次加载要保留替换前后记录，检查换行、按钮宽度、导航底板、输入光标与列表锚点；不能等待 `document.fonts.ready` 后才开始测首帧。
- 截图终态可以等待 `document.fonts.ready`。它只代表相关加载与布局就绪，不证明指定字体成功使用；`document.fonts.check()` 对没有匹配字体的情况也可能返回 true。[S9]
- 字体晚到时，在相关 font loading 完成事件后更新依赖文本宽度的测量；合并同一帧测量，组件销毁后清理监听。不要每帧重新检测所有字形，也不要在输入过程中反复重建文本节点。
- 失败、离线、慢网和缺某一字重时保持可读、可输入和可复制。不要先隐藏整页等字体，也不要用等宽宽度猜测宣称准确识别用户安装的字体。

## DPI缩放与动效清晰度

- 记录物理显示尺寸、系统缩放、浏览器页面缩放、CSS viewport、DPR 和截图像素尺寸。系统缩放、DPR 模拟、CSS `zoom`、页面缩放和触控捏合不是同一操作，不得互相代替验收。
- 浏览器 DOM 的字形定位交给排版引擎。不要为“像素对齐”逐字取整 advance；累计误差会破坏字距、连字、选区与光标位置。
- 平移动画允许中间的分数位置，但停止后移除动画专用 transform / will-change，让文本在最终布局中绘制。持久 `scale(.98)` / `translateZ(0)` 不是字体优化；hover 结束、反向中断和减少动效都要检查终态。
- 必须保留的中心定位变换不一律删除。先检查真实像素与替代布局，不能为了避免 fractional position 改坏居中、拖拽或命中逻辑。必要时将缩放反馈放在背景/边框层，文字保留稳定排版。
- Canvas 与原生缓冲区按实际物理像素重建；Canvas 2D 可按 `devicePixelRatio` 设置 backing store 并用 `setTransform` 建立逻辑坐标，resize 后重新设置上下文状态，避免重复累乘 scale。只放大 CSS 盒子会缩放旧位图。[S10]
- 窗口跨显示器或 DPR 改变后重新检查文本、图集和命中区。不用旧 DPI 的字形贴图无限拉伸，也不把 2× 截图缩小后冒充 1× 实测。

## 原生与自绘渲染管线

本节是提供给原生项目的实现要求；本包的 HTML 资产没有另造栅格化器。沿用框架成熟的后端通常优先于自写文字渲染。确需自绘时按以下顺序实现，不跳过 shaping 或颜色空间核对。

### 1. 文本到字形

按语言、script、方向、字体与样式分 run，使用成熟 shaping 引擎生成 glyph ID、位置与 cluster。按 cluster 处理回退和选区，保留连字与组合字符；不能按 Unicode code point 逐字符查图集后直接等距拼接。将逻辑布局位置和栅格化原点分开，保留 shaper 的小数 advance。[S11]

### 2. 字形到覆盖率

按物理字号选择字面与 hinting，利用平台文字后端或 FreeType 生成 coverage。RC 默认保留后端经过验证的自动策略：低 DPI 不全局关闭 hinting，高 DPI 不为追求锐利强制所有笔画取整。比较灰度与 LCD 子像素模式时必须使用真实显示条件；LCD 子像素依赖像素排列、方向、背景与合成限制，透明/旋转表面不能盲目启用。DirectWrite 的 ClearType 没有单一覆盖率 alpha，不适合透明中间位图；相应场景使用后端支持的灰度路径。[S12][S16]

小字号 UI 优先验证目标物理尺寸的覆盖率字形；SDF/MSDF 适用于缩放范围较大的特定场景，但不是所有小汉字自动更清晰。不要对全部 UI 默认超采样再缩小；额外过滤可能损失细节并增加开销，需同尺寸原图和实际性能证明收益。

### 3. 在线性空间合成

FreeType 灰度位图数值表达像素被字形覆盖的比例，不是要再做一次 sRGB 解码的颜色。对自有且尚未完成颜色空间处理的管线，覆盖率 `c` 与文字不透明度（alpha）`a` 的合成关系为：[S12]

```text
alpha = clamp(c * a, 0, 1)
source_premultiplied = linear(text_rgb) * alpha
out_premultiplied = source_premultiplied + background_premultiplied * (1 - alpha)
out_alpha = alpha + background_alpha * (1 - alpha)
```

颜色通道在正确位置从 sRGB 转到 linear，最终按目标格式编码一次；覆盖率不走 sRGB 色彩纹理解码。GPU 使用预乘输出时匹配 `ONE / ONE_MINUS_SRC_ALPHA` 的颜色混合约定，避免着色器和 blend stage 对同一 alpha 乘两次。透明目标也核对 alpha 约定；不把仅适用于不透明底的公式直接复制过去。

确认交换链、渲染目标、采样视图和现有引擎是否已处理颜色空间。**不对 DirectWrite、CoreText、Skia 或框架最终纹理再套一个固定 gamma。** 如需笔画感知校正，先确认后端接口、真实字重、明暗主题与显示条件，记录参数和对照；不能把任意 `pow(coverage, k)` 当普适的柔和算法。

### 4. 图集与缓存

- coverage mask 使用线性数据格式并正确采样；彩色字形另按颜色与 alpha 格式处理。为图集槽位设置足够边距、正确 UV 和裁切，避免过滤采到邻接字形；不全局使用会破坏细节的 mipmap/模糊来遮掩溢色。
- 缓存键至少关联字体文件版本/face index、glyph ID、真实物理字号、variation axes、hinting/render mode，必要时包含 subpixel phase；字体替换、DPI 或轴值变化使有关缓存失效。
- 缓存按字节预算与可见文本工作集管理，使用有界淘汰；长聊天、海量文件名和跨语言内容不能永久累积所有字形。后台栅格化结果绑定字体/布局版本，过期结果不能替换新布局。
- 滚动热路径复用 shaping/布局与图集；不在每帧 shape 全部历史文本。字体加载、DPI 切换和窗口恢复后检查正确性，也检查 CPU/GPU 内存是否回到稳定区间。

## 禁止的伪优化

| 做法 | 原因与替代 |
|---|---|
| 用 `filter: blur()`、发光 `text-shadow`、重复绘字或描边柔化普通 UI | 改变笔画/字腔或形成重影；改真实字体、字重、字号、颜色和覆盖率管线 |
| 全局强制 antialiased / grayscale 并宣称全平台生效 | 非标准且平台有限；默认平台策略，例外有证据 |
| 全局 `text-rendering: optimizeLegibility` / `geometricPrecision` 当抗锯齿开关 | 属于渲染提示，可能影响 shaping/性能；不是自定义栅格化算法，具体问题具体验证 [S13] |
| 给静态字体随意填 435/550/650 或不存在的 `opsz` / `GRAD` | 匹配/轴可能不产生期望变化；核对真实字体能力 |
| 大范围 Thin/Light、极浅灰、半透明文字实现“精致” | 小字断笔、低对比；优先 Regular 与合理明度层级 |
| 根节点缩小、整页 transform 缩放、禁止用户 zoom | 掩盖布局问题并损害可读性；用布局、密度 token 和局部收纳 |
| 只看 computed `font-family` / fonts.ready 就报告目标字体命中 | 声明与实际回退不同；使用实际 rendered font 证据 |
| 用高 DPI PNG 在聊天里缩小的观感证明 Windows 100% 通过 | 显示与重采样条件不同；保留原尺寸证据和平台限制 |

媒体上的特殊描边/阴影、品牌字标等既有用途可以作为有依据的例外，不把上表扩大成无条件删除所有文字效果。

## FNT验收矩阵

这些 ID 用于报告，不用主观“高级感”代替结果。严重度按任务影响判断；缺字、错误数字、关键说明不可辨、输入光标错位等阻断项不能用平均分抵消。

| ID | 必查内容 | 可接受证据与通过条件 |
|---|---|---|
| FNT-01 | 渲染技术与平台边界 | 记录 Web/原生后端、OS、运行时；无 CSS 替换底层算法的虚假承诺 |
| FNT-02 | 实际字体与字形覆盖 | Rendered Fonts/CDP 或原生字面追踪，加混排原图；不能仅交 CSS 字体栈 |
| FNT-03 | 字重与样式真实性 | 文件/轴或实际字面证据；无伪粗重影，缺失样式不吞掉必要强调 |
| FNT-04 | 字号与密度 | 正文、辅助、控件、标题角色可辨；低 DPI 下关键文字可读，不靠缩字藏溢出 |
| FNT-05 | 混排与基线 | 中日英、数字、单位、标点、组合字符及罕见文件名；无错字形、裁切或明显基线漂移 |
| FNT-06 | 行高字距与换行 | 阅读节奏、中文默认字距、多行控件、长文本和用户文字间距覆盖；内容不丢失 |
| FNT-07 | 明暗与透明背景 | 按真实叠底计算对比度并检查原图；辅助/placeholder 同样可辨，无柔化滤镜依赖 |
| FNT-08 | 冷加载与字体切换 | 替换前后与失败/离线路径；无不可读等待、明显错位、输入/列表锚点失控 |
| FNT-09 | 低DPI与非整数比例 | 实测平台及 DPR 分列；1×、1.25/1.5× 等适用条件下细字无持续发虚或笔画丢失 |
| FNT-10 | 页面放大与回流 | 真实页面 125%/150%/200% 或明确标注的替代实验；不裁字、不禁用放大、不丢主操作 |
| FNT-11 | 动画与停稳 | 常速、反向中断、hover离开、减少动效后的原图/轨迹；无残留 scale、滤镜或重复字层 |
| FNT-12 | 表单浮层与语义 | input/select/textarea/menu/portal、选择复制、光标和实际支持的 IME；同一字体规则与完整可达性 |
| FNT-13 | 可变轴渐进增强 | 有字体能力证据才启用；没有对应字体/轴时稳定回退，不把无效设置当已实现 |
| FNT-14 | 原生覆盖率与合成 | 适用时记录后端、coverage、颜色空间、alpha约定、透明/不透明样本；没有重复 gamma/alpha |
| FNT-15 | DPI缓存与长时性能 | 适用时记录跨屏/字号切换、缓存键、预算及稳定工作集；不拉伸旧图集、不无界累积 |
| FNT-16 | 证据与回归范围 | 字体/运行时/尺寸/缩放/主题/源码摘要齐全；共享 token 涉及的场景复验，未测平台明确列出 |

### 代表环境

1. **主基线**：Windows 11、2560×1440 显示器、系统 100%、浏览器 100%；记录实际内容 viewport，不默认等于整屏物理尺寸。先看 12/13/14px 的中日英与表单。
2. **缩放变化**：目标 Windows 上分别切系统 125%/150% 和浏览器 125%/150%/200%；避免把两项同时改变后无法归因。跨 DPI 显示器仅在产品支持且设备可用时实测。
3. **其他平台**：支持 macOS 时补实际 Retina/CoreText；支持手机时补实际浏览器和系统文字放大。Linux Chromium、Playwright DPR/viewport 模拟只能证明记录环境。
4. **内容/主题**：实际支持的浅深主题、最长按钮、多行说明、数字表、长聊天、输入、错误和浮层；特殊背景再加最不利叠底。

字体依赖缺失、Windows/macOS 设备不可用、真实浏览器缩放或原生管线无法运行时记“未验证”。原生自绘项对纯 DOM 参考页可记“不适用”，但不能据此说原生算法已经验证。按风险选择代表组合，避免为凑数量穷举所有屏幕。

## 取证与交付

- 保存未经缩放/锐化/模糊的截图及原始像素尺寸；放大裁切可辅助找问题，但保留原图。跨 OS 像素差异不自动判失败，同 OS 同字体同条件的前后比较才用于解释改进。
- 记录真实字体文件/系统版本、语言、字重与 axes、最终颜色/字号/行高/字距、DPR、系统/浏览器缩放、运行时及源码摘要。字体声明、实际渲染字面、视觉判断三者分开。
- Chromium 可使用 `CSS.getPlatformFontsForNode` 记录节点实际字体；它提供运行时字面/字形使用信息，不自动证明 optical axis 或底层 AA 模式。[S14]
- 用户文字间距覆盖测试可按 WCAG 的行高1.5、段后2倍字号、字距0.12倍、词距0.16倍检查内容不丢失；这是适应用户设置的检查，不是要求把默认中文排版设成该数值。[S15]
- 报告按 FNT ID 分“通过、失败、未验证、不适用”，附理由。Linux 参考页通过不等于目标 Windows 产品已改好；规范与模板的交付也不自动更新其他仓库。

## 第一手依据

核验日期：2026-12-01（Asia/Shanghai）。以下支持 API、平台与标准事实；RC 的具体字号、密度、缓存策略与验收采样是设计/工程约定。

- [S1 MDN — font-smooth](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-smooth)：非标准与 macOS 范围。
- [S2 CSS Fonts 4 — Font Matching](https://drafts.csswg.org/css-fonts-4/#font-matching-algorithm)：字体匹配、字重与回退。
- [S3 MDN — font-synthesis](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-synthesis)：合成样式控制。
- [S4 W3C — Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)：对比度、大号定义与细笔画风险。
- [S5 MDN — font-optical-sizing](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-optical-sizing)：opsz能力要求。
- [S6 Google Fonts — Grade](https://googlefonts.github.io/gf-docs/Grade/)：grade与weight的差异与实现条件。
- [S7 MDN — font-display](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display)：字体显示周期与策略。
- [S8 MDN — size-adjust](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/size-adjust)：字面和度量校正描述符。
- [S9 CSS Font Loading — FontFaceSet.check](https://www.w3.org/TR/css-font-loading/#dom-fontfaceset-check)：check不能证明某字体存在或实际命中。
- [S10 MDN — devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio)：DPR、缩放区别及Canvas backing store。
- [S11 HarfBuzz — What does HarfBuzz do?](https://harfbuzz.github.io/what-does-harfbuzz-do.html)：shaping与glyph定位。
- [S12 FreeType — FT_Render_Glyph](https://freetype.org/freetype2/docs/reference/ft2-glyph_retrieval.html#ft_render_glyph)：coverage、gamma与颜色空间合成。
- [S13 MDN — text-rendering](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-rendering)：渲染提示的边界。
- [S14 Chrome DevTools Protocol — CSS.getPlatformFontsForNode](https://chromedevtools.github.io/devtools-protocol/tot/CSS/#method-getPlatformFontsForNode)：实际平台字体取证接口。
- [S15 W3C — Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html)：用户文字间距设置下的内容可达性。
- [S16 Microsoft — DWRITE_TEXT_ANTIALIAS_MODE](https://learn.microsoft.com/en-us/windows/win32/api/dwrite_1/ne-dwrite_1-dwrite_text_antialias_mode)：ClearType、灰度与透明中间位图。

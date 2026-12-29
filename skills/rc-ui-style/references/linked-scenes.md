# 时间树、数据分析和预设工作台

## 器材时间树

[Geargrade 原型](https://github.com/JDui/Geargrade-Docker/blob/fa1f71c70264a8c5c8e6fccd434ba03cada48ca7/frontend/src/components/devices/DeviceCListView.tsx) · [演示](../index.html#clist) · [脚本](../assets/clist.js)

持有、购入年份和心愿池三类列共享坐标系。按类别分组，已持有卡片有彩色细边和状态文字。卡宽 220、列距 280、节点节距 126 CSS px。SVG 与节点共用同一个变换。只在画板内拦截滚轮，以指针所在的世界坐标为缩放锚点。拖动超过 4 px 不打开详情。左、中、右键平移，方向键平移，Home 适应全图。宽度变化仅在自动适应状态重新取景。

## 拍摄数据分析

[Geargrade 原型](https://github.com/JDui/Geargrade-Docker/blob/fa1f71c70264a8c5c8e6fccd434ba03cada48ca7/frontend/src/components/photo-data/PhotoAnalyticsDashboard.tsx) · [演示](../index.html#analytics) · [脚本](../assets/analytics.js)

总览、器材与组合、曝光与焦距、拍摄时间、文件与质量共享同一过滤集合。点选图表后同字段替换，跨字段取交集。组合矩阵同时指定机身和镜头，日历同时指定年份和日期。条件可逐项移除或一键清除，空结果仍可恢复。RAW + JPEG 计一次拍摄和两个文件。示例的容量按每份 RAW 32 MB、JPEG 8 MB 估算；合成照片记录、价格和器材状态不代表真实用户数据。

## 视频输出预设

[VideoSizeComposer 原型](https://github.com/JDui/VideoSizeComposer/blob/042e4d9c57b5eaf11483c29317393be391caa3c6/src/AssociationGuides.tsx) · [演示](../index.html#composer) · [脚本](../assets/composer.js)

- 左栏搜索名称和参数，折叠分组，拖动预设到组头或另一项。Alt + 上下键排序，加 Shift 跨组。顺序、分组、折叠和保存的预设仅写入本浏览器的演示键。
- 中间勾选决定修改对象，点击文件名仅查看。右侧常用、色彩和输出页共享草稿。CRF 左 50 右 5，目标体积与 CRF 互斥，未生效的值不参与比较。另存新项保留原预设，覆盖前显示目标名称，保留顺序并同步仍关联的素材。
- 左线连接可见的来源预设和参数仍匹配的素材，右线连接所有有效参数等于当前设置的素材，包括未勾选项。颜色按预设稳定分配，圆点半径 3 px，弯道不超过 26 px。滚动与尺寸变化合并到下一帧测量，空闲停止绘制。窄屏默认堆叠并用文字表示匹配，可切换横向关联图。
- 验收时先改动一条已勾选素材的 CRF，另一条同设置素材应保留原值并断开右线。取消覆盖不得修改预设，确认后仍关联项重新连线。示例不读取真实视频、不编码、不写出文件。

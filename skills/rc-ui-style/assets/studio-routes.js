(() => {
  'use strict';
  const groups = [
    ['展厅', [
      ['overview', '场景总览', 'Overview', 'grid', '', ''],
    ]],
    ['应用场景', [
      ['gallery', '影像图库', 'Photo gallery', 'photo', 'reference.html', '搜索、收藏与全屏查看'],
      ['chat', '会话消息', 'Messages', 'chat', 'chat.html', '会话、草稿与消息流'],
      ['assets', '资产管理', 'Asset browser', 'layers', 'asset-manager.html', '资源筛选与属性检查'],
      ['viewport3d', '3D 视窗', '3D viewport', 'cube', 'viewport3d.html', '场景漫游与对象变换'],
      ['tasks', '任务队列', 'Task queue', 'tasks', 'workbench.html', '执行、暂停与进度'],
      ['files', '项目文件', 'Project files', 'folder', 'workbench.html', '文件检索与清单导出'],
      ['editor', '内容编辑', 'Content editor', 'edit', 'workbench.html', '草稿编辑与实时预览'],
      ['settings', '外观设置', 'Appearance', 'sliders', 'reference.html', '主题、密度与反馈'],
    ]],
    ['设计工具', [
      ['effects', '动效实验室', 'Motion lab', 'motion', 'effects.html', '玻璃材质与扫掠高光'],
      ['components', '基础组件', 'Components', 'components', 'components.html', '控件与操作状态'],
      ['typography', '排版实验室', 'Type studio', 'type', 'typography.html', '字号、行高与混排'],
      ['font-comparison', '字形对照', 'Font comparison', 'font', 'font-comparison.html', '比对中文与数字字面'],
    ]],
  ];
  const scenes = groups.flatMap(([group, rows]) => rows.map(([id, label, en, icon, file, note]) =>
    ({ group, id, label, en, icon, file, note })));
  const byId = new Map(scenes.map(scene => [scene.id, scene]));
  function fromUrl(url) {
    const page = url.pathname.split('/').pop();
    if (page === 'scenarios.html') return byId.get('overview');
    if (page === 'reference.html' || page === 'workbench.html') {
      const requested = byId.get(url.searchParams.get('scene'));
      if (requested?.file === page) return requested;
    }
    return scenes.find(scene => scene.file === page);
  }
  window.RCStudioRoutes = { scenes, byId, fromUrl };
})();

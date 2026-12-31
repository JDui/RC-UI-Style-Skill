(() => {
  'use strict';
  const groups = [
    ['展厅', [
      ['overview', '场景总览', 'grid', ''],
    ]],
    ['应用场景', [
      ['gallery', '影像图库', 'photo', 'reference.html'],
      ['chat', '会话消息', 'chat', 'chat.html'],
      ['agentlink', 'AgentLink', 'links', 'agentlink.html'],
      ['assets', '资产管理', 'layers', 'asset-manager.html'],
      ['viewport3d', '3D 视窗', 'cube', 'viewport3d.html'],
      ['clist', '器材时间树', 'tree', 'clist.html'],
      ['analytics', '拍摄数据分析', 'stats', 'analytics.html'],
      ['composer', '视频输出预设', 'links', 'composer.html'],
      ['tasks', '任务队列', 'tasks', 'workbench.html'],
      ['files', '项目文件', 'folder', 'workbench.html'],
      ['editor', '内容编辑', 'edit', 'workbench.html'],
      ['settings', '外观设置', 'sliders', 'reference.html'],
    ]],
    ['设计工具', [
      ['effects', '动效实验室', 'motion', 'effects.html'],
      ['components', '基础组件', 'components', 'components.html'],
      ['typography', '排版实验室', 'type', 'typography.html'],
      ['font-comparison', '字形对照', 'font', 'font-comparison.html'],
    ]],
  ];
  const scenes = groups.flatMap(([group, rows]) => rows.map(([id, label, icon, file]) =>
    ({ group, id, label, icon, file })));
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

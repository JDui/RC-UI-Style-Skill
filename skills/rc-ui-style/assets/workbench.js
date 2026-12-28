(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const app = document.body;
  const labels = { tasks: '任务队列', files: '项目文件', editor: '内容编辑' };
  const statusLabels = { waiting: '等待执行', running: '运行中', paused: '已暂停', failed: '需要处理', completed: '已完成', cancelled: '已取消' };
  const selectedTasks = new Set();
  const selectedFiles = new Set();
  const taskRows = new Map();
  const fileRows = new Map();
  const scrollPositions = { tasks: 0, files: 0, editor: 0 };
  const draftKey = 'rc-ui-workbench-draft-v1';
  const editorMedia = matchMedia('(max-width: 1100px)');
  const encoder = new TextEncoder();
  const tasks = [
    { id: 'catalog', name: '整理项目索引', detail: '文档与配置 · 120 项', total: 120, done: 48, status: 'paused' },
    { id: 'archive', name: '生成交付清单', detail: '交付目录 · 80 项', total: 80, done: 0, status: 'waiting' },
    { id: 'validate', name: '校验示例配置', detail: '项目配置 · 64 项', total: 64, done: 18, status: 'failed' },
    { id: 'preview', name: '准备预览内容', detail: '页面内容 · 96 项', total: 96, done: 0, status: 'waiting' },
    { id: 'readme', name: '汇总说明文档', detail: '说明文档 · 24 项', total: 24, done: 24, status: 'completed' },
    { id: 'tokens', name: '核对界面变量', detail: '样式配置 · 36 项', total: 36, done: 36, status: 'completed' },
    { id: 'package', name: '整理发布目录', detail: '项目目录 · 48 项', total: 48, done: 0, status: 'waiting' },
    { id: 'checksum', name: '计算文本校验', detail: '文本内容 · 64 项', total: 64, done: 64, status: 'completed' }
  ];
  const files = [
    { id: 'readme', name: 'README.md', kind: 'document', format: 'Markdown', location: '项目根目录', content: '# 界面规范项目\n\n此目录用于展示任务、文件管理与内容编辑界面。\n\n## 使用\n\n打开工作台，选择需要查看的页面。示例不连接外部服务。\n\n## 约定\n\n窗口尺寸变化时保留当前对象、筛选、选择与编辑内容。\n' },
    { id: 'checklist', name: '界面审查清单.md', kind: 'document', format: 'Markdown', location: 'docs', content: '# 界面审查清单\n\n- 检查默认、加载、空状态与失败恢复。\n- 连续缩放窗口，检查断点前后与往返路径。\n- 保留筛选、选择、滚动锚点和未保存输入。\n- 核对表格、窄屏卡片与详情的操作语义。\n- 对话框在短屏中可滚动，关闭和确认操作可达。\n' },
    { id: 'interaction', name: '交互约定.md', kind: 'document', format: 'Markdown', location: 'docs', content: '# 交互约定\n\n打开详情时记录真实来源。关闭详情后返回仍然有效的入口。\n\n筛选变化不自动清除已经选择的对象；批量操作说明所选范围。\n\n取消与关闭分开处理，取消任务不等于删除文件。\n' },
    { id: 'release', name: '发布记录.md', kind: 'document', format: 'Markdown', location: 'docs', content: '# 发布记录\n\n## 示例内容\n\n增加任务队列、项目文件与内容编辑三个界面。\n\n宽屏使用表格与双栏，窄屏重排操作入口。使用同一份业务对象，保留输入和选择。\n' },
    { id: 'theme', name: 'theme.json', kind: 'configuration', format: 'JSON', location: 'config', content: '{\n  "theme": "system",\n  "density": "comfortable",\n  "radius": { "control": 10, "panel": 16 },\n  "reduceMotion": false\n}\n' },
    { id: 'project', name: 'project.toml', kind: 'configuration', format: 'TOML', location: 'config', content: '[project]\nname = "界面规范项目"\nmode = "local-example"\n\n[editor]\nmax_title_length = 80\nmax_summary_length = 200\n\n[storage]\nscope = "current-browser"\n' },
    { id: 'export', name: 'export.yaml', kind: 'configuration', format: 'YAML', location: 'config', content: 'export:\n  kind: selected-file-manifest\n  format: json\n  include:\n    - name\n    - type\n    - size_bytes\n  include_file_contents: false\n' },
    { id: 'directory', name: '目录说明.txt', kind: 'document', format: '文本', location: '项目根目录', content: '项目根目录：项目说明和目录说明。\ndocs：界面审查、交互约定与发布记录。\nconfig：主题、编辑器和导出清单示例配置。\n\n这些文件为页面内的示例文本，下载内容与详情预览一致。\n' }
  ].map((file) => ({ ...file, size: encoder.encode(file.content).length }));
  const initialDraft = Object.freeze({
    title: '11 月界面更新记录', category: '产品更新',
    summary: '本次更新整理任务执行、项目文件与内容编辑流程，并补充不同窗口尺寸下的操作衔接。',
    body: '# 操作与状态\n\n任务队列可以暂停、继续和取消。任务名称、进度与操作始终对应同一对象，筛选结果变化时保留有效的选择。\n\n# 窗口与布局\n\n宽屏显示表格与辅助信息，窄屏将同一行重排为卡片。切换布局时保留搜索条件、所选对象与详情内容。\n\n# 编辑与保存\n\n编辑和预览使用同一份草稿。输入不会因为窗口变化被清空；保存完成后显示实际结果，失败时保留待保存内容。'
  });

  let scene = validScene(new URLSearchParams(location.search).get('scene'));
  let activeDetail = null;
  let detailOrigin = null;
  let confirmOrigin = null;
  let pendingConfirmation = null;
  let downloadUrl = null;
  let toastTimer = null;
  let skipFocusRestore = false;
  let editorPane = 'edit';
  let saveError = false;
  let lastSaved = null;
  const stored = readDraft();
  let savedDraft = stored ? { ...stored.draft } : { ...initialDraft };
  let draft = { ...savedDraft };
  let hasSavedDraft = Boolean(stored);
  if (stored) lastSaved = stored.savedAt;

  function validScene(value) { return Object.hasOwn(labels, value) ? value : 'tasks'; }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character])); }
  function icon(name) { return `<svg class="wb-icon" aria-hidden="true"><use href="#wb-${name}"/></svg>`; }
  function formatSize(size) { return size < 1024 ? `${size} B` : `${(size / 1024).toFixed(1)} KiB`; }
  function taskById(id) { return tasks.find((task) => task.id === id); }
  function fileById(id) { return files.find((file) => file.id === id); }
  function taskVisible(task) { return ($('#task-filter').value === 'all' || task.status === $('#task-filter').value) && task.name.toLocaleLowerCase().includes($('#task-search').value.trim().toLocaleLowerCase()); }
  function fileVisible(file) { return ($('#file-filter').value === 'all' || file.kind === $('#file-filter').value) && file.name.toLocaleLowerCase().includes($('#file-search').value.trim().toLocaleLowerCase()); }
  function draftDirty() { return Object.keys(initialDraft).some((key) => draft[key] !== savedDraft[key]); }
  function taskAction(task) { return { running: '暂停', paused: '继续', waiting: '开始', failed: '重试', cancelled: '重新开始', completed: '查看' }[task.status]; }

  function showToast(message) {
    clearTimeout(toastTimer);
    $('#wb-toast').textContent = message;
    $('#wb-toast').hidden = false;
    toastTimer = setTimeout(() => { $('#wb-toast').hidden = true; }, 3800);
  }

  function logEvent(title, description) {
    const item = document.createElement('li');
    item.innerHTML = '<span class="wb-event-mark" aria-hidden="true"></span><div><strong></strong><p></p></div>';
    item.querySelector('strong').textContent = title;
    item.querySelector('p').textContent = description;
    $('#task-events').prepend(item);
    while ($('#task-events').children.length > 5) $('#task-events').lastElementChild.remove();
  }

  function createTaskRows() {
    tasks.forEach((task) => {
      const row = document.createElement('div');
      row.className = 'wb-task-row';
      row.dataset.taskId = task.id;
      row.innerHTML = `<label class="wb-check-target"><input type="checkbox" data-task-select="${task.id}" aria-label="选择任务：${escapeHtml(task.name)}"></label><div class="wb-task-name"><span class="wb-task-symbol">${icon('file')}</span><div><button class="wb-task-title" data-task-open="${task.id}" type="button">${escapeHtml(task.name)}</button><p>${escapeHtml(task.detail)}</p></div></div><div class="wb-task-status"><div class="wb-status-line"><span class="wb-status-badge"></span><span class="wb-progress-count"></span></div><div class="wb-progress-track" role="progressbar" aria-label="${escapeHtml(task.name)}进度" aria-valuemin="0" aria-valuemax="${task.total}"><div class="wb-progress-fill"></div></div></div><div class="wb-task-actions"><button class="rc-button" data-task-action="${task.id}" type="button"></button><button class="wb-icon-button" data-task-cancel="${task.id}" type="button" aria-label="取消任务：${escapeHtml(task.name)}" title="取消任务">${icon('close')}</button></div>`;
      taskRows.set(task.id, row);
      $('#task-list').append(row);
    });
  }

  function syncTasks() {
    const focusedRow = document.activeElement.closest?.('[data-task-id]');
    let visibleCount = 0;
    tasks.forEach((task) => {
      const row = taskRows.get(task.id);
      const visible = taskVisible(task);
      const cancelButton = row.querySelector('[data-task-cancel]');
      const focusedCancel = document.activeElement === cancelButton;
      row.hidden = !visible;
      row.dataset.status = task.status;
      row.dataset.done = String(task.done);
      row.dataset.selected = String(selectedTasks.has(task.id));
      row.querySelector('[data-task-select]').checked = selectedTasks.has(task.id);
      row.querySelector('.wb-status-badge').textContent = statusLabels[task.status];
      row.querySelector('.wb-progress-count').textContent = `${task.done} / ${task.total}`;
      row.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', String(task.done));
      row.querySelector('.wb-progress-fill').style.width = `${task.done / task.total * 100}%`;
      row.querySelector('[data-task-action]').textContent = taskAction(task);
      row.querySelector('[data-task-action]').setAttribute('aria-label', `${taskAction(task)}任务：${task.name}`);
      cancelButton.hidden = ['completed', 'cancelled'].includes(task.status);
      if (focusedCancel && cancelButton.hidden && visible && !$('#wb-confirm-dialog').open) row.querySelector('[data-task-action]').focus({ preventScroll: true });
      if (visible) visibleCount += 1;
    });
    ['waiting', 'paused', 'failed', 'completed'].forEach((status) => { $(`#${status}-count`).textContent = String(tasks.filter((task) => task.status === status).length); });
    $('#start-waiting').disabled = !tasks.some((task) => task.status === 'waiting');
    $('#pause-running').disabled = !tasks.some((task) => task.status === 'running');
    $('#task-result-count').textContent = `${visibleCount} 个任务`;
    $('#task-empty').hidden = visibleCount > 0;
    syncTaskSelection();
    if (activeDetail?.kind === 'task') syncTaskDetail();
    if (focusedRow?.hidden && !$('#wb-item-dialog').open && !$('#wb-confirm-dialog').open) {
      const filter = $('#task-filter');
      const target = window.RCBar?.focusTarget(filter) || filter;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
      showToast('任务状态已更新，当前筛选不显示该任务。');
    }
  }

  function syncTaskSelection() {
    const visible = tasks.filter(taskVisible);
    const checkedCount = visible.filter((task) => selectedTasks.has(task.id)).length;
    $('#task-select-all').checked = visible.length > 0 && checkedCount === visible.length;
    $('#task-select-all').indeterminate = checkedCount > 0 && checkedCount < visible.length;
    $('#task-select-all').disabled = visible.length === 0;
    $('#task-selection').hidden = selectedTasks.size === 0;
    $('#task-selection-count').textContent = `已选择 ${selectedTasks.size} 项`;
    $('#pause-selected').disabled = !tasks.some((task) => selectedTasks.has(task.id) && task.status === 'running');
    $('#resume-selected').disabled = !tasks.some((task) => selectedTasks.has(task.id) && task.status === 'paused');
    $('#cancel-selected').disabled = !tasks.some((task) => selectedTasks.has(task.id) && !['completed', 'cancelled'].includes(task.status));
    const hiddenCount = tasks.filter((task) => selectedTasks.has(task.id) && !taskVisible(task)).length;
    const note = $('#task-selection-note');
    note.hidden = !hiddenCount;
    note.textContent = hiddenCount ? '其中 ' + hiddenCount + ' 项不在当前筛选结果中。' : '';
  }

  function applyTaskAction(task, trigger) {
    if (task.status === 'completed') { openDetail('task', task.id, trigger); return; }
    if (task.status === 'running') {
      task.status = 'paused';
      logEvent('暂停任务', `${task.name} · 保留 ${task.done} / ${task.total} 的进度。`);
    } else {
      const restarting = ['failed', 'cancelled'].includes(task.status);
      if (restarting) task.done = 0;
      task.status = 'running';
      logEvent(restarting ? '重新开始任务' : '开始任务', `${task.name} · 本地演示计数。`);
    }
    syncTasks();
  }

  function batchState(from, to, title) {
    const changed = tasks.filter((task) => selectedTasks.has(task.id) && task.status === from);
    changed.forEach((task) => { task.status = to; });
    syncTasks();
    if (changed.length) { logEvent(title, `${changed.length} 个所选任务。`); showToast(`${title}：${changed.length} 项`); }
  }

  function createFileRows() {
    files.forEach((file) => {
      const row = document.createElement('div');
      row.className = 'wb-file-row';
      row.dataset.fileId = file.id;
      row.dataset.kind = file.kind;
      row.innerHTML = `<label class="wb-check-target"><input type="checkbox" data-file-select="${file.id}" aria-label="选择文件：${escapeHtml(file.name)}"></label><div class="wb-file-name"><span class="wb-file-symbol">${icon(file.kind === 'configuration' ? 'code' : 'file')}</span><div><button class="wb-file-title" data-file-open="${file.id}" type="button">${escapeHtml(file.name)}</button><p>${file.kind === 'configuration' ? '项目配置' : '项目文档'}</p></div></div><span class="wb-file-cell wb-file-type">${file.format}</span><span class="wb-file-cell wb-file-size">${formatSize(file.size)}</span><span class="wb-file-cell wb-file-location">${escapeHtml(file.location)}</span><button class="rc-button" data-file-open="${file.id}" data-file-detail-action="${file.id}" type="button" aria-label="查看文件详情：${escapeHtml(file.name)}">详情</button>`;
      fileRows.set(file.id, row);
      $('#file-list').append(row);
    });
    $('#project-file-count').textContent = String(files.length);
    $('#project-document-count').textContent = String(files.filter((file) => file.kind === 'document').length);
    $('#project-config-count').textContent = String(files.filter((file) => file.kind === 'configuration').length);
    $('#project-total-size').textContent = formatSize(files.reduce((total, file) => total + file.size, 0));
  }

  function syncFiles() {
    const visible = files.filter(fileVisible);
    files.forEach((file) => {
      const row = fileRows.get(file.id);
      row.hidden = !fileVisible(file);
      row.dataset.selected = String(selectedFiles.has(file.id));
      row.querySelector('input').checked = selectedFiles.has(file.id);
    });
    const sorted = [...files];
    if ($('#file-sort').value === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    if ($('#file-sort').value === 'size') sorted.sort((a, b) => b.size - a.size || a.name.localeCompare(b.name, 'zh-CN'));
    sorted.forEach((file, index) => {
      const row = fileRows.get(file.id);
      if ($('#file-list').children[index] !== row) $('#file-list').insertBefore(row, $('#file-list').children[index] || null);
    });
    const visibleSelected = visible.filter((file) => selectedFiles.has(file.id)).length;
    $('#file-select-all').checked = visible.length > 0 && visibleSelected === visible.length;
    $('#file-select-all').indeterminate = visibleSelected > 0 && visibleSelected < visible.length;
    $('#file-select-all').disabled = visible.length === 0;
    $('#file-empty').hidden = visible.length > 0;
    $('#file-result-count').textContent = `${visible.length} 个文件`;
    const hiddenSelected = selectedFiles.size - visibleSelected;
    $('#file-selection-count').textContent = selectedFiles.size ? `已选择 ${selectedFiles.size} 项${hiddenSelected ? `，其中 ${hiddenSelected} 项不在当前结果中` : ''}` : '未选择文件';
    $('#download-selected').disabled = selectedFiles.size === 0;
  }

  function detailList(entries) {
    const list = document.createElement('dl');
    list.className = 'wb-detail-summary';
    entries.forEach(([name, value, id]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = name;
      description.textContent = value;
      if (id) description.id = id;
      row.append(term, description);
      list.append(row);
    });
    return list;
  }

  function openDetail(kind, id, trigger) {
    const item = kind === 'file' ? fileById(id) : taskById(id);
    if (!item) return;
    if ($('#wb-item-dialog').open) return;
    activeDetail = { kind, id };
    detailOrigin = { kind, id, element: trigger };
    const body = $('#wb-detail-body');
    body.replaceChildren();
    $('#wb-detail-title').textContent = item.name;
    $('#wb-detail-kind').textContent = kind === 'file' ? '文件详情' : '任务详情';
    $('#detail-download').hidden = kind !== 'file';
    $('#detail-task-action').hidden = kind !== 'task';
    if (kind === 'file') {
      body.append(detailList([['类型', item.format], ['大小', `${item.size} B`], ['位置', item.location], ['编码', 'UTF-8']]));
      const heading = document.createElement('h3'); heading.className = 'wb-detail-heading'; heading.textContent = '文件内容';
      const pre = document.createElement('pre'); pre.className = 'wb-code-preview'; pre.textContent = item.content;
      body.append(heading, pre);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = URL.createObjectURL(new Blob([item.content], { type: 'text/plain;charset=utf-8' }));
      $('#detail-download').href = downloadUrl;
      $('#detail-download').download = item.name;
    } else {
      body.append(detailList([['状态', statusLabels[item.status], 'detail-task-status'], ['进度', `${item.done} / ${item.total}`, 'detail-task-count'], ['作用范围', '当前页面的演示任务']]));
      const heading = document.createElement('h3'); heading.className = 'wb-detail-heading'; heading.textContent = '任务说明';
      const description = document.createElement('p'); description.className = 'wb-detail-note'; description.id = 'detail-task-description';
      body.append(heading, description);
      syncTaskDetail();
    }
    $('#wb-item-dialog').showModal();
    $('#close-item-detail').focus({ preventScroll: true });
  }

  function syncTaskDetail() {
    if (activeDetail?.kind !== 'task') return;
    const task = taskById(activeDetail.id);
    $('#detail-task-status').textContent = statusLabels[task.status];
    $('#detail-task-count').textContent = `${task.done} / ${task.total}`;
    const description = $('#detail-task-description');
    description.hidden = task.status === 'completed';
    description.textContent = {
      failed: '配置校验失败。重试会从头校验完整示例，不会修改磁盘文件。',
      cancelled: '已保留处理计数。重新开始会从 0 计数。',
      paused: '继续时从当前进度开始。',
      running: '暂停后可从当前进度继续。',
      waiting: '开始后可随时暂停。'
    }[task.status] || '';
    const actionHadFocus = document.activeElement === $('#detail-task-action');
    $('#detail-task-action').hidden = task.status === 'completed';
    $('#detail-task-action').textContent = `${taskAction(task)}任务`;
    if (actionHadFocus && $('#detail-task-action').hidden) $('#detail-close-button').focus({ preventScroll: true });
  }

  function focusOrigin(origin) {
    if (skipFocusRestore || !origin) return;
    let target = origin.element;
    if (!target?.isConnected || !target.getClientRects().length || target.disabled) {
      target = origin.kind === 'file' ? fileRows.get(origin.id)?.querySelector('[data-file-open]') : origin.kind === 'task' ? taskRows.get(origin.id)?.querySelector('[data-task-open]') : null;
    }
    if (!target?.getClientRects().length || target.disabled) target = $(`#${scene}-title`);
    target.focus({ preventScroll: true });
    const bounds = target.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > innerHeight) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function openCancelConfirmation(ids, trigger) {
    const eligible = ids.map(taskById).filter((task) => task && !['completed', 'cancelled'].includes(task.status));
    if (!eligible.length) { showToast('没有可取消的所选任务。'); return; }
    pendingConfirmation = { kind: 'cancel-tasks', ids: eligible.map((task) => task.id) };
    confirmOrigin = trigger?.dataset.taskCancel ? { kind: 'task', id: trigger.dataset.taskCancel, element: trigger } : { element: trigger };
    $('#wb-confirm-title').textContent = `取消 ${eligible.length} 个任务？`;
    $('#wb-confirm-description').textContent = '停止所列演示任务，保留已处理计数。不会删除文件；重新开始时从 0 计数。';
    $('#wb-confirm-accept').textContent = '取消任务';
    $('#wb-confirm-cancel').textContent = '保留任务';
    $('#wb-confirm-items').replaceChildren(...eligible.map((task) => { const item = document.createElement('li'); item.textContent = task.name; return item; }));
    $('#wb-confirm-dialog').showModal();
    $('#wb-confirm-cancel').focus({ preventScroll: true });
  }

  function readDraft() {
    try {
      const parsed = JSON.parse(localStorage.getItem(draftKey));
      const candidate = parsed?.draft;
      if (!candidate || Object.keys(initialDraft).some((key) => typeof candidate[key] !== 'string')) return null;
      if (!['产品更新', '使用说明', '项目记录'].includes(candidate.category) || candidate.title.length > 80 || candidate.summary.length > 200) return null;
      return { draft: Object.fromEntries(Object.keys(initialDraft).map((key) => [key, candidate[key]])), savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null };
    } catch { return null; }
  }

  function fillEditor() {
    ['title', 'category', 'summary', 'body'].forEach((key) => { $(`#draft-${key}`).value = draft[key]; });
    ['title', 'body'].forEach((key) => { $(`#draft-${key}`).removeAttribute('aria-invalid'); $(`#draft-${key}-error`).hidden = true; });
    renderEditor();
  }

  function renderEditor() {
    const dirty = draftDirty();
    $('#wb-draft-dot').hidden = !dirty;
    $('#restore-draft').disabled = !dirty;
    $('#restore-draft').textContent = hasSavedDraft ? '还原已保存内容' : '还原初始示例';
    $('#draft-status').dataset.error = String(saveError);
    $('#draft-status').textContent = saveError ? '保存失败。更改尚未保存，可再次点击“保存草稿”重试。' : dirty ? '更改尚未保存。' : hasSavedDraft ? `已保存在此浏览器${lastSaved && !Number.isNaN(Date.parse(lastSaved)) ? ` · ${new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(lastSaved))}` : ''}` : '尚未在此浏览器保存。';
    $('#preview-title').textContent = draft.title || '标题预览';
    $('#preview-category').textContent = draft.category;
    $('#preview-summary').textContent = draft.summary;
    $('#preview-summary').hidden = !draft.summary;
    $('#preview-character-count').textContent = `${Array.from(draft.body).length} 字符`;
    const fragments = draft.body.split(/\n\s*\n/);
    $('#preview-body').replaceChildren(...fragments.filter(Boolean).map((fragment) => {
      const heading = /^#\s+/.test(fragment) && !fragment.includes('\n');
      const node = document.createElement(heading ? 'h3' : 'p');
      node.textContent = heading ? fragment.replace(/^#\s+/, '') : fragment;
      return node;
    }));
  }

  function validateDraft() {
    let firstInvalid = null;
    ['title', 'body'].forEach((key) => {
      const field = $(`#draft-${key}`);
      const invalid = !draft[key].trim();
      field.setAttribute('aria-invalid', String(invalid));
      $(`#draft-${key}-error`).hidden = !invalid;
      if (invalid && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) {
      setEditorPane('edit');
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function saveDraft(event) {
    event.preventDefault();
    if (!validateDraft()) return;
    const savedAt = new Date().toISOString();
    try {
      localStorage.setItem(draftKey, JSON.stringify({ draft, savedAt }));
      savedDraft = { ...draft };
      hasSavedDraft = true;
      lastSaved = savedAt;
      saveError = false;
      renderEditor();
      showToast('草稿已保存在此浏览器。');
    } catch {
      saveError = true;
      renderEditor();
    }
  }

  function setEditorPane(value, focusTab = false) {
    editorPane = value;
    app.dataset.editorPane = value;
    document.querySelectorAll('[data-editor-tab]').forEach((button) => {
      const active = button.dataset.editorTab === value;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      if (active && focusTab) button.focus({ preventScroll: true });
    });
  }

  function syncEditorViewport() {
    const focusedTab = document.activeElement.closest?.('[data-editor-tab]');
    if (editorMedia.matches) {
      if ($('#editor-form-panel').contains(document.activeElement)) setEditorPane('edit');
      else if ($('#editor-preview-panel').contains(document.activeElement)) setEditorPane('preview');
    }
    app.dataset.editorNarrow = String(editorMedia.matches);
    if (!editorMedia.matches && focusedTab && (!embedded || document.hasFocus())) {
      const target = focusedTab.dataset.editorTab === 'preview' ? $('#editor-preview-panel') : $('#editor-form-panel');
      target.focus({ preventScroll: true });
      const bounds = target.getBoundingClientRect();
      if (bounds.top < 0 || bounds.top > innerHeight) target.scrollIntoView({ block: 'start' });
    }
  }

  const embedded = document.documentElement.hasAttribute('data-studio');
  if (embedded) {
    $('.wb-shell').append($('#wb-theme'));
    window.addEventListener('studio:route', (event) => {
      if (Object.hasOwn(labels, event.detail?.id)) setRoute(event.detail.id);
    });
  }

  function setRoute(next, push = false, initial = false) {
    next = validScene(next);
    if (!initial && next === scene) return;
    scrollPositions[scene] = window.scrollY;
    skipFocusRestore = true;
    if ($('#wb-item-dialog').open) $('#wb-item-dialog').close();
    if ($('#wb-confirm-dialog').open) $('#wb-confirm-dialog').close();
    scene = next;
    app.dataset.scene = scene;
    Object.keys(labels).forEach((key) => { $(`#${key}-scene`).hidden = key !== scene; });
    document.querySelectorAll('[data-wb-route]').forEach((link) => {
      if (link.dataset.wbRoute === scene) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      const url = new URL(location.href); url.searchParams.set('scene', link.dataset.wbRoute); link.href = url.href;
    });
    $('#wb-current-label').textContent = labels[scene];
    document.title = `${labels[scene]} · RC 工作台`;
    if (push && embedded) {
      window.parent.postMessage({ type: 'rc-studio-route', id: scene }, '*');
    } else if (push) {
      const url = new URL(location.href);
      url.searchParams.set('scene', scene);
      history.pushState({ scene }, '', url);
    }
    if (!initial && !embedded) $(`#${scene}-title`).focus({ preventScroll: true });
    requestAnimationFrame(() => { if (!initial) window.scrollTo(0, scrollPositions[scene]); skipFocusRestore = false; });
  }

  function syncTheme() {
    const dark = app.dataset.theme === 'dark';
    $('#wb-theme').setAttribute('aria-label', dark ? '切换为浅色' : '切换为深色');
    $('#wb-theme').innerHTML = icon(dark ? 'sun' : 'moon');
  }

  $('#task-list').addEventListener('click', (event) => {
    const open = event.target.closest('[data-task-open]');
    const action = event.target.closest('[data-task-action]');
    const cancel = event.target.closest('[data-task-cancel]');
    if (open) openDetail('task', open.dataset.taskOpen, open);
    if (action) applyTaskAction(taskById(action.dataset.taskAction), action);
    if (cancel) openCancelConfirmation([cancel.dataset.taskCancel], cancel);
  });
  $('#task-list').addEventListener('change', (event) => {
    if (!event.target.matches('[data-task-select]')) return;
    const id = event.target.dataset.taskSelect;
    if (event.target.checked) selectedTasks.add(id); else selectedTasks.delete(id);
    syncTasks();
  });
  $('#task-select-all').addEventListener('change', (event) => { tasks.filter(taskVisible).forEach((task) => { if (event.target.checked) selectedTasks.add(task.id); else selectedTasks.delete(task.id); }); syncTasks(); });
  $('#task-search').addEventListener('input', syncTasks);
  $('#task-filter').addEventListener('change', syncTasks);
  $('#clear-task-filters').addEventListener('click', () => { $('#task-search').value = ''; $('#task-filter').value = 'all'; syncTasks(); (window.RCBar?.focusTarget($('#task-search')) || $('#task-search')).focus(); });
  $('#clear-task-selection').addEventListener('click', () => { selectedTasks.clear(); syncTasks(); $('#task-select-all').focus(); });
  $('#start-waiting').addEventListener('click', () => { const waiting = tasks.filter((task) => task.status === 'waiting'); waiting.forEach((task) => { task.status = 'running'; }); syncTasks(); logEvent('开始等待任务', `${waiting.length} 个任务进入本地演示计数。`); });
  $('#pause-running').addEventListener('click', () => { const running = tasks.filter((task) => task.status === 'running'); running.forEach((task) => { task.status = 'paused'; }); syncTasks(); logEvent('暂停运行任务', `${running.length} 个任务保留原有进度。`); });
  $('#pause-selected').addEventListener('click', () => batchState('running', 'paused', '已暂停'));
  $('#resume-selected').addEventListener('click', () => batchState('paused', 'running', '已继续'));
  $('#cancel-selected').addEventListener('click', (event) => openCancelConfirmation([...selectedTasks], event.currentTarget));
  $('#file-list').addEventListener('click', (event) => { const open = event.target.closest('[data-file-open]'); if (open) openDetail('file', open.dataset.fileOpen, open); });
  $('#file-list').addEventListener('change', (event) => { if (!event.target.matches('[data-file-select]')) return; const id = event.target.dataset.fileSelect; if (event.target.checked) selectedFiles.add(id); else selectedFiles.delete(id); syncFiles(); });
  $('#file-select-all').addEventListener('change', (event) => { files.filter(fileVisible).forEach((file) => { if (event.target.checked) selectedFiles.add(file.id); else selectedFiles.delete(file.id); }); syncFiles(); });
  $('#file-search').addEventListener('input', syncFiles);
  $('#file-filter').addEventListener('change', syncFiles);
  $('#file-sort').addEventListener('change', syncFiles);
  $('#clear-file-filters').addEventListener('click', () => { $('#file-search').value = ''; $('#file-filter').value = 'all'; syncFiles(); (window.RCBar?.focusTarget($('#file-search')) || $('#file-search')).focus(); });
  $('#download-selected').addEventListener('click', () => {
    const manifest = files.filter((file) => selectedFiles.has(file.id)).map((file) => ({ name: file.name, type: file.format, size_bytes: file.size, location: file.location }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = '项目文件清单.json'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`已发起 ${manifest.length} 项文件清单下载。`);
  });
  $('#close-item-detail').addEventListener('click', () => $('#wb-item-dialog').close());
  $('#detail-close-button').addEventListener('click', () => $('#wb-item-dialog').close());
  $('#wb-item-dialog').addEventListener('close', () => { const origin = detailOrigin; activeDetail = null; detailOrigin = null; if (downloadUrl) URL.revokeObjectURL(downloadUrl); downloadUrl = null; focusOrigin(origin); });
  $('#detail-task-action').addEventListener('click', (event) => { if (activeDetail?.kind === 'task') applyTaskAction(taskById(activeDetail.id), event.currentTarget); });
  $('#wb-confirm-cancel').addEventListener('click', () => $('#wb-confirm-dialog').close());
  $('#wb-confirm-dialog').addEventListener('close', () => { const origin = confirmOrigin; pendingConfirmation = null; confirmOrigin = null; focusOrigin(origin); });
  $('#wb-confirm-accept').addEventListener('click', () => {
    if (!pendingConfirmation) return;
    if (pendingConfirmation.kind === 'cancel-tasks') {
      const targets = pendingConfirmation.ids.map(taskById).filter((task) => task && !['completed', 'cancelled'].includes(task.status));
      targets.forEach((task) => { task.status = 'cancelled'; });
      syncTasks();
      logEvent('取消任务', `${targets.length} 个任务已停止，已处理计数保留。`);
      showToast(targets.length ? `已取消 ${targets.length} 个任务。` : '任务状态已变化，没有需要取消的任务。');
    } else if (pendingConfirmation.kind === 'restore-draft') {
      draft = { ...savedDraft }; saveError = false; fillEditor(); showToast(hasSavedDraft ? '已还原保存的草稿。' : '已还原初始示例。');
    }
    $('#wb-confirm-dialog').close();
  });
  ['title', 'category', 'summary', 'body'].forEach((key) => {
    $(`#draft-${key}`).addEventListener(key === 'category' ? 'change' : 'input', () => {
      draft[key] = $(`#draft-${key}`).value;
      if (['title', 'body'].includes(key) && $(`#draft-${key}`).getAttribute('aria-invalid') === 'true' && draft[key].trim()) { $(`#draft-${key}`).setAttribute('aria-invalid', 'false'); $(`#draft-${key}-error`).hidden = true; }
      renderEditor();
    });
  });
  $('#draft-form').addEventListener('submit', saveDraft);
  $('#restore-draft').addEventListener('click', (event) => {
    if (!draftDirty()) return;
    pendingConfirmation = { kind: 'restore-draft' }; confirmOrigin = { element: event.currentTarget };
    $('#wb-confirm-title').textContent = hasSavedDraft ? '还原已保存内容？' : '还原初始示例？';
    $('#wb-confirm-description').textContent = hasSavedDraft ? '放弃当前未保存输入，恢复此浏览器最近保存的草稿。' : '放弃当前未保存输入，恢复页面提供的初始示例。';
    $('#wb-confirm-items').replaceChildren(); $('#wb-confirm-accept').textContent = '还原内容'; $('#wb-confirm-cancel').textContent = '继续编辑';
    $('#wb-confirm-dialog').showModal(); $('#wb-confirm-cancel').focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-editor-tab]').forEach((button) => { button.addEventListener('click', () => setEditorPane(button.dataset.editorTab)); button.addEventListener('keydown', (event) => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); setEditorPane(event.key === 'Home' ? 'edit' : event.key === 'End' ? 'preview' : editorPane === 'edit' ? 'preview' : 'edit', true); }); });
  editorMedia.addEventListener('change', syncEditorViewport);
  document.querySelectorAll('[data-wb-route]').forEach((link) => link.addEventListener('click', (event) => { if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); setRoute(link.dataset.wbRoute, true); }));
  window.addEventListener('popstate', () => setRoute(validScene(new URLSearchParams(location.search).get('scene'))));
  window.addEventListener('beforeunload', (event) => { if (!draftDirty()) return; event.preventDefault(); event.returnValue = ''; });
  $('#wb-theme').addEventListener('click', () => { app.dataset.theme = app.dataset.theme === 'dark' ? 'light' : 'dark'; const url = new URL(location.href); url.searchParams.set('theme', app.dataset.theme); history.replaceState({ scene }, '', url); syncTheme(); document.querySelectorAll('[data-wb-route]').forEach((link) => { const target = new URL(url); target.searchParams.set('scene', link.dataset.wbRoute); link.href = target.href; }); });

  createTaskRows();
  createFileRows();
  syncTasks();
  syncFiles();
  fillEditor();
  syncTheme();
  syncEditorViewport();
  setRoute(scene, false, true);
  // The one timer advances only explicitly started local example tasks. Resize never restarts it.
  setInterval(() => {
    if (document.hidden) return;
    const running = tasks.filter((task) => task.status === 'running');
    if (!running.length) return;
    running.forEach((task) => {
      task.done = Math.min(task.done + 2, task.total);
      if (task.done === task.total) { task.status = 'completed'; logEvent('演示任务完成', `${task.name} · ${task.total} / ${task.total}。`); }
    });
    syncTasks();
  }, 500);
  requestAnimationFrame(() => requestAnimationFrame(() => { app.dataset.ready = 'true'; }));
})();

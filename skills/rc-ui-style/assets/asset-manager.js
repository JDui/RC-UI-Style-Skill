(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const app = document.body;
  const types = { model: '模型', material: '材质', texture: '纹理' };
  const states = { review: '待检查', approved: '已通过', changes: '需调整' };
  const folderNames = { all: '全部资产', model: '模型', material: '材质', texture: '纹理', review: '待检查' };
  const directoryMedia = matchMedia('(max-width: 900px)');
  const inspectorMedia = matchMedia('(max-width: 1180px)');
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const requestedTheme = new URLSearchParams(location.search).get('theme');
  let themeMode = ['light', 'dark'].includes(requestedTheme) ? requestedTheme : 'system';
  const assets = [
    { id: 'chair', name: '休闲椅', file: 'Chair_A.mesh', type: 'model', size: 4831838, version: '1.3', status: 'review', tags: ['家具', '室内', '座椅'], notes: '检查坐垫边缘与材质接缝。', dependencies: ['Fabric_Sage.mat', 'Metal_Brushed.mat'], geometry: '12,480 三角面', palette: ['#adc5b3', '#789a84', '#405d4d'] },
    { id: 'cabinet', name: '模块柜', file: 'Cabinet_02.mesh', type: 'model', size: 2726298, version: '2.1', status: 'approved', tags: ['家具', '收纳'], notes: '', dependencies: ['Oak_BaseColor.png', 'Metal_Brushed.mat'], geometry: '8,216 三角面', palette: ['#d8b697', '#b28f70', '#70573e'] },
    { id: 'lamp', name: '落地灯', file: 'FloorLamp.mesh', type: 'model', size: 1572864, version: '1.0', status: 'approved', tags: ['灯具', '室内'], notes: '', dependencies: ['Ceramic_White.mat'], geometry: '6,032 三角面', palette: ['#e6ddc8', '#c8b994', '#80745c'] },
    { id: 'metal', name: '拉丝金属', file: 'Metal_Brushed.mat', type: 'material', size: 24576, version: '1.2', status: 'approved', tags: ['金属', '表面'], notes: '', dependencies: ['Brushed_Normal.png'], surface: '金属度 1.0', palette: ['#f2f6f8', '#8fa4b7', '#344b60'] },
    { id: 'fabric', name: '鼠尾草织物', file: 'Fabric_Sage.mat', type: 'material', size: 19456, version: '1.4', status: 'review', tags: ['织物', '家具'], notes: '核对近距离平铺的重复感。', dependencies: ['Fabric_Normal.png'], surface: '粗糙度 0.8', palette: ['#d4e4d6', '#96b29c', '#52755d'] },
    { id: 'ceramic', name: '米白陶瓷', file: 'Ceramic_White.mat', type: 'material', size: 15360, version: '1.0', status: 'changes', tags: ['陶瓷', '表面'], notes: '减少高光范围。', dependencies: [], surface: '粗糙度 0.3', palette: ['#fffdf4', '#dad6c4', '#9d9988'] },
    { id: 'oak', name: '橡木底色', file: 'Oak_BaseColor.png', type: 'texture', size: 7549747, version: '2.0', status: 'approved', tags: ['木材', '底色'], notes: '', dependencies: [], surface: '2048 × 2048 · sRGB', palette: ['#d3ab7e', '#bb8d61', '#8c623f'] },
    { id: 'normal', name: '织物法线', file: 'Fabric_Normal.png', type: 'texture', size: 4194304, version: '1.1', status: 'review', tags: ['法线', '织物'], notes: '示例预览仅表示贴图类型。', dependencies: [], surface: '2048 × 2048 · Linear', palette: ['#c3baf0', '#929bdc', '#7986bd'] },
    { id: 'terrazzo', name: '水磨石底色', file: 'Terrazzo_BaseColor.png', type: 'texture', size: 9437184, version: '1.2', status: 'changes', tags: ['地面', '底色'], notes: '检查平铺边缘。', dependencies: [], surface: '4096 × 4096 · sRGB', palette: ['#e3dfd3', '#b2b7a6', '#8b8f86'] }
  ];
  const selected = new Set();
  const cards = new Map();
  const drafts = new Map();
  let folder = 'all';
  let activeAssetId = 'chair';
  let detailId = null;
  let detailOrigin = null;
  let mobileDirectoryOpen = false;
  let lastFocused = null;
  let composition = false;
  let toastTimer;
  let focusFrame;

  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (character) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character])); }
  function icon(name) { return `<svg class="am-icon" aria-hidden="true"><use href="#am-${name}"/></svg>`; }
  function byId(id) { return assets.find((asset) => asset.id === id); }
  function sizeLabel(bytes) { return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MiB` : `${(bytes / 1024).toFixed(0)} KiB`; }
  function baseDraft(asset) { return { status: asset.status, tags: asset.tags.join(', '), notes: asset.notes }; }
  function draftFor(asset) { if (!drafts.has(asset.id)) drafts.set(asset.id, baseDraft(asset)); return drafts.get(asset.id); }
  function dirty(asset) { const initial = baseDraft(asset), current = draftFor(asset); return Object.keys(initial).some((key) => initial[key] !== current[key]); }
  function visible(asset) {
    const inFolder = folder === 'all' || (folder === 'review' ? asset.status === 'review' : asset.type === folder);
    const matchesStatus = $('#asset-status-filter').value === 'all' || asset.status === $('#asset-status-filter').value;
    const query = $('#asset-search').value.trim().toLocaleLowerCase();
    return inFolder && matchesStatus && `${asset.name} ${asset.file} ${asset.tags.join(' ')}`.toLocaleLowerCase().includes(query);
  }

  function art(asset, usage) {
    const id = `asset-${usage}-${asset.id}`;
    const [light, medium, shade] = asset.palette;
    let shape;
    if (asset.id === 'chair') {
      shape = `<ellipse cx="162" cy="163" rx="67" ry="12" fill="#72818f" opacity=".13"/><path d="m114 122-9 36 8 3 12-35m74-7 10 38 8-3-9-40" fill="${shade}"/><path d="m104 72 72-13 28 54-79 21-21-18Z" fill="${medium}"/><path d="m104 72 15-5 63-10 22 11-76 17Z" fill="${light}"/><path d="m125 134 79-21 17 14-81 25-30-17Z" fill="${light}"/><path d="m140 152 81-25v12l-81 25-30-17v-12Z" fill="${medium}"/><path d="m140 152 81-25v12l-81 25Z" fill="${shade}" opacity=".3"/><path d="m103 105 8-3 14 32-10 4Zm99-8 9 3 10 27-10 3Z" fill="${shade}"/>`;
    } else if (asset.id === 'cabinet') {
      shape = `<ellipse cx="162" cy="164" rx="71" ry="12" fill="#72818f" opacity=".13"/><path d="m100 74 85-19 40 22-85 24Z" fill="${light}"/><path d="m100 74 40 27v65l-40-27Z" fill="${medium}"/><path d="m140 101 85-24v65l-85 24Z" fill="${shade}"/><path d="m145 105 74-21v51l-74 22Z" fill="${medium}"/><path d="m183 94v52M144 131l76-22" stroke="${shade}" stroke-width="2"/><path d="m172 116 7-2m10-3 7-2" stroke="${light}" stroke-width="2"/><path d="m109 145-2 17m106-16 2 12" stroke="${shade}" stroke-width="5"/>`;
    } else if (asset.id === 'lamp') {
      shape = `<ellipse cx="159" cy="169" rx="56" ry="10" fill="#72818f" opacity=".13"/><ellipse cx="159" cy="162" rx="35" ry="9" fill="${shade}"/><ellipse cx="159" cy="158" rx="35" ry="8" fill="${medium}"/><path d="M159 90v67" stroke="${shade}" stroke-width="5"/><path d="m137 49 42-5 23 52-81 3Z" fill="${medium}"/><path d="m137 49 21 2 21-7 23 52-44 5Z" fill="${light}"/><ellipse cx="161" cy="98" rx="41" ry="10" fill="${shade}"/><ellipse cx="161" cy="96" rx="38" ry="7" fill="#f5eed9"/>`;
    } else if (asset.type === 'material') {
      shape = `<defs><radialGradient id="${id}-sphere" cx="32%" cy="25%" r="76%"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${medium}"/><stop offset="1" stop-color="${shade}"/></radialGradient></defs><ellipse cx="162" cy="163" rx="60" ry="11" fill="#72818f" opacity=".15"/><circle cx="160" cy="102" r="57" fill="url(#${id}-sphere)"/>`;
      if (asset.id === 'metal') shape += `<path d="M119 63c10-13 30-18 44-17-20 20-25 66-12 111-45-5-63-62-32-94Z" fill="#f8fbfe" opacity=".22"/><path d="M207 72c10 19 7 45-7 64" fill="none" stroke="#eef4f8" opacity=".3" stroke-width="4"/>`;
      if (asset.id === 'fabric') shape += `<defs><pattern id="${id}-weave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1h6M1 0v6" stroke="#345a43" stroke-opacity=".15" stroke-width=".7"/></pattern></defs><circle cx="160" cy="102" r="57" fill="url(#${id}-weave)"/>`;
    } else {
      let fill = medium;
      if (asset.id === 'oak') {
        shape = `<defs><pattern id="${id}-wood" width="78" height="45" patternUnits="userSpaceOnUse"><rect width="78" height="45" fill="${light}"/><path d="M-9 9C12 4 27 15 48 9S69 9 89 5M-5 21c22-6 30 6 52 0s31-4 42-7M-10 35c21-9 32 6 56-2s33-2 44-9" fill="none" stroke="${shade}" stroke-width="1.5" opacity=".25"/><path d="M0 43h78" stroke="${shade}" opacity=".25"/></pattern></defs>`;
        fill = `url(#${id}-wood)`;
      } else if (asset.id === 'normal') {
        shape = `<defs><pattern id="${id}-normal" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="${medium}"/><path d="M0 0h7v7H0ZM7 7h7v7H7Z" fill="${light}"/><path d="M0 7h7M7 0v7" stroke="${shade}" stroke-width="2"/></pattern></defs>`;
        fill = `url(#${id}-normal)`;
      } else {
        shape = `<defs><pattern id="${id}-stone" width="42" height="34" patternUnits="userSpaceOnUse"><rect width="42" height="34" fill="${light}"/><path d="m5 5 8-2 4 9-9 5Zm23 14 8 3-3 8-8-4Z" fill="${medium}"/><path d="m25 2 8 2-4 7Zm-7 20 4 7-7 3Z" fill="${shade}" opacity=".8"/></pattern></defs>`;
        fill = `url(#${id}-stone)`;
      }
      shape += `<ellipse cx="162" cy="163" rx="76" ry="12" fill="#72818f" opacity=".13"/><path d="m95 58 124 0v94l-124 13Z" fill="${shade}"/><path d="m91 53 124 0v94L91 160Z" fill="${fill}" stroke="#657585" stroke-opacity=".2"/><path d="m91 160 124-13 4 5-124 13Z" fill="${shade}"/>`;
    }
    return `<svg class="am-art" viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="${id}-bg" x2="0" y2="1"><stop stop-color="#edf3f6"/><stop offset="1" stop-color="#dce6eb"/></linearGradient></defs><rect width="320" height="200" fill="url(#${id}-bg)"/><path d="M0 162h320M34 200l126-55 126 55M0 184l160-56 160 56" fill="none" stroke="#a8bac8" opacity=".2"/>${shape}</svg>`;
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    $('#asset-toast').textContent = message;
    $('#asset-toast').hidden = false;
    toastTimer = setTimeout(() => { $('#asset-toast').hidden = true; }, 3600);
  }

  function createCards() {
    assets.forEach((asset) => {
      const card = document.createElement('article');
      card.className = 'am-card';
      card.dataset.assetId = asset.id;
      card.innerHTML = `<div class="am-card-preview"><label class="am-card-check"><input type="checkbox" data-asset-select="${asset.id}" aria-label="选择资产：${escapeHtml(asset.name)}"></label><button class="am-asset-open" data-asset-open="${asset.id}" type="button" aria-label="查看资产：${escapeHtml(asset.name)}">${art(asset, 'card')}</button><span class="am-kind-tag">${icon(asset.type === 'model' ? 'cube' : asset.type)}${types[asset.type]}</span></div><div class="am-card-body"><h2 title="${escapeHtml(asset.name)}">${escapeHtml(asset.name)}</h2><p class="am-card-filename" title="${escapeHtml(asset.file)}">${escapeHtml(asset.file)}</p><div class="am-card-meta"><span class="am-status" data-status="${asset.status}">${states[asset.status]}</span><span>v${asset.version} · ${sizeLabel(asset.size)}</span></div></div>`;
      cards.set(asset.id, card);
      const grid=$('#asset-grid'), index=ordered.indexOf(asset);
      if(grid.children[index]!==card)grid.insertBefore(card,grid.children[index]||null);
    });
  }

  function syncList() {
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      document.documentElement.dataset.studioMotion !== 'off' && document.body.dataset.motion!=='reduced';
    const before = new Map();
    if(animate)for(const card of cards.values()){
      if(card.isConnected&&!card.hidden)before.set(card,card.getBoundingClientRect());
    }
    const ordered = [...assets];
    if ($('#asset-sort').value === 'name') ordered.sort((a,b) => a.name.localeCompare(b.name, 'zh-CN'));
    if ($('#asset-sort').value === 'size') ordered.sort((a,b) => b.size - a.size);
    ordered.forEach((asset) => {
      const card = cards.get(asset.id);
      card.hidden = !visible(asset);
      card.dataset.selected = String(selected.has(asset.id));
      card.dataset.status = asset.status;
      card.querySelector('[data-asset-select]').checked = selected.has(asset.id);
      const badge = card.querySelector('.am-status');
      badge.dataset.status = asset.status;
      badge.textContent = states[asset.status];
      $('#asset-grid').append(card);
    });
    if(animate && before.size) {
      const moves=[];
      for(const card of cards.values()){
        if(card.hidden)continue;
        const a=before.get(card), b=card.getBoundingClientRect();
        if(!b.width || (a && a.x===b.x && a.y===b.y))continue;
        moves.push([card,a?{translate:(a.x-b.x)+'px '+(a.y-b.y)+'px'}:{opacity:.4}]);
      }
      for(const [card,start] of moves){
        card.getAnimations().filter(a=>a.id==='asset-place').forEach(a=>a.cancel());
        card.animate([start,{translate:'0px 0px',opacity:1}],{id:'asset-place',duration:185,easing:'cubic-bezier(.2,.7,.25,1)'});
      }
    }
    const shown = assets.filter(visible);
    $('#asset-result-count').textContent = `${shown.length} 个资产`;
    $('#asset-empty').hidden = shown.length !== 0;
    $('#asset-page-title').textContent = folderNames[folder];
    $('#asset-breadcrumb').textContent = folderNames[folder];
    $('#asset-directory-label').textContent = folderNames[folder];
    document.querySelectorAll('[data-asset-folder]').forEach((button) => {
      if (button.dataset.assetFolder === folder) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    Object.keys(folderNames).forEach((key) => {
      const count = key === 'all' ? assets.length : assets.filter((asset) => key === 'review' ? asset.status === 'review' : asset.type === key).length;
      $(`[data-folder-count="${key}"]`).textContent = String(count);
    });
    syncSelection();
    syncInspector();
  }

  function syncSelection() {
    const shown = assets.filter(visible), count = shown.filter((asset) => selected.has(asset.id)).length;
    $('#asset-select-all').checked = shown.length > 0 && count === shown.length;
    $('#asset-select-all').indeterminate = count > 0 && count < shown.length;
    $('#asset-select-all').disabled = !shown.length;
    $('#asset-export').disabled = !selected.size;
    $('#asset-clear-selection').hidden = !selected.size;
    const outside = assets.filter((asset) => selected.has(asset.id) && !visible(asset)).length;
    $('#asset-selection-count').textContent = selected.size ? `已选择 ${selected.size} 项${outside ? ` · ${outside} 项在筛选外` : ''}` : '未选择资产';
  }

  function facts(asset) {
    return [['大小', sizeLabel(asset.size)], ['版本', asset.version], ['格式', asset.file.split('.').at(-1).toUpperCase()], [asset.type === 'model' ? '几何' : '表面', asset.geometry || asset.surface]];
  }
  function fillFacts(element, asset) { element.innerHTML = facts(asset).map(([name,value]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></div>`).join(''); }
  function fillDependencies(element, asset) { element.innerHTML = asset.dependencies.length ? asset.dependencies.map((item) => `<li>${escapeHtml(item)}</li>`).join('') : '<li>无依赖记录</li>'; }

  function syncInspector() {
    const asset = byId(activeAssetId);
    $('#asset-inspector').dataset.assetId = asset.id;
    $('#asset-inspector-preview').innerHTML = art(asset, 'inspector');
    $('#asset-inspector-kind').textContent = types[asset.type];
    $('#asset-inspector-name').textContent = asset.name;
    $('#asset-inspector-file').textContent = asset.file;
    $('#asset-inspector-status').textContent = states[asset.status];
    $('#asset-inspector-status').dataset.status = asset.status;
    fillFacts($('#asset-inspector-facts'), asset);
    $('#asset-inspector-tags').innerHTML = asset.tags.length ? asset.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('') : '<span>无标签</span>';
    fillDependencies($('#asset-inspector-dependencies'), asset);
  }

  function syncDraftStatus(message = '') {
    const asset = byId(detailId);
    if (!asset) return;
    const changed = dirty(asset);
    $('#asset-draft-state').textContent = message || (changed ? '未保存' : '');
    $('#asset-reset').disabled = !changed;
  }

  function openDetail(id, trigger) {
    const asset = byId(id), draft = draftFor(asset);
    activeAssetId = id;
    detailId = id;
    detailOrigin = trigger;
    $('#asset-detail-dialog').dataset.assetId = id;
    $('#asset-detail-title').textContent = asset.name;
    $('#asset-detail-file').textContent = asset.file;
    $('#asset-detail-preview').innerHTML = art(asset, 'detail');
    fillFacts($('#asset-detail-facts'), asset);
    fillDependencies($('#asset-detail-dependencies'), asset);
    $('#asset-review-state').value = draft.status;
    $('#asset-tags').value = draft.tags;
    $('#asset-notes').value = draft.notes;
    syncDraftStatus();
    syncInspector();
    $('#asset-detail-dialog').showModal();
  }

  function focusVisible(element) {
    const origin = element?.isConnected && !element.disabled && element.getClientRects().length ? element : $('#asset-search');
    const target = window.RCBar?.focusTarget(origin) || origin;
    target.focus({ preventScroll: true });
    const rect = target.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight || rect.left < 0 || rect.right > innerWidth) target.scrollIntoView({ block:'nearest', inline:'nearest', behavior:'instant' });
  }

  function syncResponsive() {
    const outside = document.documentElement.hasAttribute('data-studio') && !document.hasFocus();
    const focused = outside ? null : document.activeElement === document.body ? lastFocused : document.activeElement;
    if (directoryMedia.matches) {
      $('#asset-directory').open = mobileDirectoryOpen || Boolean(focused && $('#asset-directory nav').contains(focused));
    } else {
      $('#asset-directory').open = true;
      if (focused === $('#asset-directory-toggle') && !$('#asset-detail-dialog').open) focusVisible($(`[data-asset-folder="${folder}"]`));
    }
    if (inspectorMedia.matches && focused && $('#asset-inspector').contains(focused) && !$('#asset-detail-dialog').open) focusVisible($(`[data-asset-open="${activeAssetId}"]`));
  }

  function keepDialogFocusVisible() {
    cancelAnimationFrame(focusFrame);
    focusFrame = requestAnimationFrame(() => {
      const dialog = $('#asset-detail-dialog'), focused = document.activeElement;
      const body = dialog.querySelector('.am-dialog-body');
      if (!dialog.open || !body.contains(focused)) return;
      const field = focused.getBoundingClientRect(), viewport = body.getBoundingClientRect();
      if (field.top < viewport.top || field.bottom > viewport.bottom || field.left < viewport.left || field.right > viewport.right) {
        focused.scrollIntoView({ block:'nearest', inline:'nearest', behavior:'instant' });
      }
    });
  }

  $('#asset-search').addEventListener('compositionstart', () => { composition = true; });
  $('#asset-search').addEventListener('compositionend', () => { composition = false; syncList(); });
  $('#asset-search').addEventListener('input', () => { if (!composition) syncList(); });
  $('#asset-status-filter').addEventListener('change', syncList);
  $('#asset-sort').addEventListener('change', syncList);
  document.querySelectorAll('[data-asset-folder]').forEach((button) => button.addEventListener('click', () => {
    folder = button.dataset.assetFolder;
    $('#asset-status-filter').value = 'all';
    syncList();
    if (directoryMedia.matches) {
      mobileDirectoryOpen = false;
      $('#asset-directory').open = false;
      focusVisible($('#asset-directory-toggle'));
    }
  }));
  $('#asset-directory').addEventListener('toggle', () => { if (directoryMedia.matches) mobileDirectoryOpen = $('#asset-directory').open; });
  $('#asset-grid').addEventListener('change', (event) => {
    const input = event.target.closest('[data-asset-select]');
    if (!input) return;
    const id = input.dataset.assetSelect;
    input.checked ? selected.add(id) : selected.delete(id);
    cards.get(id).dataset.selected = String(input.checked);
    activeAssetId = id;
    syncSelection(); syncInspector();
  });
  $('#asset-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-asset-open]');
    if (button) openDetail(button.dataset.assetOpen, button);
  });
  $('#asset-inspect-button').addEventListener('click', (event) => openDetail(activeAssetId, event.currentTarget));
  $('#asset-select-all').addEventListener('change', () => {
    assets.filter(visible).forEach((asset) => { $('#asset-select-all').checked ? selected.add(asset.id) : selected.delete(asset.id); });
    syncList();
  });
  $('#asset-clear-selection').addEventListener('click', () => {
    selected.clear();
    syncList();
    focusVisible($('#asset-select-all').disabled ? $('#asset-clear-filters') : $('#asset-select-all'));
  });
  $('#asset-clear-filters').addEventListener('click', () => { folder='all'; $('#asset-search').value=''; $('#asset-status-filter').value='all'; syncList(); focusVisible($('#asset-search')); });
  $('#asset-export').addEventListener('click', () => {
    const exported = assets.filter((asset) => selected.has(asset.id)).map((asset) => ({ id:asset.id, name:asset.name, filename:asset.file, type:asset.type, status:asset.status, tags:[...asset.tags], notes:asset.notes, example_size_bytes:asset.size, example_version:asset.version, example_dependencies:[...asset.dependencies] }));
    if (!exported.length) return;
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify({ scope:'local-demo', assets:exported }, null, 2)+'\n'], {type:'application/json;charset=utf-8'}));
      const link = document.createElement('a'); link.href=url; link.download='所选资产清单.json'; document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`已发起 ${exported.length} 项资产清单下载。`);
    } catch { showToast('导出失败，请重试。'); }
  });
  $('#asset-properties-form').addEventListener('input', () => {
    if (!detailId) return;
    drafts.set(detailId, { status:$('#asset-review-state').value, tags:$('#asset-tags').value, notes:$('#asset-notes').value });
    syncDraftStatus();
  });
  $('#asset-properties-form').addEventListener('change', () => {
    if (!detailId) return;
    drafts.set(detailId, { status:$('#asset-review-state').value, tags:$('#asset-tags').value, notes:$('#asset-notes').value });
    syncDraftStatus();
  });
  $('#asset-properties-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const asset=byId(detailId), draft=draftFor(asset);
    if (!Object.hasOwn(states,draft.status)) return;
    asset.status=draft.status;
    asset.tags=[...new Set(draft.tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean))];
    asset.notes=draft.notes;
    drafts.set(asset.id,baseDraft(asset));
    $('#asset-tags').value=draftFor(asset).tags;
    syncList();
    syncDraftStatus('已保存到本次会话');
  });
  $('#asset-reset').addEventListener('click', () => {
    const asset=byId(detailId), draft=baseDraft(asset);
    drafts.set(asset.id,draft);
    $('#asset-review-state').value=draft.status;
    $('#asset-tags').value=draft.tags;
    $('#asset-notes').value=draft.notes;
    syncDraftStatus('已还原');
  });
  $('#asset-detail-close').addEventListener('click', () => $('#asset-detail-dialog').close());
  $('#asset-detail-dialog').addEventListener('close', () => {
    const origin=detailOrigin, id=detailId;
    detailId=null; detailOrigin=null;
    requestAnimationFrame(() => focusVisible(origin?.getClientRects().length ? origin : $(`[data-asset-open="${id}"]`)));
  });
  $('#asset-theme').addEventListener('click', () => { themeMode=app.dataset.theme==='dark'?'light':'dark'; applyTheme(); });
  function applyTheme() {
    app.dataset.theme=themeMode==='system'?(systemTheme.matches?'dark':'light'):themeMode;
    const dark=app.dataset.theme==='dark';
    $('#asset-theme').setAttribute('aria-label',dark?'切换为浅色':'切换为深色');
    $('#asset-theme').innerHTML=icon(dark?'sun':'moon');
  }
  systemTheme.addEventListener('change', () => { if(themeMode==='system') applyTheme(); });
  document.addEventListener('focusin', (event) => { lastFocused=event.target; });
  directoryMedia.addEventListener('change', syncResponsive);
  inspectorMedia.addEventListener('change', syncResponsive);
  window.addEventListener('resize', keepDialogFocusVisible);
  window.visualViewport?.addEventListener('resize', keepDialogFocusVisible);
  window.addEventListener('beforeunload', (event) => { if (!assets.some(dirty)) return; event.preventDefault(); event.returnValue=''; });
  createCards(); syncList(); syncResponsive(); applyTheme();
  requestAnimationFrame(() => requestAnimationFrame(() => { app.dataset.ready='true'; }));
})();

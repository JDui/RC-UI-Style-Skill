// The embedded scenes share their outer chrome. Reuse the standalone controls.
(() => {
  'use strict';
  if (!document.documentElement.hasAttribute('data-studio')) return;
  const $ = selector => document.querySelector(selector);

  function put(bar, node, priority, reserve) {
    if (priority) node.dataset.rcPriority = priority;
    if (reserve) node.dataset.rcReserve = reserve;
    bar.append(node);
  }

  function filters(bar, tools) {
    if (!tools) return;
    for (const field of tools.querySelectorAll('label')) {
      const search = field.querySelector('input[type=search]');
      if (search) search.placeholder = field.querySelector('span').textContent;
      put(bar,field,search ? 4 : field.querySelector('[id$="sort"]') ? 2 : 3,search ? 10 : 0);
    }
    tools.remove();
  }

  function setup(bar, tools, primary) {
    const title = bar.firstElementChild;
    title.classList.add('rc-bar-title');
    title.dataset.rcReserve = '5.75';
    filters(bar,tools);
    bar.append(primary);
  }

  const gallery = $('#gallery-scene');
  if (gallery) {
    const bar = gallery.querySelector('.page-heading');
    const tools = bar.querySelector('.studio-photo-tools');
    bar.after($('#favorite-scope'));
    const title = bar.firstElementChild;
    title.className = 'gallery-meta';
    title.dataset.rcReserve = '1';
    bar.prepend($('.primary-nav'));
    filters(bar, $('.gallery-toolbar'));
    const theme = $('#theme-shortcut');
    theme.dataset.rcCaption = '图库主题';
    put(bar, theme, 1);
    put(bar, $('#selection-toggle'));
    tools.remove();
    window.RCBar.mount(bar,'更多图库操作');
  }

  const assets = $('.am-page-heading');
  if (assets) {
    const primary = $('#asset-export');
    const directory = $('#asset-directory');
    setup(assets, $('.am-toolbar'), primary);
    assets.firstElementChild.dataset.rcReserve = '0.5';
    assets.prepend(directory);
    const theme = $('#asset-theme');
    theme.dataset.rcPriority = '1';
    theme.dataset.rcCaption = '资产页主题';
    primary.before(theme);
    window.RCBar.mount(assets,'更多资产筛选');
    function dismissDirectory() {
      if (directory.open && matchMedia('(max-width:900px)').matches) directory.open = false;
    }
    for (const name of ['pointerdown','focusin']) {
      document.addEventListener(name,event => {
        if (!directory.contains(event.target)) dismissDirectory();
      });
    }
    directory.addEventListener('keydown',event => {
      if (event.key === 'Escape' && directory.open && matchMedia('(max-width:900px)').matches) {
        dismissDirectory();
        $('#asset-directory-toggle').focus();
      }
    });
  }

  const camera = $('.studio-viewport-toolbar');
  if (camera) {
    const layout = $('.studio-layout');
    const panel = camera.parentNode;
    const compact = matchMedia('(max-width:900px)');
    const tabs = $('.studio-tabs');
    // The same strip moves above the single-pane layout when the side panes collapse.
    const projection = camera.querySelector('.studio-select-label');
    projection.dataset.rcPriority = '3';
    for (const button of camera.querySelectorAll('button')) {
      if (button.closest('.studio-view-actions')) {
        button.dataset.rcPriority = button.id === 'focus-selected' ? '2' : '1';
        button.dataset.rcCaption = button.title || '视窗主题';
      }
    }
    camera.replaceChildren(tabs, projection, $('#orbit-mode'), $('#pan-mode'),
      $('#focus-selected'), $('#reset-view'), $('#studio-theme'));
    camera.classList.remove('rc-liquid-glass');
    camera.removeAttribute('data-rc-sweep');
    const controls = window.RCBar.mount(camera,'更多视角操作');
    function moveStrip() {
      const focus = document.activeElement;
      const restore = document.hasFocus() && camera.contains(focus);
      if (compact.matches) layout.before(camera);
      else panel.prepend(camera);
      if (restore && focus.getClientRects().length) focus.focus({preventScroll:true});
      controls.layout();
    }
    compact.addEventListener('change',moveStrip);
    moveStrip();
  }

  if ($('.wb-main')) {
    const theme = $('#wb-theme');
    theme.dataset.rcCaption = '工作台主题';
    const bars = new Map();
    for (const scene of document.querySelectorAll('.wb-scene')) {
      const bar = scene.querySelector('.wb-heading');
      const actions = bar.querySelector('.wb-heading-actions');
      if (actions) actions.replaceWith(...actions.children);
      setup(bar, scene.querySelector('.wb-toolbar'), bar.querySelector('.rc-button--primary'));
      const heading = bar.querySelector('h1');
      const count = scene.querySelector('#task-result-count,#file-result-count');
      if (count) heading.replaceChildren(count);
      else heading.textContent = '草稿';
      const tabs = scene.querySelector('.wb-editor-tabs');
      if (tabs) {
        bar.firstElementChild.dataset.rcReserve = '3';
        bar.firstElementChild.after(tabs);
      }
      const pause = bar.querySelector('#pause-running');
      if (pause) pause.dataset.rcPriority = '3';
      bars.set(scene.id,bar);
    }
    let active;
    function activate() {
      active?.destroy();
      const bar = bars.get(document.body.dataset.scene + '-scene');
      theme.dataset.rcPriority = '1';
      bar.querySelector('.rc-button--primary').before(theme);
      active = window.RCBar.mount(bar,'更多工作台操作');
    }
    activate();
    window.addEventListener('studio:route',activate);
  }
})();

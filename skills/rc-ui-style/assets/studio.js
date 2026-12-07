(() => {
  'use strict';
  const { scenes, byId } = window.RCStudioRoutes;
  const root = document.documentElement;
  const main = document.getElementById('studio-main');
  const nav = document.getElementById('studio-tabs');
  const index = document.getElementById('scene-index');
  const filters = document.getElementById('filters');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width:700px)');
  const origin = location.origin === 'null' ? '*' : location.origin;
  const release = new URL(document.currentScript.src).searchParams.get('v');
  const frames = new Map();
  let current = null;
  let transition = null;
  let hasMounted = false;
  let filter = 'all';
  let paused = false;
  let theme = 'light';
  try {
    paused = localStorage.getItem('rc-studio-paused') === 'true';
    theme = localStorage.getItem('rc-studio-theme') || theme;
  } catch { /* The showcase also works without browser storage. */ }
  const queryTheme = new URLSearchParams(location.search).get('theme');
  if (['light', 'dark'].includes(queryTheme)) theme = queryTheme;

  const paths = {
    grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    photo:'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M16 9h.01',
    chat:'M21 11a8 8 0 0 1-8 8H9l-5 3 1-6a8 8 0 1 1 16-5z M8 11h7',
    layers:'m12 3 10 5-10 5L2 8z M3 12l9 5 9-5 M3 16l9 5 9-5',
    cube:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
    tasks:'m3 6 1.5 1.5L7 4.5 M10 6h11 M3 12h3 M10 12h11 M3 18h3 M10 18h8',
    folder:'M3 6h6l2 2h10v11H3z',
    edit:'m4 16 1-4L16 2l4 4L9 16z M13 5l4 4 M3 21h18',
    sliders:'M3 6h6m5 0h7M3 12h11m5 0h2M3 18h2m5 0h11 M9 3v6 M15 9v6 M7 15v6',
    motion:'M2 13c4 0 3-9 7-9s1 16 5 16 3-9 8-9',
    components:'M3 3h7v7H3z M14 4h7v5h-7z M3 18l4-6 4 6z M21 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
    type:'M3 5h14 M10 5v15 M7 20h6 M14 12h8 M18 12v8',
    font:'M2 18 8 4l6 14 M4 14h8 M16 11c5-3 7 1 5 3v4 M21 14c-7-2-7 6 0 3',
    sidebar:'M3 4h18v16H3z M9 4v16',activity:'M2 12h4l3-7 5 14 3-8 2 1h3',
    pause:'M8 5v14 M16 5v14',prev:'m14 5-7 7 7 7',next:'m10 5 7 7-7 7',
    enter:'M6 18 18 6 M7 6h11v11',rotate:'M20 10a8 8 0 1 0 0 5 M20 4v6h-6',
    sun:'M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    moon:'M19.5 14a8 8 0 0 1-9.5-10A8.5 8.5 0 1 0 20 14z',
    github:'M9 20c-4 1-4-2-6-2 M15.5 22v-3c0-1-.3-1.6-.8-2 3-.4 6.1-1.5 6.1-6.8 0-1.4-.5-2.6-1.3-3.5.2-.9.2-2.1-.3-3.4 0 0-1.1-.4-3.6 1.3a12 12 0 0 0-6.5 0C6.5 2.9 5.4 3.3 5.4 3.3c-.5 1.3-.5 2.5-.3 3.4a5 5 0 0 0-1.4 3.5c0 5.2 3.2 6.4 6.2 6.8-.5.4-.9 1.2-.9 2V22',
  };
  function icon(name) {
    return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  }
  for (const slot of document.querySelectorAll('[data-icon]')) slot.innerHTML = icon(slot.dataset.icon);
  function panelId(scene) { return 'panel-' + (scene.file ? scene.file.split('.')[0] : scene.id); }
  for (const group of new Set(scenes.map(scene => scene.group))) {
    const wrap = document.createElement('div');
    wrap.className = 'tab-group';
    wrap.setAttribute('role','presentation');
    if (group !== '展厅') {
      const heading = document.createElement('div');
      heading.className = 'group-title';
      heading.setAttribute('aria-hidden','true');
      heading.textContent = group;
      wrap.append(heading);
    }
    for (const scene of scenes.filter(item => item.group === group)) {
      const a = document.createElement('a');
      a.className = 'tab';
      a.id = 'tab-' + scene.id;
      a.href = '#' + scene.id;
      a.setAttribute('role','tab');
      a.setAttribute('aria-label',scene.label);
      a.setAttribute('aria-controls',panelId(scene));
      a.title = scene.label;
      a.innerHTML = icon(scene.icon) + '<span>'+scene.label+'</span>';
      wrap.append(a);
      if (!document.getElementById(panelId(scene))) {
        const panel = document.createElement('section');
        panel.id = panelId(scene);
        panel.className = 'pane scene-panel';
        panel.setAttribute('role','tabpanel');
        panel.hidden = true;
        main.append(panel);
      }
    }
    nav.append(wrap);
  }
  const marker = document.createElement('div');
  marker.className = 'nav-indicator';
  marker.setAttribute('aria-hidden','true');
  nav.prepend(marker);
  function markTab() {
    const active = document.getElementById('tab-'+current?.id);
    if (!active || !active.clientWidth) return;
    const bounds = active.getBoundingClientRect(), box = nav.getBoundingClientRect();
    marker.style.transform = 'translate('+ (bounds.left - box.left + nav.scrollLeft)+'px,'+(bounds.top - box.top + nav.scrollTop)+'px)';
    marker.style.width = bounds.width+'px';
    marker.style.height = bounds.height+'px';
    nav.classList.add('has-indicator');
    nav.setAttribute('aria-orientation',mobile.matches ? 'horizontal' : 'vertical');
  }

  const art = {
    gallery:'', viewport3d:'<span class="wire-cube"><i></i><i></i><i></i></span>',
    chat:'<span class="chat-mini"><i></i><i></i><i></i></span>',
    assets:'<span class="swatches"><i></i><i></i><i></i></span>',
    components:'<span class="sample-switch"></span>',settings:'<span class="sample-switch"></span>',
    effects:'<span class="ring-sample"></span>',typography:icon('type'),
    'font-comparison':icon('font'),
  };
  const order = ['gallery','viewport3d','chat','assets','tasks','files','editor','settings','effects','components','typography','font-comparison'];
  function drawIndex(animate = false) {
    const matches = order.map(id => byId.get(id)).filter(scene => filter === 'all' || scene.group === filter);
    index.replaceChildren();
    matches.forEach((scene,i) => {
      const card = document.createElement('a');
      card.className = 'scene-card';
      card.href = '#'+scene.id;
      const illustration = art[scene.id] ?? '<span class="mini-sheet"><i></i><i></i><i></i></span>';
      card.innerHTML = '<div class="card-art art-'+scene.id+'" aria-hidden="true">'+illustration+'</div><div class="card-caption"><strong>'+scene.label+'</strong></div>';
      index.append(card);
      if (animate && motionOn()) card.animate?.([{opacity:.25,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:230,delay:Math.min(i,5)*22,fill:'backwards'});
    });
    document.getElementById('scene-count').textContent = matches.length;
  }
  filters.addEventListener('click',e => {
    const button = e.target.closest('[data-filter]');
    if (!button || filter === button.dataset.filter) return;
    filter = button.dataset.filter;
    for (const b of filters.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b === button));
    drawIndex(true);
  });

  const photos = [
    ['01-mountain','山谷、群峰与针叶林'],
    ['02-coast','蓝绿色海浪与天际线'],
    ['03-forest','透过林木的日光'],
    ['04-architecture','仰视城市建筑的几何线条'],
    ['05-desert','荒漠中的红色岩柱'],
    ['06-lake','山峰与小屋在湖中的倒影'],
  ];
  const background = document.getElementById('photo-background');
  const photoGlass = document.getElementById('overview-photo-glass');
  const photoFeature = photoGlass.closest('[data-rc-sweep-root]');
  const photoCanvas = photoGlass.querySelector('.photo-glass-image');
  const photoLens = window.RCPhotoGlass?.create(photoCanvas);
  const opaqueUI = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  let photoVisible = !('IntersectionObserver' in window);
  let paintRequest = 0;

  function paintPhotoGlass() {
    paintRequest = 0;
    const img = background.lastElementChild;
    const visible = photoLens && current?.id === 'overview' && photoVisible && !document.hidden &&
      !opaqueUI.matches && img?.naturalWidth && background.children.length === 1;
    if (!visible) {
      photoCanvas.hidden = true;
      return;
    }
    const field = background.getBoundingClientRect();
    const box = photoGlass.getBoundingClientRect();
    const painted = photoLens.draw(img, {
      fieldWidth: field.width, fieldHeight: field.height,
      left: box.left - field.left + photoGlass.clientLeft, top: box.top - field.top + photoGlass.clientTop,
      width: photoGlass.clientWidth, height: photoGlass.clientHeight,
      radius: parseFloat(getComputedStyle(photoGlass).borderTopLeftRadius)
    });
    photoCanvas.hidden = !painted;
  }
  function schedulePhotoGlass() {
    if (!paintRequest) paintRequest = requestAnimationFrame(paintPhotoGlass);
  }
  opaqueUI.addEventListener('change', schedulePhotoGlass);
  const glassResize = new ResizeObserver(schedulePhotoGlass);
  glassResize.observe(photoGlass);
  glassResize.observe(background);
  function syncPhotoGlass() {
    schedulePhotoGlass();
    const active = current?.id === 'overview' && photoVisible && !document.hidden && motionOn();
    const entering = active && photoFeature.dataset.rcEffectsActive !== 'true';
    photoFeature.dataset.rcEffectsActive = String(active);
    if (entering && background.lastElementChild?.naturalWidth) window.RCSweep?.play(photoGlass);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      photoVisible = entry.intersectionRatio >= .5;
      syncPhotoGlass();
    }, {threshold: .5});
    observer.observe(photoGlass);
  }
  const firstPhoto = background.firstElementChild;
  if (!firstPhoto.complete) {
    firstPhoto.addEventListener('load',() => {
      schedulePhotoGlass();
      window.RCSweep?.play(photoGlass);
    },{once:true});
  }
  let photoIndex = 0, photoVersion = 0;
  async function stepPhoto(step) {
    photoIndex = (photoIndex + step + photos.length) % photos.length;
    const pos = photoIndex, version = ++photoVersion;
    const [file, alt] = photos[pos];
    const image = new Image();
    image.alt = alt;
    image.src = 'assets/reference-media/'+file+'.jpg';
    try { await image.decode(); } catch { if (!image.naturalWidth) return; }
    if (version !== photoVersion) return;
    const prev = background.lastElementChild;
    background.replaceChildren(prev,image);
    photoCanvas.hidden = true;
    document.getElementById('photo-counter').textContent = String(pos+1).padStart(2,'0')+' / 06';
    window.RCSweep?.play(photoGlass);
    if (motionOn() && image.animate) {
      const animation = image.animate([{opacity:0,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:510,easing:'cubic-bezier(.2,.7,.2,1)'});
      const finish = () => { prev.remove(); schedulePhotoGlass(); };
      animation.finished.then(finish,finish);
    } else {
      prev.remove();
      schedulePhotoGlass();
    }
  }
  document.getElementById('photo-prev').addEventListener('click',() => stepPhoto(-1));
  document.getElementById('photo-next').addEventListener('click',() => stepPhoto(1));

  function motionOn() { return !paused && !media.matches; }
  function syncFrame(frame) {
    const active = current?.file === frame.dataset.file && !document.hidden;
    frame.contentWindow?.postMessage({type:'rc-studio-state',active,motion:motionOn(),id:active ? current.id : null},origin);
  }
  function syncMotion() {
    const on = motionOn();
    root.dataset.studioMotion = on ? 'on' : 'off';
    const btn = document.getElementById('motion-toggle');
    btn.setAttribute('aria-pressed',String(on));
    btn.querySelector('[data-icon]').innerHTML = icon(on ? 'activity' : 'pause');
    document.getElementById('motion-label').textContent = media.matches ? '系统减少动效' : on ? '动效开启' : '动效关闭';
    btn.disabled = media.matches;
    btn.title = media.matches ? '跟随系统减少动效设置' : on ? '关闭展示动效' : '打开展示动效';
    if (!on) document.getAnimations?.().forEach(a => {try { a.finish(); } catch { a.cancel(); }});
    frames.forEach(syncFrame);
    syncPhotoGlass();
    window.dispatchEvent(new Event('studio:motion'));
  }
  document.getElementById('motion-toggle').addEventListener('click',() => {
    paused = !paused;
    try { localStorage.setItem('rc-studio-paused',String(paused)); } catch {}
    syncMotion();
  });
  function syncTheme() {
    root.dataset.theme = theme;
    const btn = document.getElementById('shell-theme');
    btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    btn.title = btn.ariaLabel = theme === 'dark' ? '展厅切换为浅色' : '展厅切换为深色';
  }
  document.getElementById('shell-theme').addEventListener('click',() => {
    theme = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('rc-studio-theme',theme); } catch {}
    syncTheme();
  });
  media.addEventListener('change',syncMotion);
  document.addEventListener('visibilitychange',() => {
    frames.forEach(syncFrame);
    syncPhotoGlass();
  });
  function ensureFrame(scene, panel) {
    if (frames.has(scene.file)) return;
    const url = new URL('assets/'+scene.file,location.href);
    const initialParams = new URLSearchParams(location.search);
    if (!hasMounted) for (const key of ['theme','collection','conversation','view']) {
      if (initialParams.has(key)) url.searchParams.set(key,initialParams.get(key));
    }
    if (release) url.searchParams.set('v',release);
    url.searchParams.set('studio','1');
    url.searchParams.set('scene',scene.id);
    url.searchParams.set('motion',motionOn() ? 'on' : 'off');
    const frame = document.createElement('iframe');
    frame.className = 'scene-frame';
    frame.dataset.file = scene.file;
    frame.title = scene.label;
    frame.src = url.href;
    frame.addEventListener('load',() => syncFrame(frame));
    frames.set(scene.file,frame);
    panel.append(frame);
  }
  function route(focusPanel = false) {
    const next = byId.get(location.hash.slice(1)) || byId.get('overview');
    if (current === next) return;
    const previous = current;
    current = next;
    transition?.cancel();
    const panel = document.getElementById(panelId(next));
    const oldPanel = previous && document.getElementById(panelId(previous));
    const focusWasInside = oldPanel?.contains(document.activeElement);
    if (oldPanel && oldPanel !== panel) oldPanel.hidden = true;
    panel.hidden = false;
    if (next.file) {
      ensureFrame(next,panel);
      frames.get(next.file).title = next.label;
    }
    panel.setAttribute('aria-labelledby','tab-'+next.id);
    for (const scene of scenes) {
      const tab = document.getElementById('tab-'+scene.id);
      tab.setAttribute('aria-selected',String(scene === next));
      tab.tabIndex = scene === next ? 0 : -1;
    }
    const activeTab = document.getElementById('tab-'+next.id);
    activeTab.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    markTab();
    document.getElementById('current-label').textContent = next.label;
    document.title = next.label+' · RC UI Studio';
    frames.forEach(syncFrame);
    if (motionOn() && panel.animate) {
      const direction = !previous || scenes.indexOf(next) >= scenes.indexOf(previous) ? 1 : -1;
      transition = panel.animate([{opacity:.48,transform:'translateX('+direction*10+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:290,easing:'cubic-bezier(.18,.8,.22,1)'});
    }
    if (focusPanel || focusWasInside) activeTab.focus({preventScroll:true});
    hasMounted = true;
    syncPhotoGlass();
    window.dispatchEvent(new CustomEvent('studio:scene',{detail:{id:next.id}}));
  }
  function go(id,focusPanel = false) {
    if (!byId.has(id)) return;
    if (location.hash !== '#'+id) location.hash = id;
    route(focusPanel);
  }
  document.addEventListener('click',e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a || !byId.has(a.hash.slice(1))) return;
    e.preventDefault();
    go(a.hash.slice(1),!nav.contains(a));
  });
  document.querySelector('.skip').addEventListener('click',event => {
    event.preventDefault();
    const active = document.getElementById(panelId(current));
    (active.querySelector('iframe') || active).focus({preventScroll:true});
  });
  nav.addEventListener('keydown',e => {
    const tab = e.target.closest('[role=tab]');
    if (!tab) return;
    const i = scenes.findIndex(scene => tab.id === 'tab-'+scene.id);
    const vertical = !mobile.matches;
    const increment = e.key === (vertical?'ArrowDown':'ArrowRight') ? 1 : e.key === (vertical?'ArrowUp':'ArrowLeft') ? -1 : 0;
    let next;
    if (increment) next = scenes[(i+increment+scenes.length)%scenes.length];
    else if (e.key === 'Home' || e.key === 'End') next = e.key === 'Home' ? scenes[0] : scenes.at(-1);
    else if (e.key === ' ') next = scenes[i];
    if (!next) return;
    e.preventDefault();
    go(next.id);
    document.getElementById('tab-'+next.id).focus({preventScroll:true});
  });
  window.addEventListener('message',e => {
    if (e.origin !== location.origin) return;
    const frame = [...frames.values()].find(item => item.contentWindow === e.source);
    if (!frame) return;
    if (e.data?.type === 'rc-studio-ready') syncFrame(frame);
    if (e.data?.type === 'rc-studio-route' && frame.dataset.file === current.file && byId.has(e.data.id)) go(e.data.id,true);
  });
  window.addEventListener('hashchange',() => route());
  const railToggle = document.getElementById('rail-toggle');
  railToggle.addEventListener('click',() => {
    const compact = root.dataset.compact !== 'true';
    root.dataset.compact = String(compact);
    railToggle.setAttribute('aria-expanded',String(!compact));
    railToggle.title = railToggle.ariaLabel = compact ? '展开侧栏' : '收起侧栏';
    markTab();
  });
  new ResizeObserver(markTab).observe(nav);
  mobile.addEventListener('change',markTab);
  drawIndex();
  syncTheme();
  syncMotion();
  route();
})();

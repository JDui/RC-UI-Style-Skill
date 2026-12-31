(() => {
  'use strict';
  const { scenes, byId } = window.RCStudioRoutes;
  const root = document.documentElement;
  const nav = document.getElementById('studio-tabs');
  const index = document.getElementById('scene-index');
  const filters = document.getElementById('filters');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width:760px), (max-height:520px)');
  const slim = matchMedia('(max-width:1099px)');
  const viewport = document.getElementById('viewport');
  const picker = document.getElementById('scene-picker');
  const trigger = document.getElementById('scene-toggle');
  const rail = document.querySelector('.rail');
  const railToggle = document.getElementById('rail-toggle');
  const loading = document.getElementById('scene-loading');
  const origin = location.origin === 'null' ? '*' : location.origin;
  const release = new URL(document.currentScript.src).searchParams.get('v');
  const frames = new Map();
  let current = null;
  let shown = null;
  let arrival = null;
  let transition = null;
  let markerMotion = null;
  let compact = false;
  let hasMounted = false;
  let filter = 'all';
  let paused = false;
  let theme = 'light';
  let pattern = true;
  try {
    pattern = localStorage.getItem('rc-print') !== 'off';
    paused = localStorage.getItem('rc-studio-paused') === 'true';
    theme = localStorage.getItem('rc-studio-theme') || theme;
  } catch { /* The showcase also works without browser storage. */ }
  const queryTheme = new URLSearchParams(location.search).get('theme');
  if (['light', 'dark'].includes(queryTheme)) theme = queryTheme;

  const paths = {
    links:'M2 5h6v5H2z M16 14h6v5h-6z M8 7.5h2q2 0 2 2v5q0 2 2 2h2',
    tree:'M9 3h6v5H9z M12 8v4 M5 16v-4h14v4 M2 16h6v5H2z M16 16h6v5h-6z',
    stats:'M4 4v16h17 M8 16v-4 M13 16V6 M18 16V9',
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
    down:'m6 9 6 6 6-6',close:'m6 6 12 12 M18 6 6 18',
    print:'M3 4h8v8H3zM14 11l4-7 4 7zM11 18a4 4 0 1 1-8 0 4 4 0 1 1 8 0M15 14l6 6m-6-2 3 3m0-7 3 3',
    swap:'M3 8h17l-4-4 M21 16H4l4 4',screen:'M3 4h18v13H3z M12 17v3 M8 20h8',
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
        viewport.append(panel);
      }
    }
    nav.append(wrap);
  }
  const marker = document.createElement('div');
  marker.className = 'nav-indicator';
  marker.setAttribute('aria-hidden','true');
  nav.prepend(marker);
  function markTab(animate = false) {
    const active = document.getElementById('tab-'+current?.id);
    if (!active?.clientWidth) return;
    const from = marker.getBoundingClientRect();
    const bounds = active.getBoundingClientRect();
    const x = active.offsetLeft;
    const y = active.offsetTop;
    markerMotion?.cancel();
    marker.style.transform = 'translate('+x+'px,'+y+'px)';
    marker.style.width = active.offsetWidth+'px';
    marker.style.height = active.offsetHeight+'px';
    if (animate && motionOn() && from.width && !mobile.matches && marker.animate) {
      markerMotion = marker.animate([
        {transform:'translate('+(x+from.left-bounds.left)+'px,'+(y+from.top-bounds.top)+'px)'},
        {transform:marker.style.transform}
      ],{duration:245,easing:'cubic-bezier(.2,.85,.22,1)'});
    }
    nav.classList.add('has-indicator');
  }

  const art = {
    composer:'<svg viewBox="0 0 200 100" height="88%"><path d="M30 22H60Q70 22 70 34V61Q70 71 81 71H163M30 76H43Q52 76 52 62V50Q52 44 60 44H163" stroke="#b86a45" stroke-width="2" fill="none"/><g fill="#2b6368"><rect x="6" y="11" width="37" height="22" rx="6"/><rect x="6" y="65" width="37" height="22" rx="6"/><rect x="145" y="32" width="48" height="50" rx="7"/></g></svg>',
    clist:'<svg viewBox="0 0 200 100" height="92%"><path d="M100 24V45H32V64M100 45H168V64M100 45V64" fill="none" stroke="#64867a" stroke-width="2"/><g fill="#fcfffb" stroke="#8ca199"><rect x="9" y="62" width="46" height="24" rx="6"/><rect x="77" y="62" width="46" height="24" rx="6"/><rect x="145" y="62" width="46" height="24" rx="6"/></g><rect x="73" y="9" width="54" height="24" rx="7" fill="#246e5a"/></svg>',
    analytics:'<svg viewBox="0 0 200 100" height="92%"><path stroke="#8eafbb" stroke-width="13" d="M24 83V59 M49 83V43 M74 83V54 M99 83V28 M124 83V37 M149 83V22 M174 83V35"/><path d="M15 64 Q43 18 70 39 T119 33 T182 11" stroke="#be5532" stroke-width="3" fill="none"/></svg>',
    gallery:'',
    viewport3d:`<svg class="facet" viewBox="0 0 80 80" aria-hidden="true">
      <path fill="#acd5c9" d="M9 28 30 6 61 14 72 40 51 71 21 63Z"/>
      <path fill="#dbefe6" d="M9 28 30 6 38 33Z"/>
      <path fill="#84bcad" d="M30 6 61 14 38 33Z"/>
      <path fill="#599289" d="M61 14 72 40 38 33Z"/>
      <path fill="#316665" d="M72 40 51 71 38 33Z"/>
      <path fill="#447a71" d="M51 71 21 63 38 33Z"/>
      <path fill="none" stroke="#d5fff2" stroke-width=".8" d="M9 28 30 6 61 14 72 40 51 71 21 63Z M9 28 38 33 72 40 M30 6 51 71 M21 63 38 33 61 14"/>
    </svg>`,
    agentlink:'<svg width="100" height="64" viewBox="0 0 100 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M12 32h10m8-12v24m10-34v44m10-30v16m10-24v32m10-20v8m8-4h10"/></svg>',
    chat:'<span class="chat-mini"><i></i><i></i><i></i></span>',
    assets:'<span class="swatches"><i></i><i></i><i></i></span>',
    components:'<span class="knobs"><i></i><i></i><i></i><i></i></span>',settings:'<span class="sample-switch"></span>',
    effects:'<span class="ring-sample"></span>',typography:'<span class="glyph">Aa</span>',
    'font-comparison':'<span class="glyph">永</span>',
  };
  const order = ['gallery','viewport3d','chat','agentlink','assets','clist','analytics','composer','tasks','files','editor','settings','effects','components','typography','font-comparison'];
  function drawIndex(animate = false) {
    const matches = order.map(id => byId.get(id)).filter(scene => filter === 'all' || scene.group === filter);
    const cards = new Map(Array.from(index.children, card => [card.hash.slice(1), card]));
    const before = new Map();
    for (const card of cards.values()) {
      if (!card.hidden) before.set(card,card.getBoundingClientRect());
      card.getAnimations().forEach(a => a.cancel());
      card.hidden = !matches.some(scene => '#' + scene.id === card.hash);
    }
    matches.forEach((scene,i) => {
      if (cards.has(scene.id)) return;
      const card = document.createElement('a');
      card.className = 'scene-card';
      card.href = '#'+scene.id;
      const illustration = art[scene.id] ?? '<span class="mini-sheet"><i></i><i></i><i></i></span>';
      card.title = scene.label;
      card.innerHTML = '<div class="card-art art-'+scene.id+'" aria-hidden="true">'+illustration+'</div><div class="card-caption"><strong>'+scene.label+'</strong>'+icon('enter')+'</div>';
      if (!['gallery','effects'].includes(scene.id)) {
        card.firstElementChild.dataset.rcTone = scene.id === 'viewport3d' ? 'dark' : 'light';
      }
      index.append(card);
    });
    if (animate && motionOn()) {
      const scale = viewport.getBoundingClientRect().width / viewport.offsetWidth;
      const moves = matches.map(scene => {
        const card = cards.get(scene.id);
        return {card, old:before.get(card), now:card.getBoundingClientRect()};
      });
      moves.forEach(({card,old,now},i) => {
        const x = old ? (old.left - now.left) / scale : 0;
        const y = old ? (old.top - now.top) / scale : 8;
        if (!x && !y) return;
        card.animate?.([{opacity:old ? 1 : 0,translate:x+'px '+y+'px'},{opacity:1,translate:'0 0'}],
          {duration:260,easing:'cubic-bezier(.2,.82,.22,1)',delay:old ? 0 : Math.min(i,5)*16,fill:'backwards'});
      });
    }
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
    ['01-mountain','晴窗边身穿白色绒衣微笑的爱蜜莉雅 Cosplayer'],
    ['02-coast','海风中回眸的爱蜜莉雅'],
    ['03-forest','林光中穿深灰毛衣托腮的爱蜜莉雅'],
    ['04-architecture','浅紫背景中手持白百合的爱蜜莉雅'],
    ['05-desert','落日余晖中身穿黑色蕾丝裙的爱蜜莉雅'],
    ['06-lake','月色下仰望夜空的爱蜜莉雅'],
  ];
  const background = document.getElementById('photo-background');
  const photoGlass = document.getElementById('overview-photo-glass');
  const photoFeature = photoGlass.closest('[data-rc-sweep-root]');
  const photoCanvas = photoGlass.querySelector('.photo-glass-image');
  const photoLens = window.RCPhotoGlass?.create(photoCanvas);
  const reflection = photoLens && window.RCSpectrum?.mount(photoGlass);
  const forcedColors = matchMedia('(forced-colors: active)');
  let photoVisible = !('IntersectionObserver' in window);
  let paintRequest = 0;

  function paintPhotoGlass() {
    paintRequest = 0;
    const img = background.lastElementChild;
    // The photo lens paints an opaque local crop, independent of backdrop filtering.
    const visible = photoLens && current?.id === 'overview' && photoVisible && !document.hidden &&
      !forcedColors.matches && img?.naturalWidth;
    if (!visible) {
      reflection?.stop();
      photoCanvas.hidden = true;
      return;
    }

    const painted = photoLens.draw(img, {
      fieldWidth: background.clientWidth, fieldHeight: background.clientHeight,
      left: photoGlass.offsetLeft + photoGlass.clientLeft, top: photoGlass.offsetTop + photoGlass.clientTop,
      width: photoGlass.clientWidth, height: photoGlass.clientHeight,
      frost: 3, radius: parseFloat(getComputedStyle(photoGlass).borderTopLeftRadius)
    });
    photoCanvas.hidden = !painted;
    if (painted && motionOn()) reflection?.source(photoLens.sample(),.4);
    else reflection?.stop();
  }
  function schedulePhotoGlass() {
    if (!paintRequest) paintRequest = requestAnimationFrame(paintPhotoGlass);
  }
  forcedColors.addEventListener('change', schedulePhotoGlass);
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
  async function stepPhoto(step, event) {
    if (motionOn()) window.RCSweep?.switchFrom(photoGlass, event);
    photoIndex = (photoIndex + step + photos.length) % photos.length;
    const pos = photoIndex, version = ++photoVersion;
    const [file, alt] = photos[pos];
    const image = new Image();
    image.alt = alt;
    image.src = 'assets/reference-media/'+file+'.jpg';
    try { await image.decode(); } catch { if (!image.naturalWidth) return; }
    if (version !== photoVersion) return;
    // Fade the two sampled crops with their photos. Never expose the underlying
    // backdrop blur or a blank canvas between decodes, including rapid reversals.
    const prev = background.lastElementChild;
    const old = motionOn() && image.animate && !photoCanvas.hidden ? window.RCPhotoGlass.snapshot(photoCanvas) : null;
    background.append(image);
    paintPhotoGlass();
    document.getElementById('photo-counter').textContent = String(pos+1).padStart(2,'0')+' / 06';
    if (motionOn() && image.animate) {
      const timing = {duration:360,easing:'cubic-bezier(.2,.7,.2,1)'};
      const fade = image.animate([{opacity:0},{opacity:1}],timing);
      if (old) photoCanvas.animate([{opacity:0},{opacity:1}],timing);
      const finish = () => { prev.remove(); old?.remove(); };
      fade.finished.then(finish,finish);
    } else prev.remove();
  }
  document.getElementById('photo-prev').addEventListener('click',event => stepPhoto(-1, event));
  document.getElementById('photo-next').addEventListener('click',event => stepPhoto(1, event));

  function motionOn() { return !paused && !media.matches; }
  function syncFrame(frame) {
    const active = current?.file === frame.dataset.file && !document.hidden;
    frame.contentWindow?.postMessage({type:'rc-studio-state',active,motion:motionOn(),pattern,id:active ? current.id : null},origin);
  }
  function syncMotion() {
    const on = motionOn();
    root.dataset.studioMotion = on ? 'on' : 'off';
    const btn = document.getElementById('motion-toggle');
    btn.setAttribute('aria-pressed',String(on));
    btn.querySelector('[data-icon]').innerHTML = icon(on ? 'activity' : 'pause');
    document.getElementById('motion-label').textContent = media.matches ? '系统减少动效' : on ? '动效开启' : '动效关闭';
    btn.disabled = media.matches;
    btn.setAttribute('aria-label', document.getElementById('motion-label').textContent);
    btn.title = media.matches ? '跟随系统减少动效设置' : on ? '关闭展示动效' : '打开展示动效';
    if (!on) transition?.finish();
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
  const printButton = document.getElementById('pattern-toggle');
  function syncPattern() {
    root.dataset.print = pattern ? 'on' : 'off';
    printButton.setAttribute('aria-pressed',String(pattern));
    printButton.title = pattern ? '关闭背景纹样' : '开启背景纹样';
    frames.forEach(syncFrame);
  }
  printButton.addEventListener('click', () => {
    pattern = !pattern;
    try { localStorage.setItem('rc-print',pattern ? 'on' : 'off'); } catch {}
    syncPattern();
  });
  syncPattern();
  function syncTheme() {
    root.dataset.theme = theme;
    const btn = document.getElementById('shell-theme');
    btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    btn.dataset.rcCaption = btn.title = btn.ariaLabel = theme === 'dark' ? '展厅切换为浅色' : '展厅切换为深色';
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
    if (!pattern) url.searchParams.set('print','off');
    url.searchParams.set('motion',motionOn() ? 'on' : 'off');
    const frame = document.createElement('iframe');
    frame.className = 'scene-frame';
    frame.dataset.file = scene.file;
    frame.title = scene.label;
    frame.src = url.href;
    frame.addEventListener('load',() => {
      if (origin === '*' || frame.contentDocument?.documentElement.hasAttribute('data-studio')) ready(frame);
    });
    frames.set(scene.file,frame);
    panel.append(frame);
  }
  function ready(frame) {
    if (frames.get(frame.dataset.file) !== frame || frame.dataset.ready) return;
    frame.dataset.ready = 'true';
    syncFrame(frame);
    if (current.file === frame.dataset.file && arrival) {
      const commit = arrival;
      requestAnimationFrame(() => { if (arrival === commit) commit(); });
    }
  }

  // Reserve only the scrollbar of the active scene. Overlay scrollbars cost no space.
  const sceneResize = new ResizeObserver(([{target}]) => {
    const width = target === shown ? target.offsetWidth : shown.clientWidth;
    const inset = Math.max(0, width - target.clientWidth) + 'px';
    if (root.style.getPropertyValue('--scene-scrollbar') !== inset) {
      root.style.setProperty('--scene-scrollbar', inset);
    }
  });

  const curtain = document.createElement('div');
  curtain.className = 'scene-curtain rc-effects';
  curtain.setAttribute('aria-hidden','true');
  curtain.hidden = true;
  const wave = document.createElement('div');
  wave.id = 'scene-wave';
  wave.dataset.rcSweep = '';
  wave.dataset.rcManaged = '';
  wave.dataset.rcOpaqueSweep = '';
  curtain.append(wave);
  viewport.append(curtain);

  function coverScene(event, tab, from) {
    if (!motionOn() || document.hidden || !window.RCSweep) return;
    const rect = tab.getBoundingClientRect();
    const edge = viewport.getBoundingClientRect();
    const point = event?.detail ? event : {detail:1, clientX:edge.left,
      clientY:rect.height ? rect.top + rect.height / 2 : edge.top + edge.height / 2};
    // Keep the real page substrate, never the page content or wave texture.
    if (!from) {
      const doc = shown.querySelector('iframe')?.contentDocument;
      const base = doc?.body || shown;
      const style = getComputedStyle(base);
      const background = style.backgroundColor === 'rgba(0, 0, 0, 0)'
        ? getComputedStyle(viewport).backgroundColor : style.backgroundColor;
      curtain.style.backgroundColor = background;
      curtain.style.backgroundImage = style.backgroundImage;
      curtain.style.backgroundSize = style.backgroundSize;
      curtain.style.backgroundPosition = style.backgroundPosition;
      curtain.style.backgroundRepeat = style.backgroundRepeat;
    }
    curtain.hidden = false;
    void curtain.offsetWidth;
    if (!window.RCSweep.switchFrom(wave, point)) {
      curtain.hidden = true;
      return;
    }
    const start = performance.now();
    let exit, timeout, raf, cancelled = false;
    const state = transition = {finish, ready};
    const intro = curtain.animate([{opacity:from}, {opacity:1}],
      {duration:Math.round(135*(1-from)), easing:'cubic-bezier(.3,0,.45,1)', fill:'both'});
    function finish() {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(timeout);
      cancelAnimationFrame(raf);
      intro.cancel();
      exit?.cancel();
      curtain.hidden = true;
      window.RCSweep.clear(wave);
      transition = null;
      state.resume?.();
    }
    state.cover = callback => {
      state.resume = () => { state.resume = null; callback(); };
      intro.finished.then(() => {
        if (cancelled) return;
        raf = requestAnimationFrame(() => {
          raf = requestAnimationFrame(() => state.resume?.());
        });
      }, () => {});
    };
    function reveal() {
      if (cancelled || exit) return;
      clearTimeout(timeout);
      cancelAnimationFrame(raf);
      exit = curtain.animate([{opacity:1}, {opacity:1, offset:.25,
        easing:'cubic-bezier(.3333,0,.6667,.3333)'}, {opacity:0}],
        {duration:Math.max(150,390 - (performance.now() - start)), fill:'both'});
      exit.finished.then(finish, finish);
    }
    function ready(panel) {
      const frame = panel.querySelector('iframe');
      const doc = frame?.contentDocument;
      const scope = doc || panel;
      const sources = new Map();
      let stable = 0;
      timeout = setTimeout(() => {
        if (cancelled) return;
        loading.textContent = '场景未响应，请重新打开';
        loading.hidden = false;
        const retry = document.createElement('button');
        retry.textContent = '重试';
        retry.onclick = () => location.reload();
        loading.append(retry);
      },10000);
      function check() {
        if (cancelled || exit) return;
        const bounds = doc ? {top:0,left:0,right:doc.documentElement.clientWidth,
          bottom:doc.documentElement.clientHeight} : panel.getBoundingClientRect();
        let waiting = [...scope.querySelectorAll('[aria-busy="true"]')].some(el => {
          const r = el.getBoundingClientRect();
          return r.width && r.height && r.right > bounds.left && r.left < bounds.right &&
            r.bottom > bounds.top && r.top < bounds.bottom;
        });
        const visible = new Set();
        for (const img of scope.querySelectorAll('img')) {
          const r = img.getBoundingClientRect();
          if (!r.width || !r.height || r.right <= bounds.left || r.bottom <= bounds.top ||
              r.top >= bounds.bottom || r.left >= bounds.right) continue;
          visible.add(img);
          const key = [img.currentSrc, img.src, img.srcset].join('|');
          let entry = sources.get(img);
          if (entry?.key !== key) {
            entry = {key, done:false};
            sources.set(img,entry);
            const settled = () => { entry.done = true; };
            img.decode().then(settled,settled);
          }
          if (!entry.done) waiting = true;
        }
        for (const img of sources.keys()) if (!visible.has(img)) sources.delete(img);
        stable = waiting ? 0 : stable + 1;
        if (stable >= 2) reveal();
        else raf = requestAnimationFrame(check);
      }
      // The decode budget starts only after the target has applied its route.
      function mounted() {
        if (cancelled) return;
        if (doc?.documentElement.hasAttribute("data-studio") && doc.documentElement.dataset.studioRoute !== current.id) {
          raf = requestAnimationFrame(mounted);
          return;
        }
        clearTimeout(timeout);
        loading.hidden = true;
        timeout = setTimeout(reveal,8000);
        raf = requestAnimationFrame(() => { raf = requestAnimationFrame(check); });
      }
      mounted();
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) transition?.finish(); });

  function present(panel) {
    const previous = shown;
    delete panel.dataset.pending;
    panel.inert = false;
    panel.hidden = false;
    shown = panel;
    if (previous !== panel) {
      if (previous) previous.hidden = true;
      sceneResize.disconnect();
      const sceneRoot = panel.querySelector('iframe')?.contentDocument?.documentElement;
      sceneResize.observe(sceneRoot || panel);
    }
    transition?.ready(panel);
  }

  let slow, timeout, revision = 0;
  function route(focusPanel = false, event) {
    const next = byId.get(location.hash.slice(1)) || byId.get('overview');
    if (current === next) return;
    const request = ++revision;
    const previous = current;
    const from = transition ? Number(getComputedStyle(curtain).opacity) : 0;
    arrival = null;
    transition?.finish();
    current = next;
    clearTimeout(slow);
    clearTimeout(timeout);
    loading.hidden = true;
    const panel = document.getElementById(panelId(next));
    const oldPanel = previous && document.getElementById(panelId(previous));
    const focusWasInside = oldPanel?.contains(document.activeElement);
    panel.setAttribute('aria-labelledby','tab-'+next.id);
    for (const scene of scenes) {
      const tab = document.getElementById('tab-'+scene.id);
      tab.setAttribute('aria-selected',String(scene === next));
      tab.tabIndex = scene === next ? 0 : -1;
    }
    const activeTab = document.getElementById('tab-'+next.id);
    if (shown) coverScene(event, activeTab, from);
    if (activeTab.clientWidth) activeTab.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    markTab(!!previous);
    const heading = document.getElementById('current-label');
    heading.textContent = heading.title = trigger.title = next.label;
    document.getElementById('scene-label').textContent = next.label;
    trigger.setAttribute('aria-label','切换场景，当前为' + next.label);
    document.title = next.label+' · RC UI Studio';
    if (focusPanel || focusWasInside || nav.contains(document.activeElement)) {
      (mobile.matches && !picker.open ? trigger : activeTab).focus({preventScroll:true});
    }
    const apply = () => {
      if (request !== revision) return;
      for (const other of viewport.children) {
        if (other !== panel && other !== curtain) {
          other.inert = true;
          if (other !== shown) other.hidden = true;
        }
      }
      if (next.file) {
        ensureFrame(next,panel);
        frames.get(next.file).title = next.label;
      }
      frames.forEach(syncFrame);
      hasMounted = true;
      const commit = () => {
        arrival = null;
        clearTimeout(slow);
        clearTimeout(timeout);
        loading.hidden = true;
        present(panel);
        syncPhotoGlass();
      };
      if (!next.file || frames.get(next.file).dataset.ready) commit();
      else {
        panel.inert = true;
        panel.dataset.pending = '';
        panel.hidden = false;
        arrival = commit;
        slow = setTimeout(() => {
          loading.textContent = '正在打开' + next.label;
          loading.hidden = false;
        },240);
        timeout = setTimeout(() => {
          loading.textContent = next.label + '加载较慢';
          const retry = document.createElement('button');
          retry.textContent = '重试';
          retry.onclick = () => {
            const frame = frames.get(next.file);
            frame.remove();
            frames.delete(next.file);
            current = null;
            route(true);
          };
          loading.append(retry);
        },10000);
      }
      syncPhotoGlass();
      window.dispatchEvent(new CustomEvent('studio:scene',{detail:{id:next.id}}));
    };
    if (transition) transition.cover(apply);
    else apply();
  }
  function go(id,focusPanel = false,event) {
    if (!byId.has(id)) return;
    if (location.hash !== '#'+id) location.hash = id;
    route(focusPanel,event);
  }
  document.addEventListener('click',e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a || !byId.has(a.hash.slice(1))) return;
    e.preventDefault();
    go(a.hash.slice(1),!nav.contains(a),e);
    if (picker.open && nav.contains(a)) picker.close();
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
    const increment = e.key === 'ArrowDown' || (picker.open && e.key === 'ArrowRight') ? 1
      : e.key === 'ArrowUp' || (picker.open && e.key === 'ArrowLeft') ? -1 : 0;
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
    if (e.data?.type === 'rc-studio-ready') ready(frame);
    if (e.data?.type === 'rc-studio-route' && frame.dataset.file === current.file && byId.has(e.data.id)) go(e.data.id,true);
  });
  window.addEventListener('hashchange',() => route());
  function dock() {
    const inside = nav.contains(document.activeElement);
    const small = mobile.matches;
    const icons = compact || slim.matches;
    if (!small && picker.open) picker.close();
    const host = small ? picker : rail;
    if (nav.parentElement !== host) host.append(nav);
    root.dataset.compact = String(icons);
    railToggle.setAttribute('aria-expanded',String(!icons));
    railToggle.title = railToggle.ariaLabel = icons ? '展开侧栏' : '收起侧栏';
    const active = nav.querySelector('[aria-selected=true]');
    if (inside) (small ? trigger : active)?.focus({preventScroll:true});
    active?.scrollIntoView({block:'nearest'});
    markTab();
  }
  railToggle.addEventListener('click',() => {
    compact = !compact;
    dock();
  });
  trigger.addEventListener('click',() => {
    picker.showModal();
    const active = nav.querySelector('[aria-selected=true]');
    active.focus({preventScroll:true});
    active.scrollIntoView({block:'nearest'});
    markTab();
  });
  const resize = new ResizeObserver(() => {
    // A short touch rail can scroll. Keep the active destination in view when
    // the available height changes, without overriding manual scrolling.
    if (nav.parentElement === rail) {
      // Classic scrollbars reserve width inside the list. Keep the brand on the same axis.
      rail.style.setProperty('--rail-scrollbar', (nav.offsetWidth - nav.clientWidth) + 'px');
      if (nav.scrollHeight > nav.clientHeight) {
        nav.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest',behavior:'instant'});
      }
    }
    markTab();
  });
  resize.observe(nav);
  for (const group of nav.querySelectorAll('.tab-group')) resize.observe(group);
  for (const query of [mobile,slim]) query.addEventListener('change', dock);
  dock();
  drawIndex();
  syncTheme();
  syncMotion();
  window.RCBar.mount(document.querySelector('.chrome'),'更多展厅操作');
  route();
})();

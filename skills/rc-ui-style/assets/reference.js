(() => {
  'use strict';

  const app = document.body;
  const $ = (selector) => document.querySelector(selector);
  const embedded = document.documentElement.hasAttribute('data-studio');
  const settingsKey = 'rc-ui-reference-settings-v1';
  const defaultSettings = Object.freeze({ theme: 'system', density: 'comfortable', multiCover: true, reduceMotion: false, reduceTransparency: false });
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const photos = [
    { id: 'mountain', name: '爱蜜莉雅 · 晴窗.jpg', src: 'reference-media/01-mountain.jpg', alt: '晴窗边身穿白色绒衣微笑的爱蜜莉雅 Cosplayer' },
    { id: 'coast', name: '爱蜜莉雅 · 海风.jpg', src: 'reference-media/02-coast.jpg', alt: '海风中回眸的爱蜜莉雅' },
    { id: 'forest', name: '爱蜜莉雅 · 林光.jpg', src: 'reference-media/03-forest.jpg', alt: '林光中穿深灰毛衣托腮的爱蜜莉雅' },
    { id: 'architecture', name: '爱蜜莉雅 · 白百合.jpg', src: 'reference-media/04-architecture.jpg', alt: '浅紫背景中手持白百合的爱蜜莉雅' },
    { id: 'desert', name: '爱蜜莉雅 · 暮金.jpg', src: 'reference-media/05-desert.jpg', alt: '落日余晖中身穿黑色蕾丝裙的爱蜜莉雅' },
    { id: 'lake', name: '爱蜜莉雅 · 月色.jpg', src: 'reference-media/06-lake.jpg', alt: '月色下仰望夜空的爱蜜莉雅' }
  ];
  const favorites = new Set();
  const selected = new Set();
  const dimensions = new Map();
  const params = new URLSearchParams(window.location.search);
  let savedSettings = readSettings();
  let draftSettings = { ...savedSettings };
  if (['light', 'dark', 'system'].includes(params.get('theme'))) draftSettings.theme = params.get('theme');
  let scene = params.get('scene') === 'settings' ? 'settings' : 'gallery';
  let collection = params.get('collection') === 'favorites' ? 'favorites' : 'all';
  let selectionMode = false;
  let activePhotoId = null;
  let detailPhotoIds = [];
  let originPhotoId = null;
  const sceneContexts = { gallery: null, settings: null };
  let toastTimer;
  let searchComposition = false;
  // Scene contexts own restoration so the browser cannot reapply stale pixel offsets.
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

  function readSettings() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(settingsKey));
      if (!parsed || typeof parsed !== 'object') return { ...defaultSettings };
      return {
        theme: ['light', 'dark', 'system'].includes(parsed.theme) ? parsed.theme : defaultSettings.theme,
        density: ['comfortable', 'compact'].includes(parsed.density) ? parsed.density : defaultSettings.density,
        multiCover: parsed.multiCover !== false,
        reduceMotion: parsed.reduceMotion === true,
        reduceTransparency: parsed.reduceTransparency === true
      };
    } catch {
      return { ...defaultSettings };
    }
  }

  function icon(name, extraClass = '') {
    return `<svg class="icon ${extraClass}" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
  }

  function applySettings() {
    const theme = draftSettings.theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : draftSettings.theme;
    app.dataset.theme = theme;
    app.dataset.density = draftSettings.density;
    RCCardDelete.layout();
    app.dataset.motion = draftSettings.reduceMotion || systemMotion.matches ? 'reduced' : 'system';
    app.dataset.transparency = draftSettings.reduceTransparency ? 'reduced' : 'standard';
    const targetTheme = theme === 'dark' ? '浅色' : '深色';
    $('#theme-shortcut').setAttribute('aria-label', `切换为${targetTheme}`);
    $('#theme-shortcut').title = `切换为${targetTheme}`;
    $('#theme-shortcut').innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    document.documentElement.style.colorScheme = theme;
    syncSettingsControls();
    const previewCaption = $('#studio-preview-caption');
    if (previewCaption) {
      const density = draftSettings.density === 'compact' ? '紧凑' : '舒适';
      previewCaption.textContent = `图库预览 · ${density}`;
    }
  }

  function syncSettingsControls() {
    for (const input of document.querySelectorAll('input[name="theme"]')) input.checked = input.value === draftSettings.theme;
    $('#density-setting').value = draftSettings.density;
    $('#transparency-setting').checked = draftSettings.reduceTransparency;
    $('#cover-setting').checked = draftSettings.multiCover;
    $('#motion-setting').checked = draftSettings.reduceMotion;
    $('#cancel-settings').disabled = JSON.stringify(draftSettings) === JSON.stringify(savedSettings);
  }

  function filteredPhotos() {
    const query = $('#photo-search').value.trim().toLocaleLowerCase('zh-CN');
    let visible = photos.filter((photo) => (collection !== 'favorites' || favorites.has(photo.id)) && photo.name.toLocaleLowerCase('zh-CN').includes(query));
    if ($('#photo-sort').value === 'name') visible = [...visible].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    return visible;
  }

  function updatePhotoMetadata(image) {
    if (!image.complete || !image.naturalWidth) return;
    const id = image.closest('.photo-card').dataset.id;
    dimensions.set(id, `${image.naturalWidth} × ${image.naturalHeight}`);
    image.closest('.photo-card').querySelector('.photo-dimensions').textContent = dimensions.get(id);
  }

  function syncFavorite(button, photo) {
    const saved = favorites.has(photo.id);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', (saved ? '取消收藏 ' : '收藏 ') + photo.name);
    button.title = saved ? '取消收藏' : '添加收藏';
  }

  function groupFor(photo,visible) {
    const landscape = ['mountain','coast','forest','lake'];
    return visible.filter(item => !RCCardDelete.has(item.id) && (photo.id==='coast'
      ? ['coast','lake','mountain'].includes(item.id)
      : landscape.includes(item.id) === landscape.includes(photo.id)));
  }
  function renderGallery() {
    const currentFocus = document.activeElement;
    const focusedId = currentFocus?.closest?.('.photo-card')?.dataset.id;
    const focusedFavorite = currentFocus?.classList.contains('favorite-button');
    const visible = filteredPhotos();
    $('#all-count').textContent = String(photos.length);
    $('#favorite-count').textContent = String(favorites.size);
    $('#gallery-count').textContent = $('#photo-search').value.trim() ? `${visible.length} 张匹配照片` : `${visible.length} 张照片`;
    const animateGrid = !systemMotion.matches && app.dataset.motion!=='reduced' &&
      document.documentElement.dataset.studioMotion!=='off' && !$('#photo-dialog').open;
    const previousBoxes = new Map();
    if(animateGrid)for(const tile of $('#photo-grid').children){
      if(!RCCardDelete.has(tile.dataset.id))previousBoxes.set(tile.dataset.id,tile.getBoundingClientRect());
    }
    rcCover.close();
    $('#photo-grid').replaceChildren();
    for (const photo of visible) {
      const card = document.createElement('article');
      card.className = `photo-card${selected.has(photo.id) ? ' is-selected' : ''}`;
      card.dataset.id = photo.id;
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'photo-open';
      open.setAttribute('aria-label', `${selectionMode ? '选择' : '查看'} ${photo.name}`);
      if (selectionMode) open.setAttribute('aria-pressed', String(selected.has(photo.id)));
      const image = document.createElement('img');
      image.src = photo.src;
      image.alt = photo.alt;
      image.width = 1536;
      image.height = 1024;
      image.decoding = 'async';
      image.addEventListener('load', () => updatePhotoMetadata(image));
      image.addEventListener('error', () => {
        const error = document.createElement('span');
        error.className = 'image-error';
        error.textContent = '图片无法显示';
        open.append(error);
        card.querySelector('.photo-dimensions').textContent = '加载失败';
      }, { once: true });
      open.append(image);
      if (!selectionMode) {
        rcCover.bind(open, groupFor(photo,visible).map(item => item.src), () => draftSettings.multiCover && !selectionMode);
      }
      if (selectionMode) {
        const indicator = document.createElement('span');
        indicator.className = 'selection-check';
        indicator.setAttribute('aria-hidden', 'true');
        indicator.innerHTML = icon('check');
        open.append(indicator);
      }
      open.addEventListener('click', () => {
        if (selectionMode) {
          selected.has(photo.id) ? selected.delete(photo.id) : selected.add(photo.id);
          card.classList.toggle('is-selected', selected.has(photo.id));
          open.setAttribute('aria-pressed', String(selected.has(photo.id)));
          updateSelectionBar();
        } else openDetail(photo.id);
      });
      const caption = document.createElement('div');
      caption.className = 'photo-caption';
      const copy = document.createElement('div');
      copy.className = 'photo-caption-copy';
      const title = document.createElement('h2');
      title.textContent = photo.name;
      if (!draftSettings.multiCover) title.title = photo.name;
      const meta = document.createElement('p');
      meta.className = 'photo-dimensions';
      meta.textContent = dimensions.get(photo.id) || 'JPEG';
      copy.append(title, meta);
      const favorite = document.createElement('button');
      favorite.type = 'button';
      favorite.className = 'icon-button favorite-button';
      syncFavorite(favorite, photo);
      const star = window.RCSymbols.create('favorite');
      star.classList.add('icon');
      favorite.append(star);
      favorite.addEventListener('click', () => toggleFavorite(photo.id));
      caption.append(copy, favorite);
      card.append(open, caption);
      $('#photo-grid').append(card);
      updatePhotoMetadata(image);
      RCCardDelete.bind(card,photo,selectionMode);
    }
    const empty=$('#empty-state');
    const wasEmpty=!empty.hidden;
    empty.hidden = visible.length > 0;
    if(animateGrid && (previousBoxes.size || wasEmpty)){
      const timing={duration:190,easing:'cubic-bezier(.2,.78,.2,1)'};
      if(!visible.length && !wasEmpty)empty.animate([{opacity:.3},{opacity:1}],timing);
      for(const tile of $('#photo-grid').children){
        if(RCCardDelete.has(tile.dataset.id))continue;
        const from=previousBoxes.get(tile.dataset.id),to=tile.getBoundingClientRect();
        if(!to.width || (from && from.x===to.x && from.y===to.y))continue;
        tile.animate([from?{translate:(from.x-to.x)+'px '+(from.y-to.y)+'px'}:{opacity:.25},
          {translate:'0px 0px',opacity:1}],timing);
      }
    }
    if (visible.length === 0) {
      const searching = Boolean($('#photo-search').value.trim());
      $('#empty-title').textContent = searching ? '无匹配照片' : '暂无收藏';
      $('#empty-description').textContent = searching ? '换一个关键词，或清除搜索。' : '在照片下方添加收藏。';
      $('#clear-search').hidden = !searching;
    }
    updateSelectionBar();
    if (focusedId && !$('#photo-dialog').open) {
      const replacement = document.querySelector(`[data-id="${focusedId}"] ${focusedFavorite ? '.favorite-button' : '.photo-open'}`);
      (replacement || $('#gallery-title')).focus({ preventScroll: true });
    }
  }

  function toggleFavorite(id) {
    const adding = !favorites.has(id);
    adding ? favorites.add(id) : favorites.delete(id);
    const button = document.querySelector('[data-id="' + id + '"] .favorite-button');
    if (collection === 'favorites') renderGallery();
    else {
      $('#favorite-count').textContent = String(favorites.size);
      if (button) syncFavorite(button, photos.find(photo => photo.id === id));
    }
    const detail = activePhotoId === id && $('#photo-dialog').open;
    if (detail) updateDetailFavorite();
    window.RCSymbols.pulse(detail ? $('#detail-favorite') : button);
    announce(adding ? '已添加收藏，仅本次打开有效' : '已取消收藏');
  }

  function announce(message) {
    window.clearTimeout(toastTimer);
    $('#toast').textContent = message;
    $('#toast').hidden = false;
    toastTimer = window.setTimeout(() => { $('#toast').hidden = true; }, 2600);
  }

  function updateSelectionBar() {
    $('#selection-bar').hidden = !selectionMode;
    $('#selection-count').textContent = `已选择 ${selected.size} 张`;
    $('#favorite-selection').disabled = selected.size === 0;
    const visible = filteredPhotos().filter(photo => !RCCardDelete.has(photo.id));
    $('#select-all').disabled = visible.length === 0;
    $('#select-all').textContent = visible.length && visible.every((photo) => selected.has(photo.id)) ? '取消全选' : '全选';
    $('#selection-toggle').setAttribute('aria-pressed', String(selectionMode));
    $('#selection-toggle span').textContent = selectionMode ? '完成选择' : '选择照片';
  }

  function captureSceneContext(name) {
    const container = $(`#${name}-scene`);
    const active = document.activeElement;
    const activeRect = active?.getBoundingClientRect();
    const activeVisible = container.contains(active) && activeRect && activeRect.bottom > 0 && activeRect.top < innerHeight;
    const focusedCard = activeVisible ? active?.closest?.('.photo-card') : null;
    const anchorSelector = name === 'gallery' ? '.photo-card' : '.setting-row, .settings-footer';
    const surface = name === 'gallery' ? $('#photo-grid') : $('#settings-form');
    const anchor = (activeVisible ? active.closest(anchorSelector) : null) || (surface.getBoundingClientRect().top <= 0
      ? [...container.querySelectorAll(anchorSelector)].find((item) => item.getBoundingClientRect().bottom > 0)
      : null);
    const rect = anchor?.getBoundingClientRect();
    sceneContexts[name] = {
      scroll: window.scrollY,
      anchorSelector: anchor ? (name === 'gallery' ? `[data-id="${anchor.dataset.id}"]` : `#${anchor.id}`) : null,
      offset: rect?.top || 0,
      insetRatio: rect && rect.top < 0 ? Math.min(1, -rect.top / rect.height) : 0,
      focusId: activeVisible ? active.id : null,
      focusPhotoId: focusedCard?.dataset.id,
      focusFavorite: active?.classList.contains('favorite-button'),
      focusTheme: activeVisible && active.name === 'theme' ? active.value : null
    };
  }

  function restoreSceneContext(name, moveFocus) {
    const context = sceneContexts[name];
    const container = $(`#${name}-scene`);
    const anchor = context?.anchorSelector ? container.querySelector(context.anchorSelector) : null;
    let top = context?.scroll || 0;
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const offset = context.offset < 0 ? -context.insetRatio * rect.height : Math.min(context.offset, Math.max(0, innerHeight - 80));
      top = window.scrollY + rect.top - offset;
    }
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
    if (!moveFocus) return;
    const photoFocus = context?.focusPhotoId ? container.querySelector(`[data-id="${context.focusPhotoId}"] ${context.focusFavorite ? '.favorite-button' : '.photo-open'}`) : null;
    const controlFocus = context?.focusId ? container.querySelector(`#${context.focusId}`) : null;
    const themeFocus = context?.focusTheme ? container.querySelector(`input[name="theme"][value="${context.focusTheme}"]`) : null;
    const preferred = photoFocus || controlFocus || themeFocus;
    const anchorFocus = anchor?.querySelector('input:checked') || anchor?.querySelector('button:enabled, input:enabled, select:enabled');
    const candidate = preferred && !preferred.disabled ? preferred : anchorFocus || $(`#${name}-title`);
    const target = window.RCBar?.focusTarget(candidate) || candidate;
    target.focus({ preventScroll: true });
    const rect = target.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function setScene(nextScene, nextCollection = collection, pushHistory = true, moveFocus = true) {
    const changingScene = scene !== nextScene;
    if (changingScene) captureSceneContext(scene);
    scene = nextScene;
    collection = nextCollection;
    $('#gallery-scene').hidden = scene !== 'gallery';
    $('#settings-scene').hidden = scene !== 'settings';
    const title = scene === 'settings' ? '外观设置' : collection === 'favorites' ? '收藏' : '全部照片';
    $('#gallery-title').textContent = collection === 'favorites' ? '收藏' : '全部照片';
    $('#breadcrumb-parent').textContent = scene === 'settings' ? '设置' : '照片库';
    $('#breadcrumb-current').textContent = title;
    document.title = `${title} · RC UI 参考`;
    for (const link of document.querySelectorAll('[data-route]')) {
      const isCurrent = scene === 'settings' ? link.dataset.route === 'settings' : link.dataset.route === collection;
      isCurrent ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
    }
    if (pushHistory && embedded && changingScene) {
      window.parent.postMessage({ type: 'rc-studio-route', id: scene }, '*');
    } else if (pushHistory && !embedded) {
      const url = new URL(window.location.href);
      url.searchParams.set('scene', scene);
      url.searchParams.set('collection', collection);
      try { window.history.pushState({ scene, collection }, '', url); } catch { /* The same view remains usable where file URLs restrict history. */ }
    }
    renderGallery();
    if (changingScene) restoreSceneContext(scene, moveFocus);
    else if (moveFocus) (scene === 'settings' ? $('#settings-title') : $('#gallery-title')).focus({ preventScroll: true });
  }

  const album = $('#album'), viewer = $('#photo-dialog');
  const motion = window.galleryLayerMotion;
  const sourceCard = () => document.querySelector('[data-id="'+originPhotoId+'"] .photo-open');
  const sourceThumb = () => album.querySelector('[data-detail-key="'+activePhotoId+'"]');
  let folderOrigin, viewerOrigin, version = 0;
  function showLayer(dialog,key,origin) {
    dialog.showModal();
    motion.enter({key,element:dialog,origin});
  }
  async function closeLayer(dialog) {
    if (!dialog.open || dialog.dataset.closing) return;
    dialog.dataset.closing='true';
    const full = dialog === viewer;
    pendingPhoto=null;
    cancelSlide();
    version++;
    await motion.exit({key:full?'viewer':'detail',element:dialog,origin:full?viewerOrigin:folderOrigin});
    if (!dialog.dataset.closing) return;
    delete dialog.dataset.closing;
    dialog.close();
    const target = full ? sourceThumb() : sourceCard();
    target?.scrollIntoView({block:"nearest",inline:"nearest"});
    (target || (full ? $('#album-close') : $('#gallery-title'))).focus({preventScroll:true});
  }
  function dismissLayers(){
    pendingPhoto=null;
    cancelSlide();
    version++;
    for (const [dialog,key] of [[viewer,'viewer'],[album,'detail']]) {
      delete dialog.dataset.closing;
      motion.cancel(key);
      if (dialog.open) dialog.close();
    }
  }
  for(const dialog of [album,viewer]) {
    dialog.addEventListener('cancel',e=>{ e.preventDefault();closeLayer(dialog); });
    dialog.addEventListener('click',e=>{
      const r=dialog.getBoundingClientRect();
      if(e.target===dialog && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closeLayer(dialog);
    });
  }
  $('#album-close').onclick=()=>closeLayer(album);
  window.addEventListener('studio:visibility',e=>{if(!e.detail.active)dismissLayers();});
  function openDetail(id) {
    originPhotoId=id;
    folderOrigin=motion.capture(sourceCard(),sourceCard);
    const items=groupFor(photos.find(p=>p.id===id),filteredPhotos());
    detailPhotoIds=items.map(p=>p.id);
    $('#album-title').textContent=items.find(p=>p.id===id).name+' · '+items.length+' 张';
    const grid=$('#album-grid');
    grid.replaceChildren();
    grid.style.setProperty('--columns',items.length===4?2:Math.min(3,items.length));
    for(const photo of items){
      const button=document.createElement('button');
      button.type='button';
      button.dataset.detailKey=photo.id;
      button.setAttribute('aria-label','查看 '+photo.name);
      const img=new Image();
      img.src=photo.src;img.alt=photo.alt;
      button.append(img);
      button.onclick=()=>{
        if(album.dataset.closing||viewer.open)return;
        activePhotoId=photo.id;
        viewerOrigin=motion.capture(button,sourceThumb);
        showDetail();
        showLayer(viewer,'viewer',viewerOrigin);
        $('#close-detail').focus({preventScroll:true});
      };
      grid.append(button);
    }
    showLayer(album,'detail',folderOrigin);
    sourceThumbFor(id).focus();
  }
  function sourceThumbFor(id){return album.querySelector('[data-detail-key="'+id+'"]');}

  const zoom = $('#detail-zoom');
  const stage = $('.detail-media');
  let magnify;
  function setZoom(native,animate=false) {
    const img=$('#detail-image');
    const before=img.getBoundingClientRect();
    const oldScale=stage.classList.contains('native')?1:Math.min(before.width/img.naturalWidth,before.height/img.naturalHeight);
    magnify?.cancel();
    stage.classList.toggle('native',native);
    zoom.setAttribute('aria-pressed',String(native));
    zoom.textContent = native ? '适应' : '1:1';
    zoom.title = native ? '适应窗口' : '原始尺寸';
    zoom.setAttribute('aria-label',zoom.title);
    stage.scrollLeft = native ? (stage.scrollWidth - stage.clientWidth)/2 : 0;
    stage.scrollTop = native ? (stage.scrollHeight - stage.clientHeight)/2 : 0;
    if(animate && img.naturalWidth && !systemMotion.matches && app.dataset.motion!=='reduced' &&
        document.documentElement.dataset.studioMotion!=='off'){
      const scale=native?1:Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
      magnify=img.animate([{transform:'scale('+oldScale/scale+')'},{transform:'none'}],
        {duration:190,easing:'cubic-bezier(.2,.78,.2,1)'});
    }
  }
  zoom.onclick = $('#detail-image').onclick = () => setZoom(!stage.classList.contains('native'),true);
  $('#download-photo').title = '下载照片';
  $('#photo-dialog').addEventListener('keydown', event => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault();
      stepDetail(['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1);
    }
  });
  function showDetail() {
    setZoom(false);
    const photo = photos.find((item) => item.id === activePhotoId);
    if (!photo) return;
    $('#detail-title').textContent = photo.name;
    $('#detail-image').alt = photo.alt;
    $('#detail-image').src = photo.src;
    $('#detail-image').hidden = false;
    $('.detail-image-error').hidden = true;
    $('#detail-dimensions').textContent = dimensions.get(photo.id) || '读取中';
    $('#download-photo').href = photo.src;
    $('#download-photo').download = photo.name;
    const index = detailPhotoIds.indexOf(activePhotoId);
    $('#detail-position').textContent = `${index + 1} / ${detailPhotoIds.length}`;
    const previous = $('#previous-photo'), next = $('#next-photo');
    const focus = document.activeElement;
    previous.disabled = index <= 0;
    next.disabled = index >= detailPhotoIds.length - 1;
    if ((focus === previous || focus === next) && focus.disabled) {
      const other = focus === previous ? next : previous;
      (other.disabled ? $('#close-detail') : other).focus({ preventScroll: true });
    }
    updateDetailFavorite();
  }

  function updateDetailFavorite() {
    const isFavorite = favorites.has(activePhotoId);
    $('#detail-favorite').setAttribute('aria-pressed', String(isFavorite));
    $('#detail-favorite').title = isFavorite ? '取消收藏' : '添加收藏';

  }

  let slide, pendingPhoto;
  function cancelSlide() {
    if (!slide) return;
    slide.animations.forEach(a=>a.cancel());
    slide.frame.remove();
    slide=null;
    stage.style.overflow='';
  }
  function stepDetail(delta,swipe=false) {
    const index = detailPhotoIds.indexOf(pendingPhoto || activePhotoId);
    const id = detailPhotoIds[index + delta];
    if (!id || viewer.dataset.closing) return;
    pendingPhoto=id;
    cancelSlide();
    const token=++version;
    if(id===activePhotoId){pendingPhoto=null;return;}
    const img=new Image();
    img.src=photos.find(p=>p.id===id).src;
    const swap=async()=>{
      if(token!==version || !viewer.open)return;
      const moving=!systemMotion.matches && app.dataset.motion!=='reduced' &&
        document.documentElement.dataset.studioMotion!=='off' && app.dataset.performance!=='low';
      if(swipe && moving && img.naturalWidth){
        const distance=stage.clientHeight*Math.sign(delta);
        const options={duration:200,easing:'cubic-bezier(.22,.72,.28,1)',fill:'both'};
        const shift=y=>({transform:'translate3d(0,'+y+'px,0)'});
        img.alt='';
        img.className='swipe-frame';
        stage.style.overflow='hidden';
        stage.append(img);
        const animations=[img.animate([shift(distance),shift(0)],options),
          $('#detail-image').animate([shift(0),shift(-distance)],options)];
        slide={animations,frame:img};
        await Promise.allSettled(animations.map(a=>a.finished));
        if(token!==version || !viewer.open)return;
        cancelSlide();
      }
      if(moving && !swipe && !stage.classList.contains('native')){
        const previous=$('#detail-image').cloneNode(false);
        previous.removeAttribute('id');
        previous.className='swipe-frame outgoing-frame';
        previous.alt='';
        stage.insertBefore(previous,stage.querySelector('.outgoing-frame'));
        const fade=previous.animate([{opacity:1},{opacity:0}],
          {duration:180,easing:'cubic-bezier(.2,.78,.2,1)',fill:'forwards'});
        fade.finished.then(()=>previous.remove(),()=>previous.remove());
      }
      pendingPhoto=null;
      activePhotoId=id;
      showDetail();
      viewerOrigin=motion.capture(sourceThumb(),sourceThumb);
      if(moving && !swipe){
        stage.getAnimations().forEach(a=>a.cancel());
        stage.animate([{transform:'translateY('+12*Math.sign(delta)+'px)'},{transform:'none'}],
          {duration:180,easing:'cubic-bezier(.16,1,.3,1)'});
      }
    };
    img.decode().then(swap,()=>{
      if(token!==version || !viewer.open)return;
      pendingPhoto=null;
      if(img.naturalWidth)swap();
      else announce('照片未能加载，已保留当前照片');
    });
  }

  function setSettingsStatus(message, isError = false) {
    $('#settings-status').textContent = message;
    $('#settings-status').classList.toggle('is-error', isError);
  }

  function settingsChanged() {
    draftSettings = {
      theme: $('input[name="theme"]:checked').value,
      density: $('#density-setting').value,
      multiCover: $('#cover-setting').checked,
      reduceMotion: $('#motion-setting').checked,
      reduceTransparency: $('#transparency-setting').checked
    };
    setSettingsStatus('');
    applySettings();
  }

  for (const link of document.querySelectorAll('[data-route]')) {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const route = link.dataset.route;
      if ((route === 'settings' && scene === 'settings') || (scene === 'gallery' && collection === route)) return;
      setScene(route === 'settings' ? 'settings' : 'gallery', route === 'settings' ? collection : route);
    });
  }
  $('#photo-search').addEventListener('compositionstart', () => { searchComposition = true; });
  $('#photo-search').addEventListener('compositionend', () => { searchComposition = false; renderGallery(); });
  $('#photo-search').addEventListener('input', () => { if (!searchComposition) renderGallery(); });
  $('#photo-sort').addEventListener('change', renderGallery);
  $('#clear-search').addEventListener('click', () => { $('#photo-search').value = ''; renderGallery(); (window.RCBar?.focusTarget($('#photo-search')) || $('#photo-search')).focus(); });
  $('#restore-demo').addEventListener('click', () => {
    RCCardDelete.reset();
    renderGallery();
    $('#gallery-title').focus({preventScroll:true});
  });
  $('#selection-toggle').addEventListener('click', () => { selectionMode = !selectionMode; if (!selectionMode) selected.clear(); renderGallery(); });
  $('#select-all').addEventListener('click', () => {
    const visible = filteredPhotos().filter(photo => !RCCardDelete.has(photo.id));
    const allSelected = visible.every((photo) => selected.has(photo.id));
    visible.forEach((photo) => { allSelected ? selected.delete(photo.id) : selected.add(photo.id); });
    renderGallery();
  });
  $('#favorite-selection').addEventListener('click', () => {
    const count = selected.size;
    selected.forEach((id) => favorites.add(id));
    selected.clear();
    selectionMode = false;
    renderGallery();
    $('#selection-toggle').focus({ preventScroll: true });
    announce(`已收藏 ${count} 张照片，仅本次打开有效`);
  });
  $('#theme-shortcut').addEventListener('click', () => {
    draftSettings.theme = app.dataset.theme === 'dark' ? 'light' : 'dark';
    applySettings();
    setSettingsStatus('');
  });
  $('#settings-form').addEventListener('change', settingsChanged);
  $('#settings-form').addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      window.localStorage.setItem(settingsKey, JSON.stringify(draftSettings));
      savedSettings = { ...draftSettings };
      const url = new URL(window.location.href);
      url.searchParams.delete('theme');
      try { window.history.replaceState(window.history.state, '', url); } catch { /* Storage succeeded even if this file URL restricts history. */ }
      setSettingsStatus('已保存');
      syncSettingsControls();
    } catch {
      setSettingsStatus('保存失败。请检查浏览器存储权限后重试。', true);
    }
  });
  $('#cancel-settings').addEventListener('click', () => { draftSettings = { ...savedSettings }; setSettingsStatus('已取消更改'); applySettings(); });
  $('#reset-settings').addEventListener('click', () => { draftSettings = { ...defaultSettings }; setSettingsStatus('已恢复默认值。保存后用于下次打开。'); applySettings(); });
  $('#close-detail').addEventListener('click',()=>closeLayer(viewer));
  viewer.addEventListener('close',()=>{if(!viewer.open)activePhotoId=null;});
  let startTouch;
  stage.addEventListener('touchstart',e=>{startTouch=e.touches.length===1?e.touches[0]:null;},{passive:true});
  stage.addEventListener('touchcancel',()=>{startTouch=null;},{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!startTouch||stage.classList.contains('native'))return;
    const t=e.changedTouches[0], dx=t.clientX-startTouch.clientX,dy=t.clientY-startTouch.clientY;
    startTouch=null;
    if(Math.abs(dy)>Math.max(48,Math.abs(dx)*1.5))stepDetail(dy<0?1:-1,true);
  },{passive:true});
  $('#previous-photo').addEventListener('click', () => stepDetail(-1));
  $('#next-photo').addEventListener('click', () => stepDetail(1));
  $('#detail-favorite').addEventListener('click', () => { if (activePhotoId) toggleFavorite(activePhotoId); });
  $('#detail-image').addEventListener('load', () => {
    const image = $('#detail-image');
    if (activePhotoId && image.naturalWidth) {
      dimensions.set(activePhotoId, `${image.naturalWidth} × ${image.naturalHeight}`);
      $('#detail-dimensions').textContent = dimensions.get(activePhotoId);
    }
  });
  $('#detail-image').addEventListener('error', () => {
    $('#detail-image').hidden = true;
    $('.detail-image-error').hidden = false;
    $('#detail-dimensions').textContent = '无法读取';
  });
  window.addEventListener('popstate', () => {
    const current = new URLSearchParams(window.location.search);
    dismissLayers();
    setScene(current.get('scene') === 'settings' ? 'settings' : 'gallery', current.get('collection') === 'favorites' ? 'favorites' : 'all', false);
  });
  if (embedded) {
    const tools = document.createElement('div');
    tools.className = 'studio-photo-tools';
    $('#gallery-scene .page-heading').append(tools);
    tools.append($('#theme-shortcut'), $('#selection-toggle'));
    const collections = $('.primary-nav');
    collections.setAttribute('aria-label', '照片集合');
    $('.gallery-toolbar').prepend(collections);

    const preview = document.createElement('figure');
    preview.className = 'studio-gallery-preview';
    const caption = document.createElement('figcaption');
    caption.id = 'studio-preview-caption';
    const thumbnails = document.createElement('div');
    for (const photo of photos) {
      const image = new Image();
      image.src = photo.src;
      image.alt = '';
      image.loading = 'lazy';
      thumbnails.append(image);
    }
    preview.append(caption, thumbnails);
    $('#settings-scene').append(preview);

    window.addEventListener('studio:route', (event) => {
      const next = event.detail?.id;
      if ((next !== 'gallery' && next !== 'settings') || next === scene) return;
      dismissLayers();
      setScene(next, collection, false, false);
    });
  }

  systemTheme.addEventListener('change', applySettings);
  systemMotion.addEventListener('change', applySettings);
  applySettings();
  setScene(scene, collection, false, false);
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => { app.dataset.ready = 'true'; }));
})();

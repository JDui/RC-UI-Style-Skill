(() => {
  'use strict';

  const page = document.documentElement;
  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = true;

  function allowsMotion() {
    return active && !document.hidden && !reduced.matches && page.dataset.studioMotion !== 'off' &&
      body.dataset.motion !== 'reduced' && body.dataset.performance !== 'low' &&
      body.dataset.rcEffectsActive !== 'false';
  }

  const proof = document.querySelector('#proof-input');
  proof?.addEventListener('input', () => {
    document.querySelectorAll('.proof-display').forEach(sample => {
      sample.textContent = proof.value || '光与山海';
    });
  });

  const state = document.querySelector('#component-state');
  if (state) {
    let count = 0;
    for (const control of document.querySelectorAll('[data-component-state]')) {
      control.addEventListener('click', () => {
        state.textContent = control.textContent + ' · 已响应 ' + (++count) + ' 次';
      });
    }
  }

  function mountGlassSpecimen(host) {
    const glyph = paths => '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + paths + '"/></svg>';
    const stage = host.querySelector('.glass-stage');
    let image = stage.querySelector('img');
    function range(key, name, short, value, { max = 100, step = 1, output = false } = {}) {
      const id = 'glass-' + key;
      return '<label for="' + id + '"><span><span class="long-label">' + name +
        '</span><span class="short-label">' + short + '</span></span>' +
        '<input id="' + id + '" aria-label="' + name + '" type="range" min="0" max="' + max +
        '" step="' + step + '" value="' + value + '">' +
        (output ? '<output for="' + id + '" id="' + key + '-value">' + value + '</output>' : '') + '</label>';
    }
    host.insertAdjacentHTML('beforeend',
      '<div class="glass-controls">' +
        '<button type="button" id="glass-replay" class="rc-button rc-button--primary" data-rc-sweep-replay aria-controls="glass-pane" aria-describedby="glass-status">重播扫掠</button>' +
        '<button type="button" id="glass-auto" class="rc-button" aria-controls="glass-pane">暂停演示</button>' +
        '<button type="button" id="glass-compare" class="rc-button" aria-pressed="false">原图对照</button>' +
      '</div><div class="glass-sliders">' +
        range('phase','扫掠进度','扫掠',0,{step:.01}) +
        range('position','玻璃位置','位置',50,{step:.01}) +
        range('frost','磨砂强度','磨砂',2,{max:4,output:true}) +
        range('dispersion','色散强度','色散',64,{output:true}) +
      '</div><p id="glass-status" class="rc-muted" role="status"></p>');
    const pane = host.querySelector('#glass-pane');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    pane.append(canvas);
    const glass = window.RCPhotoGlass?.create(canvas);
    // The exhibit samples a known photograph. Its pixels never require a transparent window.
    pane.setAttribute('data-rc-photo-sample', '');
    if (!glass) pane.style.setProperty('--glass-photo', 'url(' + JSON.stringify(image.src) + ')');
    const replayButton = host.querySelector('#glass-replay');
    const autoButton = host.querySelector('#glass-auto');
    const compare = host.querySelector('#glass-compare');
    const phase = host.querySelector('#glass-phase');
    const position = host.querySelector('#glass-position');
    const frost = host.querySelector('#glass-frost');
    const amount = host.querySelector('#frost-value');
    const status = host.querySelector('#glass-status');
    const dispersion = host.querySelector('#glass-dispersion');
    const strength = host.querySelector('#dispersion-value');
    const header = document.createElement('header');
    header.className = 'glass-header';
    header.append(host.querySelector('h2'), host.querySelector('.glass-controls'));
    host.prepend(header);
    stage.append(status);
    function command(button, text, path) {
      button.innerHTML = glyph(path);
      button.setAttribute('aria-label',text);
      button.title = text;
    }
    command(replayButton,'重播扫掠','M3 8a7 7 0 1 1 1 6M3 3v5h5');
    pane.setAttribute('data-rc-managed','');
    const spectrum = glass && window.RCSpectrum?.mount(pane, progress => {
      resumeAt = Math.max(0,Math.min(1,progress));
      phase.value = String(resumeAt*100);
    });
    const highContrast = matchMedia('(forced-colors: active)');
    let raw = false;
    let inView = !('IntersectionObserver' in window);
    let auto = true;
    let resumeAt = 0;
    let nextSweep = 0;
    let queued = 0;
    let drag = null;
    let aim;
    let specular = 0;
    const flat = document.createElement('canvas');
    flat.className = 'flat-backdrop';
    flat.hidden = true;
    pane.append(flat);
    let cacheKey, mip;
    function drawFlat(fieldWidth, fieldHeight, left, width, height) {
      const key = [image.currentSrc, fieldWidth, fieldHeight].join('|');
      if (key !== cacheKey) {
        const scale = Math.max(fieldWidth/image.naturalWidth, fieldHeight/image.naturalHeight);
        let src = image;
        for (let level = 1; level <= 4; level++) {
          const next = document.createElement('canvas');
          next.width = Math.max(1, Math.ceil(fieldWidth / (1 << level)));
          next.height = Math.max(1, Math.ceil(fieldHeight / (1 << level)));
          const ctx = next.getContext('2d');
          if (level === 1) {
            const w = fieldWidth/scale, h = fieldHeight/scale;
            ctx.drawImage(src,(image.naturalWidth-w)/2,(image.naturalHeight-h)/2,w,h,0,0,next.width,next.height);
          } else ctx.drawImage(src,0,0,next.width,next.height);
          src = next;
        }
        mip = document.createElement('canvas');
        mip.width = src.width;
        mip.height = src.height;
        const ctx = mip.getContext('2d');
        ctx.drawImage(src,0,0);
        ctx.filter = 'blur(2.5px)';
        ctx.drawImage(src,0,0);
        cacheKey = key;
      }
      const w = Math.ceil(width/8), h = Math.ceil(height/8);
      if (flat.width !== w || flat.height !== h) {
        flat.width = w;
        flat.height = h;
      }
      flat.getContext('2d').drawImage(mip,left*mip.width/fieldWidth,
        (fieldHeight-height)*mip.height/(2*fieldHeight),width*mip.width/fieldWidth,
        height*mip.height/fieldHeight,0,0,w,h);
    }
    function highlight() {
      specular = 0;
      if (!glass || !aim || !allowsMotion() || !inView || raw || pane.dataset.material !== 'glass') {
        glass?.illuminate();
        return;
      }
      const box = pane.getBoundingClientRect();
      glass.illuminate(Math.max(-1, Math.min(1, (aim.x - box.left) / box.width * 2 - 1)),
        Math.max(-1, Math.min(1, (aim.y - box.top) / box.height * 2 - 1)));
    }

    function draw() {
      queued = 0;
      const fieldWidth = stage.clientWidth, fieldHeight = stage.clientHeight;
      if (!fieldWidth || !fieldHeight || pane.hidden || !inView || document.hidden || page.dataset.studioActive === 'false') return;
      const width = pane.offsetWidth, height = pane.offsetHeight;
      const inset = Math.min(12, fieldWidth * .025);
      const travel = Math.max(0, fieldWidth - width - 2 * inset);
      const left = inset + travel * Number(position.value) / 100;
      pane.style.transform = 'translate(' + left + 'px,-50%)';
      if (!image.naturalWidth) return;
      if (pane.dataset.material === 'flat') return drawFlat(fieldWidth,fieldHeight,left,width,height);
      if (pane.dataset.material !== 'glass') return;
      if (glass) {
        glass.draw(image, { fieldWidth, fieldHeight, left, top: (fieldHeight - height) / 2,
          width, height, radius: parseFloat(getComputedStyle(pane).borderTopLeftRadius), frost: Number(frost.value),
          dispersion: Number(dispersion.value) / 100 });
        spectrum?.source(glass.sample(), Number(dispersion.value) / 100);
        return;
      }
      const scale = Math.max(fieldWidth / image.naturalWidth, fieldHeight / image.naturalHeight);
      const photoWidth = image.naturalWidth * scale, photoHeight = image.naturalHeight * scale;
      const centerX = left + width / 2 + (photoWidth - fieldWidth) / 2;
      const zoom = 1.075;
      pane.style.backgroundSize = (photoWidth * zoom) + 'px ' + (photoHeight * zoom) + 'px';
      pane.style.backgroundPosition = (width / 2 - centerX * zoom) + 'px ' +
        (height / 2 - photoHeight / 2 * zoom) + 'px';
    }

    function scheduleDraw() {
      if (inView && !queued && !document.hidden && page.dataset.studioActive !== 'false') {
        queued = requestAnimationFrame(draw);
      }
    }

    function stopTimer() {
      clearTimeout(nextSweep);
      nextSweep = 0;
    }

    // The exhibit owns its playback clock. Hover, tap and drag never restart it.
    const sweep = window.RCSweep;
    function visible() {
      return inView && !document.hidden && page.dataset.studioActive !== 'false' && !raw && !phase.disabled;
    }
    function remember() {
      if (!pane.hasAttribute('data-sweep-active')) return;
      resumeAt = sweep.progress(pane);
      phase.value = String(resumeAt * 100);
    }
    function syncPlayback() {
      const running = pane.hasAttribute('data-sweep-active');
      if (!visible()) {
        stopTimer();
        remember();
        if (!raw || !inView) sweep?.clear(pane);
        spectrum?.stop(raw && inView);
      } else if (!auto || !sweep?.canPlay(pane)) {
        stopTimer();
        if (!running) sweep?.seek(pane, resumeAt);
      } else if (!running && !nextSweep) {
        if (resumeAt >= 1) resumeAt = 0;
        sweep.play(pane, resumeAt);
      }
      if (visible()) spectrum?.refresh();
    }
    function updateAutoLabel() {
      const playing = auto && !autoButton.disabled;
      command(autoButton,playing ? '暂停演示' : '继续演示',playing ? 'M7 4v12M13 4v12' : 'M6 4l10 6-10 6z');
    }

    function sync() {
      let mode = body.dataset.surface || 'glass';
      let reason = '';
      const runtimeAvailable = body.dataset.rcEffectsActive !== 'false' && window.RCEffects?.isActive?.(body) !== false;
      if (highContrast.matches) {
        mode = 'solid';
        reason = '系统高对比度已启用，当前显示实色。';
      } else if (body.dataset.performance === 'low') {
        mode = 'solid';
        reason = '低性能模式已启用，当前显示实色。';
      } else if (!runtimeAvailable) {
        reason = '加载增强后可播放扫掠。';
      } else if (reduced.matches) {
        reason = '系统已启用减少动效，可拖动扫掠进度。';
      } else if (page.dataset.studioMotion === 'off' || body.dataset.motion === 'reduced') {
        reason = '当前已关闭动效，可拖动扫掠进度。';
      }
      command(compare,raw ? '返回材质' : '原图对照','M3 4h14v12H3zM10 2v16M12 6v8m2-8v8');
      pane.dataset.raw = String(raw);
      pane.inert = raw;
      const previousMode=pane.dataset.material;
      if(previousMode && previousMode!==mode && allowsMotion() && !raw && !highContrast.matches){
        const layer=document.createElement('canvas');
        const visibleSample=!flat.hidden?flat:canvas;
        layer.width=visibleSample.width;layer.height=visibleSample.height;
        layer.style.pointerEvents='none';
        layer.setAttribute('aria-hidden','true');
        if(!visibleSample.hidden && visibleSample.width>1)layer.getContext('2d').drawImage(visibleSample,0,0);
        else layer.style.backgroundColor=getComputedStyle(pane).backgroundColor;
        layer.className='material-exit';
        pane.insertBefore(layer,pane.querySelector('.material-exit'));
        const fade=layer.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'});
        fade.finished.then(()=>layer.remove(),()=>layer.remove());
      }
      pane.dataset.material = mode;
      flat.hidden = mode !== 'flat';
      if (flat.hidden) { mip = null; cacheKey = null; }
      canvas.hidden = mode !== 'glass' || !glass;
      replayButton.disabled = raw || Boolean(reason) || !window.RCSweep?.canPlay(pane);
      autoButton.disabled = replayButton.disabled;
      phase.disabled = raw || highContrast.matches || body.dataset.performance === 'low' || !runtimeAvailable || !window.RCSweep;
      compare.setAttribute('aria-pressed', String(raw));
      position.disabled = raw;
      frost.disabled = raw || !glass || mode !== 'glass';
      dispersion.disabled = frost.disabled;
      if (mode !== 'glass' && canvas.width > 1) {
        spectrum?.release();
        glass?.release();
      }
      if (!allowsMotion() || raw || mode !== 'glass') {
        aim = null;
        glass?.illuminate();
      }
      status.textContent = raw ? '' : reason;
      updateAutoLabel();
      if (!raw && inView) draw();
      syncPlayback();
    }

    autoButton.addEventListener('click', () => {
      stopTimer();
      auto = !auto;
      if (!auto) {
        remember();
        sweep.seek(pane, resumeAt);
      }
      updateAutoLabel();
      syncPlayback();
    });
    for (const slider of [phase,position]) {
      slider.addEventListener('keydown', event => {
        if (!['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(event.key)) return;
        event.preventDefault();
        const sign = ['ArrowUp','ArrowRight'].includes(event.key) ? 1 : -1;
        slider.value = String(Number(slider.value) + sign * (event.shiftKey ? .1 : 1));
        slider.dispatchEvent(new Event('input',{bubbles:true}));
      });
    }
    phase.addEventListener('input', () => {
      auto = false;
      resumeAt = Number(phase.value) / 100;
      sweep?.seek(pane, resumeAt);
      updateAutoLabel();
      syncPlayback();
    });
    replayButton.addEventListener('click', event => {
      event.preventDefault();
      stopTimer();
      resumeAt = 0;
      phase.value = '0';
      sweep?.play(pane);
      spectrum?.refresh();
    });
    const replayEnd = new MutationObserver(() => {
      if (!visible() || pane.hasAttribute('data-sweep-active') || pane.hasAttribute('data-sweep-position')) return;
      // A completed one-shot comes to rest outside the glass. Never jump back to a stale seek.
      if (!sweep?.canPlay(pane)) return;
      resumeAt = 1;
      phase.value = String(resumeAt * 100);
      stopTimer();
      if (auto) nextSweep = setTimeout(() => {
        nextSweep = 0;
        syncPlayback();
      }, 1050);
    });
    replayEnd.observe(pane, { attributes: true, attributeFilter: ['data-sweep-active'] });
    compare.addEventListener('click', () => {
      if (!raw) {
        remember();
        sweep?.seek(pane, resumeAt);
      }
      raw = !raw;
      sync();
    });
    dispersion.addEventListener('input', () => {
      pane.dataset.dispersion = strength.value = dispersion.value;
      scheduleDraw();
    });
    position.addEventListener('input', scheduleDraw);
    frost.addEventListener('input', () => {
      amount.value = frost.value;
      scheduleDraw();
    });
    pane.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      drag = { id: event.pointerId, startX: event.clientX, value: Number(position.value) };
      pane.setPointerCapture(event.pointerId);
    });
    pane.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch' && allowsMotion() && pane.dataset.material === 'glass') {
        aim = {x:event.clientX, y:event.clientY};
        if (!specular) specular = requestAnimationFrame(highlight);
      }
      if (drag?.id !== event.pointerId) return;
      const inset = Math.min(12, stage.clientWidth * .025);
      const travel = Math.max(1, stage.clientWidth - pane.offsetWidth - 2 * inset);
      position.value = String(drag.value + (event.clientX - drag.startX) * 100 / travel);
      scheduleDraw();
    });
    pane.addEventListener('pointerleave', () => {
      aim = null;
      glass?.illuminate();
    });
    pane.addEventListener('lostpointercapture', () => { drag = null; });
    const backgrounds = document.querySelectorAll('.samples button');
    let request = 0;
    for (const button of backgrounds) {
      button.addEventListener('click', async event => {
        if (visible() && sweep?.canPlay(pane)) {
          stopTimer();
          sweep.switchFrom(pane, event);
        }
        const version = ++request;
        const next = new Image();
        next.src = button.querySelector('img').src;
        next.alt = button.getAttribute('aria-label');
        try { await next.decode(); } catch {
          if (version === request) status.textContent = '背景未载入，请重试';
          return;
        }
        if (version !== request || image.src === next.src) return;
        for (const item of backgrounds) item.setAttribute('aria-pressed', String(item === button));
        const outgoing = image;
        const sampled = !flat.hidden ? flat : canvas;
        const old = allowsMotion() && !raw && !sampled.hidden ? window.RCPhotoGlass?.snapshot(sampled) : null;
        outgoing.after(next);
        image = next;
        if (!glass) pane.style.setProperty('--glass-photo','url(' + JSON.stringify(image.src) + ')');
        draw();
        if (allowsMotion()) {
          const timing = {duration:270,easing:'cubic-bezier(.2,.78,.2,1)'};
          const fade = next.animate([{opacity:0},{opacity:1}],timing);
          if (old) sampled.animate([{opacity:0},{opacity:1}],timing);
          const finish = () => { outgoing.remove(); old?.remove(); };
          fade.finished.then(finish,finish);
        } else outgoing.remove();
      });
    }
    image.addEventListener('load', () => { scheduleDraw(); syncPlayback(); });
    image.addEventListener('error', () => {
      stopTimer();
      window.RCSweep?.clear(pane);
      status.textContent = '照片加载失败，请重新载入场景。';
    });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        inView = entries[entries.length - 1].intersectionRatio >= .15;
        if (inView) scheduleDraw();
        syncPlayback();
      }, { threshold: .15 });
      observer.observe(stage);
    }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(scheduleDraw);
      observer.observe(stage);
      observer.observe(pane);
    } else window.addEventListener('resize', scheduleDraw);
    const preferences = new MutationObserver(sync);
    preferences.observe(body, { attributes: true, attributeFilter: [
      'data-surface','data-performance','data-motion','data-rc-effects-active'
    ] });
    preferences.observe(page, { attributes: true, attributeFilter: ['data-studio-motion','data-studio-active'] });
    for (const query of [reduced, highContrast]) query.addEventListener('change', sync);
    body.addEventListener('rc:effects-destroy', () => {
      stopTimer();
      // A synchronous reinitialization replaces the instance before this check.
      queueMicrotask(sync);
    });
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', () => {
      stopTimer();
      window.RCSweep?.clear(pane);
    });
    window.addEventListener('pageshow', sync);
    sync();
  }
  const glassSpecimen = document.querySelector('[data-glass-specimen]');
  if (glassSpecimen) mountGlassSpecimen(glassSpecimen);

  const field = document.querySelector('#optic-field');
  if (!field) return;
  const img = field.querySelector('.optic-source');
  const lens = field.querySelector('.optic-lens');
  const crop = lens.querySelector('.optic-crop');
  const slider = document.querySelector('#optic-zoom');
  const output = document.querySelector('#optic-scale');
  const replay = document.querySelector('#optic-replay');
  const help = document.querySelector('#optic-help');
  let x = .5;
  let y = .5;
  let width = 0;
  let height = 0;
  let diameter = 0;
  let pointer = null;
  let offsetX = 0;
  let offsetY = 0;
  let frame = 0;

  const clamp = value => Math.max(0, Math.min(1, value));

  function paint() {
    if (!width || !height || !diameter) return;
    const zoom = Number(slider.value);
    const left = x * (width - diameter);
    const top = y * (height - diameter);
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    lens.style.transform = 'translate(' + left + 'px,' + top + 'px)';
    if (Number.isFinite(scale) && scale > 0) {
      const bw = img.naturalWidth * scale;
      const bh = img.naturalHeight * scale;
      const cx = left + diameter / 2 + (bw - width) / 2;
      const cy = top + diameter / 2 + (bh - height) / 2;
      crop.style.backgroundSize = (bw * zoom) + 'px ' + (bh * zoom) + 'px';
      crop.style.backgroundPosition = (diameter / 2 - cx * zoom) + 'px ' + (diameter / 2 - cy * zoom) + 'px';
    }
  }

  function measure() {
    width = field.clientWidth;
    height = field.clientHeight;
    diameter = lens.offsetWidth;
    paint();
  }

  function move(nx, ny) {
    x = clamp(nx);
    y = clamp(ny);
    paint();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lens.classList.remove('is-sweeping');
  }

  function play() {
    stop();
    if (!allowsMotion()) return;
    const initialX = x;
    const initialY = y;
    const start = performance.now();
    lens.classList.add('is-sweeping');
    function tick(now) {
      if (!allowsMotion()) return stop();
      const t = Math.min(1, (now - start) / 1850);
      const eased = t * t * (3 - 2 * t);
      const wave = Math.sin(eased * Math.PI * 2);
      move(initialX + (.52 - initialX) * eased + .36 * wave,
        initialY + (.48 - initialY) * eased - .24 * Math.sin(eased * Math.PI));
      if (t < 1) frame = requestAnimationFrame(tick);
      else stop();
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh() {
    const effects = allowsMotion();
    replay.disabled = !effects;
    if (!effects) stop();
    const glass = body.dataset.surface === 'glass';
    slider.disabled = !glass;
    help.textContent = glass ? '拖动镜片或按方向键' : '拖动表面，观察当前材质';
  }

  function setFromPointer(event) {
    const box = field.getBoundingClientRect();
    move((event.clientX - box.left - offsetX) / Math.max(1, width - diameter),
      (event.clientY - box.top - offsetY) / Math.max(1, height - diameter));
  }

  field.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return;
    const inside = lens.contains(event.target);
    if (event.pointerType === 'touch' && !inside) return;
    stop();
    const hit = lens.getBoundingClientRect();
    offsetX = inside ? event.clientX - hit.left : diameter / 2;
    offsetY = inside ? event.clientY - hit.top : diameter / 2;
    pointer = event.pointerId;
    lens.focus({ preventScroll: true });
    field.setPointerCapture(pointer);
    lens.classList.add('is-held');
    setFromPointer(event);
  });
  field.addEventListener('pointermove', event => {
    if (pointer !== null && event.pointerId === pointer) setFromPointer(event);
  });
  function release(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    lens.classList.remove('is-held');
  }
  field.addEventListener('lostpointercapture', release);
  field.addEventListener('pointercancel', release);
  field.addEventListener('pointerup', release);
  lens.addEventListener('keydown', event => {
    const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      play();
      return;
    }
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    stop();
    const unit = event.shiftKey ? .01 : .05;
    move(x + step[0] * unit, y + step[1] * unit);
  });
  slider.addEventListener('input', () => {
    output.value = Number(slider.value).toFixed(1) + '×';
    slider.setAttribute('aria-valuetext', output.value);
    paint();
  });
  replay.addEventListener('click', play);
  img.addEventListener('load', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(field);
  window.addEventListener('resize', measure);
  reduced.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('studio:visibility', event => {
    active = event.detail.active;
    refresh();
  });
  const modeObserver = new MutationObserver(refresh);
  modeObserver.observe(body, { attributes: true, attributeFilter: ['data-motion', 'data-performance', 'data-surface', 'data-rc-effects-active'] });
  modeObserver.observe(page, { attributes: true, attributeFilter: ['data-studio-motion'] });
  measure();
  refresh();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && active) {
        play();
        observer.disconnect();
      }
    });
    observer.observe(field);
  }
})();

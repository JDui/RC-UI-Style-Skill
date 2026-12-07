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
    const stage = host.querySelector('.glass-stage');
    const image = stage.querySelector('img');
    host.insertAdjacentHTML('beforeend',
      '<div class="glass-controls">' +
        '<button type="button" id="glass-replay" class="rc-button rc-button--primary" data-rc-sweep-replay aria-controls="glass-pane" aria-describedby="glass-status">重播高光</button>' +
        '<button type="button" id="glass-auto" class="rc-button" aria-controls="glass-pane">暂停演示</button>' +
        '<button type="button" id="glass-compare" class="rc-button" aria-pressed="false">原图对照</button>' +
        '<div class="glass-sliders">' +
          '<label for="glass-phase">高光位置<input id="glass-phase" type="range" min="0" max="100" value="50"></label>' +
          '<label for="glass-position">玻璃位置<input id="glass-position" type="range" min="0" max="100" value="50"></label>' +
        '</div>' +
      '</div><p id="glass-status" class="rc-muted" role="status"></p>');
    const pane = host.querySelector('#glass-pane');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    pane.append(canvas);
    const ctx = canvas.getContext('2d', { alpha: false });
    // The exhibit samples a known photograph. Its pixels never require a transparent window.
    pane.setAttribute('data-rc-photo-sample', '');
    if (!ctx) pane.style.setProperty('--glass-photo', 'url(' + JSON.stringify(image.src) + ')');
    const replayButton = host.querySelector('#glass-replay');
    const autoButton = host.querySelector('#glass-auto');
    const compare = host.querySelector('#glass-compare');
    const phase = host.querySelector('#glass-phase');
    const position = host.querySelector('#glass-position');
    const status = host.querySelector('#glass-status');
    const highContrast = matchMedia('(forced-colors: active)');
    let raw = false;
    let inView = !('IntersectionObserver' in window);
    let auto = true;
    let pinned = false;
    let nextSweep = 0;
    let queued = 0;
    let drag = null;

    function draw() {
      queued = 0;
      const fieldWidth = stage.clientWidth, fieldHeight = stage.clientHeight;
      if (!fieldWidth || !fieldHeight || pane.hidden) return;
      const width = pane.offsetWidth, height = pane.offsetHeight;
      const inset = Math.min(12, fieldWidth * .025);
      const travel = Math.max(0, fieldWidth - width - 2 * inset);
      const left = inset + travel * Number(position.value) / 100;
      pane.style.left = left + 'px';
      if (pane.dataset.material !== 'glass' || !image.naturalWidth) return;
      // Match object-fit: cover before offsetting samples along the rounded bevel.
      const scale = Math.max(fieldWidth / image.naturalWidth, fieldHeight / image.naturalHeight);
      const photoWidth = image.naturalWidth * scale, photoHeight = image.naturalHeight * scale;
      const centreX = left + width / 2 + (photoWidth - fieldWidth) / 2;
      const centreY = fieldHeight / 2 + (photoHeight - fieldHeight) / 2;
      if (!ctx) {
        // Use the same magnified crop when a 2D canvas is unavailable.
        const zoom = 1.12;
        pane.style.backgroundSize = (photoWidth * zoom) + 'px ' + (photoHeight * zoom) + 'px';
        pane.style.backgroundPosition = (width / 2 - centreX * zoom) + 'px ' +
          (height / 2 - centreY * zoom - 4) + 'px';
        return;
      }
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const bufferWidth = Math.round(width * dpr), bufferHeight = Math.round(height * dpr);
      if (canvas.width !== bufferWidth || canvas.height !== bufferHeight) {
        canvas.width = bufferWidth;
        canvas.height = bufferHeight;
      }
      ctx.setTransform(bufferWidth / width, 0, 0, bufferHeight / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const radius = Math.min(32, height / 2);
      const rim = Math.min(15, height * .14);
      const steps = Math.ceil(rim * dpr);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, edge = (1 - t) ** 2;
        const d = rim * t;
        const r = Math.max(0, radius - d);
        const magnification = 1.12 + .48 * edge;
        const offsetX = 7 * edge, offsetY = 13 * edge - 4;
        ctx.save();
        ctx.beginPath();
        const right = width - d, bottom = height - d;
        ctx.moveTo(d + r, d);
        ctx.arcTo(right, d, right, bottom, r);
        ctx.arcTo(right, bottom, d, bottom, r);
        ctx.arcTo(d, bottom, d, d, r);
        ctx.arcTo(d, d, right, d, r);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(image, width / 2 - centreX * magnification + offsetX,
          height / 2 - centreY * magnification + offsetY,
          photoWidth * magnification, photoHeight * magnification);
        ctx.restore();
      }
    }

    function scheduleDraw() {
      if (!queued && !document.hidden && page.dataset.studioActive !== 'false') {
        queued = requestAnimationFrame(draw);
      }
    }

    function stopTimer() {
      clearTimeout(nextSweep);
      nextSweep = 0;
    }

    function scheduleNextSweep() {
      stopTimer();
      // Each pass has a short rest. Only this visible exhibit repeats.
      nextSweep = setTimeout(() => {
        nextSweep = 0;
        syncPlayback();
      }, 2350);
    }

    function syncPlayback() {
      const sweep = window.RCSweep;
      const visible = inView && !document.hidden && page.dataset.studioActive !== 'false';
      if (!visible || raw || phase.disabled) {
        pinned = !auto;
        stopTimer();
        sweep?.clear(pane);
      } else if (pinned || !sweep?.canPlay(pane)) {
        stopTimer();
        sweep?.seek(pane, Number(phase.value) / 100);
      } else if (auto && !nextSweep && sweep.play(pane)) {
        scheduleNextSweep();
      }
    }

    function updateAutoLabel() {
      autoButton.textContent = auto && !autoButton.disabled ? '暂停演示' : '继续演示';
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
      } else if (mode !== 'glass') {
        reason = '将表面材质切换为“玻璃”可播放高光。';
      } else if (!runtimeAvailable) {
        reason = '加载增强后可播放高光。';
      } else if (reduced.matches) {
        reason = '系统已启用减少动效，可拖动高光位置。';
      } else if (page.dataset.studioMotion === 'off' || body.dataset.motion === 'reduced') {
        reason = '当前已关闭动效，可拖动高光位置。';
      }
      if (raw) reason = '当前显示原图，再按“原图对照”可返回。';
      pane.hidden = raw;
      pane.dataset.material = mode;
      canvas.hidden = mode !== 'glass' || !ctx;
      replayButton.disabled = Boolean(reason) || !window.RCSweep?.canPlay(pane);
      autoButton.disabled = replayButton.disabled;
      phase.disabled = raw || mode !== 'glass' || !runtimeAvailable || !window.RCSweep;
      compare.setAttribute('aria-pressed', String(raw));
      position.disabled = raw;
      status.textContent = reason;
      updateAutoLabel();
      scheduleDraw();
      syncPlayback();
    }

    autoButton.addEventListener('click', () => {
      auto = !auto;
      pinned = !auto;
      if (pinned) {
        const moving = pane.getAnimations?.({ subtree: true }).find(a => a.animationName === 'rc-liquid-sweep');
        const progress = moving?.effect?.getComputedTiming().progress;
        if (typeof progress === 'number') phase.value = String(Math.round(progress * 100));
      }
      updateAutoLabel();
      syncPlayback();
    });
    phase.addEventListener('input', () => {
      auto = false;
      pinned = true;
      updateAutoLabel();
      syncPlayback();
    });
    replayButton.addEventListener('click', () => {
      // The shared replay handler starts this pass after the click bubbles.
      pinned = false;
      if (auto) scheduleNextSweep();
    });
    const replayEnd = new MutationObserver(() => {
      // A one-shot replay while paused returns to the selected frame, even if cancelled.
      if (!auto && !pinned && !pane.hasAttribute('data-sweep-active')) {
        pinned = true;
        syncPlayback();
      }
    });
    replayEnd.observe(pane, { attributes: true, attributeFilter: ['data-sweep-active'] });
    compare.addEventListener('click', () => {
      raw = !raw;
      sync();
    });
    position.addEventListener('input', scheduleDraw);
    pane.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      drag = { id: event.pointerId, startX: event.clientX, value: Number(position.value) };
      pane.setPointerCapture(event.pointerId);
    });
    pane.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const inset = Math.min(12, stage.clientWidth * .025);
      const travel = Math.max(1, stage.clientWidth - pane.offsetWidth - 2 * inset);
      position.value = String(Math.round(drag.value + (event.clientX - drag.startX) * 100 / travel));
      scheduleDraw();
    });
    pane.addEventListener('lostpointercapture', () => { drag = null; });
    image.addEventListener('load', () => { scheduleDraw(); syncPlayback(); });
    image.addEventListener('error', syncPlayback);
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
    help.textContent = glass ? '拖动镜片，或用方向键微调' : '拖动表面，观察当前材质';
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

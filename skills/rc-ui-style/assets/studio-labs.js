(() => {
  'use strict';

  const page = document.documentElement;
  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');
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
    const sweep = document.querySelector('.component-sweep');
    sweep?.addEventListener('click', () => {
      const surface = sweep.closest('[data-rc-sweep]');
      if (!allowsMotion() || reducedTransparency.matches) return;
      surface.removeAttribute('data-sweep-active');
      void surface.offsetWidth;
      surface.setAttribute('data-sweep-active', 'true');
    });
  }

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

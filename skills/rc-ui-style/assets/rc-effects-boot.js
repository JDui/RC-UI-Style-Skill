(() => {
  'use strict';

  const root = document.body?.matches('.rc-ui.rc-effects')
    ? document.body
    : document.querySelector('.rc-ui.rc-effects, [data-rc-sweep-root]');
  if (!root) return;

  const finePointer = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');
  const forcedColors = matchMedia('(forced-colors: active)');
  const backdropSupported = CSS.supports('backdrop-filter: blur(1px)') ||
    CSS.supports('-webkit-backdrop-filter: blur(1px)');
  const lastSweep = new WeakMap();
  const playing = new Map();
  let lastInput = 'pointer';

  const origins = new WeakMap();
  const pinned = new Set();

  function canPaint(surface) {
    if (!(surface instanceof Element) || !surface.isConnected || !surface.matches('[data-rc-sweep]') ||
        (surface.closest('.rc-effects') !== root && !surface.matches('#scene-wave')) || surface.closest('[hidden]')) return false;
    const host = surface.closest('.rc-effects') || root;
    const material = surface.closest('[data-surface]')?.dataset.surface;
    const sampledPhoto = surface.hasAttribute('data-rc-photo-sample') && surface.dataset.material === 'glass';
    const nativeGlass = backdropSupported && !reducedTransparency.matches && root.dataset.transparency !== 'reduced';
    return (!material || material === 'glass') && (nativeGlass || sampledPhoto) &&
      !document.hidden && document.documentElement.dataset.studioActive !== 'false' &&
      !forcedColors.matches &&
      root.dataset.performance !== 'low' &&
      host.dataset.rcEffectsActive !== 'false' && window.RCEffects?.isActive?.(host) !== false;
  }

  function canPlay(surface) {
    return canPaint(surface) && !reducedMotion.matches && root.dataset.motion !== 'reduced' &&
      document.documentElement.dataset.studioMotion !== 'off';
  }

  // Adapted from JDui/wechat-selkies b378f57, selkies-aggregate.js.
  // MIT notice: licenses/wechat-selkies.txt
  const ringSize = 640;
  const waveDuration = 390;
  let spare;

  function ringPattern() {
    const canvas = document.createElement("canvas");
    const size = canvas.width = canvas.height = ringSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const image = ctx.createImageData(size, size);
    const pixels = new Uint32Array(image.data.buffer);
    const ramp = new Uint8ClampedArray(4096 * 4);
    const colors = new Uint32Array(ramp.buffer);
    const tau = 2 * Math.PI;
    // White-light interference sampled at red, green and blue wavelengths.
    // Keep the first amber/violet/blue transition and let the next order
    // lose contrast in the grey highlight, without adding a second ripple.
    const wavelengths = [625, 535, 455];
    for (let i = 0; i < colors.length; i++) {
      const distance = (Math.sqrt(i / colors.length) - .79) / 2.2;
      const trough = Math.exp(-((distance + .038) ** 2) / .0026);
      const crest = Math.exp(-((distance - .016) ** 2) / .00088);
      const gray = 207 - 83 * trough + 43 * crest;
      const order = 1.24 + 21 * distance;
      const contrast = 73 * Math.exp(-(((distance + .006) / .032) ** 2));
      for (let c = 0; c < 3; c++) {
        ramp[i * 4 + c] = gray - contrast * Math.cos(tau * order * 550 / wavelengths[c]);
      }
      ramp[i * 4 + 3] = 146 * trough + 206 * crest;
    }
    // Keep the centre stationary. Travelling angular waves deform the
    // crest independently of its outward scale. Trigonometry is confined
    // to a narrow angular lookup table while the transition is running.
    const angles = new Uint16Array(pixels.length);
    const radii = new Uint16Array(pixels.length);
    const profile = new Float32Array(1024);
    const dispersion = new Float32Array(profile.length);
    const fringe = new Float32Array(profile.length);
    const centre = .79 * .79 * colors.length;
    for (let y = 0, i = 0; y < size; y++) {
      const dy = (y + .5) * 2 / size - 1;
      for (let x = 0; x < size; x++, i++) {
        const dx = (x + .5) * 2 / size - 1;
        radii[i] = (dx * dx + dy * dy) * colors.length;
        angles[i] = Math.floor((Math.atan2(dy, dx) / tau + .5) * profile.length) % profile.length;
      }
    }
    function shape(progress, elapsed, texture) {
      // Keep the launch circular. Use elapsed time, not eased distance,
      // so live, scrubbed and reconstructed dot crossings share one envelope.
      const t = Math.max(0, Math.min(1, (elapsed - .12) / .66));
      const strength = t * t * (3 - 2 * t);
      const phase = progress * tau;
      for (let i = 0; i < profile.length; i++) {
        const a = i * tau / profile.length;
        profile[i] = 1 + strength * (.063 * Math.sin(4 * a - phase) +
          .034 * Math.sin(7 * a + 1.35 * phase) + .014 * Math.cos(11 * a - 1.7 * phase));
        if (!texture) continue;
        // Independently stretch the inside of the band and shift its
        // optical phase. Keep both perturbations local to the spectrum.
        dispersion[i] = strength * (.16 * Math.sin(9 * a + 1.6 * phase) + .09 * Math.cos(17 * a - phase));
        fringe[i] = strength * (44 * Math.sin(13 * a - 1.3 * phase) + 22 * Math.sin(23 * a + 1.9 * phase));
      }
    }
    function paint(progress, elapsed) {
      shape(progress, elapsed, true);
      for (let i = 0; i < pixels.length; i++) {
        const angle = angles[i];
        let k = radii[i] * profile[angle];
        const offset = k - centre;
        const weight = 1 - Math.abs(offset) / 600;
        if (weight > 0) k += weight * (fringe[angle] + offset * dispersion[angle]);
        pixels[i] = k < colors.length ? colors[Math.floor(k)] : 0;
      }
      ctx.putImageData(image, 0, 0);
    }

    // Isolate both bitmaps from host canvas rules and photo sampling.
    const layer = document.createElement("span");
    layer.attachShadow({ mode: "open" }).appendChild(canvas);
    layer.style.width = layer.style.height = size + "px";
    // Store the time each screen-space dot was crossed. Its ink stays
    // behind the moving spectrum and decays in place, even as the ring warps.
    const screen = document.createElement("span");
    const dots = document.createElement("canvas");
    const ink = dots.getContext("2d");
    screen.attachShadow({ mode: "open" }).appendChild(dots);
    screen.className = "rc-sweep-halftone";
    layer.screen = screen;
    layer.follow = (motion, box, point, start, end, cover) => {
      const density = Math.min(window.devicePixelRatio || 1, 2, 1920 / box.width, 1200 / box.height);
      dots.width = Math.max(1, Math.round(box.width * density));
      dots.height = Math.max(1, Math.round(box.height * density));
      dots.style.width = dots.style.height = "100%";
      screen.hidden = false;
      const cx = point.x - box.left, cy = point.y - box.top;
      const pitch = Math.max(7, box.width / 235, box.height / 165);
      const columns = Math.ceil(box.width / pitch);
      const count = columns * Math.ceil(box.height / pitch);
      const angleAt = new Uint16Array(count);
      const distanceAt = new Float32Array(count);
      const crossed = new Float32Array(count).fill(-1);
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / columns);
        const dx = (i % columns + (row % 2 ? .75 : .25)) * pitch - cx;
        const dy = (row + .5) * pitch - cy;
        angleAt[i] = Math.floor((Math.atan2(dy, dx) / tau + .5) * profile.length) % profile.length;
        distanceAt[i] = dx * dx + dy * dy;
      }
      let previousTime = 0, previousEdge = 0;
      const previousProfile = new Float32Array(profile.length).fill(1);
      // Reconstruct crossings on a shared clock, including seeks and dropped
      // frames. Only the final sample needs a full interference bitmap.
      function advance(now, progress) {
        const edge = ((start + (end - start) * progress) * .72) ** 2;
        for (let i = 0; i < count; i++) {
          if (crossed[i] >= 0) continue;
          const angle = angleAt[i];
          const after = edge - distanceAt[i] * profile[angle];
          if (after < 0) continue;
          const before = Math.max(0, distanceAt[i] * previousProfile[angle] - previousEdge);
          crossed[i] = previousTime + (now - previousTime) * before / (before + after || 1);
        }
        previousTime = now;
        previousEdge = edge;
        previousProfile.set(profile);
      }
      function halftone(now) {
        if (!ink) return;
        ink.setTransform(density, 0, 0, density, 0, 0);
        ink.clearRect(0, 0, box.width, box.height);
        ink.fillStyle = cover ? "rgba(47,51,67,.48)" : "rgba(21,26,43,.72)";
        ink.beginPath();
        for (let i = 0; i < count; i++) {
          if (crossed[i] < 0) continue;
          const age = now - crossed[i];
          if (age >= 120) continue;
          const row = Math.floor(i / columns);
          const x = (i % columns + (row % 2 ? .75 : .25)) * pitch;
          const y = (row + .5) * pitch;
          const r = (cover ? 1.85 : 2.15) * Math.min(1, (age + 4) / 20) * (1 - age / 120);
          if (r < .25) continue;
          ink.moveTo(x + r, y);
          ink.arc(x, y, r, 0, tau);
        }
        // A narrow light rim keeps dark ink readable over shadowed photos.
        if (!cover) {
          ink.strokeStyle = "rgba(255,255,255,.55)";
          ink.lineWidth = .85;
          ink.stroke();
        }
        ink.fill();
      }
      return progress => {
        const now = motion.currentTime;
        while (previousTime + 10 < now) {
          const time = previousTime + 10;
          const t = time / waveDuration;
          // Quadratic equivalent of the outward WAAPI easing.
          const distance = t * (.6 + .4 * t);
          shape(distance, t, false);
          advance(time, distance);
        }
        paint(progress, now / waveDuration);
        advance(now, progress);
        halftone(now);
      };
    };
    return layer;
  }

  function clear(surface) {
    playing.get(surface)?.();
  }

  function run(surface, phase, origin, paused, cover) {
    clear(surface);
    let box = surface.getBoundingClientRect();
    if (surface.id === 'scene-wave' && box.width && box.height) {
      const width = surface.clientWidth, height = surface.clientHeight;
      if (origin) origin = {
        clientX: (origin.clientX - box.left) * width / box.width,
        clientY: (origin.clientY - box.top) * height / box.height
      };
      box = {left:0, top:0, width, height, right:width, bottom:height};
    }
    if (!box.width || !box.height || !surface.animate) return false;
    if (surface.dataset.sweepOrigin === 'left') {
      origins.delete(surface);
      origin = {clientX:box.left, clientY:box.top + box.height / 2};
    }
    if (cover && origin && surface.dataset.sweepOrigin !== 'left') {
      origins.set(surface, {x: origin.clientX - box.left, y: origin.clientY - box.top});
    } else if (!paused && phase === 0) {
      origins.delete(surface);
    }
    const saved = origins.get(surface);
    const point = saved ? {x: box.left + saved.x, y: box.top + saved.y} :
      origin || {x: box.left + box.width/2, y: box.top + box.height/2};
    cover = cover || !!saved;
    const ringTexture = spare || ringPattern();
    if (!ringTexture) return false;
    spare = null;
    const layer = document.createElement('span');
    layer.className = 'rc-sweep-reflection';
    layer.setAttribute('aria-hidden','true');
    ringTexture.className = 'rc-sweep-band';
    layer.append(ringTexture, ringTexture.screen);
    surface.append(layer);
    surface.setAttribute(paused ? 'data-sweep-position' : 'data-sweep-active', '');
    if (paused) pinned.add(surface);
    const radius = Math.hypot(Math.max(Math.abs(point.x - box.left), Math.abs(box.right - point.x)),
                              Math.max(Math.abs(point.y - box.top), Math.abs(box.bottom - point.y)));
    ringTexture.style.left = (point.x - box.left - ringSize / 2) + "px";
    ringTexture.style.top = (point.y - box.top - ringSize / 2) + "px";
    // The centre is under the pointer in the rail. Start with the crest
    // just inside the clip so there is visible movement on the first paint.
    const gap = Math.hypot(Math.max(0, box.left - point.x, point.x - box.right),
                           Math.max(0, box.top - point.y, point.y - box.bottom));
    const start = (gap + 12) / .79;
    const end = Math.max(radius * 1.52, start + 1);
    const scale = extent => "scale(" + (extent * 2 / ringSize) + ")";
    const motion = ringTexture.animate([
      {transform: scale(start)}, {transform: scale(end)}
    ], {duration: waveDuration, easing: 'cubic-bezier(.3333,.20,.6667,.5333)', fill: 'both'});
    const fade = layer.animate([
      {opacity: cover ? 0 : 1, easing: 'ease-out'},
      {opacity: 1, offset: 18 / waveDuration},
      {opacity: 1, offset: .25, easing: 'cubic-bezier(.3333,0,.6667,.3333)'},
      {opacity: 0}
    ], {duration: waveDuration, fill: 'both'});
    if (cover) layer.dataset.cover = '';
    for (const animation of [motion, fade]) {
      if (paused) animation.pause();
      animation.currentTime = phase * waveDuration;
    }
    const paint = ringTexture.follow(motion, box, point, start, end, cover);
    let frame;
    function finish() {
      if (playing.get(surface) !== finish) return;
      playing.delete(surface);
      pinned.delete(surface);
      cancelAnimationFrame(frame);
      motion.cancel();
      fade.cancel();
      layer.remove();
      surface.removeAttribute('data-sweep-active');
      surface.removeAttribute('data-sweep-position');
      spare = ringTexture;
    }
    function update() {
      if (!surface.isConnected || (!paused && !canPlay(surface))) return finish();
      const progress = motion.effect.getComputedTiming().progress;
      if (progress == null) return finish();
      paint(progress);
      if (!paused) frame = requestAnimationFrame(update);
    }
    playing.set(surface, finish);
    motion.finished.then(finish, finish);
    update();
    return true;
  }

  function progress(surface) {
    const motion = surface.querySelector(':scope > .rc-sweep-reflection > .rc-sweep-band')?.getAnimations()[0];
    return motion ? motion.currentTime / waveDuration : 1;
  }

  function seek(surface, phase) {
    return canPaint(surface) && Number.isFinite(phase) &&
      run(surface, Math.max(0, Math.min(1, phase)), null, true, false);
  }

  function play(surface, explicit = false, start = 0, origin = null, cover = false) {
    if (!canPlay(surface)) return false;
    const now = performance.now();
    if (!explicit && (surface.hasAttribute('data-rc-managed') || playing.has(surface) ||
        now - (lastSweep.get(surface) ?? -Infinity) < 1200)) return false;
    lastSweep.set(surface, now);
    return run(surface, Number.isFinite(start) && start > 0 && start < 1 ? start : 0, origin, false, cover);
  }

  window.RCSweep = Object.freeze({
    canPlay, play: (surface, start) => play(surface, true, start),
    switchFrom: (surface, event) => play(surface, true, 0, event?.detail ? event : null, true),
    progress, seek, clear
  });

  root.addEventListener('pointerover', event => {
    if (!finePointer.matches || event.pointerType === 'touch') return;
    const surface = event.target.closest?.('[data-rc-sweep]');
    if (surface && !(event.relatedTarget instanceof Node && surface.contains(event.relatedTarget))) play(surface, false, 0, event);
  });
  root.addEventListener('pointerdown', () => { lastInput = 'pointer'; }, true);
  root.addEventListener('keydown', () => { lastInput = 'keyboard'; }, true);
  root.addEventListener('focusin', event => {
    if (lastInput === 'keyboard' || event.target.matches?.(':focus-visible')) {
      play(event.target.closest?.('[data-rc-sweep]'));
    }
  });
  root.addEventListener('click', event => {
    const button = event.target.closest?.('[data-rc-sweep-replay]');
    if (button && !event.defaultPrevented) {
      const id = button.getAttribute('aria-controls');
      play(id ? document.getElementById(id) : button.closest('[data-rc-sweep]'), true);
    } else {
      // A touch click is a completed tap. Scrolling over a surface never starts a sweep.
      play(event.target.closest?.('[data-rc-sweep]'), false, 0, event.detail ? event : null);
    }
  });

  function cancelUnavailable() {
    for (const [surface, finish] of playing) {
      if (!(pinned.has(surface) ? canPaint(surface) : canPlay(surface))) finish();
    }
  }
  function stopAll() {
    for (const finish of playing.values()) finish();
    spare = null;
  }
  root.addEventListener('rc:effects-destroy', stopAll);
  document.addEventListener('visibilitychange', cancelUnavailable);
  for (const query of [reducedMotion, reducedTransparency, forcedColors]) {
    query.addEventListener('change', cancelUnavailable);
  }
  const preferences = new MutationObserver(cancelUnavailable);
  preferences.observe(root, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-performance', 'data-transparency', 'data-rc-effects-active', 'data-surface']
  });
  preferences.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-studio-active', 'data-studio-motion']
  });

  let effectsApi;
  if (root.matches('.rc-ui.rc-effects') && root.dataset.rcManualEffects !== 'true' && window.RCEffects) {
    effectsApi = window.RCEffects.init(root);
  }
  window.addEventListener('pagehide', event => {
    stopAll();
    if (event.persisted) return;
    preferences.disconnect();
    effectsApi?.destroy();
  });
})();

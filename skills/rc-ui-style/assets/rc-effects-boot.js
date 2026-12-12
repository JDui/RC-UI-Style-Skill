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

  const layers = new WeakMap();
  const pinned = new Set();

  function canPaint(surface) {
    if (!(surface instanceof Element) || !surface.isConnected || !surface.matches('[data-rc-sweep]') ||
        surface.closest('.rc-effects') !== root || surface.closest('[hidden]')) return false;
    const material = surface.closest('[data-surface]')?.dataset.surface;
    const sampledPhoto = surface.hasAttribute('data-rc-photo-sample') && surface.dataset.material === 'glass';
    const nativeGlass = backdropSupported && !reducedTransparency.matches && root.dataset.transparency !== 'reduced';
    return (!material || material === 'glass') && (nativeGlass || sampledPhoto) &&
      !document.hidden && document.documentElement.dataset.studioActive !== 'false' &&
      !forcedColors.matches &&
      root.dataset.performance !== 'low' &&
      root.dataset.rcEffectsActive !== 'false' && window.RCEffects?.isActive?.(root) !== false;
  }

  function canPlay(surface) {
    return canPaint(surface) && !reducedMotion.matches && root.dataset.motion !== 'reduced' &&
      document.documentElement.dataset.studioMotion !== 'off';
  }

  function bandFor(surface) {
    let band = layers.get(surface);
    if (!band || !surface.contains(band)) {
      const layer = document.createElement('span');
      layer.className = 'rc-sweep-reflection';
      layer.setAttribute('aria-hidden', 'true');
      band = document.createElement('span');
      band.className = 'rc-sweep-band';
      layer.append(band);
      surface.append(layer);
      layers.set(surface, band);
    }
    return band;
  }

  function clear(surface) {
    playing.get(surface)?.();
    if (pinned.delete(surface)) {
      surface.removeAttribute('data-sweep-position');
      surface.style.removeProperty('--rc-sweep-x');
    }
  }

  function seek(surface, phase) {
    if (!canPaint(surface) || !Number.isFinite(phase)) return false;
    playing.get(surface)?.();
    bandFor(surface);
    const progress = Math.max(0, Math.min(1, phase));
    surface.style.setProperty('--rc-sweep-x', (154 * progress - 77) + '%');
    surface.setAttribute('data-sweep-position', '');
    pinned.add(surface);
    return true;
  }

  // A seek specifies distance, while CSS animation time follows a cubic curve.
  function timeAt(animation, progress) {
    const easing = animation.effect.getKeyframes()[0].easing;
    const curve = /^cubic-bezier\((.+)\)$/.exec(easing);
    if (!curve) return progress;
    const [x1,y1,x2,y2] = curve[1].split(',').map(Number);
    const at = (t,a,b) => t * (3*(1-t)*((1-t)*a+t*b)+t*t);
    let lo = 0, hi = 1;
    for (let i=0; i<16; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid,y1,y2) < progress) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2,x1,x2);
  }

  function play(surface, explicit = false, start = 0, reverse = false) {
    if (!canPlay(surface)) return false;
    const now = performance.now();
    if (!explicit && (surface.hasAttribute('data-rc-managed') || playing.has(surface) || pinned.has(surface) || now - (lastSweep.get(surface) ?? -Infinity) < 1200)) return false;

    const band = bandFor(surface);
    const restarting = playing.has(surface);
    clear(surface);
    if (restarting) void band.offsetWidth;
    lastSweep.set(surface, now);
    band.style.animationDirection = reverse ? 'reverse' : 'normal';
    surface.dataset.sweepActive = 'true';

    function finish() {
      if (playing.get(surface) !== finish) return;
      clearTimeout(timeout);
      playing.delete(surface);
      surface.removeAttribute('data-sweep-active');
    }
    // Use the actual band animation so a cancelled replay cannot finish a later pass.
    const animation = band.getAnimations?.().find(item => item.animationName === 'rc-liquid-sweep');
    const duration = parseFloat(getComputedStyle(band).animationDuration) * 1000;
    if (animation && start > 0 && start < 1) {
      const time = timeAt(animation, start);
      animation.currentTime = duration * (reverse ? 1 - time : time);
    }
    const timeout = setTimeout(finish, duration + 160);
    playing.set(surface, finish);
    animation?.finished.then(finish, finish);
    return true;
  }

  window.RCSweep = Object.freeze({ canPlay, play: (surface, start, reverse) => play(surface, true, start, reverse), seek, clear });

  root.addEventListener('pointerover', event => {
    if (!finePointer.matches || event.pointerType === 'touch') return;
    const surface = event.target.closest?.('[data-rc-sweep]');
    if (surface && !(event.relatedTarget instanceof Node && surface.contains(event.relatedTarget))) play(surface);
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
      play(event.target.closest?.('[data-rc-sweep]'));
    }
  });

  function cancelUnavailable() {
    for (const [surface, finish] of playing) {
      if (!canPlay(surface)) finish();
    }
    for (const surface of pinned) {
      if (!canPaint(surface)) clear(surface);
    }
  }
  function stopAll() {
    for (const finish of playing.values()) finish();
    for (const surface of pinned) clear(surface);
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

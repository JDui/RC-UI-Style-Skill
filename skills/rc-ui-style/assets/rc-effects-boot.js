(() => {
  'use strict';

  const root = document.body?.matches('.rc-ui.rc-effects')
    ? document.body
    : document.querySelector('.rc-ui.rc-effects');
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

  function canPlay(surface) {
    if (!(surface instanceof Element) || !surface.isConnected || !surface.matches('[data-rc-sweep]') ||
        surface.closest('.rc-effects') !== root) return false;
    const material = surface.closest('[data-surface]')?.dataset.surface;
    const page = document.documentElement.dataset;
    return (!material || material === 'glass') && backdropSupported &&
      !document.hidden && page.studioActive !== 'false' && page.studioMotion !== 'off' &&
      !reducedMotion.matches && !reducedTransparency.matches && !forcedColors.matches &&
      root.dataset.motion !== 'reduced' && root.dataset.performance !== 'low' &&
      root.dataset.transparency !== 'reduced' && root.dataset.rcEffectsActive !== 'false' &&
      (window.RCEffects?.isActive?.(root) !== false);
  }

  function play(surface, explicit = false) {
    if (!canPlay(surface)) return false;
    const now = performance.now();
    if (!explicit && now - (lastSweep.get(surface) ?? -Infinity) < 1200) return false;

    const previous = playing.get(surface);
    if (previous) {
      previous();
      // Commit the removal of the previous pseudo-element animation before restarting it.
      void getComputedStyle(surface, '::after').animationName;
    }
    lastSweep.set(surface, now);
    surface.dataset.sweepActive = 'true';

    // A cancelled animation can settle after its replacement has started.
    // Only the owner of the current run may clear its marker.
    function finish() {
      if (playing.get(surface) !== finish) return;
      clearTimeout(timeout);
      playing.delete(surface);
      surface.removeAttribute('data-sweep-active');
    }
    const timeout = setTimeout(finish, 1100);
    playing.set(surface, finish);
    const reflection = surface.getAnimations?.({ subtree: true }).find(animation =>
      animation.animationName === 'rc-liquid-sweep' && animation.effect?.target === surface
    );
    reflection?.finished.then(finish, finish);
    return true;
  }

  window.RCSweep = Object.freeze({ canPlay, play: surface => play(surface, true) });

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
    if (button) {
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
  }
  function stopAll() {
    for (const finish of playing.values()) finish();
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
  if (document.documentElement.hasAttribute('data-studio')) {
    preferences.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-studio-active', 'data-studio-motion']
    });
  }

  let effectsApi;
  if (root.dataset.rcManualEffects !== 'true' && window.RCEffects) effectsApi = window.RCEffects.init(root);
  window.addEventListener('pagehide', event => {
    stopAll();
    if (event.persisted) return;
    preferences.disconnect();
    effectsApi?.destroy();
  });
})();

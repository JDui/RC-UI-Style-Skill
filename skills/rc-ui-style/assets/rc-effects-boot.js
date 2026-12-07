(() => {
  'use strict';

  const root = document.body?.matches('.rc-ui.rc-effects')
    ? document.body
    : document.querySelector('.rc-ui.rc-effects');
  if (!root) return;

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)');
  let lastInput = 'pointer';
  const lastSweep = new WeakMap();
  const cleanupByElement = new WeakMap();
  const activeElements = new Set();

  function enabled() {
    return !document.hidden &&
      document.documentElement.dataset.studioActive !== 'false' &&
      document.documentElement.dataset.studioMotion !== 'off' &&
      !reducedMotion.matches &&
      !reducedTransparency.matches &&
      root.dataset.motion !== 'reduced' &&
      root.dataset.performance !== 'low' &&
      root.dataset.transparency !== 'reduced' &&
      root.dataset.rcEffectsActive !== 'false';
  }

  function stopSweep(element) {
    const cleanup = cleanupByElement.get(element);
    if (cleanup) cleanup();
  }

  function triggerSweep(element, source) {
    if (!element || !element.isConnected || !enabled()) return false;
    if (source === 'pointer' && !finePointer.matches) return false;

    const now = performance.now();
    const previous = lastSweep.get(element) ?? -Infinity;
    if (now - previous < 1200) return false;

    stopSweep(element);
    lastSweep.set(element, now);
    element.setAttribute('data-sweep-active', 'true');

    let timeoutId = 0;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      element.removeEventListener('animationend', onAnimationEnd);
      element.removeEventListener('animationcancel', onAnimationEnd);
      if (element.getAttribute('data-sweep-active') === 'true') {
        element.removeAttribute('data-sweep-active');
      }
      cleanupByElement.delete(element);
      activeElements.delete(element);
    };
    const onAnimationEnd = event => {
      if (event.target === element && event.animationName === 'rc-liquid-sweep') cleanup();
    };

    element.addEventListener('animationend', onAnimationEnd);
    element.addEventListener('animationcancel', onAnimationEnd);
    timeoutId = window.setTimeout(cleanup, 1100);
    cleanupByElement.set(element, cleanup);
    activeElements.add(element);
    return true;
  }

  root.addEventListener('pointerover', event => {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    const target = event.target instanceof Element ? event.target.closest('[data-rc-sweep]') : null;
    if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
    triggerSweep(target, 'pointer');
  }, true);

  root.addEventListener('pointerdown', event => {
    lastInput = event.pointerType === 'touch' ? 'touch' : 'pointer';
  }, true);
  root.addEventListener('keydown', () => { lastInput = 'keyboard'; }, true);
  root.addEventListener('focusin', event => {
    const target = event.target instanceof Element ? event.target.closest('[data-rc-sweep]') : null;
    if (target && lastInput === 'keyboard') triggerSweep(target, 'focus');
  }, true);

  function stopAllSweeps() {
    for (const element of [...activeElements]) stopSweep(element);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAllSweeps();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stopAllSweeps();
  });
  reducedTransparency.addEventListener('change', () => {
    if (reducedTransparency.matches) stopAllSweeps();
  });

  const preferenceObserver = new MutationObserver(() => {
    if (!enabled()) stopAllSweeps();
  });
  preferenceObserver.observe(root, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-performance', 'data-transparency', 'data-rc-effects-active']
  });

  if (document.documentElement.hasAttribute('data-studio')) {
    preferenceObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-studio-active', 'data-studio-motion']
    });
  }

  let effectsApi = null;
  if (root.dataset.rcManualEffects !== 'true' && window.RCEffects) {
    effectsApi = window.RCEffects.init(root);
  }

  window.addEventListener('pagehide', () => {
    stopAllSweeps();
    effectsApi?.destroy();
    preferenceObserver.disconnect();
  }, { once: true });
})();
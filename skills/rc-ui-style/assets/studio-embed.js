(() => {
  'use strict';
  const url = new URL(location.href);
  const routes = window.RCStudioRoutes;
  const scene = routes.fromUrl(url);
  if (!scene || url.searchParams.get('standalone') === '1') return;

  if (window.parent === window) {
    const home = new URL('../index.html', url);
    for (const key of ['theme', 'collection', 'conversation', 'view']) {
      if (url.searchParams.has(key)) home.searchParams.set(key, url.searchParams.get(key));
    }
    home.hash = scene.id;
    location.replace(home.href);
    return;
  }

  if (url.searchParams.get('studio') !== '1') return;
  const root = document.documentElement;
  const parentOrigin = url.protocol === 'file:' ? '*' : url.origin;
  const directory = new URL('.', url).href;
  let active = true;
  let route = scene.id;
  let deliveredActive;
  let deliveredRoute = scene.id;
  root.dataset.studioRoute = scene.id;
  let ready = false;

  root.dataset.studio = '';
  root.dataset.print = url.searchParams.get('print') === 'off' ? 'off' : 'on';
  root.dataset.studioActive = 'true';
  root.dataset.studioMotion = url.searchParams.get('motion') === 'off' ? 'off' : 'on';

  function deliver() {
    if (!ready) return;
    if (active !== deliveredActive) {
      deliveredActive = active;
      window.dispatchEvent(new CustomEvent('studio:visibility', { detail: { active } }));
    }
    if (active && route !== deliveredRoute) {
      deliveredRoute = route;
      window.dispatchEvent(new CustomEvent('studio:route', { detail: { id: route } }));
      root.dataset.studioRoute = route;
    }
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== url.origin) return;
    const state = event.data;
    if (state?.type !== 'rc-studio-state' ||
        typeof state.active !== 'boolean' || typeof state.motion !== 'boolean') return;
    active = state.active;
    if (typeof state.pattern === 'boolean') root.dataset.print = state.pattern ? 'on' : 'off';
    root.dataset.studioMotion = state.motion ? 'on' : 'off';
    root.dataset.studioActive = String(active);
    if (active && routes.byId.get(state.id)?.file === scene.file) route = state.id;
    deliver();
  });

  document.addEventListener('DOMContentLoaded', () => {
    ready = true;
    deliver();
    window.parent.postMessage({ type: 'rc-studio-ready' }, parentOrigin);
  }, { once: true });

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    if (link.getAttribute('href').startsWith('#')) return;
    const destination = new URL(link.href);
    if (destination.protocol !== url.protocol || destination.origin !== url.origin ||
        new URL('.', destination).href !== directory || destination.searchParams.get('standalone') === '1') return;
    const next = routes.fromUrl(destination);
    if (!next) return;
    event.preventDefault();
    window.parent.postMessage({ type: 'rc-studio-route', id: next.id }, parentOrigin);
  });
})();

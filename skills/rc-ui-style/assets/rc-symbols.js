// Meaning is the key. Navigation, cards and their detail views use the same path.
(() => {
  'use strict';
  const paths = Object.freeze({
    favorite:'M12 2C13.6 9 15 10.4 22 12C15 13.6 13.6 15 12 22C10.4 15 9 13.6 2 12C9 10.4 10.4 9 12 2Z',
    like:'M12 20.5C9.7 18.7 2.5 14.2 2.5 8.9a5.2 5.2 0 0 1 9.5-3 5.2 5.2 0 0 1 9.5 3c0 5.3-7.2 9.8-9.5 11.6Z',
    pin:'m15 3 6 6-2 2-2-.4-4.4 5.5-1 3.1-6.8-6.8 3.1-1 5.5-4.4-.4-2Z M8.2 15.8 3 21',
    bookmark:'M6 3.5h12a1 1 0 0 1 1 1v16.4L12 16l-7 4.9V4.5a1 1 0 0 1 1-1Z',
    filter:'M3 4.5h18l-7 8v6l-4 2v-8Z',
    share:'M12 15V3m-5 5 5-5 5 5M5 12H4v8h16v-8h-1',
    attach:'M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M3 17l5-5 4 4 5-6 4 4M19 2v6m-3-3h6M10.6 8a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0',
    send:'M21 3 2.5 10.5l8 3 3 8L21 3Zm0 0L10.5 13.5',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    more:'M4 12h.01 M12 12h.01 M20 12h.01',
    close:'m6 6 12 12M18 6 6 18'
  });
  const NS = 'http://www.w3.org/2000/svg';
  function draw(svg,key) {
    if (!Object.hasOwn(paths,key)) return;
    const path = document.createElementNS(NS,'path');
    path.setAttribute('d',paths[key]);
    if (key === 'more') path.setAttribute('stroke-width','3.5');
    svg.replaceChildren(path);
    svg.classList.add('rc-symbol');
    svg.dataset.symbol = key;
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    return svg;
  }
  function create(key) {
    return draw(document.createElementNS(NS,'svg'),key);
  }
  // Animate the glyph alone. Hit boxes and text baselines never move.
  const feedback = new WeakMap();
  function pulse(button) {
    const icon = button?.querySelector('.rc-symbol');
    if (!icon?.animate || document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches ||
        button.closest('[data-motion="reduced"],[data-performance="low"],[data-studio-motion="off"]')) return;
    const selected = button.getAttribute('aria-pressed') === 'true';
    const prev = feedback.get(icon);
    const from = getComputedStyle(icon).transform;
    prev?.cancel();
    const accent = {favorite:'rotate(13deg) scale(1.14)', like:'scale(1.16)',
      bookmark:'translateY(2px)', pin:'translate(-1.5px,1.5px)'};
    const middle = selected ? accent[icon.dataset.symbol] : 'scale(.86)';
    const motion = icon.animate([{transform:from},{transform:middle || 'scale(1.08)',offset:.38},
      {transform:'none'}], {duration:selected ? 275 : 175,easing:'cubic-bezier(.24,.72,.26,1)'});
    feedback.set(icon,motion);
  }
  document.querySelectorAll('svg[data-symbol]').forEach(svg => draw(svg,svg.dataset.symbol));
  window.RCSymbols = Object.freeze({create,draw,pulse});
})();

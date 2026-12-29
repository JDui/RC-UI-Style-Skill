(() => {
  const desktop = matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine)');
  let active;
  function close() {
    active?.();
    active = null;
  }
  window.addEventListener('blur', close);
  document.addEventListener('visibilitychange', close);
  desktop.addEventListener('change', close);
  document.addEventListener('pointerdown', close, true);
  document.addEventListener('keydown', close, true);

  window.rcCover = { close, bind(button, sources, enabled) {
    const cover = button.firstElementChild;
    const extras = [...new Set(sources)].filter(src => src && src !== cover.getAttribute('src')).slice(0, 3);
    if (!extras.length) return;
    let timer, cleanup;
    function trim() {
      button.querySelectorAll('.rc-extra').forEach(node => node.remove());
      delete button.dataset.tiles;
    }
    function leave() {
      clearTimeout(timer);
      button.classList.remove('rc-previewable');
      if (active === leave) active = null;
      if (!button.classList.contains('rc-expanded')) return;
      button.classList.remove('rc-expanded');
      cleanup = setTimeout(trim, 190);
    }
    button.addEventListener('pointerenter', event => {
      close();
      if (event.pointerType !== 'mouse' || !desktop.matches || !enabled()) return;
      button.classList.add('rc-previewable');
      active = leave;
      timer = setTimeout(() => {
        if (!button.isConnected || !button.matches(':hover') || !enabled() || !cover.naturalWidth) return leave();
        clearTimeout(cleanup);
        button.dataset.tiles = extras.length + 1;
        for (const src of extras) {
          const img = new Image();
          img.className = 'rc-extra';
          img.alt = '';
          img.decoding = 'async';
          img.onerror = () => { if (img.isConnected) leave(); };
          img.src = src;
          button.append(img);
        }
        void button.offsetWidth;
        button.classList.add('rc-expanded');
      }, 375);
    });
    button.addEventListener('pointerleave', leave);
    button.addEventListener('pointercancel', leave);
  }};
})();

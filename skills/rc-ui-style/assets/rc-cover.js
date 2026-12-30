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
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.rc-delete-actions')) close();
  }, true);
  document.addEventListener('keydown', event => {
    if (!event.target.closest('.rc-delete-actions')) close();
  }, true);

  window.rcCover = { close, bind(button, sources, enabled) {
    const card = button.closest('.photo-card') || button;
    const cover = button.firstElementChild;
    const extras = [...new Set(sources)].filter(src => src && src !== cover.getAttribute('src')).slice(0, 3);
    if (!extras.length) return;
    let timer, cleanup, generation=0;
    function trim() {
      button.querySelectorAll('.rc-extra').forEach(node => node.remove());
      delete button.dataset.tiles;
    }
    function leave() {
      generation++;
      clearTimeout(timer);
      if (card.classList.contains('rc-removed')) return;
      button.classList.remove('rc-previewable');
      if (active === leave) active = null;
      if (!button.classList.contains('rc-expanded')) return;
      button.classList.remove('rc-expanded');
      cleanup = setTimeout(trim, 190);
    }
    button.addEventListener('pointerenter', event => {
      if (active === leave && button.classList.contains('rc-expanded')) return;
      close();
      if (event.pointerType !== 'mouse' || !desktop.matches || !enabled()) return;
      button.classList.add('rc-previewable');
      active = leave;
      const token=++generation;
      timer = setTimeout(async () => {
        if (!button.isConnected || !button.matches(':hover') || !enabled() || !cover.naturalWidth) return leave();
        const photos=extras.map(src=>{
          const img=new Image();
          img.alt='';
          img.className='rc-extra';
          img.src=src;
          return img;
        });
        try {
          await Promise.all(photos.map(img=>img.decode()));
        } catch {
          if(token===generation)leave();
          return;
        }
        if(token!==generation || active!==leave)return;
        if (!button.isConnected || !button.matches(':hover') || !enabled() || card.classList.contains('rc-removed'))return leave();
        clearTimeout(cleanup);
        button.dataset.tiles=photos.length+1;
        button.append(...photos);
        void button.offsetWidth;
        button.classList.add('rc-expanded');
      }, 375);
    });
    card.addEventListener('pointerleave', leave);
    button.addEventListener('rc-restored', leave);
    button.addEventListener('pointercancel', leave);
  }};
})();

(() => {
  const resetButton = document.querySelector('#restore-demo');
  const pending = new Map();
  const grid = document.querySelector('#photo-grid');
  const reduced = () => document.hidden || document.body.dataset.motion === 'reduced' ||
    document.documentElement.dataset.studioMotion === 'off' ||
    document.body.dataset.performance === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bin = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>';
  function turn(card, back, reverse = false) {
    if (reduced() || !card.animate) return Promise.resolve();
    const timing = {duration: reverse ? 320 : 390, direction: reverse ? 'reverse' : 'normal'};
    const flat = 'perspective(960px) scale(1) rotateY(0deg)';
    const edge = 'perspective(960px) scale(.944) rotateY(';
    const spin = card.animate([
      {transform:flat,easing:'cubic-bezier(.45,0,.78,.56)'},
      {transform:edge+'-90deg)',offset:.45,easing:'steps(1,end)'},
      {transform:edge+'90deg)',offset:.451,easing:'cubic-bezier(.16,.7,.26,1)'},
      {transform:flat}
    ], timing);
    for (const node of card.children) {
      const front = node !== back;
      node.animate([
        {visibility:front?'visible':'hidden',easing:'steps(1,end)'},
        {visibility:front?'hidden':'visible',offset:.451},
        {visibility:front?'hidden':'visible'}
      ], timing);
    }
    return spin.finished.catch(() => {});
  }
  function mount(card, item, fresh) {
    const open = card.querySelector('.photo-open');
    const caption = card.querySelector('.photo-caption');
    const paused = open.getAnimations({subtree:true}).filter(a => a.playState === 'running');
    paused.forEach(a => a.pause());
    card.classList.add('rc-removed');
    open.inert = caption.inert = true;
    const back = document.createElement('div');
    back.className = 'rc-delete-back';
    back.innerHTML = '<img alt="">'+bin+'<span role="status">删除中</span><button type="button"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M8 4 3 9l5 5M3 9h8a6 6 0 0 1 6 6"/></svg><span>撤销</span></button>';
    const art = back.querySelector('img');
    art.src = item.src;
    art.style.animationDelay = Math.min(0,item.start-Date.now())+'ms';
    const undo = back.querySelector('button');
    undo.setAttribute('aria-label','撤销删除 '+item.name);
    card.append(back);
    function expire() {
      art.remove();
      back.classList.add('expired');
      back.querySelector('span').textContent = '已删除';
      if (undo === document.activeElement) document.querySelector('#gallery-title').focus({preventScroll:true});
      undo.disabled = true;
    }
    function schedule() {
      clearTimeout(item.timer);
      const left = item.start+10000-Date.now();
      if (left <= 0) return expire();
      item.timer = setTimeout(schedule,left);
    }
    schedule();
    if (fresh) turn(card,back).then(() => {
      if (card.isConnected && document.activeElement === document.body) undo.focus({preventScroll:true});
    });
    undo.onclick = async () => {
      if (item !== pending.get(card.dataset.id) || undo.disabled) return;
      if (Date.now() >= item.start+10000) return expire();
      clearTimeout(item.timer);
      pending.delete(card.dataset.id);
      resetButton.hidden = !pending.size;
      undo.disabled = true;
      await turn(card,back,true);
      back.remove();
      card.classList.remove('rc-removed');
      open.inert = caption.inert = false;
      paused.forEach(a => a.play());
      window.rcCover.close();
      open.dispatchEvent(new Event('rc-restored'));
      if (card.isConnected) open.focus({preventScroll:true});
    };
  }
  let cancel;
  document.addEventListener('pointerdown',e => {
    if (!e.target.closest('.rc-delete-actions')) cancel?.();
  },true);
  document.addEventListener('keydown',e => { if (e.key === 'Escape') cancel?.(); });
  function bind(card,photo,selection) {
    const open = card.querySelector('.photo-open');
    const actions = document.createElement('div');
    actions.className = 'rc-delete-actions';
    actions.innerHTML = '<button type="button" class="rc-cancel" aria-label="取消删除" hidden>×</button><button type="button" class="rc-trash">'+bin+'</button>';
    const button = actions.lastElementChild, dismiss = actions.firstElementChild;
    const favorite = card.querySelector('.favorite-button');
    favorite.before(actions);
    actions.prepend(favorite);
    function setConfirm(on) {
      favorite.hidden = on;
      dismiss.hidden = !on;
      actions.classList.toggle('confirming',on);
      button.setAttribute('aria-label',(on?'确认删除 ':'删除 ')+photo.name);
      button.innerHTML = on ? '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m3 10 5 5 9-10"/></svg>' : bin;
      cancel = on ? () => setConfirm(false) : null;
    }
    dismiss.onclick = () => { setConfirm(false); button.focus(); };
    button.setAttribute('aria-label','删除 '+photo.name);
    button.hidden = selection;
    button.onclick = () => {
      if (dismiss.hidden) { cancel?.(); setConfirm(true); return; }
      setConfirm(false);
      const item = {start:Date.now(),src:open.firstElementChild.currentSrc || photo.src,name:photo.name};
      pending.set(photo.id,item);
      resetButton.hidden = false;
      mount(card,item,true);
    };
    if (pending.has(photo.id)) mount(card,pending.get(photo.id),false);
  }
  function layout() {
    const w = grid.clientWidth;
    const cols = innerWidth <= 760 ? Math.max(2,Math.min(4,Math.floor((w+8)/184))) :
      Math.max(1,Math.min(document.body.dataset.density === 'compact'?6:5,Math.floor((w+18)/228)));
    grid.style.gridTemplateColumns = 'repeat('+cols+',minmax(0,1fr))';
  }
  const resize = new ResizeObserver(layout);
  resize.observe(grid);
  window.RCCardDelete = {bind,layout,has:id => pending.has(id),reset:() => {
    cancel?.();
    pending.forEach(item => clearTimeout(item.timer));
    pending.clear();
    resetButton.hidden = true;
  }};
})();

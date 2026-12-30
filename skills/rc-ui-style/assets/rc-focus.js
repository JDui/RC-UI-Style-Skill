// Reveal the background defocus from the *final dialog center*, not the
// pointer. The same path works for keyboard use and dialogs placed by RCBar.
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const opaque = matchMedia('(prefers-reduced-transparency: reduce)');
  const contrast = matchMedia('(forced-colors: active), (prefers-contrast: more)');
  const blur = CSS.supports('backdrop-filter:blur(1px)') || CSS.supports('-webkit-backdrop-filter:blur(1px)');
  const field = document.createElement('div');
  field.className = 'rc-focus-field';
  field.setAttribute('aria-hidden','true');
  field.inert = true;
  field.hidden = true;
  body.append(field);
  let target, child, exit, pending, lastSent = false;
  const stack = [];
  const flyout = document.querySelector('[data-rc-flyout]');

  function staticMode() {
    return body.dataset.performance === 'low' || contrast.matches || reduce.matches ||
      body.dataset.motion === 'reduced' || root.dataset.studioMotion === 'off';
  }
  function prepare(dialog) {
    dialog.dataset.rcFocus = staticMode() ? 'static' : 'animated';
  }
  // showModal() can synchronously lay out the focused control. Apply the
  // starting style before that happens, including for dynamically built menus.
  document.addEventListener('beforetoggle', event => {
    if (event.newState === 'open' && event.target.localName === 'dialog') prepare(event.target);
  },true);
  for (const dialog of document.querySelectorAll('dialog')) prepare(dialog);
  function closeField(immediate) {
    if (field.hidden || (!immediate && !field.hasAttribute('data-active'))) return;
    field.removeAttribute('data-active');
    // The closing transition owns cleanup. A reversal cancels that ownership
    // even on busy frames or when the tab is put to sleep.
    const fade = !immediate && field.getAnimations?.().find(a => a.transitionProperty === 'opacity');
    if (!fade) {
      field.hidden = true;
      return;
    }
    exit = fade;
    const finish = () => {
      if (exit !== fade) return;
      exit = null;
      field.hidden = true;
    };
    fade.finished.then(finish,finish);
  }

  function showField(x,y,flat,still,cutout) {
    exit = null;
    // The feather must clear even the farthest corner in a wide, short window.
    const radius = Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y));
    const feather = Math.min(260, Math.max(88, radius*.24));
    const style = field.style;
    style.setProperty('--rc-x', x+'px');
    style.setProperty('--rc-y', y+'px');
    style.setProperty('--rc-distance', (radius+feather+2)+'px');
    style.setProperty('--rc-softness', feather+'px');
    if (cutout) {
      const a = cutout.left+'px', b = cutout.top+'px';
      const c = cutout.right+'px', d = cutout.bottom+'px';
      style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${a} ${b},${a} ${d},${c} ${d},${c} ${b},${a} ${b})`;
    } else style.removeProperty('clip-path');
    field.toggleAttribute('data-flat',flat);
    field.toggleAttribute('data-static',still);
    if (field.hidden) {
      field.hidden = false;
      if (!still) void field.offsetWidth;
    }
    field.setAttribute('data-active','');
  }

  // A same-origin Studio scene owns its own pixels. Its parent paints just
  // the remaining chrome, never another blur over the frame or its dialog.
  function surround(detail) {
    const frame = window.frameElement;
    if (!frame?.matches('iframe.scene-frame') || (!lastSent && !detail)) return;
    lastSent = !!detail;
    frame.dispatchEvent(new CustomEvent('rc:surround',{bubbles:true,detail}));
  }
  function sync() {
    pending = 0;
    const hidden = document.hidden || root.dataset.studioActive === 'false';
    const low = body.dataset.performance === 'low';
    const still = staticMode();
    const flat = !blur || low || contrast.matches || opaque.matches || body.dataset.transparency === 'reduced';
    while (stack.length && !stack.at(-1).matches(':modal')) stack.pop();
    const modal = stack.at(-1);
    for (const layer of document.querySelectorAll('dialog[data-rc-obscured]')) {
      if (!modal || layer === modal || !layer.matches(':modal')) delete layer.dataset.rcObscured;
    }
    for (const layer of stack) {
      if (layer !== modal && layer.matches(':modal')) layer.dataset.rcObscured = flat ? 'flat' : 'blur';
    }
    const panel = flyout?.closest('details[open]') && getComputedStyle(flyout).position === 'absolute' ? flyout : null;
    const next = hidden ? null : (modal || panel);
    if (target !== next) {
      resize.disconnect();
      target = next;
      if (target) resize.observe(target);
    }
    if (!target) {
      surround(null);
      if (!hidden && child?.frame.isConnected && !child.frame.closest('[hidden],[inert]')) {
        const {frame,detail} = child;
        const rect = frame.getBoundingClientRect();
        showField(rect.left+detail.u*rect.width,rect.top+detail.v*rect.height,
          flat || detail.flat,still || detail.still,rect);
      } else closeField(hidden || still);
      return;
    }
    if (modal) prepare(modal);
    const rect = target.getBoundingClientRect();
    const x = rect.left + rect.width/2, y = rect.top + rect.height/2;
    showField(x,y,flat,still);
    surround({u:x/innerWidth,v:y/innerHeight,flat,still});
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(sync);
  }
  const resize = new ResizeObserver(schedule);
  const changes = new MutationObserver(records => {
    for (const {target:el,attributeName} of records) {
      if (attributeName !== 'open' || el.localName !== 'dialog') continue;
      const i = stack.indexOf(el);
      if (i >= 0) stack.splice(i,1);
      if (el.matches(':modal')) stack.push(el);
    }
    sync();
  });
  changes.observe(body,{subtree:true, attributes:true, attributeFilter:['open']});
  const prefs = new MutationObserver(sync);
  prefs.observe(body,{attributes:true, attributeFilter:['data-motion','data-transparency','data-performance']});
  prefs.observe(root,{attributes:true, attributeFilter:['data-studio-motion','data-studio-active']});
  for (const q of [reduce,opaque,contrast]) q.addEventListener('change',sync);
  document.addEventListener('rc:surround',event => {
    if (!event.target.matches('iframe.scene-frame')) return;
    if (event.detail) child = {frame:event.target,detail:event.detail};
    else if (child?.frame === event.target) child = null;
    sync();
  });
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('resize',schedule);
  if (flyout) window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('pagehide',() => {surround(null);closeField(true);});
  window.addEventListener('pageshow',sync);
  stack.push(...document.querySelectorAll('dialog:modal'));
  sync();
})();

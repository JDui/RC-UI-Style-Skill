// A single row with an overflow panel. Lower numbered groups fold first.
// Keep the original controls and listeners, including during a resize.
(() => {
  'use strict';
  const instances = new WeakMap();
  let serial = 0;

  function mount(bar, label = '更多操作') {
    if (instances.has(bar)) return instances.get(bar);
    const controller = new AbortController();
    const on = (node, name, handler, options) =>
      node.addEventListener(name, handler, { ...options, signal: controller.signal });
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'rc-overflow-toggle';
    more.title = label;
    more.setAttribute('aria-label', label);
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-haspopup', 'dialog');
    more.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.55"/><circle cx="10" cy="10" r="1.55"/><circle cx="16" cy="10" r="1.55"/></svg>';
    const popup = document.createElement('dialog');
    popup.className = 'rc-overflow';
    popup.id = 'rc-overflow-' + (++serial);
    popup.setAttribute('aria-label', label);
    more.setAttribute('aria-controls', popup.id);
    const items = [...bar.children].map(node => {
      const anchor = document.createComment('rc-bar');
      node.before(anchor);
      return {node, anchor, width:0, priority:Number(node.dataset.rcPriority) || 0};
    });
    const ranks = [...new Set(items.map(item => item.priority).filter(Boolean))].sort((a,b) => a-b);
    bar.classList.add('rc-bar');
    bar.append(more, popup);
    let pending = 0;
    let composing = false;

    function position() {
      if (!popup.open) return;
      const box = more.getBoundingClientRect();
      const top = box.bottom + 5;
      const below = innerHeight - top - 8;
      const above = box.top - 13;
      const up = below < 200 && above > below;
      popup.style.right = Math.max(8, Math.min(innerWidth - popup.offsetWidth - 8, innerWidth - box.right)) + 'px';
      popup.style.top = up ? 'auto' : Math.max(8,top) + 'px';
      popup.style.bottom = up ? innerHeight - box.top + 5 + 'px' : 'auto';
      popup.style.maxHeight = Math.max(80, Math.min(innerHeight - 16, up ? above : below)) + 'px';
    }
    function open() {
      if (popup.open || more.hidden) return;
      popup.showModal();
      more.setAttribute('aria-expanded','true');
      position();
    }
    function restore(item) {
      item.anchor.after(item.node);
    }
    function layout() {
      if (pending) cancelAnimationFrame(pending);
      pending = 0;
      if (!bar.clientWidth) {
        if (popup.open) popup.close();
        return;
      }
      const style = getComputedStyle(bar);
      const gap = parseFloat(style.columnGap) || 0;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const available = bar.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const trigger = parseFloat(style.getPropertyValue('--rc-hit')) || 28;
      // Read natural widths in one batch. Flexible slots declare a minimum budget in rem.
      for (const item of items) {
        if (item.node.parentNode === bar) {
          const reserve = Number(item.node.dataset.rcReserve);
          if (!item.node.getClientRects().length) item.width = 0;
          else if (reserve) item.width = reserve * rem;
          else {
            const box = getComputedStyle(item.node);
            item.width = box.boxSizing === 'border-box' ? parseFloat(box.width) || item.node.offsetWidth : item.node.offsetWidth;
          }
        }
      }
      let used = -gap;
      for (const item of items) if (item.width) used += item.width + gap;
      let level = 0;
      if (used > available) {
        used += trigger + gap;
        for (const rank of ranks) {
          level = rank;
          for (const item of items) if (item.priority === rank && item.width) used -= item.width + gap;
          if (used <= available) break;
        }
      }
      const focused = document.hasFocus() ? document.activeElement : null;
      const inMenu = popup.contains(focused);
      const moveFocus = items.find(item => item.node.contains(focused));
      const folded = item => item.priority && item.priority <= level;
      const focusToBar = inMenu && moveFocus && !folded(moveFocus);
      const focusToMenu = !inMenu && moveFocus && folded(moveFocus);
      // Never detach an in-progress IME target.
      if (composing && (focusToBar || focusToMenu)) return;
      const selection = (focusToBar || focusToMenu) && focused.selectionStart != null
        ? [focused.selectionStart,focused.selectionEnd,focused.selectionDirection] : null;
      if (popup.open && (!level || focusToBar)) popup.close();
      for (const item of items) {
        if (folded(item)) {
          if (item.node.parentNode !== popup) {
            const next = items.slice(items.indexOf(item)+1).find(entry => entry.node.parentNode === popup);
            popup.insertBefore(item.node, next?.node || null);
          }
        } else if (item.node.parentNode === popup) restore(item);
      }
      if (focused === more && !level) {
        const target = items.find(item => item.priority && !item.node.disabled)?.node;
        (target?.matches('button,a,input,select') ? target : target?.querySelector('button,a,input,select'))?.focus({preventScroll:true});
      }
      more.hidden = !level;
      if (bar.dataset.rcLevel !== String(level)) bar.dataset.rcLevel = String(level);
      if (focusToMenu) open();
      if (focusToBar || focusToMenu) focused.focus({preventScroll:true});
      if (selection) focused.setSelectionRange(...selection);
      position();
    }
    function request() {
      if (!pending) pending = requestAnimationFrame(layout);
    }
    on(more,'click',open);
    on(popup,'close',() => more.setAttribute('aria-expanded',String(popup.open)));
    on(popup,'click',event => {
      const box = popup.getBoundingClientRect();
      if (event.target === popup && (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom)) popup.close();
      if (event.target.closest('button,a') && !event.defaultPrevented) popup.close();
    });
    on(bar,'compositionstart',() => { composing = true; });
    on(bar,'compositionend',() => { composing = false; request(); });
    on(window,'resize',request);
    on(window,'studio:visibility',event => { if (!event.detail.active) popup.close(); });
    const size = new ResizeObserver(layout);
    size.observe(bar);
    const observer = new ResizeObserver(request);
    for (const item of items) observer.observe(item.node);
    const instance = {
      layout,
      destroy() {
        controller.abort();
        observer.disconnect();
        size.disconnect();
        cancelAnimationFrame(pending);
        if (popup.open) popup.close();
        for (const item of items) {
          if (item.node.parentNode === popup) restore(item);
          item.anchor.remove();
        }
        more.remove();
        popup.remove();
        bar.classList.remove('rc-bar');
        delete bar.dataset.rcLevel;
        instances.delete(bar);
      }
    };
    instances.set(bar,instance);
    layout();
    return instance;
  }
  // A command can invalidate the focused row after its filter moved to the panel.
  function focusTarget(control) {
    const closed = control.closest('.rc-overflow:not([open])');
    return closed ? closed.parentElement.querySelector(':scope > .rc-overflow-toggle') : control;
  }
  window.RCBar = Object.freeze({ mount, focusTarget });
})();

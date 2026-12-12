// Resize the actual scene once. Only the preview wrapper scales to fit the desk.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const desk = get('studio-main');
  const viewport = get('viewport');
  const picker = get('size-picker');
  const toggle = get('size-toggle');
  const reset = get('size-reset');
  const width = get('size-width'), height = get('size-height');
  const presets = [
    ['手机', 390, 844], ['横屏', 844, 390],
    ['小窗', 640, 480], ['平板', 768, 1024],
    ['方形', 900, 900], ['笔记本', 1280, 720],
    ['桌面', 2560, 1440], ['超宽屏', 3440, 1440]
  ];
  let size = null;

  function fit() {
    if (!size) return;
    const [w, h] = size;
    const scale = Math.min(1, Math.max(1, desk.clientWidth - 24) / w, Math.max(1, desk.clientHeight - 24) / h);
    viewport.style.setProperty('--fit', scale);
    get('size-scale').textContent = '当前 ' + Math.round(scale * 100) + '%';
  }
  function apply(next) {
    size = next;
    if (picker.open) picker.close();
    desk.classList.toggle('preview', !!size);
    if (size) {
      viewport.style.width = size[0] + 'px';
      viewport.style.height = size[1] + 'px';
      fit();
    } else {
      viewport.style.removeProperty('width');
      viewport.style.removeProperty('height');
      viewport.style.removeProperty('--fit');
      get('size-scale').textContent = '';
    }
    const label = size ? size.join(' × ') : '自适应';
    get('size-label').textContent = label;
    toggle.title = '预览场景尺寸 · ' + label;
    toggle.setAttribute('aria-label', toggle.title);
    toggle.dataset.preview = String(!!size);
    reset.hidden = !size;
    toggle.focus({preventScroll:true});
  }
  const buttons = presets.map(([label,w,h]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label + ' ' + w + ' × ' + h);
    button.innerHTML = '<span>' + label + '</span><span class="dimensions"><span>' +
      w + '</span> × <span>' + h + '</span></span>';
    button.addEventListener('click', () => apply([w,h]));
    get('presets').append(button);
    return button;
  });
  toggle.addEventListener('click', () => {
    // The automatic workspace may be smaller than a custom preview in a short window.
    width.value = Math.max(+width.min, Math.min(+width.max, viewport.clientWidth));
    height.value = Math.max(+height.min, Math.min(+height.max, viewport.clientHeight));
    buttons.forEach((button,i) => {
      button.setAttribute('aria-pressed', String(!!size && presets[i][1] === size[0] && presets[i][2] === size[1]));
    });
    get('size-auto').setAttribute('aria-pressed', String(!size));
    picker.showModal();
  });
  get('size-swap').addEventListener('click', () => {
    [width.value, height.value] = [height.value, width.value];
  });
  get('size-form').addEventListener('submit', event => {
    event.preventDefault();
    apply([width.valueAsNumber, height.valueAsNumber]);
  });
  for (const button of [reset, get('size-auto')]) button.addEventListener('click', () => apply(null));
  new ResizeObserver(fit).observe(desk);
  for (const dialog of document.querySelectorAll('.picker')) {
    dialog.querySelector('.picker-head button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }
})();

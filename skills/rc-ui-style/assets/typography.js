(() => {
  'use strict';
  const root = document.body;
  const sample = document.querySelector('#current-sample');
  const bodyText = document.querySelector('#current-body');
  const size = document.querySelector('#type-size');
  const leading = document.querySelector('#type-leading');
  const weight = document.querySelector('#type-weight');
  const sizeOutput = document.querySelector('#size-output');
  const leadingOutput = document.querySelector('#leading-output');
  const status = document.querySelector('#type-status');
  const themeInputs = [...document.querySelectorAll('input[name="theme"]')];
  let resizeFrame = 0;
  if (document.documentElement.hasAttribute('data-studio')) {
    document.querySelector('.intro').append(document.querySelector('.theme-control'));
    document.querySelector('.topbar').hidden = true;
  }
  window.RCBar.mount(document.querySelector('.control-panel'), '更多正文设置');
  for (const row of document.querySelectorAll('.readouts .rc-measure')) {
    const input = row.querySelector('input');
    const unit = row.querySelector('.rc-type-unit').textContent;
    const output = row.querySelector('output');
    const format = () => {
      const value = input.valueAsNumber;
      const text = unit === 'K' ? value.toLocaleString('en-US') : value.toFixed(2).replace('-', '−');
      output.value = text;
      input.setAttribute('aria-valuetext', text + ' ' + unit);
    };
    input.addEventListener('input', format);
    format();
  }

  function updateEnvironment() {
    const style = getComputedStyle(bodyText);
    document.querySelector('#computed-style').textContent = `${style.fontSize} / ${style.lineHeight} · 字重 ${style.fontWeight}`;
    document.querySelector('#font-stack').textContent = style.fontFamily;
    document.querySelector('#viewport-info').textContent = `${innerWidth} × ${innerHeight} CSS px · DPR ${devicePixelRatio}`;
  }

  function updatePreview() {
    const pixels = Number(size.value);
    const ratio = Number(leading.value);
    sample.style.setProperty('--sample-size', `${pixels / 16}rem`);
    sample.style.setProperty('--sample-leading', String(ratio));
    sample.style.setProperty('--sample-weight', weight.value);
    const actualSize = Number.parseFloat(getComputedStyle(bodyText).fontSize);
    sizeOutput.value = `${Number(actualSize.toFixed(2))} px`;
    size.setAttribute('aria-valuetext', `${Number(actualSize.toFixed(2))} CSS 像素`);
    leadingOutput.value = ratio.toFixed(2);
    updateEnvironment();
  }

  function setTheme(value) {
    root.dataset.theme = value;
    themeInputs.forEach(input => { input.checked = input.value === value; });
  }

  [size, leading, weight].forEach(input => input.addEventListener('input', updatePreview));
  themeInputs.forEach(input => input.addEventListener('change', () => {
    if (input.checked) setTheme(input.value);
  }));
  document.querySelector('#reset-type').addEventListener('click', () => {
    size.value = '15';
    leading.value = '1.7';
    weight.value = '400';
    updatePreview();
    status.textContent = `已恢复正文默认值：${sizeOutput.value}、1.7 行高、400 字重。`;
  });
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(updatePreview);
  });
  setTheme(root.dataset.theme);
  updatePreview();
  document.fonts.ready.then(() => {
    updateEnvironment();
    root.dataset.ready = 'true';
  });
})();

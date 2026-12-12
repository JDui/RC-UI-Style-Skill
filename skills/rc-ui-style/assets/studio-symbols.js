(() => {
  'use strict';
  const symbols = window.RCSymbols;
  const dialog = document.getElementById('symbol-dialog');
  const actions = document.getElementById('symbol-actions');
  const options = document.getElementById('symbol-options');
  const opener = document.getElementById('symbol-open');
  const dictionary = [
    ['favorite','收藏','四芒星','将内容加入个人收藏。'],
    ['like','喜欢','爱心','表达对内容的喜爱。'],
    ['pin','置顶','图钉','将条目固定在列表顶部。'],
    ['bookmark','稍后看','书签','保留阅读位置，稍后继续。'],
    ['filter','筛选','漏斗','限制列表中显示的内容。'],
    ['share','分享','向上箭头','将内容发送到其他位置。'],
    ['download','下载','向下箭头','将文件保存到本地。'],
    ['more','更多','水平三点','打开同组的次要操作。']
  ];
  let selected = 'favorite';
  function show(key) {
    selected = key;
    const [,,shape,meaning] = dictionary.find(([id]) => id === key);
    for (const button of options.children) button.setAttribute('aria-pressed',String(button.dataset.key === key));
    for (const svg of dialog.querySelectorAll('figure svg')) {
      if (svg.dataset.symbol === key) continue;
      symbols.draw(svg,key);
      if (dialog.open) symbols.pulse(svg.parentElement);
    }
    document.getElementById('symbol-caption').textContent = shape + ' · ' + meaning;
  }
  function make(key,label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = key;
    button.title = label;
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed','false');
    const caption = document.createElement('span');
    caption.textContent = label;
    button.append(symbols.create(key),caption);
    return button;
  }
  for (const [key,label] of dictionary) {
    const sample = make(key,label);
    sample.addEventListener('click',() => {
      show(key);
      symbols.pulse(sample);
    });
    options.append(sample);
    if (['favorite','like','pin','bookmark'].includes(key)) {
      const toggle = make(key,label);
      toggle.addEventListener('click',() => {
        selected = key;
        toggle.setAttribute('aria-pressed',String(toggle.getAttribute('aria-pressed') !== 'true'));
        symbols.pulse(toggle);
      });
      actions.append(toggle);
    }
  }
  opener.addEventListener('click',() => {
    show(selected);
    dialog.showModal();
  });
  document.getElementById('symbol-close').addEventListener('click',() => dialog.close());
  dialog.addEventListener('click',event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
})();

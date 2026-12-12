// Playwright evaluates this probe only after fonts, layout and transitions have settled.
() => {
  const one = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => [...root.querySelectorAll(s)].filter(e => e.getClientRects().length);
  const box = e => (typeof e === 'string' ? one(e) : e).getBoundingClientRect();
  const x = e => box(e).left + box(e).width / 2;
  const y = e => box(e).top + box(e).height / 2;
  const problems = [];
  function same(name, ...values) {
    if (!(Math.max(...values) - Math.min(...values) <= 1)) problems.push([name, ...values]);
  }
  function fits(element) {
    if (element.scrollWidth > element.clientWidth + 1)
      problems.push([element.id || element.className || element.textContent, element.scrollWidth, element.clientWidth]);
  }
  const bar = box('.chrome');
  const buttons = all('.chrome > :is(button,a),.location > button');
  const last = buttons.at(-1);
  const start = box('.location').left;
  const end = box(last).right;
  const overview = one('.overview');
  const scroll = one('.preview') ? 0 : overview.offsetWidth - overview.clientWidth;
  same('bar insets', start - bar.left, bar.right - end - scroll);
  same('bar centers', y('.chrome'), ...buttons.map(y));
  for (const target of buttons) {
    same('bar icon center', y(target), y(one('svg',target)));
    fits(target);
  }
  fits(one('.chrome'));
  const popup = one('dialog[open]');
  if (popup) {
    fits(popup);
    const bounds = box(popup);
    if (bounds.top < 0 || bounds.left < 0 || bounds.bottom > innerHeight + 1 || bounds.right > innerWidth + 1)
      problems.push(['popup outside window', bounds.toJSON()]);
    if (popup.matches('.rc-overflow')) {
      same('more trailing edge', bounds.right, end);
      const actions = all('button,a',popup);
      same('more icon column', ...actions.map(e => x(one('svg',e))));
      for (const action of actions) {
        same('more inset', box(one('svg',action)).left - box(action).left, 10);
        fits(action);
      }
    } else {
      const head = one('.picker-head',popup);
      same('heading start', box(head).left, box(one('strong',head)).left);
      same('close end', box(head).right, box(one('button',head)).right);
      same('heading center', y(one('strong',head)), y(one('button',head)));
      if (popup.id === 'scene-picker') {
        same('scene start', bounds.left, start);
        same('groups start', box(head).left, box('#tab-overview').left, ...all('.group-title',popup).map(e => box(e).left));
        same('groups end', box(head).right, box('#tab-overview').right);
        for (const e of all('.tab span',popup)) fits(e);
      } else {
        const presets = all('#presets button');
        const form = box('#size-form');
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const cols = form.width >= 12 * rem ? 2 : 1;
        const inputs = ['#size-width','#size-height'];
        const minHit = matchMedia('(pointer:coarse)').matches ? 44 : 32;
        for (const control of all('button,input', popup)) {
          if (box(control).height < minHit || box(control).width < minHit)
            problems.push(['target size', control.id || control.textContent, box(control).toJSON()]);
        }
        const actions = ['#size-swap','.apply'];
        same('viewport end', bounds.right, end);
        same('first edge', form.left, box(inputs[0]).left, box(presets[0]).left);
        same('last edge', form.right, box(actions[1]).right, box(presets.at(-1)).right);
        same('field width', ...inputs.map(s => box(s).width));
        same('slot width', ...actions.map(s => box(s).width));
        same('row height', ...[...inputs,...actions,...presets,'#size-auto'].map(e => box(e).height));
        for (const side of ['left','right'])
          same('form ' + side, form[side], box(head)[side], box('#size-auto')[side], box('#size-form p')[side]);
        for (let i = 0; i < 2; i++) {
          const field = box(inputs[i]), action = box(actions[i]);
          same('field start', field.left, box(one(inputs[i]).parentElement).left, box(presets[i]).left);
          same('action end', action.right, box(presets[i]).right);
          same('action center', y(inputs[i]), y(actions[i]));
          same('pair gap', action.left - field.right, 6);
        }
        if (cols === 2) {
          same('field top', box(inputs[0]).top, box(inputs[1]).top);
          same('middle gap', box(inputs[1]).left - box(actions[0]).right, 6);
        }
        if (presets.length !== 8) problems.push(['missing presets', presets.length]);
        presets.forEach((el,i) => {
          const ref = presets[i % cols];
          const row = Math.floor(i / cols);
          same('preset top', box(el).top, box(presets[0]).top + row * (box(el).height + 6));
          for (const side of ['left','right']) same('preset ' + side, box(el)[side], box(ref)[side]);
          for (const s of ['.dimensions span:first-child','.dimensions span:last-child'])
            same('number end', box(one(s,el)).right, box(one(s,ref)).right);
          fits(el);
        });
      }
    }
  }
  if (all('.rail').length) {
    same('brand rule', box('.brand').bottom, bar.bottom);
    same('nav symbols', x('.brand img'), ...all('.rail .tab svg').map(x));
    if (all('.brand span').length) same('nav text', box('.brand span').left, ...all('.rail .tab span').map(e => box(e).left));
  }
  if (all('#studio-tabs').length) {
    for (const side of ['top','bottom','left','right'])
      same('indicator ' + side, box('.tab[aria-selected=true]')[side], box('.nav-indicator')[side]);
  }
  if (!one('.preview') && !popup) {
    const photo = box('.photo-feature'), optic = box('.optic-feature');
    same('overview start', start, photo.left);
    same('overview end', end, Math.max(optic.right,box('.scene-index').right));
    same('index start', box('.index-head').left, box('.scene-index').left);
    same('index end', box('#filters').right, box('.scene-index').right);
    same('filter center', y('#collection-title'), ...all('#filters button').map(y));
    same('photo controls', y('.photo-feature h2'), y('#photo-prev'), y('#photo-next'));
    same('title inset', box('.photo-feature h2').left - photo.left, box('.optic-feature h2').left - optic.left);
    if (Math.abs(photo.top - optic.top) < 1) same('feature centers', y('.photo-feature h2'), y('.optic-feature h2'));
    same('card height', ...all('.card-caption').map(e => box(e).height));
    for (const card of all('.card-caption')) same('card center', y(one('strong',card)), y(one('svg',card)));
    for (const el of all('.overview,.index-head,.feature-foot,.scene-card,.feature')) fits(el);
  }
  return problems;
}

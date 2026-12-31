(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const body = document.body;
  const draft = $('draft'), log = $('log'), split = $('split');
  const progress = document.querySelector('progress');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const moving = () => !reduced.matches && root.dataset.studioMotion !== 'off';
  const visible = () => !document.hidden && root.dataset.studioActive !== 'false';
  const queryTheme = new URLSearchParams(location.search).get('theme');
  if (root.hasAttribute('data-studio') && location.protocol !== 'file:') {
    const shell = parent.document.documentElement;
    const sync = () => body.dataset.theme = shell.dataset.theme || 'light';
    new MutationObserver(sync).observe(shell, {attributes:true, attributeFilter:['data-theme']});
    sync();
  } else {
    body.dataset.theme = queryTheme === 'dark' ? 'dark' : 'light';
  }

  const template = `使用 AXi FaceMixer 的 $axi-facemixer-director 完成当前工程的 A2F 后表情制作。

工程　夏日序曲.axi
音频　夏日序曲.wav
片段　00:12.00 – 00:28.00
素材　24 个静态表情、8 个动态表情、12 个已有片段

制作要求

01　检查工程
用 agent-identify 登记名称，执行 agent-inspect，确认现有表情、时间线和音频分析状态。保护已有手工关键帧。

02　分析唱段
运行 agent-a2f，对照识别分段和情绪变化。保留自动口型，在换气处放松嘴角，避免眨眼和闭眼同时叠加。

03　编排表情
主歌保持平静，在 18.40 秒抬眼，副歌起点轻轻扬眉，尾音结束前收回微笑。为每个片段设置淡入和淡出，检查相邻片段的衔接。

04　预检与抽查
用 agent-apply --dry-run 校验提案。在起点、峰值、收尾处运行 agent-evaluate，检查有效通道和权重。确认通过后应用到当前工程。

05　交付
通过 agent-log 更新进度，用 agent-inspect 复核新增片段，最后执行 agent-finish，汇总本轮结果。`;
  let typing = true, cursor, delay, restore = null;
  function count() { $('count').textContent = draft.value.length + ' 字'; }
  function write() {
    cursor = moving() ? Math.min(template.length, cursor + 60) : template.length;
    draft.value = template.slice(0,cursor);
    count();
    if (cursor === template.length) {
      typing = false;
      $("refresh").disabled = false;
      draft.readOnly = $('copy').disabled = false;
      $('notice').textContent = restore !== null ? '已生成新指令' : '可编辑';
      $('refresh').textContent = restore !== null ? '恢复草稿' : '重新生成';
    }
  }
  function generate() {
    if (restore !== null) {
      draft.value = restore;
      restore = null;
      $('refresh').textContent = '重新生成';
      $('notice').textContent = '已恢复';
      count();
      return;
    }
    if (!typing && draft.value !== template) restore = draft.value;
    $('refresh').disabled = true;
    typing = draft.readOnly = $('copy').disabled = true;
    cursor = 0;
    delay = 528;
    draft.value = '';
    $('notice').textContent = '正在生成';
    count();
    if (!moving()) write();
    schedule();
  }
  $('refresh').onclick = () => { if (!typing) generate(); };
  draft.oninput = () => {
    restore = null;
    $('refresh').textContent = '重新生成';
    $('notice').textContent = '已编辑';
    count();
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      $('notice').textContent = '已复制';
    } catch {
      draft.focus();
      draft.select();
      $('notice').textContent = '已全选，请手动复制';
    }
  };

  const events = [
    [5,'Agent 接管','Codex 已连接到夏日序曲.axi'],
    [12,'工程检查',[24,8,12,'待分析']],
    ...[12,28,46,65,84,100].map(n => [12 + Math.round(n*.42),'A2F 分析','识别音素与情绪分段　' + n + '%']),
    [62,'表情编排','抬眼 → 扬眉 → 微笑，保留原口型'],
    [70,'提案预检','3 个片段通过校验，无轨道冲突'],
    [78,'表情提交','已写入第 2 轨　12.00 – 28.00 s'],
    ...['12.00','18.40','22.60','27.95'].map((t,i) => [82+i*4,'画面抽检',t+' s　有效通道 '+[16,23,29,18][i]+'　累计 '+(i+1)+' 次']),
    [100,'制作完成','新增 3 个片段，4 次抽检通过']
  ];
  let index = 0, mode = 'playing', remaining = 3000, until = 0, timer;
  let follow = true;
  function bottom() {
    follow = true;
    log.scrollTop = log.scrollHeight;
    $('latest').hidden = true;
  }
  log.onscroll = () => {
    follow = log.scrollHeight - log.scrollTop - log.clientHeight < 16;
    $('latest').hidden = follow;
  };
  $('latest').onclick = bottom;
  function append(title, detail) {
    const prev = log.lastElementChild;
    let row = prev;
    if (prev?.dataset.label !== title) {
      row = document.createElement('article');
      row.dataset.label = title;
      row.innerHTML = '<time></time><strong></strong>';
      row.querySelector('strong').textContent = title;
      if (Array.isArray(detail)) {
        row.insertAdjacentHTML('beforeend','<table><tr><th>静态</th><th>动态</th><th>片段</th><th>A2F</th></tr><tr></tr></table>');
        for (const value of detail) row.querySelector('table').rows[1].insertCell().textContent = value;
      } else {
        row.append(document.createElement('p'));
      }
    }
    row.querySelector('time').textContent = new Date().toTimeString().slice(0,8);
    const p = row.querySelector('p');
    if (p) {
      p.textContent = detail;
      p.classList.add('flash');
      p.onanimationend = () => p.classList.remove('flash');
    }
    if (row !== prev) log.append(row);
    if (follow) bottom();
    $('phase').textContent = title;
  }
  function state() {
    const active = visible() && mode === 'playing' && moving() && index > 0;
    body.toggleAttribute('data-running',active);
    if (active && !$('code').childElementCount) {
      const words = ['A2F','blend','keyframe','ASR','fade','0.82','clip','wink'];
      for (let i=0;i<32;i++) {
        const token = document.createElement('span');
        token.textContent = words[i%8];
        token.style.cssText = '--speed:'+(8+i%5)+'s;--delay:-'+(i*1.73)+'s;left:'+(i*37%100)+'%';
        $('code').append(token);
      }
    } else if (!active) $('code').replaceChildren();
    $('run').textContent = mode === 'playing' ? '暂停演示' : mode === 'paused' ? '继续演示' : '重新演示';
    $('reload').disabled = mode !== 'done';
    $('status').textContent = {
      playing:index ? 'Codex 接管中' : '准备中', paused:'已暂停',
      done:'完成 · '+Math.ceil(remaining/1000)+' 秒后重载', loaded:'已重载'
    }[mode];
  }
  function reload() {
    mode = 'loaded';
    append('工程已重载','夏日序曲.axi　共 15 个片段');
    state();
  }
  $('reload').onclick = reload;
  $('run').onclick = () => {
    if (mode === 'playing') mode = 'paused';
    else if (mode === 'paused') mode = 'playing';
    else {
      log.replaceChildren();
      bottom();
      index = until = progress.value = 0;
      $('percent').textContent = '0%';
      mode = 'playing';
    }
    state();
    schedule();
  };
  function resetIdle() {
    if (mode === 'done') { remaining = 3000; state(); }
  }
  for (const name of ['pointerdown','keydown','wheel','input']) {
    document.addEventListener(name, resetIdle, {passive:true});
  }
  function tick() {
    timer = null;
    if (!visible()) return;
    if (typing && ((delay -= 33) <= 0 || !moving())) write();
    if (mode === 'playing' && (!typing || index > 0) && (until -= 33) <= 0) {
      const [n,title,detail] = events[index++];
      append(title,detail);
      progress.value = n;
      $('percent').textContent = n+'%';
      until = 825;
      if (index === events.length) { mode = 'done'; remaining = 3000; }
      state();
    } else if (mode === 'done') {
      remaining -= 33;
      if (remaining <= 0) reload();
      else if (remaining%1000 >= 967) state();
    }
    schedule();
  }
  function schedule() {
    if (visible() && !timer && (typing || mode === 'playing' || mode === 'done')) timer = setTimeout(tick,33);
  }
  function sync() {
    body.dataset.motion = moving() ? 'system' : 'reduced';
    state();
    schedule();
  }
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-studio-motion','data-studio-active']});
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  const main = document.querySelector('main');
  function resize(value) {
    const percent = Math.max(35,Math.min(65,Math.round(value)));
    main.style.setProperty('--left',percent+'%');
    split.setAttribute('aria-valuenow',percent);
  }
  split.onpointerdown = e => split.setPointerCapture(e.pointerId);
  split.onpointermove = e => {
    if (!split.hasPointerCapture(e.pointerId)) return;
    const box = main.getBoundingClientRect();
    resize((e.clientX-box.left-8)*100/box.width);
  };
  split.ondblclick = () => resize(50);
  split.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    resize(Number(split.getAttribute('aria-valuenow'))+(e.key === 'ArrowLeft' ? -2 : 2));
  };
  generate();
  sync();
})();

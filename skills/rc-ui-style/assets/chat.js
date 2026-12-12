(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const app = document.body;
  if (document.documentElement.hasAttribute('data-studio')) {
    $('#chat-info-toggle').before($('#chat-theme'));
  }
  const narrow = matchMedia('(max-width: 760px)');
  const compactProfile = matchMedia('(max-width: 1120px)');
  const profileContent = $('#chat-profile-content');
  const profileDialog = $('#chat-profile-dialog');
  const profileDock = $('#chat-profile-dock');
  const scroller = $('#chat-messages');
  const input = $('#message-input');
  const filePicker = $('#message-files');
  const fileStrip = $('#draft-files');
  const conversations = [
    { id:'design', name:'界面讨论', initials:'UI', color:'teal', description:'界面与交互评审', unread:0, muted:false,
      members:[['林岚','设计','岚','teal'],['许知','开发','知','blue'],['本地用户','成员','RC','blue']],
      messages:[
        {id:'design-1',author:'林岚',initials:'岚',color:'teal',time:'10:24',text:'任务面板已经整理好。先确认筛选、批量操作和详情返回的顺序。'},
        {id:'design-2',mine:true,time:'10:26',text:'按钮名称已经统一。暂停保留当前进度，取消需要确认具体任务。'},
        {id:'design-3',author:'许知',initials:'知',color:'blue',time:'10:28',text:'窄屏下会把表格重排成卡片，任务 ID 和选择范围保持不变。'},
        {id:'design-4',author:'林岚',initials:'岚',color:'teal',time:'10:31',text:'还有两条路径需要一起看：\n打开详情后改变窗口尺寸，再返回原来的任务；\n在编辑中切换预览，再回到输入位置。'},
        {id:'design-5',mine:true,time:'10:34',text:'会加入折叠展开、短竖屏和小窗检查。保存失败时也要保留草稿与恢复入口。'},
        {id:'design-6',author:'许知',initials:'知',color:'blue',time:'10:36',text:'可以。先保留这组对照记录，后续按实际操作结果复验。'}]},
    { id:'lin', name:'林岚', initials:'岚', color:'violet', description:'单人会话', unread:2, muted:false,
      members:[['林岚','联系人','岚','violet'],['本地用户','成员','RC','blue']],
      messages:[
        {id:'lin-1',author:'林岚',initials:'岚',color:'violet',time:'09:12',text:'编辑器的标题和正文间距已经调整，预览与编辑使用同一份内容。'},
        {id:'lin-2',mine:true,time:'09:15',text:'收到。会把窄屏的保存入口一起核对。'},
        {id:'lin-3',author:'林岚',initials:'岚',color:'violet',time:'10:18',text:'长标题也补了示例。切换分栏时，当前输入不能被隐藏。'},
        {id:'lin-4',author:'林岚',initials:'岚',color:'violet',time:'10:20',text:'晚些时候把检查结果放进项目记录。'}]},
    { id:'photo', name:'周末摄影', initials:'摄', color:'amber', description:'路线与拍摄记录', unread:1, muted:false,
      members:[['陈远','成员','远','amber'],['林岚','成员','岚','teal'],['本地用户','成员','RC','blue']],
      messages:[
        {id:'photo-1',author:'陈远',initials:'远',color:'amber',time:'08:40',text:'周末先走河边这一段，桥下和街角各留一点时间。'},
        {id:'photo-2',mine:true,time:'08:44',text:'带轻便镜头，主要拍街景和路边细节。'},
        {id:'photo-3',author:'林岚',initials:'岚',color:'teal',time:'09:06',text:'如果下雨就改走室内路线，不赶行程。'},
        {id:'photo-4',author:'陈远',initials:'远',color:'amber',time:'09:11',text:'集合地点先保持不变，出发前再确认天气。'}]},
    { id:'release', name:'项目记录', initials:'RC', color:'blue', description:'文档与交付记录', unread:0, muted:false,
      members:[['许知','开发','知','blue'],['本地用户','成员','RC','blue']],
      messages:[
        {id:'release-1',author:'许知',initials:'知',color:'blue',time:'昨天',text:'文档里已经把模拟视口和真实设备验证分开记录。'},
        {id:'release-2',mine:true,time:'昨天',text:'截图保留源码和视口参数，后续更新先改页面再重新捕获。'},
        {id:'release-3',author:'许知',initials:'知',color:'blue',time:'昨天',text:'完整操作路径与未验证项放在同一份报告中。'}]}
  ];
  const byId = (id) => conversations.find((conversation) => conversation.id === id);
  const rows = new Map();
  const threads = new Map();
  const emptyDraft = () => ({text:'', start:0, end:0, files:[]});
  const drafts = new Map(conversations.map((conversation) => [conversation.id, emptyDraft()]));
  const scrollContexts = new Map();
  const params = new URLSearchParams(location.search);
  let currentId = byId(params.get('conversation'))?.id || 'design';
  let mobilePane = params.get('view') === 'list' ? 'list' : 'conversation';
  let unreadOnly = false;
  let composing = false;
  let profileDockOpen = true;
  let profileCloseMode = null;
  let messageSerial = 0;
  let scrollFrame = null;
  let restoreFrame = null;
  let restoringScroll = false;
  let listScroll = 0;
  let conversationInitialized = false;
  let lastFocusedElement = null;

  document.addEventListener('focusin', (event) => { lastFocusedElement = event.target; });
  function currentFocus() {
    // A detached scene can resize while keyboard focus belongs to the shell.
    if (document.documentElement.hasAttribute('data-studio') && !document.hasFocus()) return null;
    const focused = document.activeElement;
    return focused === document.body && lastFocusedElement?.isConnected ? lastFocusedElement : focused;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.classList.add('chat-icon'); svg.setAttribute('aria-hidden','true');
    const use = document.createElementNS('http://www.w3.org/2000/svg','use');
    use.setAttribute('href', `#chat-icon-${name}`); svg.append(use); return svg;
  }

  function avatar(initials, color) {
    const element = document.createElement('span'); element.className = 'chat-avatar';
    element.setAttribute('aria-hidden','true'); element.dataset.color = color || 'blue'; element.textContent = initials; return element;
  }

  function fileItem(item, sent) {
    const node = document.createElement(sent ? 'a' : 'div');
    node.className = sent ? 'message-file' : 'draft-file';
    node.title = item.name;
    if (item.image) {
      const image = document.createElement('img');
      image.className = 'file-thumbnail'; image.alt = ''; image.decoding = 'async'; image.loading = 'lazy';
      image.addEventListener('error', () => image.replaceWith(icon('file')), {once:true});
      image.src = item.url; node.append(image);
    } else node.append(icon('file'));
    const label = document.createElement('bdi');
    label.className = 'file-name'; label.textContent = item.name; node.append(label);
    if (sent) {
      node.href = item.url; node.download = item.name;
      node.setAttribute('aria-label', `下载 ${item.name}`);
    } else {
      const remove = document.createElement('button');
      remove.type = 'button'; remove.className = 'chat-icon-button'; remove.title = '移除';
      remove.setAttribute('aria-label', `移除 ${item.name}`); remove.append(icon('close'));
      remove.addEventListener('click', () => {
        const files = drafts.get(currentId).files;
        const index = files.indexOf(item);
        if (index < 0) return;
        files.splice(index,1);
        URL.revokeObjectURL(item.url);
        node.remove(); fileStrip.hidden = !files.length;
        syncComposer(); syncRows();
        $('#chat-send-status').textContent = `已移除 ${item.name}`;
        const next = fileStrip.children[Math.min(index,files.length-1)];
        if (next) next.querySelector('button').focus();
        else input.focus({preventScroll:true});
      });
      node.append(remove);
    }
    return node;
  }

  function addFiles(files) {
    if (!files.length) return;
    const draft = drafts.get(currentId);
    for (const file of files) {
      const image = /^image\/(avif|bmp|gif|jpeg|png|webp)$/i.test(file.type);
      // Keep non-image attachments as opaque downloads, including HTML and SVG.
      const blob = image ? file : file.slice(0,file.size,'application/octet-stream');
      const item = {name:file.name, image, url:URL.createObjectURL(blob)};
      draft.files.push(item);
      fileStrip.append(fileItem(item,false));
    }
    fileStrip.hidden = false;
    fileStrip.scrollLeft = fileStrip.scrollWidth;
    $('#chat-send-status').textContent = `待发送附件 ${draft.files.length} 个，仅保存在本页。`;
    syncComposer(); syncRows(); input.focus({preventScroll:true});
  }

  function appendMessage(conversation, message) {
    const row = document.createElement('article'); row.className = 'chat-message';
    row.dataset.messageId = message.id; row.dataset.mine = String(Boolean(message.mine));
    row.append(avatar(message.mine ? 'RC' : message.initials, message.mine ? 'blue' : message.color));
    const content = document.createElement('div'); content.className = 'message-content';
    const meta = document.createElement('div'); meta.className = 'message-meta';
    const author = document.createElement('strong'); author.textContent = message.mine ? '本地用户' : message.author;
    const time = document.createElement('time'); time.textContent = message.time; meta.append(author, time);
    const bubble = document.createElement('div'); bubble.className = 'message-bubble'; bubble.textContent = message.text;
    for (const item of message.files || []) bubble.append(fileItem(item,true));
    content.append(meta, bubble);
    if (message.added) {
      const status = document.createElement('span'); status.className = 'message-local-status';
      status.append(icon('check'), document.createTextNode('已添加至本页')); content.append(status);
    }
    row.append(content); threads.get(conversation.id).append(row);
  }

  function createConversations() {
    for (const conversation of conversations) {
      const row = document.createElement('button'); row.type = 'button'; row.className = 'conversation-row';
      row.dataset.conversationId = conversation.id; row.append(avatar(conversation.initials, conversation.color));
      const copy = document.createElement('span'); copy.className = 'conversation-copy';
      const name = document.createElement('strong'); name.textContent = conversation.name;
      const preview = document.createElement('span'); preview.className = 'conversation-preview'; copy.append(name,preview);
      const meta = document.createElement('span'); meta.className = 'conversation-meta';
      const time = document.createElement('span'); time.className = 'conversation-time';
      const unread = document.createElement('span'); unread.className = 'conversation-unread'; meta.append(time, unread);
      row.append(copy, meta); row.addEventListener('click', () => openConversation(conversation.id));
      $('#conversation-list').append(row); rows.set(conversation.id, row);
      const thread = document.createElement('section'); thread.className = 'message-thread'; thread.dataset.thread = conversation.id;
      thread.setAttribute('aria-label', `${conversation.name}的消息`);
      const date = document.createElement('p'); date.className = 'thread-date'; date.textContent = '11 月 28 日';
      thread.append(date); threads.set(conversation.id, thread); $('#chat-threads').append(thread);
      conversation.messages.forEach((message) => appendMessage(conversation, message));
    }
  }

  function previewText(item) {
    if (!item) return '';
    if (item.text.trim()) return item.text;
    const first = item.files?.[0];
    return first ? `[${first.image ? '图片' : '文件'}] ${first.name}` : '';
  }

  function syncRows() {
    const query = $('#conversation-search').value.trim().toLocaleLowerCase();
    let visible = 0;
    for (const conversation of conversations) {
      const row = rows.get(conversation.id), draft = previewText(drafts.get(conversation.id));
      row.hidden = !conversation.name.toLocaleLowerCase().includes(query) || (unreadOnly && !conversation.unread);
      if (!row.hidden) visible += 1;
      row.setAttribute('aria-current', String(conversation.id === currentId));
      row.setAttribute('aria-label', `${conversation.name}${conversation.unread && !conversation.muted ? `，${conversation.unread} 条未读` : ''}${draft ? '，有草稿' : ''}`);
      row.querySelector('.conversation-preview').textContent = draft ? `草稿：${draft}` : previewText(conversation.messages.at(-1)) || '暂无消息';
      row.querySelector('.conversation-time').textContent = conversation.messages.at(-1)?.time || '';
      const count = row.querySelector('.conversation-unread'); count.textContent = String(conversation.unread);
      count.hidden = !conversation.unread || conversation.muted;
      row.dataset.unread = String(conversation.unread); row.dataset.draft = String(Boolean(draft));
    }
    $('#total-unread').textContent = `${conversations.reduce((total,c) => total+(c.muted ? 0 : c.unread),0)} 条未读`;
    $('#conversation-empty').hidden = visible > 0;
    $('#conversation-list').hidden = visible === 0;
    $('#show-all-conversations').setAttribute('aria-pressed', String(!unreadOnly));
    $('#show-unread-conversations').setAttribute('aria-pressed', String(unreadOnly));
  }

  function currentScroll() {
    const bounds = scroller.getBoundingClientRect();
    const messages = [...threads.get(currentId).querySelectorAll('[data-message-id]')];
    const anchor = messages.find((message) => message.getBoundingClientRect().bottom > bounds.top + 2);
    return {atBottom:scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight <= 8,
      id:anchor?.dataset.messageId || null, offset:anchor ? anchor.getBoundingClientRect().top-bounds.top : 0,
      top:scroller.scrollTop};
  }

  function rememberScroll() {
    if (!restoringScroll && scroller.getClientRects().length && scroller.clientHeight > 0) scrollContexts.set(currentId, currentScroll());
  }

  function restoreScroll() {
    cancelAnimationFrame(restoreFrame);
    if (!scroller.getClientRects().length || scroller.clientHeight <= 0) return;
    const id = currentId;
    const context = scrollContexts.get(id) || {atBottom:true};
    restoringScroll = true;
    restoreFrame = requestAnimationFrame(() => {
      if (id !== currentId || !scroller.getClientRects().length) { restoringScroll = false; return; }
      if (context.atBottom) scroller.scrollTop = scroller.scrollHeight;
      else {
        const anchor = threads.get(id).querySelector(`[data-message-id="${context.id}"]`);
        if (anchor) {
          const rect = anchor.getBoundingClientRect();
          const offset = Math.max(context.offset, Math.min(0, 12-rect.height));
          scroller.scrollTop += rect.top-scroller.getBoundingClientRect().top-offset;
        }
        else scroller.scrollTop = context.top || 0;
      }
      restoreFrame = requestAnimationFrame(() => { restoringScroll = false; rememberScroll(); });
    });
  }

  function saveDraft() {
    Object.assign(drafts.get(currentId), {text:input.value,start:input.selectionStart,end:input.selectionEnd});
  }

  function fitComposer() {
    if (CSS.supports('field-sizing','content') || !input.getClientRects().length) return;
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  }

  function canSend() {
    return !composing && Boolean(input.value.trim() || drafts.get(currentId).files.length);
  }

  function syncComposer() {
    $('#send-message').disabled = !canSend();
    const counter = $('#message-length');
    counter.hidden = input.value.length < input.maxLength * .9;
    if (!counter.hidden) counter.textContent = `${input.value.length}/${input.maxLength}`;
    fitComposer();
  }

  function syncProfile() {
    const conversation = byId(currentId);
    $('#profile-avatar').textContent = conversation.initials; $('#profile-avatar').dataset.color = conversation.color;
    $('#profile-name').textContent = conversation.name; $('#profile-description').textContent = conversation.description;
    $('#profile-members-count').textContent = `${conversation.members.length} 名成员`;
    $('#profile-members').replaceChildren();
    for (const [name,role,initials,color] of conversation.members) {
      const member = document.createElement('li'); member.append(avatar(initials,color));
      const copy = document.createElement('div'); const title = document.createElement('strong'); title.textContent = name;
      const description = document.createElement('span'); description.textContent = role; copy.append(title,description); member.append(copy);
      $('#profile-members').append(member);
    }
    $('#mute-conversation').checked = conversation.muted;
    $('#mark-unread').textContent = conversation.unread ? '已标为未读' : '标为未读';
    $('#mark-unread').disabled = conversation.unread > 0;
  }

  function syncHeader() {
    const conversation = byId(currentId);
    $('#chat-title').textContent = conversation.name;
    $('#chat-subtitle').textContent = `${conversation.members.length} 名成员`;
    $('#current-avatar').textContent = conversation.initials; $('#current-avatar').dataset.color = conversation.color;
    app.dataset.currentConversation = currentId;
    app.dataset.messageCount = String(conversation.messages.length);
    document.title = `${conversation.name} · 消息示例`;
  }

  function writeLocation() {
    const url = new URL(location.href); url.searchParams.set('conversation',currentId);
    url.searchParams.set('view',mobilePane);
    try { history.replaceState({conversation:currentId,view:mobilePane},'',url); } catch { /* Local file URLs may restrict history updates. */ }
  }

  function applyPane() {
    app.dataset.mobilePane = mobilePane;
    app.dataset.visiblePane = narrow.matches ? mobilePane : 'both';
    const list = app.dataset.visiblePane === 'list';
    const skip = $('.chat-skip');
    skip.href = list ? '#conversation-search' : '#message-input';
    skip.textContent = list ? '跳到会话搜索' : '跳到消息输入';
  }

  function openConversation(id, updateLocation = true, focus = true) {
    if (!byId(id)) return;
    if (conversationInitialized) { saveDraft(); rememberScroll(); }
    conversationInitialized = true;
    currentId = id; byId(id).unread = 0; mobilePane = 'conversation';
    for (const [threadId,thread] of threads) thread.hidden = threadId !== currentId;
    const draft = drafts.get(currentId); input.value = draft.text;
    input.setSelectionRange(draft.start,draft.end);
    fileStrip.replaceChildren(...draft.files.map(item => fileItem(item,false)));
    fileStrip.hidden = !draft.files.length;
    $('#chat-send-status').textContent = '';
    applyPane(); syncRows(); syncHeader(); syncComposer(); syncProfile(); restoreScroll();
    if (updateLocation) writeLocation();
    if (focus) requestAnimationFrame(() => $('#chat-title').focus({preventScroll:true}));
  }

  function showList() {
    saveDraft(); rememberScroll(); mobilePane = 'list'; applyPane(); writeLocation();
    $('#conversation-list').scrollTop = listScroll;
    const source = rows.get(currentId);
    requestAnimationFrame(() => {
      if (source && !source.hidden) { source.focus({preventScroll:true}); source.scrollIntoView({block:'nearest',inline:'nearest'}); }
      else $('#conversation-search').focus({preventScroll:true});
    });
  }

  function syncProfilePresentation() {
    const focused = currentFocus();
    const inProfile = profileContent.contains(focused);
    if (compactProfile.matches) {
      if (profileContent.parentElement !== profileDialog) {
        profileDialog.append(profileContent);
        if (inProfile) {
          profileDialog.showModal();
          if (focused.isConnected) focused.focus({preventScroll:true});
        }
      }
    } else {
      const wasModal = profileDialog.open;
      if (wasModal) { profileCloseMode = 'layout'; profileDialog.close(); profileDockOpen = true; }
      if (profileContent.parentElement !== profileDock) profileDock.append(profileContent);
      profileDock.hidden = !profileDockOpen;
      if (inProfile && profileDockOpen) focused.focus({preventScroll:true});
    }
    app.dataset.profileClosed = String(!profileDockOpen);
    app.dataset.profileMode = compactProfile.matches ? (profileDialog.open ? 'dialog' : 'closed') : (profileDockOpen ? 'dock' : 'closed');
    $('#chat-info-toggle').setAttribute('aria-expanded', String(compactProfile.matches ? profileDialog.open : profileDockOpen));
  }

  function openProfile() {
    if (compactProfile.matches) {
      if (!profileDialog.open) profileDialog.showModal();
      $('#profile-title').focus({preventScroll:true});
    } else {
      profileDockOpen = !profileDockOpen;
      profileDock.hidden = !profileDockOpen;
      if (profileDockOpen) $('#profile-title').focus({preventScroll:true});
    }
    syncProfilePresentation(); restoreScroll();
  }

  function closeProfile() {
    if (profileDialog.open) profileDialog.close();
    else {
      profileDockOpen = false; profileDock.hidden = true; syncProfilePresentation();
      $('#chat-info-toggle').focus({preventScroll:true}); restoreScroll();
    }
  }

  function syncViewport() {
    const focused = currentFocus();
    if (narrow.matches) {
      if ($('#conversation-pane').contains(focused)) mobilePane = 'list';
      else if ($('#chat-main').contains(focused)) mobilePane = 'conversation';
    } else if (focused === $('#chat-back')) {
      $('#chat-title').focus({preventScroll:true});
    }
    applyPane(); syncProfilePresentation(); fitComposer(); restoreScroll();
    if (focused && focused.getClientRects().length && !profileDialog.open && focused !== $('#chat-back')) focused.focus({preventScroll:true});
  }

  function sendMessage(event) {
    event.preventDefault();
    if (!canSend()) return;
    const conversation = byId(currentId);
    const message = {id:`${currentId}-local-${++messageSerial}`,mine:true,added:true,text:input.value.trim() ? input.value : '',
      files:drafts.get(currentId).files,
      time:new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())};
    conversation.messages.push(message); appendMessage(conversation,message);
    // The sent message owns its URLs until the document is discarded.
    input.value = ''; drafts.set(currentId,emptyDraft());
    fileStrip.replaceChildren(); fileStrip.hidden = true;
    $('#chat-send-status').textContent = '已添加 1 条本地消息。';
    syncRows(); syncHeader(); syncComposer();
    scrollContexts.set(currentId,{atBottom:true}); restoreScroll();
    input.focus({preventScroll:true});
  }

  $('.chat-skip').addEventListener('click', event => {
    event.preventDefault();
    $(event.currentTarget.hash).focus();
  });
  $('#conversation-search').addEventListener('input',syncRows);
  $('#show-all-conversations').addEventListener('click', () => { unreadOnly = false; syncRows(); });
  $('#show-unread-conversations').addEventListener('click', () => { unreadOnly = true; syncRows(); });
  $('#clear-conversation-search').addEventListener('click', () => { unreadOnly = false; $('#conversation-search').value = ''; syncRows(); $('#conversation-search').focus(); });
  $('#conversation-list').addEventListener('scroll', () => { listScroll = $('#conversation-list').scrollTop; },{passive:true});
  $('#chat-back').addEventListener('click',showList);
  $('#chat-info-toggle').addEventListener('click',openProfile);
  $('#close-chat-profile').addEventListener('click',closeProfile);
  profileDialog.addEventListener('close', () => {
    const mode = profileCloseMode; profileCloseMode = null; syncProfilePresentation();
    if (!mode && !profileDialog.open && $('#chat-info-toggle').getClientRects().length) $('#chat-info-toggle').focus({preventScroll:true});
  });
  $('#mark-unread').addEventListener('click', () => { byId(currentId).unread = 1; syncRows(); syncProfile(); });
  $('#mute-conversation').addEventListener('change', () => { byId(currentId).muted = $('#mute-conversation').checked; syncRows(); });
  $('#chat-theme').addEventListener('click', () => { app.dataset.theme = app.dataset.theme === 'dark' ? 'light' : 'dark'; syncThemeButton(); });
  function syncThemeButton() {
    $('#chat-theme').setAttribute('aria-label',app.dataset.theme === 'dark' ? '切换为浅色' : '切换为深色');
    $('#chat-theme').querySelector('use').setAttribute('href',app.dataset.theme === 'dark' ? '#chat-icon-sun' : '#chat-icon-moon');
  }
  $('#attach-message').addEventListener('click', () => filePicker.click());
  filePicker.addEventListener('change', () => {
    addFiles(filePicker.files);
    filePicker.value = '';
  });
  input.addEventListener('paste', event => {
    if (!event.clipboardData?.files.length) return;
    event.preventDefault();
    addFiles(event.clipboardData.files);
  });
  input.addEventListener('input', () => { saveDraft(); syncComposer(); syncRows(); });
  input.addEventListener('select',saveDraft);
  input.addEventListener('blur',saveDraft);
  input.addEventListener('compositionstart', () => { composing = true; syncComposer(); });
  input.addEventListener('compositionend', () => { composing = false; saveDraft(); syncComposer(); syncRows(); });
  input.addEventListener('keydown', (event) => {
    if (event.isComposing || composing || event.keyCode === 229) return;
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); $('#message-form').requestSubmit(); }
  });
  $('#message-form').addEventListener('submit',sendMessage);
  scroller.addEventListener('scroll', () => { cancelAnimationFrame(scrollFrame); scrollFrame = requestAnimationFrame(rememberScroll); },{passive:true});
  const stopPendingRestore = () => { cancelAnimationFrame(restoreFrame); restoringScroll = false; rememberScroll(); };
  scroller.addEventListener('wheel',stopPendingRestore,{passive:true});
  scroller.addEventListener('touchstart',stopPendingRestore,{passive:true});
  scroller.addEventListener('pointerdown',stopPendingRestore,{passive:true});
  scroller.addEventListener('keydown', (event) => { if (['PageUp','PageDown','Home','End','ArrowUp','ArrowDown'].includes(event.key)) stopPendingRestore(); });
  narrow.addEventListener('change',syncViewport); compactProfile.addEventListener('change',syncViewport);
  window.addEventListener('resize',syncViewport);
  const resizeObserver = new ResizeObserver(restoreScroll);
  resizeObserver.observe(scroller,{box:'border-box'});
  const composerObserver = new ResizeObserver(([entry]) => {
    const {width,height} = entry.contentRect;
    if (!width || !height) return;
    // Changing the end padding must not schedule a second scroll restore.
    // Follow the new bottom only when the reader was already there.
    const pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 8;
    scroller.style.setProperty('--draft-height', `${height}px`);
    if (pinned) scroller.scrollTop = scroller.scrollHeight;
  });
  composerObserver.observe($('#message-form'));
  if (!CSS.supports('field-sizing','content')) {
    let inputWidth = 0;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === inputWidth) return;
      inputWidth = entry.contentRect.width;
      fitComposer();
    }).observe(input);
  }
  window.addEventListener('popstate', () => {
    const current = new URLSearchParams(location.search);
    if (profileDialog.open) { profileCloseMode = 'navigation'; profileDialog.close(); }
    openConversation(byId(current.get('conversation'))?.id || 'design',false,false);
    mobilePane = current.get('view') === 'list' ? 'list' : 'conversation'; applyPane();
    requestAnimationFrame(() => {
      if (narrow.matches && mobilePane === 'list') $('#conversation-search').focus({preventScroll:true});
      else $('#chat-title').focus({preventScroll:true});
    });
  });
  createConversations();
  const initialPane = mobilePane;
  openConversation(currentId,false,false);
  mobilePane = initialPane; applyPane(); syncProfilePresentation(); syncThemeButton();
  requestAnimationFrame(() => requestAnimationFrame(() => { app.dataset.ready = 'true'; restoreScroll(); }));
})();

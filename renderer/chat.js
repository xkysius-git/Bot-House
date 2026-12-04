/* A.I.Mon — CHAT 화면 (장현님 11-29 4725·4728)
 * USAGE 대신 채팅. 토픽별로 대화와 올린 파일(그림)을 본다.
 * 채팅 방식 두 가지 (SETTINGS > 채팅 방식):
 *   custom   = 자체 채팅 서버 (electron/chat-custom.js, docs/CHAT.md). 서버 주소·토큰은 SETTINGS에서
 *   telegram = 예전 방식. 보내기는 앱 안 텔레그램 로그인, 읽기는 이 PC 채팅 기록(C:/claude-telegram/chatlog)
 * 봇 초대·방 설정은 서버(또는 텔레그램)에서. 화면 코드는 두 방식의 메시지를 같은 모양으로 맞춰 그린다.
 */
(function () {
  'use strict';

  const bridge = window.botHouse || window.PreviewBridge || {};
  const $ = (id) => document.getElementById(id);

  // 토픽: 일반 · 봇 작업방 · 브리핑 (docs/RULES.md 2장). 서버가 목록을 주면 그걸 쓴다
  const KNOWN = [
    { id: null, label: '일반' },
    { id: 4559, label: '봇 작업방' },
    { id: 595, label: '브리핑' }
  ];
  const TOPIC_KR = { 595: '브리핑', 4559: '봇 작업방', 5621: '공지', 5622: '조사', 5623: '디자인', 5624: '보관' };
  const BOT_OF = {
    xky_oiji_bot: 'oiji', xky_takuan_bot: 'takuan', xky_sbji_bot: 'sbji', xky_claude_bot: 'claude',
    xky_instinct_bot: 'instinct', xky_osanji_bot: 'osanji', xky_osaji_bot: 'osaji', xky_oyonji_bot: 'osaji'
  };
  const NAME_OF = { oiji: 'OIJI', takuan: 'TAKUAN', sbji: 'SBJI', claude: 'CLAWD', instinct: 'INSTINCT', osanji: 'OSANJI', osaji: 'OYONJI' };
  const LIMIT = 60;

  const state = { topics: KNOWN.slice(), idx: 0, msgs: [], status: null, loading: false, level: 1, act: -1, quick: -1 };
  // 빠른 답 (IA v3.1 CHAT L3): 기기 버튼만으로 보낼 수 있는 짧은 답
  const QUICK = ['확인했습니다', '지금 확인 중입니다', '완료했습니다', '조금 뒤에 답변드릴게요'];

  // @ 태그 자동완성 (Claw.D 7200 · 장현님 서버 18번): 화면에는 _bot 핸들 대신 이름 + 얼굴,
  // 보낼 때 그 봇의 username 멘션으로 바뀐다.
  // @all 전원 (장현님 7339·7340, Claw.D 7341·7342 / 표시 이름 정정 장현님 7348·7350·7351, Claw.D 7352):
  // 목록 맨 위, 화면 이름은 'All A.I.MONs'. 보낼 때는 '@all' 그대로 — 봇들이 @all을 자기 멘션으로 받는다.
  // raw: true = 이름 대신 handle을 그대로 넣는다.
  const DIR = [
    { id: 'all', name: 'All A.I.MONs', handle: 'all', raw: true },
    { id: 'oiji', name: '오이지', handle: 'oiji' },
    { id: 'osanji', name: '오삼지', handle: 'osanji' },
    { id: 'osaji', name: '오사지', handle: 'oyonji' },
    { id: 'claude', name: '클로디', handle: 'clawd' },
    { id: 'instinct', name: '인스팅트', handle: 'instinct' },
    { id: 'takuan', name: '단무지', handle: 'takuan' },
    { id: 'sbji', name: '석박지', handle: 'sbji' },
    { id: 'cue', name: '큐', handle: 'cue' },
    { id: 'due', name: '듀', handle: 'due' },
    { id: 'eue', name: '유', handle: 'eue' }
  ];
  // 얼굴 스프라이트가 있는 봇 (나머지는 ? 자리)
  const FACE = new Set(['oiji', 'osanji', 'osaji', 'claude', 'instinct', 'takuan', 'sbji']);
  const ment = { open: false, idx: 0, list: [], at: -1 };

  // 채팅 방식: 설정이 없으면 자체 채팅 서버 (chat-custom.js)
  const isCustom = () => String(((window.__aimonSettings || {}).chatMode) || 'custom') !== 'telegram';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------------------------------------------------------------- 메시지 모양 맞추기
   * 이 PC 채팅 기록: { id, date, topic, from, isBot, replyTo, text, files }
   * 자체 서버·텔레그램: { id, date, topicId, username, senderName, isBot, isMe, replyToId, text } */
  function fromLog(m) {
    return {
      id: m.id, date: m.date, topic: m.topic == null ? null : m.topic,
      username: m.from, senderName: null, isBot: !!m.isBot,
      isMe: !m.isBot && !/^\s*\[Instinct\]/i.test(String(m.text || '')),
      text: m.text || '', replyTo: m.replyTo == null ? null : m.replyTo, files: m.files || []
    };
  }

  function fromServer(m) {
    return {
      id: m.id, date: m.date, topic: m.topicId == null ? null : m.topicId,
      username: m.username || m.senderId || '', senderName: m.senderName || null, isBot: !!m.isBot,
      isMe: !!m.isMe, text: m.text || '',
      replyTo: m.replyToId == null ? null : m.replyToId,
      files: Array.isArray(m.files) ? m.files : []
    };
  }

  function who(m) {
    if (m.isMe) return { id: null, name: '장현', me: true };
    if (m.isBot) {
      const id = BOT_OF[String(m.username || '').toLowerCase()];
      const fallback = m.username ? m.username.replace(/_bot$/, '').replace(/^xky_/, '').toUpperCase() : (m.senderName || 'BOT');
      return { id: id || null, name: id ? NAME_OF[id] : fallback, me: false };
    }
    if (/^\s*\[Instinct\]/i.test(m.text)) return { id: 'instinct', name: 'INSTINCT', me: false };
    return { id: null, name: m.senderName || m.username || '장현', me: true };
  }

  function hhmm(t) {
    const d = new Date(t);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function topic() { return state.topics[state.idx] || KNOWN[0]; }

  /* ---------------------------------------------------------------- 토픽 */
  async function loadTopics() {
    const cur = topic().id;
    if (isCustom() && bridge.chat && bridge.chat.topics) {
      let list = [];
      try { list = await bridge.chat.topics(); } catch (_) { list = []; }
      list = (list || []).filter((t) => t && t.id !== undefined);
      if (list.length) {
        state.topics = list.map((t) => ({
          id: t.id == null ? null : Number(t.id),
          label: t.id == null ? '일반' : (TOPIC_KR[Number(t.id)] || t.name || ('토픽 ' + t.id))
        }));
        state.idx = Math.max(0, state.topics.findIndex((t) => t.id === cur));
        return;
      }
      state.topics = KNOWN.slice();
      state.idx = Math.max(0, state.topics.findIndex((t) => t.id === cur));
      return;
    }
    if (!bridge.chatlog) return;
    try {
      const seen = await bridge.chatlog.topics();
      const extra = (seen || []).filter((t) => t.topic != null && !KNOWN.some((k) => k.id === t.topic) && t.count >= 3)
        .sort((a, b) => b.last - a.last)
        .map((t) => ({ id: t.topic, label: '토픽 ' + t.topic }));
      state.topics = KNOWN.concat(extra);
      state.idx = Math.max(0, state.topics.findIndex((t) => t.id === cur));
    } catch (_) { /* 기본 3개 */ }
  }

  function paintTopics() {
    const box = $('chatTopics');
    if (!box) return;
    box.innerHTML = state.topics.map((t, i) =>
      `<button type="button" class="chat-topic${i === state.idx ? ' on' : ''}" data-i="${i}"><span>${esc(t.label)}</span><span class="n">${i === state.idx && state.level === 2 ? '›' : ''}</span></button>`).join('');
    box.querySelectorAll('.chat-topic').forEach((b) => b.addEventListener('click', () => { setLevel(1); pick(Number(b.dataset.i)); enter(); }));
    const on = box.querySelector('.chat-topic.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    paintHead();
  }

  function paintHead() {
    const name = $('chatTopicName');
    if (name) name.textContent = topic().label;
    const view = $('chatView');
    if (view) view.dataset.level = String(state.level);
  }

  function setLevel(n) {
    state.level = n;
    if (n !== 2) { state.act = -1; state.quick = -1; }
    paintHead();
    paintActions();
  }

  function paintActions() {
    const bar = $('chatActions');
    if (!bar) return;
    const show = state.level === 2 && state.act >= 0;
    bar.classList.toggle('show', show);
    if (!show) { bar.innerHTML = ''; return; }
    if (state.quick >= 0) {
      bar.innerHTML = QUICK.map((q, i) => `<button type="button" class="chat-action${i === state.quick ? ' sel' : ''}" data-q="${i}">${esc(q)}</button>`).join('');
    } else {
      const items = [['답장', 'reply'], ['빠른 답', 'quick'], ['복사', 'copy']];
      bar.innerHTML = items.map(([label, id], i) => `<button type="button" class="chat-action${i === state.act ? ' sel' : ''}" data-a="${i}">${label} · ${id === 'reply' ? '키보드' : '✓'}</button>`).join('');
    }
    bar.querySelectorAll('.chat-action').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.q != null) { state.quick = Number(b.dataset.q); paintActions(); runAction(); return; }
      state.act = Number(b.dataset.a) || 0; paintActions(); runAction();
    }));
  }

  function enter() {
    setLevel(2);
    loadMessages();
  }

  function pick(i) {
    const n = state.topics.length;
    state.idx = ((i % n) + n) % n;
    paintTopics();
    loadMessages();
  }

  /* ---------------------------------------------------------------- 메시지 */
  async function loadMessages() {
    const list = $('chatList');
    if (!list) return;
    state.loading = true;
    const want = topic().id;
    let msgs = [];
    if (isCustom()) {
      if (!bridge.chat || !bridge.chat.history) { state.loading = false; list.innerHTML = '<p class="chat-empty">채팅 서버에 연결되지 않았어요</p>'; return; }
      if (state.status && state.status.status === 'need-config') {
        state.loading = false;
        list.innerHTML = '<p class="chat-empty">SETTINGS &gt; 채팅 서버 주소를 넣으면 봇들과 대화할 수 있어요</p>';
        return;
      }
      try {
        const raw = await bridge.chat.history({ topicId: want, limit: LIMIT });
        msgs = (raw || []).map(fromServer);
      } catch (err) {
        state.loading = false;
        list.innerHTML = `<p class="chat-empty">서버에서 대화를 못 가져왔어요 · ${esc(err && err.message ? err.message : '연결 확인')}</p>`;
        return;
      }
    } else {
      if (!bridge.chatlog) { state.loading = false; list.innerHTML = '<p class="chat-empty">채팅 기록을 읽을 수 없어요</p>'; return; }
      try { msgs = ((await bridge.chatlog.history({ topic: want, limit: LIMIT })) || []).map(fromLog); } catch (_) { msgs = []; }
    }
    if (topic().id !== want) return; // 그 사이 토픽이 바뀜
    state.msgs = msgs || [];
    state.loading = false;
    list.innerHTML = state.msgs.length ? state.msgs.map(row).join('') : '<p class="chat-empty">아직 대화가 없어요</p>';
    hydrate(list);
    list.scrollTop = list.scrollHeight;
    // 글꼴·그림이 늦게 들어와 높이가 바뀌면 다시 맨 아래로
    setTimeout(() => { list.scrollTop = list.scrollHeight; }, 150);
  }

  function row(m) {
    const w = who(m);
    const text = w.id === 'instinct' && !m.isBot ? m.text.replace(/^\s*\[Instinct\]\s*/i, '') : m.text;
    const files = (m.files || []).map((f) => f.image && f.ok
      ? `<button type="button" class="chat-img" data-path="${esc(f.path)}" title="${esc(f.name)}"><img alt="${esc(f.name)}"></button>`
      : `<button type="button" class="chat-file" data-path="${esc(f.path)}">▤ ${esc(f.name)}</button>`).join('');
    return `<div class="chat-msg${w.me ? ' me' : ''}" data-id="${m.id}">
      ${w.me ? '' : `<span class="avatar chat-av"${w.id ? ` data-bot="${w.id}"` : ''}></span>`}
      <div class="chat-body">
        <div class="chat-meta"><b${w.id ? ` data-bot="${w.id}"` : ''}>${esc(w.name)}</b><time>${hhmm(m.date)}</time><span class="chat-no">#${m.id}${m.replyTo ? ` ↩${m.replyTo}` : ''}</span></div>
        ${text ? `<div class="chat-text">${esc(text)}</div>` : ''}
        ${files ? `<div class="chat-files">${files}</div>` : ''}
      </div>
    </div>`;
  }

  // 그림은 필요할 때 main에서 data URL로 받아 온다 (CSP: img-src data:)
  function hydrate(root) {
    root.querySelectorAll('.chat-img').forEach(async (b) => {
      const img = b.querySelector('img');
      if (!img || img.src) return;
      try {
        const url = bridge.chatlog && await bridge.chatlog.file(b.dataset.path);
        if (url) { img.onload = () => { const l = $('chatList'); if (l) l.scrollTop = l.scrollHeight; }; img.src = url; } else b.classList.add('miss');
      } catch (_) { b.classList.add('miss'); }
    });
    root.querySelectorAll('.chat-img, .chat-file').forEach((b) => {
      if (b.dataset.bound) return;
      b.dataset.bound = '1';
      b.addEventListener('click', () => { if (bridge.chatlog && bridge.chatlog.open) bridge.chatlog.open(b.dataset.path); });
    });
  }

  function onLive(m) {
    if (!m || !isOpen()) return;
    const norm = fromServer(m);
    if (norm.topic !== topic().id) return;
    const list = $('chatList');
    if (!list || state.loading) return;
    if (list.querySelector(`.chat-msg[data-id="${norm.id}"]`)) return;
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    const empty = list.querySelector('.chat-empty');
    if (empty) empty.remove();
    list.insertAdjacentHTML('beforeend', row(norm));
    hydrate(list);
    if (near) list.scrollTop = list.scrollHeight;
  }

  /* ---------------------------------------------------------------- @ 태그 자동완성 */
  function mentionPanel() { return $('chatMention'); }

  function mentionQuery() {
    const i = $('chatText');
    if (!i) return null;
    const caret = i.selectionStart == null ? i.value.length : i.selectionStart;
    const before = i.value.slice(0, caret);
    const at = before.lastIndexOf('@');
    if (at < 0) return null;
    // '@' 앞이 글자면 멘션이 아니다 (메일 주소 등)
    if (at > 0 && !/\s/.test(before[at - 1])) return null;
    const q = before.slice(at + 1);
    if (/\s/.test(q)) return null;
    return { at, q };
  }

  function paintMention() {
    const box = mentionPanel();
    if (!box) return;
    const m = mentionQuery();
    if (!m) { ment.open = false; ment.list = []; box.hidden = true; box.innerHTML = ''; return; }
    const q = m.q.toLowerCase();
    ment.list = DIR.filter((d) => !q || d.name.includes(q) || d.handle.startsWith(q) || d.id.startsWith(q));
    ment.at = m.at;
    if (!ment.list.length) { ment.open = false; box.hidden = true; box.innerHTML = ''; return; }
    ment.open = true;
    ment.idx = Math.max(0, Math.min(ment.idx, ment.list.length - 1));
    box.hidden = false;
    box.innerHTML = ment.list.map((d, i) => `<button type="button" class="m${i === ment.idx ? ' sel' : ''}" data-i="${i}">`
      + (d.raw ? '<span class="badge">ALL</span>'
        : FACE.has(d.id) ? `<span class="avatar" data-bot="${d.id}"></span>` : '<span class="ph">?</span>')
      + `<b>${esc(d.name)}</b><em>@${esc(d.handle)}</em></button>`).join('');
    box.querySelectorAll('.m').forEach((b) => b.addEventListener('click', () => applyMention(Number(b.dataset.i))));
    const cur = box.querySelector('.m.sel');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }

  function applyMention(i) {
    const d = ment.list[i];
    const inp = $('chatText');
    if (!d || !inp) return;
    const caret = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
    const head = inp.value.slice(0, ment.at);
    const tail = inp.value.slice(caret);
    const mid = '@' + (d.raw ? d.handle : d.name) + ' ';
    inp.value = head + mid + tail;
    const pos = (head + mid).length;
    inp.setSelectionRange(pos, pos);
    ment.open = false;
    const box = mentionPanel();
    if (box) { box.hidden = true; box.innerHTML = ''; }
    inp.focus();
  }

  function closeMention() {
    ment.open = false;
    const box = mentionPanel();
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  // 보낼 때: '@이름' → '@짧은 id' (7203 확정: @clawd, @oiji, @osanji, @oyonji …)
  function withMentions(text) {
    let out = String(text);
    for (const d of DIR) {
      if (!out.includes('@' + d.name)) continue;
      out = out.split('@' + d.name).join('@' + d.handle);
    }
    return out;
  }

  /* ---------------------------------------------------------------- 보내기 + 첫 로그인 */
  const STEP = {
    'need-config': { label: '텔레그램 API ID · Hash (my.telegram.org)', ph: 'API ID 숫자 / Hash', btn: '저장' },
    'need-login': { label: '텔레그램 로그인: 전화번호', ph: '+82 10…', btn: '코드 받기' },
    'code-sent': { label: '텔레그램으로 온 코드', ph: '12345', btn: '확인' },
    'need-password': { label: '2단계 비밀번호', ph: '비밀번호', btn: '확인', secret: true }
  };

  async function refreshStatus() {
    if (!bridge.chat || !bridge.chat.status) { state.status = { status: 'off' }; paintInput(); paintLogin(); paintServer(); return; }
    try { state.status = await bridge.chat.status(); } catch (_) { state.status = { status: 'error' }; }
    if (state.status && state.status.status === 'off' && bridge.chat.connect) {
      try { state.status = await bridge.chat.connect(); } catch (_) { /* 그대로 */ }
    }
    paintInput();
    paintLogin();
    paintServer();
  }

  function paintInput() {
    const st = (state.status && state.status.status) || 'off';
    const input = $('chatText');
    const btn = $('chatSend');
    const note = $('chatNote');
    if (!input || !btn || !note) return;
    // 장현님 4832: 채팅 화면에 연결 정보(API·로그인 안내)를 띄우지 않는다. 연결 전이면 보낼 때만 한 줄 안내
    if (st !== 'ready') {
      note.hidden = true;
      input.type = 'text';
      input.placeholder = isCustom() ? '메시지' : '메시지';
      input.dataset.step = 'locked';
      btn.textContent = st === 'connecting' ? '연결 중…' : '보내기';
      return;
    }
    note.hidden = true;
    input.type = 'text';
    input.placeholder = topic().label + '에 보내기';
    btn.textContent = '보내기';
    input.dataset.step = st;
  }

  function lockedHint() {
    if (isCustom()) {
      const msg = (state.status && state.status.message) || '';
      return msg ? `보내기 전에 SETTINGS > 채팅 서버 주소를 확인해 주세요 · ${msg}` : '보내기는 SETTINGS > 채팅 서버 주소를 넣고 연결한 뒤에 돼요';
    }
    return '보내기는 SETTINGS > 텔레그램 연결에서 로그인한 뒤에 돼요';
  }

  async function submit(ev) {
    if (ev) ev.preventDefault();
    const input = $('chatText');
    const v = input.value.trim();
    const st = input.dataset.step;
    const c = bridge.chat || {};
    if (st === 'locked') {
      flash(lockedHint());
      setTimeout(() => { const n = $('chatNote'); if (n && input.dataset.step === 'locked') n.hidden = true; }, 3500);
      return;
    }
    try {
      if (st === 'ready') {
        if (!v) return;
        input.disabled = true;
        closeMention();
        await c.send({ text: withMentions(v), topicId: topic().id });
        input.value = '';
      } else if (isCustom()) {
        state.status = c.connect ? await c.connect() : state.status;
      } else if (st === 'need-config') {
        const [id, hash] = v.split(/[\s/,]+/);
        if (!/^\d+$/.test(id || '') || !hash) { flash('API ID(숫자)와 Hash를 띄어서 넣어 주세요'); return; }
        await bridge.saveSettings({ tgApiId: id, tgApiHash: hash });
        input.value = '';
        state.status = await c.connect();
      } else if (st === 'need-login') {
        if (!v) return;
        state.status = await c.sendCode(v);
        input.value = '';
      } else if (st === 'code-sent') {
        if (!v) return;
        state.status = await c.submitCode(v);
        input.value = '';
      } else if (st === 'need-password') {
        if (!v) return;
        state.status = await c.submitPassword(v);
        input.value = '';
      } else if (c.connect) {
        state.status = await c.connect();
      }
    } catch (err) {
      flash(err && err.message ? err.message : '실패');
    } finally {
      input.disabled = false;
      paintInput();
      paintServer();
      // 보낸 뒤에도 입력칸에 커서를 남긴다 (disabled 되면서 포커스가 빠짐, 장현님 서버 22·24)
      if (!input.disabled) input.focus();
    }
  }

  function flash(msg) {
    const note = $('chatNote');
    if (!note) return;
    note.hidden = false;
    note.textContent = msg;
  }

  /* ---------------------------------------------------------------- 밖에서 부르는 것 (app.js) */
  function isOpen() { const v = $('chatView'); return !!v && !v.hidden; }

  async function show() {
    setLevel(1);
    paintTopics();
    // 연결 상태를 먼저 알아야 '주소를 넣어 주세요'와 '대화 없음'을 구분한다
    if (isCustom()) await refreshStatus();
    await loadTopics();
    paintTopics();
    loadMessages();
    if (!isCustom()) refreshStatus();
  }

  function init() {
    const form = $('chatForm');
    if (form) form.addEventListener('submit', submit);
    // 입력칸에서 키 입력이 기기 단축키로 새지 않게
    const input = $('chatText');
    // Esc는 통과시켜 뒤로가기가 되게 (QA 1.0.22 #1)
    if (input) input.addEventListener('keydown', (e) => {
      // @ 자동완성 열려 있으면 ↑↓ = 후보, Enter/Tab = 고르기, Esc = 닫기
      if (ment.open) {
        if (e.key === 'ArrowDown') { e.preventDefault(); ment.idx = (ment.idx + 1) % ment.list.length; paintMention(); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); ment.idx = (ment.idx - 1 + ment.list.length) % ment.list.length; paintMention(); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); applyMention(ment.idx); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMention(); return; }
      }
      if (e.key !== 'Escape') e.stopPropagation();
    });
    if (input) {
      input.addEventListener('input', () => { ment.idx = 0; paintMention(); });
      input.addEventListener('click', () => paintMention());
    }
    const btn = $('tgLoginBtn');
    if (btn) btn.addEventListener('click', login);
    const step = $('tgStep');
    if (step) step.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); login(); } });
    const cbtn = $('chatConnectBtn');
    if (cbtn) cbtn.addEventListener('click', connectServer);
    refreshStatus();
    if (bridge.chatlog && bridge.chatlog.onMessage && !isCustom()) bridge.chatlog.onMessage(onLive);
    if (bridge.chat && bridge.chat.onStatus) bridge.chat.onStatus((s) => {
      const was = (state.status && state.status.status) || 'off';
      state.status = s;
      if (isOpen()) paintInput();
      paintLogin(); paintServer();
      // 주소·토콘을 넣어 방금 연결됐으면 대화를 다시 불러온다
      if (isCustom() && was !== 'ready' && s && s.status === 'ready' && isOpen()) {
        loadTopics().then(() => { paintTopics(); loadMessages(); });
      }
    });
    // 자체 채팅 서버: 새 메시지는 서버 push(또는 3초 폴링)로 들어온다
    if (bridge.chat && bridge.chat.onMessage) bridge.chat.onMessage((m) => { if (isCustom()) onLive(m); });
  }

  // ↑↓ = 목록 스크롤 (끝에서 탭을 넘기지 않음, QA 1.0.22 #2)
  function scroll(dir) {
    const l = $('chatList');
    if (!l) return;
    l.scrollBy({ top: dir * Math.max(40, Math.round(l.clientHeight * 0.7)), behavior: 'smooth' });
  }

  /* ---------------------------------------------------------------- SETTINGS > 채팅 서버
   * 서버 주소·토큰은 여기서 저장(app.js saveSettings)하고, main이 채팅을 새로 만들어 다시 붙는다 */
  function paintServer() {
    const tag = $('chatServerState'), note = $('chatServerNote'), btn = $('chatConnectBtn');
    if (!tag) { if (state.level === 2) paintInput(); return; }
    const st = (state.status && state.status.status) || 'off';
    const custom = isCustom();
    tag.dataset.st = st;
    tag.textContent = !custom ? '텔레그램 방식'
      : st === 'ready' ? '연결됨' : st === 'connecting' ? '연결 중…' : st === 'error' ? '연결 실패' : '연결 안 됨';
    if (btn) btn.textContent = st === 'ready' ? '다시 연결' : '연결';
    if (note && custom) {
      note.textContent = st === 'ready' || st === 'connecting'
        ? '서버에 연결됐어요. CHAT에서 봇들과 바로 대화해요.'
        : (state.status && state.status.message) || '서버 주소와 토큰을 넣고 연결을 누르면 CHAT에서 봇들과 대화해요.';
    }
  }

  async function connectServer() {
    const url = ($('chatServerUrl') || {}).value ? $('chatServerUrl').value.trim() : '';
    const token = ($('chatServerToken') || {}).value ? $('chatServerToken').value.trim() : '';
    if (url) await bridge.saveSettings({ chatServerUrl: url.replace(/\/+$/, ''), chatServerToken: token, chatMode: 'custom' });
    const c = bridge.chat || {};
    try {
      if (c.connect) state.status = await c.connect();
    } catch (err) {
      flash(err && err.message ? err.message : '연결 실패');
    }
    paintServer();
    paintInput();
    loadTopics().then(() => { paintTopics(); loadMessages(); });
  }

  /* ---------------------------------------------------------------- SETTINGS > 텔레그램 연결 (QA 1.0.22 #6)
   * 로그인 버튼 = state.setup 을 켜고 기존 단계(API → 전화번호 → 코드 → 2단계 비밀번호)를 이 칸에서 진행 */
  function paintLogin() {
    const btn = $('tgLoginBtn'), wrap = $('tgStepWrap'), lab = $('tgStepLabel'), inp = $('tgStep'), tag = $('tgState');
    const st = (state.status && state.status.status) || 'off';
    const s = window.__aimonSettings || {};
    const id = $('tgApiId'), hash = $('tgApiHash');
    if (id && document.activeElement !== id && !id.value) id.value = s.tgApiId || '';
    if (hash && document.activeElement !== hash && !hash.value) hash.value = s.tgApiHash || '';
    if (tag) {
      tag.dataset.st = st;
      tag.textContent = st === 'ready' ? '연결됨' : st === 'connecting' ? '연결 중…' : st === 'code-sent' || st === 'need-password' ? '로그인 중' : '연결 안 됨';
    }
    const step = state.setup && STEP[st] && st !== 'need-config' ? STEP[st] : null;
    if (wrap) wrap.hidden = !step;
    if (step) {
      if (lab) lab.textContent = step.label.replace('텔레그램 로그인: ', '');
      if (inp) { inp.type = step.secret ? 'password' : 'text'; inp.placeholder = step.ph; }
      if (btn) btn.textContent = step.btn;
    } else if (btn) {
      btn.textContent = st === 'ready' ? '다시 연결' : '로그인';
    }
  }

  function note(msg) { const n = $('tgNote'); if (n) n.textContent = msg; }

  async function login() {
    const c = bridge.chat || {};
    const st = (state.status && state.status.status) || 'off';
    const id = ($('tgApiId') || {}).value ? $('tgApiId').value.trim() : '';
    const hash = ($('tgApiHash') || {}).value ? $('tgApiHash').value.trim() : '';
    const v = ($('tgStep') || {}).value ? $('tgStep').value.trim() : '';
    const btn = $('tgLoginBtn');
    try {
      if (btn) btn.disabled = true;
      if (state.setup && st === 'need-login' && v) { state.status = await c.sendCode(v); $('tgStep').value = ''; }
      else if (state.setup && st === 'code-sent' && v) { state.status = await c.submitCode(v); $('tgStep').value = ''; }
      else if (state.setup && st === 'need-password' && v) { state.status = await c.submitPassword(v); $('tgStep').value = ''; }
      else {
        if (!/^\d+$/.test(id) || !hash) { note('API ID(숫자)와 API Hash를 넣어 주세요 (my.telegram.org)'); return; }
        state.setup = true;
        const s = window.__aimonSettings || {};
        if (s.tgApiId !== id || s.tgApiHash !== hash) await bridge.saveSettings({ tgApiId: id, tgApiHash: hash });
        if (c.connect) state.status = await c.connect();
      }
      const now = (state.status && state.status.status) || 'off';
      note(now === 'ready' ? '연결됐어요. CHAT에서 보낼 수 있어요.' : (state.status && state.status.message) || '');
      if (STEP[now] && now !== 'need-config') { const i = $('tgStep'); if (i) setTimeout(() => i.focus(), 0); }
    } catch (err) {
      note(err && err.message ? err.message : '실패');
    } finally {
      if (btn) btn.disabled = false;
      paintLogin();
      paintInput();
    }
  }

  /* IA v3.1 CHAT: L1 토픽 목록 → L2 대화(◀▶ = 메시지 이전/다음, ✓ = 액션바) → L3 액션바 */
  function focusInput() { const i = $('chatText'); if (i) i.focus(); }

  function runAction() {
    if (state.quick >= 0) { sendQuick(); return; }
    if (state.act === 0) { state.act = -1; paintActions(); focusInput(); return; } // 답장 = 키보드
    if (state.act === 1) { state.quick = 0; paintActions(); return; }              // 빠른 답 = 템플릿
    if (state.act === 2) { copyLast(); state.act = -1; paintActions(); return; }     // 복사
  }

  async function sendQuick() {
    const q = QUICK[state.quick];
    const c = bridge.chat || {};
    const st = (state.status && state.status.status) || 'off';
    if (!q || st !== 'ready' || !c.send) { flash(st === 'ready' ? '보낼 수 없어요' : lockedHint()); return; }
    try {
      await c.send({ text: q, topicId: topic().id });
      state.act = -1; state.quick = -1; paintActions();
      flash('보냄 ✓');
      setTimeout(() => { const n = $('chatNote'); if (n && n.textContent === '보냄 ✓') n.hidden = true; }, 1500);
      loadMessages();
    } catch (err) { flash(err && err.message ? err.message : '보내지 못했어요'); }
  }

  function copyLast() {
    const last = [...state.msgs].reverse().find((m) => m.text);
    if (!last) { flash('복사할 메시지가 없어요'); return; }
    try {
      navigator.clipboard.writeText(String(last.text));
      flash('복사했어요 ✓');
      setTimeout(() => { const n = $('chatNote'); if (n && n.textContent === '복사했어요 ✓') n.hidden = true; }, 1500);
    } catch (_) { flash('복사하지 못했어요'); }
  }

  window.AimonChat = {
    show,
    scroll,
    login,
    connectServer,
    refreshStatus,
    entry: () => state.level,
    move: (n) => {
      if (state.level === 1) { pick(state.idx + n); return; }
      if (state.act >= 0) {
        if (state.quick >= 0) { state.quick = ((state.quick + n) % QUICK.length + QUICK.length) % QUICK.length; paintActions(); return; }
        state.act = ((state.act + n) % 3 + 3) % 3; paintActions(); return;
      }
      scroll(n);
    },
    ok: () => {
      if (state.level === 1) { enter(); return; }
      if (state.act >= 0) { runAction(); return; }
      state.act = 0; paintActions();
    },
    back: () => {
      if (state.act >= 0) { state.act = -1; state.quick = -1; paintActions(); return true; }
      if (state.level === 2) { setLevel(1); return true; }
      return false;
    },
    step: (n) => pick(state.idx + n),
    focusInput,
    mentionText: withMentions,
    // SETTINGS·ROOM이 쓰는 실제 연결 상태 (숫자·문구는 실제 값만)
    connState: () => {
      const st = (state.status && state.status.status) || 'off';
      const custom = isCustom();
      return {
        status: st,
        text: st === 'ready' ? (state.status && state.status.message) || '연결됨'
          : st === 'connecting' ? '연결 중…' : st === 'error' ? '연결 실패' : '연결 안 됨',
        short: st === 'ready' ? '연결됨' : st === 'connecting' ? '연결 중…' : '연결 안 됨',
        mode: custom ? 'custom' : 'telegram'
      };
    },
    tgInfo: () => {
      const st = (state.status && state.status.status) || 'off';
      const step = state.setup && STEP[st] && st !== 'need-config' ? STEP[st] : null;
      return {
        status: st,
        text: st === 'ready' ? '로그인됨' : step ? '로그인 중' : '연결 안 됨',
        short: st === 'ready' ? '연결됨' : '연결 안 됨',
        step: !!step,
        stepLabel: step ? step.label.replace('텔레그램 로그인: ', '') : '',
        action: step ? '다음 단계' : st === 'ready' ? '다시 연결' : '로그인'
      };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

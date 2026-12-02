/* A.I.Mon — CHAT 화면 (장현님 11-29 4725·4728)
 * USAGE 대신 텔레그램 그룹 채팅. 토픽별로 대화와 올린 파일(그림)을 본다.
 * 읽기: 이 PC 채팅 기록(로그 봇, C:/claude-telegram/chatlog) — 로그인 없이 바로 보임
 * 보내기: 앱 안 텔레그램 로그인(장현님 계정, docs/CHAT.md) 후. 봇 초대·방 설정은 텔레그램에서
 */
(function () {
  'use strict';

  const bridge = window.botHouse || window.PreviewBridge || {};
  const $ = (id) => document.getElementById(id);

  // 토픽: 일반 · 봇 작업방 · 브리핑 (docs/RULES.md 2장). 그 밖의 토픽은 기록에 있으면 뒤에 붙는다
  const KNOWN = [
    { id: null, label: '일반' },
    { id: 4559, label: '봇 작업방' },
    { id: 595, label: '브리핑' }
  ];
  const BOT_OF = {
    xky_oiji_bot: 'oiji', xky_takuan_bot: 'takuan', xky_sbji_bot: 'sbji', xky_claude_bot: 'claude',
    xky_instinct_bot: 'instinct', xky_osanji_bot: 'osanji', xky_osaji_bot: 'osaji'
  };
  const NAME_OF = { oiji: 'OIJI', takuan: 'TAKUAN', sbji: 'SBJI', claude: 'CLAUDE', instinct: 'INSTINCT', osanji: 'OSANJI', osaji: 'OSAJI' };
  const LIMIT = 60;

  const state = { topics: KNOWN.slice(), idx: 0, msgs: [], status: null, loading: false };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function who(m) {
    if (m.isBot) {
      const id = BOT_OF[m.from];
      return { id: id || null, name: id ? NAME_OF[id] : m.from.replace(/_bot$/, '').toUpperCase(), me: false };
    }
    if (/^\s*\[Instinct\]/i.test(m.text)) return { id: 'instinct', name: 'INSTINCT', me: false };
    return { id: null, name: '장현', me: true };
  }

  function hhmm(t) {
    const d = new Date(t);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function topic() { return state.topics[state.idx] || KNOWN[0]; }

  /* ---------------------------------------------------------------- 토픽 */
  async function loadTopics() {
    if (!bridge.chatlog) return;
    try {
      const seen = await bridge.chatlog.topics();
      const extra = (seen || []).filter((t) => t.topic != null && !KNOWN.some((k) => k.id === t.topic) && t.count >= 3)
        .sort((a, b) => b.last - a.last)
        .map((t) => ({ id: t.topic, label: '토픽 ' + t.topic }));
      const cur = topic().id;
      state.topics = KNOWN.concat(extra);
      state.idx = Math.max(0, state.topics.findIndex((t) => t.id === cur));
    } catch (_) { /* 기본 3개 */ }
  }

  function paintTopics() {
    const box = $('chatTopics');
    if (!box) return;
    box.innerHTML = state.topics.map((t, i) =>
      `<button type="button" class="chat-topic${i === state.idx ? ' on' : ''}" data-i="${i}">${esc(t.label)}</button>`).join('');
    box.querySelectorAll('.chat-topic').forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.i))));
    const on = box.querySelector('.chat-topic.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
    if (!bridge.chatlog) { list.innerHTML = '<p class="chat-empty">채팅 기록을 읽을 수 없어요</p>'; return; }
    state.loading = true;
    const want = topic().id;
    let msgs = [];
    try { msgs = await bridge.chatlog.history({ topic: want, limit: LIMIT }); } catch (_) { msgs = []; }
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
        <div class="chat-meta"><b${w.id ? ` data-bot="${w.id}"` : ''}>${esc(w.name)}</b><time>${hhmm(m.date)}</time><span class="chat-no">#${m.id}${m.replyToId ? ` ↩${m.replyToId}` : ''}</span></div>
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
    if (!m || m.topic !== topic().id || !isOpen()) return;
    const list = $('chatList');
    if (!list || state.loading) return;
    if (list.querySelector(`.chat-msg[data-id="${m.id}"]`)) return;
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    const empty = list.querySelector('.chat-empty');
    if (empty) empty.remove();
    list.insertAdjacentHTML('beforeend', row(m));
    hydrate(list);
    if (near) list.scrollTop = list.scrollHeight;
  }

  /* ---------------------------------------------------------------- 보내기 + 첫 로그인 */
  const STEP = {
    'need-config': { label: '텔레그램 API ID · Hash (my.telegram.org)', ph: 'API ID 숫자 / Hash', btn: '저장' },
    'need-login': { label: '텔레그램 로그인: 전화번호', ph: '+82 10…', btn: '코드 받기' },
    'code-sent': { label: '텔레그램으로 온 코드', ph: '12345', btn: '확인' },
    'need-password': { label: '2단계 비밀번호', ph: '비밀번호', btn: '확인', secret: true }
  };

  async function refreshStatus() {
    if (!bridge.chat || !bridge.chat.status) { state.status = { status: 'off' }; paintInput(); paintLogin(); return; }
    try { state.status = await bridge.chat.status(); } catch (_) { state.status = { status: 'error' }; }
    if (state.status && state.status.status === 'off' && bridge.chat.connect) {
      try { state.status = await bridge.chat.connect(); } catch (_) { /* 그대로 */ }
    }
    paintInput();
    paintLogin();
  }

  function paintInput() {
    const st = (state.status && state.status.status) || 'off';
    const input = $('chatText');
    const btn = $('chatSend');
    const note = $('chatNote');
    if (!input || !btn || !note) return;
    const step = STEP[st];
    // 장현님 4832: 채팅 화면에 텔레그램 연결 정보(API·로그인 안내)를 띄우지 않는다. 입력칸은 그대로 두고,
    // 연결 전이면 보낼 때만 한 줄 안내
    if (st !== 'ready') {
      note.hidden = true;
      input.type = 'text';
      input.placeholder = '메시지';
      btn.textContent = '보내기';
      input.dataset.step = 'locked';
      return;
    }
    if (st === 'ready') {
      note.hidden = true;
      input.type = 'text';
      input.placeholder = topic().label + '에 보내기';
      btn.textContent = '보내기';
    } else if (step) {
      note.hidden = false;
      note.textContent = step.label;
      input.type = step.secret ? 'password' : 'text';
      input.placeholder = step.ph;
      btn.textContent = step.btn;
    } else {
      note.hidden = false;
      note.textContent = st === 'connecting' ? '텔레그램 연결 중…' : (state.status && state.status.message) || '보내기는 텔레그램 연결 후';
      input.placeholder = '읽기만 가능';
      btn.textContent = '다시 연결';
    }
    input.dataset.step = st;
  }

  async function submit(ev) {
    if (ev) ev.preventDefault();
    const input = $('chatText');
    const v = input.value.trim();
    const st = input.dataset.step;
    const c = bridge.chat || {};
    if (st === 'locked') {
      flash('보내기는 SETTINGS > 텔레그램 연결에서 로그인한 뒤에 돼요');
      setTimeout(() => { const n = $('chatNote'); if (n && input.dataset.step === 'locked') n.hidden = true; }, 2500);
      return;
    }
    try {
      if (st === 'ready') {
        if (!v) return;
        input.disabled = true;
        await c.send({ text: v, topicId: topic().id });
        input.value = '';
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
    paintTopics();
    await loadTopics();
    paintTopics();
    loadMessages();
    refreshStatus();
  }

  function init() {
    const form = $('chatForm');
    if (form) form.addEventListener('submit', submit);
    // 입력칸에서 키 입력이 기기 단축키로 새지 않게
    const input = $('chatText');
    // Esc는 통과시켜 뒤로가기가 되게 (QA 1.0.22 #1)
    if (input) input.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    const btn = $('tgLoginBtn');
    if (btn) btn.addEventListener('click', login);
    const step = $('tgStep');
    if (step) step.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); login(); } });
    refreshStatus();
    if (bridge.chatlog && bridge.chatlog.onMessage) bridge.chatlog.onMessage(onLive);
    if (bridge.chat && bridge.chat.onStatus) bridge.chat.onStatus((s) => { state.status = s; if (isOpen()) paintInput(); paintLogin(); });
  }

  // ↑↓ = 목록 스크롤 (끝에서 탭을 넘기지 않음, QA 1.0.22 #2)
  function scroll(dir) {
    const l = $('chatList');
    if (!l) return;
    l.scrollBy({ top: dir * Math.max(40, Math.round(l.clientHeight * 0.7)), behavior: 'smooth' });
  }

  /* ---------------------------------------------------------------- SETTINGS > 텔레그램 연결 (QA 1.0.22 #6)
   * 로그인 버튼 = state.setup 을 켜고 기존 단계(API → 전화번호 → 코드 → 2단계 비밀번호)를 이 칸에서 진행 */
  function paintLogin() {
    const btn = $('tgLoginBtn'), wrap = $('tgStepWrap'), lab = $('tgStepLabel'), inp = $('tgStep'), tag = $('tgState');
    if (!btn) return;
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
    wrap.hidden = !step;
    if (step) {
      lab.textContent = step.label.replace('텔레그램 로그인: ', '');
      inp.type = step.secret ? 'password' : 'text';
      inp.placeholder = step.ph;
      btn.textContent = step.btn;
    } else {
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

  window.AimonChat = {
    show,
    scroll,
    login,
    step: (n) => pick(state.idx + n),
    focusInput: () => { const i = $('chatText'); if (i) i.focus(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

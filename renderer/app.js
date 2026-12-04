/* Bot House — 화면 조립과 상태 표시 */
(function () {
  'use strict';

  const bridge = window.botHouse || window.PreviewBridge;

  const el = (id) => document.getElementById(id);

  const app = {
    settings: {},
    bots: {},
    botDefs: [],
    claude: {},
    logs: [],
    selected: null,
    avatarFrame: 0,
    statusServer: {},
    popBot: null,
    usage: null,
    update: {},
    view: 'house',   // 홈 = ROOM (장현님 11-26)
    sheet: null,
    careIdx: 0,
    focus: 'tabs',   // 'tabs' = 상단 탭 줄, 'view' = 화면 안
    settingIdx: 0
  };

  const BOT_IDS = ['oiji', 'takuan', 'sbji', 'claude', 'instinct', 'osanji', 'osaji'];
  const VIEWS = ['tamagotchi', 'house', 'chat', 'settings'];
  // 홀로그램 UI 상단 탭 순서 (← →): ROOM · CHARACTERS · CHAT · SETTINGS (장현님 11-29: USAGE 대신 텔레그램 채팅)
  const TABS = ['house', 'tamagotchi', 'chat', 'settings'];
  const TAB_OF = { house: 'room', tamagotchi: 'characters', chat: 'chat', settings: 'settings' };
  // SETTINGS 탭에서 ← → 로 고르고 ✓ 로 누르는 줄
  // 자체 채팅 서버 칸 (chat-custom.js): 서버 주소 · 토큰 · 연결 / 텔레그램 연결 칸 (QA 1.0.22 #6)
  const SETTING_ROWS = ['chatServerUrl', 'chatServerToken', 'chatConnectBtn', 'claudeLog', 'tgApiId', 'tgApiHash', 'tgStep', 'tgLoginBtn', 'settingsBtn', 'updateRow'];
  // 장현님 12-02 6697: 케어 = 쓰다듬기 + 인사하기 (간식·응원·재우기 없음, 상태를 못 바꾸니까)
  const CARE = ['pet', 'greet'];
  // Mons 화면 하단 감정 바: 아래 ◀ ▶ 로 고르고 ✓ 로 바로 실행 (장현님 11-27)
  // 장현님 11-29: MONS = 캐릭터 리스트 → ✓ 로 들어가기 → 안에서 하단 감정 3개 (◀ ▶ 고르기, ✓ 실행), 뒤로 = 리스트
  const EMOTE_BAR = [
    { act: 'pet', icon: '🤚', label: '쓰다듬기' },
    { act: 'greet', icon: '👋', label: '인사하기' }
  ];
  // 홀로그램·글자 크기 (장현님 11-29: 글자 최소 10pt). 기본 크기 글자 10px × 1.35 = 13.5px ≈ 10pt
  const HOLO_SIZES = [
    { id: 'normal', label: '보통', z: 1.35 },
    { id: 'large', label: '크게', z: 1.55 },
    { id: 'xlarge', label: '아주 크게', z: 1.75 }
  ];
  const DEVICE_SIZES = [{ v: 0.8, label: '작게' }, { v: 1, label: '보통' }];
  const isHolo = () => document.documentElement.classList.contains('ui-holo');

  const stateLabel = {
    working: '작업 중',
    idle: '쉬는 중',
    offline: '오프라인'
  };

  function timeAgo(ts) {
    if (!ts) return '-';
    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);
    if (min < 1) return '방금';
    if (min < 60) return `${min}분 전`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}시간 전`;
    return `${Math.floor(hr / 24)}일 전`;
  }

  function elapsed(ts) {
    if (!ts) return '-';
    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);
    if (min < 1) return '방금 연결';
    if (min < 60) return `${min}분째 연결`;
    const hr = Math.floor(min / 60);
    const rest = min % 60;
    return `${hr}시간 ${rest}분째`;
  }

  function setAvatar(node, id, anim = 'idle') {
    if (!node) return;
    node.dataset.bot = id;
    node.dataset.anim = anim;
    node.style.backgroundImage = `url('../assets/sprites/${id}.png')`;
  }

  // 시트 크기를 한 번 읽어 둔다: 높이 256 이상이면 새 시트(128칸 4열 × 5행), 아니면 예전 32px 한 줄.
  const sheetDims = {};
  function sheetDim(id) {
    if (!sheetDims[id]) {
      sheetDims[id] = { w: 0, h: 0 };
      const img = new Image();
      img.onload = () => { sheetDims[id] = { w: img.width, h: img.height }; };
      img.src = `../assets/sprites/${id}.png`;
    }
    return sheetDims[id];
  }

  // 바뀐 때만 쓴다 (같은 값을 다시 써도 스타일 재계산이 돈다)
  function setBg(node, size, pos) {
    if (node.dataset.bgs !== size) { node.dataset.bgs = size; node.style.backgroundSize = size; }
    if (node.dataset.bgp !== pos) { node.dataset.bgp = pos; node.style.backgroundPosition = pos; }
  }

  function paintAvatars() {
    const frames = { idle: [0, 1], walk: [2, 3, 4, 5], work: [6, 7, 8, 9], sleep: [10] };
    const gridRows = { idle: 0, emotion: 1, work: 2, sleep: 3, walk: 4 };
    app.avatarFrame += 1;
    if (document.hidden) return;
    // 보이는 아바타만, 크기는 먼저 한꺼번에 읽는다 (매 틱 레이아웃 강제 줄이기)
    const nodes = [...document.querySelectorAll('.avatar')].filter((n) => n.dataset.bot && !n.closest('[hidden]'));
    const sizes = nodes.map((n) => n.offsetWidth);
    nodes.forEach((node, ni) => {
      const id = node.dataset.bot;
      if (!sizes[ni]) return;
      const src = `url('../assets/sprites/${id}.png')`;
      if (node.style.backgroundImage !== src) node.style.backgroundImage = src;
      const st = (app.bots[id] && app.bots[id].state) || 'idle';
      const anim = st === 'working' ? 'work' : st === 'offline' || (app.bots[id] && app.bots[id].sleeping) ? 'sleep' : 'idle';
      const step = Math.floor(app.avatarFrame / (anim === 'work' ? 3 : 6));
      const size = sizes[ni]; // 레이아웃 크기 (홀로그램 zoom 영향 없음)
      const dim = sheetDim(id);
      if (dim.h >= 256) {
        const k = size / 128;
        const cols = Math.min(4, Math.max(1, Math.floor(dim.w / 128))); // 아바타는 대기·작업·잠만 → 4칸
        setBg(node, `${dim.w * k}px ${dim.h * k}px`, `${-(step % cols) * size}px ${-gridRows[anim] * size}px`);
      } else {
        const list = frames[anim];
        const idx = list[step % list.length];
        setBg(node, `${size * 11}px ${size}px`, `${-idx * size}px 0`);
      }
    });
  }

  /* -------------------------------------------------- 상태 표시 */
  function renderStatusBar() {
    const bar = el('statusbar');
    bar.innerHTML = '';
    for (const id of BOT_IDS) {
      const def = app.botDefs.find((b) => b.id === id) || { name: id, role: '' };
      const st = app.bots[id] || { state: 'idle' };
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `status-chip ${st.state}${app.selected === id ? ' active' : ''}`;
      chip.dataset.bot = id;
      chip.innerHTML = `
        <span class="avatar chip-avatar" data-bot="${id}"></span>
        <span class="meta">
          <span class="name">${def.name}</span>
          <span class="state">${stateLabel[st.state] || '쉬는 중'}${st.state === 'working' && st.note ? ' · ' + st.note : ''}</span>
        </span>
        <span class="led"></span>`;
      chip.addEventListener('click', () => openPopover(id));
      bar.appendChild(chip);
      setAvatar(chip.querySelector('.avatar'), id);
    }
    paintAvatars();
  }

  function renderBotList() {
    const list = el('botList');
    list.innerHTML = '';
    for (const id of BOT_IDS) {
      const def = app.botDefs.find((b) => b.id === id) || { name: id, role: '' };
      const st = app.bots[id] || { state: 'idle' };
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `bot-row${app.selected === id ? ' active' : ''}`;
      row.innerHTML = `
        <span class="avatar" data-bot="${id}"></span>
        <span class="info">
          <span class="line1">
            <span class="name">${def.name}</span>
            <span class="pill ${st.state}">${stateLabel[st.state] || '쉬는 중'}</span>
          </span>
          <span class="note">${st.note || def.role || ''}</span>
        </span>
        <span class="when">${timeAgo(st.lastActivity)}</span>`;
      if (row.querySelector('.when').textContent === '-') row.querySelector('.when').textContent = '';
      row.addEventListener('click', () => openPopover(id));
      list.appendChild(row);
      setAvatar(row.querySelector('.avatar'), id);
    }
    paintAvatars();
  }

  const CLAUDE_CHIP = {
    running: ['연결됨', 'running'],
    starting: ['연결 중', 'retrying'],
    retrying: ['다시 연결 중', 'retrying'],
    exited: ['끊김', 'exited'],
    error: ['오류', 'error'],
    stopped: ['멈춤', 'stopped']
  };

  function renderClaudeCard() {
    const c = app.claude || {};
    const label = CLAUDE_CHIP[c.status] || ['확인 중', 'stopped'];
    const chip = el('claudeChip');
    const working = c.status === 'running' && app.bots.claude && app.bots.claude.state === 'working';
    chip.textContent = working ? '작업 중' : label[0];
    chip.className = 'chip ' + (working ? 'working' : label[1]);
    el('claudeSub').textContent = c.message || (c.status === 'running' ? '채널이 켜져 있어요' : '연결되지 않았어요');
    el('claudeCwd').textContent = c.cwd || '-';
    el('claudeCwd').title = c.cwd || '';
    el('claudeUptime').textContent = c.status === 'running' ? elapsed(c.startedAt) : '-';

    const pulse = el('logPulse');
    pulse.className = 'pulse' + (c.status === 'running' ? (working ? ' work' : ' on') : '');

    const led = el('shellLed');
    if (led) led.classList.toggle('off', !(c.status === 'running'));
  }

  function renderAll() {
    renderStatusBar();
    renderBotList();
    renderClaudeCard();
    renderUpdate();
    if (window.Tama) window.Tama.setBots(app.bots);
  }

  /* 업데이트 -------------------------------------------------- */
  function updateText(u) {
    const st = u.status || 'idle';
    if (st === 'dev') return '개발 실행 중에는 확인하지 않아요';
    if (st === 'checking') return '확인하는 중';
    if (st === 'available' || st === 'downloading') return u.message || `내려받는 중 ${u.percent || 0}%`;
    if (st === 'ready') return '재시작하면 적용돼요';
    if (st === 'none') return '지금이 최신 버전';
    if (st === 'error') return u.message || '확인하지 못했어요';
    return '확인 전';
  }

  function renderUpdate() {
    const u = app.update || {};
    const btn = el('updateBtn');
    const status = el('updateStatus');
    const rowState = el('updateRowState');
    const text = updateText(u);
    if (status) status.value = text;
    if (rowState) rowState.textContent = text;
    if (!btn) return;
    const show = u.status === 'available' || u.status === 'downloading' || u.status === 'ready';
    btn.hidden = !show;
    if (!show) return;
    el('updateLabel').textContent = u.status === 'ready' ? '재시작' : `새 버전 ${u.percent || 0}%`;
    btn.title = u.status === 'ready' ? '눌러서 재시작하고 새 버전을 적용해요' : '새 버전을 내려받는 중이에요';
    btn.classList.toggle('ready', u.status === 'ready');
  }

  /* -------------------------------------------------- 로그 */
  function appendLog(entry) {
    app.logs.push(entry);
    if (app.logs.length > 500) app.logs.shift();
    const body = el('logBody');
    if (!body || body.closest('[hidden]')) return;
    const line = document.createElement('div');
    line.className = `l-${entry.level || 'info'}`;
    const t = new Date(entry.t || Date.now());
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    const ss = String(t.getSeconds()).padStart(2, '0');
    line.textContent = `${hh}:${mm}:${ss}  ${entry.line}`;
    body.appendChild(line);
    while (body.childElementCount > 400) body.removeChild(body.firstChild);
    body.scrollTop = body.scrollHeight;
  }

  function renderLogBody() {
    const body = el('logBody');
    body.innerHTML = '';
    for (const entry of app.logs.slice(-300)) {
      const line = document.createElement('div');
      line.className = `l-${entry.level || 'info'}`;
      const t = new Date(entry.t || Date.now());
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      const ss = String(t.getSeconds()).padStart(2, '0');
      line.textContent = `${hh}:${mm}:${ss}  ${entry.line}`;
      body.appendChild(line);
    }
    body.scrollTop = body.scrollHeight;
  }

  /* -------------------------------------------------- 액정 시트 */
  const SHEETS = { menu: 'menuSheet', care: 'careSheet', log: 'logPanel' };

  function openSheet(name) {
    closeSheet();
    const node = el(SHEETS[name]);
    if (!node) return;
    app.sheet = name;
    node.hidden = false;
    const body = node.querySelector('.sheet-body');
    if (body) body.scrollTop = 0;
    if (name === 'log') renderLogBody();
    if (name === 'care') {
      const id = window.Tama ? window.Tama.focusId() : 'oiji';
      const def = app.botDefs.find((b) => b.id === id) || { name: '오이지', role: '' };
      const title = el('careTitle');
      if (title) title.textContent = `${def.name} 돌보기`;
      el('careName').textContent = def.name;
      const st = app.bots[id] || { state: 'idle' };
      el('careState').textContent = `${stateLabel[st.state] || '쉬는 중'}${st.note ? ' · ' + st.note : ''}`;
      setAvatar(el('careAvatar'), id);
      paintCareSelection();
    }
    if (window.Tama) window.Tama.setVisible(false);
  }

  function closeSheet() {
    Object.values(SHEETS).forEach((id) => { const n = el(id); if (n) n.hidden = true; });
    app.sheet = null;
    if (window.Tama) window.Tama.setVisible(app.view === 'tamagotchi');
  }

  function toggleSheet(name) {
    if (app.sheet === name) closeSheet();
    else openSheet(name);
  }

  function paintCareSelection() {
    document.querySelectorAll('#tamaControls .tama-btn').forEach((b, i) => {
      b.classList.toggle('sel', i === app.careIdx);
    });
  }

  function moveCare(step) {
    app.careIdx = (app.careIdx + step + CARE.length) % CARE.length;
    paintCareSelection();
  }

  function runCare() {
    const act = CARE[app.careIdx];
    const btn = document.querySelector(`#tamaControls .tama-btn[data-act="${act}"]`);
    if (btn) {
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 160);
    }
    // 액정을 닫아 반응(하트·간식·꽃가루)이 보이게 한다
    closeSheet();
    if (window.Tama) window.Tama.act(act);
  }

  /* -------------------------------------------------- 캐릭터 팝오버 */
  function openPopover(id) {
    const pp = el('popover');
    if (pp) { clearTimeout(pp._hudT); pp.classList.remove('hud-closing'); }
    app.selected = id;
    app.popBot = id;
    window.House.setSelected(id);
    renderAll();

    const def = app.botDefs.find((b) => b.id === id) || { name: id, role: '', handle: '' };
    const st = app.bots[id] || { state: 'idle' };
    el('popName').textContent = def.name;
    el('popRole').textContent = `${def.role || ''} · ${def.handle || ''}`;
    el('popState').textContent = stateLabel[st.state] || '쉬는 중';
    el('popLast').textContent = timeAgo(st.lastActivity);
    el('popNote').textContent = st.note || '-';
    setAvatar(el('popAvatar'), id);

    const toggle = el('popToggle');
    toggle.hidden = !app.isDev; // 시험용 버튼은 개발 실행에서만 (QA 1.0.22 #10)
    toggle.textContent = st.state === 'working' ? '테스트: 대기로 표시' : '테스트: 작업 중으로 표시';
    toggle.dataset.bot = id;

    const popLog = el('popLog');
    if (id === 'claude') {
      popLog.hidden = false;
      popLog.textContent = app.logs.slice(-3).map((l) => l.line).join('\n') || '아직 기록이 없어요.';
    } else {
      popLog.hidden = true;
    }

    const pop = el('popover');
    pop.hidden = false;
    // 홀로그램 ROOM 클로즈업: 상태 카드는 오른쪽에 고정
    const dock = isHolo() && app.view === 'house' && pop.parentElement === el('lcdScreen');
    pop.classList.toggle('dock', dock);
    if (dock) {
      pop.style.left = '';
      pop.style.top = `${lcdTopHeight() + 10}px`;
      return;
    }
    const anchor = (app.view === 'tamagotchi' && window.Tama ? window.Tama.anchorOf(id) : null)
      || window.House.anchorOf(id)
      || { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const rect = pop.getBoundingClientRect();
    // 홀로그램 모드에서는 팝업이 홀로그램 화면 안에 있으므로 그 화면 기준으로 자리를 잡는다
    const inHolo = pop.parentElement === el('lcdScreen');
    const box = inHolo ? el('lcdScreen').getBoundingClientRect()
      : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const pad = inHolo ? 8 : 12;
    const ax = anchor.x - box.left;
    const ay = anchor.y - box.top;
    // 홀로그램에서는 위쪽 탭 줄을 가리지 않게 그 아래부터 띄운다
    const topBar = inHolo ? lcdTopHeight() : 0;
    const left = Math.min(Math.max(pad, ax - rect.width / 2), box.width - rect.width - pad);
    const top = Math.min(Math.max(pad + topBar, ay - rect.height - 14), box.height - rect.height - pad);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  // 홀로그램 모드: 캐릭터 정보·설정 창을 기기 밖 별도 카드가 아니라 홀로그램 화면 안에 띄운다
  function lcdTopHeight() {
    const lcd = el('lcdScreen');
    const top = lcd && lcd.querySelector('.lcd-top');
    if (!top) return 0;
    return Math.max(0, top.getBoundingClientRect().bottom - lcd.getBoundingClientRect().top);
  }

  function mountHoloOverlays() {
    if (!document.documentElement.classList.contains('ui-holo')) return;
    const lcd = el('lcdScreen');
    if (!lcd) return;
    lcd.appendChild(el('popover'));
    lcd.appendChild(el('settingsModal'));
    // 홀로그램은 만지지 않는다: 안내 문구도 기기 버튼 기준으로
    const hint = el('sceneHint');
    if (hint) hint.textContent = '아래 ◀ ▶ 캐릭터 가까이 보기 · ✓ 집 전체';
    paintEmoteBar();
  }

  // 홀로 창 닫힘: 지이잉 직선으로 접혔다가 사라짐 (장현님 6956~6958)
  function hudClose(node, done) {
    if (!node || node.hidden || !isHolo()) { if (node) node.hidden = true; if (done) done(); return; }
    clearTimeout(node._hudT);
    node.classList.add('hud-closing');
    node._hudT = setTimeout(() => { node.classList.remove('hud-closing'); node.hidden = true; if (done) done(); }, 260);
  }

  function closePopover() {
    hudClose(el('popover'));
    app.selected = null;
    app.popBot = null;
    window.House.setSelected(null);
    renderAll();
  }

  /* -------------------------------------------------- 설정 */
  function fillSettings() {
    const s = app.settings;
    el('minimizeToTray').checked = !!s.minimizeToTray;
    el('launchAtLogin').checked = !!s.launchAtLogin;
    paintChatMode();
    el('claudeCommand').value = s.claudeCommand || '';
    el('claudeArgs').value = s.claudeArgs || '';
    el('statusApiEnabled').checked = !!s.statusApiEnabled;
    el('statusUrl').value = s.statusUrl || '';
    setThemeButtons(s.theme);
    el('apiDesc').innerHTML = `봇들이 <code>http://127.0.0.1:${s.statusApiPort || 47820}/status</code>로 상태를 알려줄 수 있어요.`;
  }

  function setThemeButtons(theme) {
    document.querySelectorAll('#themeSeg button').forEach((b) => {
      b.classList.toggle('on', b.dataset.theme === theme);
    });
  }

  function applyTheme(theme) {
    const mode = 'night'; // 낮 모드 삭제 (장현님 11-26: 홀로그램 콘셉트와 안 맞음)
    document.body.className = `theme-${mode}`;
    el('themeLabel').textContent = mode === 'day' ? '낮' : '밤';
    window.House.setTheme(mode);
    if (window.Tama) window.Tama.setTheme(mode);
  }

  async function saveSettings() {
    const patch = {
      minimizeToTray: el('minimizeToTray').checked,
      launchAtLogin: el('launchAtLogin').checked,
      chatMode: chatMode(),
      chatServerUrl: el('chatServerUrl') ? el('chatServerUrl').value.trim().replace(/\/+$/, '') : '',
      chatServerToken: el('chatServerToken') ? el('chatServerToken').value.trim() : '',
      claudeCommand: el('claudeCommand').value.trim() || 'claude',
      claudeArgs: el('claudeArgs').value.trim(),
      statusApiEnabled: el('statusApiEnabled').checked,
      statusUrl: el('statusUrl').value.trim(),
      theme: app.settings.theme
    };
    app.settings = await bridge.saveSettings(patch);
    el('saveState').textContent = '저장했어요';
    setTimeout(() => { el('saveState').textContent = ''; }, 1800);
    applyTheme(app.settings.theme);
  }

  /* -------------------------------------------------- 사용량 대시보드 */
  const TOOL_COLORS = { claude: '#ff7a59', codex: '#7bd1a8', gemini: '#8ab4ff' };
  const DAY_LABEL = ['일', '월', '화', '수', '목', '금', '토'];

  function fmtTokens(n) {
    const v = Number(n) || 0;
    if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return String(v);
  }

  function fmtFull(n) {
    return (Number(n) || 0).toLocaleString('ko-KR');
  }

  function fmtReset(iso) {
    if (!iso) return '';
    const t = new Date(iso);
    if (Number.isNaN(t.getTime())) return '';
    const diff = t.getTime() - Date.now();
    const day = DAY_LABEL[t.getDay()];
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    if (diff < 0) return `${day} ${hh}:${mm} 지남`;
    if (diff < 3600000) return `${Math.round(diff / 60000)}분 뒤 리셋`;
    return `${day} ${hh}:${mm} 리셋`;
  }

  function barsHtml(tool) {
    const days = tool.days || [];
    const max = Math.max(...days.map((d) => d.total), 1);
    return `<div class="bars">${days.map((d, i) => {
      const date = new Date(`${d.date}T00:00:00`);
      const label = DAY_LABEL[date.getDay()] || '';
      const h = Math.max(2, Math.round((d.total / max) * 32));
      const today = i === days.length - 1 ? ' today' : '';
      return `<div class="bar${today}" title="${d.date} · ${fmtFull(d.total)} 토큰"><i style="height:${h}px"></i><span>${label}</span></div>`;
    }).join('')}</div>`;
  }

  function localToolCard(tool) {
    const color = TOOL_COLORS[tool.id] || '#ff7a59';
    const installed = tool.installed;
    const hasData = installed && (tool.today.total > 0 || tool.week.total > 0);
    const status = !installed ? ['없음', 'offline'] : hasData ? ['기록 있음', 'idle'] : ['기록 없음', 'offline'];
    const quota = tool.quota || {};

    let quotaHtml = '';
    if (tool.id === 'claude') {
      if (quota.available) {
        const w = quota.weekly;
        const pctUsed = w && w.usedPercent !== null ? w.usedPercent : null;
        const left = pctUsed === null ? null : Math.max(0, 100 - pctUsed);
        const cls = left === null ? '' : left < 15 ? 'danger' : left < 35 ? 'warn' : '';
        quotaHtml = `
          <div class="quota">
            <div class="row1">
              <span>${quota.plan ? quota.plan.toUpperCase() + ' · ' : ''}주간 쿼터 ${left === null ? '-' : left + '% 남음'}</span>
              <span>${fmtReset(w && w.resetsAt)}</span>
            </div>
            <div class="track"><div class="fill ${cls}" style="width:${left === null ? 0 : left}%"></div></div>
          </div>`;
      } else {
        quotaHtml = `<div class="quota"><div class="row1"><span>${quota.reason || '쿼터 정보를 받지 못했어요'}</span><span>로컬 기록 기준</span></div></div>`;
      }
    }

    return `
      <article class="usage-card">
        <header>
          <span class="tool-dot" style="background:${color}"></span>
          <h3>${tool.name}</h3>
          <span class="pill ${status[1]}">${status[0]}</span>
        </header>
        ${installed
          ? `<div class="big"><strong>${fmtTokens(tool.today.total)}</strong><span>오늘 · ${fmtFull(tool.today.total)} 토큰</span></div>
             ${barsHtml(tool)}
             <dl>
               <div><dt>이번 주</dt><dd>${fmtTokens(tool.week.total)}</dd></div>
               <div><dt>세션</dt><dd>${tool.sessions || 0}</dd></div>
               <div><dt>최근</dt><dd>${tool.lastActivity ? timeAgo(tool.lastActivity) : '-'}</dd></div>
             </dl>
             ${quotaHtml}`
          : `<p class="empty">${tool.reason || '설치되어 있지 않거나 기록이 없어요'}<br><span style="opacity:.7">${tool.source || ''}</span></p>`}
      </article>`;
  }

  function remoteCard(botId) {
    const def = app.botDefs.find((b) => b.id === botId) || { name: botId };
    const st = app.bots[botId] || {};
    const usage = st.usage;
    const has = usage && (usage.todayTokens > 0 || usage.weekTokens > 0);
    const status = has ? ['수신 중', 'idle'] : ['신호 대기', 'offline'];
    return `
      <article class="usage-card">
        <header>
          <span class="avatar chip-avatar" data-bot="${botId}"></span>
          <h3>${def.name}</h3>
          <span class="pill ${status[1]}">${status[0]}</span>
        </header>
        ${has
          ? `<div class="big"><strong>${fmtTokens(usage.todayTokens)}</strong><span>오늘</span></div>
             <dl>
               <div><dt>이번 주</dt><dd>${fmtTokens(usage.weekTokens)}</dd></div>
               <div><dt>수신</dt><dd>${st.usageAt ? timeAgo(st.usageAt) : '-'}</dd></div>
             </dl>`
          : `<dl>
               <div><dt>지금</dt><dd>${stateLabel[st.state] || '쉬는 중'}</dd></div>
               <div><dt>마지막 응답</dt><dd>${timeAgo(st.lastActivity)}</dd></div>
               <div><dt>토큰</dt><dd>앱에서 확인</dd></div>
             </dl>
             <p class="empty" style="margin-top:4px">${botId === 'sbji' ? '단무지가 API로 부르는 모델이라 따로 세지 않아요.' : `사용량 조회 API가 없어 ${def.name} 앱에서만 볼 수 있어요.`}</p>`}
      </article>`;
  }

  function renderUsage(u) {
    app.usage = u;
    const grid = el('usageGrid');
    if (!u || u.error || !u.tools) {
      grid.innerHTML = `<article class="usage-card"><p class="empty">사용량을 읽지 못했어요${u && u.error ? ` · ${u.error}` : ''}</p></article>`;
      return;
    }
    const tools = u.tools;
    const todaySum = tools.reduce((acc, t) => acc + (t.installed ? t.today.total : 0), 0);
    const weekSum = tools.reduce((acc, t) => acc + (t.installed ? t.week.total : 0), 0);
    el('usageToday').textContent = fmtFull(todaySum);
    el('usageWeek').textContent = fmtTokens(weekSum);
    el('usageUpdated').textContent = u.updatedAt ? timeAgo(u.updatedAt) : '-';
    el('tokenToday').textContent = `오늘 ${fmtTokens(todaySum)}`;

    grid.innerHTML = [
      ...tools.map(localToolCard),
      ...['oiji', 'takuan', 'sbji'].map(remoteCard)
    ].join('');

    grid.querySelectorAll('.avatar').forEach((node) => setAvatar(node, node.dataset.bot));
    paintUsagePage();
    paintAvatars();

    const localNames = tools.filter((t) => t.installed).map((t) => t.name).join(' · ');
    el('usageNote').textContent = localNames
      ? `이 PC의 세션 기록(${localNames})에서 직접 합산했어요. 원격 봇은 로컬에서 셀 수 없어 상태 API로 받은 값만 표시해요.`
      : '이 PC에서 AI 도구의 세션 기록을 찾지 못했어요. 도구를 설치하고 한 번 사용하면 여기에 쌓여요.';
  }

  // 홀로그램: 사용량 카드는 한 장씩 (스크롤 없이 아래 키로 넘김)
  function paintUsagePage() {
    const cards = [...el('usageGrid').querySelectorAll('.usage-card')];
    if (!cards.length) return;
    app.usageIdx = ((app.usageIdx || 0) % cards.length + cards.length) % cards.length;
    cards.forEach((c, i) => c.classList.toggle('cur', i === app.usageIdx));
    el('usageGrid').dataset.page = (app.usageIdx + 1) + ' / ' + cards.length;
  }

  async function loadUsage(force = false) {
    try {
      const u = await bridge.getUsage(force);
      renderUsage(u);
    } catch (err) {
      renderUsage({ error: err.message });
    }
  }

  /* -------------------------------------------------- 화면 전환 */
  function switchView(view) {
    const prev = app.view;
    app.view = VIEWS.includes(view) ? view : 'tamagotchi';
    if (app.view === 'tamagotchi') setTimeout(paintEmoteBar, 0);
    // 홀로그램 화면: 카드 스택이 넘어가듯 회전 (장현님 11-25)
    const body = document.querySelector('.lcd-body');
    if (body && prev && prev !== app.view && document.documentElement.classList.contains('ui-holo')) {
      const dir = TABS.indexOf(app.view) >= TABS.indexOf(prev) ? 'next' : 'prev';
      body.classList.remove('card-next', 'card-prev');
      void body.offsetWidth;
      body.classList.add(`card-${dir}`);
      const scr = document.querySelector('.screen');
      if (scr) { scr.classList.remove('stack-next', 'stack-prev'); void scr.offsetWidth; scr.classList.add(`stack-${dir}`); }
      // 장현님 11-29 5027: 회전하는 동안 빔의 다각형이 그대로 보여서 빔을 잠깐 숨긴다
      document.documentElement.classList.add('holo-swap');
      setTimeout(() => { body.classList.remove(`card-${dir}`); if (scr) scr.classList.remove(`stack-${dir}`); document.documentElement.classList.remove('holo-swap'); }, 460);
    }
    document.querySelectorAll('#viewSwitch button').forEach((b) => {
      b.classList.toggle('on', b.dataset.view === app.view);
    });
    el('tamaView').hidden = app.view !== 'tamagotchi';
    el('tamaModes').hidden = app.view !== 'tamagotchi';
    el('sceneHolder').hidden = app.view !== 'house';
    el('usageView').hidden = app.view !== 'usage';
    el('chatView').hidden = app.view !== 'chat';
    if (app.sheet) closeSheet();
    if (window.Tama) window.Tama.setVisible(app.view === 'tamagotchi');
    if (window.House.setActive) window.House.setActive(app.view === 'house');
    if (app.view === 'usage') loadUsage(false);
    else if (app.view === 'chat') { if (window.AimonChat) window.AimonChat.show(); }
    else if (app.view === 'house') window.House.setSelected(app.selected);
    else if (app.view === 'settings') { openSheet('menu'); paintSettingSel(); }
    if (app.view === 'tamagotchi' && isHolo()) { app.monsIn = false; paintMonsList(); }
    document.querySelectorAll('#holoTabs .holo-tab').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === TAB_OF[app.view]);
    });
  }

  /* -------------------------------------------------- 홀로그램 UI: ← ✓ → 3버튼 조작 (docs/UI_CONTROLS.md) */
  function setFocus(where) {
    app.focus = where;
    document.documentElement.dataset.focus = where;
  }

  function stepTab(step) {
    const i = Math.max(0, TABS.indexOf(app.view));
    switchView(TABS[(i + step + TABS.length) % TABS.length]);
  }

  // 숨은 칸(로그인 단계 전 등)은 고르지 않는다
  const settingOk = (i) => { const n = el(SETTING_ROWS[i]); return !!n && !n.hidden && !n.closest('[hidden]'); };
  function firstSettingIdx() { const i = SETTING_ROWS.findIndex((_, k) => settingOk(k)); return Math.max(0, i); }
  function paintSettingSel() {
    if (!settingOk(app.settingIdx)) app.settingIdx = firstSettingIdx();
    SETTING_ROWS.forEach((id, i) => {
      const n = el(id);
      if (n) n.classList.toggle('kbd-sel', app.view === 'settings' && app.focus === 'view' && i === app.settingIdx);
    });
  }

  function stepRoomBot(step) {
    const i = BOT_IDS.indexOf(app.selected);
    const next = BOT_IDS[(i + step + BOT_IDS.length) % BOT_IDS.length];
    app.selected = next;
    window.House.setSelected(next);
    renderAll();
  }

  /* 감정 바 (Mons 화면 하단) */
  // 도감: 쓰다듬기·인사하기 뒤에 그 캐릭터 감정표현 전부 (◀ ▶ 로 넘겨 보고 ✓ 로 재생)
  function emoteItems() {
    const id = window.Tama && window.Tama.focusId ? window.Tama.focusId() : '';
    const extra = window.Tama && window.Tama.emotes ? window.Tama.emotes(id) : [];
    // 장현님 6891: 쓰다듬기·인사하기 빼고 ◀ ▶ 로 바로 감정표현 이동, ✓ 재생
    return { id, items: extra };
  }
  const TH = 18;
  function thumbHtml(t) {
    const s = TH / 128;
    return `<i class="emo-thumb" style="background-image:url('../assets/sprites/${t.file}.png');background-size:${t.w * s}px ${t.h * s}px;background-position:-${t.col * TH}px -${t.row * TH}px"></i>`;
  }
  function paintDex() {
    const box = el('tamaDex');
    if (!box || !window.Tama || !window.Tama.dexInfo) return;
    const d = window.Tama.dexInfo();
    const def = app.botDefs.find((b) => b.id === window.Tama.focusId()) || {};
    const items = emoteItems().items;
    const grid = items.map((e, i) => (e.thumb ? `<span class="dex-emo" data-i="${i}" title="${e.label}">${thumbHtml(e.thumb)}</span>` : '')).join('');
    // 레이어드 홀로그램 패널: 뒤에 겹친 판 2장 + 앞 카드 (픽셀 도감 구조: 번호·이름 / 설명 / 능력치 줄 / 감정 칸)
    // 도감번호·이름·닉네임은 위쪽 박스 따로 (장현님 6907)
    const top = el('tamaDexTop');
    if (top) top.innerHTML = `<span class="dex-no">No.${String(d.no).padStart(3, '0')}</span>`
      + `<span class="dex-name">${def.kana ? `<b class="kana">${def.kana}</b><small>${d.name}</small>` : `<b>${d.name}</b>`}</span>`
      + `<span class="dex-tag">${d.handle}</span><span class="dex-count"><i class="dex-dots"></i>${d.no} / ${d.total}</span><i class="dex-deco"></i>`;
    const eq = Array.from({ length: 14 }, (_, i) => `<b style="--h:${[5, 9, 6, 11, 7, 4, 10, 8, 5, 12, 6, 9, 4, 7][i]}px;--d:${(i % 5) * 0.13}s"></b>`).join('');
    box.innerHTML = `<i class="dex-layer l2"></i><i class="dex-layer l1"></i>
      <div class="dex-card">
        <div class="dex-sec"><em>DATA</em><i></i></div>
        <ul class="dex-stats">
          <li><i>◆</i><em>MODEL</em><b>${d.model}</b></li>
          <li><i>◆</i><em>SINCE</em><b>${d.since ? d.since.replace(/-/g, '.') : '-'}</b></li>
          <li><i>◆</i><em>TOGETHER</em><b>${d.days ? 'DAY ' + d.days : '-'}</b></li>
        </ul>
        <div class="dex-sec"><em>EMOTES</em><i></i><b>${items.length}</b></div>
        <div class="dex-emos">${grid}</div>
        <div class="dex-eq">${eq}</div>
      </div>
      <i class="dex-deco"></i>`;
  }

  function paintEmoteBar() {
    const bar = el('emoteBar');
    if (!bar) return;
    const { id, items } = emoteItems();
    if (bar.dataset.id !== id || bar.dataset.n !== String(items.length)) {
      bar.dataset.n = String(items.length);
      if (bar.dataset.id && bar.dataset.id !== id) app.emoIdx = 0;
      bar.dataset.id = id;
      // 아래 바 = 쓰다듬기·인사하기, 감정표현은 도감 카드 안 칸 (◀ ▶ 는 바 → 칸 순서로 이어서 이동)
      bar.innerHTML = items.map((e, i) => (e.thumb ? '' : `<span class="emo" data-i="${i}"><i>${e.icon}</i>${e.label}</span>`)).join('');
      paintDex();
    }

    app.emoIdx = ((app.emoIdx || 0) % items.length + items.length) % items.length;
    document.querySelectorAll('#emoteBar .emo, #tamaDex .dex-emo').forEach((n) => n.classList.toggle('sel', Number(n.dataset.i) === app.emoIdx));
    const cur = bar.querySelector('.emo.sel');
    if (cur) {
      // 고른 칸이 바 가운데쯤 오게 가로로만 옮긴다
      const left = cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
      bar.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  }

  function runEmote() {
    const e = emoteItems().items[app.emoIdx || 0];
    if (!e || !window.Tama) return;
    if (e.play) window.Tama.play(e.play);
    else if (e.act) window.Tama.act(e.act);
    else if (window.Tama.emote) window.Tama.emote(e.emo);
    const n = document.querySelector('#emoteBar .emo.sel, #tamaDex .dex-emo.sel');
    if (n) { n.classList.remove('fire'); void n.offsetWidth; n.classList.add('fire'); }
  }

  /* MONS 캐릭터 리스트 */
  function monsIds() {
    const ids = app.botDefs.length ? app.botDefs.map((b) => b.id) : BOT_IDS;
    return ids.filter((id) => BOT_IDS.includes(id) || app.botDefs.some((b) => b.id === id));
  }

  function paintMonsList() {
    const list = el('monsList');
    if (!list) return;
    const ids = monsIds();
    if (list.dataset.ids !== ids.join(',')) {
      list.dataset.ids = ids.join(',');
      // 도감 선택창 = 번호 칸 그리드 (장현님 6880: 레퍼 E 디지몬 도감), 빈 칸은 아직 못 만난 ??? (상태는 Room에서)
      const cells = ids.map((id, i) => `<div class="mons-row" data-id="${id}"><span class="avatar" data-bot="${id}"></span><span class="dex-no">${String(i + 1).padStart(3, '0')}</span></div>`);
      const slots = Math.ceil((ids.length + 1) / 4) * 4;
      for (let i = ids.length; i < slots; i += 1) cells.push(`<div class="mons-cell-empty"><b>?</b><span class="dex-no">${String(i + 1).padStart(3, '0')}</span></div>`);
      list.innerHTML = `<div class="dex-grid-head"><b>MONS FIELD GUIDE</b><span>FOUND ${ids.length} · REGISTERED ${ids.length}</span></div>`
        + `<div class="dex-grid">${cells.join('')}</div><div class="dex-grid-name"></div>`;
    }
    app.monsIdx = ((app.monsIdx || 0) % ids.length + ids.length) % ids.length;
    list.querySelectorAll('.mons-row').forEach((row, i) => row.classList.toggle('sel', i === app.monsIdx));
    const selId = ids[app.monsIdx];
    const sd = app.botDefs.find((b) => b.id === selId) || { name: selId };
    const nameBox = list.querySelector('.dex-grid-name');
    if (nameBox) nameBox.innerHTML = `<span class="dex-no">No.${String(app.monsIdx + 1).padStart(3, '0')}</span>${sd.kana ? `<b class="kana">${sd.kana}</b>` : ''}<b>${sd.name}</b><em>${sd.handle || ''}</em>`;
    const tv = el('tamaView');
    if (tv) tv.classList.toggle('mons-in', !!app.monsIn);
  }

  function setMonsIn(on) {
    app.monsIn = on;
    if (on && window.Tama) { window.Tama.focus(monsIds()[app.monsIdx || 0]); app.emoIdx = 0; paintEmoteBar(); }
    if (!on && window.Tama) app.monsIdx = Math.max(0, monsIds().indexOf(window.Tama.focusId()));
    paintMonsList();
  }

  /* 기기 색 · 기기 크기 · 홀로그램 크기 (설정 창 안 버튼, 누르면 바로 적용·저장) */
  function holoSize() {
    return HOLO_SIZES.find((h) => h.id === app.settings.holoSize) || HOLO_SIZES[0];
  }

  function deviceScaleNow() {
    return Math.abs(Number(app.settings.deviceScale) - 0.8) < 0.001 ? 0.8 : 1;
  }

  // 홀로그램은 기기 크기와 상관없이 같은 실제 크기 (작게 = 기기만 작아짐). 창은 기기 + 홀로그램이 딱 들어가게
  // 기기와 홀로그램 사이 간격 (장현님 11-29 5027: 너무 가까움) = styles.css의 --hg (기기마다 다름)
  const holoGap = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hg')) || 48;
  window.AimonHoloSize = () => applyHoloSize();
  function applyHoloSize() {
    const s = deviceScaleNow();
    const z = holoSize().z / s;
    document.documentElement.style.setProperty('--hz', String(z));
    const w = Math.round(300 + holoGap() + 478 * z + 18);
    const h = Math.round(Math.max(470, 34 + 352 * z + 22));
    document.documentElement.style.setProperty('--win-w', w + 'px');
    document.documentElement.style.setProperty('--win-h', h + 'px');
    if (bridge.device && bridge.device.configure) {
      try { bridge.device.configure({ compact: { w, h }, expanded: { w, h } }); } catch (_) { /* 미리보기 */ }
    }
    paintDeviceRows();
  }

  function paintDeviceRows() {
    const c = el('devColorBtn'), d = el('devSizeBtn'), hz = el('holoSizeBtn');
    if (c && window.AimonDevice) c.querySelector('b').textContent = window.AimonDevice.colorLabel();
    if (d) d.querySelector('b').textContent = (DEVICE_SIZES.find((o) => o.v === deviceScaleNow()) || DEVICE_SIZES[1]).label;
    if (hz) hz.querySelector('b').textContent = holoSize().label;
    const cm = el('controlModeBtn');
    if (cm && window.AimonControl) cm.querySelector('b').textContent = window.AimonControl.label();
    paintChatMode();
  }

  /* 채팅 방식 (custom = 자체 채팅 서버 · telegram = 텔레그램 계정): 칸은 방식에 맞는 것만 보인다 */
  const chatMode = () => ((app.settings || {}).chatMode === 'telegram' ? 'telegram' : 'custom');
  function fillChatCard() {
    const s = app.settings || {};
    const url = el('chatServerUrl'), token = el('chatServerToken');
    if (url && document.activeElement !== url) url.value = s.chatServerUrl || '';
    if (token && document.activeElement !== token) token.value = s.chatServerToken || '';
  }
  function paintChatMode() {
    const b = el('chatModeBtn');
    if (b) b.querySelector('b').textContent = chatMode() === 'telegram' ? '텔레그램' : '자체 서버';
    const card = el('chatCard'), tg = el('tgCard');
    if (card) card.hidden = chatMode() !== 'custom';
    if (tg) tg.hidden = chatMode() === 'custom';
    fillChatCard();
  }
  async function cycleChatMode() {
    const next = chatMode() === 'telegram' ? 'custom' : 'telegram';
    app.settings = await bridge.saveSettings({ chatMode: next });
    paintChatMode();
    if (window.AimonChat) window.AimonChat.refreshStatus();
  }

  async function cycleDeviceSize() {
    const next = deviceScaleNow() === 1 ? 0.8 : 1;
    app.settings = await bridge.saveSettings({ deviceScale: next });
    applyHoloSize();
  }

  async function cycleHoloSize() {
    const i = HOLO_SIZES.indexOf(holoSize());
    app.settings = await bridge.saveSettings({ holoSize: HOLO_SIZES[(i + 1) % HOLO_SIZES.length].id });
    applyHoloSize();
  }

  /* 설정 창 (홀로그램 안) — 아래 ◀ ▶ 로 항목 이동, ✓ 로 켜기/누르기 */
  function modalControls() {
    const card = el('settingsModal');
    return Array.from(card.querySelectorAll('input, button, summary'))
      .filter((n) => {
        if (n.id === 'settingsClose' || n.readOnly || n.offsetParent === null) return false;
        const d = n.closest('details'); // 접힌 고급 설정 안 칸은 건너뛴다 (요약줄만)
        return !d || d.open || n.tagName === 'SUMMARY';
      });
  }

  function paintModalSel() {
    const list = modalControls();
    el('settingsModal').querySelectorAll('.kbd-sel').forEach((n) => n.classList.remove('kbd-sel'));
    if (!list.length) return;
    app.modalIdx = ((app.modalIdx || 0) % list.length + list.length) % list.length;
    const n = list[app.modalIdx];
    const mark = n.closest('.switch') || n;
    mark.classList.add('kbd-sel');
    mark.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function moveModal(step) {
    app.modalIdx = (app.modalIdx || 0) + step;
    paintModalSel();
  }

  function okModal() {
    const n = modalControls()[app.modalIdx || 0];
    if (!n) return;
    if (n.tagName === 'INPUT' && (n.type === 'text' || n.type === 'password')) { n.focus(); n.select(); return; } // 글자는 키보드로
    n.click();
    setTimeout(paintModalSel, 30); // 고급 설정을 펼치면 항목 수가 바뀐다
  }

  function openSettingsModal() {
    fillSettings();
    el('settingsModal').hidden = false;
    app.modalIdx = 0;
    paintModalSel();
  }

  // 닫을 때 바뀐 값은 저장한다 (조용히 버리지 않음, QA 1.0.22 #8)
  function closeSettingsModal() {
    if (el('settingsModal').hidden) return;
    hudClose(el('settingsModal'));
    saveSettings();
  }

  function stepIn(list, cur, step) {
    const i = Math.max(0, list.indexOf(cur));
    return list[(i + step + list.length) % list.length];
  }

  // ROOM 클로즈업: id = 그 캐릭터 가까이 + 오른쪽 상태 카드, null = 집 전체
  function roomFocus(id) {
    window.House.focusBot(id);
    if (id) openPopover(id);
    else if (!el('popover').hidden) closePopover();
    app.selected = id;
    window.House.setSelected(id);
    renderAll();
    roomGreet(id);
  }

  // ROOM에서 캐릭터를 고르면 자동으로 인사 (머리 위 말풍선, 장현님 6895)
  function roomGreet(id) {
    if (!id || !window.Tama || !window.Tama.greetLine || !window.House.say) return;
    window.House.say(id, window.Tama.greetLine(id), 3.5);
  }

  function holoMove(step) {
    if (!el('settingsModal').hidden) { moveModal(step); return; }
    if (app.focus === 'tabs') { stepTab(step); return; }
    const care = app.sheet === 'care';
    if (app.view === 'tamagotchi') {
      if (isHolo()) {
        if (app.monsIn) { app.emoIdx = (app.emoIdx || 0) + step; paintEmoteBar(); }
        else { app.monsIdx = (app.monsIdx || 0) + step; paintMonsList(); }
      }
      else if (care) moveCare(step); else stepBot(step);
    }
    else if (app.view === 'house' && isHolo() && window.House.focusBot) {
      // 아래 키 = 전체 방 → 캐릭터 하나씩 클로즈업 (오른쪽에 상태 카드)
      roomFocus(stepIn([null, ...BOT_IDS], window.House.focused(), step));
    }
    else if (app.view === 'house') {
      if (!el('popover').hidden) closePopover();
      // 아래 키 = 방 옮기기 (침실 ↔ 거실 ↔ 작업실). 옮긴 방의 첫 캐릭터를 고른다
      const id = window.House.stepRoom ? window.House.stepRoom(step) : null;
      if (window.House.stepRoom) { app.selected = id; window.House.setSelected(id); renderAll(); }
      else stepRoomBot(step);
    }
    else if (app.view === 'chat') { if (window.AimonChat) window.AimonChat.step(step); }
    else if (app.view === 'usage') { if (document.documentElement.classList.contains('ui-holo')) { app.usageIdx = (app.usageIdx || 0) + step; paintUsagePage(); } else pageStep(step); }
    else if (app.view === 'settings') {
      if (app.sheet !== 'menu') return;
      const n0 = SETTING_ROWS.length;
      let i = app.settingIdx;
      for (let k = 0; k < n0; k++) { i = (i + step + n0) % n0; if (settingOk(i)) break; }
      app.settingIdx = i;
      paintSettingSel();
      const n = el(SETTING_ROWS[app.settingIdx]);
      if (n) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function holoOk() {
    if (!el('settingsModal').hidden) { okModal(); return; }
    // 탭 줄에서 ✓ = 화면 안으로 들어가기만 (실행은 한 번 더 ✓). QA 1.0.22 #1·#9
    if (app.focus === 'tabs') {
      setFocus('view');
      if (app.view === 'settings') { if (app.sheet !== 'menu') openSheet('menu'); app.settingIdx = firstSettingIdx(); }
      paintSettingSel();
      okFlash(currentSel());
      return;
    }
    okFlash(currentSel());
    if (app.view === 'tamagotchi') {
      if (isHolo()) { if (app.monsIn) runEmote(); else setMonsIn(true); }
      else if (app.sheet === 'care') runCare(); else openSheet('care');
    }
    else if (app.view === 'house' && isHolo() && window.House.focusBot) {
      // ✓ = 클로즈업 중이면 집 전체로, 전체면 첫 캐릭터 클로즈업
      roomFocus(window.House.focused() ? null : BOT_IDS[0]);
    }
    else if (app.view === 'house') {
      if (!el('popover').hidden) { closePopover(); return; }
      const here = window.House.botsIn && window.House.currentRoom ? window.House.botsIn(window.House.currentRoom()) : [];
      const id = (app.selected && here.includes(app.selected)) ? app.selected : (here[0] || app.selected || BOT_IDS[0]);
      openPopover(id);
    }
    else if (app.view === 'usage') loadUsage(true);
    else if (app.view === 'chat') { if (window.AimonChat) window.AimonChat.focusInput(); }
    else if (app.view === 'settings') {
      if (app.sheet !== 'menu') { openSheet('menu'); return; }
      const n = el(SETTING_ROWS[app.settingIdx]);
      if (!n) return;
      if (n.tagName === 'INPUT') { n.focus(); n.select(); return; } // 글자칸은 키보드로 (Enter/Esc로 끝)
      n.click();
    }
  }

  // 지금 고른 것 (✓ 깜빡임 대상)
  function currentSel() {
    if (!el('settingsModal').hidden) return el('settingsModal').querySelector('.kbd-sel');
    if (app.focus === 'tabs') return document.querySelector('#holoTabs .holo-tab.on');
    if (app.view === 'tamagotchi') return document.querySelector(app.monsIn ? '#emoteBar .emo.sel' : '#monsList .mons-row.sel');
    if (app.view === 'settings') return el(SETTING_ROWS[app.settingIdx]);
    if (app.view === 'chat') return el('chatForm');
    return null;
  }

  // ✓ 누름 깜빡임 (QA 1.0.22 #3)
  function okFlash(node) {
    if (!node) return;
    node.classList.remove('ok-flash');
    void node.offsetWidth;
    node.classList.add('ok-flash');
    setTimeout(() => node.classList.remove('ok-flash'), 260);
  }

  // 뒤로 한 번 = 열린 것을 모두 닫고 탭 줄로. 탭 줄에서 한 번 더 = ROOM (장현님 5071, QA 1.0.22 #1)
  function holoBack() {
    const a = document.activeElement;
    if (a && a !== document.body && a.blur) a.blur();
    const wasTabs = app.focus === 'tabs';
    let closed = false;
    if (!el('settingsModal').hidden) { closeSettingsModal(); closed = true; }
    if (app.view === 'tamagotchi' && app.monsIn) { setMonsIn(false); closed = true; }
    if (window.House.focused && window.House.focused()) { roomFocus(null); closed = true; }
    if (!el('popover').hidden) { closePopover(); closed = true; }
    if (app.sheet === 'log' && app.view === 'settings') { openSheet('menu'); closed = true; }
    else if (app.sheet && app.view !== 'settings') { closeSheet(); closed = true; }
    if (wasTabs && !closed && app.view !== 'house') switchView('house');
    setFocus('tabs');
    paintSettingSel();
  }

  function bindHoloKeys() {
    // 새 기기(clear) 버튼 (dev-clear.js): ◀▶ = 탭 줄에 있으면 탭 바꾸기, 화면 안이면 고르기 / ✓ = 들어가기·실행 / 뒤로
    const lr = (step) => { if (app.focus === 'tabs' && el('settingsModal').hidden) stepTab(step); else holoMove(step); };
    // 키보드·AimonKeys로 눌러도 기기 키가 150ms 빛난다 (QA 1.0.22 #3)
    const lit = (role) => { if (window.AimonFlashKey) window.AimonFlashKey(role); };
    window.AimonKeys = {
      left: () => { lit('left'); lr(-1); },
      right: () => { lit('right'); lr(1); },
      ok: () => { lit('ok'); holoOk(); },
      back: () => { lit('back'); holoBack(); }
    };
    if (document.documentElement.classList.contains('dev-clear')) setFocus('tabs');
    const ok = document.querySelector('.holo-key.ok');
    // 좌·우 키는 위/아래 반으로 나뉜 시소: 윗쪽 = 메뉴(탭) 전환, 아랫쪽 = 메뉴 안 이동 (홀로그램을 만지지 않고 조작)
    document.querySelectorAll('.holo-key[data-hkey="L"], .holo-key[data-hkey="R"]').forEach((k) => {
      k.addEventListener('click', () => {
        if (window.Sfx) window.Sfx.play('click');
        const step = k.dataset.hkey === 'L' ? -1 : 1;
        if (k.dataset.half === 'top') { stepTab(step); setFocus('view'); paintSettingSel(); }
        else { if (app.focus === 'tabs') setFocus('view'); holoMove(step); }
      });
    });

    // 왼쪽 파팅 키 = 뒤로가기 (v21)
    const back = document.querySelector('.hb-back');
    if (back) back.addEventListener('click', () => { if (window.Sfx) window.Sfx.play('click'); holoBack(); });

    if (!ok) return;
    let timer = null;
    let held = false;
    ok.addEventListener('pointerdown', () => {
      held = false;
      ok.classList.add('down');
      // 길게 눌러 뒤로는 없앰: 뒤로는 좌측 뒤로가기 키 하나 (오이지 리뷰 11-29)
    });
    const end = (run) => {
      clearTimeout(timer);
      ok.classList.remove('down', 'hold');
      if (run && !held) holoOk();
      held = false;
    };
    ok.addEventListener('pointerup', () => end(true));
    ok.addEventListener('pointerleave', () => end(false));
    ok.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); });

    el('holoTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.holo-tab');
      if (!btn) return;
      const view = TABS.find((v) => TAB_OF[v] === btn.dataset.tab);
      switchView(view);
      setFocus('view');
      paintSettingSel();
    });
  }

  // 홀로그램 글리치: 몇 초마다 화면이 가로로 살짝 어긋났다 돌아온다 (캐릭터 홀로그램과 같은 느낌)
  function startGlitch() {
    const screen = el('screenWrap');
    if (!screen || !document.documentElement.classList.contains('ui-holo')) return;
    const once = () => {
      if (document.hidden) return;
      const dir = Math.random() < 0.5 ? -1 : 1;
      screen.style.setProperty('--glitch-x', `${dir * (2 + Math.random() * 4)}px`);
      screen.style.setProperty('--slice-y', `${10 + Math.random() * 75}%`);
      screen.style.setProperty('--slice-h', `${3 + Math.random() * 9}%`);
      screen.classList.add('glitch');
      setTimeout(() => screen.classList.remove('glitch'), 70 + Math.random() * 90);
    };
    const loop = () => {
      once();
      if (Math.random() < 0.35) setTimeout(once, 160);
      setTimeout(loop, 2200 + Math.random() * 4200);
    };
    setTimeout(loop, 1500);
  }

  function stepView(step) {
    const i = VIEWS.indexOf(app.view);
    switchView(VIEWS[(i + step + VIEWS.length) % VIEWS.length]);
  }

  /* -------------------------------------------- 화면 단위 넘기기 (D-패드 위·아래, 휠) */
  function isScroller(node) {
    if (!node || node.nodeType !== 1 || node.hidden) return false;
    const oy = getComputedStyle(node).overflowY;
    return (oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 2;
  }

  function scrollerIn(root) {
    if (!root || root.hidden) return null;
    if (isScroller(root)) return root;
    for (const node of root.querySelectorAll('*')) {
      if (node.offsetParent !== null && isScroller(node)) return node;
    }
    return null;
  }

  // 지금 보이는 패널에서 넘길 수 있는 목록: 열린 시트가 먼저, 없으면 현재 화면
  function activeScroller() {
    if (app.sheet) {
      const sheet = Array.from(document.querySelectorAll('.sheet')).find((s) => !s.hidden);
      return scrollerIn(sheet);
    }
    const views = { tamagotchi: 'tamaView', house: 'sceneHolder', usage: 'usageView', chat: 'chatList' };
    return scrollerIn(el(views[app.view]));
  }

  // 한 번에 한 화면씩 (윗줄 조금 겹쳐서 어디까지 봤는지 이어지게)
  function pageBy(sc, dir) {
    const max = sc.scrollHeight - sc.clientHeight;
    const atEdge = dir > 0 ? sc.scrollTop >= max - 2 : sc.scrollTop <= 2;
    if (atEdge) return false;
    sc.scrollBy({ top: dir * Math.max(40, sc.clientHeight - 20), behavior: 'smooth' });
    return true;
  }

  // 위·아래: 넘길 게 남았으면 한 화면 넘기고, 끝이면 다음 화면(홈·집·사용량)으로
  function pageStep(dir) {
    if (app.view === 'chat' && window.AimonChat) { window.AimonChat.scroll(dir); return; }
    const sc = activeScroller();
    if (sc && pageBy(sc, dir)) return;
    if (!isHolo()) stepView(dir); // 홀로그램: 끝에서 탭이 바뀌지 않게 (QA 1.0.22 #2)
  }

  let wheelLock = 0;
  function onWheel(e) {
    if (!e.deltaY || e.ctrlKey) return;
    let node = e.target;
    while (node && node !== document.body && !isScroller(node)) node = node.parentElement;
    if (!node || node === document.body) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLock) return;
    wheelLock = now + 380;
    pageBy(node, e.deltaY > 0 ? 1 : -1);
  }

  function stepBot(step) {
    if (!window.Tama) return;
    const i = BOT_IDS.indexOf(window.Tama.focusId());
    window.Tama.focus(BOT_IDS[(i + step + BOT_IDS.length) % BOT_IDS.length]);
  }

  function toggleTamaMode() {
    if (app.view !== 'tamagotchi') switchView('tamagotchi');
    const on = document.querySelector('.tama-mode.on');
    const next = on && on.dataset.mode === 'all' ? 'focus' : 'all';
    window.Tama.setMode(next);
  }

  /* -------------------------------------------------- 창 모드 ("치킹!" 변신) */
  let morphTimer = null;
  const WIN_MS = 320;

  function applyWindowMode(mode, animate = false) {
    const name = mode === 'all' ? 'wide' : 'compact';
    if (document.documentElement.dataset.win === name && !animate) return;
    document.documentElement.dataset.win = name;
    if (bridge.setWindowMode) {
      try { bridge.setWindowMode(name, { duration: WIN_MS }); } catch (_) { /* 미리보기에서는 창이 없어요 */ }
    }
    if (!animate) return;
    if (window.Sfx) window.Sfx.play(name === 'wide' ? 'expand' : 'collapse');
    const device = el('device');
    device.classList.remove('morph');
    void device.offsetWidth; // 애니메이션 재시작
    device.classList.add('morph');
    clearTimeout(morphTimer);
    morphTimer = setTimeout(() => device.classList.remove('morph'), 780);
  }

  function tickClock() {
    const node = el('lcdClock');
    if (!node) return;
    const d = new Date();
    node.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /* -------------------------------------------------- 이벤트 */
  function bind() {
    el('themeBtn').addEventListener('click', async () => {
      const next = app.settings.theme === 'day' ? 'night' : 'day';
      app.settings = await bridge.saveSettings({ theme: next });
      applyTheme(next);
      setThemeButtons(next);
    });

    el('viewSwitch').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-view]');
      if (btn) switchView(btn.dataset.view);
    });

    el('tokenChip').addEventListener('click', () => switchView('usage'));
    el('usageRefresh').addEventListener('click', async () => {
      el('usageRefresh').disabled = true;
      await loadUsage(true);
      el('usageRefresh').disabled = false;
    });

    // 창 컨트롤
    el('winMin').addEventListener('click', () => bridge.hideWindow());
    // × = 트레이로 숨기기 (설정에서 끈 경우에만 종료). 완전 종료는 메뉴의 '앱 종료'나 트레이 메뉴에서.
    el('winClose').addEventListener('click', () => {
      if (app.settings.minimizeToTray === false) bridge.quit();
      else bridge.hideWindow();
    });

    // 물리 버튼 (D-패드 + A·B)
    document.querySelectorAll('.dbtn, .ab-key').forEach((key) => {
      key.addEventListener('click', () => {
        const k = key.dataset.key;
        const care = app.sheet === 'care';
        if (k === 'UP') pageStep(-1);
        else if (k === 'DOWN') pageStep(1);
        else if (k === 'LEFT') { if (care) moveCare(-1); else stepBot(-1); }
        else if (k === 'RIGHT') { if (care) moveCare(1); else stepBot(1); }
        else if (k === 'A') { if (care) runCare(); else openSheet('care'); }
        else if (k === 'C') toggleSheet('menu');
        else if (k === 'B') { if (app.sheet) closeSheet(); else toggleTamaMode(); }
      });
    });

    // 메뉴 시트
    el('menuClose').addEventListener('click', () => { if (app.view === 'settings') { switchView('house'); setFocus('view'); } else closeSheet(); });
    el('careClose').addEventListener('click', closeSheet);

    el('settingsBtn').addEventListener('click', openSettingsModal);
    el('settingsClose').addEventListener('click', closeSettingsModal);
    el('settingsModal').addEventListener('click', (e) => {
      if (e.target === el('settingsModal')) closeSettingsModal();
    });
    // 체크·글자칸은 바뀌면 바로 저장
    el('settingsModal').addEventListener('change', (e) => { if (e.target.matches('input')) saveSettings(); });
    el('settingsSave').addEventListener('click', saveSettings);
    el('devColorBtn').addEventListener('click', () => { if (window.AimonDevice) window.AimonDevice.nextColor(); paintDeviceRows(); });
    el('devSizeBtn').addEventListener('click', cycleDeviceSize);
    el('holoSizeBtn').addEventListener('click', cycleHoloSize);
    if (el('chatModeBtn')) el('chatModeBtn').addEventListener('click', cycleChatMode);
    if (el('controlModeBtn')) el('controlModeBtn').addEventListener('click', () => { if (window.AimonControl) window.AimonControl.toggle(); paintDeviceRows(); });
    document.querySelectorAll('#themeSeg button').forEach((b) => {
      b.addEventListener('click', () => {
        app.settings.theme = b.dataset.theme;
        setThemeButtons(b.dataset.theme);
        applyTheme(b.dataset.theme);
      });
    });

    el('hideBtn').addEventListener('click', () => bridge.hideWindow());
    el('quitBtn').addEventListener('click', () => bridge.quit());

    el('logBtn').addEventListener('click', () => openSheet('log'));
    el('logClose').addEventListener('click', closeSheet);
    el('logClear').addEventListener('click', () => {
      app.logs = [];
      el('logBody').innerHTML = '';
    });
    el('claudeLog').addEventListener('click', () => openSheet('log'));

    const checkUpdate = async () => {
      if (!bridge.checkUpdate) return;
      app.update = { status: 'checking' };
      renderUpdate();
      app.update = await bridge.checkUpdate();
      renderUpdate();
    };
    el('updateBtn').addEventListener('click', async () => {
      if ((app.update || {}).status === 'ready') {
        if (bridge.installUpdate) await bridge.installUpdate();
      } else {
        await checkUpdate();
      }
    });
    // 받아 둔 새 버전이 있으면 기기에서 바로 재시작 (QA 1.0.22 #7)
    el('updateRow').addEventListener('click', async () => {
      if ((app.update || {}).status === 'ready' && bridge.installUpdate) await bridge.installUpdate();
      else await checkUpdate();
    });
    el('updateCheck').addEventListener('click', checkUpdate);

    el('popClose').addEventListener('click', closePopover);

    // 터치(B)·마우스: MONS 줄을 누르면 그 캐릭터로, 감정 칸을 누르면 바로 실행 (QA 1.0.22 #5)
    el('monsList').addEventListener('click', (e) => {
      const row = e.target.closest('.mons-row');
      if (!row) return;
      app.monsIdx = Math.max(0, monsIds().indexOf(row.dataset.id));
      setFocus('view');
      setMonsIn(true);
    });
    el('emoteBar').addEventListener('click', (e) => {
      const emo = e.target.closest('.emo');
      if (!emo) return;
      app.emoIdx = Number(emo.dataset.i) || 0;
      paintEmoteBar();
      setFocus('view');
      runEmote();
    });
    el('popToggle').addEventListener('click', async () => {
      const id = el('popToggle').dataset.bot;
      const st = app.bots[id] || {};
      const next = st.state === 'working' ? 'idle' : 'working';
      app.bots = await bridge.setBotState({ bot: id, state: next, note: next === 'working' ? '테스트 작업 중' : '' });
      renderAll();
      openPopover(id);
    });

    const K = () => window.AimonKeys || {};
    document.addEventListener('keydown', (e) => {
      // Esc = 뒤로 (글자칸 안에서도: 입력을 끝내고 바로 탭 줄로)
      if (e.key === 'Escape') { e.preventDefault(); K().back(); return; }
      const typing = e.target && e.target.tagName === 'INPUT' && (e.target.type === 'text' || e.target.type === 'password');
      if (typing) {
        if (e.key === 'Enter' && e.target.id !== 'chatText') { e.preventDefault(); e.target.blur(); }
        return;
      }
      if (e.repeat && e.key === 'Enter') return;
      // 설정 창이 열려 있으면 ← → Enter 는 창 안 이동·실행
      // 홀로그램 3버튼과 같은 키: ← → = 이동, Enter = ✓ (설정 창이 열려 있으면 창 안 이동·실행)
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.key === 'ArrowLeft') K().left(); else K().right();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        K().ok();
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'PageUp' || e.key === 'PageDown') {
        if (!el('settingsModal').hidden) return;
        e.preventDefault();
        pageStep(e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 1);
        return;
      }
      if (app.view !== 'tamagotchi' || app.sheet) return;
      const idx = Number(e.key);
      if (idx >= 1 && idx <= BOT_IDS.length) window.Tama.focus(BOT_IDS[idx - 1]);
      else if (e.key === 'ArrowLeft') stepBot(-1);
      else if (e.key === 'ArrowRight') stepBot(1);
      else if (e.key === 'ArrowUp') stepView(-1);
      else if (e.key === 'ArrowDown') stepView(1);
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        window.Tama.act('pet');
      }
    });

    // 휠 = 기본 스크롤 (QA 1.0.22 #2). 옛 기기(홀로그램 아님)만 한 화면씩
    if (!isHolo()) el('screenWrap').addEventListener('wheel', onWheel, { passive: false });

    document.addEventListener('tama-mode', (e) => {
      applyWindowMode((e.detail || {}).mode, true);
    });

    document.addEventListener('tama-focus', () => { if (app.view === 'tamagotchi') setTimeout(paintEmoteBar, 0); });
    document.addEventListener('tama-focus', (e) => {
      if (app.sheet !== 'care') return;
      const id = (e.detail || {}).id;
      const def = app.botDefs.find((b) => b.id === id) || { name: '오이지' };
      const st = app.bots[id] || { state: 'idle' };
      el('careTitle').textContent = `${def.name} 돌보기`;
      el('careName').textContent = def.name;
      el('careState').textContent = `${stateLabel[st.state] || '쉬는 중'}${st.note ? ' · ' + st.note : ''}`;
      setAvatar(el('careAvatar'), id);
    });

    document.addEventListener('click', (e) => {
      const pop = el('popover');
      if (pop.hidden) return;
      if (pop.contains(e.target)) return;
      if (e.target.closest('.status-chip') || e.target.closest('.bot-row')) return;
      if (e.target.closest('#scene')) return;
      // 기기 키(가운데=열기/닫기, 아래=방 이동, 왼쪽 키=뒤로)는 각자 상태창을 다룬다
      if (e.target.closest('.holo-key, .hb-top, .hb-back, .dc')) return;
      closePopover();
    });
  }

  async function boot() {
    const init = await bridge.init();
    app.settings = init.settings || {};
    window.__aimonSettings = app.settings;
    app.bots = init.bots || {};
    app.botDefs = init.botDefs || [];
    app.claude = init.claude || {};
    app.logs = init.logs || [];
    app.statusServer = init.statusServer || {};
    app.update = init.update || {};
    app.isDev = !!init.isDev;
    // 기기 색·조작 방식은 settings.json이 기준 (QA 1.0.22 #12)
    if (window.AimonDevice && app.settings.deviceColor) window.AimonDevice.set(app.settings.deviceColor);
    if (window.AimonControl && app.settings.controlMode) window.AimonControl.set(app.settings.controlMode);

    applyTheme(app.settings.theme || 'night');
    applyHoloSize();
    if (window.Sfx) window.Sfx.setEnabled(app.settings.soundOn !== false);
    tickClock();
    setInterval(tickClock, 15000);

    await window.House.init({
      canvas: el('house'),
      scene: el('scene'),
      bubbles: el('bubbles'),
      bots: app.bots,
      botDefs: app.botDefs,
      onSelect: (id) => openPopover(id)
    });
    await window.Tama.init({
      canvas: el('tamaStage'),
      screen: el('tamaScreen'),
      bots: app.bots,
      botDefs: app.botDefs,
      theme: app.settings.theme || 'night'
    });
    mountHoloOverlays();
    bind();
    bindHoloKeys();
    setFocus('tabs');
    switchView(window.__PREVIEW_VIEW__ || app.view);
    startGlitch();
    applyWindowMode('focus', false);
    renderAll();
    setInterval(renderClaudeCard, 5000);
    setInterval(paintAvatars, 140);
    setInterval(() => { if (app.selected) renderAll(); }, 30000);

    bridge.onBots((bots) => { app.bots = bots; window.House.setBots(bots); renderAll(); paintMonsList(); });
    bridge.onClaude((claude) => { app.claude = claude; renderClaudeCard(); });
    bridge.onLog((entry) => appendLog(entry));
    bridge.onSettings((settings) => { app.settings = settings; window.__aimonSettings = settings; applyTheme(settings.theme); paintDeviceRows(); });
    if (bridge.onPowerOn) bridge.onPowerOn(() => { if (window.AimonPower) window.AimonPower.on(); });
    bridge.onUsage((u) => { if (app.view === 'usage') renderUsage(u); });
    if (bridge.onUpdate) bridge.onUpdate((u) => { app.update = u; renderUpdate(); });
    loadUsage(false);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();

/* 물리 버튼 누름 애니: 누르는 동안 .down, 놓을 때 .pop (마우스·터치·키보드 공통) */
(function () {
  const SEL = '.holo-key, .hb-top, .hb-back, .rail-switch, .win-btn.close';
  const release = (b) => {
    if (!b.classList.contains('down')) return;
    b.classList.remove('down');
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
    setTimeout(() => b.classList.remove('pop'), 180);
  };
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest(SEL);
    if (b) b.classList.add('down');
  });
  document.addEventListener('pointerup', () => document.querySelectorAll(SEL).forEach(release));
  document.addEventListener('pointercancel', () => document.querySelectorAll(SEL).forEach(release));
})();

/* 레이어 기기 (장현님 11-26): 오이지 아트 크롭 레이어. 색 4종은 SETUP > 설정 > 기기 색 (11-29) */
(function () {
  const root = document.documentElement, KEY = 'aimon.deviceColor', COLORS = ['clear', 'gunmetal', 'obsidian']; // clear = 오삼지 새 기기 (11-29 2안), 나머지는 v21
  const COLOR_NAMES = { clear: '클리어', gunmetal: '건메탈', obsidian: '옵시디언', arctic: '아크틱', cobalt: '코발트' };
  let c = 'clear';
  try { const s = localStorage.getItem(KEY); if (COLORS.includes(s)) c = s; } catch (e) { /* 저장소 없으면 기본색 */ }
  root.classList.add('dev-art');
  root.dataset.dev = c;
  root.classList.toggle('dev-clear', c === 'clear');
  const setColor = (next, save) => {
    if (!COLORS.includes(next)) return;
    const changed = next !== c;
    c = next;
    root.dataset.dev = c;
    root.classList.toggle('dev-clear', c === 'clear');
    if (changed && window.AimonHoloSize) window.AimonHoloSize();
    try { localStorage.setItem(KEY, c); } catch (err) { /* 무시 */ }
    // settings.json에도 (localStorage만이면 날아갈 수 있음, QA 1.0.22 #12)
    const br = window.botHouse;
    if (save && br && br.saveSettings) br.saveSettings({ deviceColor: c }).catch(() => {});
  };
  const nextColor = () => setColor(COLORS[(COLORS.indexOf(c) + 1) % COLORS.length], true);
  window.AimonDevice = { nextColor, set: (v) => setColor(v, false), colorLabel: () => COLOR_NAMES[c] || c };

  /* 전원 · 홀로그램 켜고 끄기 연출 (장현님 11-29)
   * 홀로그램 끄기: 밝게 번쩍 → 가로 한 줄로 접힘 → 점 → 렌즈로 빨려 들어감. 켜기는 거꾸로 + 깜빡임
   * 전원 끄기: 홀로그램 끄기 → 기기 LCD가 CRT처럼 꺼지고 LED 소등 → 창 숨김(트레이). 길게 누르면 완전 종료 */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const bridge = window.botHouse || window.PreviewBridge || {};
  let busy = false;
  let pending = Promise.resolve(); // 연출이 끝나기 전에 또 누르면 앞 연출이 끝난 뒤에 이어서
  const queue = (fn) => (pending = pending.then(fn, fn));
  const holoOff = () => queue(holoOffNow);
  const holoOn = () => queue(holoOnNow);
  async function holoOffNow() {
    if (root.classList.contains('holo-off')) return;
    root.classList.add('holo-going-off');
    if (window.Sfx) window.Sfx.play('collapse');
    await wait(800);
    root.classList.add('holo-off');
    root.classList.remove('holo-going-off');
  }
  async function holoOnNow() {
    if (!root.classList.contains('holo-off')) return;
    root.classList.remove('holo-off');
    root.classList.add('holo-coming-on');
    if (window.Sfx) window.Sfx.play('expand');
    await wait(1000);
    root.classList.remove('holo-coming-on');
  }
  async function powerOff(quit) {
    if (busy) return;
    busy = true;
    const holoWasOn = !root.classList.contains('holo-off');
    await holoOff();
    root.classList.add('power-going-off');
    await wait(620);
    root.classList.add('power-off');
    root.classList.remove('power-going-off');
    await wait(120);
    if (quit || (window.__aimonSettings && window.__aimonSettings.minimizeToTray === false)) { if (bridge.quit) bridge.quit(); }
    else if (bridge.hideWindow) bridge.hideWindow();
    root.dataset.holoWasOn = holoWasOn ? '1' : '';
    busy = false;
  }
  async function powerOn() {
    if (!root.classList.contains('power-off')) return;
    root.classList.remove('power-off');
    root.classList.add('power-coming-on');
    await wait(root.classList.contains('dev-clear') ? 680 : 560); // clear: < ✓ > 릴레이 + 렌즈 예열 (오삼지 타임라인 컷 2~5)
    root.classList.remove('power-coming-on');
    if (root.dataset.holoWasOn !== '') await holoOn();
  }
  window.AimonPower = { off: () => powerOff(false), quit: () => powerOff(true), on: powerOn, holoOn, holoOff };

  // 윗면 버튼: 왼쪽 = 전원 (짧게 끄기 · 길게 1초 완전 종료), 오른쪽 = 홀로그램 켜기/끄기
  document.querySelectorAll('.hb-top').forEach((b) => {
    let t = null, held = false;
    if (b.dataset.act === 'power') {
      b.addEventListener('pointerdown', () => { held = false; t = setTimeout(() => { held = true; powerOff(true); }, 1000); });
      b.addEventListener('pointerleave', () => clearTimeout(t));
    }
    b.addEventListener('click', () => {
      clearTimeout(t);
      if (window.Sfx) window.Sfx.play('click');
      if (b.dataset.act === 'power') { if (!held) powerOff(false); held = false; }
      else if (root.classList.contains('holo-off')) holoOn(); else holoOff();
    });
  });
  // 기기 LCD 내용은 축소된 아트보드(0.56배) 밖으로 꺼내 1도트=1px로 그린다 (오이지 11-29)
  const lcdEl = document.getElementById('hbScreen'), devEl = document.getElementById('device');
  if (lcdEl && devEl) devEl.appendChild(lcdEl);
  // 기기 LCD: 홀로그램 탭과 같이 바뀌는 아이콘·이름·쪽 점
  const tabs = [...document.querySelectorAll('#holoTabs .holo-tab')];
  const icon = document.getElementById('hbLcdIcon'), label = document.getElementById('hbLcdLabel'), dots = document.getElementById('hbLcdDots');
  const LCD_NAME = { room: 'ROOM', characters: 'MONS', usage: 'USAGE', settings: 'SETUP' };
  const paintLcd = () => {
    const i = Math.max(0, tabs.findIndex((t) => t.classList.contains('on')));
    const t = tabs[i];
    if (!t || !icon) return;
    const svg = t.querySelector('svg').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    icon.style.setProperty('--lcd-icon', 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")');
    icon.dataset.tab = t.dataset.tab;
    label.textContent = LCD_NAME[t.dataset.tab] || t.dataset.tab.toUpperCase();
    dots.innerHTML = tabs.map((_, k) => '<i' + (k === i ? ' class="on"' : '') + '></i>').join('');
  };
  paintLcd();
  tabs.forEach((t) => new MutationObserver(paintLcd).observe(t, { attributes: true, attributeFilter: ['class'] }));
  const base = document.getElementById('holoBase');
  if (base) base.addEventListener('contextmenu', (e) => e.preventDefault());
})();

/* 캐릭터 화면 쪽 번호 (오이지 피드백 3210): 오른쪽 아래에 "현재 / 전체" */
(function () {
  const view = document.getElementById('tamaView');
  if (!view) return;
  const tag = document.createElement('span');
  tag.className = 'tama-page';
  view.appendChild(tag);
  const ids = ['oiji', 'takuan', 'sbji', 'claude', 'instinct', 'osanji', 'osaji'];
  setInterval(() => {
    if (!window.Tama || view.hidden || document.hidden) return;
    const i = ids.indexOf(window.Tama.focusId());
    const t = (i < 0 ? 1 : i + 1) + ' / ' + ids.length;
    if (tag.textContent !== t) tag.textContent = t;
  }, 250);
})();

/* Bot House — 브라우저 미리보기용 가짜 연결 (Electron 밖에서 열었을 때만 동작) */
(function () {
  'use strict';
  if (window.botHouse) return;

  // 브라우저에서는 기기 창(580×450 ↔ 940×450)을 화면 가운데 띄운다
  document.documentElement.classList.add('preview');
  document.documentElement.dataset.win = 'compact';

  const BOTS = [
    { id: 'oiji', name: 'OIJI', role: '피클 · 메인 비서', handle: '@xky_oiji_bot', tag: 'oiji', color: '#3FBF6A', seat: { x: 268, y: 178 }, home: { x: 92, y: 240 }, tagline: '일정 · 루틴', kana: 'オイジ', model: 'Pickle', since: '2026-11-23' },
    { id: 'takuan', name: 'TAKUAN', role: '뮤즈 · 석박지 관리', handle: '@xky_takuan_bot', tag: 'takuan', color: '#F2E3CB', seat: { x: 336, y: 178 }, home: { x: 148, y: 252 }, tagline: '더블체크 · IA', model: 'Muse', since: '2026-11-23' },
    { id: 'sbji', name: 'SBJI', role: 'K-EXAONE 두뇌', handle: '@xky_sbji_bot', tag: 'sbji', color: '#B15CE8', seat: { x: 400, y: 178 }, home: { x: 186, y: 238 }, tagline: '조사 · 분석', model: 'LG EXAONE', since: '2026-11-23' },
    { id: 'claude', name: 'CLAWD', role: 'Claude Code · 채널', handle: '@xky_claude_bot', tag: 'clawd', color: '#E07A5F', seat: { x: 448, y: 178 }, home: { x: 120, y: 230 }, tagline: '작업 실행', model: 'Claude', since: '2026-11-23' },
    { id: 'instinct', name: 'INSTINCT', role: 'Instinct · 감각 탐색', handle: '@xky_instinct_bot', tag: 'instinct', color: '#1EAC7A', seat: { x: 420, y: 200 }, home: { x: 160, y: 244 }, tagline: '조사 · 교재', model: 'Instinct', since: '2026-11-28' },
    { id: 'osanji', name: 'OSANJI', role: '작업 · 디자인 · 도구', handle: '@xky_osanji_bot', tag: 'osanji', color: '#E0607A', seat: { x: 380, y: 200 }, home: { x: 210, y: 246 }, tagline: '디자인 · 도구', kana: 'オサンジ', model: 'Pickle', since: '2026-11-29' },
    { id: 'osaji', name: 'OYONJI', role: '작업 · 디자인 (2D)', handle: '@xky_oyonji_bot', tag: 'oyonji', color: '#9A6BE0', seat: { x: 440, y: 200 }, home: { x: 240, y: 238 }, tagline: '디자인', kana: 'オサジ', model: 'Pickle', since: '2026-12-01' }
  ];

  const params = new URLSearchParams(location.search);
  const demo = params.get('demo') || 'live';
  window.__PREVIEW_VIEW__ = params.get('view') || '';

  let bots = {
    oiji: { state: 'idle', note: '휴게실에서 쉬는 중', lastActivity: Date.now() - 1000 * 60 * 12, connected: true },
    takuan: { state: 'idle', note: '침실에서 자는 중', lastActivity: Date.now() - 1000 * 60 * 34, connected: true, sleeping: true },
    sbji: { state: demo === 'idle' ? 'idle' : 'working', note: demo === 'idle' ? '휴게실에서 쉬는 중' : '카톡 대화록 분석', lastActivity: Date.now() - 1000 * 40, connected: true },
    claude: { state: demo === 'idle' ? 'idle' : 'working', note: demo === 'idle' ? '채널 연결됨' : '여수 하프 훈련표 정리', lastActivity: Date.now() - 1000 * 12, connected: true, connection: 'running' },
    instinct: { state: 'idle', note: '거실에서 쉬는 중', lastActivity: Date.now() - 1000 * 60 * 5, connected: true },
    osanji: { state: 'working', note: '스프라이트 작업', lastActivity: Date.now() - 1000 * 30, connected: true },
    osaji: { state: 'offline', note: '초대 예정', lastActivity: null, connected: false, sleeping: true }
  };

  const listeners = { bots: [], claude: [], log: [], settings: [], usage: [], update: [] };

  // 버전은 package.json 한 곳에서만 온다 (Claw.D 7212: 정보에 실제 버전 표시).
  // 미리보기는 Electron 밖이라 `fetch`로 ../package.json을 읽고, file://에서 fetch가 막히면 아래 값으로 떨어진다.
  // (아래 값은 package.json version과 같게 유지 — tools/backend_test.js가 둘을 대조한다.)
  const VERSION_FALLBACK = '1.0.31';
  let VERSION = VERSION_FALLBACK;
  const versionReady = (async () => {
    try {
      const res = await fetch('../package.json', { cache: 'no-store' });
      const pkg = await res.json();
      if (pkg && pkg.version) VERSION = pkg.version;
    } catch (_) { /* file:// fetch 차단 → VERSION_FALLBACK */ }
  })();

  let update = { status: 'none', version: VERSION, percent: 0, message: '지금이 최신 버전이에요' };

  const claude = {
    status: 'running', message: '연결됨', pid: 8420, startedAt: Date.now() - 1000 * 60 * 74,
    cwd: 'C:\\Users\\XKY\\projects', command: 'claude --channels plugin:telegram@claude-plugins-official',
    attempts: 0, lastActivity: Date.now() - 12000
  };

  const logs = [
    { t: Date.now() - 42000, line: 'Claude Code 채널을 시작합니다', level: 'info' },
    { t: Date.now() - 41000, line: 'telegram 채널 연결됨 · @xky_claude_bot', level: 'info' },
    { t: Date.now() - 30000, line: '메시지 수신: “여수 하프 훈련표 정리해줘”', level: 'info' },
    { t: Date.now() - 12000, line: '작업 중 · 파일 3개 편집', level: 'muted' }
  ];

  const settings = {
    workDir: 'C:\\Users\\XKY\\projects', autoConnect: true, autoReconnect: true, minimizeToTray: true,
    launchAtLogin: false, theme: params.get('theme') === 'day' ? 'day' : 'night', claudeCommand: 'claude',
    claudeArgs: '--channels plugin:telegram@claude-plugins-official',
    statusApiEnabled: true, statusApiPort: 47820, statusUrl: ''
  };

  window.PreviewBridge = {
    // CHAT 화면 미리보기용 대화 (실제 앱은 이 PC 채팅 기록)
    chatlog: {
      history: async ({ topic = null } = {}) => {
        const t0 = Date.now() - 1000 * 60 * 40;
        const S = {
          null: [
            ['XKY', false, '사용량은 어차피 확인 못 하니까 없애고, 홈 화면을 텔레그램 채팅 연결해서 쓰고 싶어'],
            ['xky_claude_bot', true, '네. USAGE 탭 빼고 CHAT 탭으로 바꿀게요.'],
            ['XKY', false, '[Instinct] 한글 도트 폰트 후보 조사 결과 정리했어요.'],
            ['xky_oiji_bot', true, '오늘 일정 3건, 내일 오전 10시 회의 있어요.'],
            ['XKY', false, '좋아. 파일도 보이게']
          ],
          4559: [
            ['xky_claude_bot', true, '@xky_osanji_bot CHAT 화면 시안 30분 안에'],
            ['xky_osanji_bot', true, '확인했습니다! 시안 올릴게요.'],
            ['xky_takuan_bot', true, 'Gemini 3.8-flash 호출 성공']
          ],
          595: [['xky_oiji_bot', true, '🥒 오늘 브리핑: 할 일 4건 · 마감 1건']]
        }[topic] || [];
        return S.map(([from, isBot, text], i) => ({ id: 9000 + i, date: t0 + i * 1000 * 60 * 7, topic, from, isBot, replyTo: null, text, files: [] }));
      },
      topics: async () => [],
      file: async () => null,
      open: async () => 'preview',
      onMessage: () => () => {}
    },
    chat: { status: async () => ({ status: 'need-config' }), connect: async () => ({ status: 'need-config' }), onStatus: () => () => {} },
    init: async () => {
      await versionReady;
      update.version = VERSION;
      return {
        settings, bots, claude, logs, version: VERSION, botDefs: BOTS, update,
        statusServer: { running: true, port: 47820, error: '' },
        home: 'C:\\Users\\XKY'
      };
    },
    saveSettings: async (patch) => { Object.assign(settings, patch); listeners.settings.forEach((f) => f(settings)); return settings; },
    pickDir: async () => 'C:\\Users\\XKY\\projects',
    restartClaude: async () => { claude.status = 'running'; claude.startedAt = Date.now(); listeners.claude.forEach((f) => f(claude)); return claude; },
    stopClaude: async () => { claude.status = 'stopped'; listeners.claude.forEach((f) => f(claude)); return claude; },
    startClaude: async () => { claude.status = 'running'; listeners.claude.forEach((f) => f(claude)); return claude; },
    setBotState: async ({ bot, state: st, note }) => {
      bots[bot] = { ...bots[bot], state: st, note: note || (st === 'working' ? '작업 중' : '휴게실에서 쉬는 중'), lastActivity: Date.now() };
      listeners.bots.forEach((f) => f(bots));
      return bots;
    },
    getLogs: async () => logs,
    getUsage: async () => window.__USAGE__ || { updatedAt: Date.now(), tools: [], days: [] },
    onUsage: (f) => { listeners.usage.push(f); return () => {}; },
    statusInfo: async () => ({ running: true, port: 47820, error: '', url: 'http://127.0.0.1:47820/status' }),
    getUpdate: async () => update,
    checkUpdate: async () => update,
    installUpdate: async () => ({ ok: false, message: '미리보기에서는 적용되지 않아요' }),
    onUpdate: (f) => { listeners.update.push(f); return () => {}; },
    // B모드 "치킹!" 변신: 미리보기 창 컨테이너 폭을 580 ↔ 940px로 바꾼다
    setWindowMode: async (mode) => {
      document.documentElement.dataset.win = mode === 'wide' ? 'wide' : 'compact';
      return mode;
    },
    hideWindow: async () => {},
    quit: async () => {},
    openExternal: async () => {},
    onBots: (f) => { listeners.bots.push(f); return () => {}; },
    onClaude: (f) => { listeners.claude.push(f); return () => {}; },
    onLog: (f) => { listeners.log.push(f); return () => {}; },
    onSettings: (f) => { listeners.settings.push(f); return () => {}; },
    platform: 'win32'
  };

  // 데모: 방 3개 확인용 (작업실 2, 거실 1, 침실 1)
  if (demo === 'rooms') {
    bots.takuan = { ...bots.takuan, state: 'offline', note: '' };
  }

  // 데모: 새 버전 알림 UI 확인용
  if (params.get('demo') === 'update') {
    update = { status: 'ready', version: '1.0.2', percent: 100, message: '새 버전 준비 완료 — 재시작하면 적용돼요' };
  }

  // 데모: 주기적으로 상태를 바꿔 캐릭터가 움직이는 모습을 보여준다
  if (params.get('demo') === 'live') {
    let flip = false;
    setInterval(() => {
      flip = !flip;
      const target = flip ? 'sbji' : 'claude';
      bots[target] = { ...bots[target], state: flip ? 'working' : 'idle', note: flip ? '카톡 대화록 분석' : '휴게실에서 쉬는 중', lastActivity: Date.now() };
      listeners.bots.forEach((f) => f(bots));
    }, 9000);
  }
})();

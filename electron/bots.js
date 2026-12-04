'use strict';

/**
 * 봇 4인방 정의와 상태 헬퍼.
 * 좌석 좌표는 하우스 캔버스(480x270) 기준이며, 책상 앞자리와 맞춰져 있다.
 */
const BOTS = [
  {
    id: 'oiji',
    name: 'OIJI',
    role: '피클 · 메인 비서',
    handle: '@xky_oiji_bot',
    tag: 'oiji',
    color: '#3FBF6A',
    seat: { x: 268, y: 178 },
    home: { x: 92, y: 240 },
    tagline: '일정 · 루틴',
    kana: 'オイジ', model: 'Pickle', // 도감 AI 모델
    since: '2026-11-23' // 도감 수집일 (그룹 합류일)
  },
  {
    id: 'takuan',
    name: 'TAKUAN',
    role: '뮤즈 · 석박지 관리',
    handle: '@xky_takuan_bot',
    tag: 'takuan',
    color: '#F2E3CB',
    seat: { x: 336, y: 178 },
    home: { x: 148, y: 252 },
    tagline: '더블체크 · IA',
    model: 'Muse', // 도감 AI 모델
    since: '2026-11-23' // 도감 수집일 (그룹 합류일)
  },
  {
    id: 'sbji',
    name: 'SBJI',
    role: 'K-EXAONE 두뇌',
    handle: '@xky_sbji_bot',
    tag: 'sbji',
    color: '#B15CE8',
    seat: { x: 400, y: 178 },
    home: { x: 186, y: 238 },
    tagline: '조사 · 분석',
    model: 'LG EXAONE', // 도감 AI 모델
    since: '2026-11-23' // 도감 수집일 (그룹 합류일)
  },
  {
    id: 'claude',
    name: 'CLAWD',
    role: 'Claude Code',
    handle: '@xky_claude_bot',
    tag: 'clawd',
    color: '#E07A5F',
    seat: { x: 448, y: 178 },
    home: { x: 120, y: 230 },
    tagline: '작업 실행',
    model: 'Claude', // 도감 AI 모델
    since: '2026-11-23' // 도감 수집일 (그룹 합류일)
  },
  {
    // 장현님 11-29 추가. 그룹방에는 장현님 계정으로 "[Instinct] …" 로 말함 (main.js applyChatSignal)
    id: 'instinct',
    name: 'INSTINCT',
    role: 'Instinct · 감각 탐색',
    handle: '@xky_instinct_bot',
    tag: 'instinct',
    color: '#1EAC7A',
    seat: { x: 420, y: 200 },
    home: { x: 160, y: 244 },
    tagline: '조사 · 교재',
    model: 'Instinct', // 도감 AI 모델
    since: '2026-11-28' // 도감 수집일 (그룹 합류일)
  },
  {
    // 장현님 11-29: 오이지 이로치. 작업용 봇 1
    id: 'osanji',
    name: 'OSANJI',
    role: '작업 · 디자인 · 도구',
    handle: '@xky_osanji_bot',
    tag: 'osanji',
    color: '#E0607A',
    seat: { x: 380, y: 200 },
    home: { x: 210, y: 246 },
    tagline: '디자인 · 도구',
    kana: 'オサンジ', model: 'Pickle', // 도감 AI 모델
    since: '2026-11-29' // 도감 수집일 (그룹 합류일)
  },
  {
    // 장현님 11-29: 오이지 이로치. 작업용 봇 2 (추후 초대, 아이디 정해지면 handle 채우기)
    id: 'osaji',
    name: 'OYONJI',
    role: '작업 · 디자인 (2D)',
    handle: '@xky_oyonji_bot',
    tag: 'oyonji',
    color: '#9A6BE0',
    seat: { x: 440, y: 200 },
    home: { x: 240, y: 238 },
    tagline: '디자인',
    kana: 'オサジ', model: 'Pickle', // 도감 AI 모델
    since: '2026-12-01' // 도감 수집일 (그룹 합류일)
  }
];

const STATES = ['idle', 'working', 'offline'];

function initialBotState() {
  const out = {};
  for (const bot of BOTS) {
    out[bot.id] = {
      state: bot.id === 'claude' ? 'offline' : 'idle',
      note: '',
      lastActivity: null,
      source: 'default',
      usage: null,
      usageAt: null,
      updatedAt: Date.now()
    };
  }
  return out;
}

function isBot(id) {
  return BOTS.some((b) => b.id === id);
}

module.exports = { BOTS, STATES, initialBotState, isBot };

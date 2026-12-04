'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = {
  workDir: '',
  autoConnect: false,
  autoReconnect: false,
  minimizeToTray: true,
  launchAtLogin: false,
  theme: 'night',
  claudeCommand: 'claude',
  claudeArgs: '--channels plugin:telegram@claude-plugins-official',
  statusApiEnabled: true,
  statusApiPort: 47820,
  statusUrl: '',
  deviceScale: 1, // 기기 크기 0.8(작게) · 1(보통) — SETUP > 설정
  holoSize: 'normal', // 홀로그램·글자 크기 normal · large · xlarge
  soundOn: true,  // 기기 효과음 (변신 "치킹!" 등)
  // 앱 안 채팅 방식: custom = 자체 채팅 서버(chat-custom.js) · telegram = 텔레그램 사용자 계정
  chatMode: 'custom',
  // 자체 채팅 서버 (docs/CHAT.md). 주소·토큰은 SETTINGS에서 넣는다 — 코드·git에 넣지 않는다
  chatServerUrl: '',
  chatServerToken: '',
  // 앱이 창 없이 클로디(CL)를 돌린다 (electron/cl-agent.js). 같은 PC에서 터미널 CL과 동시에 켜면 답이 두 번 감
  clAgentEnabled: true,
  clAgentId: 'clawd',
  // 앱 안 채팅 (텔레그램 사용자 계정). API ID/Hash는 my.telegram.org 에서 발급
  tgApiId: '',
  tgApiHash: '',
  chatId: '-1003722460872',
  chatLogDir: '', // 그룹 채팅 기록 폴더. 비우면 C:/claude-telegram/chatlog
  // 기기 색 · 조작 방식 (예전엔 localStorage에만 있어 날아갈 수 있었음, QA 1.0.22 #12)
  deviceColor: 'clear',      // clear · gunmetal · obsidian
  controlMode: 'device'      // device(A 기기 버튼) · touch(B 터치)
};

class Store {
  constructor(filePath) {
    this.file = filePath;
    this.data = { ...DEFAULTS };
    this.load();
  }

  load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        this.data = { ...DEFAULTS, ...parsed };
      }
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.error('[store] settings read failed:', err.message);
      }
    }
    return this.data;
  }

  all() {
    return { ...this.data };
  }

  get(key) {
    return this.data[key];
  }

  set(patch) {
    const clean = {};
    for (const [key, value] of Object.entries(patch || {})) {
      if (key in DEFAULTS) clean[key] = value;
    }
    this.data = { ...this.data, ...clean };
    this.save();
    return this.data;
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error('[store] settings write failed:', err.message);
    }
  }
}

module.exports = { Store, DEFAULTS };

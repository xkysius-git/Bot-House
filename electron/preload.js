'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const ASSETS = path.join(__dirname, '..', 'assets');

const listeners = new Map();

// 창이 테두리 없는 투명 창이라는 표시. renderer CSS에서 html.frameless 일 때 바깥 배경을 투명으로.
window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('frameless');
});

function on(channel, handler) {
  const wrapped = (_event, payload) => handler(payload);
  ipcRenderer.on(channel, wrapped);
  listeners.set(handler, { channel, wrapped });
  return () => {
    const entry = listeners.get(handler);
    if (entry) ipcRenderer.removeListener(entry.channel, entry.wrapped);
    listeners.delete(handler);
  };
}

contextBridge.exposeInMainWorld('botHouse', {
  init: () => ipcRenderer.invoke('app:init'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  pickDir: () => ipcRenderer.invoke('settings:pickDir'),
  setBotState: (payload) => ipcRenderer.invoke('bot:setState', payload),
  getLogs: () => ipcRenderer.invoke('logs:get'),
  getUsage: (force) => ipcRenderer.invoke('usage:get', !!force),
  statusInfo: () => ipcRenderer.invoke('status:info'),
  getUpdate: () => ipcRenderer.invoke('update:get'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  hideWindow: () => ipcRenderer.invoke('window:hide'),
  quit: () => ipcRenderer.invoke('app:quit'),
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  onBots: (handler) => on('bots', handler),
  onClaude: (handler) => on('claude', handler),
  onLog: (handler) => on('log', handler),
  onSettings: (handler) => on('settings', handler),
  onUsage: (handler) => on('usage', handler),
  onUpdate: (handler) => on('update', handler),
  onPowerOn: (handler) => on('device:powerOn', handler),
  // 기기 창 접기/펼치기 — docs/DEVICE.md 참고
  // 간단 버전: setWindowMode('compact' | 'wide', { duration })
  setWindowMode: (mode, opts) => ipcRenderer.invoke('device:setMode', mode === 'wide' ? 'expanded' : mode, opts),
  device: {
    configure: (sizes) => ipcRenderer.invoke('device:configure', sizes),
    clickThrough: (on) => ipcRenderer.send('win:click-through', !!on),
    setMode: (mode, opts) => ipcRenderer.invoke('device:setMode', mode, opts),
    info: () => ipcRenderer.invoke('device:info')
  },
  // 앱 안 채팅 (텔레그램 그룹) — docs/CHAT.md 참고
  chat: {
    status: () => ipcRenderer.invoke('chat:status'),
    connect: () => ipcRenderer.invoke('chat:connect'),
    sendCode: (phone) => ipcRenderer.invoke('chat:sendCode', phone),
    submitCode: (code) => ipcRenderer.invoke('chat:submitCode', code),
    submitPassword: (password) => ipcRenderer.invoke('chat:submitPassword', password),
    logout: () => ipcRenderer.invoke('chat:logout'),
    history: (opts) => ipcRenderer.invoke('chat:history', opts),
    topics: () => ipcRenderer.invoke('chat:topics'),
    send: (payload) => ipcRenderer.invoke('chat:send', payload),
    onStatus: (handler) => on('chat:status', handler),
    onMessage: (handler) => on('chat:message', handler),
    onEdited: (handler) => on('chat:edited', handler)
  },
  // CHAT 화면: 채팅 기록(이 PC)으로 토픽별 대화·첨부 보기 — 로그인 없이 읽기
  chatlog: {
    history: (opts) => ipcRenderer.invoke('chatlog:history', opts),
    topics: () => ipcRenderer.invoke('chatlog:topics'),
    file: (p) => ipcRenderer.invoke('chatlog:file', p),
    open: (p) => ipcRenderer.invoke('chatlog:open', p),
    onMessage: (handler) => on('chatlog:message', handler)
  },
  // 선택 에셋(방 그림 등)이 있는지 미리 본다: 없는 파일을 불러 콘솔 오류가 쌓이지 않게
  assetExists: (rel) => {
    const p = path.resolve(ASSETS, String(rel || ''));
    if (!p.startsWith(ASSETS + path.sep)) return false;
    try { return fs.statSync(p).isFile(); } catch (_) { return false; }
  },
  platform: process.platform
});

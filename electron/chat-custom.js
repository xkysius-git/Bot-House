'use strict';

/**
 * 자체 채팅 서버 연동 (Telegram API 미사용)
 * - window.botHouse.chat 과 동일한 EventEmitter 인터페이스 제공
 * - 설정 키: chatServerUrl (예: https://aimon-chat-server.xxx.workers.dev), chatServerToken
 * - 서버·토큰은 SETTINGS 화면에서 넣는다. 코드·git에 토큰을 넣지 않는다.
 * - Cloudflare가 기본 User-Agent를 403으로 막으므로 모든 요청에 User-Agent: AimonBot/1.0 을 붙인다
 *   (오사지 확인 2026-12-04, 텔레그램 7126).
 */
const { EventEmitter } = require('node:events');

const USER_AGENT = 'AimonBot/1.0';
const REQUEST_TIMEOUT_MS = 15000;

class CustomServerChat extends EventEmitter {
  constructor({ store }) {
    super();
    this.store = store;
    this.status = 'off'; // off | need-config | connecting | ready | error
    this.message = '';
    this.me = { id: 'xky', name: 'XKY' };
    this.lastId = 0;
    this.pollTimer = null;
    this.ws = null;
    this.wsPingTimer = null;
    this.stopping = false;
  }

  serverUrl() {
    return String(this.store.get('chatServerUrl') || '').trim().replace(/\/+$/, '');
  }

  serverToken() {
    return String(this.store.get('chatServerToken') || '').trim();
  }

  configured() {
    return Boolean(this.serverUrl());
  }

  snapshot() {
    return {
      status: this.status,
      message: this.message,
      me: this.me,
      chatId: 'aimon-custom',
      configured: this.configured(),
      phoneHint: null
    };
  }

  setStatus(status, message = '') {
    this.status = status;
    this.message = message;
    this.emit('status', this.snapshot());
  }

  headers(extra = {}) {
    const h = { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT, ...extra };
    const tok = this.serverToken();
    if (tok) h.Authorization = `Bearer ${tok}`;
    return h;
  }

  async api(path, opts = {}) {
    const base = this.serverUrl();
    if (!base) throw new Error('서버 주소가 비어 있어요.');
    const res = await fetch(`${base}${path}`, {
      ...opts,
      headers: this.headers(opts.headers || {}),
      signal: opts.signal || AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async connect() {
    if (!this.configured()) {
      this.setStatus('need-config', '설정에서 자체 채팅 서버 주소를 입력해 주세요.');
      return this.snapshot();
    }
    this.stopping = false;
    this.setStatus('connecting', '자체 채팅 서버에 연결 중');
    try {
      await this.api('/health');
      const hist = await this.history({ limit: 50 });
      if (hist.length) {
        this.lastId = hist[hist.length - 1].id;
      }
      this.setStatus('ready', '연결됨');
      this.startWs();
      this.startPolling();
    } catch (err) {
      this.setStatus('error', `서버 연결 실패: ${err.message}`);
    }
    return this.snapshot();
  }

  async disconnect() {
    this.stopping = true;
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }
    if (this.wsPingTimer) { clearInterval(this.wsPingTimer); this.wsPingTimer = null; }
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    this.setStatus('off', '연결 해제됨');
    return this.snapshot();
  }

  startWs() {
    // Electron 33(내장 Node 20)에는 전역 WebSocket이 없다. 없으면 아래 폴링이 맡는다.
    if (typeof WebSocket === 'undefined') return;
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    const base = this.serverUrl().replace(/^http/, 'ws');
    const tok = this.serverToken();
    const qs = tok ? `?token=${encodeURIComponent(tok)}` : '';
    try {
      const ws = new WebSocket(`${base}/chat/ws${qs}`);
      this.ws = ws;
      ws.onopen = () => {
        if (this.wsPingTimer) clearInterval(this.wsPingTimer);
        this.wsPingTimer = setInterval(() => {
          try { if (ws.readyState === 1) ws.send('ping'); } catch (_) {}
        }, 25000);
      };
      ws.onmessage = (ev) => {
        if (ev.data === 'pong') return;
        try {
          const pkt = JSON.parse(ev.data);
          if (pkt.event === 'message' && pkt.data) {
            if (pkt.data.id > this.lastId) this.lastId = pkt.data.id;
            this.emit('message', pkt.data);
          }
        } catch (_) {}
      };
      ws.onclose = () => {
        if (this.wsPingTimer) { clearInterval(this.wsPingTimer); this.wsPingTimer = null; }
        if (!this.stopping) {
          setTimeout(() => { if (!this.stopping) this.startWs(); }, 5000);
        }
      };
    } catch (_) {
      // WebSocket 실패 시 아래 폴링이 백업으로 동작
    }
  }

  startPolling() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(async () => {
      if (this.stopping || this.status !== 'ready') return;
      try {
        const res = await this.api(`/chat/updates?since=${this.lastId}&limit=50`);
        for (const msg of res.messages || []) {
          if (msg.id > this.lastId) {
            this.lastId = msg.id;
            this.emit('message', msg);
          }
        }
      } catch (_) {}
    }, 3000);
  }

  async history({ limit = 50, beforeId, topicId } = {}) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (beforeId) params.set('beforeId', String(beforeId));
    if (topicId !== undefined && topicId !== null && topicId !== '') {
      params.set('topicId', String(topicId));
    }
    const res = await this.api(`/chat/history?${params.toString()}`);
    return res.messages || [];
  }

  // 서버가 정한 토픽 목록 (일반·브리핑·봇 작업방 등). 없으면 화면의 기본 목록을 쓴다.
  async topics() {
    try {
      const res = await this.api('/topics');
      return res.topics || [];
    } catch (_) {
      return [];
    }
  }

  async send({ text, topicId = null, replyToId = null } = {}) {
    const res = await this.api('/chat/send', {
      method: 'POST',
      body: JSON.stringify({
        sender: 'xky',
        senderName: 'XKY',
        senderId: 'xky',
        isBot: false,
        text: String(text || ''),
        topicId,
        replyToId
      })
    });
    if (res.message && res.message.id > this.lastId) {
      this.lastId = res.message.id;
      this.emit('message', res.message);
    }
    return res.message;
  }

  // 기존 TelegramChat IPC 호환용 no-op
  async sendCode() { return this.snapshot(); }
  async submitCode() { return this.snapshot(); }
  async submitPassword() { return this.snapshot(); }
  async logout() { return this.disconnect(); }
}

module.exports = { CustomServerChat, USER_AGENT };

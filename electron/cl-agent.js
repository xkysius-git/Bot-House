'use strict';

/**
 * 앱이 창 없이 클로디(CL)를 돌린다 (장현님 12-04 서버 141·143: "A.I.Mon만 깔면 너도 연결? cmd 창 없이").
 * - 자체 채팅 서버를 /chat/claim?consumer=<id>-agent 로 5초마다 듣는다 (서버가 커서를 들고 있어 중복 없음)
 * - @<id> 또는 @all 이 들어간 메시지가 오면 Claude Code를 headless(claude -p)로, 같은 세션을 이어서 부른다
 * - 결과 글을 /chat/send 로 답장한다 (replyToId·topicId 유지)
 * 텔레그램 채널 플러그인은 이 실행에서 끈다 (켜면 같은 봇 토큰 이중 연결 → 409).
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');

const POLL_MS = 5000;

function findClaude(cmd) {
  if (cmd && cmd !== 'claude' && fs.existsSync(cmd)) return cmd;
  const guess = [
    path.join(os.homedir(), '.local', 'bin', 'claude.exe'),
    path.join(os.homedir(), '.local', 'bin', 'claude'),
    path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'claude.cmd')
  ];
  return guess.find((p) => fs.existsSync(p)) || '';
}

class ClAgent extends EventEmitter {
  constructor({ store, userDataDir }) {
    super();
    this.store = store;
    this.sessionFile = path.join(userDataDir, 'cl-agent-session.txt');
    this.timer = null;
    this.busy = false;
    this.status = 'off';
    this.message = '';
  }

  get id() { return String(this.store.get('clAgentId') || 'clawd').trim(); }

  snapshot() { return { status: this.status, message: this.message, id: this.id }; }

  setStatus(status, message = '') {
    this.status = status;
    this.message = message;
    this.emit('status', this.snapshot());
  }

  start() {
    this.stop();
    const url = String(this.store.get('chatServerUrl') || '').replace(/\/+$/, '');
    const token = String(this.store.get('chatServerToken') || '').trim();
    this.claude = findClaude(this.store.get('claudeCommand'));
    if (!url || !token) return this.setStatus('off', '채팅 서버 주소·토큰이 없어요');
    if (!this.claude) return this.setStatus('error', 'Claude Code를 찾지 못했어요 (설치·로그인 필요)');
    this.url = url;
    this.token = token;
    this.setStatus('running', '서버에서 @' + this.id + ' 기다리는 중');
    const loop = async () => {
      try { await this.tick(); } catch (e) { this.emit('log', 'CL 수신기: ' + e.message); }
      if (this.status === 'running') this.timer = setTimeout(loop, POLL_MS);
    };
    loop();
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.status === 'running') this.setStatus('off');
  }

  async api(p, opts = {}) {
    const r = await fetch(this.url + p, {
      ...opts,
      headers: { Authorization: 'Bearer ' + this.token, 'User-Agent': 'AimonBot/1.0', 'content-type': 'application/json' }
    });
    if (!r.ok) throw new Error(p.split('?')[0] + ' HTTP ' + r.status);
    return r.json();
  }

  async tick() {
    if (this.busy) return;
    const id = this.id;
    const { messages } = await this.api('/chat/claim?consumer=' + encodeURIComponent(id + '-agent') + '&limit=50');
    const re = new RegExp('(^|\\s)@(' + id.replace(/[^a-z0-9_]/gi, '') + '|all)\\b', 'i');
    for (const m of messages || []) {
      if (m.username === id || !re.test(m.text || '')) continue;
      this.busy = true;
      try { await this.answer(m); } catch (e) { this.emit('log', 'CL 답장 실패: ' + e.message); } finally { this.busy = false; }
    }
  }

  async answer(m) {
    const topic = m.topicId == null ? '일반' : m.topicId;
    const prompt = `[A.I.Mon 서버 #${m.id}, 토픽 ${topic}] ${m.senderName}(@${m.username}): ${m.text}`;
    this.setStatus('running', '답장 만드는 중 (#' + m.id + ')');
    const reply = await this.runClaude(prompt);
    this.setStatus('running', '서버에서 @' + this.id + ' 기다리는 중');
    if (!reply) return;
    await this.api('/chat/send', {
      method: 'POST',
      body: JSON.stringify({ sender: this.id, senderName: this.id === 'clawd' ? '클로디' : this.id, isBot: true, text: reply, topicId: m.topicId, replyToId: m.id })
    });
  }

  runClaude(prompt) {
    return new Promise((resolve, reject) => {
      let sid = '';
      try { sid = fs.readFileSync(this.sessionFile, 'utf8').trim(); } catch (_) { /* 처음 */ }
      const fresh = !sid;
      if (fresh) sid = crypto.randomUUID();
      const args = ['-p', prompt, '--output-format', 'json',
        ...(fresh ? ['--session-id', sid] : ['--resume', sid]),
        '--settings', JSON.stringify({ enabledPlugins: { 'telegram@claude-plugins-official': false } }),
        '--append-system-prompt',
        'You are Clawd (CL), replying inside the A.I.Mon chat server (not Telegram). Your final text is posted as your chat reply. Reply in Korean, short, no meta notes like "(수신)".'];
      const cwd = this.store.get('workDir') || os.homedir();
      const p = spawn(this.claude, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', err = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (err += d));
      p.on('error', reject);
      p.on('close', (code) => {
        try {
          const j = JSON.parse(out);
          fs.writeFileSync(this.sessionFile, j.session_id || sid);
          resolve(String(j.result || '').trim());
        } catch (_) {
          if (fresh) { try { fs.unlinkSync(this.sessionFile); } catch (__) { /* noop */ } }
          reject(new Error('claude 종료 ' + code + ': ' + (err || out).slice(0, 200)));
        }
      });
    });
  }
}

module.exports = { ClAgent, findClaude };

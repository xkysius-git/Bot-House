'use strict';

/**
 * 이 PC에 쌓이는 그룹 채팅 기록(chat-YYYY-MM-DD-*.jsonl, 한 줄 = 메시지 하나)을 읽어
 * 봇이 언제 말했는지 알려준다. 앱 안 채팅에 로그인하지 않아도 오이지·단무지·석박지 상태를 추정할 수 있다.
 * 폴더가 없으면 아무것도 하지 않는다.
 */
const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');

const SCAN_MS = 4000;
const FILE_RE = /^chat-\d{4}-\d{2}-\d{2}.*\.jsonl$/;

class ChatLogWatch extends EventEmitter {
  constructor(dir) {
    super();
    this.dir = dir;
    this.file = null;
    this.offset = 0;
    this.timer = null;
  }

  start() {
    if (!this.dir || !fs.existsSync(this.dir)) return false;
    this.scan();
    this.timer = setInterval(() => this.scan(), SCAN_MS);
    return true;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  newest() {
    try {
      const files = fs.readdirSync(this.dir).filter((f) => FILE_RE.test(f)).sort();
      return files.length ? path.join(this.dir, files[files.length - 1]) : null;
    } catch {
      return null;
    }
  }

  scan() {
    const file = this.newest();
    if (!file) return;
    if (file !== this.file) { this.file = file; this.offset = 0; }
    let size;
    try { size = fs.statSync(file).size; } catch { return; }
    if (size < this.offset) this.offset = 0;
    if (size === this.offset) return;
    let chunk;
    try {
      const fd = fs.openSync(file, 'r');
      chunk = Buffer.alloc(size - this.offset);
      fs.readSync(fd, chunk, 0, chunk.length, this.offset);
      fs.closeSync(fd);
    } catch {
      return;
    }
    // 끝까지 안 쓰인 줄은 다음 번에 (글자가 중간에 잘리지 않게 바이트 단위로 자른다)
    const end = chunk.lastIndexOf(0x0a);
    if (end < 0) return;
    this.offset += end + 1;
    for (const line of chunk.subarray(0, end).toString('utf8').split('\n')) {
      if (!line.trim()) continue;
      let m;
      try { m = JSON.parse(line); } catch { continue; }
      if (!m || !m.from) continue;
      this.emit('raw', toChatMsg(m, this.dir));
      if (!m.is_bot && !/^\s*\[Instinct\]|[-–—]\s*I\s*$/i.test(String(m.text || ''))) continue; // Instinct는 사람 계정으로 말함
      this.emit('message', { isBot: !!m.is_bot, username: String(m.from), text: String(m.text || ''), date: Date.parse(m.time) || Date.now() });
    }
  }
}

/* ------------------------------------------------------------ 앱 CHAT 화면 (장현님 11-29 4725·4728: 채팅·올린 파일 보기, 토픽별) */
const IMG_RE = /\.(png|jpe?g|gif|webp)$/i;
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const FILE_MAX = 6 * 1024 * 1024;

function inside(dir, p) {
  if (!dir || !p) return false;
  const root = path.resolve(dir) + path.sep;
  return path.resolve(p).toLowerCase().startsWith(root.toLowerCase());
}

function toChatMsg(m, dir) {
  const files = (Array.isArray(m.files) ? m.files : []).map((p) => {
    const s = String(p);
    return { path: s, name: path.basename(s).replace(/^\d{10,}-/, ''), image: IMG_RE.test(s), ok: inside(dir, s) };
  });
  return {
    id: Number(m.id) || 0,
    date: Date.parse(m.time) || 0,
    topic: m.thread == null ? null : Number(m.thread),
    from: String(m.from || ''),
    isBot: !!m.is_bot,
    replyTo: m.reply_to == null ? null : Number(m.reply_to),
    text: String(m.text || ''),
    files
  };
}

function readLines(file) {
  try { return fs.readFileSync(file, 'utf8').split('\n'); } catch { return []; }
}

function parse(line) {
  if (!line || !line.trim()) return null;
  try { return JSON.parse(line); } catch { return null; }
}

ChatLogWatch.prototype.recentFiles = function recentFiles(n = 4) {
  try {
    return fs.readdirSync(this.dir).filter((f) => FILE_RE.test(f)).sort().slice(-n).map((f) => path.join(this.dir, f));
  } catch {
    return [];
  }
};

// 토픽 하나의 최근 메시지 (오래된 것 → 최신). topic: null = 일반
ChatLogWatch.prototype.history = function history({ topic = null, limit = 80 } = {}) {
  const want = topic == null ? null : Number(topic);
  const out = [];
  for (const file of this.recentFiles(4).reverse()) {
    const lines = readLines(file);
    for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
      const m = parse(lines[i]);
      if (!m || !m.from) continue;
      const t = m.thread == null ? null : Number(m.thread);
      if (t === want) out.push(toChatMsg(m, this.dir));
    }
    if (out.length >= limit) break;
  }
  return out.reverse();
};

// 기록에 나온 토픽 목록 (메시지 수·마지막 시각)
ChatLogWatch.prototype.topics = function topics() {
  const map = new Map();
  for (const file of this.recentFiles(4)) {
    for (const line of readLines(file)) {
      const m = parse(line);
      if (!m) continue;
      const t = m.thread == null ? null : Number(m.thread);
      const cur = map.get(t) || { topic: t, count: 0, last: 0 };
      cur.count += 1;
      cur.last = Math.max(cur.last, Date.parse(m.time) || 0);
      map.set(t, cur);
    }
  }
  return [...map.values()];
};

// 기록 폴더 안의 그림만 data URL로 (CSP: img-src data:)
ChatLogWatch.prototype.fileData = function fileData(p) {
  if (!inside(this.dir, p) || !IMG_RE.test(String(p))) return null;
  try {
    if (fs.statSync(p).size > FILE_MAX) return null;
    const ext = path.extname(p).slice(1).toLowerCase();
    return 'data:' + MIME[ext] + ';base64,' + fs.readFileSync(p).toString('base64');
  } catch {
    return null;
  }
};

ChatLogWatch.prototype.isInside = function isInside(p) { return inside(this.dir, p); };
ChatLogWatch.toChatMsg = toChatMsg;

module.exports = { ChatLogWatch };

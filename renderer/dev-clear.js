/* A.I.Mon 새 기기 'clear' (오삼지 v37~, 장현님 11-29 키치 사이버펑크 2안)
 * 레이어 좌표 = dev-clear-coords.js (tools/gen-dev-clear.cjs가 assets/device/clear/coords.json에서 생성)
 * 조작 (장현님 5071): ◀ ▶ = 탭 바꾸기 / ✓ = 들어가기·실행 / 뒤로 = 나오기 / 주황 옆키 = 전원(짧게 최소화·길게 종료) / 빔프 전원 = 홀로그램
 * 켜고 끄는 순서는 오삼지 ON_OFF_TIMELINE (styles.css 19장) */
(function () {
  'use strict';
  const D = window.DEV_CLEAR;
  const base = document.getElementById('holoBase');
  if (!D || !base) return;
  const ASSET = '../assets/device/clear/';

  const box = document.createElement('div');
  box.className = 'dc';
  box.id = 'devClear';
  box.setAttribute('aria-hidden', 'false');

  const layer = (name, cls) => {
    const b = D.layers[name];
    if (!b) return null;
    const i = document.createElement('i');
    i.className = 'dc-l ' + (cls || '');
    i.dataset.l = name;
    Object.assign(i.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', backgroundImage: `url("${ASSET}${name}.png")` });
    box.appendChild(i);
    return i;
  };

  layer('body', 'dc-body');
  // 눌림 각인: Glow와 같은 자리·같은 모양의 어두운 시안 층을 하나 더 깐다 (곱하기 합성).
  // 캡이 밝게 켜져도 각인이 발광에 묻히지 않는다 (오사지 피드백 2). 색·마스크는 styles.css
  const emb = (role, glowName) => {
    const b = D.layers[glowName];
    if (!b) return;
    const i = document.createElement('i');
    i.className = 'dc-l dc-emb dc-emb-' + role;
    i.dataset.l = 'emb-' + role;
    Object.assign(i.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    box.appendChild(i);
  };
  const LABEL = { left: '이전 탭 / 이전', ok: '확인', right: '다음 탭 / 다음', back: '뒤로', power: '전원 (길게 누르면 종료)', beam: '홀로그램 켜기/끄기' };
  for (const [role, b] of Object.entries(D.buttons)) {
    layer(b.file, 'dc-cap dc-' + role);
    if (b.on) layer(b.on, 'dc-on dc-on-' + role);
    if (b.glow) { layer(b.glow, 'dc-glow dc-glow-' + role); emb(role, b.glow); }
  }
  layer('lens', 'dc-lens');
  if (D.lens.glow) layer(D.lens.glow, 'dc-lens-glow');

  // 누를 자리는 화면에서 최소 40px (기기는 0.56배로 그려짐). 뒤로 키가 49×14px라 잘 안 눌리던 것 (QA 1.0.22 #1)
  const SCALE = 0.56, MIN_HIT = Math.ceil(40 / SCALE);
  const grow = (h) => {
    const r = { ...h };
    if (r.w < MIN_HIT) { r.x -= (MIN_HIT - r.w) / 2; r.w = MIN_HIT; }
    if (r.h < MIN_HIT) { r.y -= (MIN_HIT - r.h) / 2; r.h = MIN_HIT; }
    return r;
  };
  for (const [role, b] of Object.entries(D.buttons)) {
    const hit = grow(b.hit);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dc-btn';
    btn.dataset.role = role;
    btn.title = LABEL[role] || role;
    btn.setAttribute('aria-label', LABEL[role] || role);
    Object.assign(btn.style, { left: hit.x + 'px', top: hit.y + 'px', width: hit.w + 'px', height: hit.h + 'px' });
    box.appendChild(btn);
  }
  base.appendChild(box);

  // 누르는 동안 그 버튼의 On 그림 + 캡 내려감
  const root = document.documentElement;
  const press = (role, on) => box.classList.toggle('down-' + role, on);
  // 키보드·AimonKeys로 눌러도 150ms 빛나게 (마우스는 누르는 동안 + 150ms)
  const flashT = {};
  window.AimonFlashKey = (role) => {
    if (!D.buttons[role]) return;
    press(role, true);
    clearTimeout(flashT[role]);
    flashT[role] = setTimeout(() => { if (!box.querySelector(`.dc-btn[data-role="${role}"]:active`)) press(role, false); }, 150);
  };
  box.querySelectorAll('.dc-btn').forEach((btn) => {
    const role = btn.dataset.role;
    let t = null;
    let held = false;
    btn.addEventListener('pointerdown', () => {
      press(role, true);
      held = false;
      if (role === 'power') t = setTimeout(() => { held = true; if (window.AimonPower) window.AimonPower.quit(); }, 1000);
    });
    const up = () => { press(role, false); clearTimeout(t); };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('click', () => {
      if (root.classList.contains('power-off')) return;
      if (window.Sfx) window.Sfx.play('click');
      const K = window.AimonKeys || {};
      if (role === 'left' && K.left) K.left();
      else if (role === 'right' && K.right) K.right();
      else if (role === 'ok' && K.ok) K.ok();
      else if (role === 'back' && K.back) K.back();
      else if (role === 'power') { if (!held && window.AimonPower) window.AimonPower.off(); held = false; }
      else if (role === 'beam' && window.AimonPower) {
        if (root.classList.contains('holo-off')) window.AimonPower.holoOn(); else window.AimonPower.holoOff();
      }
    });
  });

  // 렌즈 중심(627 기준)을 CSS로: 빔·선·화면이 이 높이에서 펼쳐진다
  root.style.setProperty('--dc-lens-x', D.lensCenter[0] + 'px');
  root.style.setProperty('--dc-lens-y', D.lensCenter[1] + 'px');
})();

/* 빈 곳 클릭 통과: 마우스가 실제로 누를 수 있는 것 위가 아니면 창이 클릭을 받지 않는다 (장현님 5135, QA 1.0.22 #5·#16)
 * - 기기: 본체 그림의 불투명한 부분과 버튼만 (외곽 바깥 투명 모서리는 통과)
 * - 홀로그램: 누를 수 있는 것(탭·칩·토픽·입력·보내기·목록 등) 위에서만. 터치(B)는 켜진 화면 전체 */
(function () {
  const bridge = window.botHouse || {};
  const dev = bridge.device;
  if (!dev || !dev.clickThrough) return;
  const root = document.documentElement;
  let through = null;
  const HIT = '.dc-btn, .holo-key, .hb-top, .hb-back, #settingsModal:not([hidden]), .popover:not([hidden]), '
    + '.holo-tab, .status-chip, .lcd-chip, .chat-topic, .chat-input, .chat-list, .mons-row, .emo, .menu-sheet:not([hidden]), .sheet:not([hidden]), button, input, summary, a';
  // 본체 그림 알파 (한 번만 읽음). 못 읽으면 기기 사각형 전체를 잡는다
  let alpha = null;
  const D = window.DEV_CLEAR;
  if (D) {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        alpha = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
      } catch (_) { alpha = null; }
    };
    img.src = '../assets/device/clear/body.png';
  }
  const onBody = (x, y) => {
    const box = document.getElementById('devClear');
    if (!box) return false;
    const r = box.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
    if (!alpha) return true;
    const px = Math.floor((x - r.left) / r.width * alpha.w), py = Math.floor((y - r.top) / r.height * alpha.h);
    return alpha.d[(py * alpha.w + px) * 4 + 3] > 24;
  };
  const solidAt = (x, y) => {
    const e = document.elementFromPoint(x, y);
    if (!e) return false;
    if (e.closest('.dc')) return !!e.closest('.dc-btn') || onBody(x, y);
    if (e.closest('.holo-base')) return true; // 옛 기기
    const holoOn = !root.classList.contains('holo-off') && !root.classList.contains('power-off');
    if (!holoOn || !e.closest('.screen')) return false;
    if (root.classList.contains('touch-mode')) return true;
    return !!e.closest(HIT);
  };
  const set = (on) => { if (on !== through) { through = on; dev.clickThrough(on); } };
  window.addEventListener('mousemove', (ev) => set(!solidAt(ev.clientX, ev.clientY)));
  window.addEventListener('mouseleave', () => set(false));
  window.AimonSolidAt = solidAt; // 시험용
})();

/* 조작 방식 (장현님 5140): A = 기기 버튼(기본), B = 홀로그램을 직접 눌러 조작. 설정 > 기기 > 조작 방식 */
(function () {
  const root = document.documentElement, KEY = 'aimon.controlMode';
  let mode = 'device';
  try { if (localStorage.getItem(KEY) === 'touch') mode = 'touch'; } catch (_) { /* 저장소 없으면 기본 */ }
  const apply = () => root.classList.toggle('touch-mode', mode === 'touch');
  apply();
  const set = (m, save) => {
    if (m !== 'touch' && m !== 'device') return;
    mode = m;
    apply();
    try { localStorage.setItem(KEY, mode); } catch (_) { /* 무시 */ }
    const br = window.botHouse; // settings.json에도 (QA 1.0.22 #12)
    if (save && br && br.saveSettings) br.saveSettings({ controlMode: mode }).catch(() => {});
  };
  window.AimonControl = {
    label: () => (mode === 'touch' ? 'B 터치' : 'A 기기 버튼'),
    set: (m) => set(m, false),
    toggle: () => set(mode === 'touch' ? 'device' : 'touch', true)
  };
})();

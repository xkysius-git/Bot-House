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
  const LABEL = { left: '이전 탭 / 이전', ok: '확인', right: '다음 탭 / 다음', back: '뒤로', power: '전원 (길게 누르면 종료)', beam: '홀로그램 켜기/끄기' };
  for (const [role, b] of Object.entries(D.buttons)) {
    layer(b.file, 'dc-cap dc-' + role);
    if (b.on) layer(b.on, 'dc-on dc-on-' + role);
    if (b.glow) layer(b.glow, 'dc-glow dc-glow-' + role);
  }
  layer('lens', 'dc-lens');
  if (D.lens.glow) layer(D.lens.glow, 'dc-lens-glow');

  for (const [role, b] of Object.entries(D.buttons)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dc-btn';
    btn.dataset.role = role;
    btn.title = LABEL[role] || role;
    btn.setAttribute('aria-label', LABEL[role] || role);
    Object.assign(btn.style, { left: b.hit.x + 'px', top: b.hit.y + 'px', width: b.hit.w + 'px', height: b.hit.h + 'px' });
    box.appendChild(btn);
  }
  base.appendChild(box);

  // 누르는 동안 그 버튼의 On 그림 + 캡 내려감
  const root = document.documentElement;
  const press = (role, on) => box.classList.toggle('down-' + role, on);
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

/* 빈 곳 클릭 통과: 마우스가 기기·보이는 홀로그램·열린 창 위가 아니면 창이 클릭을 받지 않는다 (장현님 5135) */
(function () {
  const bridge = window.botHouse || {};
  const dev = bridge.device;
  if (!dev || !dev.clickThrough) return;
  const root = document.documentElement;
  let through = null;
  const SOLID = '.dc, .holo-base, #settingsModal:not([hidden]), .popover:not([hidden]), .menu-sheet:not([hidden])';
  const solidAt = (x, y) => {
    const e = document.elementFromPoint(x, y);
    if (!e) return false;
    if (e.closest(SOLID)) return true;
    const holoOn = !root.classList.contains('holo-off') && !root.classList.contains('power-off');
    if (!holoOn) return false;
    const scr = document.querySelector('.screen');
    const r = scr && scr.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; // 화면은 pointer-events가 꺼져 있어 영역으로 판단
  };
  const set = (on) => { if (on !== through) { through = on; dev.clickThrough(on); } };
  window.addEventListener('mousemove', (ev) => set(!solidAt(ev.clientX, ev.clientY)));
  window.addEventListener('mouseleave', () => set(false));
})();

/* 조작 방식 (장현님 5140): A = 기기 버튼(기본), B = 홀로그램을 직접 눌러 조작. 설정 > 기기 > 조작 방식 */
(function () {
  const root = document.documentElement, KEY = 'aimon.controlMode';
  let mode = 'device';
  try { if (localStorage.getItem(KEY) === 'touch') mode = 'touch'; } catch (_) { /* 저장소 없으면 기본 */ }
  const apply = () => root.classList.toggle('touch-mode', mode === 'touch');
  apply();
  window.AimonControl = {
    label: () => (mode === 'touch' ? 'B 터치' : 'A 기기 버튼'),
    toggle: () => { mode = mode === 'touch' ? 'device' : 'touch'; apply(); try { localStorage.setItem(KEY, mode); } catch (_) { /* 무시 */ } }
  };
})();

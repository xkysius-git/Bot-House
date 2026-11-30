/* 홀로그램 층 적용 (설정: holo-layers.config.js). 변수는 styles.css 24) */
(function () {
  'use strict';
  const root = document.documentElement;
  const lcd = document.getElementById('lcdScreen');
  if (!lcd) return;
  let cfg = window.AIMON_HOLO_LAYERS || {};
  try {
    const o = JSON.parse(localStorage.getItem('aimon.holoLayers') || 'null');
    if (o && typeof o === 'object') cfg = Object.assign({}, cfg, o);
  } catch (_) { /* 잘못된 JSON이면 기본값 */ }
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const set = (k, v) => root.style.setProperty(k, String(v));
  set('--hl-panel-a', Math.min(0.05, num(cfg.panelAlpha, 0.04)));
  set('--hl-scene-op', num((cfg.scene || {}).opacity, 0.72));
  set('--hl-text-op', num((cfg.text || {}).opacity, 1));
  set('--hl-text-z', num((cfg.text || {}).z, 50));
  set('--hl-fx-op', num((cfg.fx || {}).opacity, 0.6));
  const beam = cfg.beam || {};
  set('--hl-beam-a', num(beam.coreAlpha, 0.55));
  set('--hl-beam-op', num(beam.opacity, 1));
  set('--hl-beam-tex', num(beam.texture, 0.6));

  const slots = (cfg.slots || []).filter((s) => s && s.src && (cfg.showPlaceholders !== false || !s.placeholder));
  const els = slots.map((s) => {
    const i = document.createElement('i');
    i.className = 'hl-slot';
    i.dataset.slot = s.id || '';
    i.setAttribute('aria-hidden', 'true');
    const st = i.style;
    st.setProperty('--src', `url("${String(s.src).replace(/"/g, '')}")`);
    st.setProperty('--x', num(s.x, 0) + '%'); st.setProperty('--y', num(s.y, 0) + '%');
    st.setProperty('--w', num(s.w, 100) + '%'); st.setProperty('--h', num(s.h, 100) + '%');
    st.setProperty('--op', num(s.opacity, 1)); st.setProperty('--z', Math.round(num(s.z, 0)));
    st.setProperty('--dx', num(s.dx, 0) + 'px'); st.setProperty('--dy', num(s.dy, 0) + 'px');
    st.setProperty('--depth', num(s.depth, 0));
    lcd.appendChild(i);
    return { el: i, tabs: Array.isArray(s.tabs) && s.tabs.length ? s.tabs : ['*'] };
  });

  // 탭에 맞는 슬롯만 보이기
  const tabs = [...document.querySelectorAll('#holoTabs .holo-tab')];
  const paint = () => {
    const on = tabs.find((t) => t.classList.contains('on'));
    const tab = on ? on.dataset.tab : '';
    els.forEach((s) => { s.el.hidden = !(s.tabs.includes('*') || s.tabs.includes(tab)); });
  };
  paint();
  tabs.forEach((t) => new MutationObserver(paint).observe(t, { attributes: true, attributeFilter: ['class'] }));

  // 시차: 창 안 마우스 위치 → -1~1
  let raf = 0;
  window.addEventListener('mousemove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      set('--hl-px', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      set('--hl-py', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
    });
  });
  window.AimonHoloLayers = { config: () => cfg, slots: () => slots.map((s) => s.id) };
})();

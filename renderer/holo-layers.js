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

  const blend = cfg.blend || {};
  const mode = blend.mode === 'screen' ? 'screen' : 'normal';
  const boost = Math.max(0, num(blend.boost, 1));
  set('--hl-blend', mode);

  const slots = (cfg.slots || []).filter((s) => s && s.src && (cfg.showPlaceholders !== false || !s.placeholder));
  const els = slots.map((s) => {
    const i = document.createElement('i');
    i.className = 'hl-slot hl';
    i.dataset.slot = s.id || '';
    if (s.anim) i.dataset.anim = String(s.anim);
    i.setAttribute('aria-hidden', 'true');
    const st = i.style;
    st.setProperty('--src', `url("${String(s.src).replace(/"/g, '')}")`);
    const pct = (v) => num(v, 0) + '%';
    if (Array.isArray(s.fitFeet)) {
      // 가로 100%, 세로 그림 비율 유지, 발 줄(도트 y / 캔버스 높이)을 부모 높이의 fitFeet[2] 자리에 맞춤
      const [fy, fh, at] = s.fitFeet.map(Number);
      i.classList.add('hl-fit');
      st.setProperty('--x', '0%'); st.setProperty('--w', '100%');
      st.setProperty('--y', (num(at, 0.85) * 100) + '%');
      st.setProperty('--ar', String(s.aspect || '234 / 150'));
      st.setProperty('--lift', (-(num(fy, 128) / num(fh, 150)) * 100) + '%');
    } else {
      if (typeof s.right === 'number') { st.setProperty('--x', 'auto'); st.setProperty('--r', pct(s.right)); } else st.setProperty('--x', pct(s.x));
      if (typeof s.bottom === 'number') { st.setProperty('--y', 'auto'); st.setProperty('--b', pct(s.bottom)); } else st.setProperty('--y', pct(s.y));
      st.setProperty('--w', typeof s.dw === 'number' ? `calc(${s.dw} * var(--d, 2px))` : num(s.w, 100) + '%');
      st.setProperty('--h', typeof s.dh === 'number' ? `calc(${s.dh} * var(--d, 2px))` : num(s.h, 100) + '%');
    }
    // 층마다 합성 덮어쓰기 가능 (blend: 'screen' = 규격서 어두운 바탕 값 그대로, boost 안 씀)
    const own = s.blend === 'screen' || s.blend === 'normal' ? s.blend : mode;
    if (own !== mode) st.setProperty('--hl-blend', own);
    st.setProperty('--op', Math.min(1, num(s.opacity, 1) * (own === 'screen' ? 1 : boost))); st.setProperty('--z', Math.round(num(s.z, 0)));
    st.setProperty('--dx', num(s.dx, 0) + 'px'); st.setProperty('--dy', num(s.dy, 0) + 'px');
    st.setProperty('--depth', num(s.depth, 0));
    const parent = (s.parent && document.querySelector(s.parent)) || lcd;
    parent.appendChild(i);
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

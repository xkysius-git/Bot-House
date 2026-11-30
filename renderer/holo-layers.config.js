/* A.I.Mon 홀로그램 층 설정 — 디자이너(오삼지) 값은 여기에만 넣는다 (장현님 11-30)
 * 글자만 폰트로 그리고, 나머지는 PNG 그림 층을 겹쳐 2.5D로 만든다.
 * 그림 슬롯 (slots):
 *   id      이름
 *   src     PNG 경로 (renderer 기준, 예: '../assets/holo/layers/bg.png'). 1도트 = 정수배로 그린 원본
 *   tabs    보일 탭: ['*'] 전부 / 'room' 'characters' 'chat' 'settings'
 *   x y w h 화면(홀로그램 영역) 대비 % — 탭 바 포함 전체 화면 기준
 *   opacity 0~1   z 겹침 순서 (글자 층 text.z보다 작으면 글자 아래)
 *   dx dy   고정으로 비껴 놓기(px)   depth  시차: 마우스 따라 최대 depth px 움직임 (0 = 고정)
 * placeholder: true 인 슬롯은 자리 표시용 임시 그림 (진짜 그림이 오면 src만 바꾸고 지운다)
 * 앱에서 시험: localStorage 'aimon.holoLayers' 에 이 형식 JSON을 넣으면 위에 덮어씀
 */
window.AIMON_HOLO_LAYERS = {
  panelAlpha: 0.04,                      // 패널 바탕 알파 (0.05 이하)
  scene: { opacity: 0.72 },              // 앱이 그리는 장면·캐릭터 캔버스 (그림 슬롯으로 바뀌기 전 임시)
  text: { opacity: 1, z: 50 },           // 글자 층
  fx: { opacity: 0.6 },                  // 주사선·글리치 층
  beam: { coreAlpha: 0.55, opacity: 1, texture: 0.6 },
  showPlaceholders: true,
  slots: [
    { id: 'bg',          src: '../assets/holo/layers/placeholder-bg.png',     tabs: ['*'],             x: 0,  y: 0,  w: 100, h: 100, opacity: 0.35, z: 0,  dx: 0, dy: 0, depth: 0, placeholder: true },
    { id: 'scene-floor', src: '../assets/holo/layers/placeholder-floor.png',  tabs: ['room'],          x: 4,  y: 64, w: 92,  h: 30,  opacity: 0.6,  z: 10, dx: 0, dy: 0, depth: 2, placeholder: true },
    { id: 'scene-char',  src: '../assets/holo/layers/placeholder-char.png',   tabs: ['room', 'characters'], x: 40, y: 30, w: 20, h: 27, opacity: 0.9, z: 20, dx: 0, dy: 0, depth: 4, placeholder: true },
    { id: 'ui-frame',    src: '../assets/holo/layers/placeholder-frame.png',  tabs: ['*'],             x: 0,  y: 0,  w: 100, h: 100, opacity: 0.8,  z: 40, dx: 6, dy: -5, depth: 6, placeholder: true }
  ]
};

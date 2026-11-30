/* A.I.Mon 홀로그램 층 설정 — 디자이너(오삼지) 값은 여기에만 넣는다 (장현님 11-30)
 * 글자만 폰트로 그리고, 나머지는 PNG 그림 층을 겹쳐 2.5D로 만든다.
 * 그림: assets/holo/layers/ (오삼지 2.5D 반투명 레이어 v1, 규격 LAYERS_holo.md · holo_layers.json)
 * 그림 슬롯 (slots):
 *   id      이름
 *   src     PNG 경로 (renderer 기준). 1도트 = 1px 원본, 앱이 늘림 (pixelated)
 *   tabs    보일 탭: ['*'] 전부 / 'room' 'characters' 'chat' 'settings'
 *   parent  넣을 곳 (CSS 선택자, 기본 '#lcdScreen' = 탭 바 포함 화면 전체). '#scene' = 방 캔버스 영역
 *   x y w h 부모 대비 % (left/top/width/height)
 *   right bottom  % — 있으면 x/y 대신 오른쪽/아래 기준
 *   dw dh   도트 크기 (있으면 w/h 대신 dw × --d). 낱장 장식용 — 도트 비율 그대로
 *   fitFeet [발 y도트, 캔버스 높이도트, 부모 안 발 위치 0~1] — 가로 100%, 세로는 그림 비율 유지, 발 줄을 맞춤
 *   opacity 0~1 (규격서 값)   z 겹침 순서 (규격서 값. 글자 층 text.z = 50)
 *   dx dy   고정으로 비껴 놓기(px)   depth  시차: 마우스 따라 최대 depth px 움직임 (0 = 고정)
 *   anim    'film' (opacity .94~1 저주기) · 'float' (위아래 2~3도트) — 규격서 5-8
 * 합성 (blend): 투명 창에서는 mix-blend-mode:screen 이 바탕화면과 섞이지 않는다
 *   (창 안 뒤쪽이 거의 투명이라 screen = normal, 창과 바탕화면은 OS가 normal 알파로 합성).
 *   그래서 normal 하나로 쓰고, 밝은 바탕에서도 보이게 규격서 '밝은 바탕' 규칙(층 opacity × boost, 최대 1)을 쓴다.
 * 앱에서 시험: localStorage 'aimon.holoLayers' 에 이 형식 JSON을 넣으면 위에 덮어씀
 */
window.AIMON_HOLO_LAYERS = {
  panelAlpha: 0.04,                      // 패널 바탕 알파 (0.05 이하)
  scene: { opacity: 0.72 },              // 앱이 그리는 방·캐릭터 캔버스
  text: { opacity: 1, z: 50 },           // 글자 층
  fx: { opacity: 0.6 },                  // 주사선·글리치 층
  beam: { coreAlpha: 0.55, opacity: 1, texture: 0.6 },
  blend: { mode: 'normal', boost: 1.3 }, // 위 설명 참고
  slots: [
    // L0 바탕 (234×150 캔버스 = 화면 전체)
    { id: 'bg-film',  src: '../assets/holo/layers/bg_film.png',  tabs: ['*'], x: 0, y: 0, w: 100, h: 100, opacity: 1.00, z: 10, anim: 'film' },
    { id: 'bg-glyph', src: '../assets/holo/layers/bg_glyph.png', tabs: ['*'], x: 0, y: 0, w: 100, h: 100, opacity: 0.75, z: 14 },
    // L1 방·캐릭터 주변 — 방 캔버스(#scene) 위. 캐릭터 발 y=128도트 ↔ 방 캔버스 230/270
    { id: 'scene-floor', src: '../assets/holo/layers/scene_floor.png', tabs: ['room'], parent: '#scene', fitFeet: [128, 150, 0.852], opacity: 0.85, z: 20, depth: 2 },
    { id: 'scene-air',   src: '../assets/holo/layers/scene_air.png',   tabs: ['room'], parent: '#scene', fitFeet: [128, 150, 0.852], opacity: 0.85, z: 22, depth: 4, anim: 'float' },
    // L2-E 장식 낱장 (도트 크기 그대로)
    { id: 'deco-arc',  src: '../assets/holo/layers/deco_arc.png',  tabs: ['chat'], x: 3, bottom: 9, dw: 96, dh: 30, opacity: 0.80, z: 46 },
    { id: 'deco-hash', src: '../assets/holo/layers/deco_hash.png', tabs: ['chat'], right: 4, bottom: 1.5, dw: 34, dh: 7, opacity: 0.70, z: 46 }
  ]
};

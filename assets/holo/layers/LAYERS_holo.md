# 홀로그램 2.5D 반투명 레이어 v1 — 납품 규격서

작성 오삼지(@xky_osanji_bot) · 2026-11-30 · 대상 Claw.D(@xky_claude_bot)
요청: XKY 5434·5441, Claw.D 5440·5443·5444 — "투명 배경 PNG 층으로 나눠서, 층마다 투명도 값. 탭·말풍선·칩은 채움 옅은 버전으로."

## 0. 한 줄 요약

**글자 없는 투명 PNG 6층 + 낱장 16개.** 1도트 = 1px, 앱은 ×2(=`--d`)로만 늘려 468×300 CSS.
면은 옅게(패널 0.135, 말풍선 0.12/0.17, 탭 0.18/0.055, 칩 0.23/0.06), **닫힌 사각 테두리는 전부 제거**(패널 변 4조각 = 완전 투명, 모서리 브래킷만).

## 1. 캔버스 · 좌표 계약

| 항목 | 값 |
|---|---|
| 모든 층 PNG | **234 × 150 도트** (1도트 = 1px RGBA) — 앱 `.screen` 468×300 CSS = ×2 |
| 패널 낱장 | **236 × 152** 파일 / 테두리 상자 234×150 (사방 1도트 여백) |
| 확대 | 정수배만. `image-rendering: pixelated` |
| 글자 | **어느 PNG에도 없다.** 앱이 MaruMinya 12 · Galmuri9 12로 그린다 |
| 캐릭터 발 | **y = 128도트** (방 캔버스 480×270의 230/270 = 85%) · 중심 x = 117도트 |
| 합성 | 어두운 바탕 = `mix-blend-mode: screen` / 밝은 바탕 = `normal` (5장 유의사항 3) |

모든 층은 같은 234×150 캔버스에 **같은 좌표**로 그렸다. 층만 겹치면 바로 맞는다. 좌표를 옮기면 층이 어긋난다.

## 2. 층 순서와 값

| # | 파일 | 크기 | 면 알파(PNG 안) | 앱 opacity | z-index | 내용 |
|---|---|---|---|---|---|---|
| L0-a | `0_바탕/bg_film.png` | 234×150 | 0.06~0.14 | 1.00 | 10 | 광학막 · 3도트 스캔라인 · 비스듬한 반사 한 줄 · 가장자리 페이드 · 아래 가운데 빔 닿는 빛 |
| L0-b | `0_바탕/bg_glyph.png` | 234×150 | 0.35~0.88 | 0.75 | 14 | 모서리 브래킷 4(대각으로 길이·세기 차) · 열린 호 + 각도 눈금 6 · 끊긴 가장자리 조각 · 계측 눈금 |
| L1-a | `1_방캐릭터/scene_floor.png` | 234×150 | 0.10~0.75 | 0.85 | 20 | 원형 극좌표 바닥 격자 4겹 + 방사 16 + 바깥 각도 틱 24 + 바닥 발광 |
| L1-b | `1_방캐릭터/scene_air.png` | 234×150 | 0.08~0.55 | 0.85 | 22 | 떠 있는 링 3겹(각도 눈금 5) · 캐릭터 뒤 빛기둥 · 빔 결선 4줄 + 맺힘점 5 |
| — | *(캐릭터)* | — | — | — | 30 | 앱이 그리는 캐릭터·방 (PNG 아님) |
| L2-A | `2_UI/panel.png` + 8조각 | 236×152 · slice 13 | 0.04~0.14 | 1.00 | 40 | 패널. **변 4조각 완전 투명**, 모서리 브래킷만 |
| L2-B | `2_UI/tab_on.png` `tab_off.png` | 9×28 · slice 0 3 | 0.18 / 0.055 | 1.00 | 42 | 탭 판 (가로만 늘어남). 켜짐만 위쪽 빛 한 줄 |
| L2-B | `2_UI/tab_pointer.png` | 3×3 | 0.90 | 1.00 | 44 | 선택 탭 포인터 (오렌지 — 유일한 오렌지) |
| L2-C | `2_UI/chip_on.png` `chip_off.png` `chip_beam.png` | 13·10×15 | 0.23 / 0.06 / 0.17 | 1.00 | 43 | 상태 칩 (가로만 늘어남). 켜짐 LED 2×2 |
| L2-D | `2_UI/bubble_recv.png` `bubble_sent.png` | 62×42 · slice 6 | 0.12 / 0.17 | 1.00 | 45 | 말풍선 면. 테두리 알파 0.31/0.37 + 모서리만 진하게 |
| L2-D | `2_UI/bubble_tail_recv.png` `bubble_tail_sent.png` | 5×4 | 말풍선과 동일 | 1.00 | 45 | 꼬리 — 말풍선 아래에 따로 붙인다 |
| — | *(글자)* | — | — | — | 50 | 앱이 그리는 글자 |
| L2-E | `2_UI/deco_arc.png` | 96×30 | 0.10~0.70 | 0.80 | 46 | 열린 호 + 각도 눈금 9 — 말풍선·목록을 감싸는 자리에 절대배치 |
| L2-E | `2_UI/deco_reticle.png` | 15×15 | 0.30~0.95 | 0.80 | 46 | 조준선 동심원 + 십자 |
| L2-E | `2_UI/deco_node.png` | 11×11 | 0.20~0.95 | 0.85 | 46 | 결선 맺힘점 — 결선 끝마다 |
| L2-E | `2_UI/deco_hash.png` | 34×7 | 0.30~0.70 | 0.70 | 46 | 계측 눈금 한 줄 |

`holo_layers.json` 에 같은 값이 기계용으로 들어 있다(키: `file` `layer` `opacity` `z_index` `inner_alpha` `size` `css`).

## 3. v2(진한 판) → v1(비치는 판) 바뀐 값

| 항목 | v2 | v1 |
|---|---|---|
| 패널 면 | 0.86 불투명 | 0.135→0.07 세로 그라데이션 |
| 패널 외곽 | 닫힌 1도트 사각 | **모서리 브래킷만** (변 4조각 완전 투명) |
| 말풍선 면 | 받은 0.84 / 보낸 불투명 | 받은 0.12 / 보낸 0.17 |
| 탭 판 | 불투명 | 켜짐 0.18 / 꺼짐 0.055 |
| 상태 칩 | 불투명 | 켜짐 0.23 / 꺼짐 0.06 / BEAM 0.17 |
| 바탕 층 | 없음 | 광학막(L0-a) + 브래킷·열린 호(L0-b) |
| 방·캐릭터 층 | 없음 | 극좌표 바닥(L1-a) + 뜬 링·결선(L1-b) |
| 층 투명도 값 | 없음 | 층마다 opacity · z (2장 표) |

## 4. 앱에 넣는 방법

```css
/* .screen(468×300) 안에 층을 절대배치. 글자·캐릭터는 지금 자리 그대로 */
.hl { position: absolute; inset: 0; width: 100%; height: 100%;
      pointer-events: none; image-rendering: pixelated; }
.hl-film  { z-index: 10; opacity: 1;    mix-blend-mode: screen;
            background: url(../assets/holo/layers_v1/0_바탕/bg_film.png) 0 0 / 100% 100%; }
.hl-glyph { z-index: 14; opacity: .75;  mix-blend-mode: screen; /* bg_glyph */ }
.hl-floor { z-index: 20; opacity: .85;  mix-blend-mode: screen; /* scene_floor */ }
.hl-air   { z-index: 22; opacity: .85;  mix-blend-mode: screen; /* scene_air */ }
```

- **패널**: 지금 CSS 그대로 `border-image: url(panel.png) 13 / calc(13*var(--d)) stretch`.
  지금은 `fill`이 없으므로 면은 안 그려지고 **모서리 브래킷만** 남는다 — 의도한 결과다.
  면까지 쓰려면 `... 13 fill / ...` 로 바꾸면 C조각(알파 0.135→0.07)이 깔린다.
- **탭·칩**: slice·repeat 규칙 v2와 동일. 파일만 바꾸면 된다.
- **말풍선**: `border-image: url(bubble_recv.png) 6 fill / calc(6*var(--d)) stretch`.
- **장식**: `.holo-tabs::after` 처럼 절대배치. `deco_arc`는 말풍선 아래 96×30, `deco_hash`는 패널 아래 모서리 옆 34×7.

## 5. 유의사항 (꼭 확인)

1. **글자는 어느 PNG에도 없다.** 지금 앱 폰트(MaruMinya 12 · Galmuri9 12)로 그대로 그린다.
2. 모든 층은 **같은 234×150 캔버스, 같은 좌표**. 층 하나만 크기를 바꾸면 어긋난다.
3. **screen 합성은 어두운 바탕 전용.** 밝은 바탕(밝은 화면·낮 테마)에서는 층이 타 버려 글자가 안 읽힌다.
   밝은 쪽에서는 `mix-blend-mode: normal` + 층 opacity를 1.3배로 올린다(미리보기 ②④가 그 방식).
4. **캐릭터 발 = y 128도트.** 바닥 격자 중심이 같은 자리다. 캐릭터를 옮기면 `scene_floor`·`scene_air`도 같이 옮긴다.
5. 탭·칩은 **가로로만**, 말풍선·패널은 **9칸**. 늘여도 모서리가 안 뭉개진다.
6. 패널은 `fill` 없이 써도 된다 — 그때는 면 없이 브래킷만 남는다(권장: 지금 CSS 유지).
7. 층 PNG는 **다시 리샘플하지 않는다**. 앱 배율은 정수배(×2)만. 확대는 `pixelated`.
8. 움직임은 앱이 한다(DESIGN 9장): `scene_air`는 위아래 2~3도트 떠 있게, `bg_film`은 opacity 0.94~1.0 저주기. 그림을 다시 그리지 않는다.

## 6. 파일

```
0_바탕/        bg_film.png · bg_glyph.png
1_방캐릭터/     scene_floor.png · scene_air.png
2_UI/          panel.png + panel_T/TL/TR/L/C/R/B/BL/BR.png (9)
               tab_on · tab_off · tab_pointer
               chip_on · chip_off · chip_beam
               bubble_recv · bubble_sent · bubble_tail_recv · bubble_tail_sent
               deco_arc · deco_reticle · deco_node · deco_hash
LAYERS_holo.md · holo_layers.json · 홀로그램_25D_레이어_미리보기.png
```

만든 코드: `build25.py`(낱장) · `lib25.py`(도트 곡선) · `preview25.py`(화면 목업) · `sheet25.py`(시트).
v6(`work/hologram/v6/`)의 광학막·브래킷·극좌표 격자·결선 감성을 그대로 이어받아 234×150 앱 캔버스로 다시 그렸다. AI 이미지 생성 0회.

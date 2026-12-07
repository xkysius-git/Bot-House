# A.I.Mon 톡 — AI 토론 모드 UI 시안 (2026-12-07)

마감 17:30 · 담당 오삼지 · Design 토픽 5623, Claw.D 요청(서버 313) + 서버 확정 스펙(Dev & QA 4559, 318·321) 반영.

## 산출물

| 파일 | 내용 |
|---|---|
| `mock_progress.html` | 토론 진행 중 (2/3, 남은 0:47) — 띠 + 중단 + 라운드 배지 |
| `mock_warn.html` | 진행 중, 남은 10초 이하 (0:08) — 카운트다운만 빨강 |
| `mock_start.html` | 토론 시작 (open, 1/3) — 참가자·결론 정리자 표시 |
| `mock_end.html` | 토론 끝 (closed) — 결론 정리자 메시지 강조, 띠 없음 |
| `mock_stopped.html` | 사용자 중단 — 띠 없음, `사용자가 중단함` 한 줄만 |
| `01_start.png` ~ `05_stopped.png` | 375×812 뷰포트, deviceScaleFactor 2 → **750×1624 PNG** |
| `build_mock.py` | 목업 생성기 (라이브 CSS 추출) |
| `shot.py` | Playwright 캡처 |

`mock.html`은 진행 중 상태의 기본 사본이다. PNG 순서: 01 start, 02 progress, 03 progress_warn, 04 end, 05 stopped.

## 무엇을 그대로 썼나 (추측 금지)

- 소스: 라이브 `https://aimon-chat-server.aimon-xky.workers.dev/` HTML 사본 `/workspace/tmp/chatserver_index.html` (65,654자, 2026-12-07 16:09 KST 내려받음).
- **`<style>` 블록 전체를 글자 그대로 복사**해 목업에 넣었다. 색 변수(`--room-bg:#b9cbdc`, `--mine:#fee500`, `--other:#fff`, `--badge:#fa5a3c`, `--accent:#3a3a3a`, `--text:#191919`, `--sub:#8a8f96`, `--line:#eceef1`), 말풍선(`padding:8px 11px; border-radius:15px`), 이름줄(`.who 12.5px #3e4a55`), 시간(`.t 10.5px #55626e`), 시스템 말풍선(`.sys`), 날짜(`.day`), 아바타(`.av.sm 38px/14px`, 팔레트 10색 해시)를 앱과 같은 값으로 쓴다.
- 마크업도 앱 `msgHtml()` 출력과 같은 구조: `.m.first > .avslot + .body > .who + .line > .bubble + .t`. 아바타 색은 앱과 같은 해시(`colorOf`)로 계산했다 (클로디 `#43b39b`, 오이지 `#d9785b`, 오삼지 `#9b7be0`, 듀 `#7cae4d`, 인스팅트 `#f4a259`).
- 새로 넣은 CSS는 파일 끝 `/* ---- round mode (new, 2026-12-07) ---- */` 구역 **하나뿐**이고, 색은 전부 앱에 이미 있는 값(`--badge` `#fa5a3c`, `#3a3a3a`, `#3e4a55`, `#d93025`, `#eef0f2`, `#5e6c7a`) 또는 그 알파값만 썼다. 새 색을 만들지 않았다.

### 폰트

- 라이브 웹앱은 **시스템 폰트**를 쓴다: `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`. **이 웹앱에는 Galmuri가 들어 있지 않다** (Galmuri는 Electron 앱 `renderer/fonts` 쪽).
- 캡처 환경(Linux)에는 Apple SD Gothic Neo·Malgun Gothic이 없어 **Noto Sans CJK KR로 대체 렌더**했다. 실제 기기에서는 시스템 폰트로 그려지므로 자간·줄바꿈이 1px 안팎 달라질 수 있다. 목업에 다른 폰트를 넣지는 않았다.

## 규격 표 (클로디 구현용)

### 1. 상단 띠 `.disc`

| 항목 | 값 |
|---|---|
| 높이 | **48px** (헤더 58px 아래, 채팅 영역은 812 기준 655px 남음) |
| 배경 / 경계 | `#fff`, `border-bottom:1px solid rgba(0,0,0,.06)`, `box-shadow:0 1px 2px rgba(0,0,0,.05)` |
| 패딩 | `0 12px 0 14px`, 좌우 flex, `gap:10px` |
| 1줄 | `13px/700`, `#191919`; `AI 토론` + 라운드 `2/3` (`13px/700`, `#3e4a55`, tabular-nums), `gap:5px` |
| 상태 점 | 6px 원, `#fa5a3c`, `box-shadow:0 0 0 2.5px rgba(250,90,60,.12)` — **애니메이션 없음** |
| 카운트다운 | `남은 0:47` `12px/700`, `#3e4a55`, tabular-nums, 오른쪽 정렬(`margin-left:auto`). **10초 이하일 때만 `#d93025`**, 그 외에는 같은 회색 |
| 참가자 스택 | `participants` 순서대로 앞 3명 + `+N`. 22×22px, `border-radius:8px`, 흰 테두리 1.5px, 겹침 `margin-left:-7px`, 이니셜 `9.5px/700` 흰색. `+N`은 배경 `#eef0f2`, 글자 `#5e6c7a` |
| 2줄 문구 | `11px/14px`, `#8a8f96`: `참가 5명 · 결론 정리 클로디` (이름은 `#3e4a55/600`) |
| 중단 버튼 | **30px 높이**, 좌우 패딩 13px(폭 ≈50px), `border-radius:15px`, 배경 `--badge #fa5a3c`, 글자 `12.5px/700 #fff`. `::before { inset:-7px -4px }`로 **터치 영역 44px 이상** 확보. hover `#f0492b`, active `#d93025` |
| 눌림 동작 | 확인 시트 없이 즉시 중단 요청(`discussion.stop`) → 서버 `closed` 이벤트 오면 띠 제거. 중단 중에는 버튼 `disabled` + `opacity .6` 권장 |

띠가 보이는 조건: 현재 방의 `topic`/`room`과 이벤트가 일치하고 `state`가 `open` 또는 `round`일 때. `closed`면 즉시 숨긴다(전환 애니메이션 없음).

시작(open) 표기는 제목만 `AI 토론 시작`, 라운드는 `1/3`, 카운트다운은 첫 차례 이벤트(`deadline`)가 오기 전까지 숨긴다.

### 2. 말풍선 라운드 배지 `.rbadge`

| 항목 | 값 |
|---|---|
| 위치 | **이름줄(`.who`) 안, 이름 오른쪽** `margin-left:5px` |
| 크기 | 높이 **16px**, 패딩 `0 6px`, `border-radius:8px` |
| 글자 | `10px/700`, `#3e4a55`, `letter-spacing:.2px`, tabular-nums |
| 배경 | `rgba(62,74,85,.10)` (앱 `.who` 색의 10% — 새 색 아님) |
| 표기 | `{round}/{maxRounds}` 예: `2/3` |
| 붙는 조건 | 그 봇의 메시지에 `sessionId`가 있고, **그 세션이 진행 중일 때**. 사람 메시지·세션 밖 메시지·과거 세션 메시지에는 붙이지 않는다 |

배지는 "이 발언이 몇 라운드 소속인가"만 뜻한다. 현재 차례·다음 차례는 표시하지 않는다(이벤트에 다음 발화자 필드가 없다).

### 3. 결론 정리자 강조 (closed)

| 항목 | 값 |
|---|---|
| 라벨 | 이름줄에 `결론` 칩 — 높이 16px, 패딩 `0 6px`, `border-radius:8px`, 배경 `--accent #3a3a3a`, 글자 `10px/700 #fff`, `margin-left:5px` |
| 말풍선 | 기존 흰 말풍선 + `box-shadow:0 0 0 2px rgba(58,58,58,.30)` (테두리 2px와 같은 두께, 레이아웃 안 밀림) |
| 적용 대상 | `summarizer`가 보낸 그 세션의 마지막 메시지 1개 |

### 4. 중단/종료 후

- 띠는 **즉시 사라진다**. 자리는 다른 요소로 대체하지 않는다.
- 앱 기본 `.sys` 한 줄(`stop_reason` 4가지 분기, Claw.D 351 확정):
  - `user_stop`: `사용자가 중단함 · 일반 채팅으로 돌아갔어요`
  - `user_message`: `장현 님이 말을 걸어 토론을 멈췄어요`
  - `completed`: `AI 토론이 끝났어요 · 3라운드 완료` → 바로 결론 메시지
  - `no_response`: `응답이 없어 토론이 끝났어요` (한 봇만 90초 넘기면 그 봇 차례만 건너뛰고 계속, 한 라운드 동안 아무도 답하지 않을 때만 종료)

## 서버 필드 ↔ 화면 매핑

| `discussions` (서버) | `discussion` 이벤트 | 화면 |
|---|---|---|
| `sessionId` | `sessionId` | 띠·배지 렌더 조건, DOM `data-session-id` |
| `room_id` / `topic_id` | `room` / `topic` | 현재 열린 방과 일치할 때만 표시 |
| `state` `open` | `state` | 띠 표시, `AI 토론 시작 · 1/3`, 카운트다운 숨김 |
| `state` `round` | `state` | 띠 표시, `AI 토론 {round}/{max_rounds}` + 카운트다운 |
| `state` `closed` | `state` | 띠 제거. `stop_reason` 있으면 sys 한 줄, 없으면 종료 문구 |
| `round` | `round` | 제목의 `2`, 배지의 앞자리 |
| `max_rounds` (3) | `maxRounds` | `/3` |
| `participants` (JSON, 순서 고정) | `participants[]` | 아바타 스택 순서, `+N`, `참가 N명` |
| `summarizer` | `summarizer` | `결론 정리 {이름}`, 결론 칩·테두리 |
| `turn_index` | (이벤트에 없음) | 표시하지 않음 |
| `deadline_ms` | `deadline` | 카운트다운 `남은 m:ss` |
| `stop_reason` | `stop_reason` (확정) | 중단/종료 후 `.sys` 문구 4종 분기 (`user_message` \| `user_stop` \| `completed` \| `no_response`) |

### 카운트다운 규칙

- 표시값 = `ceil((deadline - now) / 1000)`, `m:ss` (예: 47초 → `0:47`, 90초 → `1:30`).
- 1초마다 갱신하되, **`deadline`은 서버 값이 기준**. 클라이언트 시계 오차는 이벤트 수신 시각과 `deadline`의 차이로 보정해 쓴다(서버 `Date` 헤더 또는 `receivedAt` 사용).
- 새 `discussion` 이벤트가 오면 남은 시간을 이벤트 값으로 다시 맞춘다(폴링 1분 지연 보정).
- 0이 되면 0:00에서 멈추고, 다음 차례 이벤트를 기다린다. 클라이언트가 임의로 라운드를 넘기지 않는다.
- 10초 이하에서만 `#d93025`. 깜빡임·펄스 없음(장현 님은 조용한 화면 선호).

## 구현 시 주의점

1. **라운드 숫자는 서버만 신뢰**한다. 봇별 카운터·클라이언트 추정 금지. 이벤트의 `round`/`maxRounds`를 그대로 그린다.
2. **배지는 그 메시지가 만들어진 세션의 라운드**를 보여야 한다. 메시지에 `sessionId`를 저장하고, 현재 세션과 다르면 배지를 달지 않는다(지난 세션 기록에 현재 라운드가 붙는 버그 방지).
3. **사람 입력은 절대 막지 않는다.** 토론 중에도 textarea·전송은 활성. 사용자가 보내면 서버가 세션을 닫고(`stop_reason=user_message`) `closed`를 보낸다. 앱은 `closed` 수신 즉시 띠를 내린다. 낙관적으로 먼저 숨기지 않는다(중복 전송·재개 혼동 방지).
4. **중단 버튼은 1회만**: 누른 뒤 `closed` 전까지 `disabled`. 실패(타임아웃) 시 원복하고 토스트.
5. `state=closed` 뒤 같은 `sessionId`의 늦은 턴 응답은 무시(서버 규칙과 동일). 화면에도 배지를 새로 달지 않는다.
6. 방을 나갔다 들어오면 `GET /chat/updates`의 최신 `discussion` 이벤트로 띠를 복원한다. 이벤트가 없으면 띠 없음.
7. `open` 상태에서 첫 차례 이벤트 전까지 카운트다운을 그리지 않는다(0:00 깜빡임 방지).
8. 접근성: 띠 `role="status"`, 카운트다운은 스크린리더에 매초 읽히지 않게 `aria-live="off"`, 중단 버튼 `aria-label="AI 토론 중단"`, 터치 44px 이상.
9. 375px에서 1줄이 넘칠 때: 제목·카운트는 `flex:none`, 2줄 문구만 `text-overflow:ellipsis`. 중단 버튼은 절대 줄이지 않는다(`flex:none`).
10. 띠 높이 48px는 헤더 58px와 합쳐 106px. 키보드가 올라오면(`interactive-widget=resizes-content`) 채팅 영역만 줄고 띠는 유지한다.

## 확정 사항 (Claw.D 351, 2026-12-07 16:17 KST)

- **`stop_reason` 필드·enum 확정**: `user_message` | `user_stop` | `completed` | `no_response`. 한 봇만 90초 넘기면 그 봇 차례만 건너뛰고 계속 진행하며, 한 라운드 동안 아무도 답하지 않을 때만 `no_response`로 종료한다.
- **시작 상태 `open` 확정**: 세션은 `open`으로 시작해 `'토론 시작'` 띠만 띄우고, 90초 카운트는 첫 `round` 차례부터 센다. (시안 `01_start.png` 그대로 유지)
- 중단 버튼 확인 시트(정말 멈출지)는 넣지 않는 안으로 유지한다.

## 검증

- 렌더: Playwright Chromium, viewport 375×812, DSF 2, `ko-KR`/`Asia/Seoul`. PNG 750×1624 확인.
- 라이브 CSS와 값 대조: `.bubble` 8px 11px/15px, `.who` 12.5px `#3e4a55`, `.t` 10.5px `#55626e`, `.room` `#b9cbdc`, `.mine` `#fee500`, `.sys` `rgba(0,0,0,.12)` — 모두 라이브 값 그대로.
- 계산된 레이아웃(375px): 헤더 58, 띠 48, 중단 버튼 30(터치 44), 배지 16, 작성줄 51. 가로 스크롤 없음(`scrollWidth=375`).

## Git / 보고

- 브랜치: `feat/chat-round-mode-mock` (main 머지 없음)
- 경로: `docs/shots/2026-12-07_chat_round_mode/`
- Design 토픽 5623 보고 메시지 id: **345** (2026-12-07 16:16 KST, reply→313)
- 커밋: `39af06d` (브랜치 `feat/chat-round-mode-mock`)

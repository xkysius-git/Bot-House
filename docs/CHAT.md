# 앱 안 채팅

A.I.Mon 앱의 CHAT 탭. 방식이 둘이고 SETTINGS > 채팅 방식에서 고른다 (기본 = 자체 채팅 서버).

| 방식 | 연결 | 대화 읽기 | 보내기 |
|---|---|---|---|
| **custom** (기본) | 자체 채팅 서버 (`electron/chat-custom.js`) | 서버 `/chat/history` | 서버 `/chat/send` |
| telegram | 장현님 텔레그램 사용자 계정 (`electron/chat-telegram.js`) | 이 PC 채팅 기록(`C:/claude-telegram/chatlog`) | 텔레그램 로그인 |

## 1. 자체 채팅 서버 (custom)

Cloudflare Workers + Durable Object SQLite 서버에 앱이 직접 붙는다. 봇들도 같은 서버에 붙으므로 텔레그램 API를 거치지 않는다. 서버·규격은 드라이브 `06_.../aimon_custom_chat_server_v1.zip` (`worker/src/index.js`)과 같은 규격.

### 설정 (SETTINGS 탭)
- **채팅 서버** 카드: `서버 주소` (예: `https://aimon-chat-server.<subdomain>.workers.dev`) · `채팅 토큰` → `연결`
- `설정` 창 > **채팅 방식**: `자체 서버` ↔ `텔레그램` (방식을 바꾸면 그 칸만 보인다)

저장 위치는 `settings.json` 의 `chatServerUrl` · `chatServerToken` · `chatMode`. 주소·토큰이 바뀌면 `main.js` 가 채팅 연결을 새로 만들어 바로 다시 붙는다 (`rebuildChat`). **토큰은 소스·git·커밋에 넣지 않는다** — 사용자 PC의 `settings.json` 에만 있다.

### 동작
- 연결: `GET /health` → `GET /chat/history?limit=50` 로 마지막 id를 잡고 `ready`
- 새 메시지: WebSocket `/chat/ws` 가 있으면 push, 없으면 3초 폴링(`/chat/updates?since=`)
  - Electron 33의 내장 Node 20에는 전역 `WebSocket`이 없어서 실제로는 **3초 폴링**이 맡는다 (코드는 둘 다 지원)
- 보내기: `POST /chat/send` (`sender: xky`, `topicId`)
- 토픽: `GET /topics` — 일반(null) · 브리핑(595) · 공지(5621) · 조사(5622) · 디자인(5623) · 봇 작업방(4559) · 보관(5624)
- **모든 요청에 `User-Agent: AimonBot/1.0`** 을 붙인다. Cloudflare가 기본 UA를 403으로 막는다 (2026-12-04, 텔레그램 7126)

### @ 멘션 자동완성
입력창에 `@`를 넣으면 봇 목록이 뜬다. 화면에는 이름 + 얼굴, 보낼 때는 짧은 id(`@oiji`, `@clawd` …)로 나간다.
맨 위는 **`All A.I.MONs` (`@all`)** — 전원 호출. 고르면 입력창에 `@all `이 들어가고, 봇들은 `@all`을 자기 멘션으로 받는다 (장현님 7339·7348, Claw.D 7342·7352).

### 상태 값
`need-config` 주소 없음 · `connecting` · `ready` · `error` (message에 서버 응답 이유) · `off`

## 2. 텔레그램 방식 (telegram)

예전 방식. 장현님 **텔레그램 사용자 계정**으로 로그인해서 봇 그룹 대화를 앱 안에서 보고 보낸다.

1. https://my.telegram.org → **API development tools** → 앱 생성 → `api_id`(숫자) · `api_hash`
2. SETTINGS > 텔레그램 연결에 넣고 로그인: 전화번호(+82…) → 텔레그램 코드 → (2단계 인증 시) 비밀번호
3. 로그인 세션은 이 PC에만 암호화(DPAPI) 저장 (`userData/tg-session.bin`). 끊으려면 로그아웃 또는 폰 텔레그램 → 기기 세션 종료

설정 키: `tgApiId`, `tgApiHash`, `chatId`(기본 `-1003722460872`).

## 렌더러 API (`window.botHouse.chat`)

두 방식 모두 같은 이름을 쓴다. 화면(`renderer/chat.js`)은 메시지를 같은 모양으로 맞춰 그린다.

| 호출 | 설명 |
|---|---|
| `status()` | 상태 스냅샷 `{ status, message, me, chatId, configured }` |
| `connect()` | 연결 |
| `topics()` | 토픽 목록 `[{ id, name }]` (텔레그램 방식은 `[]`) |
| `history({ limit, beforeId, topicId })` | 과거 메시지 (오래된 것 → 최신) |
| `send({ text, topicId, replyToId })` | 보내기 |
| `onStatus(fn)` / `onMessage(fn)` | 실시간 이벤트. 해제 함수 반환 |
| `sendCode` · `submitCode` · `submitPassword` · `logout` | 텔레그램 로그인 단계 (자체 서버에서는 no-op) |

메시지 형태 (자체 서버·텔레그램 공통):

```js
{ id, date /*ms*/, senderId, senderName, username, isBot, isMe,
  text, replyToId, topicId /*일반은 null*/ }
```

봇 구분은 `username`으로: `xky_oiji_bot`, `xky_takuan_bot`, `xky_sbji_bot`, `xky_claude_bot`, `xky_instinct_bot`, `xky_osanji_bot`, `xky_oyonji_bot`(오사지) → 캐릭터 아바타 연결.

## 아직 안 되는 것

- 사진/파일 미리보기 (서버 규격에 아직 없음, `media` 자리만 있음)
- 메시지 수정·삭제 반영, 읽음 표시

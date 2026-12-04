#!/usr/bin/env python3
"""CHAT @ 자동완성 맨 위 '@all All A.I.MONs' 확인 캡처 (장현님 7339·7340·7348·7350·7351, Claw.D 7341·7342·7352).
'@'를 넣었을 때 목록 첫 줄이 All A.I.MONs/@all 인지, 고르면 입력창에 '@all '이 들어가는지 검사한다.
"""
import asyncio, os, json
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "file://" + os.path.join(ROOT, "renderer", "index.html")
OUT = os.path.join(ROOT, "tools", "shots")
os.makedirs(OUT, exist_ok=True)

# 미리보기 브리지에 채팅 서버 기록 자리를 채워 실제 화면처럼 대화가 보이게 한다
PATCH = """() => {
  const B = window.PreviewBridge;
  B.chat.status = async () => ({ status: 'ready' });
  B.chat.connect = async () => ({ status: 'ready' });
  B.chat.history = async ({ topicId = null } = {}) => B.chatlog.history({ topic: topicId });
}"""


async def main():
    report = {"errors": [], "checks": []}

    def check(name, ok, extra=""):
        report["checks"].append({"name": name, "ok": bool(ok), "extra": extra})

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--allow-file-access-from-files"])
        page = await browser.new_page(viewport={"width": 1220, "height": 800}, device_scale_factor=2)
        page.on("console", lambda m: report["errors"].append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: report["errors"].append(f"pageerror: {e}"))

        await page.goto(f"{URL}?demo=work")
        await page.wait_for_timeout(2500)
        await page.evaluate(PATCH)

        # CHAT 탭 → 일반 토픽 (탭 줄이 매 프레임 흔들려 일반 click은 불안정 → JS click)
        await page.evaluate("document.querySelector('.holo-tab[data-tab=\"chat\"]').click()")
        await page.wait_for_timeout(700)
        check("CHAT 화면 열림", await page.is_visible("#chatView"))
        await page.evaluate("document.querySelectorAll('.chat-topic')[0].click()")
        await page.wait_for_timeout(800)
        check("일반 토픽 L2(입력칸)", await page.is_visible("#chatText"))

        # 홀로그램 스캔라인이 계속 그려져 'stable' 판정이 안 나므로 focus + 타이핑으로 넣는다
        await page.focus("#chatText")
        await page.keyboard.type("@")
        await page.wait_for_timeout(500)

        panel = page.locator("#chatMention")
        check("자동완성 열림", await panel.is_visible())
        rows = await panel.evaluate("""() => [...document.querySelectorAll('#chatMention .m')].map(b => ({
            name: b.querySelector('b') ? b.querySelector('b').textContent : '',
            handle: b.querySelector('em') ? b.querySelector('em').textContent : '',
            badge: b.querySelector('.badge') ? b.querySelector('.badge').textContent : '' }))""")
        report["rows"] = rows
        check("첫 줄이 All A.I.MONs/@all", bool(rows) and rows[0]["name"] == "All A.I.MONs" and rows[0]["handle"] == "@all", rows[:3])
        check("첫 줄 배지", bool(rows) and rows[0]["badge"] == "ALL", rows[:1])
        check("목록 11명(@all 포함)", len(rows) >= 11, len(rows))

        # 요소 캡처는 'stable' 대기에서 막힌다(스캔라인 애니메이션) → 화면을 찍고 액정 영역만 잘라 낸다
        box = await page.locator(".lcd").bounding_box()
        await page.screenshot(path=os.path.join(OUT, "mention-all-device.png"))
        await page.screenshot(path=os.path.join(OUT, "mention-all.png"), clip=box)

        # 첫 줄(@all) 고르기 → 입력창에 '@all '
        await page.evaluate("document.querySelector(\"#chatMention .m[data-i='0']\").click()")
        await page.wait_for_timeout(300)
        value = await page.input_value("#chatText")
        check("선택 시 '@all ' 삽입", value == "@all ", repr(value))
        check("선택 후 목록 닫힘", not await panel.is_visible())

        # '@al' 로도 걸리는지 (치는 동안)
        await page.fill("#chatText", "@al")
        await page.wait_for_timeout(300)
        rows2 = await page.evaluate("""() => [...document.querySelectorAll('#chatMention .m b')].map(b => b.textContent)""")
        check("'@al' 검색 = All A.I.MONs만", rows2 == ["All A.I.MONs"], rows2)

        # 보낼 때 이름이 아니라 '@all' 그대로 나가는지 (withMentions)
        sent = await page.evaluate("""() => {
          const box = document.getElementById('chatText');
          box.value = '@All A.I.MONs 확인';
          box.dispatchEvent(new Event('input'));
          return window.AimonChat ? 'ok' : 'no';
        }""")
        report["send_probe"] = sent

        await browser.close()

    print(json.dumps(report, ensure_ascii=False, indent=2))
    ok = all(c["ok"] for c in report["checks"]) and not report["errors"]
    print("RESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))

import asyncio, sys, os
from playwright.async_api import async_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:8123')
OUT = 'shots'
os.makedirs(OUT, exist_ok=True)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width': 1512, 'height': 950}, device_scale_factor=1)
        page = await ctx.new_page()
        msgs = []
        page.on('console', lambda m: msgs.append(f"[{m.type}] {m.text}") if m.type in ('error',) else None)
        page.on('pageerror', lambda e: msgs.append(f"[pageerror] {e}"))
        page.on('requestfailed', lambda r: msgs.append(f"[reqfail] {r.url} :: {r.failure}"))
        await page.goto(BASE + '/', wait_until='domcontentloaded')
        await page.wait_for_timeout(3500)
        await page.screenshot(path=f'{OUT}/01-home.png')

        # افتح تبويب مختبر المنطق
        try:
            await page.click('[data-tab="puzzle"]')
            await page.wait_for_timeout(700)
            await page.screenshot(path=f'{OUT}/02-puzzle.png')
        except Exception as e:
            msgs.append(f"[click puzzle] {e}")

        # اختبار التتبّع
        try:
            await page.click('[data-tab="lesson"]')
            await page.wait_for_timeout(400)
            for _ in range(4):
                await page.click('[data-trace="next"]')
                await page.wait_for_timeout(180)
            await page.screenshot(path=f'{OUT}/03-trace.png')
            await page.click('[data-mem="vars"]')
            await page.wait_for_timeout(400)
            await page.screenshot(path=f'{OUT}/04-vars.png')
        except Exception as e:
            msgs.append(f"[trace] {e}")

        # الاختبار
        try:
            await page.click('[data-tab="quiz"]')
            await page.wait_for_timeout(500)
            await page.screenshot(path=f'{OUT}/05-quiz.png')
        except Exception as e:
            msgs.append(f"[quiz] {e}")

        # الوضع الفاتح
        try:
            await page.click('#themeToggle')
            await page.wait_for_timeout(500)
            await page.screenshot(path=f'{OUT}/06-light.png')
            await page.click('#themeToggle')
        except Exception as e:
            msgs.append(f"[theme] {e}")

        # جوال
        mob = await browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mpage = await mob.new_page()
        mpage.on('pageerror', lambda e: msgs.append(f"[mobile pageerror] {e}"))
        await mpage.goto(BASE + '/', wait_until='domcontentloaded')
        await mpage.wait_for_timeout(3000)
        await mpage.screenshot(path=f'{OUT}/07-mobile.png')

        print("=== console/page errors ===")
        for m in msgs[:40]:
            print(m)
        if not msgs:
            print("(لا أخطاء)")
        await browser.close()

asyncio.run(main())

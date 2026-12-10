import asyncio, os
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:8123'
OUT = 'shots'
os.makedirs(OUT, exist_ok=True)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width': 1512, 'height': 950})
        page = await ctx.new_page()
        msgs = []
        page.on('console', lambda m: msgs.append(f"[{m.type}] {m.text}") if m.type == 'error' else None)
        page.on('pageerror', lambda e: msgs.append(f"[pageerror] {e}"))
        await page.goto(BASE + '/#/lesson/u1-l1', wait_until='domcontentloaded')
        await page.wait_for_timeout(3000)

        # 1) النقر على عنصر الشرح السطري
        try:
            await page.click('[data-bd-line]')
            await page.wait_for_timeout(900)
            await page.screenshot(path=f'{OUT}/10-breakdown-click.png')
        except Exception as e:
            msgs.append(f"[bd click] {e}")

        # 2) وضع المقارنة المزدوجة
        try:
            await page.click('[data-lang="compare"]')
            await page.wait_for_timeout(1500)
            await page.screenshot(path=f'{OUT}/11-compare.png')
            editors = await page.query_selector_all('[data-editor]')
            msgs.append(f"[compare] عدد المحررات: {len(editors)}")
        except Exception as e:
            msgs.append(f"[compare] {e}")

        # 3) تتبّع داخل وضع المقارنة
        try:
            for _ in range(3):
                await page.click('[data-trace="next"]')
                await page.wait_for_timeout(200)
            await page.screenshot(path=f'{OUT}/12-compare-trace.png')
        except Exception as e:
            msgs.append(f"[compare trace] {e}")

        # 4) مساحة الكود الحر + جافاسكربت
        try:
            await page.click('#navSandbox')
            await page.wait_for_timeout(1200)
            await page.screenshot(path=f'{OUT}/13-sandbox.png')
            await page.click('#sbRun')
            await page.wait_for_timeout(3000)
            await page.screenshot(path=f'{OUT}/14-sandbox-js.png')
            out = await page.inner_text('#sbOut')
            msgs.append("[sandbox js output] " + out[:200].replace('\n', ' | '))
        except Exception as e:
            msgs.append(f"[sandbox] {e}")

        # 5) بايثون عبر Pyodide
        try:
            await page.click('[data-slang="python"]')
            await page.wait_for_timeout(400)
            await page.click('#sbRun')
            await page.wait_for_timeout(25000)
            out2 = await page.inner_text('#sbOut')
            msgs.append("[sandbox py output] " + out2[:300].replace('\n', ' | '))
            await page.screenshot(path=f'{OUT}/15-sandbox-py.png')
        except Exception as e:
            msgs.append(f"[sandbox py] {e}")

        print("=== results ===")
        for m in msgs[:30]:
            print(m)
        await browser.close()

asyncio.run(main())

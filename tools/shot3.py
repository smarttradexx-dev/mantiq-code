import asyncio, os
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:8123'
OUT = 'shots'

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width': 1512, 'height': 950})
        page = await ctx.new_page()
        msgs = []
        page.on('pageerror', lambda e: msgs.append(f"[pageerror] {e}"))
        await page.goto(BASE + '/#/lesson/u2-l1', wait_until='domcontentloaded')
        await page.wait_for_timeout(3000)

        await page.click('[data-tab="puzzle"]')
        await page.wait_for_timeout(800)
        n = len(await page.query_selector_all('#puzzleList .mc-drag-item'))
        msgs.append(f"[puzzle] عدد البطاقات: {n}")
        try:
            await page.locator('#puzzleList .mc-drag-item').nth(0).click()
            await page.wait_for_timeout(250)
            await page.locator('#puzzleList .mc-drag-item').nth(1).click()
            await page.wait_for_timeout(400)
            await page.click('#puzzleCheck')
            await page.wait_for_timeout(600)
            msgs.append("[puzzle msg] " + await page.inner_text('#puzzleMsg'))
        except Exception as e:
            msgs.append("[puzzle err] " + str(e)[:120])
        await page.screenshot(path=f'{OUT}/20-puzzle.png')

        await page.click('[data-tab="quiz"]')
        await page.wait_for_timeout(700)
        opts = await page.query_selector_all('.quiz-opt')
        msgs.append(f"[quiz] عدد الخيارات: {len(opts)}")
        for i in range(0, len(opts), 3):
            try:
                await page.locator('.quiz-opt').nth(i).click()
                await page.wait_for_timeout(200)
            except Exception as e:
                msgs.append("[quiz click err] " + str(e)[:80]); break
        await page.click('#quizCheck')
        await page.wait_for_timeout(700)
        msgs.append("[quiz msg] " + await page.inner_text('#quizMsg'))
        await page.screenshot(path=f'{OUT}/21-quiz.png')

        await page.click('[data-tab="lesson"]')
        await page.wait_for_timeout(300)
        await page.click('#btnComplete')
        await page.wait_for_timeout(900)
        msgs.append("[progress] " + await page.inner_text('#progressLabel'))
        msgs.append("[sidebar] " + await page.inner_text('#sidebarCompleted'))
        await page.screenshot(path=f'{OUT}/22-complete.png')

        print("=== results ===")
        for m in msgs: print(m)
        await browser.close()

asyncio.run(main())

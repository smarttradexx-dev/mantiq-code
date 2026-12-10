import asyncio, os
from playwright.async_api import async_playwright
BASE='http://127.0.0.1:8123'
OUT='shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        c = await b.new_context(viewport={'width':1512,'height':950})
        pg = await c.new_page()
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE+'/#/lesson/u4-l2', wait_until='domcontentloaded')
        await pg.wait_for_timeout(3000)
        for _ in range(6):
            await pg.click('[data-trace="next"]')
            await pg.wait_for_timeout(200)
        await pg.click('[data-mem="heap"]')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/30-heap.png')
        await pg.click('[data-mem="vars"]')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/31-vars.png')
        print('[errs]', errs[:3])
        print('[step]', await pg.inner_text('#stepCounter'))
        await b.close()
asyncio.run(main())

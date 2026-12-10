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
        pg.on('console', lambda m: errs.append('[console] '+m.text) if m.type=='error' else None)
        await pg.goto(BASE+'/#/lesson/u5-l2', wait_until='domcontentloaded')
        await pg.wait_for_timeout(3000)
        for _ in range(12):
            await pg.click('[data-trace="next"]')
            await pg.wait_for_timeout(120)
        await pg.click('[data-mem="stack"]')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/40-recursion.png')
        body = await pg.inner_text('#memBody')
        print('[step]', await pg.inner_text('#stepCounter'))
        print('[stack]', body[:280].replace('\n',' | '))
        print('[errs]', errs[:4])
        await b.close()
asyncio.run(main())

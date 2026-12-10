import asyncio
from playwright.async_api import async_playwright
URL='https://3vy72u9izx5fv.space.mcode.io'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        c = await b.new_context(viewport={'width':1512,'height':950})
        pg = await c.new_page()
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('[console] '+m.text) if m.type=='error' else None)
        pg.on('requestfailed', lambda r: errs.append('[reqfail] '+r.url))
        await pg.goto(URL+'/#/lesson/u3-l3', wait_until='domcontentloaded')
        await pg.wait_for_timeout(5000)
        title = await pg.inner_text('h1')
        units = await pg.inner_text('#unitCount')
        await pg.click('[data-trace="next"]')
        await pg.wait_for_timeout(400)
        step = await pg.inner_text('#stepCounter')
        await pg.screenshot(path='shots/50-live.png')
        print('[title]', title[:60])
        print('[units]', units, '| [step]', step)
        print('[errors]', errs[:6] if errs else 'لا أخطاء')
        await b.close()
asyncio.run(main())

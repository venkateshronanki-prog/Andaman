import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, PASS, ist, stage, chk, summary

async def main():
    root = stage()
    async with Env(root, 8911) as E:
        pg = await E.phone(clock=ist(2026, 12, 14, 10, 0), device='iPhone 14')
        await pg.goto(E.url)
        await pg.wait_for_selector('#pp', timeout=8000)
        await pg.fill('#pp', PASS); await pg.click('#pb')
        await pg.wait_for_selector('#mcards a', timeout=15000)
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS + '/home1.png', full_page=False)
        t = await pg.evaluate("document.getElementById('mpane').innerText")
        chk('shelf shows Andaman as completed', 'imagicaa and the islands' in t.lower() and 'completed' in t.lower(), t[:300])
        for tab in ['pass', 'family', 'kit']:
            await pg.click(f'[data-tab={tab}]'); await pg.wait_for_timeout(300)
            await pg.screenshot(path=SHOTS + f'/home_{tab}.png')
        await pg.click('[data-tab=trips]'); await pg.wait_for_timeout(200)
        await pg.click('#mcards a[href*=andaman]'); await pg.wait_for_selector('nav button', timeout=15000); await pg.wait_for_timeout(800)
        await pg.screenshot(path=SHOTS + '/mem1.png')
        t2 = await pg.evaluate("document.getElementById('pane').innerText")
        chk('Andaman opens as Memories', 'Play memories' in t2 or 'Trip book' in t2, t2[:300])
        chk('no page errors', not pg.errs, pg.errs)
        print(pg.errs)
    summary()
asyncio.run(main())

import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, PASS, ist, stage, chk, summary, setkey
async def main():
    root = stage()
    async with Env(root, 8912) as E:
        for name, ms in [('pre', ist(2026,12,14,10,0)), ('live', ist(2027,2,13,11,20))]:
            pg = await E.phone(clock=ms)
            await setkey(pg, E.url)
            await pg.goto(E.url); await pg.wait_for_selector('#mcards a', timeout=15000); await pg.wait_for_timeout(400)
            await pg.goto(E.url + 'trip.html?t=coorg-sample'); await pg.wait_for_selector('nav button', timeout=15000); await pg.wait_for_timeout(900)
            await pg.screenshot(path=SHOTS + f'/sample_{name}.png')
            t = await pg.evaluate("document.getElementById('pane').innerText")
            chk(name+': sample trip opens with its own design', await pg.evaluate("(!!document.getElementById('tripcss')||[...document.styleSheets].some(s=>(s.href||'').endsWith('travel.css')))&&getComputedStyle(document.body).backgroundColor") , '')
            chk(name+': no errors', not pg.errs, pg.errs)
            if name=='live':
                chk('live: Now card present', await pg.evaluate("!!document.getElementById('nowc')"), t[:300])
                await pg.click('[data-t=trip]'); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS + '/sample_trip.png')
            await pg.ctx.close()
    summary()
asyncio.run(main())

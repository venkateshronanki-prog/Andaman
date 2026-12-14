"""iPad screenshots (portrait and landscape) of each look, home and inside a trip with My look."""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, ist, stage, setkey
from shots import seed_photos

async def main():
    root = stage()
    async with Env(root, 8973) as E:
        for ui, th in [('journal', 'paper'), ('glide', 'mono'), ('glass', 'ember'), ('pastel', 'sky')]:
            for w, h in [(820, 1180), (1180, 820)]:
                pg = await E.phone(device='iPad Pro 11', clock=ist(2026, 12, 14, 11, 44))
                await pg.set_viewport_size({'width': w, 'height': h})
                await setkey(pg, E.url); await seed_photos(pg)
                await pg.evaluate("([u,t])=>{localStorage.setItem('mt_ui',u);localStorage.setItem('mt_th_'+u,t);localStorage.setItem('mt_nohint','1');localStorage.setItem('mt_uitrip','1')}", [ui, th])
                await pg.goto(E.url); await pg.wait_for_selector('#mcards a', timeout=15000); await pg.wait_for_timeout(600)
                await pg.screenshot(path=f'{SHOTS}/ipad_{ui}_{w}.png')
                wide = await pg.evaluate("document.documentElement.scrollWidth>innerWidth+1")
                await pg.goto(E.url + 'trip.html?t=andaman'); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(700)
                await pg.screenshot(path=f'{SHOTS}/ipad_{ui}_{w}_trip.png')
                print(ui, w, 'wide' if wide else 'ok', pg.errs)
                await pg.ctx.close()
if __name__ == "__main__":
    asyncio.run(main())

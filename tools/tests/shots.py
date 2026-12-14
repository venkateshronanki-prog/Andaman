"""Screenshots of every look on an iPhone 16 Pro sized screen (402x874, simulated notch and home bar)."""
import asyncio, sys, os, io, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, ist, stage, setkey
from PIL import Image, ImageDraw

SAFE = "document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html:root{--sat:62px!important;--sab:34px!important}';document.head.appendChild(s)})"

def photo(seed):
    im = Image.new('RGB', (1100, 800), [(40, 70, 120), (200, 140, 90), (60, 150, 160), (90, 60, 140)][seed % 4])
    d = ImageDraw.Draw(im)
    for i in range(14):
        d.ellipse((seed * 37 % 900 + i * 40, 300 + (i * 53) % 300, seed * 37 % 900 + i * 40 + 220, 520 + (i * 53) % 300), fill=((i * 40 + seed * 30) % 255, (i * 70) % 255, (200 + i * 9) % 255))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=80); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

async def seed_photos(pg):
    ph = {'cover-14': photo(1), 'd14-1600': photo(2), 'cover-10': photo(3), 'cover-17': photo(0)}
    await pg.evaluate("""(ph)=>new Promise(r=>{const q=indexedDB.open('an-trip',1);q.onupgradeneeded=()=>{const d=q.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};
      q.onsuccess=()=>{const t=q.result.transaction('ph','readwrite');for(const k in ph)t.objectStore('ph').put(ph[k],k);t.oncomplete=()=>{q.result.close();r(1)}}})""", ph)

LOOKS = [('journal', 'paper'), ('journal', 'ink'), ('glide', 'mono'), ('glide', 'midnight'), ('glass', 'ember'), ('glass', 'aurora'), ('pastel', 'sky'), ('pastel', 'blush')]

async def main():
    root = stage()
    async with Env(root, 8971) as E:
        for ui, th in LOOKS:
            pg = await E.phone(device='iPhone 16 Pro', clock=ist(2026, 12, 14, 11, 44), init=[SAFE])
            await pg.set_viewport_size({'width': 402, 'height': 874})
            await setkey(pg, E.url); await seed_photos(pg)
            await pg.evaluate("([u,t])=>{localStorage.setItem('mt_ui',u);localStorage.setItem('mt_th_'+u,t);localStorage.setItem('mt_nohint','1')}", [ui, th])
            await pg.goto(E.url); await pg.wait_for_selector('#mcards a', timeout=15000); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f'{SHOTS}/look_{ui}_{th}.png')
            if (ui, th) in (('glide', 'mono'), ('glass', 'ember')):
                await pg.evaluate("document.getElementById('mpane').scrollTop=9999"); await pg.wait_for_timeout(200)
                await pg.screenshot(path=f'{SHOTS}/look_{ui}_{th}_bottom.png')
                await pg.click('[data-tab=pass]'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{SHOTS}/look_{ui}_{th}_pass.png')
                await pg.click('[data-tab=family]'); await pg.click('[data-a=settings]'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{SHOTS}/look_{ui}_{th}_settings.png')
                await pg.evaluate("document.querySelector('[data-a=close]').click()")
                await pg.evaluate("localStorage.setItem('mt_uitrip','1')")
                await pg.goto(E.url + 'trip.html?t=andaman'); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(800)
                await pg.screenshot(path=f'{SHOTS}/look_{ui}_{th}_trip.png')
                await pg.evaluate("document.querySelector('[data-t=today]').click()"); await pg.wait_for_timeout(400)
                await pg.screenshot(path=f'{SHOTS}/look_{ui}_{th}_day.png')
            print(ui, th, pg.errs)
            await pg.ctx.close()
if __name__ == "__main__":
    asyncio.run(main())

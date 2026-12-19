"""Fixes after the 18 Dec report: slow network, leaving edit mode, diagnostics, sharper photos."""
import asyncio, sys, os, io, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import Env, ist, stage, setkey, chk, summary
from PIL import Image, ImageDraw

def jpeg(w, q):
    im = Image.new('RGB', (w, w * 3 // 4), (90, 120, 160)); d = ImageDraw.Draw(im)
    for i in range(0, w, 7): d.line((i, 0, w - i, w), fill=(i % 255, 80, 200 - i % 150), width=2)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

SEED = """(ph)=>new Promise(r=>{const q=indexedDB.open('an-trip',1);q.onupgradeneeded=()=>{const d=q.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};
 q.onsuccess=()=>{const t=q.result.transaction('ph','readwrite');for(const k in ph)t.objectStore('ph').put(ph[k],k);t.oncomplete=()=>{q.result.close();r(1)}}})"""

async def main():
    root = stage()
    async with Env(root, 8978) as E:
        # 1. a connection that never answers must not leave My Trips empty
        A = await E.phone(device='iPhone 15 Pro', clock=ist(2026, 12, 18, 12, 9))
        await setkey(A, E.url)
        async def hang(route): await asyncio.sleep(30); await route.abort()
        await A.ctx.route('**/trips.json*', hang); await A.ctx.route('**/t-*.bin', hang)
        await A.goto(E.url); await A.wait_for_timeout(3000)
        ids = await A.evaluate("window.__home.trips.map(t=>t.id)")
        chk('slow network: Andaman shows within 3 seconds', 'andaman' in ids, ids)
        chk('slow network: the trip card is on screen', 'Imagicaa and the islands' in await A.evaluate("document.getElementById('mpane').innerText"))
        await A.ctx.unroute('**/trips.json*'); await A.ctx.unroute('**/t-*.bin')
        await A.reload(); await A.wait_for_timeout(2500)
        ids = await A.evaluate("window.__home.trips.map(t=>t.id)")
        chk('network back: the other trips come back', 'coorg-sample' in ids, ids)
        await A.click('[data-tab=family]'); await A.click('[data-a=settings]'); await A.wait_for_timeout(300); await A.click('[data-show=cloud]'); await A.wait_for_timeout(300)
        t = await A.evaluate("document.querySelector('.msb').innerText")
        chk('Settings shows build and how many trips were found', 'build ' in t and '6 trips found' in t, t[-200:])
        await A.click('.mdone')
        # 2. edit a completed trip, then leave edit mode without hunting in Settings
        await A.click('[data-tab=trips]'); await A.wait_for_timeout(200)
        await A.click('#mcards a[href*=andaman]'); await A.wait_for_selector('nav button'); await A.wait_for_timeout(400)
        await A.evaluate("localStorage.setItem('mt_edit_andaman','1')"); await A.reload(); await A.wait_for_selector('nav button'); await A.wait_for_timeout(400)
        chk('editing shows a clear banner with Done editing', await A.evaluate("!!document.querySelector('.edbar [data-a=editdone]')"))
        chk('the My Trips button is there while editing', await A.evaluate("!!document.querySelector('.mtback')"))
        await A.click('[data-a=editdone]'); await A.wait_for_timeout(400)
        chk('Done editing returns to read-only memories', await A.evaluate("document.documentElement.classList.contains('ro')&&!document.querySelector('.edbar')&&localStorage.getItem('mt_edit_andaman')==='0'"))
        for tb in ['today', 'book', 'list', 'money']:
            await A.evaluate("localStorage.setItem('mt_edit_andaman','1')"); await A.reload(); await A.wait_for_selector('nav button')
            await A.evaluate(f"document.querySelector('[data-t={tb}]')&&document.querySelector('[data-t={tb}]').click()"); await A.wait_for_timeout(250)
            chk(f'editing, {tb} tab: banner and My Trips button visible', await A.evaluate("!!document.querySelector('.edbar')&&!!document.querySelector('.mtback')"))
        await A.evaluate("localStorage.setItem('mt_edit_andaman','0')")
        await A.click('.mtback'); await A.wait_for_selector('#mcards a', timeout=8000)
        chk('back on My Trips with the trip listed', 'andaman' in await A.evaluate("window.__home.trips.map(t=>t.id)"))
        chk('no page errors', not A.errs, A.errs)
        await A.ctx.close()
        # 3. sharper photos: memories use the sharp copy, and a better copy is shared once
        B = await E.phone(device='iPhone 15 Pro', clock=ist(2026, 12, 18, 12, 9))
        await setkey(B, E.url)
        low, hi = jpeg(1200, 78), jpeg(2400, 90)
        await B.evaluate(SEED, {'cover-14': low, 'hi-cover-14': hi})
        await B.goto(E.url + 'trip.html?t=andaman'); await B.wait_for_selector('nav button'); await B.wait_for_timeout(600)
        await B.wait_for_timeout(1500)
        src = await B.evaluate("(document.querySelector('.mcol img')||{}).src||''")
        chk('memories show a light preview, not the full photo', src.startswith('data:image/') and len(src) < len(low), (len(src), len(low)))
        await B.evaluate("document.querySelector('.mcol img').click()"); await B.wait_for_timeout(800)
        big = await B.evaluate("(document.querySelector('#layer img')||{}).src||''")
        chk('opening a photo shows the sharp copy', big == hi, len(big))
        await B.evaluate("document.querySelector('[data-a=close]')&&document.querySelector('[data-a=close]').click()")
        await B.wait_for_timeout(7000)
        doc = [p for p in E.fs.docs if p.endswith('/photos/cover-14')]
        size = len(E.fs.docs[doc[0]]['fields']['ct']['stringValue']) if doc else 0
        chk('a sharper copy is shared (bigger than the old small one, under the 1 MB limit)', size > len(low) * 1.3 and size < 1000000, (len(low), size))
        chk('it is only done once per phone', await B.evaluate("Object.keys(localStorage).some(k=>k.includes('sharp2'))"))
        chk('no page errors (photos)', not B.errs, B.errs)
    summary()
asyncio.run(main())

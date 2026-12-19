"""Upgrade path: a phone with the old Andaman app (photos, ticks, expenses, a document, edits) gets the new My Trips files."""
import asyncio, sys, os, io, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, PASS, ist, stage, chk, summary
from PIL import Image

def jpg(col):
    b = io.BytesIO(); Image.new('RGB', (900, 600), col).save(b, 'JPEG'); return b.getvalue()

async def addph(pg, sel, col):
    await pg.evaluate("(s)=>document.querySelector(s).click()", sel); await pg.wait_for_timeout(250)
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('[data-a=choose]').click()")
    f = await fc.value
    await f.set_files(files=[{'name': 'a.jpg', 'mimeType': 'image/jpeg', 'buffer': jpg(col)}]); await pg.wait_for_timeout(1500)

async def main():
    root = stage(os.environ['OLD_APP'])          # old app first
    async with Env(root, 8921) as E:
        A = await E.phone(clock=ist(2026, 12, 14, 9, 0))
        await A.goto(E.url); await A.wait_for_selector('#pp'); await A.fill('#pp', PASS); await A.click('#pb')
        await A.wait_for_selector('nav button'); await A.wait_for_timeout(800)
        # old app: photos on day 14 and 15, cover, ticks, expense, edit an item
        await A.evaluate("document.querySelector('[data-d=\"14\"]').click()"); await A.wait_for_timeout(300)
        ids = await A.evaluate("[...document.querySelectorAll('.tl .th')].map(b=>b.dataset.ph)")
        await addph(A, '.tl .th[data-ph="%s"]' % ids[1], 'red')
        await addph(A, '.tl .th[data-ph="%s"]' % ids[3], 'blue')
        await addph(A, '.cover .photo', 'green')
        await A.evaluate("document.querySelectorAll('.tl .ck')[0].click();document.querySelectorAll('.tl .ck')[1].click()")
        await A.evaluate("document.querySelector('[data-t=money]').click()"); await A.wait_for_timeout(200)
        await A.fill('#exa', '450'); await A.fill('#exn', 'Coconut water'); await A.evaluate("document.querySelector('#exf button').click()"); await A.wait_for_timeout(1500)
        await A.wait_for_timeout(2500)
        old_ph = await A.evaluate("new Promise(r=>{const q=indexedDB.open('an-trip');q.onsuccess=()=>{const t=q.result.transaction('ph').objectStore('ph').getAllKeys();t.onsuccess=()=>r(t.result.length)}})")
        chk('old app saved 3 photos', old_ph >= 3, old_ph)
        fs_docs_before = len(E.fs.docs)
        # ---- new files arrive (same site, same phone) ----
        stage(None, root)
        await A.ctx.set_offline(False)
        await A.goto(E.url); await A.wait_for_timeout(2500)
        await A.goto(E.url); await A.wait_for_timeout(2500)   # second launch: new files from cache
        if not await A.query_selector('#mpane'):
            await A.goto(E.url); await A.wait_for_timeout(3000)
        got = await A.evaluate("!!document.getElementById('mpane')")
        chk('after update the phone opens My Trips', got)
        chk('no passphrase asked again (key carried over)', not await A.query_selector('#pp'))
        await A.wait_for_selector('#mcards a', timeout=15000)
        txt = await A.evaluate("document.querySelector('#mcards a[href*=andaman]').innerText")
        chk('Andaman tile counts the 3 photos', '3 photos' in txt, txt)
        chk('Andaman tile shows a photo cover', await A.evaluate("!!document.querySelector('#mcards a[href*=andaman] img')"))
        # memories
        await A.click('#mcards a[href*=andaman]'); await A.wait_for_selector('nav button', timeout=15000); await A.wait_for_timeout(800)
        tabs = await A.evaluate("[...document.querySelectorAll('nav button')].map(b=>b.innerText.trim())")
        chk('completed trip opens read-only with Memories tab', tabs[0] == 'Memories' and 'Days' in tabs, tabs)
        m = await A.evaluate("document.getElementById('pane').innerText")
        chk('memories show 3 photos and the spend', '3\nphotos' in m.replace('\r', '') and '₹' in m, m[:400])
        chk('done count kept (2 ticks)', '2/166' in m, m[:300])
        await A.evaluate("document.querySelector('[data-a=play]').click()"); await A.wait_for_timeout(600)
        chk('slideshow plays', await A.evaluate("!!document.querySelector('#mshow img')&&document.querySelectorAll('.mbars i').length===3"))
        await A.evaluate("document.querySelector('[data-ms=\"1\"]').click()"); await A.wait_for_timeout(200)
        await A.evaluate("document.querySelector('[data-ms=x]').click()"); await A.wait_for_timeout(200)
        chk('slideshow closes', not await A.evaluate("!!document.getElementById('mshow')"))
        await A.evaluate("document.querySelector('[data-a=book1]').click()"); await A.wait_for_timeout(400)
        bk = await A.evaluate("document.getElementById('tbook')?document.getElementById('tbook').innerText:''")
        chk('trip book has all 11 days', bk.upper().count(' OCT') >= 11 and 'Imagicaa and the islands' in bk, bk[:200])
        await A.evaluate("window.print=()=>{window.__printed=1};document.querySelector('[data-a=prt]').click()")
        chk('print is called', await A.evaluate("window.__printed===1"))
        await A.evaluate("document.querySelector('[data-a=closedoc]').click()")
        # read-only: tick and edit are blocked
        await A.evaluate("document.querySelector('[data-t=today]').click()"); await A.wait_for_timeout(200)
        await A.evaluate("document.querySelector('[data-d=\"14\"]').click()"); await A.wait_for_timeout(300)
        vis = await A.evaluate("[...document.querySelectorAll('.tl .ck,.addrow,[data-edit]')].filter(e=>e.offsetParent!==null).length")
        chk('read-only hides tick, edit and add', vis == 0, vis)
        n0 = len([o for o in E.fs.calls if o[0] in ('PATCH', 'DELETE')])
        await A.evaluate("document.querySelector('.tl .ck')&&document.querySelector('.tl .ck').click()")
        await A.evaluate("document.querySelector('[data-a=add]')&&document.querySelector('[data-a=add]').click()")
        await A.wait_for_timeout(1200)
        chk('read-only sends no writes', len([o for o in E.fs.calls if o[0] in ('PATCH', 'DELETE')]) == n0)
        # photo tap previews without Change
        await A.evaluate("document.querySelector('.tl .th img').closest('.th').click()"); await A.wait_for_timeout(400)
        chk('photo preview opens, no Change button', await A.evaluate("!!document.querySelector('.viewer img')&&!document.querySelector('[data-a=phchange]')"))
        await A.evaluate("document.querySelector('[data-a=closedoc]').click()")
        # edit switch
        await A.evaluate("document.querySelector('[data-a=settings]').click()"); await A.wait_for_timeout(300)
        await A.evaluate("document.querySelector('[data-a=editsw]').click()"); await A.wait_for_timeout(500)
        tabs = await A.evaluate("[...document.querySelectorAll('nav button')].map(b=>b.innerText.trim())")
        chk('Edit switch brings back the full trip', tabs[0] == 'Today', tabs)
        await A.evaluate("document.querySelector('.tl .ck').click()"); await A.wait_for_timeout(2500)
        chk('editing sends the change', len([o for o in E.fs.calls if o[0] == 'PATCH']) > 0)
        # back to My Trips
        await A.evaluate("document.querySelector('.mtback').click()"); await A.wait_for_selector('#mpane', timeout=10000)
        chk('back link returns to My Trips', True)
        # SW: new cache only
        await A.wait_for_timeout(1500)
        keys = await A.evaluate("caches.keys()")
        chk('old cache removed, new cache in use', __import__('re').search(r"const V='([^']+)'",open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','..','sw.js')).read()).group(1) in keys and 'an-v1' not in keys, keys)
        chk('no page errors', not A.errs, A.errs)
    sys.exit(summary())
asyncio.run(main())

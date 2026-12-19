"""Offline (service worker), failures, bad data, layouts on several iPhones, dark mode, large text, random tapping."""
import asyncio, sys, os, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, PASS, ist, stage, chk, summary, setkey

async def fits(pg):
    return await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('#mpane *,#pane *')].every(e=>{const r=e.getBoundingClientRect();return r.width===0||r.right<=innerWidth+2||e.closest('.mcar,.mchips,.chips,.mstrip,.dchips,.mbars,svg,.vc,.mvc,.leaflet-container,.film')})")

async def main():
    root = stage()
    async with Env(root, 8951) as E:
        # ---------- offline: everything opens from the phone after one online visit ----------
        A = await E.phone(clock=ist(2026, 12, 14, 10, 0))
        await setkey(A, E.url); await A.goto(E.url); await A.wait_for_selector('#mcards a', timeout=15000)
        await A.wait_for_function("navigator.serviceWorker&&navigator.serviceWorker.controller!==undefined", timeout=10000)
        await A.wait_for_timeout(2500)
        await A.goto(E.url + 'trip.html?t=coorg-sample'); await A.wait_for_selector('nav button'); await A.wait_for_timeout(1500)
        await A.goto(E.url); await A.wait_for_selector('#mcards a'); await A.wait_for_timeout(1500)
        await A.ctx.set_offline(True)
        await A.reload(); await A.wait_for_timeout(2000)
        chk('offline: My Trips opens from the phone', await A.evaluate("!!document.querySelector('#mcards a')"), await A.evaluate("document.body.innerText.slice(0,200)"))
        chk('offline: small Offline badge shows', await A.evaluate("!document.getElementById('moff').hidden"))
        await A.click('#mcards a[href*=andaman]'); await A.wait_for_selector('nav button', timeout=10000); await A.wait_for_timeout(800)
        chk('offline: Andaman memories open', 'Imagicaa' in await A.evaluate("document.getElementById('pane').innerText"))
        await A.evaluate("document.querySelector('[data-t=book]').click()"); await A.wait_for_timeout(300)
        await A.evaluate("document.querySelector('[data-doc]').click()"); await A.wait_for_timeout(2500)
        chk('offline: a booking PDF opens', await A.evaluate("document.querySelector('#vc')&&document.querySelector('#vc').dataset.ready==='1'&&!!document.querySelector('#vc canvas')"))
        await A.goto(E.url + 'trip.html?t=coorg-sample'); await A.wait_for_timeout(2000)
        chk('offline: the sample trip opens with its design', await A.evaluate("!!document.querySelector('nav button')&&(!!document.getElementById('tripcss')||[...document.styleSheets].some(s=>(s.href||'').endsWith('travel.css')&&s.cssRules.length>50))"))
        for t in ['pass', 'family', 'kit', 'trips']:
            await A.goto(E.url); await A.wait_for_timeout(800)
        chk('offline: no errors', not A.errs, A.errs[:3])
        await A.ctx.close()
        # ---------- Firestore refuses, or is down ----------
        E.fs.deny = True
        B = await E.phone(clock=ist(2026, 12, 14, 10, 0))
        await setkey(B, E.url); await B.goto(E.url); await B.wait_for_selector('#mcards a', timeout=15000); await B.wait_for_timeout(1500)
        chk('sharing blocked: home still works and says so', await B.evaluate("document.getElementById('msync').className.includes('bad')"))
        await B.click('[data-tab=kit]'); await B.evaluate("document.querySelector('.scenic[data-a=tpl]').click()"); await B.fill('#tn', 'X'); await B.fill('#ti', 'a'); await B.evaluate("document.querySelector('[data-a=tsave]').click()"); await B.wait_for_timeout(500)
        chk('sharing blocked: edits still saved on the phone', 'X' in await B.evaluate("document.querySelector('.mkit').innerText"))
        chk('sharing blocked: no errors', not B.errs, B.errs[:3]); E.fs.deny = False; await B.ctx.close()
        E.fs.down = True
        C = await E.phone(clock=ist(2026, 12, 14, 10, 0))
        await setkey(C, E.url); await C.goto(E.url); await C.wait_for_selector('#mcards a', timeout=15000); await C.wait_for_timeout(1500)
        await C.click('[data-tab=family]'); await C.evaluate("document.querySelectorAll('.mperson')[0].click()"); await C.fill('#pn', 'Venky'); await C.evaluate("document.querySelector('[data-a=psave]').click()"); await C.wait_for_timeout(600)
        ob = await C.evaluate("__home.OB.length")
        chk('server down: change waits in the outbox', ob >= 1, ob)
        E.fs.down = False; await C.evaluate("__home.flush()"); await C.wait_for_timeout(2500)
        chk('server back: outbox sent', await C.evaluate("__home.OB.length") == 0)
        chk('server down/up: no errors', not C.errs, C.errs[:3]); await C.ctx.close()
        # ---------- bad data on the phone and on the site ----------
        D = await E.phone(clock=ist(2026, 12, 14, 10, 0))
        await setkey(D, E.url)
        await D.evaluate("""new Promise(r=>{const q=indexedDB.open('mytrips');q.onsuccess=()=>{const t=q.result.transaction('kv','readwrite');const s=t.objectStore('kv');
          s.put('not-encrypted','f_fam');s.put({x:1},'f_kit');s.put('garbage','tripdef:coorg-sample');s.put(42,'f_ob');t.oncomplete=()=>r(1)}})""")
        await D.evaluate("localStorage.setItem('mt_rates','{bad');localStorage.setItem('mt_tab','nope')")
        await D.goto(E.url); await D.wait_for_selector('#mcards a', timeout=15000); await D.wait_for_timeout(1200)
        chk('corrupt phone data: home still opens', await D.evaluate("!!document.querySelector('#mcards a')"))
        for t in ['pass', 'family', 'kit']:
            await D.click(f'[data-tab={t}]'); await D.wait_for_timeout(250)
        chk('corrupt phone data: every tab draws', not D.errs, D.errs[:3])
        open(root + '/trips.json', 'w').write('{not json')
        await D.evaluate("localStorage.setItem('mt_tab','trips')")
        await D.goto(E.url)
        try: await D.wait_for_selector('#mcards a', timeout=15000)
        except Exception: print('DBG', await D.evaluate("document.body.innerText.slice(0,300)"), D.errs, D.url)
        await D.wait_for_timeout(1000)
        chk('broken trips.json: home still opens with the saved list', await D.evaluate("!!document.querySelector('#mcards a')"))
        open(root + '/trips.json', 'w').write(json.dumps([{"id": "coorg-sample", "file": "t-coorg-sample.bin", "css": "t-coorg-sample.css", "sample": True}, {"id": "missing", "file": "t-missing.bin"}]))
        await D.goto(E.url); await D.wait_for_selector('#mcards a', timeout=15000); await D.wait_for_timeout(1000)
        chk('a listed trip file that is missing is skipped', not D.errs, D.errs[:3])
        await D.goto(E.url + 'trip.html?t=missing'); await D.wait_for_timeout(1500)
        chk('opening a missing trip shows a friendly message', 'could not open' in (await D.evaluate("document.body.innerText")).lower())
        await D.goto(E.url + 'trip.html?t=<script>'); await D.wait_for_timeout(1500)
        chk('a strange trip link is harmless', not D.errs, D.errs[:3])
        await D.ctx.close()
        # wrong passphrase / lock
        W = await E.phone()
        await W.goto(E.url); await W.wait_for_selector('#pp'); await W.fill('#pp', 'wrong-pass'); await W.click('#pb'); await W.wait_for_timeout(2500)
        chk('wrong passphrase is refused', 'did not work' in await W.evaluate("document.body.innerText"))
        await W.fill('#pp', PASS.upper()); await W.click('#pb'); await W.wait_for_selector('#mcards a', timeout=15000)
        chk('passphrase in capitals still works', True)
        await W.goto(E.url + 'trip.html?t=andaman'); await W.wait_for_selector('nav button')
        await W.evaluate("document.querySelector('[data-a=settings]').click()"); await W.wait_for_timeout(200)
        await W.evaluate("document.querySelector('[data-a=lock]').click()"); await W.wait_for_timeout(2000)
        chk('lock from a trip returns to the passphrase screen', await W.evaluate("!!document.getElementById('pp')"))
        await W.ctx.close()
        # ---------- layouts ----------
        for dev in ['iPhone SE', 'iPhone 14', 'iPhone 15 Pro Max']:
            for scheme in ['light', 'dark']:
                for fs in ['m', 'xl']:
                    L = await E.phone(device=dev, clock=ist(2027, 2, 13, 11, 0))
                    await L.emulate_media(color_scheme=scheme)
                    await setkey(L, E.url); await L.evaluate("(f)=>localStorage.setItem('an_fs',f)", fs)
                    await L.goto(E.url); await L.wait_for_selector('#mnav button', timeout=15000); await L.wait_for_timeout(500)
                    ok = True; bad = []
                    for t in ['trips', 'pass', 'family', 'kit']:
                        await L.click(f'[data-tab={t}]'); await L.wait_for_timeout(200)
                        if not await fits(L): ok = False; bad.append(t)
                    for t in ['andaman', 'coorg-sample']:
                        await L.goto(E.url + 'trip.html?t=' + t); await L.wait_for_selector('nav button'); await L.wait_for_timeout(500)
                        for tb in [x for x in await L.evaluate("[...document.querySelectorAll('nav button')].map(b=>b.dataset.t)")]:
                            await L.evaluate("(t)=>document.querySelector('[data-t='+t+']').click()", tb); await L.wait_for_timeout(150)
                            if not await fits(L): ok = False; bad.append(t + ':' + tb)
                    if dev == 'iPhone SE' and scheme == 'dark' and fs == 'm':
                        await L.evaluate("localStorage.setItem('mt_tab','trips')"); await L.goto(E.url); await L.wait_for_selector('#mcards a'); await L.screenshot(path=SHOTS + '/dark_home.png')
                        await L.goto(E.url + 'trip.html?t=coorg-sample'); await L.wait_for_selector('nav button'); await L.wait_for_timeout(400); await L.screenshot(path=SHOTS + '/dark_sample.png')
                    chk(f'layout fits: {dev}, {scheme}, text {fs}', ok and not L.errs, (bad, L.errs[:2]))
                    await L.ctx.close()
        # ---------- random tapping across home and trips ----------
        for seed in (1, 2, 3):
            random.seed(seed)
            M = await E.phone(clock=random.choice([ist(2026, 12, 14, 10, 0), ist(2027, 2, 13, 8, 0), ist(2027, 3, 5, 9, 0)]))
            await setkey(M, E.url); await M.goto(E.url); await M.wait_for_selector('#mnav button', timeout=15000)
            M.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
            for i in range(160):
                try:
                    r = random.random()
                    if r < .05:
                        await M.ctx.set_offline(random.random() < .5)
                    elif r < .1:
                        await M.goto(E.url + random.choice(['', 'trip.html?t=andaman', 'trip.html?t=coorg-sample'])); await M.wait_for_timeout(700)
                    else:
                        els = await M.query_selector_all("button:not([data-a=lock]):not([data-a=reload]):not([data-a=pdel]):not([data-a=tdel]):not([data-a=vdel]):not([data-a=udel]),[data-tab],[data-t],[data-d],#mcards a,.mtback")
                        vis = [e for e in els if await e.is_visible()]
                        if vis:
                            e = random.choice(vis)
                            tag = await e.evaluate("e=>e.tagName")
                            if tag == 'A':
                                await e.click(timeout=2000); await M.wait_for_timeout(600)
                            else:
                                await e.evaluate("e=>e.click()"); await M.wait_for_timeout(120)
                            if random.random() < .25:
                                await M.evaluate("(document.querySelector('[data-a=close]')||document.querySelector('[data-a=closedoc]')||{click(){}}).click()")
                except Exception as ex:
                    m = str(ex)
                    if not any(x in m for x in ('Timeout', 'detached', 'Execution context', 'navigation', 'closed', 'not attached', 'outside of the viewport')):
                        M.errs.append('harness:' + m[:120])
            chk(f'random tapping seed {seed}: no errors', not M.errs, M.errs[:3])
            await M.ctx.close()
    sys.exit(summary())
asyncio.run(main())

"""Two phones: family, kit, documents vault, imported trip, new-trip money and lists, efficient sync."""
import asyncio, sys, os, io, json, base64, secrets
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import SHOTS, Env, PASS, ist, stage, chk, summary, setkey, RAWKEY
from PIL import Image
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

K = base64.b64decode(RAWKEY)
def seal(b):
    iv = secrets.token_bytes(12); return iv + AESGCM(K).encrypt(iv, b, None)
def png(col, w=400, h=300):
    b = io.BytesIO(); Image.new('RGB', (w, h), col).save(b, 'PNG'); return b.getvalue()

GOA = {"id": "goa-test", "meta": {"title": "Goa test trip", "short": "Goa", "places": {"hyd": {"n": "Hyderabad", "la": 17.385, "lo": 78.487, "st": "Telangana"}, "goa": {"n": "Goa", "la": 15.49, "lo": 73.82, "st": "Goa", "sea": True}}, "home": "hyd"},
       "days": [{"n": 1, "date": "2027-03-05", "title": "Fly to Goa", "places": ["hyd", "goa"], "items": [{"id": "g1-0900", "t": "09:00", "x": "Flight to Goa", "g": [], "docs": []}]},
                {"n": 2, "date": "2027-03-06", "title": "Beach day", "places": ["goa"], "items": [{"id": "g2-1000", "t": "10:00", "x": "Calangute beach", "g": [], "docs": []}]}],
       "book": [], "docs": []}

async def shell(pg, url):
    await setkey(pg, url); await pg.goto(url); await pg.wait_for_selector('#mnav button', timeout=15000); await pg.wait_for_timeout(700)

async def rates(route):
    await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body=json.dumps({'base': 'INR', 'rates': {'USD': 0.012, 'EUR': 0.011}}))

async def main():
    root = stage()
    open(root + '/goa.mytrip', 'wb').write(seal(json.dumps(GOA).encode()))
    async with Env(root, 8941) as E:
        E.ext = {'frankfurter': rates}
        A = await E.phone(clock=ist(2027, 2, 13, 11, 0)); B = await E.phone(clock=ist(2027, 2, 13, 11, 0), device='iPhone SE')
        await shell(A, E.url); await shell(B, E.url)
        # ---------- family ----------
        await A.click('[data-tab=family]'); await A.wait_for_timeout(300)
        ppl = await A.evaluate("[...document.querySelectorAll('.mperson b')].map(e=>e.innerText)")
        chk('family is pre-filled from the Andaman trip', ppl[:3] == ['Venkatesh', 'Prathyusha', 'Kiana'], ppl)
        await A.evaluate("document.querySelectorAll('.mperson')[2].click()"); await A.wait_for_timeout(200)
        await A.fill('#pd', '2021-05-20'); await A.evaluate("document.querySelector('[data-a=psave]').click()"); await A.wait_for_timeout(400)
        kid = await A.evaluate("document.querySelectorAll('.mperson small')[2].innerText")
        chk('child age is worked out from date of birth', kid == '5 years old', kid)
        await A.evaluate("document.querySelectorAll('.mperson')[1].click()"); await A.wait_for_timeout(200)
        await A.fill('#pn', 'Priya'); await A.fill('#pd', '1990-03-10'); await A.evaluate("document.querySelector('[data-a=psave]').click()"); await A.wait_for_timeout(400)
        mum = await A.evaluate("document.querySelectorAll('.mperson small')[1].innerText")
        chk('adult age is worked out from date of birth', mum == '36 years old', mum)
        await A.evaluate("document.querySelector('.mlink[data-a=person]').click()"); await A.wait_for_timeout(200)
        await A.evaluate("document.querySelector('[data-a=psave]').click()"); await A.wait_for_timeout(200)
        chk('a person needs a name', await A.evaluate("!document.getElementById('pe').hidden"))
        await A.fill('#pn', 'Nani'); await A.select_option('#pr', 'senior'); await A.evaluate("document.querySelector('[data-a=psave]').click()"); await A.wait_for_timeout(400)
        # vault doc with expiry soon
        await A.evaluate("document.querySelector('[data-a=vadd]').click()"); await A.wait_for_timeout(200)
        await A.fill('#vn', 'Kiana Aadhaar'); await A.fill('#ve', '2027-04-01')
        async with A.expect_file_chooser() as fc:
            await A.evaluate("document.querySelector('[data-a=vpick]').click()")
        f = await fc.value; await f.set_files(files=[{'name': 'aadhaar.png', 'mimeType': 'image/png', 'buffer': png('orange')}]); await A.wait_for_timeout(1500)
        v = await A.evaluate("document.querySelector('.mvault').innerText")
        chk('vault document saved', 'Kiana Aadhaar' in v, v)
        al = await A.evaluate("(document.querySelector('.malert')||{innerText:''}).innerText")
        chk('expiry alert shown', 'expires' in al.lower(), al)
        # ---------- kit ----------
        await A.click('[data-tab=kit]'); await A.wait_for_timeout(300)
        n0 = await A.evaluate("document.querySelectorAll('.mkt').length")
        chk('kit is seeded with 7 lists', n0 == 7, n0)
        await A.evaluate("document.querySelector('.scenic[data-a=tpl]').click()"); await A.wait_for_timeout(200)
        await A.fill('#tn', 'Goa beach bag'); await A.fill('#ti', 'Towels\nSunscreen\n\nFlip flops'); await A.evaluate("document.querySelector('[data-a=tsave]').click()"); await A.wait_for_timeout(400)
        chk('new kit list saved, blank lines dropped', await A.evaluate("[...document.querySelectorAll('.mkt')].some(e=>e.innerText.includes('Goa beach bag')&&e.innerText.includes('3 items'))"))
        cx = await A.evaluate("document.getElementById('cxo').innerText")
        await A.wait_for_timeout(1200)
        await A.click('[data-tab=pass]'); await A.click('[data-tab=kit]'); await A.wait_for_timeout(300)
        cx = await A.evaluate("document.getElementById('cxo').innerText")
        chk('currency helper converts with fetched rates', '₹8,333' in cx or '₹8,334' in cx, cx)
        # ---------- import a trip file ----------
        await A.click('[data-tab=trips]'); await A.wait_for_timeout(200)
        await A.evaluate("document.querySelector('[data-a=import]').click()"); await A.wait_for_timeout(200)
        async with A.expect_file_chooser() as fc:
            await A.evaluate("document.querySelector('[data-a=ipick]').click()")
        f = await fc.value; await f.set_files(files=[{'name': 'goa.mytrip', 'mimeType': 'application/octet-stream', 'buffer': open(root + '/goa.mytrip', 'rb').read()}]); await A.wait_for_timeout(2500)
        t = await A.evaluate("document.getElementById('mpane').innerText")
        chk('imported trip shows as coming up with a countdown', 'Goa test trip'.upper() in t.upper() and ('COMING UP' in t.upper() or 'UPCOMING' in t.upper()), t[:500])
        # bad file
        await A.evaluate("document.querySelector('[data-a=import]').click()"); await A.wait_for_timeout(200)
        async with A.expect_file_chooser() as fc:
            await A.evaluate("document.querySelector('[data-a=ipick]').click()")
        f = await fc.value; await f.set_files(files=[{'name': 'x.mytrip', 'mimeType': 'application/octet-stream', 'buffer': b'garbage' * 10}]); await A.wait_for_timeout(800)
        chk('a bad trip file is refused politely', 'not a trip file' in (await A.evaluate("(document.getElementById('ie')||{innerText:''}).innerText")))
        await A.evaluate("document.querySelector('[data-a=close]').click()")
        await A.wait_for_timeout(2500)
        # ---------- phone B receives everything ----------
        await B.evaluate("__home.pull()"); await B.wait_for_timeout(2500); await B.evaluate("__home.refreshTrips()"); await B.wait_for_timeout(1500)
        await B.click('[data-tab=family]'); await B.wait_for_timeout(300)
        bp = await B.evaluate("document.querySelector('.mpeople').innerText")
        chk('partner phone gets the family changes', 'Priya' in bp and 'Nani' in bp and '5 years old' in bp, bp)
        bv = await B.evaluate("document.querySelector('.mvault').innerText")
        chk('partner phone gets the vault document', 'Kiana Aadhaar' in bv and 'not on this phone' not in bv, bv)
        await B.evaluate("document.querySelector('.mdoc').click()"); await B.wait_for_timeout(600)
        chk('partner can open the document offline-ready copy', await B.evaluate("!!document.querySelector('.mvc img')"))
        await B.evaluate("document.querySelector('[data-a=close]').click()")
        await B.click('[data-tab=kit]'); await B.wait_for_timeout(200)
        chk('partner phone gets the kit list', 'Goa beach bag' in await B.evaluate("document.querySelector('.mkit').innerText"))
        await B.click('[data-tab=trips]'); await B.wait_for_timeout(200)
        chk('partner phone gets the imported trip', 'GOA TEST TRIP' in (await B.evaluate("document.getElementById('mpane').innerText")).upper())
        # ---------- a third phone joins later: it must not overwrite the family with starter data ----------
        Cp = await E.phone(clock=ist(2027, 2, 13, 11, 0))
        await shell(Cp, E.url); await Cp.wait_for_timeout(3000); await Cp.evaluate("__home.pull()"); await Cp.wait_for_timeout(2500)
        await Cp.click('[data-tab=family]'); await Cp.wait_for_timeout(300)
        chk('a phone that joins later gets the real family', 'Priya' in await Cp.evaluate("document.querySelector('.mpeople').innerText"))
        await A.evaluate("__home.pull()"); await A.wait_for_timeout(2500)
        chk('the first phone keeps its family after the new phone joins', any(p['name'] == 'Priya' for p in await A.evaluate("__home.F.fam.people")))
        chk('the kit is not replaced by starter lists', any(t['name'] == 'Goa beach bag' for t in await A.evaluate("__home.F.kit.templates")))
        await Cp.ctx.close()
        # ---------- both phones add a document at the same time: both must survive ----------
        E.fs.down = True
        for P, nm, col in ((A, 'Passport A', 'red'), (B, 'Passport B', 'blue')):
            await P.click('[data-tab=family]'); await P.wait_for_timeout(200)
            await P.evaluate("document.querySelector('[data-a=vadd]').click()"); await P.wait_for_timeout(200); await P.fill('#vn', nm)
            async with P.expect_file_chooser() as fc:
                await P.evaluate("document.querySelector('[data-a=vpick]').click()")
            f = await fc.value; await f.set_files(files=[{'name': 'p.png', 'mimeType': 'image/png', 'buffer': png(col)}]); await P.wait_for_timeout(1200)
        E.fs.down = False
        for _ in range(2):
            for P in (A, B):
                await P.evaluate("__home.flush()"); await P.wait_for_timeout(1500); await P.evaluate("__home.pull()"); await P.wait_for_timeout(1500)
        for P, who in ((A, 'A'), (B, 'B')):
            await P.click('[data-tab=kit]'); await P.click('[data-tab=family]'); await P.wait_for_timeout(300)
            v = await P.evaluate("document.querySelector('.mvault').innerText")
            chk('documents added on both phones at once both survive (phone %s)' % who, 'Passport A' in v and 'Passport B' in v and 'Kiana Aadhaar' in v, v)
        # ---------- passport ----------
        await A.click('[data-tab=pass]'); await A.wait_for_timeout(300)
        P = await A.evaluate("__home.passport()")
        chk('passport counts finished trips only (upcoming excluded)', P['trips'] == 2 and P['flights'] == 3 and P['ferries'] == 3 and P['days'] == 16, {k: P[k] for k in ('trips', 'flights', 'ferries', 'days', 'km')})
        chk('passport distance is sensible (5,000 to 7,000 km)', 5000 <= P['km'] <= 7000, P['km'])
        chk('badges earned (island hopper, early bird, ferry captain)', all(b['ok'] for b in P['badges'] if b['n'] in ('Island hopper', 'Early bird', 'Ferry captain')))
        chk('map drawn', await A.evaluate("!!document.querySelector('.pmap circle')"))
        # ---------- new trip engine (sample, live day) ----------
        await A.goto(E.url + 'trip.html?t=coorg-sample'); await A.wait_for_selector('nav button', timeout=15000); await A.wait_for_timeout(1000)
        await B.goto(E.url + 'trip.html?t=coorg-sample'); await B.wait_for_selector('nav button', timeout=15000); await B.wait_for_timeout(1000)
        await A.evaluate("document.querySelector('[data-t=book]').click()"); await A.wait_for_timeout(1200)
        fd = await A.evaluate("document.getElementById('pane').innerText")
        chk('trip Bookings shows family documents', 'family documents' in fd.lower() and 'Kiana Aadhaar' in fd, fd[:600])
        await A.evaluate("document.querySelector('[data-a=fdoc]').click()"); await A.wait_for_timeout(600)
        chk('family document opens inside the trip', await A.evaluate("!!document.querySelector('.viewer img')"))
        await A.evaluate("document.querySelector('[data-a=closedoc]').click()")
        # money: payer + currency
        await A.evaluate("document.querySelector('[data-t=money]').click()"); await A.wait_for_timeout(800)
        await A.evaluate("document.querySelector('[data-t=list]').click()"); await A.evaluate("document.querySelector('[data-t=money]').click()"); await A.wait_for_timeout(500)
        opts = await A.evaluate("[...document.querySelectorAll('#expb option')].map(o=>o.value)")
        chk('payers come from the family adults', opts[:2] == ['Venkatesh', 'Priya'], opts)
        await A.fill('#exa', '20'); await A.select_option('#excur', 'USD'); await A.select_option('#expb', 'Priya'); await A.fill('#exn', 'Coffee tasting')
        await A.evaluate("document.querySelector('#exf button').click()"); await A.wait_for_timeout(400)
        await A.fill('#exa', '500'); await A.select_option('#excur', 'INR'); await A.select_option('#expb', 'Venkatesh'); await A.evaluate("document.querySelector('#exf button').click()"); await A.wait_for_timeout(400)
        m = await A.evaluate("document.getElementById('pane').innerText")
        chk('foreign amount converted to rupees', '₹1,667' in m and 'USD 20' in m, m[-700:])
        chk('who-paid split worked out', 'Venkatesh gives Priya ₹584' in m or 'Venkatesh gives Priya ₹583' in m, m[-400:])
        # lists from kit
        await A.evaluate("document.querySelector('[data-t=list]').click()"); await A.wait_for_timeout(300)
        await A.evaluate("document.querySelector('[data-a=kitadd]').click()"); await A.wait_for_timeout(500)
        await A.evaluate("[...document.querySelectorAll('[data-a=kitgo]')].find(b=>b.innerText.includes('Goa beach bag')).click()"); await A.wait_for_timeout(400)
        chk('kit list copied into the trip', 'Goa beach bag' in await A.evaluate("document.getElementById('pane').innerText"))
        await A.evaluate("document.querySelector('.kitl input').click()"); await A.wait_for_timeout(3000)
        await B.evaluate("__app.poll(true)"); await B.wait_for_timeout(2000)
        await B.evaluate("document.querySelector('[data-t=list]').click()"); await B.wait_for_timeout(400)
        bl = await B.evaluate("[document.getElementById('pane').innerText.includes('Goa beach bag'), !!(document.querySelector('.kitl input')||{}).checked]")
        chk('partner phone gets the list and the tick', bl == [True, True], bl)
        await B.evaluate("document.querySelector('[data-t=money]').click()"); await B.wait_for_timeout(400)
        chk('partner phone gets the expenses', 'Coffee tasting' in await B.evaluate("document.getElementById('pane').innerText"))
        # efficient polling: idle reads
        r0 = E.fs.reads; await A.wait_for_timeout(26000); r1 = E.fs.reads
        chk('idle sync uses the 1-read beacon (few reads in 26 s)', r1 - r0 <= 12, r1 - r0)
        # B edits, A sees within the beacon cycle
        await B.evaluate("document.querySelector('[data-t=today]').click()"); await B.wait_for_timeout(300)
        await B.evaluate("document.querySelector('.tl .ck').click()"); await B.wait_for_timeout(2500)
        await A.evaluate("document.querySelector('[data-t=today]').click()"); await A.wait_for_timeout(14000)
        chk('a change on the other phone arrives through the beacon', await A.evaluate("document.querySelector('.tl li').classList.contains('done')"))
        chk('no page errors on A', not A.errs, A.errs[:3]); chk('no page errors on B', not B.errs, B.errs[:3])
    sys.exit(summary())
asyncio.run(main())

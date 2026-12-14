"""Documents vault from the Andaman trip: personal documents are copied, trip papers are left in the trip."""
import asyncio, sys, os, json, base64, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import Env, ist, stage, setkey, chk, summary, RAWKEY
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

RAW = base64.b64decode(RAWKEY)
ANID = hashlib.sha256(RAW + b'trip').hexdigest()[:32]
PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
PDF = base64.b64encode(b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF').decode()
def url(name, pdf=False):
    from urllib.parse import quote
    return ('data:application/pdf;name=%s;base64,%s' if pdf else 'data:image/png;name=%s;base64,%s') % (quote(name), PDF if pdf else PNG)
LOCAL = {'ud-a1': url('Aadhaar card', True), 'ud-a2': url('Passport'), 'ud-a3': url('IndiGo boarding pass 6E 802', True),
         'ud-a4': url('Makruzz ferry ticket', True), 'ud-a5': url('Kiana vaccination record'), 'ud-a6': url('Photo 12 Oct 10:11'),
         'ud-a7': url('Hotel booking', True)}
REMOTE = {'ud-r1': url('Prathyusha PAN card'), 'ud-r2': url('Nautika ferry ticket', True)}

def seal(o):
    iv = os.urandom(12)
    return base64.b64encode(iv + AESGCM(RAW).encrypt(iv, json.dumps(o).encode(), None)).decode()

SEED = """(ph)=>new Promise(r=>{const q=indexedDB.open('an-trip',1);q.onupgradeneeded=()=>{const d=q.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};
 q.onsuccess=()=>{const t=q.result.transaction('ph','readwrite');for(const k in ph)t.objectStore('ph').put(ph[k],k);t.oncomplete=()=>{q.result.close();r(1)}}})"""
NAMES = "Object.values(window.__home.F.vault.docs).filter(d=>!d.del).map(d=>d.name+'|'+(d.owner||'')).sort()"

async def main():
    root = stage()
    async with Env(root, 8974) as E:
        for id, u in REMOTE.items():
            E.fs.docs['trips/%s/photos/%s' % (ANID, id)] = {'fields': {'ct': {'stringValue': seal({'img': u})}, 'at': {'integerValue': '1'}, 'by': {'stringValue': 'x'}},
                                                            'createTime': '2026-10-01T00:00:00Z', 'updateTime': '2026-10-01T00:00:00Z'}
        A = await E.phone(clock=ist(2026, 12, 15, 10, 0))
        await setkey(A, E.url); await A.evaluate(SEED, LOCAL)
        await A.evaluate("localStorage.setItem('mt_tab','family')")
        await A.goto(E.url); await A.wait_for_selector('.mvault'); await A.wait_for_timeout(2500)
        got = await A.evaluate(NAMES)
        want = sorted(['Aadhaar card|', 'Passport|', 'Kiana vaccination record|Kiana', 'Prathyusha PAN card|Prathyusha'])
        chk('personal documents copied, with the right owner', got == want, got)
        chk('tickets, boarding passes and hotel bookings left out', not any(x for x in got if 'ticket' in x.lower() or 'boarding' in x.lower() or 'hotel' in x.lower()))
        chk('unclear document left out automatically', not any('Photo 12' in x for x in got))
        txt = await A.evaluate("document.querySelector('.mvault').innerText")
        chk('vault shows them on the Family page', 'Aadhaar card' in txt and 'from Andaman trip' in txt, txt[:300])
        chk('copies are shared to the family space', sum(1 for p in E.fs.docs if '/photos/vault-an-' in p) == 4, [p for p in E.fs.docs if 'vault' in p])
        chk('the Andaman trip is not changed', await A.evaluate("new Promise(r=>{const q=indexedDB.open('an-trip');q.onsuccess=()=>{const t=q.result.transaction('ph').objectStore('ph').getAllKeys();t.onsuccess=()=>r(t.result.length)}})") == len(LOCAL))
        # open one
        await A.click('[data-a=vdoc]'); await A.wait_for_timeout(600)
        chk('a copied document opens', await A.evaluate("!!document.querySelector('.mview')"))
        await A.evaluate("document.querySelector('.mview [data-a=close]').click()")
        # second phone: sees the same four, no duplicates even though it has its own copies of the trip documents
        B = await E.phone(clock=ist(2026, 12, 15, 10, 5))
        await setkey(B, E.url); await B.evaluate(SEED, LOCAL); await B.evaluate("localStorage.setItem('mt_tab','family')")
        await B.goto(E.url); await B.wait_for_selector('.mvault'); await B.wait_for_timeout(2500)
        chk('second phone: same documents, no duplicates', await B.evaluate(NAMES) == want, await B.evaluate(NAMES))
        chk('second phone: the files arrived', await B.evaluate("Object.keys(window.__home.F.vault.docs).every(k=>document.body.innerText.includes('not on this phone yet')===false)"))
        # delete one on A; it must not come back on reload on either phone
        await A.evaluate("document.querySelector('[data-a=vdoc]').click()"); await A.wait_for_timeout(400)
        nm = await A.evaluate("document.querySelector('.mview header b').textContent")
        await A.evaluate("document.querySelector('[data-a=vdel]').click()"); await A.evaluate("document.querySelector('[data-a=vdel]')&&document.querySelector('[data-a=vdel]').click()"); await A.wait_for_timeout(800)
        await A.reload(); await A.wait_for_selector('.mvault'); await A.wait_for_timeout(2500)
        chk('a document deleted from the vault is not brought back', nm not in ' '.join(await A.evaluate(NAMES)), (nm, await A.evaluate(NAMES)))
        await B.reload(); await B.wait_for_selector('.mvault'); await B.wait_for_timeout(2500)
        chk('...nor on the other phone', nm not in ' '.join(await B.evaluate(NAMES)), await B.evaluate(NAMES))
        # by hand: the sheet lists trip papers separately and lets you add the unclear one
        await A.click('[data-a=anvault]'); await A.wait_for_selector('[data-an]', timeout=8000)
        rows = await A.evaluate("[...document.querySelectorAll('[data-an]')].map(c=>({n:c.closest('label').querySelector('b').textContent,c:c.checked,d:c.disabled}))")
        r = {x['n']: x for x in rows}
        chk('sheet lists all nine Andaman documents', len(rows) == 9, rows)
        chk('trip papers are not ticked', not r['Makruzz ferry ticket']['c'] and not r['Hotel booking']['c'])
        chk('documents already in the vault are marked', r['Aadhaar card']['d'] or r['Passport']['d'])
        await A.evaluate("[...document.querySelectorAll('[data-an]')].find(c=>c.closest('label').innerText.includes('Photo 12')).click()")
        await A.click('[data-a=anadd]'); await A.wait_for_timeout(800)
        chk('ticked unclear document is added', any('Photo 12' in x for x in await A.evaluate(NAMES)))
        chk('no page errors', not A.errs and not B.errs, (A.errs, B.errs))
    summary()
asyncio.run(main())

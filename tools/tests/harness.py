"""Shared test harness: static server, in-memory Firestore mock, fake clock, helpers."""
import asyncio, json, threading, time, re, os, functools, http.server, socketserver, calendar, itertools
from urllib.parse import urlparse, parse_qs, unquote
from playwright.async_api import async_playwright

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PASS = os.environ.get('MYTRIPS_PASS', '').strip()
if not PASS:
    raise SystemExit('Set MYTRIPS_PASS to the family passphrase (never commit it).')
SHOTS = os.environ.get('MYTRIPS_SHOTS', '/tmp/mytrips-shots'); os.makedirs(SHOTS, exist_ok=True)

# ---------------- static server ----------------
class _Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

def serve(root, port):
    h = functools.partial(_Q, directory=root)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    s = socketserver.ThreadingTCPServer(('127.0.0.1', port), h)
    t = threading.Thread(target=s.serve_forever, daemon=True); t.start()
    return s

# ---------------- Firestore mock ----------------
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
class FS:
    def __init__(self):
        self.docs = {}  # path -> {'fields':..., 'updateTime':..., 'createTime':...}
        self.n = itertools.count(1)
        self.reads = 0; self.writes = 0
        self.down = False  # simulate outage
        self.deny = False
        self.calls = []
    def ts(self):
        i = next(self.n)
        return '2026-12-01T00:00:%02d.%06dZ' % (i // 1000000 % 60, i % 1000000)
    async def handle(self, route):
        req = route.request
        if req.method == 'OPTIONS':
            return await route.fulfill(status=204, headers=CORS)
        if self.down:
            return await route.abort()
        u = urlparse(req.url)
        m = re.search(r'/documents/(.*)$', u.path)
        path = unquote(m.group(1)) if m else ''
        qs = parse_qs(u.query)
        self.calls.append((req.method, path))
        if self.deny:
            return await route.fulfill(status=403, headers=CORS, content_type='application/json', body=json.dumps({'error': {'status': 'PERMISSION_DENIED', 'message': 'denied'}}))
        parts = path.split('/')
        def doc_json(p, d, mask=None):
            f = d['fields']
            if mask is not None:
                f = {k: v for k, v in f.items() if k in mask}
            return {'name': 'projects/x/databases/(default)/documents/' + p, 'fields': f, 'createTime': d['createTime'], 'updateTime': d['updateTime']}
        if req.method == 'GET':
            if len(parts) % 2 == 1:  # collection
                pre = path + '/'
                items = sorted([(p, d) for p, d in self.docs.items() if p.startswith(pre) and '/' not in p[len(pre):]])
                size = int(qs.get('pageSize', ['300'])[0]); tok = int(qs.get('pageToken', ['0'])[0])
                mask = qs.get('mask.fieldPaths')
                page = items[tok:tok + size]
                self.reads += max(1, len(page))
                body = {'documents': [doc_json(p, d, mask) for p, d in page]} if page else {}
                if tok + size < len(items): body['nextPageToken'] = str(tok + size)
                return await route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(body))
            self.reads += 1
            d = self.docs.get(path)
            if not d:
                return await route.fulfill(status=404, headers=CORS, content_type='application/json', body=json.dumps({'error': {'code': 404, 'status': 'NOT_FOUND'}}))
            return await route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(doc_json(path, d)))
        if req.method == 'PATCH':
            ex = self.docs.get(path)
            if 'currentDocument.exists' in qs:
                want = qs['currentDocument.exists'][0] == 'true'
                if bool(ex) != want:
                    return await route.fulfill(status=400, headers=CORS, content_type='application/json', body=json.dumps({'error': {'status': 'FAILED_PRECONDITION', 'message': 'precondition'}}))
            if 'currentDocument.updateTime' in qs:
                if not ex or ex['updateTime'] != qs['currentDocument.updateTime'][0]:
                    return await route.fulfill(status=400, headers=CORS, content_type='application/json', body=json.dumps({'error': {'status': 'FAILED_PRECONDITION', 'message': 'precondition'}}))
            body = json.loads(req.post_data or '{}')
            ts = self.ts()
            d = {'fields': body.get('fields', {}), 'updateTime': ts, 'createTime': ex['createTime'] if ex else ts}
            self.docs[path] = d; self.writes += 1
            return await route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(doc_json(path, d)))
        if req.method == 'DELETE':
            self.docs.pop(path, None); self.writes += 1
            return await route.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
        return await route.fulfill(status=400, headers=CORS, body='{}')

def fake_clock(ms):
    """Shift Date so that 'now' starts at ms (UTC epoch ms) and keeps ticking."""
    return ("(()=>{const R=Date,off=%d-R.now();class D extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+off)}static now(){return R.now()+off}};window.Date=D})()" % ms)

def ist(y, mo, d, h=9, mi=0):
    return calendar.timegm((y, mo, d, h, mi, 0)) * 1000 - 19800000

AUDIO_MOCK = """(()=>{class G{constructor(){this.gain={value:1,setValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}}connect(){}}
class O{constructor(){this.frequency={value:0};this.type='sine'}connect(){}start(){window.__tones=(window.__tones||0)+1}stop(){}}
class F{constructor(){this.frequency={value:0};this.type=''}connect(){}}
class AC{constructor(){this.state='running';this.currentTime=0;this.destination={}}createGain(){return new G()}createOscillator(){return new O()}createBiquadFilter(){return new F()}resume(){return Promise.resolve()}}
window.AudioContext=AC;window.webkitAudioContext=AC})()"""

class Env:
    """One browser + shared Firestore mock."""
    def __init__(self, root, port):
        self.root = root; self.port = port; self.url = 'http://127.0.0.1:%d/' % port
        self.fs = FS(); self.srv = None; self.pw = None; self.br = None
        self.weather = None  # optional handler
    async def __aenter__(self):
        self.srv = serve(self.root, self.port)
        self.pw = await async_playwright().start()
        self.br = await self.pw.chromium.launch()
        return self
    async def __aexit__(self, *a):
        try: await self.br.close()
        except Exception: pass
        try: await self.pw.stop()
        except Exception: pass
        self.srv.shutdown(); self.srv.server_close()
    async def phone(self, device='iPhone 14', clock=None, init=None, geo=None, offline=False, storage=None):
        dev = dict(self.pw.devices[device])
        kw = dict(dev)
        if geo:
            kw['geolocation'] = {'latitude': geo[0], 'longitude': geo[1], 'accuracy': 30}
            kw['permissions'] = ['geolocation']
        if storage: kw['storage_state'] = storage
        ctx = await self.br.new_context(**kw)
        await ctx.add_init_script(AUDIO_MOCK)
        if clock is not None: await ctx.add_init_script(fake_clock(clock))
        for s in (init or []): await ctx.add_init_script(s)
        await ctx.route('https://firestore.googleapis.com/**', self.fs.handle)
        async def other(route):
            if self.weather and ('open-meteo' in route.request.url):
                return await self.weather(route)
            for k, h in getattr(self, 'ext', {}).items():
                if k in route.request.url:
                    return await h(route)
            await route.abort()
        await ctx.route(re.compile(r'https://(?!firestore\.googleapis\.com).*'), other)
        pg = await ctx.new_page()
        pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:300]))
        pg.on('console', lambda m: pg.errs.append('console:' + m.text[:200]) if m.type == 'error' and 'Failed to load resource' not in m.text and 'net::' not in m.text else None)
        pg.ctx = ctx
        if offline: await ctx.set_offline(True)
        return pg

R = {'ok': [], 'bad': []}
def chk(name, cond, extra=''):
    (R['ok'] if cond else R['bad']).append(name)
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  ' + str(extra)[:400]), flush=True)
def summary():
    print('TOTAL PASS %d FAIL %d' % (len(R['ok']), len(R['bad'])))
    for b in R['bad']: print('  failed:', b)
    return len(R['bad'])

def _rawkey():
    import base64, hashlib
    s = open(os.path.join(REPO, 'payload.js')).read()
    j = json.loads(re.search(r'=(\{.*\});?\s*$', s, re.S).group(1))
    return base64.b64encode(hashlib.pbkdf2_hmac('sha256', PASS.lower().encode(), base64.b64decode(j['salt']), j['iter'], 32)).decode()
RAWKEY = _rawkey()
STAGE = '/tmp/mytrips-stage'
SETKEY = """<!doctype html><meta charset=utf-8><script>
const r=indexedDB.open('mytrips',1);r.onupgradeneeded=()=>{const d=r.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};
r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put('%s','key');t.oncomplete=()=>{document.title='ok'}};
</script>""" % RAWKEY
def stage(src=None, dst=None):
    src = src or REPO
    import shutil, subprocess
    dst = dst or STAGE
    shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns('.git'))
    open(dst + '/setkey.html', 'w').write(SETKEY)
    return dst
async def setkey(pg, url):
    await pg.goto(url + 'setkey.html')
    await pg.wait_for_function("document.title==='ok'", timeout=8000)

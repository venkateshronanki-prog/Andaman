"""Run against a local static server on port 4173. No family key or network needed."""
import secrets, json, base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from playwright.sync_api import sync_playwright

key = secrets.token_bytes(32)
def seal(obj):
    iv = secrets.token_bytes(12)
    return iv + AESGCM(key).encrypt(iv,json.dumps(obj).encode(),None)

def fixture(year):
    return dict(meta=dict(title='Test journey',design=dict(skin='neon')),
        days=[dict(n=i,title=f'Day {i}',date=f'{year}-01-0{i}',items=[]) for i in (1,2)],
        book=[],docs=[],todo=[],ess=[],do=[],dont=[])

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
    a=browser.new_page(viewport=dict(width=390,height=844),service_workers='block')
    a.set_default_timeout(18000)
    errors=[]
    a.on('pageerror',lambda e:errors.append(str(e)))
    base='http://127.0.0.1:4173/'
    a.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    a.route('**/config.js',lambda r:r.fulfill(body=''))
    a.route('**/payload.js',lambda r:r.fulfill(body='window.PAYLOAD='+json.dumps(dict(ct=base64.b64encode(seal(fixture(2020))).decode()))))
    a.route('**/trips.json',lambda r:r.fulfill(json=[dict(id='trip-27b',file='test.bin'),dict(id='past',file='past.bin')]))
    a.route('**/test.bin',lambda r:r.fulfill(body=seal(fixture(2099))))
    a.route('**/past.bin',lambda r:r.fulfill(body=seal(fixture(2020))))
    a.route('**/seed',lambda r:r.fulfill(body='seed',content_type='text/html'))
    a.goto(base+'seed')
    a.evaluate("""k=>new Promise(resolve=>{let q=indexedDB.open('mytrips')
    q.onupgradeneeded=()=>{q.result.createObjectStore('kv');q.result.createObjectStore('ph')}
    q.onsuccess=()=>{const t=q.result.transaction('kv','readwrite');t.objectStore('kv').put(k,'key');t.oncomplete=()=>resolve()}})""",base64.b64encode(key).decode())
    a.goto(base)
    a.wait_for_selector('.travelPoster')
    assert a.locator('.travelPoster').count()==1
    a.click('.mgear')
    a.click('[data-show=sliders]')
    a.click('[data-val=atlas]')
    assert a.evaluate("document.documentElement.dataset.layout==='atlas'")
    a.go_back()
    a.wait_for_selector('.prefIndex')
    a.go_back()
    a.wait_for_selector('.studio',state='detached')
    # Old dismissed settings entries must not resurrect a panel.
    a.go_forward()
    assert not a.locator('.studio').count()
    a.go_back()
    for width,height in [(320,568),(390,844),(844,390),(834,1194),(1024,1366),(1366,1024)]:
        a.set_viewport_size(dict(width=width,height=height))
        a.evaluate("MTP.set('mt_ui','pastel');MTP.set('an_fs','xxl');MTP.set('mt_rm','1')")
        a.wait_for_timeout(100)
        dock=a.locator('#mnav')
        y=dock.bounding_box()['y']
        for tab in ['family','kit','pass','trips']:
            a.click('#mnav [data-tab='+tab+']')
            a.wait_for_selector('#mnav [data-tab='+tab+'][aria-selected=true]')
            assert abs(dock.bounding_box()['y']-y)<1
            assert dock.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
    a.evaluate("MTP.set('an_fs','m');MTP.set('mt_rm','0')")
    # A warm tab switch should retain the artwork, not regenerate the shelf.
    a.evaluate("window.firstPoster=document.querySelector('.lead')")
    a.click('#mnav [data-tab=kit]')
    a.click('#mnav [data-tab=trips]')
    assert a.evaluate("window.firstPoster===document.querySelector('.lead')")
    a.evaluate("document.documentElement.style.cssText+=';--sat:47px;--sab:34px'")
    for width,height in [(320,568),(390,844),(430,932)]:
        a.set_viewport_size(dict(width=width,height=height))
        a.wait_for_timeout(100)
        assert a.evaluate("document.querySelector('.lead').getBoundingClientRect().bottom<=mnav.getBoundingClientRect().top")
        a.click('.mgear')
        a.wait_for_timeout(450)
        assert a.evaluate('''()=>{const r=document.querySelector('.studio').getBoundingClientRect()
            return r.top>=46 && r.bottom<=innerHeight-33}''')
        a.click('.mdone')
        a.wait_for_timeout(150)
    a.set_viewport_size(dict(width=390,height=844))
    a.locator('.travelPoster').click()
    a.wait_for_selector('.play3')
    assert not a.locator('#atlas').count()
    assert a.locator('.chip').count()==2
    for tab in ('today','trip','book','list','money'):
        a.click('#nav [data-t='+tab+']')
        assert a.locator('.tripTools [data-a=settings]').is_visible()
    a.click('#nav [data-t=today]')
    a.click('.tripTools [data-a=settings]')
    for action in ('checkin','guide','play3','kidsw','momsw','ksnd','kfx','locsw','fitreset','reload','lock'):
        assert a.locator('#layer [data-a='+action+']').count()==1,action
    for width,height in [(320,568),(390,844),(844,390),(834,1194),(1024,1366),(1366,1024)]:
        a.set_viewport_size(dict(width=width,height=height))
        assert a.evaluate('''Math.abs(innerHeight-document.querySelector('#nav').getBoundingClientRect().bottom)<2 &&
            [...document.querySelectorAll('#nav,.shb,.toolsGroup')].every(e=>e.scrollWidth<=e.clientWidth+1)''')
    a.set_viewport_size(dict(width=390,height=844))
    a.click('[data-show=family]')
    a.wait_for_selector('[data-a=kidsw]')
    a.click('.prefBack')
    a.wait_for_selector('.prefIndex')
    a.click('.shdone')
    a.locator('.chip').last.click()
    a.locator('.play3').click()
    f=a.frame_locator('#game')
    f.locator('canvas').wait_for()
    assert 'Day 2' in f.locator('#where').text_content()
    f.locator('#begin').click(timeout=25000)
    f.locator('#exit').click(timeout=25000)
    a.click('#nav [data-t=book]')
    a.click('[data-a=reservation]')
    a.fill('[name=t]','Guest house')
    a.fill('[name=amt]','4500')
    a.click('#reservation button')
    a.wait_for_selector('.bc')
    a.wait_for_timeout(500)
    a.reload()
    a.wait_for_selector('.bc')
    assert 'Guest house' in a.inner_text('.bc')
    a.click('#nav [data-t=today]')
    a.route('**/search?**',lambda r:r.fulfill(json={'results':[dict(name='Test',latitude=11,longitude=92)]},headers={'Access-Control-Allow-Origin':'*'}))
    a.click('[data-a=town]')
    a.fill('#town','Test')
    a.click('#findTown')
    a.click('#towns button')
    a.wait_for_selector('#atlas')
    a.goto(base+'trip.html?t=past')
    a.wait_for_selector('#nav button')
    assert a.evaluate('window.__app.ro') and not a.locator('.play3,.travelPoster,#atlas').count()
    assert not errors,errors
    print('Passed shelf, dates, child mode, booking persistence, map and memories')

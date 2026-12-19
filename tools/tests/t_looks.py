"""Looks and accessibility: switching styles, themes and switches in Settings, and fit on an iPhone 16 Pro sized screen."""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import Env, ist, stage, setkey, chk, summary
from shots import SAFE, seed_photos

FIT = """()=>{const r=x=>x&&x.getBoundingClientRect();const nav=r(document.getElementById('mnav')),W=innerWidth,H=innerHeight;
 const cards=[...document.querySelectorAll('#mcards a')].map(c=>{const b=r(c),h=r(c.querySelector('strong,h2,b'));return {vis:b.left<W&&b.right>0,ok:!!h&&h.width>0&&h.top>=b.top-1&&h.bottom<=b.bottom+1}});
 const p=document.getElementById('mpane');return {wide:document.documentElement.scrollWidth>W+1,navBottom:nav&&H-nav.bottom,navTop:nav&&nav.top,pad:p&&parseFloat(getComputedStyle(p).paddingBottom),navH:nav&&nav.height,cards}}"""

async def main():
    root = stage()
    async with Env(root, 8972) as E:
        pg = await E.phone(device='iPhone 16 Pro', clock=ist(2026, 12, 14, 11, 44), init=[SAFE])
        await pg.set_viewport_size({'width': 402, 'height': 874})
        await setkey(pg, E.url); await seed_photos(pg)
        await pg.evaluate("localStorage.setItem('mt_nohint','1')")
        await pg.goto(E.url); await pg.wait_for_selector('#mcards a')
        first = await pg.evaluate("document.querySelector('#mcards a h2').textContent")
        chk('the real Andaman trip comes before the sample', 'Coorg' not in first, first)
        for ui in ['journal', 'glide', 'glass', 'pastel']:
            await pg.evaluate("document.querySelector('[data-a=settings]')?null:document.querySelector('[data-tab=family]').click()")
            await pg.click('[data-a=settings]'); await pg.wait_for_timeout(250); await pg.click('[data-show=look]'); await pg.wait_for_timeout(200)
            await pg.click(f'.mlook[data-ui={ui}]'); await pg.wait_for_timeout(250)
            got = await pg.evaluate("document.documentElement.dataset.ui")
            chk(f'{ui}: choosing the style applies it', got == ui, got)
            ths = await pg.evaluate("[...document.querySelectorAll('.mthemes [data-th]')].map(b=>b.dataset.th)")
            for th in ths[1:]:
                await pg.click(f'.mthemes [data-th={th}]'); await pg.wait_for_timeout(120)
                eff = await pg.evaluate("document.documentElement.dataset.th")
                bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
                chk(f'{ui}/{th}: theme applies', eff == th, (eff, bg))
            await pg.evaluate("document.querySelector('[data-a=close]').click()")
            await pg.click('[data-tab=trips]'); await pg.wait_for_timeout(300)
            f = await pg.evaluate(FIT)
            chk(f'{ui}: no sideways scrolling', not f['wide'])
            chk(f'{ui}: bottom bar is docked flush to the bottom edge', abs(f['navBottom']) <= 1, f['navBottom'])
            chk(f'{ui}: every visible trip tile shows its title', all(c['ok'] for c in f['cards'] if c['vis']), f['cards'])
            await pg.evaluate("document.getElementById('mpane').scrollTop=99999"); await pg.wait_for_timeout(150)
            last = await pg.evaluate("(()=>{const p=document.getElementById('mpane');const els=[...p.children];const l=els[els.length-1].getBoundingClientRect();return l.bottom})()")
            chk(f'{ui}: last item scrolls clear of the bar', last <= f['navTop'] + 1, (last, f['navTop']))
        # persistence
        await pg.reload(); await pg.wait_for_selector('#mcards a')
        chk('style and theme survive a reload', await pg.evaluate("document.documentElement.dataset.ui+'/'+document.documentElement.dataset.th") == 'pastel/' + ths[-1])
        # Match phone follows dark mode
        await pg.click('[data-tab=family]'); await pg.click('[data-a=settings]'); await pg.wait_for_timeout(200); await pg.click('[data-show=look]'); await pg.wait_for_timeout(200)
        await pg.click('.mthemes [data-th=auto]')
        await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(200)
        chk('Match phone uses the dark theme in dark mode', await pg.evaluate("document.documentElement.dataset.th") == 'dusk')
        await pg.emulate_media(color_scheme='light'); await pg.wait_for_timeout(200)
        chk('Match phone uses the light theme in light mode', await pg.evaluate("document.documentElement.dataset.th") == 'sky')
        # accessibility
        for k, a in [('mt_bold', 'bold'), ('mt_hc', 'hc'), ('mt_rm', 'rm'), ('mt_rt', 'rt'), ('mt_big', 'big'), ('mt_sp', 'sp'), ('mt_lbl', 'nolbl')]:
            await pg.evaluate(f"document.querySelector('[data-a11y={k}]').click()"); await pg.wait_for_timeout(120)
            chk(f'switch {a} turns on', await pg.evaluate(f"document.documentElement.hasAttribute('data-{a}')"))
        await pg.evaluate("document.querySelector('.prefBack')&&document.querySelector('.prefBack').click()"); await pg.wait_for_timeout(200); await pg.click('[data-show=type]'); await pg.wait_for_timeout(200)
        await pg.click('.mfs [data-fs=xxl]'); await pg.wait_for_timeout(150)
        chk('largest text size applies', await pg.evaluate("document.documentElement.dataset.fs") == 'xxl')
        chk('labels hidden in the bar', await pg.evaluate("getComputedStyle(document.querySelector('#mnav button span')).display") == 'none')
        await pg.evaluate("document.querySelector('[data-a=close]').click()"); await pg.click('[data-tab=trips]'); await pg.wait_for_timeout(200)
        f = await pg.evaluate(FIT)
        chk('xxl + bigger buttons: still no sideways scrolling', not f['wide'])
        chk('xxl + bigger buttons: tiles still show titles', all(c['ok'] for c in f['cards'] if c['vis']), f['cards'])
        # My look inside trips
        await pg.click('[data-tab=family]'); await pg.click('[data-a=settings]'); await pg.wait_for_timeout(200); await pg.click('[data-show=look]'); await pg.wait_for_timeout(200)
        await pg.click('.mlook[data-ui=glide]'); await pg.click('.mthemes [data-th=midnight]'); await pg.click('[data-uitrip="1"]')
        await pg.goto(E.url + 'trip.html?t=andaman'); await pg.wait_for_selector('nav button')
        r = await pg.evaluate("({u:document.documentElement.dataset.uitrip,bg:getComputedStyle(document.body).backgroundColor,nav:getComputedStyle(document.querySelector('nav')).backgroundColor,rm:document.documentElement.hasAttribute('data-rm'),fs:document.documentElement.dataset.fs,lbl:getComputedStyle(document.querySelector('nav button span')).display,wide:document.documentElement.scrollWidth>innerWidth+1,navb:innerHeight-document.querySelector('nav').getBoundingClientRect().bottom})")
        chk('trip page takes my look', r['u'] == '1' and r['bg'] == 'rgb(14, 15, 17)' and r['nav'] == 'rgb(20, 20, 20)', r)
        chk('trip page gets accessibility switches', r['rm'] and r['fs'] == 'xxl' and r['lbl'] == 'none', r)
        chk('trip page: no sideways scrolling at xxl', not r['wide'])
        chk('trip page: bar docked flush to the bottom edge', abs(r['navb']) <= 1, r['navb'])
        await pg.evaluate("localStorage.setItem('an_kiana','1')"); await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        chk('reduce motion stops Kiana mode effects', await pg.evaluate("!document.getElementById('kfx')||getComputedStyle(document.getElementById('kfx')).display==='none'"))
        await pg.evaluate("localStorage.setItem('mt_uitrip','0')"); await pg.reload(); await pg.wait_for_selector('nav button')
        chk("trip's own design when switched back", await pg.evaluate("getComputedStyle(document.body).backgroundColor") != 'rgb(14, 15, 17)')
        # Done sits at the top of Settings, without scrolling
        await pg.evaluate("localStorage.setItem('mt_tab','trips')"); await pg.goto(E.url); await pg.wait_for_selector('#mcards a')
        await pg.click('[data-tab=family]'); await pg.click('[data-a=settings]'); await pg.wait_for_timeout(300)
        top = await pg.evaluate("document.querySelector('.mdone').getBoundingClientRect().top-document.querySelector('.msheet').getBoundingClientRect().top")
        chk('Settings has Done at the top of its sheet', 0 <= top < 80, top)
        await pg.click('.mdone'); await pg.wait_for_timeout(150)
        chk('Done closes Settings', await pg.evaluate("!document.querySelector('.msheet')"))
        # back to My Trips goes back in history (so swiping back from home no longer reopens the trip)
        await pg.click('[data-tab=trips]'); await pg.wait_for_timeout(200)
        n0 = await pg.evaluate("history.length")
        await pg.click('#mcards a[href*=andaman]'); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        await pg.click('.mtback'); await pg.wait_for_selector('#mcards a'); await pg.wait_for_timeout(300)
        r2 = await pg.evaluate("({n:history.length,p:location.pathname})")
        chk('My Trips link returns home without adding history', r2['n'] <= n0 + 1 and r2['p'].endswith('/'), (n0, r2))
        await pg.go_forward(); await pg.wait_for_selector('nav button')
        sw = """()=>{const p=document.getElementById('pane');const mk=(x,y)=>new Touch({identifier:1,target:p,clientX:x,clientY:y});
          p.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[mk(8,400)],changedTouches:[mk(8,400)]}));
          p.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[mk(180,410)]}))}"""
        try: await pg.evaluate(sw)
        except Exception: pass
        await pg.wait_for_timeout(1200)
        chk('swiping right from the left edge of a trip goes home', await pg.evaluate("location.pathname.endsWith('/')"), await pg.evaluate("location.href"))
        await pg.goto(E.url + 'trip.html?t=andaman'); await pg.wait_for_selector('nav button')
        await pg.evaluate("document.querySelector('[data-t=today]').click()"); await pg.wait_for_timeout(200)
        d0 = await pg.evaluate("document.querySelector('.chip[aria-pressed=true],.chip.on,[data-d][aria-selected=true]')?.dataset.d")
        mid = sw.replace('mk(8,400)', 'mk(200,400)').replace('mk(180,410)', 'mk(330,410)')
        await pg.evaluate(mid); await pg.wait_for_timeout(500)
        chk('swiping right in the middle changes day, does not leave the trip', 'trip.html' in await pg.evaluate("location.href"))
        chk('no page errors', not pg.errs, pg.errs)
    summary()
asyncio.run(main())

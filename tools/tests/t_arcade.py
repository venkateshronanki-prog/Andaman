"""Play all five challenges using synthetic days on a local server, no household data."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
    a=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    errors=[]
    a.on('pageerror',lambda e:errors.append(str(e)))
    a.set_default_timeout(10000)
    for world in range(5):
        a.add_init_script("""window.tripGame=()=>({w:Number(location.hash.slice(1)),d:1,stops:['Forest','Sea'],title:'Test',id:'test'+location.hash})""")
        a.goto(f'http://127.0.0.1:4173/play.html?w={world}#{world}')
        a.click('#begin')
        a.click('#worlds')
        assert a.is_visible('#resume')
        a.set_viewport_size(dict(width=844,height=390))
        a.click('#resume')
        a.set_viewport_size(dict(width=390,height=844))
        a.wait_for_timeout(150)
        # Exercise deterministic physics using only normal player commands.
        result=a.evaluate("""()=>{
         for(let i=0;i<6000&&playing;i++){
          const g=items.find(x=>x.visible&&x.position.x>-3.2)||items[0],p=g.position
          if(w===0&&p.x-px<1.75&&p.x>px)input(0,0)
          if(w===1&&py+.55<p.y-.25&&vy<0)input(0,0)
          if(w===2||w===4)input(p.x,p.y)
          if(w===3)input(items.filter(x=>x.visible&&x.position.y>py-.4).sort((a,b)=>a.position.y-b.position.y)[0]?.position.x||0,0)
          advance(1/60)
         }
         return [won,score,goal,localStorage[key]]
        }""")
        print(world,result,errors,flush=True)
        assert result[0] and result[1]==result[2] and result[3]=='1'
        a.click('#replay')
        assert a.evaluate('playing&&!won&&score===0')
    assert not errors,errors

/* Look and accessibility preferences for this phone. Loaded first on every page so nothing flashes. */
(function(){
var UI={
 journal:{name:'Journal',note:'Paper, ink and a serif headline',themes:{sand:'Dune',paper:'Paper',sepia:'Sepia',ink:'Ink (dark)'},light:'paper',dark:'ink'},
 glide:{name:'Glide',note:'Clean photo cards and black pills',themes:{fjord:'Fjord',mono:'Mono',ocean:'Ocean',coral:'Coral',midnight:'Midnight (dark)'},light:'mono',dark:'midnight'},
 glass:{name:'Night Glass',note:'Dark frosted glass with a glow',themes:{cosmos:'Starlight',ember:'Ember',aurora:'Aurora',violet:'Violet'},light:'ember',dark:'ember'},
 pastel:{name:'Pastel',note:'Soft, airy and friendly',themes:{orchid:'Orchid',sky:'Sky',mint:'Mint',blush:'Blush',dusk:'Dusk (dark)'},light:'sky',dark:'dusk'}};
var A11Y=[['mt_bold','bold','Bold text'],['mt_hc','hc','High contrast'],['mt_rm','rm','Reduce motion'],['mt_rt','rt','Reduce transparency'],['mt_big','big','Bigger buttons'],['mt_sp','sp','More spacing'],['mt_lbl','nolbl','Hide tab labels']];
function g(k,d){try{var v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function s(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function dark(){try{return window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches}catch(e){return false}}
function cur(){var u=g('mt_ui','journal');if(!UI[u])u='journal';var t=g('mt_th_'+u,'auto');if(t!=='auto'&&!UI[u].themes[t])t='auto';var eff=t==='auto'?(dark()?UI[u].dark:UI[u].light):t;return{ui:u,th:t,eff:eff}}
var recolorFrame
function apply(){try{var r=document.documentElement,c=cur();
 if((r.dataset.page==='home'||r.hasAttribute('data-planner'))&&r.dataset.ui&&
   (r.dataset.ui!==c.ui||r.dataset.th!==c.eff||r.hasAttribute('data-uitrip')!==(g('mt_uitrip','0')==='1'))){
  r.setAttribute('data-recolor','')
  cancelAnimationFrame(recolorFrame)
  recolorFrame=requestAnimationFrame(function(){recolorFrame=requestAnimationFrame(function(){r.removeAttribute('data-recolor')})})
 }
 if(r.dataset.ui!==c.ui)r.dataset.ui=c.ui;if(r.dataset.th!==c.eff)r.dataset.th=c.eff;
 var fs=g('an_fs','m');if(fs!==r.dataset.fs){if(fs&&fs!=='m')r.setAttribute('data-fs',fs);else r.removeAttribute('data-fs')}
 A11Y.forEach(function(a){r.toggleAttribute('data-'+a[1],g(a[0],'0')==='1')});
 if(g('mt_uitrip','0')==='1'){if(!r.hasAttribute('data-uitrip'))r.setAttribute('data-uitrip','1')}else r.removeAttribute('data-uitrip');
 var dk=/ink|midnight|cosmos|ember|aurora|violet|dusk/.test(c.eff);r.style.colorScheme=dk?'dark':'light';
 var bg={orchid:'#f5e9f6',cosmos:'#10152c',fjord:'#e3f2f4',sand:'#f7ecda',paper:'#F5F0E6',sepia:'#F1E6D2',ink:'#14171D',mono:'#EFEFEF',ocean:'#EDF3F5',coral:'#F6EFEA',midnight:'#0E0F11',ember:'#121214',aurora:'#0D1514',violet:'#120F1A',sky:'#E6F0F3',mint:'#E7F2EB',blush:'#F7EAEC',dusk:'#17202A'}[c.eff];
 var m=document.querySelector('meta[name=theme-color]:not([media])');if(document.documentElement.getAttribute('data-page')==='home'||r.hasAttribute('data-uitrip')){if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m)}if(m.content!==bg)m.content=bg}else if(m&&r.hasAttribute('data-planner')&&!r.classList.contains('kn')){m.content=r.style.getPropertyValue('--tripink')||'#13323F';r.style.colorScheme='light'}
}catch(e){}}
window.MTP={UI:UI,A11Y:A11Y,get:g,set:function(k,v){s(k,v);if(!k.startsWith('design_'))apply()},cur:cur,apply:apply,reduceMotion:function(){return g('mt_rm','0')==='1'||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}};

/* iPhone home-screen app: iOS sometimes reports a window shorter than the screen, which leaves a strip under the bottom bar.
   Stretch the page to the real screen height (the trip page has its own copy of this with a manual adjuster). */
if(!window.fitApp){window.fitApp=function(){try{if((parseInt(localStorage.getItem('mt_pad')||'0',10)||0)>0)return;var r=document.documentElement,sa=window.navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
 var lf=g('an_lift','');if(lf)r.style.setProperty('--lift',lf+'px');
 var fit=g('an_fit','fill');if(fit==='')fit='fill';var ex=fit==='fill'?-1:parseInt(fit,10);
 // In automatic mode the visible viewport already accounts for standalone iOS chrome.
 if(ex===-1&&(r.dataset.page==='home'||r.hasAttribute('data-planner')))ex=0;
 if(!sa||!(ex>0||ex===-1)){r.classList.remove('sa');return}
 var H;if(ex===-1){var tall=Math.max(screen.width,screen.height),short=Math.min(screen.width,screen.height);H=window.innerHeight>=window.innerWidth?tall:short}else H=window.innerHeight+ex;
 if(H>window.innerHeight&&H<window.innerHeight+160){r.classList.add('sa');r.style.setProperty('--vh',H+'px')}else r.classList.remove('sa')}catch(e){}};
 window.fitApp();['resize','orientationchange','pageshow'].forEach(function(e){window.addEventListener(e,function(){setTimeout(window.fitApp,60)})})}
apply();
try{if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',apply)}catch(e){}
})();

/* Load a script only when it is needed (the PDF reader and the map are large and most screens do not use them). */
window.needScript=window.needScript||(function(){var P={};return function(src){if(P[src])return P[src];P[src]=new Promise(function(ok){var s=document.createElement('script');s.src=src;s.async=true;s.onload=function(){ok(true)};s.onerror=function(){delete P[src];ok(false)};document.head.appendChild(s)});return P[src]}})();
/* fetch the PDF reader quietly once the page is idle, so documents still open instantly and offline */
(function(){function idle(){try{window.needScript('pdf.min.js')}catch(e){}}if(document.readyState==='complete')setTimeout(idle,2500);else window.addEventListener('load',function(){setTimeout(idle,2500)})})();
/* App updates. The running page knows its own version (window.APP_V, set by home.js/app.js).
   We compare it with the version in sw.js on the server; if they differ we offer Update.
   Update = let the service worker install the new version, and if it is slow, refresh the cached files directly; then restart the page. */
window.MTUpdate=(function(){
 var busy=false,last=0,bar=null;
 function mine(){return window.APP_V||''}
 function say(m){try{var t=document.getElementById('mtoast')||document.getElementById('toast');if(t){t.textContent=m;t.hidden=false;t.classList.add('on');clearTimeout(say.h);say.h=setTimeout(function(){t.hidden=true;t.classList.remove('on')},3500)}}catch(e){}}
 function sleep(ms){return new Promise(function(ok){setTimeout(ok,ms)})}
 async function server(){var r=await fetch('sw.js?u='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;var t=await r.text();var m=t.match(/const V='([^']+)'/);
  var files=[];[/const CORE=\[([^\]]*)\]/,/const OPT=\[([^\]]*)\]/].forEach(function(re){var x=t.match(re);if(x)(x[1].match(/'([^']+)'/g)||[]).forEach(function(q){q=q.slice(1,-1);if(files.indexOf(q)<0)files.push(q)})});
  return {v:m?m[1]:null,files:files}}
 function show(txt,btn){if(!document.body)return;if(!bar){bar=document.createElement('div');bar.className='updBar';bar.setAttribute('role','status');document.body.appendChild(bar)}
  bar.innerHTML='<span><b>'+txt+'</b><small>Your trips and photos stay as they are.</small></span><button type="button">'+btn+'</button><button type="button" class="x" aria-label="Later">✕</button>';
  bar.children[1].onclick=function(){install()};bar.children[2].onclick=function(){bar.remove();bar=null}}
 async function check(manual){
  if(navigator.onLine===false){if(manual)say('You are offline. The app keeps working from this phone.');return}
  try{last=Date.now();var s=await server();
   if(s.v===mine()){try{var rg=await navigator.serviceWorker.getRegistration();if(rg)rg.update()}catch(e){}}
   if(s.v&&s.v!==mine()){if(manual)install(s);else show('New version ready','Update')}
   else if(manual)say('You have the latest version ('+(mine().replace('mt-','')||'?')+').')}catch(e){if(manual)say('Could not reach the server. Try again in a moment.')}}
 async function refreshFiles(s){
  // put fresh copies of every app file into the caches the service worker reads from
  var keys=[];try{keys=(await caches.keys()).filter(function(k){return k.indexOf('mt-')===0})}catch(e){}
  if(!keys.length)return;var cs=await Promise.all(keys.map(function(k){return caches.open(k)}));
  var list=s.files.slice();try{var tl=await (await fetch('trips.json?u='+Date.now(),{cache:'no-store'})).json();(tl||[]).forEach(function(x){if(x&&x.file)list.push(x.file);if(x&&x.css)list.push(x.css)})}catch(e){}
  await Promise.all(list.map(async function(u){for(var a=0;a<2;a++){try{var r=await fetch(u,{cache:'reload'});if(r.ok){await Promise.all(cs.map(function(c){return c.put(u,r.clone())}));return}}catch(e){}}}))}
 async function install(s){if(busy)return;busy=true;if(s&&s.v==='new')s=null;
  if(bar){var b=bar.querySelector('button');b.textContent='Updating…';b.disabled=true}else show('Updating…','Updating…');
  try{s=s||await server();
   var reg=null;try{reg=await navigator.serviceWorker.getRegistration();if(!reg)reg=await navigator.serviceWorker.register('sw.js');await reg.update()}catch(e){}
   // wait up to 20 s for the new service worker to finish (old caches removed, only the new one left)
   for(var i=0;i<40;i++){var k=[];try{k=(await caches.keys()).filter(function(x){return x.indexOf('mt-')===0})}catch(e){}
    if(k.length===1&&k[0]===s.v)break;if(reg&&reg.waiting)reg.waiting.postMessage('skip');await sleep(500)}
   await refreshFiles(s)}catch(e){}
  location.replace(location.pathname+location.search+location.hash)}
 function auto(){if(mine()&&Date.now()-last>10*60*1000)check(false)}
 window.addEventListener('load',function(){setTimeout(auto,2500)});
 document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')auto()});
 window.addEventListener('pageshow',function(e){if(e.persisted)auto()});
 try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener('controllerchange',function(){if(!busy)check(false)})}catch(e){}
 var css=document.createElement('style');css.textContent='.updBar{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 86px);z-index:9000;display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;border-radius:18px;background:#2B1B54;color:#fff;box-shadow:0 12px 32px rgba(0,0,0,.28);max-width:520px;margin:0 auto;animation:updIn .3s cubic-bezier(.2,.8,.2,1) both}.updBar span{flex:1;display:flex;flex-direction:column;gap:2px;font-size:14px}.updBar small{opacity:.75;font-size:12px}.updBar button{border:0;border-radius:12px;padding:10px 16px;font:600 14px/1 inherit;background:#FFD27A;color:#2B1B54}.updBar button:disabled{opacity:.8}.updBar button.x{background:transparent;color:#fff;padding:8px;opacity:.7}@keyframes updIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}';
 (document.head||document.documentElement).appendChild(css);
 return {check:check,install:install}})();
/* iPhone home-screen app on newer iOS: the page is laid out shorter than the screen and a strip at the bottom
   is left that the page cannot place anything in (WebKit bug 313800). We detect that strip, sit the bottom bar
   flush on it, and paint the strip in the bar's own colour so the bar reaches the bottom edge like a native tab bar. */
(function(){
 function probe(){var p=document.createElement('div');p.style.cssText='position:fixed;top:0;bottom:0;left:0;width:1px;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px)';document.body.appendChild(p);
  var h=p.getBoundingClientRect().height,t=parseFloat(getComputedStyle(p).paddingTop)||0;p.remove();return {h:h,sat:t}}
 function navColour(){var n=document.querySelector('#app #nav');if(n){var c=getComputedStyle(n,'::before').backgroundColor;if(c&&c!=='rgba(0, 0, 0, 0)'&&c!=='transparent')return c;c=getComputedStyle(n).backgroundColor;if(c&&c!=='rgba(0, 0, 0, 0)')return c}
  var m=document.getElementById('mnav');if(m){var b=getComputedStyle(m).backgroundColor;if(b&&b!=='rgba(0, 0, 0, 0)')return b}return ''}
 function paint(){var r=document.documentElement;if(!r.classList.contains('strip'))return;var c=navColour();if(c)r.style.backgroundColor=c}
 function check(){try{var r=document.documentElement;if(!document.body)return;
  var sa=window.navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);var t=null;try{t=localStorage.getItem('mt_test_strip')}catch(e){}
  var port=window.innerWidth<window.innerHeight,m=probe(),sat=t?62:m.sat,d=Math.round(Math.max(screen.width,screen.height)-m.h);
  // where the older fix already stretched the page (iOS 17/18), keep it: that one can draw into the strip
  var keep=(r.classList.contains('sa')&&!r.classList.contains('strip'))||(function(){try{return (parseInt(localStorage.getItem('mt_pad')||'0',10)||0)>0}catch(e){return false}})();
  var on=(sa||t)&&port&&sat>0&&d>=20&&d<=120&&!keep;
  r.classList.toggle('strip',!!on);
  if(on){r.classList.remove('sa');r.style.setProperty('--strip',d+'px');paint()}else{r.style.removeProperty('--strip');r.style.backgroundColor=''}}catch(e){}}
 var css=document.createElement('style');css.textContent=
  'html.strip{--sab:0px;--lift:0px}'+
  'html.strip body{background-clip:padding-box}'+
  'html.strip:not([data-uitrip]) #app #nav{align-self:stretch;width:100%;margin:6px 0 0;padding-bottom:7px;border-radius:0}'+
  'html.strip:not([data-uitrip]) #app #nav:before{inset:0;border-radius:25px 25px 0 0;box-shadow:0 -6px 24px #1222}'+
  'html.strip[data-page=home] #mnav{padding-bottom:5px}';
 (document.head||document.documentElement).appendChild(css);
 window.addEventListener('load',function(){check();setTimeout(check,600);setTimeout(paint,1500)});
 ['resize','orientationchange','pageshow'].forEach(function(e){window.addEventListener(e,function(){setTimeout(check,80)})});
 document.addEventListener('click',function(){setTimeout(paint,350)},true);
 window.MTStrip={check:check,paint:paint};
})();
/* Phone check: shows how this phone lays the app out, lets you push the bottom bar down by hand,
   and copies a short report to paste into chat. Settings → Phone check. */
window.MTCheck=(function(){
 function gp(){try{return parseInt(localStorage.getItem('mt_pad')||'0',10)||0}catch(e){return 0}}
 function probe(){var p=document.createElement('div');p.style.cssText='position:fixed;top:0;bottom:0;left:0;width:1px;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';document.body.appendChild(p);
  var cs=getComputedStyle(p),o={h:Math.round(p.getBoundingClientRect().height),sat:parseFloat(cs.paddingTop)||0,sab:parseFloat(cs.paddingBottom)||0};p.remove();return o}
 function apply(){try{var r=document.documentElement,n=gp();if(!document.body)return;
  if(n>0){var m=probe();r.classList.remove('strip');r.style.backgroundColor='';r.classList.add('sa','padfix');r.style.setProperty('--vh',(m.h+n)+'px')}
  else if(r.classList.contains('padfix')){r.classList.remove('padfix','sa');r.style.removeProperty('--vh');if(window.fitApp)window.fitApp();if(window.MTStrip)MTStrip.check()}}catch(e){}}
 function report(){var r=document.documentElement,m=probe(),vv=window.visualViewport,nav=document.querySelector('#app #nav')||document.getElementById('mnav'),nb=nav&&nav.getBoundingClientRect();
  var ios=(navigator.userAgent.match(/OS (\d+[_\d]*) like Mac/)||[])[1];
  return ['App '+(window.APP_V||'?')+' · page '+(r.dataset.page||'trip'),
   'iOS '+(ios?ios.replace(/_/g,'.'):'not iOS')+' · home-screen app '+(!!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))),
   'screen '+screen.width+'×'+screen.height+' · window '+innerWidth+'×'+innerHeight,
   'visible '+(vv?Math.round(vv.width)+'×'+Math.round(vv.height)+' top '+Math.round(vv.offsetTop):'n/a')+' · fixed box '+m.h,
   'safe top '+m.sat+' bottom '+m.sab+' · html '+Math.round(r.getBoundingClientRect().height)+' body '+Math.round(document.body.getBoundingClientRect().height),
   'bar bottom '+(nb?Math.round(nb.bottom):'n/a')+' · fix '+['sa','strip','padfix'].filter(function(c){return r.classList.contains(c)}).join(',')+' vh '+(r.style.getPropertyValue('--vh')||'-')+' push '+gp()].join('\n')}
 function open(){var old=document.getElementById('mtcheck');if(old)old.remove();var d=document.createElement('div');d.id='mtcheck';
  d.innerHTML='<div class="mc-card"><b class="mc-h">Phone check</b><p class="mc-p">If there is empty space under the bottom bar, drag the slider until the bar touches the bottom edge, then tap Done.</p>'+
   '<label class="mc-l">Move the bottom bar down: <span id="mcv">'+gp()+'</span></label><input id="mcr" type="range" min="0" max="120" step="1" value="'+gp()+'">'+
   '<pre id="mcrep" class="mc-pre"></pre><div class="mc-row"><button type="button" id="mccopy">Copy report</button><button type="button" id="mcreset">Reset</button><button type="button" id="mcdone" class="mc-pri">Done</button></div></div>';
  document.body.appendChild(d);var rep=d.querySelector('#mcrep');function upd(){rep.textContent=report()}upd();
  d.querySelector('#mcr').oninput=function(e){var v=e.target.value;try{localStorage.setItem('mt_pad',v)}catch(x){}d.querySelector('#mcv').textContent=v;apply();upd()};
  d.querySelector('#mcreset').onclick=function(){try{localStorage.removeItem('mt_pad')}catch(x){}d.querySelector('#mcr').value=0;d.querySelector('#mcv').textContent=0;apply();setTimeout(upd,150)};
  d.querySelector('#mccopy').onclick=function(){var t=report();try{navigator.clipboard.writeText(t).then(function(){d.querySelector('#mccopy').textContent='Copied'},function(){sel()})}catch(x){sel()}function sel(){var g=document.createRange();g.selectNodeContents(rep);var s=getSelection();s.removeAllRanges();s.addRange(g)}};
  d.querySelector('#mcdone').onclick=function(){d.remove()}}
 var css=document.createElement('style');css.textContent='#mtcheck{position:fixed;left:0;right:0;top:0;z-index:9500;padding:calc(env(safe-area-inset-top,0px) + 12px) 12px 0;pointer-events:none}'+
  '#mtcheck .mc-card{pointer-events:auto;max-width:520px;margin:0 auto;background:#fffdf8;color:#2b1b34;border-radius:20px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.3);font:15px/1.4 -apple-system,system-ui,sans-serif}'+
  '#mtcheck .mc-h{font-size:18px}#mtcheck .mc-p{margin:6px 0 12px;color:#5a4a55}#mtcheck .mc-l{display:block;font-weight:600;margin-bottom:6px}#mtcheck input{width:100%}'+
  '#mtcheck .mc-pre{white-space:pre-wrap;font:12px/1.45 ui-monospace,Menlo,monospace;background:#f3ede4;border-radius:12px;padding:10px;margin:12px 0;user-select:text;-webkit-user-select:text}'+
  '#mtcheck .mc-row{display:flex;gap:8px}#mtcheck button{flex:1;border:0;border-radius:12px;padding:12px 8px;font:600 14px inherit;background:#efe6da;color:#2b1b34}#mtcheck .mc-pri{background:#2b1b54;color:#fff}';
 (document.head||document.documentElement).appendChild(css);
 window.addEventListener('load',function(){apply();setTimeout(apply,700)});
 ['resize','orientationchange','pageshow'].forEach(function(e){window.addEventListener(e,function(){if(gp()>0)setTimeout(apply,150)})});
 return {open:open,apply:apply,report:report}})();

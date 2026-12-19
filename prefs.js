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
if(!window.fitApp){window.fitApp=function(){try{var r=document.documentElement,sa=window.navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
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

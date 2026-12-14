/* Look and accessibility preferences for this phone. Loaded first on every page so nothing flashes. */
(function(){
var UI={
 journal:{name:'Journal',note:'Paper, ink and a serif headline',themes:{paper:'Paper',sepia:'Sepia',ink:'Ink (dark)'},light:'paper',dark:'ink'},
 glide:{name:'Glide',note:'Clean photo cards and black pills',themes:{mono:'Mono',ocean:'Ocean',coral:'Coral',midnight:'Midnight (dark)'},light:'mono',dark:'midnight'},
 glass:{name:'Night Glass',note:'Dark frosted glass with a glow',themes:{ember:'Ember',aurora:'Aurora',violet:'Violet'},light:'ember',dark:'ember'},
 pastel:{name:'Pastel',note:'Soft, airy and friendly',themes:{sky:'Sky',mint:'Mint',blush:'Blush',dusk:'Dusk (dark)'},light:'sky',dark:'dusk'}};
var A11Y=[['mt_bold','bold','Bold text'],['mt_hc','hc','High contrast'],['mt_rm','rm','Reduce motion'],['mt_rt','rt','Reduce transparency'],['mt_big','big','Bigger buttons'],['mt_sp','sp','More spacing'],['mt_lbl','nolbl','Hide tab labels']];
function g(k,d){try{var v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function s(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function dark(){try{return window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches}catch(e){return false}}
function cur(){var u=g('mt_ui','journal');if(!UI[u])u='journal';var t=g('mt_th_'+u,'auto');if(t!=='auto'&&!UI[u].themes[t])t='auto';var eff=t==='auto'?(dark()?UI[u].dark:UI[u].light):t;return{ui:u,th:t,eff:eff}}
function apply(){try{var r=document.documentElement,c=cur();r.setAttribute('data-ui',c.ui);r.setAttribute('data-th',c.eff);
 var fs=g('an_fs','m');if(fs&&fs!=='m')r.setAttribute('data-fs',fs);else r.removeAttribute('data-fs');
 A11Y.forEach(function(a){if(g(a[0],'0')==='1')r.setAttribute('data-'+a[1],'');else r.removeAttribute('data-'+a[1])});
 if(g('mt_uitrip','0')==='1')r.setAttribute('data-uitrip','1');else r.removeAttribute('data-uitrip');
 var dk=/ink|midnight|ember|aurora|violet|dusk/.test(c.eff);r.style.colorScheme=dk?'dark':'light';
 var bg={paper:'#F5F0E6',sepia:'#F1E6D2',ink:'#14171D',mono:'#EFEFEF',ocean:'#EDF3F5',coral:'#F6EFEA',midnight:'#0E0F11',ember:'#121214',aurora:'#0D1514',violet:'#120F1A',sky:'#E6F0F3',mint:'#E7F2EB',blush:'#F7EAEC',dusk:'#17202A'}[c.eff];
 var m=document.querySelector('meta[name=theme-color]:not([media])');if(document.documentElement.getAttribute('data-page')==='home'||r.hasAttribute('data-uitrip')){if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m)}m.setAttribute('content',bg)}
}catch(e){}}
window.MTP={UI:UI,A11Y:A11Y,get:g,set:function(k,v){s(k,v);apply()},cur:cur,apply:apply,reduceMotion:function(){return g('mt_rm','0')==='1'||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}};
apply();
try{if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',apply)}catch(e){}
})();

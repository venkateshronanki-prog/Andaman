(function(){
'use strict';
const $=id=>document.getElementById(id);
const te=new TextEncoder(),td=new TextDecoder();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const mins=t=>{const[a,b]=t.split(':');return +a*60+ +b};
const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function normT(t){const m=/^\s*(\d{1,2})[:.](\d{2})\s*$/.exec(String(t));if(!m)return null;const h=+m[1],n=+m[2];if(h>23||n>59)return null;return String(h).padStart(2,'0')+':'+m[2]}
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
/* ================= which trip is open (trip.html?t=<id>) ================= */
const QS=(()=>{try{return new URLSearchParams(location.search)}catch(e){return new URLSearchParams('')}})();
const TID=((QS.get('t')||'andaman').replace(/[^\w-]/g,'').slice(0,40))||'andaman';
const IS_AN=TID==='andaman';
const LK=k=>IS_AN?(k==='ui'?'an-ui':'an_'+k):'tp_'+TID+'_'+k;   // trip-scoped local keys (Andaman keeps its old names)
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const CACHE='mt-kiki-5';window.APP_V=CACHE;
let TC=null,RO=false;

/* ================= storage (IndexedDB, with memory fallback) ================= */
/* read another database of this app (the My Trips home keeps the key, family and kit there) */
function idbRead(name,store,key,prefix){return new Promise(res=>{try{const r=indexedDB.open(name);r.onupgradeneeded=()=>{const d=r.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};
 r.onsuccess=()=>{const db=r.result;try{if(!db.objectStoreNames.contains(store)){db.close();res(prefix?{}:undefined);return}const os=db.transaction(store).objectStore(store);
  if(prefix){const out={};const q=os.openCursor();q.onsuccess=()=>{const c=q.result;if(c){if(String(c.key).startsWith(prefix))out[c.key]=c.value;c.continue()}else{db.close();res(out)}};q.onerror=()=>{db.close();res(out)}}
  else{const q=os.get(key);q.onsuccess=()=>{db.close();res(q.result)};q.onerror=()=>{db.close();res(undefined)}}}catch(e){try{db.close()}catch(x){}res(prefix?{}:undefined)}};
 r.onerror=()=>res(prefix?{}:undefined);r.onblocked=()=>res(prefix?{}:undefined)}catch(e){res(prefix?{}:undefined)}})}
function idbWrite(name,store,key,val){return new Promise(res=>{try{const r=indexedDB.open(name);r.onupgradeneeded=()=>{const d=r.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};
 r.onsuccess=()=>{const db=r.result;try{const t=db.transaction(store,'readwrite');val===undefined?t.objectStore(store).delete(key):t.objectStore(store).put(val,key);t.oncomplete=()=>{db.close();res(true)};t.onerror=()=>{db.close();res(false)}}catch(e){try{db.close()}catch(x){}res(false)}};r.onerror=()=>res(false)}catch(e){res(false)}})}
const IDB={db:null,fail:false,mem:{kv:{},ph:{}},
 open(){return new Promise(res=>{try{const r=indexedDB.open(IS_AN?'an-trip':'tr-'+TID,1);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');if(!d.objectStoreNames.contains('ph'))d.createObjectStore('ph')};r.onsuccess=()=>{IDB.db=r.result;res(true)};r.onerror=()=>{IDB.fail=true;res(false)};r.onblocked=()=>{IDB.fail=true;res(false)}}catch(e){IDB.fail=true;res(false)}})},
 get(s,k){if(IDB.fail)return Promise.resolve(IDB.mem[s][k]);return new Promise(res=>{try{const q=IDB.db.transaction(s).objectStore(s).get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>res(undefined)}catch(e){res(undefined)}})},
 set(s,k,v){IDB.mem[s][k]=v;if(IDB.fail)return Promise.resolve(true);return new Promise(res=>{try{const t=IDB.db.transaction(s,'readwrite');t.objectStore(s).put(v,k);t.oncomplete=()=>res(true);t.onerror=()=>res(false);t.onabort=()=>res(false)}catch(e){res(false)}})},
 del(s,k){delete IDB.mem[s][k];if(IDB.fail)return Promise.resolve(true);return new Promise(res=>{try{const t=IDB.db.transaction(s,'readwrite');t.objectStore(s).delete(k);t.oncomplete=()=>res(true);t.onerror=()=>res(false)}catch(e){res(false)}})},
 range(s,lo,hi){if(IDB.fail){const o={};for(const k in IDB.mem[s])if((lo==null||k>=lo)&&(hi==null||k<=hi))o[k]=IDB.mem[s][k];return Promise.resolve(o)}
  return new Promise(res=>{const out={};try{const R=lo!=null&&hi!=null?IDBKeyRange.bound(lo,hi):lo!=null?IDBKeyRange.lowerBound(lo,true):IDBKeyRange.upperBound(hi,true);const q=IDB.db.transaction(s).objectStore(s).openCursor(R);q.onsuccess=()=>{const c=q.result;if(c){out[c.key]=c.value;c.continue()}else res(out)};q.onerror=()=>res(out)}catch(e){res(out)}})},
 keys(s){if(IDB.fail)return Promise.resolve(Object.keys(IDB.mem[s]));return new Promise(res=>{try{const q=IDB.db.transaction(s).objectStore(s).getAllKeys();q.onsuccess=()=>res((q.result||[]).map(String));q.onerror=()=>res([])}catch(e){res([])}})},
 all(s){if(IDB.fail)return Promise.resolve(Object.assign({},IDB.mem[s]));return new Promise(res=>{try{const out={};const q=IDB.db.transaction(s).objectStore(s).openCursor();q.onsuccess=()=>{const c=q.result;if(c){out[c.key]=c.value;c.continue()}else res(out)};q.onerror=()=>res(out)}catch(e){res({})}})}};

/* ================= state, validation, self-repair ================= */
let ST=null;      // {syn,ob,cf,done,ui,dev,cfg}
const phMem={};
const okDay=n=>Number.isInteger(n)&&(DAYS.length?DAYS.some(d=>d.n===n):(IS_AN?n>=10&&n<=20:n>=0&&n<=400));
const okItem=v=>v&&typeof v==='object'&&Number.isInteger(v.rev)&&(v.del===true||(typeof v.x==='string'&&v.x.trim()&&normT(v.t)&&okDay(v.d)));
const okDoc=d=>d&&typeof d==='object'&&(d.del===true||(typeof d.x==='string'&&d.x.trim()&&normT(d.t)&&okDay(d.d)));
const okOp=o=>o&&typeof o==='object'&&((o.k==='item'&&typeof o.id==='string'&&/^[\w.~:@+-]+$/.test(o.id)&&okDoc(o.doc)&&Number.isInteger(o.base))||((o.k==='set'||o.k==='del')&&typeof o.path==='string'&&/^(photos|expenses|checks|meta)\/[\w.~:@+-]+$/.test(o.path)&&(o.k==='del'||(o.doc&&typeof o.doc==='object'))));
let healed=0;
function blank(){return{syn:{items:{},exp:{},chk:{},meta:{}},ob:[],cf:[],done:[],ui:{tab:'today',sel:null,sc:{},day:null},dev:null,cfg:null}}
function heal(){let n=0;
 try{
  if(!ST||typeof ST!=='object'){ST=blank();n++}
  const B=blank();
  for(const k of Object.keys(B)){if(ST[k]===undefined||(B[k]!==null&&typeof ST[k]!==typeof B[k])||(Array.isArray(B[k])&&!Array.isArray(ST[k]))){ST[k]=B[k];n++}}
  for(const k of['items','exp','chk','meta'])if(!ST.syn[k]||typeof ST.syn[k]!=='object'){ST.syn[k]={};n++}
  for(const id in ST.syn.items)if(!okItem(ST.syn.items[id])){delete ST.syn.items[id];n++}
  ST.ob=ST.ob.filter(o=>{const k=okOp(o);if(!k)n++;return k});
  ST.ob.forEach(o=>{if(o.k==='item'&&o.doc&&o.doc.del!==true){const t=normT(o.doc.t);if(t&&t!==o.doc.t){o.doc.t=t;n++}o.doc.x=String(o.doc.x).trim().slice(0,400)}});
  const seen=new Set();ST.ob=ST.ob.filter(o=>{if(o.k!=='item')return true;if(seen.has(o.id)){n++;return false}seen.add(o.id);return true});
  ST.cf=ST.cf.filter(c=>c&&typeof c.id==='string'&&okDoc(c.mine));
  if(!ST.ui||typeof ST.ui!=='object'){ST.ui=B.ui;n++}
  if(!ST.ui.sc||typeof ST.ui.sc!=='object')ST.ui.sc={};
  if(!['today','trip','book','list','money','mem'].includes(ST.ui.tab))ST.ui.tab='today';
 }catch(e){ST=blank();n++}
 if(n){healed+=n;save()}
 return n}
let saveT=0;
function save(now){if(!ST)return;clearTimeout(saveT);const go=()=>{IDB.set('kv','state',JSON.parse(JSON.stringify(ST)));try{localStorage.setItem(LK('ui'),JSON.stringify(ST.ui))}catch(e){}};if(now)go();else saveT=setTimeout(go,120)}
window.addEventListener('pagehide',()=>save(true));
document.addEventListener('visibilitychange',()=>{if(!ST||!TC)return;if(document.hidden){lsSet(LK('seen'),String(Date.now()));save(true)}else{if(!RO)poll();try{wxFetch();tdFetch()}catch(e){}try{locFix();const c=clock();if(c.live&&!ST.ui.pv&&ST.ui.day&&ST.ui.day!==TC.iso[c.day]&&tab==='today'&&!document.querySelector('.ov')){sel=c.day;ST.ui.day=TC.iso[c.day];render('saved')}}catch(e){}}});
function getPh(id){return phMem[id]||null}
async function setPh(id,img){const hi=id.startsWith('hi-');if(img){if(!hi)phMem[id]=img;await IDB.set('ph',id,img);if(hi)delete IDB.mem.ph[id]}else{delete phMem[id];await IDB.del('ph',id)}}
async function hiPh(id){const k='hi-'+id;if(phMem[k])return phMem[k];try{const v=await IDB.get('ph',k);return typeof v==='string'?v:null}catch(e){return null}}
/* Small previews: lists, covers and collages show a resized copy instead of the full photo, made once and kept on the phone.
   Full photos as text inside the page made Memories take seconds to open and could run the phone out of memory. */
const BLANK='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const THM=new Map(),THQ=[];let thBusy=false;
function thk(src,max){let h=0;const n=src.length,st=Math.max(1,(n/97)|0);for(let i=23;i<n;i+=st)h=(h*31+src.charCodeAt(i))|0;return max+'-'+n+'-'+(h>>>0).toString(36)}
function pic(src,max){if(!src||typeof src!=='string')return BLANK;if(!src.startsWith('data:image/')||src.length<90000)return src;const k=thk(src,max||600),u=THM.get(k);if(typeof u==='string')return u;
 if(u===undefined){THM.set(k,0);THQ.push([k,src,max||600]);setTimeout(thRun,0)}return BLANK+'" data-thk="'+k}
async function thRun(){if(thBusy)return;thBusy=true;try{while(THQ.length){const [k,src,max]=THQ.shift();let u=null;
 try{const c=await IDB.get('kv','th:'+k);if(typeof c==='string'&&c.startsWith('data:image/'))u=c}catch(e){}
 if(!u){try{const im=new Image();im.decoding='async';im.src=src;await im.decode();const sc=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*sc));cv.height=Math.max(1,Math.round(im.naturalHeight*sc));
   const cx=cv.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(im,0,0,cv.width,cv.height);u=cv.toDataURL('image/jpeg',.84);IDB.set('kv','th:'+k,u).then(()=>{delete IDB.mem.kv['th:'+k]})}catch(e){u=null}}
 THM.set(k,u||src);document.querySelectorAll('img[data-thk="'+k+'"]').forEach(im=>{im.src=u||src;im.removeAttribute('data-thk')});await new Promise(r=>setTimeout(r,16))}}finally{thBusy=false}}
async function thWarm(){try{const all=await IDB.range('kv','th:','th:\uffff');for(const key in all){const v=all[key];if(typeof v==='string'&&!THM.has(key.slice(3)))THM.set(key.slice(3),v)}}catch(e){}}

/* ================= crypto ================= */
let K=null,KRAW=null,TRIP=null;
async function deriveRaw(pass,salt,iter){const base=await crypto.subtle.importKey('raw',te.encode(pass),'PBKDF2',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},base,256))}
async function setKey(raw){KRAW=raw;K=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
 const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...te.encode(IS_AN?'trip':'trip:'+TID)])));TRIP=[...h].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function sealBytes(u8){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},K,u8));const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return o}
async function openBytes(u8){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u8.subarray(0,12)},K,u8.subarray(12)))}
const seal=async o=>b64(await sealBytes(te.encode(JSON.stringify(o))));
const unseal=async s=>JSON.parse(td.decode(await openBytes(unb64(s))));

/* ================= data (decrypted payload) ================= */
let D=null,DAYS=[],DOCS=[],BOOK=[],TODO0=[];
const SC=window.SCENES||{};
async function loadPayload(){
 if(IS_AN){const P=window.PAYLOAD;if(!P)throw new Error('payload missing');D=JSON.parse(td.decode(await openBytes(unb64(P.ct))))}
 else{let sealed=await idbRead('mytrips','kv','tripdef:'+TID);
  if(typeof sealed!=='string'){try{const r=await fetch('trips.json',{cache:'no-store'});if(r.ok){const L=await r.json();const e=(Array.isArray(L)?L:[]).find(x=>x&&x.id===TID);if(e&&e.file){const f=await fetch(e.file);if(f.ok){const u8=new Uint8Array(await f.arrayBuffer());D=JSON.parse(td.decode(await openBytes(u8)))}}}}catch(e){}}
  else D=await unseal(sealed);
  if(!D){const c=await IDB.get('kv','def');if(typeof c==='string')D=await unseal(c)}
  if(!D||!Array.isArray(D.days))throw new Error('trip missing');
  try{await IDB.set('kv','def',await seal(D))}catch(e){}}
 if(!IS_AN){for(const k of ["book","docs","do","dont"])if(!Array.isArray(D[k]))D[k]=[];for(const d of D.days)if(d&&!Array.isArray(d.items))d.items=[]}
 D.days=D.days.filter(d=>d&&Number.isInteger(d.n)&&Array.isArray(d.items));
 if(!IS_AN){const S=v=>typeof v==='string'?v:v==null?'':String(v),W=v=>/^[\w-]+$/.test(S(v))?S(v):'';
  D.days.forEach(d=>{d.title=S(d.title);d.stay=S(d.stay);d.note=S(d.note);d.th=W(d.th)||'sky';d.sc=W(d.sc)||'pin';if(d.dow!=null)d.dow=S(d.dow).slice(0,4);
   d.items=d.items.filter(i=>i&&typeof i==='object'&&/^[\w.~:@+-]+$/.test(S(i.id))&&normT(i.t)).map(i=>({id:S(i.id),t:normT(i.t),x:S(i.x).slice(0,400)||'…',g:(Array.isArray(i.g)?i.g:[]).filter(g=>Array.isArray(g)).map(g=>[W(g[0])||'a',S(g[1])]),docs:(Array.isArray(i.docs)?i.docs:[]).map(S)}))});
  D.book=D.book.filter(b=>b&&typeof b==='object').map(b=>Object.assign({},b,{k:S(b.k),c:W(b.c)||'sky',t:S(b.t),w:S(b.w),ref:S(b.ref),pol:S(b.pol),cat:S(b.cat),amt:+b.amt||0,docs:(Array.isArray(b.docs)?b.docs:[]).map(S),ph:b.ph?S(b.ph):''}));
  D.docs=D.docs.filter(x=>x&&typeof x==='object'&&/^[\w-]+$/.test(S(x.id))&&/^[\w.-]+$/.test(S(x.file))).map(x=>Object.assign({},x,{title:S(x.title),grp:S(x.grp)||'Documents',mime:S(x.mime),src:S(x.src)||'file'}));
  const L=a=>(Array.isArray(a)?a:[]).filter(x=>Array.isArray(x)&&Array.isArray(x[1])).map(x=>[S(x[0]),x[1].map(S)]);D.todo=L(D.todo);D.ess=L(D.ess);D.do=D.do.map(S);D.dont=D.dont.map(S)}D.docs=Array.isArray(D.docs)?D.docs:[];D.book=Array.isArray(D.book)?D.book:[];D.todo=Array.isArray(D.todo)?D.todo:[];D.ess=Array.isArray(D.ess)?D.ess:[];D.do=Array.isArray(D.do)?D.do:[];D.dont=Array.isArray(D.dont)?D.dont:[];
 DAYS=D.days;DOCS=D.docs;BOOK=D.book;TODO0=D.todo;buildTC()}

/* ================= Firestore REST sync ================= */
const FS={base:'https://firestore.googleapis.com/v1'};
const SYNC={live:false,ro:false,denied:false,err:'',busy:false,ut:{},phut:{},last:0};
function cfg(){const c=window.FB&&window.FB.projectId&&window.FB.apiKey?window.FB:(ST&&ST.cfg&&ST.cfg.projectId&&ST.cfg.apiKey?ST.cfg:null);return c}
function enc(v){if(v===null||v===undefined)return{nullValue:null};if(typeof v==='string')return{stringValue:v};if(typeof v==='boolean')return{booleanValue:v};if(typeof v==='number')return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};if(typeof v==='object'){const f={};for(const k in v)f[k]=enc(v[k]);return{mapValue:{fields:f}}}return{nullValue:null}}
function dec(x){if(!x)return null;if('stringValue'in x)return x.stringValue;if('integerValue'in x)return Number(x.integerValue);if('doubleValue'in x)return x.doubleValue;if('booleanValue'in x)return x.booleanValue;if('mapValue'in x){const o={},f=x.mapValue.fields||{};for(const k in f)o[k]=dec(f[k]);return o}if('arrayValue'in x)return(x.arrayValue.values||[]).map(dec);return null}
const decFields=f=>{const o={};for(const k in(f||{}))o[k]=dec(f[k]);return o};
const encFields=o=>{const f={};for(const k in o)f[k]=enc(o[k]);return f};
async function api(method,path,qs,body){
 const c=cfg();if(!c)throw{code:'nocfg'};
 const base=(c.apiBase||FS.base);const url=`${base}/projects/${encodeURIComponent(c.projectId)}/databases/${encodeURIComponent(c.databaseId||"(default)")}/documents/trips/${TRIP}${path?'/'+path:''}`;
 const q=new URLSearchParams();q.set('key',c.apiKey);(qs||[]).forEach(([k,v])=>q.append(k,v));
 let r;try{r=await fetch(url+'?'+q.toString(),{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined})}catch(e){throw{code:'unavailable'}}
 let j=null;try{j=await r.json()}catch(e){}
 if(r.ok){if(j===null||typeof j!=='object')throw{code:'unavailable'};return{status:r.status,json:j}}
 if(j===null&&r.status!==404)throw{code:'unavailable'};
 const st=j&&j.error&&j.error.status||'';
 if(r.status===404)return{status:404,json:null};
 if(r.status===409||r.status===412||st==='FAILED_PRECONDITION'||st==='ABORTED'||(r.status===400&&/precondition/i.test(JSON.stringify(j||{}))))throw{code:'precondition'};
 if(r.status===403||r.status===401||st==='PERMISSION_DENIED'||st==='UNAUTHENTICATED')throw{code:'denied',msg:j&&j.error&&j.error.message};
 if(r.status===400&&/API key/i.test(JSON.stringify(j||{})))throw{code:'denied'};
 if(r.status===429||r.status>=500)throw{code:'unavailable'};
 throw{code:'invalid',msg:j&&j.error&&j.error.message}}
async function listAll(coll,mask){const out=[];let tok='';for(let i=0;i<40;i++){const qs=[['pageSize','300']];if(tok)qs.push(['pageToken',tok]);(mask||[]).forEach(m=>qs.push(['mask.fieldPaths',m]));const r=await api('GET',coll,qs);if(r.status!==200||!r.json)throw{code:'unavailable'};const j=r.json;(j.documents||[]).forEach(d=>out.push(d));tok=j.nextPageToken;if(!tok)break}return out}
const idOf=d=>d.name.split('/').pop();
async function wire(path,doc){if(path==='meta/travel')return{at:doc.at,ct:await seal(doc.plan)};const[c,id]=path.split('/');if(c==='photos')return{by:doc.by||'',at:doc.at||0,ct:await seal({img:doc.img})};if(c==='expenses')return{by:doc.by||'',at:doc.at||0,ct:await seal(doc)};if(c==='meta'&&id==='lists')return{at:doc.at||0,ct:await seal({l:doc.l})};return doc}
async function itemFromRemote(d){const f=decFields(d.fields);if(!Number.isInteger(f.rev)||typeof f.ct!=='string')return null;try{const o=await unseal(f.ct);const v=Object.assign({},o,{rev:f.rev,ut:d.updateTime});return okItem(v)?v:null}catch(e){return null}}
async function poll(force){
 if(!cfg()||!K||!ST||SYNC.busy||document.hidden)return;SYNC.busy=true;
 try{
  let ch=false;
  // cheap check first: one read of the change beacon; skip the full read when nothing changed (full read at least every 5 min)
  if(!force&&SYNC.full&&Date.now()-SYNC.full<300000){try{const b=await api('GET','meta/beat');const bv=b.status===200?String(decFields(b.json.fields).v||''):'none';if(bv===SYNC.beat){SYNC.live=true;SYNC.denied=false;SYNC.err='';SYNC.last=Date.now();status();return}SYNC.nbeat=bv}catch(e){if(e&&e.code==='denied')throw e}}
  // items
  const its=await listAll('items');const seen={};
  for(const d of its){const id=idOf(d);const o=ST.syn.items[id];seen[id]=1;if(o&&o.ut===d.updateTime)continue;const v=await itemFromRemote(d);if(v){ST.syn.items[id]=v;ch=true}}
  for(const id in ST.syn.items)if(!seen[id]){delete ST.syn.items[id];ch=true}
  // photos (metadata only first)
  const phs=await listAll('photos',['at']);const pseen={};
  for(const d of phs){const id=idOf(d);pseen[id]=1;if(SYNC.phut[id]===d.updateTime||pendingPath('photos/'+id))continue;
   try{const r=await api('GET','photos/'+id);if(r.status===200){const f=decFields(r.json.fields);const o=await unseal(f.ct);if(getPh(id)!==o.img)await setPh('hi-'+id,null);await setPh(id,o.img);SYNC.phut[id]=d.updateTime;ch=true}}catch(e){if(e&&e.code!=='precondition')throw e}}
  for(const id in SYNC.phut)if(!pseen[id]&&!pendingPath('photos/'+id)){delete SYNC.phut[id];await setPh(id,null);await setPh('hi-'+id,null);ch=true}
  // expenses
  const exs=await listAll('expenses');const eseen={};
  for(const d of exs){const id=idOf(d);eseen[id]=1;if(pendingPath('expenses/'+id))continue;const f=decFields(d.fields);try{const o=await unseal(f.ct);if(o&&typeof o.a==='number'&&JSON.stringify(ST.syn.exp[id])!==JSON.stringify(o)){ST.syn.exp[id]=o;ch=true}}catch(e){}}
  for(const id in ST.syn.exp)if(!eseen[id]&&!pendingPath('expenses/'+id)){delete ST.syn.exp[id];ch=true}
  // checks + budget
  const cks=await listAll('checks');for(const d of cks){const id=idOf(d);const f=decFields(d.fields);if(typeof f.v==='boolean'&&!pendingPath('checks/'+id)&&ST.syn.chk[id]!==f.v){ST.syn.chk[id]=f.v;ch=true}}
  const mt=await listAll('meta');for(const d of mt){if(idOf(d)==='budget'){const f=decFields(d.fields);if(typeof f.v==='number'&&!pendingPath('meta/budget')&&ST.syn.meta.budget!==f.v){ST.syn.meta.budget=f.v;ch=true}}}
  if(!IS_AN&&!pendingPath('meta/travel')){
   const entry=mt.find(x=>idOf(x)==='travel')
   if(entry)try{const plan=await unseal(decFields(entry.fields).ct)
    if(plan?.pins&&Array.isArray(plan.bookings)&&JSON.stringify(plan)!==JSON.stringify(plans())&&!pendingPath('meta/travel')){ST.syn.meta.travel=plan;applyPlans();ch=true}
   }catch{}
  }
  // custom lists (from the Kit)
  for(const d of mt){if(idOf(d)==='lists'){const f=decFields(d.fields);if(typeof f.ct==='string'&&!pendingPath('meta/lists')){try{const o=await unseal(f.ct);if(Array.isArray(o.l)&&JSON.stringify(ST.syn.meta.lists||[])!==JSON.stringify(o.l)){ST.syn.meta.lists=o.l;ch=true}}catch(e){}}}}
  if(SYNC.nbeat!==undefined){SYNC.beat=SYNC.nbeat;delete SYNC.nbeat}else{try{const b=mt.find(d=>idOf(d)==='beat');SYNC.beat=b?String(decFields(b.fields).v||''):'none'}catch(e){}}
  SYNC.full=Date.now();
  SYNC.live=true;SYNC.denied=false;SYNC.err='';SYNC.last=Date.now();
  if(ch){detect();save();softRender()}
  status();
 }catch(e){SYNC.live=false;if(e&&e.code==='denied'){SYNC.denied=true;SYNC.err=e.msg||'Access denied'}else if(e&&e.code!=='unavailable'){SYNC.err=(e&&(e.msg||e.code))||'error'}status()}
 finally{SYNC.busy=false}}
const pendingPath=p=>ST.ob.some(o=>o.path===p);

/* ================= outbox and conflicts ================= */
const sameItem=(a,b)=>!!a.del===!!b.del&&(a.del||(a.t===b.t&&a.x===b.x));
function queueItem(id,doc){const b=ST.syn.items[id]?ST.syn.items[id].rev:0;const ex=ST.ob.find(o=>o.k==='item'&&o.id===id);if(ex)ex.doc=doc;else ST.ob.push({k:'item',id,doc,base:b});save();flush();status()}
function queueSet(path,doc){ST.ob=ST.ob.filter(o=>o.path!==path);ST.ob.push({k:'set',path,doc});save();flush()}
function queueDel(path){ST.ob=ST.ob.filter(o=>o.path!==path);ST.ob.push({k:'del',path});save();flush()}
let flushing=false,retry=0;
async function runOp(op){
 if(op.k==='item'){
  for(let tries=0;tries<4;tries++){
   const g=await api('GET','items/'+op.id);let r=null,ut=null;if(g.status===200){const f=decFields(g.json.fields);ut=g.json.updateTime;r=await itemFromRemote(g.json)}
   const rr=g.status===200?(Number.isInteger(decFields(g.json.fields).rev)?decFields(g.json.fields).rev:0):0;
   if(rr!==op.base){if(r&&sameItem(r,op.doc)){ST.syn.items[op.id]=r;return}throw{code:'conflict',remote:r,rr}}
   const body={fields:encFields({rev:rr+1,by:DEV(),at:Date.now(),ct:await seal(op.doc)})};
   const pre=g.status===200?[['currentDocument.updateTime',ut]]:[['currentDocument.exists','false']];
   try{const w=await api('PATCH','items/'+op.id,pre,body);const nv=await itemFromRemote(w.json);if(nv)ST.syn.items[op.id]=nv;else ST.syn.items[op.id]=Object.assign({},op.doc,{rev:rr+1});return}
   catch(e){if(e&&e.code==='precondition')continue;throw e}}
  throw{code:'unavailable'}}
 else if(op.k==='set'){const[c,id]=op.path.split('/');await api('PATCH',op.path,[],{fields:encFields(await wire(op.path,op.doc))});if(c==='expenses')ST.syn.exp[id]=op.doc;if(c==='checks')ST.syn.chk[id]=op.doc.v;if(c==='meta'&&id==='budget')ST.syn.meta.budget=op.doc.v;if(c==='meta'&&id==='lists')ST.syn.meta.lists=op.doc.l}
 else if(op.k==='del'){await api('DELETE',op.path,[])}}
async function flush(){
 if(flushing||!cfg()||!K||SYNC.ro||SYNC.denied)return;flushing=true;
 let wrote=0;try{while(ST.ob.length){const op=ST.ob[0];
  const snap=JSON.stringify(op.doc||null);
  try{await runOp(op);const i=ST.ob.indexOf(op);if(i>=0){if(op.k==='item'&&JSON.stringify(op.doc||null)!==snap){op.base=ST.syn.items[op.id]?ST.syn.items[op.id].rev:op.base}else ST.ob.splice(i,1)}retry=0;wrote++;save()}
  catch(e){
   if(e&&e.code==='conflict'){{const i=ST.ob.indexOf(op);if(i>=0)ST.ob.splice(i,1)}ST.cf.push({id:op.id,mine:op.doc,theirs:e.remote,rr:e.rr||0});save();status();showConflict();continue}
   if(e&&e.code==='denied'){SYNC.denied=true;SYNC.err=e.msg||'Access denied';break}
   if(e&&e.code==='invalid'){toast('One change could not be shared and was kept on this phone.');{const i=ST.ob.indexOf(op);if(i>=0)ST.ob.splice(i,1)}save();continue}
   retry++;setTimeout(flush,Math.min(30000,1500*Math.pow(2,Math.min(retry,4))));break}}
  if(wrote){try{const v=Date.now()+'.'+DEV();await api('PATCH','meta/beat',[],{fields:encFields({v,at:Date.now()})});SYNC.beat=v}catch(e){}}
 }finally{flushing=false;status();softRender()}}
function detect(){let moved=false;ST.ob=ST.ob.filter(o=>{if(o.k!=='item')return true;const r=ST.syn.items[o.id];const rr=r?r.rev:0;if(rr===o.base)return true;
  if(r&&sameItem(r,o.doc)){moved=true;return false}
  ST.cf.push({id:o.id,mine:o.doc,theirs:r||null,rr});moved=true;return false});
 if(moved){save();showConflict()}}
setInterval(()=>{if(ST&&TC&&ST.ob.length)flush()},20000);
setInterval(()=>{if(TC&&!RO)poll()},12000);
window.addEventListener('online',()=>{if(!TC)return;retry=0;flush();poll();try{locFix();wxFetch();tdFetch()}catch(e){}});
const DEV=()=>{if(!ST.dev){ST.dev='d'+Math.random().toString(36).slice(2,8);save()}return ST.dev};

/* ================= derived data ================= */
const dayOf=n=>DAYS.find(d=>d.n===n);
function ovMap(){const m=Object.assign({},ST.syn.items);ST.ob.forEach(o=>{if(o.k==='item')m[o.id]=Object.assign({},o.doc,{pending:true})});return m}
function itemsFor(n){const m=ovMap(),day=dayOf(n),out=[];if(!day)return out;
 day.items.forEach((b,i)=>{const o=m[b.id];if(o&&o.del)return;out.push({id:b.id,t:o&&o.t?o.t:b.t,x:o&&o.x?o.x:b.x,g:b.g,docs:b.docs||[],ord:i,pending:!!(o&&o.pending),base:true,edited:!!o})});
 for(const id in m){const o=m[id];if(o.own&&o.d===n&&!o.del&&okDoc(o))out.push({id,t:o.t,x:o.x,g:[],docs:[],ord:999,pending:!!o.pending,base:false})}
 out.sort((a,b)=>mins(a.t)-mins(b.t)||a.ord-b.ord);return out}
function kindOf(x){const s=x.toLowerCase();
 if(/sunset|sunrise/.test(s))return'sun';if(/wake up|alarm/.test(s))return'alarm';
 if(/breakfast|lunch|dinner|snack|tea\b|meal|ice cream/.test(s))return'food';
 if(/snorkel|speedboat|glass-bottom|elephant beach|coral/.test(s))return'snorkel';
 if(/theme park|water park|rides|imagicaa|splash|wave pool/.test(s))return'park';
 if(/cellular|light & sound|show|ross island|ruins|north bay|lighthouse|natural bridge|jail/.test(s))return'sight';
 if(/ferry|makruzz|nautika|jetty|boat/.test(s))return'ferry';
 if(/flight|indigo|airport|land at|bag drop|security|gate|terminal/.test(s))return'plane';
 if(/cab|drive|transfer|pick-?up/.test(s))return'cab';
 if(/beach|radhanagar|kalapathar|bharatpur|laxmanpur|cove|sand|swim|pool/.test(s))return'beach';
 if(/check in|check-in|check out|hotel|nap|rest|bed|sleep|lights out|freshen|resort/.test(s))return'bed';
 if(/pack|id\b|print|ticket/.test(s))return'pack';return'pin'}
const TZ=()=>(TC&&Number.isFinite(TC.tz)?TC.tz:330)*60000;
function ist(){const d=new Date(Date.now()+TZ());return{y:d.getUTCFullYear(),mo:d.getUTCMonth(),d:d.getUTCDate(),m:d.getUTCHours()*60+d.getUTCMinutes(),iso:d.toISOString().slice(0,10)}}
const isoP=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?{y:+m[1],mo:+m[2]-1,d:+m[3]}:null};
const dom=n=>{const p=isoP(TC.iso[n]);return p?p.d:n};
const dayLbl=n=>{const p=isoP(TC.iso[n]);return p?p.d+' '+MON[p.mo]:String(n)};
const dIdx=n=>DAYS.findIndex(d=>d.n===n);
const tripUTC=(n,h,m)=>{const p=isoP(TC.iso[n]);return p?Date.UTC(p.y,p.mo,p.d,h||0,m||0)-TZ():0};
function clock(){const p=ST.ui.pv;if(p&&okDay(p.day)&&p.m>=0)return{day:p.day,m:p.m,pv:true};
 const n=ist();const live=DAYS.find(d=>TC.iso[d.n]===n.iso);if(live)return{day:live.n,m:n.m,live:true};
 const f=isoP(TC.iso[DAYS[0].n]);const diff=Math.ceil((Date.UTC(f.y,f.mo,f.d)-Date.UTC(n.y,n.mo,n.d))/864e5);return{day:diff>0?DAYS[0].n:DAYS[DAYS.length-1].n,m:0,before:diff>0,after:diff<=0,diff}}
let tab='today',sel=null;
const theme=d=>{const t=/^[\w-]+$/.test(String(d.th||''))?d.th:'sky';return `--tbg:var(--${t});--ts:var(--${t}-s)`};
const dow=d=>esc(d.dow)+' '+dayLbl(d.n);
const early=its=>its.length&&mins(its[0].t)<360;
const ICON={today:'<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>',trip:'<path d="M3 12l18-8-7 18-3-8z"/>',book:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',money:'<circle cx="12" cy="12" r="9"/><path d="M9 9h5a2 2 0 010 4h-4a2 2 0 000 4h5"/>',mem:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'};
const TABS0=[['today','Today'],['trip','Trip'],['book','Bookings'],['list','Lists'],['money','Money']],TABSRO=[['mem','Memories'],['today','Days'],['book','Bookings'],['list','Lists'],['money','Money']];
const tabsNow=()=>RO?TABSRO:TABS0;
function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,2600)}
function fixed(e){healed++;try{heal()}catch(x){}try{console.warn('auto-fixed',e&&(e.message||e.code))}catch(x){}}
function status(){const el=$('stat');if(!el)return;const n=ST.ob.length,c=ST.cf.length;let h;
 if(!cfg())h=`<b class="w">Not shared yet</b><span>${n?n+' change'+(n>1?'s':'')+' saved here':'Saved on this phone'}</span><button data-a="settings">Set up sync</button>`;
 else if(SYNC.denied)h=`<b class="r">Sync blocked</b><span>Check the Firebase rules</span><button data-a="settings">Fix</button>`;
 else if(c)h=`<b class="r">Needs your decision</b><button data-a="conf">Review</button>`;
 else if(!SYNC.live)h=`<b class="w">Offline</b><span>${n?n+' waiting to send':'Everything saved on this phone'}</span>`;
 else if(n)h=`<b class="w">${n} waiting</b><span>Sending…</span>`;
 else h=`<b>Synced</b><span>Shared with your partner</span>`;
 el.innerHTML=h+`<span class="sbtns${/<button/.test(h)?'':' push'}"><button class="gear" data-a="search" aria-label="Search"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button><button class="sos" data-a="sos" aria-label="Emergency card">SOS</button>${!modern&&cfg()?'<button class="gear" data-a="settings" aria-label="Settings">⚙</button>':''}</span>`}
const stat=()=>`<div class="stat" id="stat"></div>`;
function goHome(){if(modern&&history.state?.secondary){if(document.referrer&&new URL(document.referrer).origin===location.origin&&/\/(index\.html)?$/.test(new URL(document.referrer).pathname))history.go(-2);else location.replace('index.html');return}try{const r=document.referrer;if(r&&history.length>1){const u=new URL(r);if(u.origin===location.origin&&/\/(index\.html)?$/.test(u.pathname)){history.back();setTimeout(()=>location.replace('index.html'),700);return}}}catch(e){}location.replace('index.html')}
window.goHome=goHome;
const back=()=>`${modern?'<div class="tripTools">':''}<a class="mtback" href="index.html" data-home="1" aria-label="Back to My Trips"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>My Trips</a>${modern?'<button class="kidsKey" data-a="play3">✦ Kids Mode</button><button type="button" data-a="settings" aria-label="Settings"><svg width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h7m4 0h7M3 12h12m4 0h2M3 18h2m4 0h12"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="7" cy="18" r="2"/></svg>Settings</button></div>':''}`+((!RO&&realAfter())?`<div class="edbar" role="status"><span><b>Editing a completed trip</b><small>Changes are shared with your partner.</small></span><button data-a="editdone">Done editing</button></div>`:'');

/* ================= views ================= */
function drawNav(){
 const tabs=tabsNow(),buttons=$('nav').querySelectorAll('[data-t]')
 if(modern&&buttons.length===tabs.length&&tabs.every(([k,l],i)=>buttons[i].dataset.t===k&&buttons[i].getAttribute('aria-label')===l)){
  buttons.forEach(b=>b.setAttribute('aria-selected',String(tab===b.dataset.t)))
  return
 }
 $('nav').innerHTML=tabs.map(([k,l])=>`<button data-t="${k}" aria-selected="${tab===k}" aria-label="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg><span>${l}</span></button>`).join('')}
function thumb(it){const ph=getPh(it.id),k=kindOf(it.x);
 return `<button class="th" data-ph="${esc(it.id)}" data-q="${esc(it.x.slice(0,60))}" aria-label="${ph?'Change photo':'Add photo'}">${ph?`<img src="${pic(ph,240)}" alt="">`:`<svg viewBox="0 0 96 96" width="52" height="52" aria-hidden="true"><use href="#k-${k}"/></svg>`}<i>${ph?'✎':'+'}</i></button>`}
function installBanner(){let standalone=false;try{standalone=!!(window.navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))}catch(e){}if(standalone||ST.ui.nohint)return'';
 return `<div class="install"><div><b>Install this app.</b> Tap the Share button in Safari, then Add to Home Screen. It then opens full screen and works with no signal.</div><button data-a="hint">Got it</button></div>`}
function glance(its,dn,isNow,c){try{const n=its.length,k=its.filter(i=>dn.has(i.id)).length;const hmn=t=>{const m=/^(\d+):(\d+)/.exec(t||'');return m?(+m[1])*60+(+m[2]):-1};
let nx=its.find(i=>!dn.has(i.id)&&(!isNow||hmn(i.t)>=c.m))||its.find(i=>!dn.has(i.id));
const txt=!n?'Nothing planned yet':(k===n?'All done. Enjoy the rest of the day.':nx?`Next ${esc(nx.t||'')} ${esc(String(nx.x||'').slice(0,46))}`:'');
return `<div class="glance"><div class="gl-n"><b>${k}</b>/${n}<span>done</span></div><div class="gl-t">${txt}</div><div class="gl-bs">${flightsAll().some(f=>f.day===sel)?'<button class="btn ghost gl-b" data-a="checkin">Check-in</button>':''}<button class="btn ghost gl-b" data-a="pack">Pack</button></div></div>`}catch(e){return''}}
const TA_APP='https://www.tripadvisor.in/';
const TA_PLACE={10:'Khopoli',11:'Andheri East Mumbai',12:'Port Blair',13:'Havelock Island',14:'Havelock Island',15:'Havelock Island',16:'Havelock Island',17:'Neil Island Andaman',18:'Port Blair',19:'Port Blair',20:'Port Blair'};
function taCard(n){const p=(IS_AN?TA_PLACE[n]:(TC&&TC.ta&&TC.ta[n]))||(TC&&TC.region)||'Andaman',q=encodeURIComponent(p);
 return `<div class="card ta"><div class="eyebrow" style="margin-bottom:8px">Activities and food · ${esc(p)}</div><div class="tarow"><a class="btn ghost" data-ta="1" href="https://www.tripadvisor.in/Search?q=${q}%20things%20to%20do" target="_blank" rel="noopener noreferrer">Things to do</a><a class="btn ghost" data-ta="1" href="https://www.tripadvisor.in/Search?q=${q}%20restaurants" target="_blank" rel="noopener noreferrer">Where to eat</a><a class="btn ghost" data-ta="1" href="${TA_APP}" target="_blank" rel="noopener noreferrer">Open TripAdvisor</a></div></div>`}
const icons=['M5 4h14v17H5zM9 2v4m6-4v4M5 9h14m-11 4h3m2 0h3m-8 4h3','M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2','M4 7h16v14H4zM9 7V3h6v4M8 8v12m8-12v12','M20 8H3V5l15-3v6M3 8v13h17V8m0 5h-6v4h6','M2 13l8-3 1-7q1-3 2 0l1 7 8 3v2l-8-1v5l2 2H8l2-2v-5l-8 1z','M2 18h20M4 18a8 8 0 0 1 16 0M12 10V6m-2 0h4M3 21h18','M2 20V5m0 11h20v4m0-4v-5H11v5M5 10h3v3H5z','M2 20L10 5l4 7 3-4 6 12zM7 11l3 2 3-2']
function ico(n){return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[n]+'"/></svg>'}
function tripBanner(d){
 const cover=getPh('cover-'+d.n)
 return `<div class="tripBanner"><div class="posterArt">${cover?`<img alt="" src="${pic(cover,1400)}">`:TripArt.art(worldIndex)}</div>
 <small>●　${esc(TC.region||'Family trip')}</small><strong>${esc(TC.title)}</strong>
 <span>${esc(TC.range)} · ${DAYS.length} days</span>
 <button data-ph="cover-${d.n}" data-q="${esc(d.title)}" aria-label="Change day photo">＋ Photo</button></div>`
}
function agendaItem(it,dn,index){
 const symbol=/flight|fly/i.test(it.x)?4:/lunch|dinner|breakfast|food/i.test(it.x)?5:/hotel|check.in|stay/i.test(it.x)?6:7
 const el=document.createElement('ol')
 el.innerHTML=row(it,dn)
 const li=el.firstElementChild,body=li.querySelector('.x'),controls=li.querySelector('.acts')
 body.querySelector('.tt').remove()
 for(const n of [...body.childNodes])if(n.nodeType===3)n.remove()
 return `<li class="${li.className}" data-id="${esc(it.id)}"><time>${esc(it.t)}</time>
 <i>${ico(symbol)}</i><details ${index===0?'open':''}><summary>${esc(it.x)}${it.pending?' · Pending':''}</summary>
 <div class="agendaBody">${body.innerHTML}
 <div class="agendaTools">${li.querySelector('.th').outerHTML}${controls.outerHTML}<button class="agendaLink" data-t="book">Bookings →</button></div></div></details></li>`
}
function tripExtras(){
 const b=BOOK[0]
 const checks=D.ess.flatMap(([,items],j)=>items.map((_,k)=>ST.syn.chk[(j+TODO0.length)+'-'+k]))
 const count=checks.filter(Boolean).length
 return `<button class="paperPass" data-t="book"><small>${b?esc(b.k):'Reservations'}</small>
 <strong>${b?esc(b.t):'Add a booking'}</strong><span>${b?esc(b.w):'Keep tickets and stays here'}</span>
 <div><i></i>Bookings →</div></button>
 <section class="packBox"><small>Before you leave</small><strong>${checks.length?count+' of '+checks.length+' packed':'Packing list'} ${ico(2)}</strong>
 <div><i style="width:${checks.length?100*count/checks.length:0}%"></i></div><button class="btn" data-t="list">Packing list →</button></section>`
}
function illustratedDay(d,c,its,dn,h,now){
 const n=DAYS.indexOf(d)+1
 const list=its.map((it,j)=>agendaItem(it,dn,j)).join('')
 $('pane').innerHTML=`${back()}${tripBanner(d)}<div class="bookSpread"><div>
 ${h}<div class="dayTitle"><h1>${esc(d.title)}</h1><small>Day ${n} / ${DAYS.length}</small></div>
 ${now?'<div id="leavec"></div><section class="now" id="nowc" style="'+theme(d)+'"></section>':''}
 ${kidCard(d,its,dn)}
 <ol class="tl agenda" style="${theme(d)}">${list}</ol>
 ${!list?'<div class="packBox"><strong>Plan this day</strong>Add your first stop when you’re ready.</div>':''}
 <div class="addrow"><button class="btn" data-a="add">＋ Add activity</button><button class="play3" data-a="play3">✦ Play in 3D</button></div>
 ${d.note?`<div class="note">${esc(d.note)}</div>`:''}
 ${glance(its,dn,now,c)}${stat()}${taCard(sel)}${installBanner()}</div>
 <div>${tripExtras()}${dashboard(d,its,dn)}${locCard(sel)}
 ${!c.live&&!c.pv?'<button class="btn ghost" data-a="pvon">Try live mode →</button>':''}</div></div>`
 status();mountDay();paintInfo();wxFetch();tdFetch();if(now)paintNow()
}

function viewToday(){
 const c=clock();if(sel==null||!dayOf(sel))sel=c.day;const d=dayOf(sel);const its=itemsFor(sel);const dn=new Set(ST.done);for(const kk in ST.syn.chk)if(kk.startsWith('a_')){const id0=kk.slice(2);ST.syn.chk[kk]?dn.add(id0):dn.delete(id0)}
 let h=modern?"":`${back()}<div class="top"><div><div class="eyebrow">${dow(d)}</div><h1>${esc(d.title)}</h1></div></div>${installBanner()}${stat()}`;
 h+=`<div class="chips" role="group" aria-label="Pick a day">${DAYS.map(x=>`<button class="chip${x.n===c.day&&(c.live||c.pv)?' today':''}" data-d="${x.n}" aria-pressed="${x.n===sel}"><b>${dom(x.n)}</b><span>${esc(x.dow)}</span></button>`).join('')}</div>`;
 if(RO)h+=`<div class="note memnote" style="margin:0 0 14px"><b>A completed trip.</b> Photos and notes are kept safe as memories. <button class="btn ghost" data-t="mem" style="padding:4px 10px;min-height:0;border-radius:10px">Open Memories</button></div>`;
 else if(!modern&&!c.live&&!c.pv)h+=`<div class="note" style="margin:0 0 14px;background:var(--sky)"><b style="color:var(--sky-s)">${c.before?`Trip starts in ${c.diff} day${c.diff===1?'':'s'}.`:'Trip is over.'}</b> The Now card goes live on ${MON[isoP(TC.iso[DAYS[0].n]).mo]} ${dom(DAYS[0].n)}. <button class="btn ghost" data-a="pvon" style="padding:4px 10px;min-height:0;border-radius:10px">Preview a time</button></div>`;
 if(c.pv)h+=`<div class="card" style="margin-bottom:14px"><div class="eyebrow" style="margin-bottom:8px">Preview mode</div><div class="pv"><select class="in" id="pvd" aria-label="Preview day">${DAYS.map(x=>`<option value="${x.n}"${x.n===c.day?' selected':''}>${dow(x)}</option>`).join('')}</select><input class="in" id="pvt" type="time" value="${hm(c.m)}" aria-label="Preview time"></div><button class="btn ghost" data-a="pvoff">Use real clock</button></div>`;
 const isNow=(c.live||c.pv)&&c.day===sel;
 if(modern)return illustratedDay(d,c,its,dn,h,isNow)
 if(isNow)h+=`<div id="leavec"></div><section class="now" style="${theme(d)}" id="nowc"></section>`;
 h+=locCard(sel);h+=kidCard(d,its,dn);
 const cover=getPh('cover-'+sel);
 h+=`<div class="cover" style="${theme(d)}"><div class="art">${cover?`<img src="${pic(cover,1400)}" alt="">`:modern?TripArt.art(worldIndex):SC[d.sc]||''}</div><button class="photo" data-ph="cover-${sel}" data-q="${esc(d.title)}">${cover?'Change photo':'Add photo'}</button><div class="meta"><div style="display:flex;gap:6px;flex-wrap:wrap">${early(its)?'<span class="pill rose">Early start '+its[0].t+'</span>':''}<span class="pill mint">${esc(d.stay.replace(/ \(.*\)/,''))}</span></div></div></div>${modern?dashboard(d,its,dn):'<div class="dinfo" id="dinfo"></div>'}${glance(its,dn,isNow,c)}`;
 h+=taCard(sel);
 h+=`<div class="addrow"><button class="btn" data-a="add">+ Add activity</button></div>`;
 h+=`<ol class="tl" style="${theme(d)}">${its.length?its.map(it=>row(it,dn)).join(''):'<li><span></span><div class="x" style="color:var(--soft)">No activities yet. Tap Add activity.</div><span></span></li>'}</ol>`;
 if(d.note)h+=`<div class="note"><b>Note.</b> ${esc(d.note)}</div>`;
 $('pane').innerHTML=h;status();if(modern)mountDay();paintInfo();wxFetch();tdFetch();if(isNow)paintNow()}
function row(it,dn){const k=it.id;
 return `<li data-id="${esc(k)}" class="${dn.has(k)?'done':''}">${thumb(it)}<div class="x"><div class="tt">${esc(it.t)}${it.pending?'<span class="pend" title="Not shared yet"></span>':''}</div>${esc(it.x)}${it.g.map(g=>`<div class="tag ${esc(g[0])}">${esc(g[1])}</div>`).join('')}${it.docs.length?`<div class="dchips">${it.docs.map(i=>`<button class="dchip" data-doc="${esc(i)}">${esc(docShort(i))}</button>`).join('')}</div>`:''}${xtra(it)}</div><div class="acts"><button class="ck" data-k="${esc(k)}" aria-label="Mark done"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></button><button data-edit="${esc(k)}" aria-label="Edit activity"><svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/></svg></button></div></li>`}
function paintNow(){
 const c=clock();const el=$('nowc');if(!el)return;const its=itemsFor(sel);if(!its.length){el.innerHTML='<div class="big">No activities today.</div>';return}
 let cur=-1;its.forEach((it,i)=>{if(mins(it.t)<=c.m)cur=i});let html;
 if(cur===its.length-1&&c.m>=mins(its[cur].t)+90)html=`<div class="lbl"><span class="eyebrow">Day complete</span></div><div class="big">That's a wrap for day ${dIdx(sel)+1}. Rest well.</div>`;
 else{const ci=cur>=0?its[cur]:null,ni=its[cur+1];const left=ni?mins(ni.t)-c.m:0;const span=ci&&ni?mins(ni.t)-mins(ci.t):1;const pr=ci&&ni?Math.min(100,Math.max(0,100*(c.m-mins(ci.t))/span)):0;
  html=`<div class="lbl"><span class="eyebrow">${ci?'Now':'Up first'}</span><span class="tm">${hm(c.m)}${TC.tzName?' '+TC.tzName:''}${c.pv?' · preview':''}</span></div><div class="big">${esc(ci?ci.x:ni.x)}</div>${ci&&ni?`<div class="bar" aria-hidden="true"><i style="width:${pr}%"></i></div>`:''}${ni&&ci?`<div class="nx"><small>Next at ${ni.t} · in ${left>=60?Math.floor(left/60)+' h '+(left%60)+' min':left+' min'}</small><div>${esc(ni.x)}</div></div>`:''}`}
 el.innerHTML=html;
 document.querySelectorAll('.tl li[data-id]').forEach((li,i)=>{li.classList.toggle('cur',i===cur);li.classList.toggle('past',i<cur)});paintLeave()}
function viewTrip(){const c=clock();
 const sub=c.pv?'Preview mode':c.before?`Starts in ${c.diff} day${c.diff===1?'':'s'}`:c.live?`Day ${dIdx(c.day)+1} of ${DAYS.length}`:'Trip complete';
 let h=`${back()}<div class="top"><div><div class="eyebrow">${esc(TC.range)}</div><h1>${esc(TC.title)}</h1></div><span class="pill">${sub}</span></div>${installBanner()}${stat()}
 <div class="hero"><div class="art">${SC[TC.heroScene]||SC.sunset||''}</div><div class="meta"><div class="route">${esc(TC.route)}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${TC.pills.map(p=>`<span class="pill ${esc(p[0])}">${esc(p[1])}</span>`).join('')}</div></div></div>${c.after&&!RO?'<button class="btn ghost" data-t="mem" style="width:100%;margin:0 0 12px">Open Memories</button>':''}
 <div class="sec"><h2>Day by day</h2><span class="prog">Tap a day to open it</span></div><div class="dcards">`;
 DAYS.forEach(d=>{const its=itemsFor(d.n),cv=getPh('cover-'+d.n);h+=`<button class="dc" data-go="${d.n}" style="${theme(d)}"><div class="th">${cv?`<img src="${pic(cv,400)}" alt="">`:modern?TripArt.art(worldIndex):SC[d.sc]||''}</div><div class="tx"><small>${dow(d)}${early(its)?' · early start':''} · ${its.length} activities</small><b>${esc(d.title)}</b><small>${esc(d.stay.replace(/ \(.*\)/,''))}</small></div></button>`});
 h+=`</div><p class="route" style="text-align:center;margin:20px 0 4px">Edits are shared with your partner when you are online.</p>`;
 $('pane').innerHTML=h;status()}
const docById=id=>DOCS.find(x=>x.id===id)||{id,title:'Document',grp:'',pages:0};
const docShort=id=>{const d=docById(id);return d.grp==='Flights'||d.grp==='Ferries'?'Ticket':d.grp==='Plan'?'Plan':'Voucher'};
function viewBook(){const tot=BOOK.reduce((a,b)=>a+b.amt,0);
 let h=`${back()}<div class="top"><div><div class="eyebrow">${modern?'Travel plans':'All confirmed'}</div><h1>Bookings</h1></div><span class="pill mint">${BOOK.length} items</span></div>${stat()}${modern?`<div class="card">${!BOOK.length?'No bookings yet. ':''}<button class="btn" data-a="reservation" data-index="${plans().bookings.length}">+ Add booking</button></div>`:''}${RO?'':comingUp()}${myDocs()}${famDocs()}<div class="bk">`;
 BOOK.forEach((b,j)=>{h+=`<article class="bc">${modern&&j>=D.book.length?`<button class="btn ghost" data-a="reservation" data-index="${j-D.book.length}">Edit booking</button>`:''}<div class="h"><div><span class="pill ${esc(b.c)}">${esc(b.k)}</span><h3 style="margin-top:6px">${esc(b.t)}</h3><div class="w">${esc(b.w)}</div></div><div class="amt">${inr(b.amt)}</div></div>
 <div class="kv"><span class="k">Ref</span><code>${esc(b.ref)}</code><button class="cp" data-cp="${esc(b.ref)}">Copy</button></div>
 ${b.ph?`<div class="kv"><span class="k">Phone</span><code>${esc(b.ph)}</code><button class="cp" data-cp="${esc(b.ph)}">Copy</button></div>`:''}
 <div class="w">${esc(b.pol)}</div><div class="dchips">${(b.docs||[]).map(i=>`<button class="dchip" data-doc="${esc(i)}">Open ${esc(docById(i).title.replace(/^[^:]*: /,'').slice(0,34))}</button>`).join('')}</div></article>`});
 h+=`</div><div class="card" style="margin-top:14px;display:flex;justify-content:space-between"><b>Total paid</b><span class="amt">${inr(tot)}</span></div><div class="sec"><h2>All documents</h2><span class="prog">${DOCS.length} originals · work offline</span></div>`;
 TC.docGroups.forEach(g=>{h+=`<div class="eyebrow" style="margin:12px 0 6px">${esc(g)}</div><div class="dgrp">${DOCS.filter(d=>d.grp===g).map(d=>`<button class="drow" data-doc="${esc(d.id)}"><span>${esc(d.title)}</span><small>${d.mime==='application/pdf'?'PDF':'Image'}</small></button>`).join('')}</div>`});
 $('pane').innerHTML=h;status()}
function viewList(){const st=ST.syn.chk;
 let h=`${back()}<div class="top"><div><div class="eyebrow">Tick as you go</div><h1>Lists</h1></div></div>${stat()}`;
 const secs=[...TODO0,...D.ess.map(([a,b])=>['Pack: '+a,b])];
 secs.forEach(([name,items],si)=>{const n=items.filter((_,i)=>st[si+'-'+i]).length;h+=`<section class="card" style="margin-bottom:12px"><div class="sec" style="margin:0 0 6px"><h2>${esc(name)}</h2><span class="prog">${n}/${items.length}</span></div><div class="ls">${items.map((t,i)=>`<label><input type="checkbox" data-c="${si}-${i}" ${st[si+'-'+i]?'checked':''}${RO?' disabled':''}><span>${esc(t)}</span></label>`).join('')}</div></section>`});
 h+=kitLists();
 h+=`<div class="two"><section class="card dd do"><h3>Do</h3><ul>${D.do.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section><section class="card dd dont"><h3>Don't</h3><ul>${D.dont.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section></div>`;
 $('pane').innerHTML=h;status()}
const CATS=['Food','Cabs','Tickets','Shopping','Other'];
function expList(){const m=ST.syn.exp;return Object.keys(m).map(id=>Object.assign({id},m[id])).sort((a,b)=>(a.at||0)-(b.at||0))}
function viewMoney(){const ex=expList();const env=typeof ST.syn.meta.budget==='number'?ST.syn.meta.budget:TC.budget;
 const paid=BOOK.reduce((a,b)=>a+b.amt,0),spent=ex.reduce((a,b)=>a+b.a,0);const by={};CATS.forEach(c=>by[c]=0);ex.forEach(e=>{by[e.c]=(by[e.c]||0)+e.a});const mx=Math.max(1,...Object.values(by));
 let h=`${back()}<div class="top"><div><div class="eyebrow">On-trip spending</div><h1>Money</h1></div></div>${stat()}
 <div class="sum"><div class="card"><small>Paid in advance</small><b>${inr(paid)}</b></div><div class="card"><small>Logged on trip</small><b>${inr(spent)}</b></div><div class="card"><small>Budget for cabs, tickets, food</small><b>${inr(env)}</b></div><div class="card"><small>${env-spent>=0?'Left':'Over'}</small><b style="color:var(${env-spent>=0?'--ok':'--bad'})">${inr(Math.abs(env-spent))}</b></div></div>
 ${spendChart(ex,env,spent)}
 <div class="card" style="margin-top:12px"><div class="eyebrow" style="margin-bottom:8px">Paid in advance, by type</div>${TC.bookCats.map(c=>{const v=BOOK.filter(b=>b.cat===c).reduce((a,b)=>a+b.amt,0);return `<div class="cat"><span>${esc(c)}</span><div class="tr"><i style="width:${paid?100*v/paid:0}%"></i></div><b>${inr(v)}</b></div>`}).join('')}</div>
 ${RO?'':`<div class="sec"><h2>Add an expense</h2></div><form class="ex card" id="exf" novalidate><input class="in" id="exa" type="number" inputmode="decimal" min="0" step="any" placeholder="Amount in ${IS_AN?'₹':esc(curSym(curSel()))}" required aria-label="Amount"><select class="in" id="exc" aria-label="Category">${CATS.map(c=>`<option>${c}</option>`).join('')}</select>${IS_AN?'':exExtra()}<input class="in full" id="exn" placeholder="What was it for? (optional)" aria-label="Note"><button class="btn full" type="submit">Add expense</button></form>`}${IS_AN?'':whoPaid(ex)}
 <div class="sec"><h2>Your spending</h2><span class="prog">${ex.length} entr${ex.length===1?'y':'ies'}</span></div>`;
 if(ex.length)h+=`<div class="card" style="margin-bottom:12px">${CATS.map(c=>`<div class="cat"><span>${c}</span><div class="tr"><i style="width:${100*by[c]/mx}%"></i></div><b>${inr(by[c])}</b></div>`).join('')}</div><div class="card">${ex.slice().reverse().map(e=>`<div class="rowx"><div><b>${esc(e.n||e.c)}</b><br><small>${esc(e.c)} · ${esc(e.d||'')}${e.pb?' · paid by '+esc(e.pb):e.by&&e.by!==DEV()?' · partner':''}${e.cur&&e.cur!=='INR'&&e.fa?' · '+esc(e.cur)+' '+esc(String(e.fa)):''}</small></div><b>${inr(e.a)}</b>${RO?'':`<button class="dl" data-del="${esc(e.id)}" aria-label="Delete">×</button>`}</div>`).join('')}</div>`;
 else h+=`<div class="card empty">Nothing logged yet. Add your first cab, meal or ticket above.</div>`;
 h+=`<div class="sec"><h2>Budget</h2></div><div class="card"><label class="eyebrow" for="env">Spending budget (₹)</label><input class="in" id="env" type="number" inputmode="numeric" value="${env}" style="margin-top:6px"${RO?' disabled':''}><p class="route" style="margin:8px 0 0">${esc(TC.budgetNote)}</p></div>`;
 $('pane').innerHTML=h;status()}
const VIEWS={today:viewToday,trip:viewTrip,book:viewBook,list:viewList,money:viewMoney,mem:viewMem};
let errs=0;
const scKey=()=>tab==='today'?'today-'+sel:tab;
function enter(){const p=$('pane');if(!p)return;p.classList.remove('enter');void p.offsetWidth;p.classList.add('enter');clearTimeout(enter.t);enter.t=setTimeout(()=>p.classList.remove('enter'),320)}
function goDay(n){if(n===sel||!DAYS.some(d=>d.n===n))return;const i=DAYS.findIndex(d=>d.n===sel),j=DAYS.findIndex(d=>d.n===n),dir=j>i?1:-1;sel=n;render('keep');
 try{if((window.MTP&&MTP.reduceMotion&&MTP.reduceMotion())||matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(x){}
 const ch=document.querySelector('#pane .chips');if(!ch)return;let el=ch.nextElementSibling;const els=[];while(el){els.push(el);el=el.nextElementSibling}
 els.slice(0,4).forEach((e,k)=>{try{e.animate([{opacity:0,transform:'translate3d('+(dir*22)+'px,0,0)'},{opacity:1,transform:'none'}],{duration:240,delay:k*25,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'})}catch(x){}});
 const a=ch.querySelector('[aria-pressed="true"]');if(a)try{a.animate([{transform:'scale(.9)'},{transform:'none'}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)'})}catch(x){}}
function centerChip(){try{const c=document.querySelector('.chips');if(!c)return;const a=c.querySelector('[aria-pressed="true"]');if(!a)return;c.scrollLeft+=(a.getBoundingClientRect().left-c.getBoundingClientRect().left)-(c.clientWidth-a.offsetWidth)/2}catch(e){}}
function render(restore){if(modern)stopMap();const p=$('pane');RO=roMode();document.documentElement.classList.toggle('ro',RO);if(RO){delete ST.ui.pv;if(tab==='trip')tab='mem'}if(!RO&&tab==='mem'&&!realAfter())tab='today';drawNav();
 try{VIEWS[tab]()}catch(e){errs++;fixed(e);try{VIEWS[tab]()}catch(e2){if(errs<4){sel=null;tab='today';try{VIEWS.today()}catch(e3){p.innerHTML='<div class="card empty">We repaired the saved data. Close and reopen the app if this stays blank.</div>'}}}}
 const k=scKey();
 if(restore==='keep'){}
 else if(restore==='saved'){p.scrollTop=(ST.ui.sc&&ST.ui.sc[k])||0}
 else{p.scrollTop=0;if(tab==='today'){const cl=document.querySelector('.tl li.cur');if(cl)setTimeout(()=>cl.scrollIntoView({block:'center'}),60)}}
 centerChip();requestAnimationFrame(centerChip);
 kidApply();ST.ui.tab=tab;ST.ui.sel=sel;ST.ui.day=ist().iso;save()}
let lastTop=0;
function softRender(){if(softRender.r)return;softRender.r=requestAnimationFrame(()=>{softRender.r=0;if($('layer').childElementCount||!D)return;const p=$('pane'),t=p.scrollTop;render('keep');p.scrollTop=t})}
document.addEventListener('scroll',e=>{if(e.target&&e.target.id==='pane'&&ST){ST.ui.sc[scKey()]=e.target.scrollTop;save()}},true);

/* ================= sheets, documents, photos ================= */
function openLayer(html){const m=/^\s*<h2>([\s\S]*?)<\/h2>/.exec(html);
 if(m){const t=m[1];html=html.slice(m[0].length);$('layer').innerHTML=`<div class="ov" id="ovl"><div class="sheet sh2" role="dialog" aria-modal="true" aria-label="${t.replace(/<[^>]*>/g,'').replace(/"/g,'&quot;')}"><div class="shh" id="shh"><i class="shg" aria-hidden="true"></i><h2>${t}</h2><button class="shdone" data-a="close">Done</button></div><div class="shb">${html}</div></div></div>`;return}
 $('layer').innerHTML=`<div class="ov" id="ovl"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`}
function closeLayer(){if(modern)Studio.dismiss();$('layer').innerHTML='';if(ST&&ST.cf.length)showConflict()}
function itemSheet(id){
 const isNew=!id;const d=dayOf(sel);const it=id?itemsFor(sel).find(x=>x.id===id):null;if(id&&!it){toast('That activity was removed');return}
 openLayer(`<h2>${isNew?'Add activity':'Edit activity'}</h2><div class="eyebrow">${dow(d)}</div>
 <label>Time<input class="in" id="f-t" type="time" value="${it?it.t:'12:00'}" required></label>
 <label>What<textarea id="f-x" maxlength="400" placeholder="For example: Ice cream at the beach">${it?esc(it.x):''}</textarea></label>
 <div class="err" id="f-e" hidden></div>
 <div class="row"><button class="btn" data-a="save" data-id="${it?esc(it.id):''}">Save</button><button class="btn plain" data-a="close">Cancel</button></div>
 ${it?`<div class="row">${it.base&&it.edited?`<button class="btn plain" data-a="reset" data-id="${esc(it.id)}">Reset to original</button>`:''}<button class="btn bad" data-a="del" data-id="${esc(it.id)}">Delete</button></div>`:''}`)}
function saveSheet(id){
 const t=normT($('f-t').value),x=$('f-x').value.trim(),er=$('f-e');
 if(!t){er.textContent='Pick a time.';er.hidden=false;return}
 if(!x){er.textContent='Add a short description.';er.hidden=false;$('f-x').focus();return}
 const nid=id||('c'+Date.now().toString(36)+Math.random().toString(36).slice(2,5));
 const base=id&&dayOf(sel).items.some(b=>b.id===id);
 queueItem(nid,{d:sel,t,x:x.slice(0,400),own:!base,del:false});
 closeLayer();render('keep');toast(id?'Saved':'Activity added')}
let undo=null;
function delItem(id){const it=itemsFor(sel).find(x=>x.id===id);if(!it)return;
 queueItem(id,{d:sel,t:it.t,x:it.x,own:!it.base,del:true});closeLayer();render('keep');
 const t=$('toast');t.innerHTML=`Deleted <button class="btn ghost" data-a="undo" style="padding:2px 10px;min-height:0;margin-left:8px">Undo</button>`;t.hidden=false;clearTimeout(toast.h);
 undo={id,it};toast.h=setTimeout(()=>{t.hidden=true;undo=null},6000)}
function restoreItem(){if(!undo)return;const{id,it}=undo;queueItem(id,{d:sel,t:it.t,x:it.x,own:!it.base,del:false});undo=null;$('toast').hidden=true;render('keep')}
function showConflict(){if(!ST.cf.length||$('layer').childElementCount)return;const c=ST.cf[0];
 const fmt=v=>!v?'Not in the shared plan':v.del?'Deleted':`${esc(v.t)} · ${esc(v.x)}`;
 openLayer(`<div data-conf="1"></div><h2>Your partner changed this too</h2><p class="route" style="margin:0">You both edited the same activity. Pick the version to keep.${ST.cf.length>1?` (${ST.cf.length} to review)`:''}</p>
 <div class="cmp"><div><small>Yours</small>${fmt(c.mine)}</div><div><small>Your partner's</small>${fmt(c.theirs)}</div></div>
 <div class="row"><button class="btn" data-a="mine">Keep mine</button><button class="btn ghost" data-a="theirs">Keep theirs</button></div>`)}
function resolve(mine){const c=ST.cf.shift();if(!c)return;if(mine){ST.ob=ST.ob.filter(o=>!(o.k==='item'&&o.id===c.id));ST.ob.push({k:'item',id:c.id,doc:c.mine,base:c.rr||0})}else if(c.theirs){ST.syn.items[c.id]=c.theirs}
 save();closeLayer();if(ST.cf.length)showConflict();else render('keep');flush();status()}
let docUrls=[];
function cleanupDoc(){docUrls.forEach(u=>URL.revokeObjectURL(u));docUrls=[]}
async function loadDocBytes(d){const r=await fetch(d.file);if(!r.ok)throw new Error('missing '+d.file);return openBytes(new Uint8Array(await r.arrayBuffer()))}
async function docViewer(id){const d=DOCS.find(x=>x.id===id);if(!d)return;cleanupDoc();
 $('layer').innerHTML=`<div class="viewer"><header><button class="btn ghost" data-a="closedoc" style="min-height:40px">Close</button><b>${esc(d.title)}</b><button class="btn plain" data-a="shareoriginal" data-id="${esc(d.id)}" style="min-height:40px">Original</button></header><div class="pg"><div class="vc" id="vc"><div class="hint">Opening…</div></div><div class="hint">Tap a page to zoom. This is your original file, stored in the app, so it opens with no signal.</div></div></div>`;
 try{const bytes=await loadDocBytes(d);const vc=$('vc');vc.innerHTML='';
  if(d.mime==='application/pdf'&&(window.pdfjsLib||(await window.needScript("pdf.min.js")&&window.pdfjsLib))){
   pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
   const pdf=await pdfjsLib.getDocument({data:bytes.slice(0)}).promise;const dpr=Math.min(window.devicePixelRatio||2,3);
   for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i);const base=pg.getViewport({scale:1});const cssW=Math.min(window.innerWidth-20,900);const scale=Math.min(3.2,(cssW*dpr*1.6)/base.width);const vp=pg.getViewport({scale});
    const cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);cv.dataset.z='1';vc.appendChild(cv);
    await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}
   vc.dataset.ready='1'
  }else{const u=URL.createObjectURL(new Blob([bytes],{type:d.mime}));docUrls.push(u);vc.innerHTML=`<img data-z="1" alt="${esc(d.title)}" src="${u}" style="width:100%;border-radius:8px;border:1px solid var(--line)">`;vc.dataset.ready='1'}
 }catch(e){fixed(e);const vc=$('vc');if(vc){vc.dataset.ready='1';vc.innerHTML=`<div class="card empty">Could not open this file. Close and try again. If it keeps happening, open Settings and tap Reload latest version.</div>`}}}
async function shareOriginal(id){const d=DOCS.find(x=>x.id===id);if(!d)return;try{const bytes=await loadDocBytes(d);const f=new File([bytes],d.src,{type:d.mime});
  if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:d.title})}
  else{const u=URL.createObjectURL(f);docUrls.push(u);const a=document.createElement('a');a.href=u;a.download=d.src;document.body.appendChild(a);a.click();a.remove()}}catch(e){if(!e||e.name!=='AbortError')toast('Could not share the original')}}
async function photoView(id,q,title){try{const u=(await hiPh(id))||getPh(id);if(!u){photoSheet(id,q);return}cleanupDoc();
 $('layer').innerHTML=`<div class="viewer"><header><button class="btn ghost" data-a="closedoc" style="min-height:40px">Close</button><b>${esc(title||'Photo')}</b>${RO?'<span style="min-width:60px"></span>':`<button class="btn plain" data-a="phchange" data-id="${esc(id)}" data-q="${esc(q||'')}" style="min-height:40px">Change</button>`}</header><div class="pg"><div class="vc" id="vc"></div><div class="hint">Tap the photo to zoom in or out.${RO?'':' Change lets you replace or remove it.'}</div></div></div>`;
 const im=new Image();im.alt='';im.dataset.z='1';im.style.cssText='width:100%;border-radius:8px';im.src=u;$('vc').appendChild(im);$('vc').dataset.ready='1'}catch(e){try{photoSheet(id,q)}catch(x){}}}
function photoSheet(id,q){const has=!!getPh(id);
 openLayer(`<h2>${has?'Change photo':'Add photo'}</h2><p class="route" style="margin:0">Use your own photo, or find a real one on the web, save it to Photos, then choose it here.</p>
 <div class="ph-a"><button class="btn" data-a="choose" data-id="${esc(id)}">Choose or take a photo</button><a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q+' '+TC.region)}">Search the web for a photo</a>${has?`<button class="btn bad" data-a="rmph" data-id="${esc(id)}">Remove photo</button>`:''}<button class="btn plain" data-a="close">Cancel</button></div>`)}
function pickPhoto(id){const pk=$('pick');pk.onchange=()=>{const f=pk.files&&pk.files[0];if(!f)return;const r=new FileReader();
 r.onerror=()=>toast('Could not read that photo');
 r.onload=()=>{const im=new Image();im.onerror=()=>toast('That file is not a photo');im.onload=async()=>{
  const enc=(maxW,q0,limit,minQ)=>{let w=Math.min(maxW,im.width),q=q0,u;const cv=document.createElement('canvas');
   for(let i=0;i<8;i++){cv.width=w;cv.height=Math.max(1,Math.round(im.height*w/im.width));const cx=cv.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(im,0,0,cv.width,cv.height);u=cv.toDataURL('image/jpeg',q);if(u.length<limit)break;w=Math.round(w*.85);q=Math.max(minQ,q-.04)}return u};
  const url=enc(1800,.86,680000,.62),hi=enc(2600,.9,2600000,.75);
  await setPh(id,url);if(hi.length>url.length*1.15)await setPh('hi-'+id,hi);else await setPh('hi-'+id,null);queueSet('photos/'+id,{img:url,by:DEV(),at:Date.now()});closeLayer();render('keep');toast('Photo saved')};im.src=r.result};r.readAsDataURL(f);pk.value=''};pk.click()}
/* Photos were first shared small (about 1100 px). Where this phone still has its sharp copy, share a much better one
   (up to 1800 px, about 680 KB) so the other phone and the memories look right. Runs once per phone, quietly. */
async function sharpen(){try{if(lsGet(LK('sharp2'),'')==='1')return;const ids=(await IDB.keys('ph')).filter(k=>k.startsWith('hi-')&&!k.startsWith('hi-ud-')).map(k=>k.slice(3)).filter(id=>phMem[id]&&phMem[id].length<450000);
 for(const id of ids){const hi=await hiPh(id);if(!hi)continue;const im=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=hi});if(!im)continue;
  let w=Math.min(1800,im.width),q=.86,u='';const cv=document.createElement('canvas');for(let i=0;i<8;i++){cv.width=w;cv.height=Math.max(1,Math.round(im.height*w/im.width));const cx=cv.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(im,0,0,cv.width,cv.height);u=cv.toDataURL('image/jpeg',q);if(u.length<680000)break;w=Math.round(w*.88);q=Math.max(.62,q-.04)}
  if(u&&u.length>getPh(id).length*1.2&&u.length<700000){await setPh(id,u);queueSet('photos/'+id,{img:u,by:DEV(),at:Date.now()})}
  await new Promise(r=>setTimeout(r,250))}
 lsSet(LK('sharp2'),'1')}catch(e){}}
async function rmPhoto(id){await setPh(id,null);await setPh('hi-'+id,null);delete SYNC.phut[id];queueDel('photos/'+id);closeLayer();render('keep');toast('Photo removed')}
function curPal(){try{return localStorage.getItem('an_pal')||'lagoon'}catch(e){return'lagoon'}}
function setPal(n){try{localStorage.setItem('an_pal',n)}catch(e){}if(window.applyPal)window.applyPal(n);document.querySelectorAll('.pal').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.pal===n)))}
function screenInfo(){try{const p=document.createElement('div');p.style.cssText='position:fixed;top:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';document.body.appendChild(p);const cs=getComputedStyle(p),t=cs.paddingTop,b=cs.paddingBottom;p.remove();return 'Screen '+screen.width+'x'+screen.height+' \u00b7 view '+innerWidth+'x'+innerHeight+' \u00b7 edges '+t+' / '+b+(document.documentElement.classList.contains('sa')?' \u00b7 fitted':'')}catch(e){return''}}
function curFs(){try{return localStorage.getItem('an_fs')||'m'}catch(e){return'm'}}
function setFs(n){try{localStorage.setItem('an_fs',n)}catch(e){}const r=document.documentElement;if(n==='m')r.removeAttribute('data-fs');else r.setAttribute('data-fs',n);document.querySelectorAll('.fsz button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.fs===n)))}
function settingsSheet(){const c=cfg();const fromFile=!!(window.FB&&window.FB.projectId&&window.FB.apiKey);
 const tools=` <div class="row"><button class="btn ghost" data-a="checkin">Flight check-in</button><button class="btn ghost" data-a="guide">Offline guide</button></div>`
 const sync=` <div class="cmp"><div><small>Sync</small>${c?(SYNC.denied?'Blocked. Check the Firebase rules.':SYNC.live?'Connected. Changes are shared.':'Offline right now. Changes are saved here and sent later.'):'Not set up. The app works on this phone only.'}</div></div>
 ${fromFile?'':`<label>Firebase project ID<input class="in" id="s-p" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc((ST.cfg&&ST.cfg.projectId)||'')}"></label><label>Firebase web API key<input class="in" id="s-k" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc((ST.cfg&&ST.cfg.apiKey)||'')}"></label><div class="row"><button class="btn" data-a="savecfg">Save and connect</button></div>`}
${modern?'':tools}
 <div class="row"><button class="btn ghost" data-a="check">Check connection</button><button class="btn plain" data-a="reload">Check for updates</button></div>
 <div class="err" id="s-e" hidden></div>
`
 const fit=` <div><div class="eyebrow" style="margin-bottom:8px">Bottom bar (this phone)</div>
 <div class="srow"><span>Stretch screen down</span><span id="v-fit">${fitVal()}</span></div><input class="ios" type="range" id="r-fit" min="0" max="70" step="1" value="${fitVal()}" style="--p:${100*fitVal()/70}%">
 <div class="srow" style="margin-top:6px"><span>Lift bar up</span><span id="v-lift">${lsGet('an_lift','0')}</span></div><input class="ios" type="range" id="r-lift" min="0" max="40" step="1" value="${lsGet('an_lift','0')}" style="--p:${100*lsGet('an_lift','0')/40}%">
 <button class="btn ghost" data-a="fitreset" style="width:100%;margin-top:8px">Reset to standard position</button><p class="route" style="margin:6px 0 0">Stretch fills a blank strip under the bar. Lift raises the bar if it is cut off. Reset puts both back to the standard position and keeps them there.</p></div>
`
 openLayer(`<h2>Settings</h2>
 ${modern?`<div class="prefHub"><div class="prefHero">${TripArt.art(worldIndex)}<div><small>TRIP SETTINGS</small><b>${esc(TC.title)}</b><span>${esc(TC.range)}</span></div></div>
 <div class="fastTools"><button data-a="play3">${Studio.icon('play')}Play in 3D</button><button data-a="checkin">${Studio.icon('flight')}Check-in</button><button data-a="guide">${Studio.icon('guide')}Offline guide</button></div></div>
 <section class="toolsGroup" data-panel="family" data-label="Family & effects" data-note="Kids, Mother mode, sounds and location">`:''}
${modern?'':sync+fit}
  ${realAfter()?`<div class="swrow"><div><b>Edit this completed trip</b><p class="route" style="margin:2px 0 0">Off keeps the trip safe as read-only memories. Turn on to change photos, notes or ticks. Changes are shared with your partner.</p></div><input class="sw" type="checkbox" switch data-a="editsw" ${lsGet(ED_KEY,'0')==='1'?'checked':''} aria-label="Edit this completed trip"></div>`:''}
  <div class="swrow"><div><b>${esc(KN0())} mode</b><p class="route" style="margin:2px 0 0">${modern?'Add a daily theme, stars and playful notes to the itinerary.':`A fun theme for every day, falling stars and playful notes for ${esc(KN0())}.`}</p></div><input class="sw" type="checkbox" switch data-a="kidsw" ${kidOn()?'checked':''} aria-label="${esc(KN0())} mode"></div>
  ${IS_AN||modern?`<div class="swrow"><div><b>Mother mode</b><p class="route" style="margin:2px 0 0">${modern?'Gentle themes and food and travel notes for each activity.':'Soft baby themes, and eat, avoid and precaution notes for Kiana’s mum on every activity.'}</p></div><input class="sw" type="checkbox" switch data-a="momsw" ${momOn()?'checked':''} aria-label="Mother mode"></div>`:''}
  <p class="route" id="kcombo" style="margin:0" ${kidOn()&&momOn()?'':'hidden'}>Both modes are on: Family Magic ✨ is active.</p>
  <div class="swrow"><div><b>Sounds</b><p class="route" style="margin:2px 0 0">A 2 to 3 second tune. Works with or without the modes. Silent if the phone is on silent.</p></div><input class="sw" type="checkbox" switch data-a="ksnd" ${sndOn()?'checked':''} aria-label="Sounds"></div>
  <div class="swrow"><div><b>Falling effects</b><p class="route" style="margin:2px 0 0">Snow, stars, bubbles or flowers drifting on screen. Works with or without the modes.</p></div><input class="sw" type="checkbox" switch data-a="kfx" ${fxOn()?'checked':''} aria-label="Falling effects"></div>
  <div class="swrow"><div><b>Match the plan to my location</b><p class="route" style="margin:2px 0 0">Uses your phone’s location to check you are where the day’s plan says. Never shared or saved anywhere except on this phone.</p></div><input class="sw" type="checkbox" switch data-a="locsw" ${locOn()?'checked':''} aria-label="Match the plan to my location"></div>
  <button class="btn ghost" data-a="kplay" style="width:100%">Play today\u2019s tune</button>

 ${modern?`</section><section class="toolsGroup" data-panel="sliders" data-label="Layout & style" data-note="Design, type, spacing and motion">${Studio.choices()}<a class="btn ghost" href="index.html#settings">App themes & accessibility →</a></section>
 <section class="toolsGroup" data-panel="screen" data-label="Display & navigation" data-note="Text size and bottom bar position">`:''}
 <div><div class="eyebrow" style="margin-bottom:8px">Text size (this phone)</div><div class="fsz" role="group" aria-label="Text size">${[['s','Small','14px'],['m','Normal','17px'],['l','Large','20px'],['xl','Extra large','23px'],...(modern?[['xxl','Largest','25px']]:[])].map(([k,l,s])=>`<button data-fs="${k}" aria-pressed="${k===curFs()}"><span style="font-size:${s};display:block">Aa</span><span style="font-size:11px">${l}</span></button>`).join('')}</div></div>
 ${IS_AN?'':'<!--'}<div><div class="eyebrow" style="margin-bottom:8px">Colour mode (this phone)</div><div class="pals" role="group" aria-label="Colour mode">${Object.keys(window.PALS).map(k=>`<button class="pal" data-pal="${k}" aria-pressed="${k===curPal()}"><i><b style="background:${window.PALS[k][1]}"></b><b style="background:${window.PALS[k][3]}"></b><b style="background:${window.PALS[k][2]}"></b></i>${window.PALS[k][0]}</button>`).join('')}</div></div>${IS_AN?'':'-->'}
${modern?`${fit}</section><section class="toolsGroup" data-panel="cloud" data-label="Sharing & sync" data-note="Connection status and updates">${sync}</section><section class="toolsGroup" data-panel="lock" data-label="App & privacy" data-note="Device details and lock app">`:''}
 <div class="eyebrow" style="text-align:center;margin-top:10px;opacity:.6">${BUILD}</div>
 <div class="row"><a class="btn ghost" href="index.html" style="flex:1">Back to My Trips</a><button class="btn plain" data-a="close">Close</button></div><div class="row"><button class="btn plain" data-a="lock">Lock app (forget passphrase)</button></div>
 <p class="route" style="margin:0">Version 2 · ${DEV()}<br>${screenInfo()}</p>${modern?'</section>':''}`)
 if(modern)Studio.setup(document.querySelector('.sheet .shb'),closeLayer)
}
async function checkConn(){const er=$('s-e');er.hidden=false;er.style.color='var(--ink)';er.textContent='Checking…';try{await api('GET','items',[['pageSize','1']]);SYNC.live=true;SYNC.denied=false;er.textContent='Connected. Sync is working.';flush();poll()}catch(e){er.style.color='var(--bad)';er.textContent=e&&e.code==='denied'?'Firebase refused the request. Check the rules and API key.':e&&e.code==='nocfg'?'Add the project ID and API key first.':'Could not reach Firebase. Check your connection.'}}

/* ================= extras: maps, sun and weather, countdown, child tips, emergency, search, reminders, spending ================= */
function fitVal(){try{const f=lsGet('an_fit',null);if(f!==null&&f!==''&&f!=='fill'){const v=parseInt(f,10);return isFinite(v)?v:0}const r=document.documentElement;return r.classList.contains('sa')?Math.max(0,Math.round(parseFloat(r.style.getPropertyValue('--vh'))-innerHeight)):0}catch(e){return 0}}
function lsGet(k,d){try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}

let XT={kid:'',places:[],deads:[],hosp:[]};
async function loadExtras(){if(!IS_AN)return;try{const r=await fetch('x-extras.bin');if(!r.ok)return;const o=JSON.parse(td.decode(await openBytes(new Uint8Array(await r.arrayBuffer()))));if(o&&Array.isArray(o.places)){o.places=o.places.map(([a,q])=>[new RegExp(a,'i'),q]);XT=Object.assign(XT,o);if(!document.querySelector('#layer>*'))render('keep')}}catch(e){}}
const KN=()=>XT.kid||(TC&&TC.kid)||'your child';
const KN0=()=>XT.kid||(TC&&TC.kid)||(IS_AN?'Kiana':'Kids');
function placeFor(x){try{for(const [re,q] of XT.places)if(re.test(x))return q}catch(e){}return''}
const mapUrl=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const mapLink=q=>q?`<a class="nav" href="${mapUrl(q)}" target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps">Map</a>`:'';
/* child mode */
const kidOn=()=>lsGet('an_kiana','0')==='1';
function kidHint(x){const s=x.toLowerCase();
 if(/flight|airport|gate|bag drop|security|boarding/.test(s))return'Snacks, tablet and a light jacket for the wait';
 if(/ferry|makruzz|nautika|boat|speedboat/.test(s))return'Life jacket on. Hold her hand when boarding';
 if(/snorkel|glass-bottom|elephant beach|north bay|coral/.test(s))return'Shallow water only, an adult within arm’s reach';
 if(/beach|sand|swim|pool|cove/.test(s))return'Hat, sunscreen and water. Shallow end only';
 if(/theme park|water park|rides|splash/.test(s))return'Check each ride’s height limit. Shade and water breaks';
 if(/nap|rest|bed|lights out|sleep|quiet/.test(s))return'Rest time';
 if(/breakfast|lunch|dinner|snack|tea\b/.test(s))return'Ask for mild food. Keep a snack handy';
 if(/cab|drive|transfer/.test(s))return'Water and a small toy. Let her nap on the way';
 if(/light & sound|show|sunset/.test(s))return'Carry a jacket. Fine to leave early if she is tired';
 if(/wake up/.test(s))return'Let her sleep in the cab';return''}
function xtra(it){try{const m=mapLink(placeFor(it.x)),kon=kidOn(),mon=momOn(),k=kon?kidHint(it.x):'',fun=kon?kidFun(it):'',mn=mon?momNote(it):null;return(m||k||fun||mn)?`<div class="xtra">${m}${k?`<span class="tag lav">${esc(KN())}: ${esc(k)}</span>`:''}${fun?`<span class="kfun">${esc(fun)}</span>`:''}${mn?`<span class="mnote ${mn[0]}">${{ok:'✅',care:'⚠️',skip:'🚫'}[mn[0]]} <b>Mum:</b> ${esc(mn[1])}</span>`:''}</div>`:''}catch(e){return''}}
/* ================= Kiana mode: themes, falling effects, music, fun notes ================= */
const KT={
 ice:{n:'Ice Kingdom',e:'❄️',t:'Snow, sparkle and a very cool day',p:['❄','❅','❆','✨','❄','❆'],bg:'#EAF5FF',g:'linear-gradient(180deg,#D6EAFF 0,#EEF7FF 40%,#EAF5FF 100%)',card:'#FFFFFF',ink:'#17304D',soft:'#51698A',line:'#CCE0F4',ac:'#3372B6',bar:'#1D3F6B',m:[79,240,'sine',[0,4,7,12,9,7,4,7,9,12,16,12]]},
 pups:{n:'Rescue Pups',e:'🐶',t:'Ready for a rescue mission, team',p:['🐾','🦴','⭐','🐾','🚒'],bg:'#FFF8E3',g:'linear-gradient(180deg,#FFEFB8 0,#FFF8E3 40%,#FFF8E3 100%)',card:'#FFFFFF',ink:'#1B3358',soft:'#5A6B86',line:'#F0E3B5',ac:'#1E6FD0',bar:'#14396B',m:[72,200,'triangle',[0,4,7,4,9,7,12,7,9,7,4,0]]},
 hero:{n:'Super Hero City',e:'🦸',t:'Capes on, super traveller',p:['⭐','⚡','💫','⭐','🌟'],bg:'#F1F4FF',g:'linear-gradient(180deg,#DCE3FF 0,#F1F4FF 40%,#F1F4FF 100%)',card:'#FFFFFF',ink:'#1D2550',soft:'#5B6490',line:'#D3D9F3',ac:'#D8333F',bar:'#232C66',m:[67,200,'sawtooth',[0,0,7,7,12,7,12,16,12,7,12,19]]},
 puddle:{n:'Puddle Pals',e:'🐷',t:'Jump in every muddy puddle',p:['💧','🐷','💧','🌧️','💦'],bg:'#FFF1F5',g:'linear-gradient(180deg,#FFD9E5 0,#FFF1F5 40%,#FFF1F5 100%)',card:'#FFFFFF',ink:'#4A2234',soft:'#8A5A6D',line:'#F6D5E0',ac:'#C9446D',bar:'#6B2A44',m:[69,220,'triangle',[0,2,4,2,0,7,4,2,4,5,4,0]]},
 rainbow:{n:'Rainbow Sunset',e:'🦄',t:'Sparkles, rainbows and magic',p:['🦄','🌈','⭐','💖','✨'],bg:'#F6F0FF',g:'linear-gradient(180deg,#E8DAFF 0,#FFEAF4 45%,#F6F0FF 100%)',card:'#FFFFFF',ink:'#33224F',soft:'#6E5C8F',line:'#E3D8F6',ac:'#8E55D6',bar:'#44287A',m:[72,260,'sine',[0,2,4,7,9,12,9,7,4,2,4,0]]},
 reef:{n:'Mermaid Reef',e:'🧜‍♀️',t:'Bubbles, shells and friendly fish',p:['🫧','🐠','🐚','🫧','🐟'],up:1,bg:'#E6FAFA',g:'linear-gradient(0deg,#BDEEF0 0,#E6FAFA 45%,#E6FAFA 100%)',card:'#FFFFFF',ink:'#10404A',soft:'#43727A',line:'#C5E9EB',ac:'#0E7C80',bar:'#0B4D55',m:[70,280,'sine',[0,3,7,10,7,3,5,8,12,8,5,0]]},
 pirate:{n:'Pirate Cove',e:'🏴‍☠️',t:'Yo ho ho, treasure ahead',p:['⚓','💰','🦜','⭐','🗝️'],bg:'#FBF3E4',g:'linear-gradient(180deg,#F3DFB8 0,#FBF3E4 40%,#FBF3E4 100%)',card:'#FFFFFF',ink:'#3E2A14',soft:'#7C6444',line:'#EBDDBF',ac:'#AE5B19',bar:'#5A3813',m:[62,230,'triangle',[0,3,7,3,0,-2,0,3,7,10,7,3]]},
 safari:{n:'Jungle Safari',e:'🦁',t:'Whispers in the jungle',p:['🍃','🦋','🌿','🐒','🍃'],bg:'#EFF9E8',g:'linear-gradient(180deg,#D5EFC2 0,#EFF9E8 40%,#EFF9E8 100%)',card:'#FFFFFF',ink:'#1F3D1B',soft:'#53734D',line:'#D3E9C6',ac:'#377F29',bar:'#25521C',m:[65,210,'triangle',[0,4,7,9,7,4,0,2,4,7,4,0]]},
 space:{n:'Space Explorers',e:'🚀',t:'Three, two, one, blast off',p:['⭐','🪐','✨','🚀','☄️','🌟'],dark:1,bg:'#0E1230',g:'linear-gradient(180deg,#0A0E28 0,#151B4A 60%,#0E1230 100%)',card:'#1A2150',ink:'#EAEEFF',soft:'#A9B3E6',line:'#2C3578',ac:'#7C8BFF',bar:'#0A0E28',m:[60,300,'sine',[0,7,12,14,12,7,19,14,12,7,5,0]]},
 dino:{n:'Dino Land',e:'🦖',t:'Stomp, roar and explore',p:['🦕','🥚','🌴','🦖','🌋','🍃'],bg:'#FFF4E5',g:'linear-gradient(180deg,#FFE0B8 0,#FFF4E5 40%,#FFF4E5 100%)',card:'#FFFFFF',ink:'#43280F',soft:'#85684A',line:'#F2DEC1',ac:'#AF5C13',bar:'#5E3511',m:[55,230,'square',[0,0,5,0,7,5,0,0,5,7,10,7]]},
 cloud:{n:'Sky Express',e:'✈️',t:'Up in the clouds, heading home',p:['☁️','✈️','🎈','☁️','🌤️'],bg:'#E8F6FF',g:'linear-gradient(180deg,#BFE5FF 0,#E8F6FF 45%,#E8F6FF 100%)',card:'#FFFFFF',ink:'#13365A',soft:'#4E7195',line:'#C9E3F6',ac:'#1875BE',bar:'#12457A',m:[74,250,'sine',[0,4,7,11,7,4,2,5,9,12,9,4]]}};
const KDAY={10:'ice',11:'pups',12:'hero',13:'puddle',14:'rainbow',15:'reef',16:'pirate',17:'safari',18:'space',19:'dino',20:'cloud'};
const KMIS={10:'Spot 3 aeroplanes and wave goodbye to home',11:'Make the biggest splash and count 5 slides',12:'Be a super traveller: find the first palm tree you see',13:'Count the waves and spot a dolphin from the boat',14:'Collect 5 shells and watch the sun go to bed',15:'Count 10 colourful fish in the water',16:'Find a crab and give it a funny name',17:'Find a shell shaped like a heart',18:'Wake up early and say good morning to the sun',19:'Find the lighthouse and wave to the boats',20:'Spot a cloud that looks like an animal'};
const KFUN={alarm:['Rise and shine, explorer! Today is an adventure day 🌞','Wake-up wiggle: stretch like a cat, then roar like a lion 🦁','Put on your explorer hat and shoes 🎒'],
 food:['Try one new bite and give it a score out of 5 ⭐','Be a food detective: how many colours are on your plate? 🍽️','Eat like a hero 💪 then ask for a little treat'],
 plane:['Seat belt on like a pilot: ready for take-off! ✈️','Look out of the window: find a cloud shaped like an animal ☁️','Count how many aeroplanes you can spot ✈️'],
 ferry:['Wave to the waves and count the boats 🚤','Look out for a dolphin or a flying fish 🐬','Life jacket on, Captain! Hold the rail with a grown-up ⚓'],
 snorkel:['Peek under the water: count the colourful fish 🐠','Be a sea explorer: can you spot a starfish? ⭐','Breathe slow and calm like a fish 🫧'],
 park:['Pick your favourite ride and tell us why 🎢','Do a big happy scream, then a tiny one 😄','Count the splashes you make 💦'],
 sight:['Be a history detective: find the oldest thing here 🔍','Whisper like an explorer 🤫','Find a bird and give it a name 🕊️'],
 cab:['I spy: find something red, something green, something tall 🚗','Count the white cars. Who reaches 10 first? 🏁','Sing your favourite song in the car 🎶'],
 beach:['Build a sand castle and name the king 🏰','Find 3 shells and make a treasure box 🐚','Write your name in the sand ✍️'],
 bed:['Cuddle time: tell us your best part of today 💤','Close your eyes and take 10 slow breaths 🌙','Rest like a sleepy bear 🐻'],
 pack:['Pack your own bag: teddy, hat, water bottle 🧸','You are bag captain: check each bag ✅'],
 sun:['Say hello to the sun and make a wish 🌅','Wave at the sun, it is waving back ☀️'],
 pin:['Look around: what is the coolest thing you can see? 👀','Take a deep breath and smile for a photo 📸']};
function kHash(s){let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)}
function kidFun(it){try{const L=KFUN[kindOf(it.x)]||KFUN.pin;return L[kHash(String(it.id))%L.length]}catch(e){return''}}
/* ---- Mother mode data ---- */
const MT={
 m_bunny:{n:'Baby Bunnies',e:'🐰',t:'Gentle steps, soft hops',p:['🐰','💗','🌸','👶','💗'],bg:'#FFF1F4',g:'linear-gradient(180deg,#FFD6E0 0,#FFF1F4 42%,#FFF1F4 100%)',card:'#FFFFFF',ink:'#4A2433',soft:'#85505F',line:'#F3CFDA',ac:'#B83A5A',bar:'#6B2438',m:[72,330,'sine',[0,4,7,4,2,4,7,12,9,7,4,2]]},
 m_teddy:{n:'Teddy Clouds',e:'🧸',t:'Cuddles on a soft cloud',p:['🧸','☁️','⭐','👶','🍼'],bg:'#FFF6EC',g:'linear-gradient(180deg,#FFDDB8 0,#FFF6EC 42%,#FFF6EC 100%)',card:'#FFFFFF',ink:'#4B2F18',soft:'#84613F',line:'#EFDAC0',ac:'#A9561A',bar:'#5E3511',m:[67,360,'sine',[0,2,4,7,4,2,0,4,7,9,7,4]]},
 m_duck:{n:'Little Ducklings',e:'🐥',t:'Splish splash, slow and sweet',p:['🐥','💧','🫧','🍼','🐥'],bg:'#FFFBE0',g:'linear-gradient(180deg,#FFF0A0 0,#FFFBE0 42%,#FFFBE0 100%)',card:'#FFFFFF',ink:'#483C0A',soft:'#7C6F2C',line:'#EFE5A8',ac:'#806400',bar:'#5A4700',m:[74,340,'triangle',[0,4,7,9,7,4,2,4,7,12,9,7]]},
 m_whale:{n:'Baby Whale',e:'🐳',t:'Calm waves, safe journey',p:['🐳','🫧','💙','👶','🌊'],bg:'#E9F4FF',g:'linear-gradient(180deg,#C4E2FF 0,#E9F4FF 42%,#E9F4FF 100%)',card:'#FFFFFF',ink:'#14355A',soft:'#4B6C92',line:'#C6DDF3',ac:'#2169B8',bar:'#12457A',m:[65,380,'sine',[0,3,7,10,7,3,0,5,8,12,8,5]]},
 m_blossom:{n:'Blossom Garden',e:'🌸',t:'Flowers for the little one',p:['🌸','🌷','💗','🦋','👶'],bg:'#FFF0F8',g:'linear-gradient(180deg,#FFD0E8 0,#FFF0F8 42%,#FFF0F8 100%)',card:'#FFFFFF',ink:'#4D1F40',soft:'#88547A',line:'#F2CDE3',ac:'#B02F7C',bar:'#6B2A58',m:[76,320,'sine',[0,2,4,7,9,7,4,2,4,7,4,0]]},
 m_turtle:{n:'Baby Turtles',e:'🐢',t:'Slow and steady wins',p:['🐢','🫧','🐚','👶','💚'],bg:'#EAF9F0',g:'linear-gradient(180deg,#C2EDD5 0,#EAF9F0 42%,#EAF9F0 100%)',card:'#FFFFFF',ink:'#18412B',soft:'#4B765F',line:'#C5E6D3',ac:'#17754B',bar:'#0F4D32',m:[69,370,'sine',[0,4,7,4,0,2,4,7,9,7,4,2]]},
 m_butterfly:{n:'Butterfly Meadow',e:'🦋',t:'Fluttering softly',p:['🦋','🌼','✨','👶','💜'],bg:'#F4EEFF',g:'linear-gradient(180deg,#DFD0FF 0,#F4EEFF 42%,#F4EEFF 100%)',card:'#FFFFFF',ink:'#2F2150',soft:'#65588C',line:'#DAD0F2',ac:'#6D41C0',bar:'#44287A',m:[71,330,'sine',[0,2,5,7,5,2,0,4,7,11,7,4]]},
 m_lamb:{n:'Sleepy Lambs',e:'🐑',t:'Count the little lambs',p:['🐑','☁️','🌙','👶','⭐'],bg:'#F1F6FC',g:'linear-gradient(180deg,#D9E5F4 0,#F1F6FC 42%,#F1F6FC 100%)',card:'#FFFFFF',ink:'#22364D',soft:'#5C7089',line:'#D3DFEC',ac:'#3F69A3',bar:'#26405F',m:[64,390,'sine',[0,4,7,4,2,0,4,9,7,4,2,0]]},
 m_moon:{n:'Moon and Stars',e:'🌙',t:'A lullaby sky',p:['🌙','⭐','✨','👶','💤'],dark:1,bg:'#14163A',g:'linear-gradient(180deg,#0E1030 0,#1D2150 60%,#14163A 100%)',card:'#1F2350',ink:'#EEF0FF',soft:'#B4B9E6',line:'#333A7C',ac:'#FFD66B',bar:'#0E1030',m:[60,400,'sine',[0,5,7,12,7,5,0,4,7,9,7,4]]},
 m_sun:{n:'Sunflower Sunshine',e:'🌻',t:'Warm, happy and slow',p:['🌻','☀️','🐝','👶','💛'],bg:'#FFF8DA',g:'linear-gradient(180deg,#FFE88A 0,#FFF8DA 42%,#FFF8DA 100%)',card:'#FFFFFF',ink:'#453200',soft:'#7F6828',line:'#EFE0A0',ac:'#965A00',bar:'#5E3C00',m:[72,320,'triangle',[0,4,7,12,9,7,4,7,9,12,9,4]]},
 m_stork:{n:'Little Traveller',e:'🍼',t:'Homeward with a happy heart',p:['🍼','👶','🎈','☁️','💗'],bg:'#F0F4FF',g:'linear-gradient(180deg,#D8E4FF 0,#FFE7F1 55%,#F0F4FF 100%)',card:'#FFFFFF',ink:'#2A2A57',soft:'#62629A',line:'#D9DBF4',ac:'#BE3F72',bar:'#3A3A78',m:[69,350,'sine',[0,4,7,9,12,9,7,4,5,7,4,0]]}};
const MDAY={10:'m_bunny',11:'m_teddy',12:'m_duck',13:'m_whale',14:'m_blossom',15:'m_turtle',16:'m_butterfly',17:'m_lamb',18:'m_moon',19:'m_sun',20:'m_stork'};
const MGRP={10:'khopoli',11:'mumbai',12:'pb',13:'hav',14:'hav',15:'hav',16:'hav',17:'neil',18:'pb',19:'pb',20:'pb'};
const MCARE={10:['Very early start: rest in the cab and nap at the hotel if you can.','Skip the big rides. Enjoy gentle sit-down rides, shows and shade.'],
 11:['Water Park: shallow splash zone only, no slides and no wave pool.','Long drive: a break every 1 to 2 hours and the seat belt low under the belly.'],
 12:['Another very early start: nap on the flight and sip water.','Ross Island is optional. Skip it if you are tired or the sun is strong.'],
 13:['Ferry day: sit in the middle, sip water, and ask your doctor about motion tablets before you go.','Your husband carries all the bags.'],
 14:['Radhanagar: shade, sunscreen and knee-deep calm water only.','Skip the night kayak this time and rest.'],
 15:['Elephant Beach: the speedboat is bumpy, so ask your doctor, or enjoy the beach instead.','No sea walk, scuba, parasailing or jet ski.'],
 16:['Room change is easy: let the hotel move the bags.','Neil’s Cove: sit and enjoy the view, no swimming.'],
 17:['Ferry again: middle seat, water and a calm mind.','Natural Bridge has jagged rocks. Watch your step or skip it.'],
 18:['Sunrise at Sitapur is very early. Go only if you slept well.','Evening show: take a seat early and carry water.'],
 19:['North Bay boat: sit in the middle and choose the glass-bottom boat only.','Shopping: walk slowly and take rest breaks.'],
 20:['Flight home: aisle seat, walk every hour, sip water.','Tell your doctor about the trip at your next visit.']};
const MEAT={common:['Hot, freshly cooked meals: dal, rice, roti, vegetables','Idli, dosa, upma or poha for breakfast','Fruit you peel yourself (banana, orange, apple)','Sealed pasteurised curd, lassi or milk','Sealed bottled or boiled water','Tender coconut water cut in front of you','Dry biscuits or crackers in your bag for queasy moments'],
 sea:['Fish and prawns only if piping hot and fully cooked, in small portions','Fresh fish curry or grilled fish cooked through'],
 city:['Hotel or restaurant food that is served hot']};
const MAVD={common:['Raw or undercooked fish, shellfish, meat and eggs','Unpasteurised milk, soft raw cheese and fresh juice from stalls','Street food, chaat and pani puri','Cut fruit sold outside, and ice or drinks made with unknown water','Raw sprouts and uncooked salads','Alcohol, energy drinks and unknown herbal or home remedies','Raw or semi-ripe papaya (commonly advised to avoid)','More than one small cup of tea or coffee a day (keep caffeine under 200 mg)'],
 sea:['Shark, swordfish, marlin, king mackerel and big reef fish such as barracuda','Raw oysters, crab, lobster and seafood that has sat out'],
 city:['Roadside vada pav and pav bhaji stalls']};
const MPRE=['Drink 2 to 3 litres of safe water through the day and sip often.','Rest when tired. Early starts are tiring, so nap in cabs, lounges and at the hotel.','Do not lift bags. Let your husband and the hotel staff carry the luggage.','Wear the seat belt with the lap strap under your belly, and ask for stops on long drives.','Avoid overheating: shade, a hat, light cotton clothes. No hot tubs, saunas or steam rooms.','Use mosquito repellent that is safe in pregnancy and wear long sleeves at dusk. Ask your doctor which one.','Do not take any medicine or tablet (including for motion sickness) unless your doctor has said yes.','Keep prenatal vitamins, prescriptions, your doctor’s number and antenatal records with you.','Clean your hands before eating. Carry sanitiser and ORS sachets.','Know where help is: Port Blair has the main hospital. Havelock and Neil have only small health centres.'];
const MASK=['Is flying and ferry travel fine for you at this stage','Whether you should have a first scan before going to remote islands','Motion-sickness tablets, mosquito repellent and any malaria or dengue advice','Whether snorkelling in calm shallow water is okay for you','What to do about nausea and which vitamins to keep taking'];
const MHELP=['Any vaginal bleeding or spotting','Strong tummy cramps or pain, or pain at the tip of the shoulder','Fainting, severe dizziness or a racing heart','Vomiting so much that you cannot keep water down','Fever, or a severe headache'];
const MRULES=[
 [/lights out|^bed\b|bed,|bed\./,'ok','Good: rest matters. Sleep on your side if comfortable and keep water by the bed.'],
 [/book the cab|call the cab/,'ok','Ask for a clean AC car and a smooth driver. Mention that you need a gentle ride.'],
 [/get tomorrow ready/,'ok','Also pack: prenatal vitamins, medicines, ORS, snacks, sanitiser and a hat. Keep your doctor\u2019s number and records on the phone.'],
 [/packed breakfast|packed food/,'ok','Choose fresh, well-cooked, wrapped food and eat it within a few hours. Skip egg mayo and anything left out.'],
 [/web check-in/,'ok','Choose an aisle seat if the app lets you.'],
 [/counter closes|boarding closes|report at|at the .* counter/,'care','Arrive early so there is no rush. Keep tickets and IDs in hand and let your husband stand in the queue while you sit.'],
 [/wake up|alarm/,'care',(it)=>it.t<'05:30'?'Very early start. Go to bed as early as you can the night before, drink a glass of water now, and nap in the cab or at the lounge.':'Start slowly. Water first, then a light bite if you feel queasy.'],
 [/kayak|bioluminescen|mangrove/,'skip','A night paddle with late hours, mosquitoes and boarding in the dark. Best skipped this time. Rest and enjoy the evening.'],
 [/scuba|sea.?walk|parasail|jet ski/,'skip','Not advised in pregnancy. Please skip.'],
 [/theme park|rides/,'skip','Skip roller coasters, drops, spinning and jerky rides. Gentle sit-down rides, shows and walks with rest breaks are fine. Read each ride’s pregnancy warning sign.'],
 [/water park|splash|wave pool|slide/,'skip','No water slides and no wave pool. Stay in the shallow splash area, move slowly, wear grippy footwear on wet floors and rest often.'],
 [/speedboat/,'care','Speedboats are bumpy. Ask your doctor first. If the sea is choppy, skip it and enjoy the beach with the family.'],
 [/glass-bottom|coral/,'ok','A good choice: you see the coral without getting in the water. Sit steady and hold the rail.'],
 [/snorkel/,'care','Ask your doctor first. If yes: calm, shallow water only, float gently, no diving down and no strong swimming.'],
 [/ferry|makruzz|nautika|boat/,'care','Sit in the middle of the boat near the exit, hold rails on the steps, sip water. Ask your doctor about motion tablets before the trip, not on the day.'],
 [/bag drop|security|gate|check-in and bag|terminal|airport/,'care','Walk slowly, use lifts and trolleys, ask staff for help at security. Your husband handles all bags.'],
 [/departs|boarding|flight|6e /,'care','Flying is usually fine in early pregnancy but confirm with your doctor. Aisle seat, belt low under the belly, walk every hour, sip water, keep antenatal records handy.'],
 [/land at|arrive|landed/,'ok','Walk slowly, drink water, and rest as soon as you reach the hotel.'],
 [/expressway|khopoli|cab|drive|transfer|pick-?up|leave for/,'care','Seat belt low under the belly. Ask for a break every 1 to 2 hours to walk and sip water. Sit in front if roads make you queasy.'],
 [/get tomorrow ready/,'ok','Also pack: prenatal vitamins, medicines, ORS, snacks, sanitiser and a hat. Keep your doctor’s number and records on the phone.'],
 [/sunset|sunrise/,'ok','A lovely quiet moment. Sit down, wear sunscreen and a hat, and keep your feet on safe ground.'],
 [/natural bridge|ruins|ross island|trek|walk|kalapathar|rocks|neil.s cove/,'care','Uneven or slippery ground. Wear grippy shoes, go slowly, hold an arm, and skip it if you are tired or the ground is wet.'],
 [/radhanagar|beach|swim|pool|sand|cove/,'care','Shade, sunscreen, a hat and water. Paddle in calm knee-deep water only, in the patrolled zone. Rest often and avoid overheating.'],
 [/light & sound|show|cellular|museum|jail/,'care','Arrive early to get a seat, avoid long standing, carry water and mosquito repellent for the evening.'],
 [/shopping|bazaar|market|park/,'care','Walk slowly, rest on benches, avoid crowds and do not eat from street stalls.'],
 [/check in|check out|hotel|room|resort|front desk|bags|bell desk/,'ok','Ask the hotel to carry the bags and give you a room near the lift or on the ground floor.'],
 [/pack/,'ok','Pack prenatal vitamins, prescriptions, antenatal records, ORS, snacks and sanitiser in your hand bag.'],
 [/nap|rest|sleep|quiet|freshen/,'ok','Good: rest is important. Sleep on your side if comfortable and keep water by the bed.']];
function momMeal(sea){return sea?'Eat hot, freshly cooked food: dal, rice, roti, vegetables. Fish or prawns only if fully cooked, and skip shark, king mackerel, barracuda and raw shellfish. Sealed water only, no ice. Skip cut fruit and street snacks.':'Eat hot, freshly cooked food: idli, dosa, dal, rice, roti. Skip street food, chaat, cut fruit, ice and raw salads. Packaged pasteurised curd and fruit you peel yourself are good. One small tea or coffee at most.'}
function momNote(it){try{const d=sel!=null?sel:clock().day,s=(it.x||'').toLowerCase();
 if(/breakfast|lunch|dinner|snack|tea\b|meal|food coupon|ice cream|cafe/.test(s)&&!/ask .*packed|packed breakfast/.test(s))return['ok',momMeal(TC.sea(d))];
 for(const[r,l,t]of MRULES)if(r.test(s))return[l,typeof t==='function'?t(it):t];
 return['ok','Go at your pace, sit when tired and keep water handy.']}catch(e){return null}}
const MSIS={10:'Be mummy’s helper: carry her water bottle and find her a nice seat',11:'Hold mummy’s hand at the splash zone and say slow and steady',12:'Remind mummy to sip water every time the plane goes ding',13:'Be the captain’s helper: tell mummy when it is time for water and a rest',14:'Collect 3 shells for the baby’s treasure box',15:'Teach the baby the names of 5 fish',16:'Find a heart-shaped shell for mummy',17:'Draw a sand picture for the baby',18:'Whisper good morning to the sun for mummy and the baby',19:'Pick a tiny souvenir for the baby',20:'Tell the clouds we are bringing home a brand new adventure'};
const MAGIC={n:'Family Magic',e:'✨',t:'Kiana and her baby sibling, one magical journey',bg:'#FBF3FF',g:'linear-gradient(180deg,#EBD9FF 0,#FFEAF5 38%,#FFF6DD 100%)',card:'#FFFFFF',ink:'#2B1B45',soft:'#665583',line:'#E5D5F4',ac:'#7B2FC0',bar:'#3A1F66',m:[72,150,'sine',[0,4,7,12,16,19,24,19,16,12,7,4]]};
const TH=Object.assign({},KT,MT,{magic:MAGIC});
const isMg=k=>k==='magic'||/^c\d+$/.test(k||'');
function buildCombos(){for(const dd of DAYS){const d=dd.n;try{const K=KT[TC.kday[d]||'ice'],M=MT[TC.mday[d]||'m_bunny'],B=K.dark?K:M.dark?M:K;
 TH['c'+d]=Object.assign({},B,{n:K.n+' × '+M.n,e:K.e+M.e,t:(IS_AN?'Kiana and her baby sibling: ':KN0()+' and the baby: ')+K.n.toLowerCase()+' meets '+M.n.toLowerCase(),
  g:(K.dark||M.dark)?B.g:'linear-gradient(165deg,'+K.bg+' 0,'+M.bg+' 58%,#FFF6DD 100%)',m:[K.m[0],K.m[1],K.m[2],K.m[3]],ka:K.ac,ma:M.ac,up:false})}catch(e){}}}

/* ---- state: modes, sounds, effects ---- */
const momOn=()=>(IS_AN||modern)&&lsGet(modern?'travel_mom':'an_mom','0')==='1';
const anyMode=()=>kidOn()||momOn();
const flagOn=(k)=>{const v=lsGet(k,null);return v===null?anyMode():v==='1'};
const sndOn=()=>flagOn('an_ksnd'),fxOn=()=>flagOn('an_kfx');
function kDay(){return sel!=null?sel:clock().day}
function kidKey(){return TC.kday[kDay()]||'ice'}
function themeInfo(){const d=kDay(),kk=TC.kday[d]||'ice',mk=TC.mday[d]||'m_bunny';
 if(kidOn()&&momOn()){const c='c'+d,a=TH[c]?c:'magic';return{attr:a,pk:a,kk,mk}}
 if(kidOn())return{attr:kk,pk:kk,kk,mk};
 if(momOn())return{attr:mk,pk:mk,kk,mk};
 if(fxOn()||sndOn())return{attr:null,pk:kk,kk,mk};
 return{attr:null,pk:null,kk,mk}}
function kidCss(){if(document.getElementById('kcss'))return;
 const L={'--sky':'#DCEFF8','--sky-s':'#2F6F9E','--mint':'#D8F1E4','--mint-s':'#2A7A58','--peach':'#FFE4D6','--peach-s':'#B0573A','--lav':'#E9E2F8','--lav-s':'#6A52A8','--butter':'#FFF3C9','--butter-s':'#85690F','--rose':'#FADCE0','--rose-s':'#A5485A','--ok':'#2A7A58','--warn':'#85690F','--bad':'#A5485A'};
 const Dk={'--sky':'#1F3A4D','--sky-s':'#9CCBEE','--mint':'#1D4136','--mint-s':'#8FDDB8','--peach':'#4A3329','--peach-s':'#F2AE93','--lav':'#33305A','--lav-s':'#BBA8F0','--butter':'#453D22','--butter-s':'#EAD37E','--rose':'#472A31','--rose-s':'#F0A0B0','--ok':'#8FDDB8','--warn':'#EAD37E','--bad':'#F0A0B0'};
 let c='';for(const k in TH){const T=TH[k],tn=Object.entries(T.dark?Dk:L).map(([a,b])=>a+':'+b).join(';');
  c+=`html.kn[data-kt="${k}"]{--bg:${T.bg};--card:${T.card};--ink:${T.ink};--soft:${T.soft};--line:${T.line};--accent:${T.ac};--accent-ink:${T.dark?'#14163A':'#FFFFFF'};${tn};--shadow:0 6px 20px rgba(0,0,0,${T.dark?.4:.1});color-scheme:${T.dark?'dark':'light'}}html.kn[data-kt="${k}"] body{background:${T.g}}`}
 const el=document.createElement('style');el.id='kcss';el.textContent=c;document.head.appendChild(el)}
const kReduce=()=>{try{if(window.MTP&&window.MTP.reduceMotion())return true;return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
function partsFor(info){if(isMg(info.pk)){const a=KT[info.kk].p,b=MT[info.mk].p;return[a[0],b[0],'✨',a[1],b[1],'⭐',a[2],b[3],'💫','💖']}return TH[info.pk].p}
function kidFx(info){let f=document.getElementById('kfx');
 if(!info||!info.pk||!fxOn()){if(f)f.remove();kStar(false);return}
 if(kReduce()){if(f)f.remove();return}
 if(!f){f=document.createElement('div');f.id='kfx';f.setAttribute('aria-hidden','true');document.body.appendChild(f)}
 f.innerHTML='';const P=partsFor(info),up=!isMg(info.pk)&&TH[info.pk].up,n=isMg(info.pk)?20:18;
 for(let i=0;i<n;i++){const s=document.createElement('i');s.textContent=P[i%P.length];
  s.style.cssText=`left:${Math.round(Math.random()*96)}%;font-size:${14+Math.round(Math.random()*16)}px;animation-name:${up?'krise':'kfall'};animation-duration:${(7+Math.random()*8).toFixed(1)}s;animation-delay:-${(Math.random()*12).toFixed(1)}s;--dx:${Math.round((Math.random()-.5)*90)}px`;f.appendChild(s)}
 kStar(isMg(info.pk))}
function kStar(on){let e=document.getElementById('kstar');if(!on||kReduce()){if(e)e.remove();return}if(!e){e=document.createElement('div');e.id='kstar';e.setAttribute('aria-hidden','true');e.textContent='🌠';document.body.appendChild(e)}}
function kBurst(x,y){try{if(kReduce())return;const E=['✨','⭐','💖','🌟','💫','🎀'],f=document.createElement('div');f.className='kburst';f.setAttribute('aria-hidden','true');f.style.left=x+'px';f.style.top=y+'px';
 for(let i=0;i<12;i++){const s=document.createElement('i'),a=i/12*Math.PI*2,r=60+Math.random()*50;s.textContent=E[i%E.length];s.style.setProperty('--bx',Math.round(Math.cos(a)*r)+'px');s.style.setProperty('--by',Math.round(Math.sin(a)*r)+'px');f.appendChild(s)}
 document.body.appendChild(f);setTimeout(()=>f.remove(),1100)}catch(e){}}
/* music: tiny synthesised tunes made for this app, started only by a tap */
let KA=null,kGest=0;
['click','touchend'].forEach(ev=>document.addEventListener(ev,()=>{kGest=Date.now()},true));
function kSnd(key,full,force){try{
 if((!force&&!sndOn())||document.hidden||!TH[key])return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 if(!KA)KA=new AC();const t0=Date.now();
 const go=()=>{if(Date.now()-t0>1500||KA.state!=='running')return;
  const T=TH[key],[root,ms,wave,notes]=T.m,n=full?notes.length:8,step=ms/1000,t=KA.currentTime+0.05;
  if(kSnd.g){try{kSnd.g.gain.cancelScheduledValues(KA.currentTime);kSnd.g.gain.setTargetAtTime(0,KA.currentTime,.05)}catch(e){}}
  const m=KA.createGain();m.gain.value=full?0.16:0.13;const f=KA.createBiquadFilter();f.type='lowpass';f.frequency.value=wave==='sine'?6000:2200;m.connect(f);f.connect(KA.destination);kSnd.g=m;
  const hz=x=>440*Math.pow(2,(x-69)/12);
  const tone=(fr,st,dur,vol)=>{const o=KA.createOscillator(),g=KA.createGain();o.type=wave;o.frequency.value=fr;g.gain.setValueAtTime(0.0001,st);g.gain.exponentialRampToValueAtTime(vol,st+.012);g.gain.exponentialRampToValueAtTime(0.0001,st+dur);o.connect(g);g.connect(m);o.start(st);o.stop(st+dur+.05);
   if(wave==='sine'){const b=KA.createOscillator(),bg=KA.createGain();b.type='sine';b.frequency.value=fr*2;bg.gain.setValueAtTime(0.0001,st);bg.gain.exponentialRampToValueAtTime(vol*.35,st+.01);bg.gain.exponentialRampToValueAtTime(0.0001,st+dur*.6);b.connect(bg);bg.connect(m);b.start(st);b.stop(st+dur)}};
  for(let i=0;i<n;i++)tone(hz(root+notes[i]),t+i*step,step*1.8,.5);
  if(full){const e=t+n*step;[0,4,7].forEach(x=>tone(hz(root+x),e,1.0,.35));if(isMg(key)){[19,24,28,31].forEach((x,i)=>tone(hz(root+x),e+.15+i*.12,.8,.22))}}
  else{tone(hz(root),t+n*step,.7,.35)}};
 if(KA.state==='running')go();else KA.resume().then(go).catch(()=>{})}catch(e){}}
function kidApply(){try{const r=document.documentElement,I=themeInfo(),sig=I.attr||('amb:'+(I.pk||''));
 if(kidApply.k===sig&&(!!I.attr)===r.classList.contains('kn'))return;
 const first=kidApply.k===undefined;kidApply.k=sig;
 if(!I.attr){if(r.classList.contains('kn')||r.classList.contains('km')||r.classList.contains('kc')){r.classList.remove('kn','km','kc');r.removeAttribute('data-kt');r.style.removeProperty('--ka');r.style.removeProperty('--ma');if(window.applyPal)window.applyPal(curPal());if(modern)MTP.apply()}}
 else{kidCss();const T=TH[I.attr];r.classList.add('kn');r.classList.toggle('km',momOn());r.classList.toggle('kc',kidOn()&&momOn());r.setAttribute('data-kt',I.attr);if(T.ka){r.style.setProperty('--ka',T.ka);r.style.setProperty('--ma',T.ma)}else{r.style.removeProperty('--ka');r.style.removeProperty('--ma')}r.setAttribute('data-theme',T.dark?'dark':'light');
  const m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',T.bar)}
 kidFx(I);
 if(!first&&I.pk&&Date.now()-kGest<1500)kSnd(I.attr||I.pk,false)}catch(e){}}
function refreshFx(){kidApply.k=undefined;kidApply()}
function kidCard(d,its,dn){try{const kid=kidOn(),mom=momOn();if(!kid&&!mom)return'';const I=themeInfo(),T=TH[I.attr],tot=its.length,done=its.filter(i=>dn.has(i.id)).length,st=tot?Math.round(5*done/tot):0;
 const stars=`<div class="kst" aria-label="${done} of ${tot} done"><span>${'⭐'.repeat(st)}${'☆'.repeat(5-st)}</span><small>${done} of ${tot} done</small></div>`;
 const care=(TC.mcare[d.n]||[]).slice(0,2).map(x=>`<li>${esc(x)}</li>`).join('');
 const btn=`<button class="btn ghost kgo" data-a="momguide" style="width:100%;margin-top:8px">Mum’s guide: eat, avoid, precautions</button>`;
 if(kid&&mom)return `<div class="kcard kmagic"><div class="kbn"><button class="ke" data-a="kburst" aria-label="Sprinkle magic">${T.e}</button><div><b>${esc(T.n)}</b><small>${esc(T.t)}</small></div></div><div class="kms"><b>Big sister mission</b>${esc(TC.msis[d.n]||'Be a gentle helper today')}</div><div class="kms mm"><b>Mum’s care today</b><ul>${care}</ul></div>${stars}${btn}</div>`;
 if(mom)return `<div class="kcard"><div class="kbn"><span class="ke" aria-hidden="true">${T.e}</span><div><b>${esc(T.n)}</b><small>${esc(T.t)}</small></div></div><div class="kms mm"><b>Mum’s care today</b><ul>${care}</ul></div>${btn}</div>`;
 return `<div class="kcard"><div class="kbn"><span class="ke" aria-hidden="true">${T.e}</span><div><b>${esc(T.n)}</b><small>${esc(T.t)}</small></div></div><div class="kms"><b>${esc(KN0())}’s mission</b>${esc(TC.kmis[d.n]||'Have a happy day')}</div>${stars}</div>`}catch(e){return''}}
function momSheet(n){try{n=n||kDay();const sea=TC.sea(n),d=dayOf(n),li=a=>a.map(x=>`<li>${esc(x)}</li>`).join('');
 const eat=MEAT.common.concat(sea?MEAT.sea:MEAT.city),avd=MAVD.common.concat(sea?MAVD.sea:MAVD.city);
 openLayer(`<h2>Mum’s guide${d?' · '+esc(dow(d)):''}</h2><p class="route" style="margin:0">General travel guidance for early pregnancy. It is not medical advice. Please confirm the plan with your doctor before you travel.</p>
 <div class="eyebrow" style="margin-top:8px">Today</div><ul class="gtips">${li(TC.mcare[n]||[])}</ul>
 <div class="eyebrow" style="margin-top:10px">Good to eat</div><ul class="gtips">${li(eat)}</ul>
 <div class="eyebrow" style="margin-top:10px">Please avoid</div><ul class="gtips">${li(avd)}</ul>
 <div class="eyebrow" style="margin-top:10px">Precautions on the move</div><ul class="gtips">${li(MPRE)}</ul>
 <div class="eyebrow" style="margin-top:10px">Ask your doctor before you go</div><ul class="gtips">${li(MASK)}</ul>
 <div class="eyebrow" style="margin-top:10px">Get help straight away if</div><ul class="gtips">${li(MHELP)}</ul><p class="route" style="margin:8px 0 0">India emergency number 112, ambulance 108. The SOS button in the app lists the nearest hospitals.</p>
 <div class="row" style="margin-top:10px"><button class="btn plain" data-a="close">Close</button></div>`)}catch(e){}}
function syncSw(){try{[['kidsw',kidOn()],['momsw',momOn()],['ksnd',sndOn()],['kfx',fxOn()]].forEach(([a,v])=>{const e=document.querySelector('[data-a="'+a+'"]');if(e&&e.type==='checkbox')e.checked=v});
 const c=document.getElementById('kcombo');if(c)c.hidden=!(kidOn()&&momOn())}catch(e){}}
function setMode(which,on){try{const before=anyMode();lsSet(which==='kid'?'an_kiana':modern?'travel_mom':'an_mom',on?'1':'0');
 if(on&&!before){lsSet('an_ksnd','1');lsSet('an_kfx','1')}
 if(!on&&!anyMode()){lsSet('an_ksnd','0');lsSet('an_kfx','0')}
 kidApply.k=undefined;render('keep');syncSw();
 if(on){const I=themeInfo();if(I.attr)kSnd(I.attr,true)}}catch(e){}}

/* ---- location: match the plan to where we really are (needs a signal only for the first fix, last fix is kept) ---- */
const SITES={hyd:{n:'Hyderabad',la:17.385,lo:78.487,r:60},khopoli:{n:'Khopoli (Imagicaa)',la:18.78,lo:73.34,r:30},mumbai:{n:'Mumbai',la:19.08,lo:72.88,r:45},pb:{n:'Port Blair',la:11.64,lo:92.73,r:16},hav:{n:'Havelock (Swaraj Dweep)',la:11.98,lo:92.98,r:11},neil:{n:'Neil Island (Shaheed Dweep)',la:11.83,lo:93.05,r:7}};
const DPLACE={10:['hyd','khopoli'],11:['khopoli','mumbai'],12:['mumbai','pb'],13:['pb','hav'],14:['hav'],15:['hav'],16:['hav'],17:['hav','neil'],18:['neil','pb'],19:['pb'],20:['pb','hyd']};
const locOn=()=>lsGet('an_locon','1')!=='0';
const LOC={d:null,busy:false,dis:0};
function locLoad(){try{const o=JSON.parse(lsGet(LK('loc'),'null'));if(o&&typeof o.la==='number'&&typeof o.lo==='number')LOC.d=o}catch(e){}}
function hav(a,b,c,d){const R=6371,r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
function locSite(o){if(!o)return null;let best=null;const SITES=TC.sites;for(const k in SITES){const S=SITES[k],d=hav(o.la,o.lo,S.la,S.lo);if(d<=S.r&&(!best||d<best.d))best={k,d}}return best}
function locNearest(o){let best=null;const SITES=TC.sites;for(const k in SITES){const S=SITES[k],d=hav(o.la,o.lo,S.la,S.lo);if(!best||d<best.d)best={k,d}}return best}
function locFix(){if(!TC||RO||LOC.busy||!locOn()||!navigator.geolocation)return;if(LOC.d&&Date.now()-LOC.d.t<5*60e3)return;LOC.busy=true;
 let done=false;const fin=()=>{LOC.busy=false;done=true};
 try{navigator.geolocation.getCurrentPosition(p=>{if(done)return;fin();try{const o={la:+p.coords.latitude.toFixed(4),lo:+p.coords.longitude.toFixed(4),ac:Math.round(p.coords.accuracy||0),t:Date.now()};
   if(!isFinite(o.la)||!isFinite(o.lo))return;const was=locSig();LOC.d=o;lsSet(LK('loc'),JSON.stringify(o));if(locSig()!==was&&tab==='today'&&!document.querySelector('.ov'))render('keep')}catch(e){}},
  e=>{fin();if(e&&e.code===1)LOC.dis=1},{enableHighAccuracy:false,timeout:9000,maximumAge:600000});
  setTimeout(()=>{if(!done)fin()},12000)}catch(e){LOC.busy=false}}
function locSig(){try{const o=LOC.d,c=clock();if(!o)return'';const s=locSite(o);return(s?s.k:'x')+'|'+(c.day)}catch(e){return''}}
function locCard(n){try{if(!locOn()||RO)return'';const o=LOC.d,c=clock(),SITES=TC.sites,DPLACE=TC.dplace;
 if(!o)return LOC.dis?'<div class="card loc"><div class="eyebrow">Location</div><p class="route" style="margin:2px 0 0">Location is off for this app, so the day is picked from the date. You can allow it in the iPhone Settings, Privacy, Location Services, Safari Websites.</p></div>':'';
 const st=locSite(o),age=Math.round((Date.now()-o.t)/60000),old=age>180?` · last fix ${age>=1440?Math.round(age/1440)+' d':Math.round(age/60)+' h'} ago`:'';
 const exp=DPLACE[n]||[];
 if(!st){const nr=locNearest(o);return `<div class="card loc"><div class="eyebrow">📍 On the move${esc(old)}</div><p class="route" style="margin:2px 0 0">${Math.round(nr.d)<2000?'About '+Math.round(nr.d)+' km from '+esc(SITES[nr.k].n)+'.':'You are far from the trip route.'} Today’s plan: ${esc(exp.map(k=>SITES[k].n).join(' → '))}.</p></div>`}
 if(exp.includes(st.k))return `<div class="card loc ok"><div class="eyebrow">📍 ${esc(SITES[st.k].n)} · matches today’s plan${esc(old)}</div></div>`;
 const cand=DAYS.map(d=>d.n).filter(d=>(DPLACE[d]||[]).includes(st.k)).sort((a,b)=>Math.abs(a-n)-Math.abs(b-n)).slice(0,2);
 return `<div class="card loc warn"><div class="eyebrow">📍 You are in ${esc(SITES[st.k].n)}${esc(old)}</div><p class="route" style="margin:2px 0 6px">Day ${IS_AN?n:dIdx(n)+1} of the plan is ${esc(exp.map(k=>SITES[k].n).join(' → '))}. Plans change. Want the plan for where you are?</p><div class="tarow">${cand.map(d=>`<button class="btn ghost" data-go="${d}">Show ${esc(dow(dayOf(d)))}</button>`).join('')}</div></div>`}catch(e){return''}}
/* sunrise and sunset (offline maths), IST */
function sunTimes(lat,lon,y,mo,d,tzm){const TZM=(tzm==null?330:tzm)*60000;const J=Date.UTC(y,mo,d,12)/864e5+2440587.5,n=Math.ceil(J-2451545+0.0008),rad=Math.PI/180;
 const Js=n-lon/360,M=(357.5291+0.98560028*Js)%360,C=1.9148*Math.sin(M*rad)+0.02*Math.sin(2*M*rad)+0.0003*Math.sin(3*M*rad),L=(M+C+180+102.9372)%360;
 const Jt=2451545+Js+0.0053*Math.sin(M*rad)-0.0069*Math.sin(2*L*rad),dec=Math.asin(Math.sin(L*rad)*Math.sin(23.44*rad));
 const w=Math.acos((Math.sin(-0.833*rad)-Math.sin(lat*rad)*Math.sin(dec))/(Math.cos(lat*rad)*Math.cos(dec)))/rad;
 const toM=j=>Math.round(((((j-2440587.5)*864e5+TZM)%864e5)+864e5)%864e5/6e4);return[toM(Jt-w/360),toM(Jt+w/360)]}
const dayLoc=n=>n<=11?[19.07,72.88]:[11.62,92.73];
/* weather (online when possible, last forecast kept for offline) */
const WX={d:null,busy:false};
function wxLoad(){try{const o=JSON.parse(lsGet(LK('wx'),'null'));if(o&&TC.wxReq.every(k=>o[k]))WX.d=o}catch(e){}}
function wxName(c){return c===0?'Clear':c<=2?'Mostly sunny':c===3?'Cloudy':c<=48?'Foggy':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':'Thunderstorms'}
const WX_TTL=15*60e3,TD_TTL=60*60e3,WX_PLACES={mum:[19.07,72.88],pb:[11.62,92.73],hav:[11.98,92.98],neil:[11.83,93.05]};
const wxKeyA=n=>n<=11?'mum':(n>=13&&n<=16)?'hav':n===17?'neil':'pb';
async function wxFetch(force){if(!TC||RO||WX.busy||!navigator.onLine)return false;const age=WX.d?Date.now()-(WX.d.t||0):1e12;if(!force&&age<WX_TTL)return false;if(!force&&WX.fail&&Date.now()-WX.fail<120e3)return false;WX.busy=true;let ok=false;
 try{const g=async(lat,lon)=>{const ac=new AbortController(),to=setTimeout(()=>ac.abort(),9000);try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,weather_code,wind_speed_10m,precipitation&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone='+encodeURIComponent(TC.tzId)+'&forecast_days=16',{signal:ac.signal,cache:'no-store'});if(!r.ok)throw new Error('wx');const j=await r.json();if(!j||!j.daily||!Array.isArray(j.daily.time))throw new Error('wx shape');return j}finally{clearTimeout(to)}};
  const WP=TC.wx,ks=Object.keys(WP),res=await Promise.all(ks.map(k=>g(WP[k][0],WP[k][1]).catch(()=>null)));
  const pick=j=>{const o={};j.daily.time.forEach((dt,i)=>{o[dt]=[j.daily.weathercode[i],Math.round(j.daily.temperature_2m_max[i]),Math.round(j.daily.temperature_2m_min[i]),j.daily.precipitation_probability_max[i]]});return o};
  const d={t:Date.now(),cur:{}};ks.forEach((k,i)=>{const j=res[i];if(j){try{d[k]=pick(j)}catch(e){}if(j.current&&typeof j.current.temperature_2m==='number')d.cur[k]=[Math.round(j.current.temperature_2m),j.current.weather_code,Math.round(j.current.wind_speed_10m||0),j.current.precipitation||0]}else if(WX.d&&WX.d[k]){d[k]=WX.d[k];if(WX.d.cur&&WX.d.cur[k])d.cur[k]=WX.d.cur[k]}});
  if(res.some(Boolean)&&TC.wxReq.every(k=>d[k])){WX.d=d;lsSet(LK('wx'),JSON.stringify(d));WX.fail=0;ok=true;paintInfo()}else WX.fail=Date.now()}catch(e){WX.fail=Date.now()}WX.busy=false;return ok}
/* tides: Open-Meteo marine sea level (about 8 km grid, so approximate). Hourly values are refined to the minute. */
const TD={d:null,busy:false};
function tdLoad(){try{const o=JSON.parse(lsGet(LK('td'),'null'));if(o&&o.t&&Object.keys(TC.tide).every(k=>o[k]))TD.d=o}catch(e){}}
function tideExtremes(times,vals){const raw=[];
 for(let i=1;i<vals.length-1;i++){const a=vals[i-1],b=vals[i],c=vals[i+1];if([a,b,c].some(x=>typeof x!=='number'||!isFinite(x)))continue;
  const hi=b>a&&b>=c,lo=b<a&&b<=c;if(!hi&&!lo)continue;const den=a-2*b+c,off=den!==0?0.5*(a-c)/den:0,o=Math.max(-.5,Math.min(.5,off));
  const t=Date.parse(times[i]+':00Z');if(!isFinite(t))continue;raw.push({k:hi?'H':'L',m:t/60000+o*60,val:b-0.25*(a-c)*o})}
 const f=[];for(const e of raw){const p=f[f.length-1];if(p&&p.k===e.k){if((e.k==='H'&&e.val>p.val)||(e.k==='L'&&e.val<p.val))f[f.length-1]=e}else f.push(e)}
 const out={};for(const e of f){const day=new Date(e.m*60000).toISOString().slice(0,10);const mm=((Math.round(e.m)%1440)+1440)%1440;(out[day]=out[day]||[]).push([e.k,mm,Math.round(e.val*100)/100])}
 return out}
async function tdFetch(force){if(!TC||RO||!Object.keys(TC.tide).length||TD.busy||!navigator.onLine)return false;if(!force&&TD.d&&Date.now()-(TD.d.t||0)<TD_TTL)return false;if(!force&&TD.fail&&Date.now()-TD.fail<120e3)return false;TD.busy=true;let ok=false;
 try{const g=async(lat,lon)=>{const ac=new AbortController(),to=setTimeout(()=>ac.abort(),8000);try{const r=await fetch('https://marine-api.open-meteo.com/v1/marine?latitude='+lat+'&longitude='+lon+'&hourly=sea_level_height_msl&timezone='+encodeURIComponent(TC.tzId)+(modern?'&forecast_days=7':'&start_date='+TC.tideFrom+'&end_date='+TC.tideTo),{signal:ac.signal,cache:'no-store'});if(!r.ok)throw new Error('td');const j=await r.json();if(!j||!j.hourly||!Array.isArray(j.hourly.time)||!Array.isArray(j.hourly.sea_level_height_msl)||j.hourly.time.length<48)throw new Error('td shape');return tideExtremes(j.hourly.time,j.hourly.sea_level_height_msl)}finally{clearTimeout(to)}};
  const tk=Object.keys(TC.tide),rr=await Promise.all(tk.map(k=>g(TC.tide[k][0],TC.tide[k][1])));
  if(rr.some(x=>!Object.keys(x).length))throw new Error('td empty');
  const nd={t:Date.now()};tk.forEach((k,i)=>nd[k]=rr[i]);TD.d=nd;lsSet(LK('td'),JSON.stringify(TD.d));TD.fail=0;ok=true;paintInfo()}catch(e){TD.fail=Date.now()}TD.busy=false;return ok}
function tidePills(n){try{const tk=TC.tideKey(n);if(!tk)return '';const t=TD.d&&TD.d[tk]&&TD.d[tk][TC.iso[n]];
 if(!t||!t.length)return '<span class="pill muted">Tides appear when online</span>';
 const H=t.filter(x=>x[0]==='H').map(x=>hm(x[1])),L=t.filter(x=>x[0]==='L').map(x=>hm(x[1]));
 let h=(H.length?`<span class="pill sky">High tide ~${H.join(' · ')}</span>`:'')+(L.length?`<span class="pill mint">Low tide ~${L.join(' · ')}</span>`:'');
 const c=clock();if(c.live&&c.day===n){const nx=t.find(x=>x[1]>c.m);if(nx){const d=nx[1]-c.m,w=d>=60?Math.floor(d/60)+'h '+(d%60)+'m':d+'m';h+=`<span class="pill peach">${nx[0]==='H'?'Rising, high':'Falling, low'} in ${w}</span>`}}
 return h}catch(e){return ''}}
function paintInfo(){try{const el=$('dinfo');if(!el)return;const n=sel,loc=TC.sunLoc(n),pd=isoP(TC.iso[n]),[sr,ss]=sunTimes(loc[0],loc[1],pd.y,pd.mo,pd.d,TC.tz);
 let h=`<span class="pill butter">Sunrise ${hm(sr)}</span><span class="pill peach">Sunset ${hm(ss)}</span>`;
 const wk=TC.wxKey(n),wd=WX.d&&(WX.d[wk]||WX.d[TC.wxFall(n)]),w=wd&&wd[TC.iso[n]],cu=WX.d&&WX.d.cur&&WX.d.cur[wk],cc=clock();
 if(!w&&!RO)h+=`<span class="pill muted">Forecast appears when online</span>`;
 if(w&&cu&&cc.live&&cc.day===n&&Date.now()-(WX.d.t||0)<6*3600e3)h+=`<span class="pill peach">Now ${cu[0]}°C ${wxName(cu[1])}${cu[2]?' · wind '+cu[2]+' km/h':''}</span>`;
 if(w)h+=`<span class="pill sky">${wxName(w[0])} ${w[2]}° to ${w[1]}°C${w[3]!=null?' · rain '+w[3]+'%':''}</span>`;
 h+=tidePills(n);
 if(WX.d&&WX.d.t&&!RO){const ts=WX.d.t,td=new Date(ts+TZ()),same=td.getUTCDate()===ist().d&&td.getUTCMonth()===ist().mo;h+=`<button class="pill muted wxr" data-a="wxrefresh" aria-label="Refresh weather and tides">↻ Updated ${same?'':td.getUTCDate()+' '+MON[td.getUTCMonth()]+' '}${hmI(ts)}</button>`}
 el.innerHTML=h||''}catch(e){}}
/* leave-now countdown */
const CRIT=/ferry|makruzz|nautika|flight|indigo|boarding|bag drop|jetty|check out|leave|cab (to|from)|light & sound|report at|at the .* counter/i;
function paintLeave(){try{const el=$('leavec');if(!el)return;const c=clock(),its=itemsFor(sel);
 const nx=its.find(i=>mins(i.t)>c.m&&CRIT.test(i.x));if(!nx||mins(nx.t)-c.m>240){el.innerHTML='';return}
 const left=mins(nx.t)-c.m,tone=left<=30?'r':left<=90?'w':'',t=left>=60?Math.floor(left/60)+' h '+(left%60)+' min':left+' min';
 el.innerHTML=`<div class="leave ${tone}"><b>Be ready in ${t}</b><span>${nx.t} · ${esc(nx.x.slice(0,90))}</span></div>`}catch(e){}}
/* emergency card */
/* flight check-in: IndiGo web check-in link, window timer and DigiYatra steps */
const BUILD='Kiki Adventures · build 30 Dec 2026 E';
const IGO_URL='https://www.goindigo.in/web-check-in.html',DY_URL='https://apps.apple.com/in/app/digi-yatra/id6479873321';
function flightsAll(){const out=[];try{for(const d of DAYS){const its=itemsFor(d.n);const hmn=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(t||'');return m?(+m[1])*60+(+m[2]):-1};
 for(const it of its){const m=/IndiGo\s+(6E\s*\d+)\s+departs\s+([^,(]+)/i.exec(it.x||'');const t=/^(\d{1,2}):(\d{2})/.exec(it.t||'');if(!m||!t)continue;
 const no=m[1].replace(/\s+/,' ').toUpperCase(),digits=no.replace(/^6E\s*/,'');const dm=(+t[1])*60+(+t[2]);const dep=tripUTC(d.n,+t[1],+t[2]);
 const rx=new RegExp('6E\\s*'+digits+'\\b','i'),bk=BOOK.find(b=>rx.test(JSON.stringify(b)));
 const reachIt=its.find(x=>hmn(x.t)>=0&&hmn(x.t)<dm&&hmn(x.t)>=dm-420&&/reach|arrive|bag drop|check-in/i.test(x.x)&&!/cab|wake/i.test(x.x));
 const cabIt=its.find(x=>hmn(x.t)>=0&&hmn(x.t)<dm&&/cab/i.test(x.x));
 const base=tripUTC(d.n,0,0);
 out.push({day:d.n,no,from:m[2].trim(),time:it.t,dep,ref:bk&&bk.ref||'',title:bk&&bk.t||'',docs:bk&&bk.docs||[],pol:bk&&bk.pol||'',reach:reachIt?{t:reachIt.t,at:base+hmn(reachIt.t)*60000}:null,leave:cabIt?{t:cabIt.t,at:base+hmn(cabIt.t)*60000}:null})}}}catch(e){}return out}
function wDay(w){const m=/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.exec(w||'');if(!m)return null;const mo=MON.indexOf(m[2]),d=+m[1];const hit=DAYS.find(x=>{const p=isoP(TC.iso[x.n]);return p&&p.mo===mo&&p.d===d});return hit?hit.n:null}
function ferriesAll(){const out=[];try{for(const b of BOOK){if(b.k!=='Ferry')continue;const day=wDay(b.w),tm=/(\d{1,2}):(\d{2})/.exec(b.w||'');if(day==null||!tm)continue;
 const dep=tripUTC(day,+tm[1],+tm[2]);const rp=/Report\s+(\d+)\s*(hours?|hrs?|min)/i.exec(b.pol||'');const cl=/closes\s+(\d+)\s*min/i.exec(b.pol||'');const seats=/seats\s+([^·]+)/i.exec(b.w||'');
 const off=rp?(/min/i.test(rp[2])?+rp[1]:(+rp[1])*60):0;
 out.push({day,t:b.t,time:tm[1].padStart(2,'0')+':'+tm[2],dep,report:off?dep-off*60000:0,close:cl?dep-(+cl[1])*60000:0,seats:seats?seats[1].trim():'',docs:b.docs||[],pol:b.pol||''})}}catch(e){}return out}
const dur=ms=>{const m=Math.max(0,Math.round(ms/60000));const d=Math.floor(m/1440),h=Math.floor(m%1440/60),mi=m%60;return (d?d+'d ':'')+(h?h+'h ':'')+(!d?mi+'m':'')};
function ciState(f,now){const o=f.dep-48*3600e3,c=f.dep-60*60e3;if(now>=f.dep)return['Departed','muted'];if(now>=c)return['Web check-in closed. Use the airport counter','rose'];if(now>=o)return['Web check-in is open. Closes in '+dur(c-now),'mint'];return['Web check-in opens in '+dur(o-now),'butter']}
const hmI=ms=>{const m=(((Math.floor((ms+TZ())/60000))%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
function clList(key,items){let ck={};try{ck=JSON.parse(localStorage.getItem(LK('cl')+key)||'{}')}catch(e){}return items.map((x,i)=>`<label class="pk"><input type="checkbox" data-cl="${esc(key)}" data-i="${i}" ${ck[i]?'checked':''}><span>${esc(x)}</span></label>`).join('')}
const docBtns=ids=>{const ds=(ids||[]).map(i=>DOCS.find(x=>x.id===i)).filter(Boolean);return ds.map((d,n)=>{const p=d.title.includes(':')?d.title.split(':')[0].trim():d.title;const dup=ds.filter(x=>(x.title.split(':')[0].trim())===p).length>1;return `<button class="btn ghost" data-doc="${esc(d.id)}">Open ${esc(p.replace(/\s*\(.*$/,'').slice(0,30))}${dup?' ('+(n+1)+')':''}</button>`}).join('')};
function checkinSheet(){const L=flightsAll(),F=ferriesAll(),now=Date.now();
 const cards=L.map(f=>{const [st,cl]=ciState(f,now);const dt=new Date(f.dep+TZ());
  const bag=/(\d+)\s*kg/i.exec(f.pol||'');const key='f'+f.day+f.no.replace(/\s/g,'');
  const chk=['Photo ID for every adult. For '+KN()+', carry any ID proof you have (Aadhaar or birth certificate)','Boarding pass saved offline (screenshot or PDF)','Bags within '+(bag?bag[1]+' kg':'the printed limit')+' per person','Power bank, lighters and spare batteries in hand luggage only','Medicines and '+KN()+"'s snacks in hand luggage"];
  return `<div class="card" style="display:grid;gap:8px"><div><b>${esc(f.no)}</b> · ${esc(f.from)}<br><small>${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}, departs ${esc(f.time)}</small></div><span class="pill ${cl}" style="justify-self:start">${esc(st)}</span>
  ${f.reach?`<div class="kv"><span class="k">Reach airport</span><b>${esc(f.reach.t)}</b><small>${f.reach.at>now?'in '+dur(f.reach.at-now):'time has passed'}</small></div>`:''}${f.leave?`<div class="kv"><span class="k">Leave home</span><b>${esc(f.leave.t)}</b><small>${f.leave.at>now?'in '+dur(f.leave.at-now):'time has passed'}</small></div>`:''}
  <a class="btn" href="${IGO_URL}" target="_blank" rel="noopener noreferrer">IndiGo web check-in</a>${f.ref?`<button class="btn ghost" data-cp="${esc(f.ref)}">Copy booking reference ${esc(f.ref)}</button>`:''}${docBtns(f.docs)}
  <div class="eyebrow">Before you leave</div>${clList(key,chk)}</div>`}).join('')||'<div class="card empty">No IndiGo flights found.</div>';
 const fcards=F.map(f=>{const dt=new Date(f.dep+TZ());const key='b'+f.day+f.time;const chk=['Printed photo ID for every traveller (needed for the ferry)',f.seats?'Ferry ticket. Seats '+f.seats:'Ferry ticket','Bags within the weight limit on the ticket','Motion-sickness tablets before boarding',KN()+': jacket and snack for the cabin'];
  let st='',cl='butter';if(now>=f.dep){st='Departed';cl='muted'}else if(f.close&&now>=f.close){st='Check-in closed';cl='rose'}else if(f.report&&now>=f.report){st='Report now';cl='mint'}else if(f.report){st='Report in '+dur(f.report-now);cl='butter'}else st='Departs in '+dur(f.dep-now);
  return `<div class="card" style="display:grid;gap:8px"><div><b>${esc(f.t)}</b><br><small>${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}, departs ${esc(f.time)}</small></div><span class="pill ${cl}" style="justify-self:start">${esc(st)}</span>
  ${f.report?`<div class="kv"><span class="k">Report by</span><b>${hmI(f.report)}</b></div>`:''}${f.close?`<div class="kv"><span class="k">Check-in closes</span><b>${hmI(f.close)}</b></div>`:''}${docBtns(f.docs)}<div class="eyebrow">Before you leave</div>${clList(key,chk)}</div>`}).join('');
 openLayer(`<h2>Travel check-in</h2><p class="route" style="margin:0">Flights: web check-in is free, opens 48 hours before departure and closes 60 minutes before for domestic flights. Confirm on your ticket.</p>${cards}
 ${fcards?'<div class="eyebrow" style="margin-top:6px">Ferries</div>'+fcards:''}
 <div class="eyebrow" style="margin-top:6px">Digi Yatra (paperless entry)</div>
 <ol class="gtips"><li>Do web check-in first and keep the boarding pass (email or WhatsApp).</li><li>Open Digi Yatra and add that boarding pass. Each adult needs their own Digi Yatra ID.</li><li>At the airport use the Digi Yatra e-gate, and carry your ID in case the face scan fails.</li></ol>
 <a class="btn ghost" href="${DY_URL}" target="_blank" rel="noopener noreferrer">Open Digi Yatra (App Store page)</a>
 <p class="route" style="margin:0">A web page cannot launch another app directly. If Digi Yatra is installed, that page shows an Open button. Digi Yatra is listed at Hyderabad, Mumbai and Port Blair airports; check at the airport as lists change.</p>
 <div class="row"><button class="btn plain" data-a="close">Close</button></div>`)}
/* user-added booking documents (PDF or photo). Stored like photos, so they sync between phones when small enough. */
const udLocal=()=>{try{return JSON.parse(lsGet(LK('udl'),'[]'))}catch(e){return[]}};
const udIds=()=>Object.keys(phMem).filter(k=>k.startsWith('ud-')).sort();
const udName=u=>{const m=/^data:[^;,]+;name=([^;,]*)[;,]/.exec(u||'');try{return m?decodeURIComponent(m[1]):'Document'}catch(e){return 'Document'}};
const udIsPdf=u=>/^data:application\/pdf/i.test(u||'');
function myDocs(){try{const ids=udIds();return `<div class="card" style="margin:0 0 12px"><div class="eyebrow" style="margin-bottom:8px">My added documents</div>${ids.length?ids.map(i=>{const u=getPh(i);return `<button class="drow" data-ud="${esc(i)}"><span>${esc(udName(u))}</span><small>${udIsPdf(u)?'PDF':'Photo'}${udLocal().includes(i)?' · this phone only':''}</small></button>`}).join(''):'<p class="route" style="margin:0 0 8px">Add tickets, vouchers or IDs as a PDF or photo.</p>'}${RO?'':'<button class="btn ghost" data-a="addud" style="width:100%;margin-top:8px">+ Add a document</button>'}</div>`}catch(e){return ''}}
const isGenericName=b=>{const r=String(b||'').toLowerCase().replace(/[\d\s._:()\-]+/g,' ').replace(/\bat\b/g,' ').trim();return r===''||/^(img|image|photo|pxl|dsc|dscn|screenshot|screen shot|scan|document|doc|whatsapp image|whatsapp|file|download|untitled|received|copy)( (am|pm|image|img))*$/.test(r)};
function cleanName(t){return String(t||'').replace(/\s+/g,' ').replace(/[;,]/g,' ').replace(/[^\p{L}\p{N} .&()'’\-:#\/]/gu,'').trim().slice(0,60)}
async function autoName(url,fname){
 const base=cleanName(String(fname||'').replace(/\.[^.]+$/,'').replace(/[_]+/g,' '));
 const stamp=()=>{const n=new Date(Date.now()+TZ());return n.getUTCDate()+' '+MON[n.getUTCMonth()]+' '+String(n.getUTCHours()).padStart(2,'0')+':'+String(n.getUTCMinutes()).padStart(2,'0')};
 if(udIsPdf(url)&&(window.pdfjsLib||(await window.needScript("pdf.min.js")&&window.pdfjsLib))){
  try{const task=(async()=>{const b64=url.slice(url.indexOf(',')+1),bin=atob(b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
   pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:bytes}).promise;let text='',title='';
   try{const m=await pdf.getMetadata();title=cleanName(m&&m.info&&m.info.Title)}catch(e){}
   const pg=await pdf.getPage(1),tc=await pg.getTextContent();text=tc.items.map(x=>x.str).join(' ').replace(/\s+/g,' ');
   const T=text+' '+title,low=T.toLowerCase();let nm='';
   const fl=/\b6E\s?(\d{2,4})\b/i.exec(T);
   if(/makruzz/.test(low))nm='Makruzz ferry ticket';else if(/nautika/.test(low))nm='Nautika ferry ticket';else if(/green ocean/.test(low))nm='Green Ocean ferry ticket';
   else if(fl||/indigo/.test(low))nm='IndiGo '+(/boarding/.test(low)?'boarding pass':'flight ticket')+(fl?' 6E '+fl[1]:'');
   else if(/aadhaar|aadhar/.test(low))nm='Aadhaar card';else if(/passport/.test(low))nm='Passport';
   else if(/insurance|policy/.test(low))nm='Travel insurance';else if(/cleartrip|booking\.com|agoda|makemytrip|goibibo/.test(low)&&/(hotel|resort|stay|check-in)/.test(low))nm='Hotel booking';
   else if(/(ticket|e-ticket)/.test(low)&&/(imagica|imagicaa)/.test(low))nm='Imagicaa tickets';
   if(nm)return nm;
   if(title&&title.length>=4&&!/^(microsoft|untitled|document|print|pdf)/i.test(title)&&!/\.(docx?|pdf|html?)$/i.test(title))return title;
   const lines=text.split(/\s{2,}|\. /).map(cleanName).filter(x=>x.length>=6&&/[A-Za-z]{3}/.test(x));
   if(lines[0])return lines[0].slice(0,50);return''})();
   const r=await Promise.race([task,new Promise(res=>setTimeout(()=>res(''),5000))]);if(r)return r}catch(e){}
 }
 if(base&&!isGenericName(base)&&base.length>=3)return base;
 return (udIsPdf(url)?'PDF ':'Photo ')+stamp()}
function setUdName(u,name){const n=encodeURIComponent(cleanName(name)||'Document');return u.replace(/^(data:[^;,]+)(;name=[^;,]*)?(;base64,)/,'$1;name='+n+'$3')}
function renameSheet(id){const u=getPh(id);if(!u)return;
 openLayer(`<h2>Rename document</h2><p class="route" style="margin:0">Use a name you will recognise at the counter, like “Makruzz ferry ticket”.</p><label class="fld"><input id="udn" type="text" maxlength="60" value="${esc(udName(u))}" autocomplete="off" autocapitalize="sentences" style="width:100%"></label><div class="row" style="margin-top:10px"><button class="btn plain" data-a="close">Cancel</button><button class="btn" data-a="udrenamego" data-id="${esc(id)}">Save name</button></div>`);
 try{const o=$('ovl');if(o)o.classList.add('top')}catch(x){}}
async function renameUdGo(id){const u=getPh(id),inp=$('udn');if(!u||!inp)return;const nm=cleanName(inp.value);if(!nm){toast('Type a name first');return}
 const nu=setUdName(u,nm),hi=await hiPh(id);await setPh(id,nu);if(hi)await setPh('hi-'+id,setUdName(hi,nm));
 if(!udLocal().includes(id))queueSet('photos/'+id,{img:nu,by:DEV(),at:Date.now()});
 closeLayer();render('keep');toast('Renamed');setTimeout(()=>{try{udViewer(id)}catch(e){}},50)}
function pickUserDoc(){const pk=document.createElement('input');pk.type='file';pk.accept='application/pdf,image/*';pk.style.display='none';document.body.appendChild(pk);
 const done=()=>{setTimeout(()=>pk.remove(),500)};
 pk.onchange=()=>{const f=pk.files&&pk.files[0];if(!f){done();return}const isPdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name);const nm=encodeURIComponent((f.name||'Document').replace(/\.[^.]+$/,'').slice(0,60));
  const add=async(url,share,hi)=>{const id='ud-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);let nm2=nm;try{const an=await autoName(url,f.name||'');if(an)nm2=encodeURIComponent(an)}catch(e){}url=url.replace(/^(data:[^;,]+)(;base64,)/,'$1;name='+nm2+'$2');if(hi)await setPh('hi-'+id,hi.replace(/^(data:[^;,]+)(;base64,)/,'$1;name='+nm2+'$2'));await setPh(id,url);if(share)queueSet('photos/'+id,{img:url,by:DEV(),at:Date.now()});else lsSet(LK('udl'),JSON.stringify(udLocal().concat([id])));render('keep');toast((share?'Saved and shared as ':'Saved on this phone only as ')+'“'+decodeURIComponent(nm2)+'”. Open it and tap Rename to change.')};
  const r=new FileReader();r.onerror=()=>{toast('Could not read that file');done()};
  if(isPdf){if(f.size>10e6){toast('That PDF is over 10 MB. Please pick a smaller one.');done();return}
   r.onload=()=>{let url=String(r.result||'');if(!url.startsWith('data:application/pdf'))url=url.replace(/^data:[^;,]*/,'data:application/pdf');add(url,url.length<=640000).catch(()=>toast('Could not save that file'));done()};r.readAsDataURL(f)}
  else{r.onload=()=>{const im=new Image();im.onerror=()=>{toast('That file is not a photo or PDF');done()};im.onload=async()=>{let w=Math.min(1600,im.width),q=.75,url;const cv=document.createElement('canvas');
    for(let i=0;i<8;i++){cv.width=w;cv.height=Math.max(1,Math.round(im.height*w/im.width));cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);url=cv.toDataURL('image/jpeg',q);if(url.length<=600000)break;w=Math.round(w*.82);q=Math.max(.45,q-.05)}
    let hi=null;try{let w2=Math.min(2400,im.width),q2=.86,u2;const c2=document.createElement('canvas');for(let i=0;i<6;i++){c2.width=w2;c2.height=Math.max(1,Math.round(im.height*w2/im.width));const x2=c2.getContext('2d');x2.imageSmoothingQuality='high';x2.drawImage(im,0,0,c2.width,c2.height);u2=c2.toDataURL('image/jpeg',q2);if(u2.length<2200000)break;w2=Math.round(w2*.85);q2=Math.max(.7,q2-.04)}if(u2.length>url.length*1.15)hi=u2}catch(e){}
    try{await add(url,url.length<=640000,hi)}catch(e){toast('Could not save that file')}done()};im.src=r.result};r.readAsDataURL(f)}};
 pk.click()}
async function udViewer(id){const u0=getPh(id);if(!u0)return;const u=(await hiPh(id))||u0;cleanupDoc();
 $('layer').innerHTML=`<div class="viewer"><header><button class="btn ghost" data-a="closedoc" style="min-height:40px">Close</button><b>${esc(udName(u0))}</b>${RO?'<span style="min-width:60px"></span>':`<button class="btn ghost" data-a="udren" data-id="${esc(id)}" style="min-height:40px">Rename</button><button class="btn plain" data-a="udel" data-id="${esc(id)}" style="min-height:40px">Delete</button>`}</header><div class="pg"><div class="vc" id="vc"><div class="hint">Opening…</div></div><div class="hint">Pinch to zoom. Stored in the app, so it opens with no signal.</div></div></div>`;
 try{const vc=$('vc');vc.innerHTML='';
  if(udIsPdf(u)&&(window.pdfjsLib||(await window.needScript("pdf.min.js")&&window.pdfjsLib))){const b64=u.slice(u.indexOf(',')+1);const bin=atob(b64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
   pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:bytes}).promise;const dpr=Math.min(window.devicePixelRatio||2,3);
   for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i);const base=pg.getViewport({scale:1});const cssW=Math.min(window.innerWidth-20,900);const scale=Math.min(3.2,(cssW*dpr*1.6)/base.width);const vp=pg.getViewport({scale});
    const cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);vc.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}}
  else{const im=new Image();im.alt=udName(u);im.style.cssText='width:100%;border-radius:8px';im.src=u;vc.appendChild(im)}
  vc.dataset.ready='1'}catch(e){const vc=$('vc');if(vc){vc.dataset.ready='1';vc.innerHTML='<div class="card empty">Could not open this file.</div>'}}}
let udArm=null;
async function udDelete(id,b){if(udArm!==id){udArm=id;b.textContent='Tap again to delete';setTimeout(()=>{if(udArm===id){udArm=null;try{b.textContent='Delete'}catch(e){}}},3500);return}udArm=null;await rmUd(id)}
async function rmUd(id){lsSet(LK('udl'),JSON.stringify(udLocal().filter(x=>x!==id)));await setPh(id,null);await setPh('hi-'+id,null);delete SYNC.phut[id];queueDel('photos/'+id);cleanupDoc();$('layer').innerHTML='';render('keep');toast('Document deleted')}
function packList(day){const its=itemsFor(day),T=its.map(i=>(i.x||'')+' '+(i.t||'')).join(' | ').toLowerCase(),k=KN(),L=[];
const add=(g,a)=>{if(!L.some(x=>x[1]===a))L.push([g,a])};
add('Always','Water bottle and snacks');add('Always','Sunscreen and hats');add('Always','Phone, power bank and charger');add('Always',k+': favourite snack, wipes and a change of clothes');
if(/flight|airport|indigo|boarding|check-in/.test(T)){add('Travel','IDs and tickets (offline copies are in Bookings)');add('Travel','Medicines and chargers in hand luggage')}
if(/ferry|boat|makruzz|nautika|cruise|jetty/.test(T)){add('Ferry','Motion-sickness tablets');add('Ferry','Light jacket (cold inside)');add('Ferry','Ferry tickets and IDs')}
if(/beach|snorkel|swim|scuba|glass|sea|island|bay|lagoon/.test(T)){add('Beach','Swimwear and quick-dry towel');add('Beach','Reef-safe sunscreen');add('Beach','Water shoes and a dry bag')}
if(/jail|sound|light show|museum|ross|fort/.test(T)){add('Sights','Mosquito repellent');add('Sights','Comfortable walking shoes')}
if(/imagicaa|park|ride|water park/.test(T)){add('Park','Change of clothes and a towel');add('Park','Cash or card for lockers')}
if(/early|wake up|0[0-4]:/.test(T))add('Early start','Pack the night before, keep documents together');
return L}
function packSheet(){let d=sel;if(d==null)d=clock().day;const L=packList(d);let ck={};try{ck=JSON.parse(localStorage.getItem(LK('pk')+d)||'{}')}catch(e){}let g='',h='';
L.forEach(([a,b],i)=>{if(a!==g){g=a;h+=`<div class="eyebrow" style="margin-top:6px">${esc(a)}</div>`}h+=`<label class="pk"><input type="checkbox" data-pk="${d}" data-i="${i}" ${ck[i]?'checked':''}><span>${esc(b)}</span></label>`});
openLayer(`<h2>Pack for ${IS_AN?'day '+d:esc(dow(dayOf(d)))}</h2><p class="route" style="margin:0">Suggestions from this day's plan. Ticks are saved on this phone.</p>${h}<div class="row"><button class="btn plain" data-a="close">Close</button></div>`)}
function guideSheet(){const P=[['Hello','Namaste','Namaskaram','Vanakkam'],['Thank you','Dhanyavaad','Dhanyavaadalu','Nandri'],['How much?','Kitna hua?','Idi entha?','Evvalavu?'],['Please go to ...','... chaliye','... ki vellandi','... ku ponga'],['Stop here','Yahin rokiye','Ikkada aapandi','Inge niruthunga'],['Water','Paani','Neellu','Thanni'],['Less spicy (for child)','Mirch kam','Karam takkuva','Kaaram kammi'],['Where is the toilet?','Toilet kahan hai?','Toilet ekkada undi?','Toilet enga irukku?'],['I need a doctor','Doctor chahiye','Doctor kavali','Doctor venum'],['Please help','Madad kijiye','Sahayam cheyandi','Udhavi pannunga']];
const R=TC.pharm;
openLayer(`<h2>Offline guide</h2><p class="route" style="margin:0">Everything on this page works with no internet. The Maps links open Google Maps, which needs a connection unless you downloaded that area there.</p>
<div class="eyebrow" style="margin-top:6px">Tips for ${esc(KN())} and the trip</div>
<ul class="gtips">${(IS_AN?['Andaman: carry enough cash. Cards and UPI can fail on the islands and ATMs are fewer at Havelock and Neil.','Mobile signal is patchy on the islands. Save tickets and documents here before you go; they open offline.','Ferries: carry photo ID for every traveller and reach the jetty early. The ticket shows the reporting time, so follow that.','Rough sea day: take motion-sickness tablets before boarding, not after. Mum should ask her doctor before taking any.','Airport cabs: use the official prepaid counter or a booked cab and agree the fare before you start.','October is hot and humid: water, a hat and sunscreen for '+KN()+', and a light jacket for cold ferry cabins and flights.','Tide times are estimates from a coarse sea model, not a tide table. Check locally before swimming, snorkelling or crossing at low tide.','Confirm timings on the day. Schedules, ferry slots and opening hours can change.']:TC.tips).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
<div class="eyebrow">Useful phrases</div><div class="gph"><div class="gh"><b>English</b><b>Hindi</b><b>Telugu</b><b>Tamil</b></div>${P.map(r=>`<div class="gr">${r.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`).join('')}</div>
<div class="eyebrow">Pharmacies and ATMs near you (needs Maps)</div><div class="sosg">${R.map(([l,q])=>`<a class="btn ghost" href="${mapUrl('24 hour pharmacy near '+q)}" target="_blank" rel="noopener noreferrer">Pharmacy, ${esc(l)}</a><a class="btn ghost" href="${mapUrl('ATM near '+q)}" target="_blank" rel="noopener noreferrer">ATM, ${esc(l)}</a>`).join('')}</div>
<div class="row"><button class="btn plain" data-a="close">Close</button></div>`)}
function sosSheet(){const stays=BOOK.filter(b=>b.k==='Stay'||b.k==='Flight'||b.k==='Ferry');
 openLayer(`<h2>Emergency card</h2><div class="eyebrow">Tap a number to call</div>
 <div class="sosg"><a class="btn sosb" href="tel:112">112 All emergencies</a><a class="btn sosb" href="tel:108">108 Ambulance</a><a class="btn sosb" href="tel:100">100 Police</a><a class="btn sosb" href="tel:101">101 Fire</a><a class="btn sosb" href="tel:1098">1098 Child helpline</a><a class="btn sosb" href="tel:1091">1091 Women helpline</a></div>
 <div class="eyebrow">Hospitals (opens Google Maps)</div>
 <div class="sosg">${(XT.hosp||[]).map(([l,q])=>`<a class="btn ghost" href="${mapUrl(q)}" target="_blank" rel="noopener noreferrer">${esc(l)}</a>`).join('')}</div>
 <div class="eyebrow">Health notes for this phone only</div><textarea id="med" class="in" rows="3" maxlength="500" placeholder="Allergies, blood groups, medicines, doctor’s number">${esc(lsGet('an_med',''))}</textarea>
 <div class="eyebrow">Booking references</div><div class="card" style="padding:8px 12px">${stays.map(b=>`<div class="kv"><span class="k">${esc(b.k)}</span><span style="flex:1;min-width:0">${esc(b.t.slice(0,40))}<br><small>${esc(b.w.slice(0,38))}</small></span><code>${esc(b.ref)}</code></div>`).join('')}</div>
 <div class="row"><button class="btn plain" data-a="close">Close</button></div>`)}
/* search */
function searchSheet(){openLayer(`<h2>Search</h2><input class="in" id="sq" type="search" placeholder="Activities, bookings, tickets, places" autocomplete="off" autocapitalize="none" aria-label="Search"><div id="sr" class="srl"></div><div class="row"><button class="btn plain" data-a="close">Close</button></div>`);setTimeout(()=>{const q=$('sq');if(q)q.focus()},120)}
function doSearch(v){const el=$('sr');if(!el)return;const q=v.trim().toLowerCase();if(q.length<2){el.innerHTML='<p class="route">Type at least 2 letters.</p>';return}
 const out=[];DAYS.forEach(d=>itemsFor(d.n).forEach(i=>{if(i.x.toLowerCase().includes(q)||i.t.includes(q))out.push(`<button class="drow" data-sg="d:${d.n}:${esc(i.id)}"><span>${esc(i.x.slice(0,90))}</span><small>${esc(dow(d))} ${i.t}</small></button>`)}));
 BOOK.forEach((b,ix)=>{if((b.t+' '+b.ref+' '+b.w+' '+b.pol).toLowerCase().includes(q))out.push(`<button class="drow" data-sg="b:${ix}"><span>${esc(b.t)}</span><small>${esc(b.k)} · ${esc(b.ref)}</small></button>`)});
 DOCS.forEach(d=>{if(d.title.toLowerCase().includes(q))out.push(`<button class="drow" data-sg="o:${esc(d.id)}"><span>${esc(d.title)}</span><small>Original</small></button>`)});
 el.innerHTML=out.length?out.slice(0,40).join(''):'<p class="route">Nothing found.</p>'}
function goSearch(v){const [k,a,b]=v.split(':');
 if(k==='d'){closeLayer();sel=+a;tab='today';render('saved');setTimeout(()=>{const li=document.querySelector('.tl li[data-id="'+(b||'').replace(/"/g,'')+'"]');if(li){li.scrollIntoView({block:'center'});li.classList.add('hit');setTimeout(()=>li.classList.remove('hit'),2200)}},120)}
 else if(k==='b'){closeLayer();tab='book';render('saved')}else if(k==='o'){closeLayer();docViewer(a)}}
/* booking reminders */

function comingUp(){try{const n=ist(),now=Math.floor((Date.now()+TZ())/60000),c=clock(),list=[];const y0=isoP(TC.iso[DAYS[0].n]),mo0=y0.mo;
 const absAt=(y,mo,d,t)=>Date.UTC(y,mo,d)/60000+mins(t);
 BOOK.forEach(b=>{const m=/(\d{1,2}) (?:to \d+ )?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.exec(b.w);if(!m)return;const mo=MON.indexOf(m[2]),yy=y0.y+(mo<mo0-6?1:0);const t=/(\d{1,2}:\d{2})/.exec(b.w),tm=t?t[1]:/check-in (\d{1,2}:\d{2})/.exec(b.w+' '+b.pol)?.[1]||'12:00';list.push({at:absAt(yy,mo,+m[1],tm),lb:(+m[1])+' '+MON[mo]+', '+tm,x:(b.k==='Stay'?'Check-in: ':b.k+': ')+b.t.slice(0,44)})});
 (XT.deads||[]).forEach(d=>{let p=typeof d[0]==='string'?isoP(d[0]):isoP(TC.iso[d[0]]);if(!p&&IS_AN)p={y:2026,mo:9,d:+d[0]};if(!p)return;list.push({at:absAt(p.y,p.mo,p.d,d[1]),lb:p.d+' '+MON[p.mo]+', '+d[1],x:d[2]})});
 const pre=c.before;const up=list.filter(x=>x.at>=now).sort((a,b)=>a.at-b.at).slice(0,4);if(!up.length)return'';
 return `<div class="card rem"><div class="eyebrow" style="margin-bottom:6px">Coming up</div>${up.map(x=>{const dl=x.at-now,t=dl<1440?(dl>=60?Math.floor(dl/60)+' h':dl+' min'):Math.floor(dl/1440)+' d';return `<div class="rowx"><div><b>${esc(x.x)}</b><br><small>${esc(x.lb)}</small></div>${t?`<span class="pill ${dl<1440?'rose':'sky'}">in ${t}</span>`:''}</div>`}).join('')}</div>`}catch(e){return''}}
/* spending by day */
function spendChart(ex,env,spent){try{if(!ex.length)return'';const by={},ord=s=>{const m=/(\d{1,2})\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?/.exec(s||'');return m?((m[2]?MON.indexOf(m[2]):0)*100+(+m[1])):9999};ex.forEach(e=>{const k=/\d/.test(e.d||'')?String(e.d).trim():'';by[k]=(by[k]||0)+e.a});const ks=Object.keys(by).sort((a,b)=>ord(a)-ord(b)),mx=Math.max(1,...Object.values(by)),c=clock();
 const left=env-spent,daysLeft=c.live?DAYS.length-1-dIdx(c.day):0;
 return `<div class="card" style="margin-top:12px"><div class="eyebrow" style="margin-bottom:8px">Spending by day</div>${ks.map(k=>`<div class="cat"><span>${k?esc(k):'Other'}</span><div class="tr"><i style="width:${100*by[k]/mx}%"></i></div><b>${inr(by[k])}</b></div>`).join('')}<p class="route" style="margin:8px 0 0">${left>=0?`Left to spend: ${inr(left)}${daysLeft?` (about ${inr(Math.round(left/daysLeft))} a day for the ${daysLeft} days left)`:''}`:`Over budget by ${inr(-left)}`}</p></div>`}catch(e){return''}}

/* ================= trip config: dates, places, themes (Andaman built in, other trips from their trip file) ================= */
const ED_KEY='mt_edit_'+TID;
function realAfter(){try{return ist().iso>TC.iso[DAYS[DAYS.length-1].n]}catch(e){return false}}
function roMode(){try{return !!(realAfter()&&lsGet(ED_KEY,'0')!=='1')}catch(e){return false}}
function hashStr(s){let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)}
const GEN_MIS=['Spot something you have never seen before and tell everyone','Count 10 things that are blue today','Be the photo captain: choose the best photo of the day','Find a leaf, a stone and a flower','Learn one new word from where we are','Wave hello to 3 new friends','Collect a small treasure for the memory box','Draw today in 3 quick pictures before bed','Find the tallest thing you can see','Make up a song about today','Spot an animal and give it a name','Try one new food and give it stars'];
const GEN_SIS=['Be mummy’s helper: carry her water bottle','Remind mummy to sit and rest','Pick a tiny treasure for the baby','Tell the baby about the best part of today','Hold mummy’s hand on the steps','Sing a soft song for the baby'];
const GEN_CARE=['Go at your own pace and sit down whenever you are tired.','Sip water often and keep a light snack in your bag.','Seat belt low under the belly on every drive.','Let others carry the bags today.'];
function buildTC(){
 const iso={};
 if(IS_AN){DAYS.forEach(d=>iso[d.n]='2026-10-'+String(d.n).padStart(2,'0'));
  TC={id:'andaman',title:'Imagicaa and the islands',range:'Oct 10 to 20, 2026',route:'Hyderabad → Mumbai → Imagicaa → Port Blair → Havelock → Neil → Port Blair → Hyderabad',
   pills:[['mint','2 adults + 1 child'],['butter','11 days'],['peach','6 hotels booked']],tz:330,tzId:'Asia/Kolkata',tzName:'IST',region:'Andaman',heroScene:'sunset',
   budget:37800,budgetNote:'Starts at my upper estimate for cabs and activities. Food is extra, so raise it if you like.',iso,
   sites:SITES,dplace:DPLACE,kday:KDAY,mday:MDAY,kmis:KMIS,msis:MSIS,mcare:MCARE,sea:n=>['hav','neil','pb'].includes(MGRP[n]||'pb'),ta:TA_PLACE,
   wx:WX_PLACES,wxReq:['mum','pb'],wxKey:wxKeyA,wxFall:n=>n<=11?'mum':'pb',tide:{mum:[19.07,72.88],pb:[11.62,92.73]},tideKey:n=>n<=11?'mum':'pb',tideFrom:'2026-10-09',tideTo:'2026-10-21',sunLoc:dayLoc,
   pharm:[['Hyderabad','Hyderabad'],['Mumbai','Mumbai'],['Port Blair','Port Blair'],['Havelock (Swaraj Dweep)','Havelock Island'],['Neil (Shaheed Dweep)','Neil Island']],tips:[],
   docGroups:['Flights','Ferries','Stays','Plan'],bookCats:['Flights','Ferries','Stays','Park'],currency:'INR'};
  return}
 const M=D.meta||{},PL=(M.places&&typeof M.places==='object')?M.places:{},pk=Object.keys(PL).filter(k=>PL[k]&&isFinite(+PL[k].la)&&isFinite(+PL[k].lo));
 const kk=Object.keys(KT),mk=Object.keys(MT),off=hashStr(TID);
 const sites={},dplace={},kday={},mday={},kmis={},msis={},mcare={},ta={};
 pk.forEach(k=>{const p=PL[k];sites[k]={n:String(p.n||k),la:+p.la,lo:+p.lo,r:+p.r>0?+p.r:25}});
 DAYS.forEach((d,i)=>{const p=isoP(d.date);if(!p)return;iso[d.n]=d.date;if(!d.dow)d.dow=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(Date.UTC(p.y,p.mo,p.d)).getUTCDay()];
  d.title=String(d.title||'Day '+(i+1));d.stay=String(d.stay||'');d.th=d.th||'sky';d.sc=d.sc||'pin';
  dplace[d.n]=(Array.isArray(d.places)?d.places:[]).filter(k=>sites[k]);
  kday[d.n]=KT[d.kid]?d.kid:kk[(i+off)%kk.length];mday[d.n]=MT[d.mom]?d.mom:mk[(i+off)%mk.length];
  kmis[d.n]=d.mission||GEN_MIS[(i+off)%GEN_MIS.length];msis[d.n]=d.sis||GEN_SIS[(i+off)%GEN_SIS.length];mcare[d.n]=Array.isArray(d.care)&&d.care.length?d.care:GEN_CARE.slice((i+off)%3,(i+off)%3+2);
  const last=dplace[d.n][dplace[d.n].length-1];ta[d.n]=last?sites[last].n:(M.region||'')});
 DAYS.splice(0,DAYS.length,...DAYS.filter(d=>iso[d.n]).sort((a,b)=>iso[a.n]<iso[b.n]?-1:iso[a.n]>iso[b.n]?1:a.n-b.n));
 if(!DAYS.length)throw new Error('trip has no dated days');
 const lastOf=n=>{const a=dplace[n]||[];return a[a.length-1]||pk[0]};
 const wx={};pk.forEach(k=>wx[k]=[+PL[k].la,+PL[k].lo]);
 const tide={};pk.filter(k=>PL[k].sea).forEach(k=>tide[k]=[+PL[k].la,+PL[k].lo]);
 const f=isoP(iso[DAYS[0].n]),l=isoP(iso[DAYS[DAYS.length-1].n]);
 const shift=(p,dd)=>new Date(Date.UTC(p.y,p.mo,p.d+dd)).toISOString().slice(0,10);
 const uniq=a=>[...new Set(a.filter(Boolean))];
 TC={id:TID,title:String(M.title||'My trip'),range:String(M.range||(f.d+' '+MON[f.mo]+' to '+l.d+' '+MON[l.mo]+', '+l.y)),route:String(M.route||pk.map(k=>sites[k].n).join(' → ')),
  pills:Array.isArray(M.pills)?M.pills:[['butter',DAYS.length+' days']],tz:Number.isFinite(+M.tz)?+M.tz:330,tzId:String(M.tzId||'Asia/Kolkata'),tzName:String(M.tzName||(M.tzId?'':'IST')),
  region:String(M.region||''),heroScene:M.heroScene||'sunset',budget:+M.budget>0?+M.budget:30000,budgetNote:String(M.budgetNote||'Set a budget for spending on the trip.'),iso,
  sites,dplace,kday,mday,kmis,msis,mcare,ta,sea:n=>(dplace[n]||[]).some(k=>PL[k]&&PL[k].sea),
  wx,wxReq:pk.length?[pk[0]]:[],wxKey:n=>lastOf(n),wxFall:()=>pk[0],tide,tideKey:n=>{const a=(dplace[n]||[]).filter(k=>tide[k]);return a.length?a[a.length-1]:null},tideFrom:shift(f,-1),tideTo:shift(l,1),
  sunLoc:n=>wx[lastOf(n)]||[17.385,78.487],pharm:Array.isArray(M.pharm)?M.pharm:pk.map(k=>[sites[k].n,sites[k].n]),tips:Array.isArray(M.tips)?M.tips.map(String):[],
  docGroups:uniq(DOCS.map(d=>d.grp)),bookCats:uniq(BOOK.map(b=>b.cat)),currency:String(M.currency||'INR'),kid:M.kid||''};
 if(D.extras&&typeof D.extras==='object'){const o=D.extras;try{XT=Object.assign(XT,{kid:o.kid||XT.kid,deads:Array.isArray(o.deads)?o.deads:[],hosp:Array.isArray(o.hosp)?o.hosp:[],places:Array.isArray(o.places)?o.places.map(([a,q])=>[new RegExp(a,'i'),q]):[]})}catch(e){}}
 if(M.design&&M.design.css&&/^[\w.-]+\.css$/.test(String(M.design.css))){try{lsSet('mt_css_'+TID,String(M.design.css));if(!document.getElementById('tripcss')&&!document.documentElement.dataset.planner){const l=document.createElement('link');l.id='tripcss';l.rel='stylesheet';l.href=String(M.design.css);document.head.appendChild(l)}}catch(e){}}
 if(M.design&&M.design.skin)document.documentElement.setAttribute('data-skin',String(M.design.skin).replace(/[^\w-]/g,''))}

/* ================= family (from My Trips): child name, shared ID documents ================= */
let FAM={people:[]},FAMPH={};
async function loadFam(){try{const s=await idbRead('mytrips','kv','fam');if(typeof s==='string'){const o=await unseal(s);if(o&&Array.isArray(o.people))FAM=o}
  const kids=FAM.people.filter(p=>p&&p.role==='child'&&p.name);if(!IS_AN&&kids.length&&TC&&!TC.kid)TC.kid=kids[0].name;
  if(!IS_AN){FAMPH=await idbRead('mytrips','ph',null,'vault-')||{};if(tab==='book')softRender()}}catch(e){}}
function famDocs(){try{if(IS_AN)return'';const ids=Object.keys(FAMPH).filter(k=>typeof FAMPH[k]==='string').sort();
 return `<div class="card" style="margin:0 0 12px"><div class="eyebrow" style="margin-bottom:8px">Family documents</div>${ids.length?ids.map(i=>`<button class="drow" data-a="fdoc" data-id="${esc(i)}"><span>${esc(udName(FAMPH[i]))}</span><small>${udIsPdf(FAMPH[i])?'PDF':'Photo'}</small></button>`).join(''):'<p class="route" style="margin:0">IDs, passports and insurance you add once in My Trips, under Family, show up here on every trip.</p>'}</div>`}catch(e){return''}}
async function famViewer(id){const u=FAMPH[id];if(!u)return;cleanupDoc();
 $('layer').innerHTML=`<div class="viewer"><header><button class="btn ghost" data-a="closedoc" style="min-height:40px">Close</button><b>${esc(udName(u))}</b><span style="min-width:60px"></span></header><div class="pg"><div class="vc" id="vc"><div class="hint">Opening…</div></div><div class="hint">From your family documents in My Trips. Opens with no signal.</div></div></div>`;
 try{const vc=$('vc');vc.innerHTML='';
  if(udIsPdf(u)&&(window.pdfjsLib||(await window.needScript("pdf.min.js")&&window.pdfjsLib))){const b64=u.slice(u.indexOf(',')+1),bin=atob(b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
   pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:bytes}).promise;const dpr=Math.min(window.devicePixelRatio||2,3);
   for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i);const base=pg.getViewport({scale:1});const cssW=Math.min(window.innerWidth-20,900);const scale=Math.min(3.2,(cssW*dpr*1.6)/base.width);const vp=pg.getViewport({scale});
    const cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);vc.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}}
  else{const im=new Image();im.alt=udName(u);im.style.cssText='width:100%;border-radius:8px';im.src=u;vc.appendChild(im)}
  vc.dataset.ready='1'}catch(e){const vc=$('vc');if(vc){vc.dataset.ready='1';vc.innerHTML='<div class="card empty">Could not open this file.</div>'}}}

/* ================= Kit: packing lists copied in from My Trips ================= */
function kitLists(){try{if(IS_AN)return'';const L=Array.isArray(ST.syn.meta.lists)?ST.syn.meta.lists:[],st=ST.syn.chk;let h='';
 L.forEach((l,li)=>{if(!l||!Array.isArray(l.items))return;const lid=String(l.id||li).replace(/[^\w-]/g,'');const n=l.items.filter((_,i)=>st['k'+lid+'-'+i]).length;
  h+=`<section class="card kitl" style="margin-bottom:12px"><div class="sec" style="margin:0 0 6px"><h2>${esc(l.name||'List')}</h2><span class="prog">${n}/${l.items.length}</span></div><div class="ls">${l.items.map((t,i)=>`<label><input type="checkbox" data-c="k${lid}-${i}" ${st['k'+lid+'-'+i]?'checked':''}${RO?' disabled':''}><span>${esc(t)}</span></label>`).join('')}</div>${RO?'':`<button class="btn plain" data-a="kitrm" data-i="${li}" style="margin-top:6px">Remove this list</button>`}</section>`});
 if(!RO)h+=`<button class="btn ghost" data-a="kitadd" style="width:100%;margin:0 0 12px">+ Add a packing list from your Kit</button>`;return h}catch(e){return''}}
async function kitSheet(){let T=[];try{const s=await idbRead('mytrips','kv','kit');if(typeof s==='string'){const o=await unseal(s);if(o&&Array.isArray(o.templates))T=o.templates}}catch(e){}
 const have=new Set((ST.syn.meta.lists||[]).map(l=>l.src));
 openLayer(`<h2>Add a packing list</h2><p class="route" style="margin:0">Lists come from the Kit in Kiki Adventures. The copy here is shared with your partner, and ticks are kept for this trip only.</p>${T.length?T.map(t=>`<button class="drow" data-a="kitgo" data-id="${esc(t.id)}"${have.has(t.id)?' disabled':''}><span>${esc(t.name)}</span><small>${(t.items||[]).length} items${have.has(t.id)?' · added':''}</small></button>`).join(''):'<p class="route">Your Kit is empty. Open My Trips, then Kit, to make lists.</p>'}<div class="row"><button class="btn plain" data-a="close">Close</button></div>`);
 kitSheet.T=T}
function kitAdd(id){const t=(kitSheet.T||[]).find(x=>x.id===id);if(!t)return;const L=(Array.isArray(ST.syn.meta.lists)?ST.syn.meta.lists:[]).slice();
 L.push({id:'l'+Date.now().toString(36),src:t.id,name:String(t.name||'List').slice(0,60),items:(t.items||[]).map(x=>String(x).slice(0,120)).slice(0,80)});
 ST.syn.meta.lists=L;queueSet('meta/lists',{l:L,at:Date.now()});closeLayer();render('keep');toast('List added')}
function kitRemove(i){const L=(Array.isArray(ST.syn.meta.lists)?ST.syn.meta.lists:[]).slice();if(!L[i])return;L.splice(i,1);ST.syn.meta.lists=L;queueSet('meta/lists',{l:L,at:Date.now()});render('keep');toast('List removed')}

/* ================= Money extras for new trips: who paid, other currencies ================= */
const CURS=[['INR','₹'],['USD','$'],['EUR','€'],['GBP','£'],['AED','AED '],['SGD','S$'],['THB','฿'],['MYR','RM '],['LKR','Rs '],['NPR','NPR '],['JPY','¥'],['AUD','A$']];
const curSym=c=>(CURS.find(x=>x[0]===c)||['','₹'])[1];
const curSel=()=>lsGet('mt_cur',TC.currency||'INR');
function curRates(){try{return JSON.parse(lsGet('mt_rates','null'))||null}catch(e){return null}}
function curRate(c){if(c==='INR')return 1;const R=curRates();const v=R&&R.r&&R.r[c];return typeof v==='number'&&v>0?v:0}
async function curFetch(){try{if(!navigator.onLine)return;const R=curRates();if(R&&Date.now()-R.t<12*3600e3)return;const ac=new AbortController(),to=setTimeout(()=>ac.abort(),8000);
 const r=await fetch('https://api.frankfurter.app/latest?from=INR',{signal:ac.signal,cache:'no-store'});clearTimeout(to);if(!r.ok)return;const j=await r.json();if(!j||!j.rates)return;
 const o={t:Date.now(),r:{}};for(const k in j.rates){const v=+j.rates[k];if(v>0)o.r[k]=Math.round(10000/v)/10000}lsSet('mt_rates',JSON.stringify(o))}catch(e){}}
function payers(){const a=(FAM.people||[]).filter(p=>p&&p.role!=='child'&&p.role!=='baby'&&p.name).map(p=>p.name);return a.length>=2?a.slice(0,6):['Me','Partner']}
function exExtra(){const cs=curSel(),R=curRates();curFetch();
 return `<select class="in" id="excur" aria-label="Currency">${CURS.map(([c])=>`<option${c===cs?' selected':''}${c!=='INR'&&!curRate(c)?' disabled':''}>${c}</option>`).join('')}</select><select class="in" id="expb" aria-label="Paid by">${payers().map(p=>`<option>${esc(p)}</option>`).join('')}</select>${R?'':'<p class="route full" style="margin:0">Other currencies appear once the app has been online.</p>'}`}
function whoPaid(ex){try{const by={};ex.forEach(e=>{if(e.pb)by[e.pb]=(by[e.pb]||0)+e.a});const ks=Object.keys(by);if(ks.length<1)return'';
 const tot=ks.reduce((a,k)=>a+by[k],0),fair=tot/Math.max(ks.length,1);let tips='';
 if(ks.length>=2){const deb=ks.filter(k=>by[k]<fair-1).map(k=>[k,fair-by[k]]),cre=ks.filter(k=>by[k]>fair+1).map(k=>[k,by[k]-fair]);const out=[];
  let i=0,j=0;while(i<deb.length&&j<cre.length){const v=Math.min(deb[i][1],cre[j][1]);out.push(`${esc(deb[i][0])} gives ${esc(cre[j][0])} ${inr(v)}`);deb[i][1]-=v;cre[j][1]-=v;if(deb[i][1]<1)i++;if(cre[j][1]<1)j++}
  tips=out.length?`<p class="route" style="margin:8px 0 0"><b>To split evenly:</b> ${out.join(' · ')}</p>`:'<p class="route" style="margin:8px 0 0">All square.</p>'}
 return `<div class="card" style="margin-top:12px"><div class="eyebrow" style="margin-bottom:8px">Who paid</div>${ks.map(k=>`<div class="cat"><span>${esc(k)}</span><div class="tr"><i style="width:${100*by[k]/Math.max(1,...Object.values(by))}%"></i></div><b>${inr(by[k])}</b></div>`).join('')}${tips}</div>`}catch(e){return''}}

/* ================= Memories: completed trips ================= */
function doneSet(){const dn=new Set(ST.done);for(const kk in ST.syn.chk)if(kk.startsWith('a_')){const id0=kk.slice(2);ST.syn.chk[kk]?dn.add(id0):dn.delete(id0)}return dn}
function memPhotos(){const out=[];DAYS.forEach(d=>{const cv=getPh('cover-'+d.n);if(cv)out.push({id:'cover-'+d.n,n:d.n,cap:d.title,src:cv});
 itemsFor(d.n).forEach(it=>{const p=getPh(it.id);if(p)out.push({id:it.id,n:d.n,cap:it.t+' · '+it.x,src:p})})});return out}
function viewMem(){const P=memPhotos(),dn=doneSet();let tot=0,don=0;DAYS.forEach(d=>{const its=itemsFor(d.n);tot+=its.length;don+=its.filter(i=>dn.has(i.id)).length});
 const paid=BOOK.reduce((a,b)=>a+(+b.amt||0),0),spent=expList().reduce((a,b)=>a+b.a,0),fl=flightsAll().length,fe=ferriesAll().length,pl=Object.keys(TC.sites).length;
 const col=P.slice(0,5);const art=col.length?`<div class="mcol n${col.length}">${col.map(p=>`<img src="${pic(p.src,1000)}" alt="" data-mph="${esc(p.id)}" data-cap="${esc(p.cap.slice(0,80))}">`).join('')}</div>`:`<div class="art">${SC[TC.heroScene]||SC.sunset||''}</div>`;
 let h=`${back()}<div class="top"><div><div class="eyebrow">${esc(TC.range)}</div><h1>${esc(TC.title)}</h1></div><span class="pill mint">Completed</span></div>${stat()}
 <div class="memhero">${art}</div>
 <div class="mstats">${[[DAYS.length,'days'],[P.length,'photos'],[don+'/'+tot,'done'],[pl,'places'],[fl,'flights'],[fe,'ferries']].map(([v,l])=>`<div><b>${esc(String(v))}</b><small>${l}</small></div>`).join('')}</div>
 <div class="mbtns">${P.length?'<button class="btn" data-a="play">▶ Play memories</button>':''}<button class="btn ghost" data-a="book1">Trip book</button>${RO?'<button class="btn plain" data-a="memedit">Edit trip</button>':''}</div>`;
 if(TC.kmis&&DAYS.some(d=>TC.kmis[d.n]))h+=`<section class="card mlog"><div class="eyebrow" style="margin-bottom:6px">${esc(KN0())}’s adventure log</div>${DAYS.map(d=>{const its=itemsFor(d.n),k=its.filter(i=>dn.has(i.id)).length,st=its.length?Math.round(5*k/its.length):0;return `<div class="rowx"><div><small>${esc(dow(d))}</small><br>${esc(TC.kmis[d.n]||'')}</div><span class="mst" aria-label="${st} of 5 stars">${'★'.repeat(st)}${'☆'.repeat(5-st)}</span></div>`}).join('')}</section>`;
 DAYS.forEach(d=>{const ph=P.filter(p=>p.n===d.n);h+=`<section class="mday"><div class="mdh"><div><small>${esc(dow(d))}</small><b>${esc(d.title)}</b></div><button class="btn plain" data-go="${d.n}">Open day</button></div>
  ${ph.length?`<div class="mstrip">${ph.map(p=>`<figure data-mph="${esc(p.id)}" data-cap="${esc(p.cap.slice(0,80))}"><img src="${pic(p.src,520)}" alt="" loading="lazy"><figcaption>${esc(p.cap.slice(0,70))}</figcaption></figure>`).join('')}</div>`:`<p class="route" style="margin:4px 0 0">No photos this day.</p>`}</section>`});
 h+=`<div class="card" style="margin-top:14px;display:flex;justify-content:space-between;gap:8px"><b>Spent on the trip</b><span class="amt">${inr(paid+spent)}</span></div><p class="route" style="text-align:center;margin:16px 0 4px">${RO?'Read-only memories. Turn on Edit in Settings to change anything.':'Editing is on for this completed trip.'}</p>`;
 $('pane').innerHTML=h;status()}
let SHOW=null;
function memShow(start){const P=memPhotos();if(!P.length)return;closeShow();SHOW={i:Math.max(0,Math.min(start||0,P.length-1)),P,t:0,pause:false};
 $('layer').innerHTML=`<div class="mshow" id="mshow" role="dialog" aria-label="Memories slideshow"><div class="mbars">${P.map((_,i)=>`<i><b id="mb${i}"></b></i>`).join('')}</div><img id="msimg" alt=""><div class="mcap" id="mscap"></div><div class="mtap l" data-ms="-1"></div><div class="mtap r" data-ms="1"></div><button class="mx" data-ms="x" aria-label="Close">✕</button><button class="mp" data-ms="p" aria-label="Pause">❚❚</button></div>`;
 try{if(sndOn()){const k=TC.kday[P[0].n];if(k)kSnd(k,true)}}catch(e){}
 showGo(SHOW.i)}
function showGo(i){if(!SHOW)return;const P=SHOW.P;if(i<0)i=0;if(i>=P.length){closeShow();return}SHOW.i=i;const p=P[i],im=$('msimg');if(!im)return;
 im.classList.remove('kb1','kb2');void im.offsetWidth;im.src=pic(p.src,1600).split('"')[0]===BLANK?p.src:pic(p.src,1600).split('"')[0];im.classList.add(i%2?'kb2':'kb1');hiPh(p.id).then(h=>{if(!h)return;const pre=new Image();pre.src=h;(pre.decode?pre.decode():Promise.resolve()).then(()=>{if(SHOW.i===i&&$('msimg')===im)im.src=h}).catch(()=>{})});
 const d=dayOf(p.n);$('mscap').innerHTML=`<small>${esc(d?dow(d):'')}</small>${esc(p.cap)}`;
 P.forEach((_,j)=>{const b=$('mb'+j);if(b){b.style.transition='none';b.style.width=j<i?'100%':'0%'}});
 const b=$('mb'+i);if(b){void b.offsetWidth;b.style.transition=SHOW.pause?'none':'width 4.6s linear';b.style.width=SHOW.pause?'0%':'100%'}
 clearTimeout(SHOW.t);if(!SHOW.pause)SHOW.t=setTimeout(()=>showGo(SHOW.i+1),4600)}
function closeShow(){if(SHOW){clearTimeout(SHOW.t);SHOW=null}const m=$('mshow');if(m)$('layer').innerHTML=''}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-ms]');if(!t||!SHOW)return;e.stopPropagation();const v=t.dataset.ms;
 if(v==='x')closeShow();else if(v==='p'){SHOW.pause=!SHOW.pause;t.textContent=SHOW.pause?'▶':'❚❚';showGo(SHOW.i)}else showGo(SHOW.i+(+v))},true);
document.addEventListener('keydown',e=>{if(!SHOW)return;if(e.key==='Escape')closeShow();else if(e.key==='ArrowRight')showGo(SHOW.i+1);else if(e.key==='ArrowLeft')showGo(SHOW.i-1)});
function tripBook(){const dn=doneSet();let h=`<div class="tbook" id="tbook"><div class="tbbar"><button class="btn" data-a="prt">Print or save as PDF</button><button class="btn plain" data-a="closedoc">Close</button></div>
 <article class="tbin"><header class="tbcov"><small>${esc(TC.range)}</small><h1>${esc(TC.title)}</h1><p>${esc(TC.route)}</p></header>`;
 DAYS.forEach(d=>{const its=itemsFor(d.n),cv=getPh('cover-'+d.n),ph=its.filter(i=>getPh(i.id));
  h+=`<section class="tbday"><h2><small>${esc(dow(d))}</small>${esc(d.title)}</h2>${cv?`<img class="tbcv" src="${pic(cv,1200)}" alt="">`:''}<ol>${its.map(i=>`<li class="${dn.has(i.id)?'ok':''}"><b>${esc(i.t)}</b> ${esc(i.x)}</li>`).join('')}</ol>${ph.length?`<div class="tbph">${ph.slice(0,6).map(i=>`<figure><img src="${pic(getPh(i.id),600)}" alt=""><figcaption>${esc(i.t+' · '+i.x.slice(0,60))}</figcaption></figure>`).join('')}</div>`:''}${d.note?`<p class="tbn">${esc(d.note)}</p>`:''}</section>`});
 h+=`<footer class="tbft">Made with My Trips</footer></article></div>`;cleanupDoc();$('layer').innerHTML=h}

/* ================= events ================= */
document.addEventListener('click',e=>{
 try{
 const ta=e.target.closest('a[data-ta]');if(ta&&!navigator.onLine){e.preventDefault();toast('You are offline. Open this when you have signal.');return}
 const cvr=e.target.closest&&e.target.closest('.cover .art img');if(cvr&&getPh('cover-'+sel)){photoView('cover-'+sel,(dayOf(sel)||{}).title||'Day');return}
 const mph=e.target.closest&&e.target.closest('[data-mph]');if(mph){photoView(mph.dataset.mph,'',mph.dataset.cap||'Photo');return}
 const z=e.target.closest('[data-z]');if(z&&!e.target.closest('button')){z.classList.toggle('z');return}
 if(e.target.id==='ovl'){if(!$('layer').querySelector('[data-conf]'))closeLayer();return}
 const b=e.target.closest('button,input,a');if(!b)return;const a=b.dataset.a;
 if(b.tagName==='A')return;
 if(modern&&!realAfter()){
 if(a==='play3')return launchGame()
 if(a==='town')return locationSheet()
 if(a==='reservation')return bookingSheet(+b.dataset.index)
 }
 if(RO&&(b.dataset.k||b.dataset.edit||b.dataset.del||(b.dataset.c&&b.type==='checkbox')||['add','save','del','reset','undo','choose','rmph','addud','udren','udrenamego','udel','phchange','pvon','kitadd','kitgo','kitrm'].includes(a))){e.preventDefault();toast('This trip is saved as memories. Turn on Edit in Settings to change it.');return}
 if(b.dataset.ph&&RO){if(getPh(b.dataset.ph))photoView(b.dataset.ph,'',b.dataset.q||'Photo');return}
 if(b.dataset.t){if(modern&&tab===b.dataset.t)return;if(modern)Studio.navigate(b.dataset.t);tab=b.dataset.t;if(!modern)enter();render('saved');return}
 if(b.dataset.d){goDay(+b.dataset.d);return}
 if(b.dataset.pal){setPal(b.dataset.pal);return}
 if(b.dataset.sg){goSearch(b.dataset.sg);return}
 if(b.dataset.fs){setFs(b.dataset.fs);return}
 if(b.dataset.go){sel=+b.dataset.go;tab='today';render('saved');return}
 if(b.dataset.k){const k=b.dataset.k;const nv=!b.closest('li').classList.contains('done');const ck='a_'+k.replace(/[^\w-]/g,'_');ST.done=ST.done.filter(x=>x!==k);ST.syn.chk[ck]=nv;queueSet('checks/'+ck,{v:nv,at:Date.now()});save();b.closest('li').classList.toggle('done',nv);return}
 if(b.dataset.cp){const v=b.dataset.cp;const ok=()=>toast('Copied '+v);try{navigator.clipboard.writeText(v).then(ok,()=>toast(v))}catch(x){toast(v)}return}
 if(b.dataset.del){const id=b.dataset.del;delete ST.syn.exp[id];queueDel('expenses/'+id);viewMoney();return}
 if(b.dataset.ud){udViewer(b.dataset.ud);return}
 if(b.dataset.doc){docViewer(b.dataset.doc);return}
 if(b.dataset.ph){if(b.classList.contains('th')&&getPh(b.dataset.ph))photoView(b.dataset.ph,b.dataset.q||'Andaman');else photoSheet(b.dataset.ph,b.dataset.q||'Andaman');return}
 if(b.dataset.edit){itemSheet(b.dataset.edit);return}
 if(b.dataset.c){const v=b.checked,id=b.dataset.c;ST.syn.chk[id]=v;queueSet('checks/'+id,{v,at:Date.now()});const sec=b.closest('section');const all=sec.querySelectorAll('input');sec.querySelector('.prog').textContent=[...all].filter(i=>i.checked).length+'/'+all.length;return}
 if(a==='add')itemSheet(null);
 else if(a==='save')saveSheet(b.dataset.id||null);
 else if(a==='close')closeLayer();
 else if(a==='wxrefresh'){if(!navigator.onLine){toast('You are offline. Showing the last saved forecast.');return}toast('Refreshing weather and tides…');Promise.all([wxFetch(true),tdFetch(true)]).then(r=>{toast(r[0]||r[1]?'Weather and tides updated':'Could not refresh. Showing the last saved data.');try{paintInfo()}catch(e){}})}
 else if(a==='closedoc'){cleanupDoc();$('layer').innerHTML=''}
 else if(a==='udren'){cleanupDoc();$('layer').innerHTML='';renameSheet(b.dataset.id)}
 else if(a==='udrenamego'){renameUdGo(b.dataset.id)}
 else if(a==='phchange'){cleanupDoc();$('layer').innerHTML='';photoSheet(b.dataset.id,b.dataset.q||'Andaman')}
 else if(a==='shareoriginal')shareOriginal(b.dataset.id);
 else if(a==='del')delItem(b.dataset.id);
 else if(a==='undo')restoreItem();
 else if(a==='reset'){const id=b.dataset.id,bi=dayOf(sel).items.find(x=>x.id===id);if(bi)queueItem(id,{d:sel,t:bi.t,x:bi.x,own:false,del:false});closeLayer();render('keep');toast('Back to the original')}
 else if(a==='choose')pickPhoto(b.dataset.id);
 else if(a==='rmph')rmPhoto(b.dataset.id);
 else if(a==='mine')resolve(true);
 else if(a==='theirs')resolve(false);
 else if(a==='conf')showConflict();
 else if(a==='settings')settingsSheet();
 else if(a==='sos')sosSheet();
 else if(a==='search')searchSheet();
 else if(a==='fitreset'){try{localStorage.removeItem('an_fit');localStorage.removeItem('an_lift')}catch(e){}document.documentElement.style.removeProperty('--lift');if(window.fitApp)window.fitApp();const f=fitVal();const rf=$('r-fit'),rl=$('r-lift');if(rf){rf.value=f;rf.style.setProperty('--p',(100*f/70)+'%');$('v-fit').textContent=f}if(rl){rl.value=0;rl.style.setProperty('--p','0%');$('v-lift').textContent='0'}toast('Bottom bar reset')}
 else if(a==='guide')guideSheet();
 else if(a==='addud')pickUserDoc();
 else if(a==='udel')udDelete(b.dataset.id,b);
 else if(a==='checkin')checkinSheet();
 else if(a==='pack')packSheet();
 else if(a==='kidsw')setMode('kid',b.checked)
 else if(a==='momsw')setMode('mom',b.checked)
 else if(a==='ksnd'){lsSet('an_ksnd',b.checked?'1':'0');refreshFx();if(b.checked){const I=themeInfo(),k=I.attr||I.pk;if(k)kSnd(k,false)}}
 else if(a==='locsw'){lsSet('an_locon',b.checked?'1':'0');LOC.dis=0;if(b.checked){LOC.d=null;locFix()}render('keep')}
 else if(a==='kfx'){lsSet('an_kfx',b.checked?'1':'0');refreshFx()}
 else if(a==='kplay'){const I=themeInfo();kSnd(I.attr||I.pk||kidKey(),true,true)}
 else if(a==='momguide')momSheet()
 else if(a==='kburst'){const r=b.getBoundingClientRect();kBurst(r.left+r.width/2,r.top+r.height/2);kSnd(themeInfo().attr||'magic',false)}
 else if(a==='fit'){const v=b.dataset.v;try{localStorage.setItem('an_fit',v)}catch(e){}if(window.fitApp)window.fitApp();document.querySelectorAll('[data-a="fit"]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===v)))}
 else if(a==='kid'){lsSet('an_kiana',kidOn()?'0':'1');b.textContent='Kiana mode: '+(kidOn()?'ON':'OFF');render('keep')}
 else if(a==='savecfg'){const p=$('s-p').value.trim(),k=$('s-k').value.trim();if(p&&k){ST.cfg={projectId:p,apiKey:k};save();SYNC.denied=false;checkConn()}}
 else if(a==='check')checkConn();
 else if(a==='reload'&&window.MTUpdate)MTUpdate.check(true);
 else if(a==='reload'){(async()=>{try{if(navigator.onLine===false){toast('You are offline. The app keeps working from this phone.');return}
 const c=await caches.open(CACHE);const L=['studio.css','studio.js','./','index.html','trip.html','home.js','home.css','prefs.js','ui.css','fonts/dmsans-400.woff2','fonts/dmsans-500.woff2','fonts/dmsans-600.woff2','fonts/dmsans-700.woff2','fonts/poppins-400.woff2','fonts/poppins-500.woff2','fonts/poppins-600.woff2','fonts/poppins-700.woff2','app.css','app.js','payload.js','scenes.js','config.js','manifest.webmanifest','pdf.min.js','pdf.worker.min.js','trips.json'];try{const tr=await fetch('trips.json',{cache:'reload'});if(tr.ok)(await tr.json()).forEach(x=>{if(x&&x.file)L.push(x.file);if(x&&x.css)L.push(x.css)})}catch(x){}
 try{const r=await fetch('docs.json',{cache:'reload'});if(r.ok)(await r.json()).forEach(u=>L.push(u))}catch(x){}
 const first=await fetch('trip.html',{cache:'reload'});if(!first||!first.ok){toast('Could not reach the server. Nothing was changed.');return}
 await c.put('trip.html',first.clone());let bad=0;
 await Promise.all(L.map(async u=>{try{const r=await fetch(u,{cache:'reload'});if(r&&r.ok)await c.put(u,r);else bad++}catch(x){bad++}}));
 try{const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)await r.update()}catch(x){}
 toast(bad?'Updated most files. Reloading…':'Updated. Reloading…');setTimeout(()=>location.reload(),600)}catch(x){toast('Could not update. Nothing was changed.')}})()}
 else if(a==='lock'){(async()=>{await IDB.del('kv','key');await idbWrite('mytrips','kv','key',undefined);await idbWrite('an-trip','kv','key',undefined);location.replace('index.html')})()}
 else if(a==='hint'){ST.ui.nohint=true;save();render('keep')}
 else if(a==='pvon'){ST.ui.pv={day:sel||DAYS[0].n,m:480};save();render('saved')}
 else if(a==='editdone'){lsSet(ED_KEY,'0');tab='mem';render('saved');toast('Back to read-only memories')}
 else if(a==='editsw'){lsSet(ED_KEY,b.checked?'1':'0');closeLayer();render('saved');toast(b.checked?'Editing is on for this trip':'Back to read-only memories')}
 else if(a==='memedit'){openLayer(`<h2>Edit this trip?</h2><p class="route" style="margin:0">Editing lets you change photos, notes and ticks. Changes are shared with your partner. You can switch back to read-only memories in Settings.</p><div class="row"><button class="btn" data-a="memeditgo">Turn on editing</button><button class="btn plain" data-a="close">Cancel</button></div>`)}
 else if(a==='memeditgo'){lsSet(ED_KEY,'1');closeLayer();tab='today';render('saved');toast('Editing is on for this trip')}
 else if(a==='play')memShow(0);
 else if(a==='book1')tripBook();
 else if(a==='prt'){try{window.print()}catch(x){toast('Use the Share button, then Print, to save it as a PDF.')}}
 else if(a==='kitadd')kitSheet();
 else if(a==='kitgo')kitAdd(b.dataset.id);
 else if(a==='kitrm')kitRemove(+b.dataset.i);
 else if(a==='fdoc')famViewer(b.dataset.id);
 else if(a==='pvoff'){delete ST.ui.pv;sel=null;save();render('saved')}
 }catch(err){fixed(err);try{render('keep')}catch(x){}}});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='exf'||RO)return;
 let a=parseFloat($('exa').value);if(!(a>0)){try{$('exa').focus({preventScroll:false})}catch(x){}toast('Enter an amount first');return}const n=ist();const id='e'+Date.now().toString(36)+Math.random().toString(36).slice(2,4);
 const doc={a,c:$('exc').value,n:$('exn').value.trim().slice(0,120),d:n.d+' '+MON[n.mo],by:DEV(),at:Date.now()};
 if(!IS_AN){const cur=($('excur')&&$('excur').value)||'INR',pb=$('expb')&&$('expb').value;if(cur!=='INR'){const r=curRate(cur);if(!(r>0)){toast('No exchange rate for '+cur+' yet. Connect once to fetch it.');return}doc.fa=Math.round(a*100)/100;doc.cur=cur;doc.a=Math.round(a*r)}if(pb)doc.pb=pb.slice(0,40);try{lsSet('mt_cur',cur)}catch(x){}}
 ST.syn.exp[id]=doc;queueSet('expenses/'+id,doc);viewMoney();toast('Added')});
document.addEventListener('input',e=>{try{const t=e.target;if(t.dataset&&t.dataset.cl){let o={};try{o=JSON.parse(localStorage.getItem(LK('cl')+t.dataset.cl)||'{}')}catch(x){}o[t.dataset.i]=t.checked?1:0;lsSet(LK('cl')+t.dataset.cl,JSON.stringify(o));window.haptic&&window.haptic();return}if(t.dataset&&t.dataset.pk){let o={};try{o=JSON.parse(localStorage.getItem(LK('pk')+t.dataset.pk)||'{}')}catch(x){}o[t.dataset.i]=t.checked?1:0;lsSet(LK('pk')+t.dataset.pk,JSON.stringify(o));window.haptic&&window.haptic();return}if(t.id==='r-fit'||t.id==='r-lift'){const fit=t.id==='r-fit',v=t.value;lsSet(fit?'an_fit':'an_lift',v);$(fit?'v-fit':'v-lift').textContent=v;t.style.setProperty('--p',(100*v/t.max)+'%');if(fit){if(window.fitApp)window.fitApp()}else document.documentElement.style.setProperty('--lift',v+'px');haptic()}if(e.target.id==='sq')doSearch(e.target.value);if(e.target.id==='med')lsSet('an_med',e.target.value)}catch(x){}});
document.addEventListener('change',e=>{
 if(e.target.id==='pvd'||e.target.id==='pvt'){const day=+$('pvd').value;const v=normT($('pvt').value)||'08:00';ST.ui.pv={day,m:mins(v)};sel=day;save();render('saved')}
 if(e.target.id==='env'&&!RO){const v=Math.max(0,+e.target.value||0);ST.syn.meta.budget=v;queueSet('meta/budget',{v,at:Date.now()});viewMoney()}});
window.addEventListener('error',e=>{if(errs<6&&ST&&D&&TC){errs++;fixed(e.error||e);softRender()}});
window.addEventListener('unhandledrejection',e=>{fixed(e.reason)});
setInterval(()=>{if(TC&&tab==='today'&&$('nowc'))paintNow()},30000);
setInterval(()=>{try{if(!TC||document.hidden)return;if(tab==='today')paintInfo();wxFetch();tdFetch()}catch(e){}},60000);

/* ================= boot ================= */
function showMsg(t,b){$('nav').innerHTML='';$('pane').innerHTML=`<div class="lock"><div class="card"><h1>${esc(t)}</h1><p class="route" style="margin:0">${esc(b)}</p><a class="btn" href="index.html" style="margin-top:12px;display:block;text-align:center">Back to My Trips</a></div></div>`}
async function getKey(){let k=await idbRead('mytrips','kv','key');if(typeof k!=='string')k=await idbRead('an-trip','kv','key');return typeof k==='string'?k:null}
async function boot(){
 await IDB.open();
 const k=await getKey();
 if(!k){location.replace('index.html');return}
 try{await setKey(unb64(k))}catch(e){location.replace('index.html');return}
 try{await loadPayload()}catch(e){showMsg('This trip could not open','The trip file is missing or was made with a different passphrase. Go back and open it again from Kiki Adventures.');return}
 try{const saved=await IDB.get('kv','state');ST=saved||blank()}catch(e){ST=blank()}
 heal();
 try{const a1=await IDB.range('ph',null,'hi-'),a2=await IDB.range('ph','hi-\uffff',null);for(const all of [a1,a2])for(const k2 in all)if(typeof all[k2]==='string'&&!k2.startsWith('hi-'))phMem[k2]=all[k2]}catch(e){}
 await thWarm();
 if('serviceWorker'in navigator&&location.protocol.startsWith('http')){navigator.serviceWorker.register('sw.js').catch(()=>{})}
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
 try{lsSet('mt_last',TID)}catch(e){}
 start()}
function start(){
 initTravel();locLoad();wxLoad();tdLoad();buildCombos();loadFam();
 // restore where the user was; on a new live trip day jump to today
 const c=clock();tab=ST.ui.tab||'today';sel=ST.ui.sel&&dayOf(ST.ui.sel)?ST.ui.sel:c.day;
 RO=roMode();if(RO&&!QS.get('d'))tab='mem';if(QS.get('d')&&dayOf(+QS.get('d'))){sel=+QS.get('d');tab='today'}
 if(c.live&&ST.ui.day&&ST.ui.day!==TC.iso[c.day]&&!ST.ui.pv){sel=c.day;tab='today'}
 try{const seen=+lsGet(LK('seen'),'0');if(c.live&&!ST.ui.pv&&(!seen||Date.now()-seen>20*60e3)){sel=c.day;tab='today'}}catch(e){}
 if(modern)Studio.bindTabs('today',()=>tab,v=>{tab=v;render('saved')})
 render('saved');loadExtras();locFix();setTimeout(sharpen,4000);
 if(modern&&QS.get("kids")==="1"){const u=new URL(location.href);u.searchParams.delete("kids");history.replaceState(history.state,"",u);launchGame()}
 if(ST.cf.length)showConflict();
 poll(true);flush()}
(function(){let x0=0,y0=0,t0=0,ok=false,pull=0;const P=()=>document.getElementById('pane');
document.addEventListener('touchstart',e=>{const p=P();ok=!!p&&p.contains(e.target)&&!e.target.closest('#atlas,.film,.chips,input,textarea,.viewer,.ov')&&e.touches.length===1;if(!ok)return;x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now();pull=p.scrollTop<=0},{passive:true});
document.addEventListener('touchend',e=>{if(!ok)return;ok=false;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;if(Date.now()-t0>700)return;
if(pull&&dy>90&&Math.abs(dx)<50&&TC){toast('Syncing…');try{flush();poll(true)}catch(_){}return}
if(x0<28&&dx>80&&Math.abs(dy)<70){if(!modern||!Studio.returnTab())goHome();return}
if(x0>=28&&Math.abs(dx)>70&&Math.abs(dy)<45&&tab==='today'&&TC){const i=DAYS.findIndex(d=>d.n===sel),j=i+(dx<0?1:-1);if(DAYS[j])goDay(DAYS[j].n)}},{passive:true})})();
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[data-home]');if(a){e.preventDefault();goHome()}},true);
(function(){let y0=0,on=false,sh=null;document.addEventListener('touchstart',e=>{const hd=e.target.closest&&e.target.closest('#shh');if(!hd||e.touches.length!==1)return;sh=hd.closest('.sheet');on=true;y0=e.touches[0].clientY},{passive:true});
 document.addEventListener('touchmove',e=>{if(!on||!sh)return;const dy=Math.max(0,e.touches[0].clientY-y0);sh.style.transform=dy?`translateY(${dy}px)`:''},{passive:true});
 document.addEventListener('touchend',e=>{if(!on||!sh)return;on=false;const dy=e.changedTouches[0].clientY-y0;if(dy>110)closeLayer();else sh.style.transform='';sh=null},{passive:true})})();
(function(){let L=null;function mk(){if(L)return;L=document.createElement('label');L.className='hapt';L.innerHTML='<input type="checkbox" switch tabindex="-1" aria-hidden="true">';document.body.appendChild(L)}
window.haptic=function(){try{mk();L.click()}catch(e){}try{if(navigator.vibrate)navigator.vibrate(8)}catch(e){}};
document.addEventListener('pointerdown',e=>{if(!modern&&e.target.closest&&e.target.closest('button,.chip,nav button')&&!e.target.closest('input'))window.haptic()},{passive:true})})();
(function(){let tm=0,on=false,last=null;const chipAt=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&el.closest&&el.closest('.chip')};
document.addEventListener('touchstart',e=>{const ch=e.target.closest&&e.target.closest('.chips');on=false;clearTimeout(tm);if(!ch||e.touches.length!==1)return;tm=setTimeout(()=>{on=true;last=null;window.haptic&&window.haptic()},320)},{passive:true});
document.addEventListener('touchmove',e=>{if(!on){clearTimeout(tm);return}if(e.cancelable)e.preventDefault();const t=e.touches[0],c=chipAt(t.clientX,t.clientY);if(c&&c.dataset.d&&c.dataset.d!==last){last=c.dataset.d;sel=+last;document.querySelectorAll('.chip').forEach(x=>x.setAttribute('aria-pressed',String(x===c)));window.haptic&&window.haptic()}},{passive:false});
document.addEventListener('touchend',()=>{clearTimeout(tm);if(on){on=false;if(last){enter();render('keep')}last=null}},{passive:true});
document.addEventListener('touchcancel',()=>{clearTimeout(tm);on=false},{passive:true});
['gesturestart','gesturechange','gestureend'].forEach(g=>document.addEventListener(g,e=>{if(!(e.target.closest&&e.target.closest('.viewer')))e.preventDefault()}));
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable&&!(e.target.closest&&e.target.closest('.viewer')))e.preventDefault()},{passive:false});
const pill=document.createElement('div');pill.className='offpill';pill.innerHTML='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M7.5 7.6A5.5 5.5 0 0 0 6.5 18H17"/><path d="M9.3 5.6A6 6 0 0 1 17.8 10 4 4 0 0 1 21 14"/></svg><span>Offline</span>';pill.title='Offline. Changes are saved on this phone and sync later.';pill.setAttribute('role','status');pill.setAttribute('aria-label','Offline. Changes are saved on this phone and sync later.');pill.hidden=navigator.onLine!==false;document.body.appendChild(pill);
const up=()=>{pill.hidden=navigator.onLine!==false};window.addEventListener('online',up);window.addEventListener('offline',up)})();
try{lsSet('an_badge','');if(navigator.clearAppBadge)navigator.clearAppBadge()}catch(e){}
window.__app={get tc(){return TC},get ro(){return RO},get book(){return BOOK},get flights(){return flightsAll()},loadExtras,get ST(){return ST},get healed(){return healed},heal,flush,poll,itemsFor,sunTimes,spendChart,get sync(){return SYNC},get trip(){return TRIP}};
let atlas,watcher,modern=false,worldIndex=0,gameDay=1
function initTravel(){
 if(IS_AN||!window.TripArt)return
 if(realAfter()){lsSet('mt_modern_'+TID,'0');const cs=lsGet('mt_css_'+TID,'');if(!document.getElementById('tripcss')&&/^[\w.-]+\.css$/.test(cs)){const l=document.createElement('link');l.id='tripcss';l.rel='stylesheet';l.href=cs;document.head.appendChild(l)}if(ST.syn.meta.travel)applyPlans();return}
 modern=true;lsSet('mt_modern_'+TID,'1')
 document.documentElement.dataset.planner="1";window.fitApp?.();Studio.apply()
 worldIndex=TripArt.world(TID,D.meta)
 const root=document.documentElement
 root.style.setProperty('--paper',['#f9d5b6','#ffe1a6','#dedcff','#cde9f8','#e2ebbc'][worldIndex])
 root.style.setProperty('--tripink',TripArt.colors[worldIndex][0])
 root.style.setProperty('--sun',TripArt.colors[worldIndex][1]);MTP.apply()
 for(const href of ['leaflet.css','travel.css']){
 const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link)}
 const custom=document.getElementById('tripcss');if(custom)custom.remove()
 applyPlans()
 setInterval(tickPanel,1000)
}
window.tripGame=()=>({w:worldIndex,id:TID,title:TC.title,stops:DAYS.map(x=>x.title),d:gameDay})
window.playDay=n=>{
 if(!modern||!DAYS[n-1]||realAfter())return
 gameDay=n;stopMap()
 let f=$('game')
 if(!f){f=document.createElement('iframe');f.id='game';f.title='Little Explorers';document.body.appendChild(f);$('app').inert=true}
 if(f.hasAttribute('src'))f.contentWindow.location.replace('play.html?day='+n)
 else f.src='play.html?day='+n
}
window.closeGame=()=>{$('game')?.remove();$('app').inert=false;sel=DAYS[gameDay-1].n;tab='today';render()}
function launchGame(){closeLayer();window.playDay(Math.max(1,DAYS.findIndex(x=>x.n===sel)+1))}
function plans(){return ST.syn.meta.travel||{pins:{},bookings:[]}}
function applyPlans(){
 const plan=plans()
 BOOK=D.book.concat(plan.bookings)
 D.meta=D.meta||{}
 D.meta.places=D.meta.places||{}
 for(const day of DAYS){
 const k='travelPin_'+day.n,p=plan.pins[day.n]
 if(!day.originalPlaces)day.originalPlaces=Array.isArray(day.places)?day.places.slice():[]
 day.places=day.originalPlaces.slice()
 if(day.travelPin)delete D.meta.places[k]
 if(p){day.travelPin=true;D.meta.places[k]=p;day.places.push(k)}
 }
 buildTC()
}
function commitPlans(plan){
 if(!modern||realAfter())return
 ST.syn.meta.travel=plan
 queueSet('meta/travel',{plan:structuredClone(plan),at:Date.now()})
 applyPlans();closeLayer();render('keep')
}
function locationSheet(){
 openLayer(`<h2>Day location</h2><p>Search a town with Open-Meteo to see its map and weather.</p><input class="in" id="town" placeholder="Town or city"><label><input type="checkbox" id="coast"> Show coastal tides</label><button class="btn" id="findTown">Search</button><div id="towns"></div>${plans().pins[sel]?'<button class="btn ghost" id="unpin">Remove location</button>':''}`)
 if($('unpin'))$('unpin').onclick=()=>{let p=plans();delete p.pins[sel];commitPlans(p)}
 $('findTown').onclick=async()=>{
 const box=$('towns'),s=$('town').value.trim()
 if(!s)return
 box.textContent='Searching…'
 try{
 const j=await(await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&name='+encodeURIComponent(s))).json()
 box.textContent=j.results?.length?'':'No matches. Try a nearby town.'
 for(const x of j.results||[]){
 const btn=document.createElement('button');btn.className='btn ghost';btn.textContent=[x.name,x.admin1,x.country].filter(Boolean).join(', ')
 btn.onclick=()=>{let p=plans();p.pins[sel]={n:x.name,la:x.latitude,lo:x.longitude,sea:$('coast').checked};WX.d=TD.d=null;commitPlans(p)}
 box.append(btn)
 }
 }catch{box.textContent='Search unavailable. Try again when online.'}
 }
}
function bookingSheet(index){
 const p=plans(),b=p.bookings[index]||{}
 openLayer(`<h2>Booking details</h2><form id="reservation">${[['t','Booking name'],['w','Dates or times'],['ref','Reference'],['amt','Amount paid']].map(([k,l])=>`<label>${l}<input class="in" name="${k}" maxlength="180" ${k==='t'?'required':k==='amt'?'type="number" min="0" step="0.01"':''} value="${esc(String(b[k]??''))}"></label>`).join('')}<button class="btn" type="submit">Save booking</button></form>${b.t?'<button class="btn ghost" id="removeBooking">Remove booking</button>':''}`)
 $('reservation').onsubmit=e=>{e.preventDefault();if(realAfter())return;const f=Object.fromEntries(new FormData(e.target));if(!f.t.trim())return
 p.bookings[index]={...f,amt:Number(f.amt)||0,k:'Reservation',c:'sky',pol:'',cat:'Reservations',docs:[]};commitPlans(p)}
 if($('removeBooking'))$('removeBooking').onclick=()=>{if(confirm('Remove this booking?')){p.bookings.splice(index,1);commitPlans(p)}}
}
function dashboard(d,its,dn){
let a=TC.dplace[sel].map(k=>TC.sites[k]),s=a.at(-1),p=isoP(d.date),[rise,set]=s?sunTimes(s.la,s.lo,p.y,p.mo,p.d,TC.tz):[0,0],done=its.filter(x=>dn.has(x.id)).length
return `<div class="field"><div id="ticker"></div><div class="ribbon"><button data-a="town">${s?'Change location':'Choose location for map & weather'}</button></div>${s?`<div class="ribbon"><b>${esc(a.map(x=>x.n).join(' → '))}</b><button id="gps">Locate me</button></div><div id="atlas"></div><div class="ribbon"><span id="distance">Direct line</span><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.la},${s.lo}">Directions ↗</a></div>
<div class="weather"><div id="conditions">Checking conditions…</div><button data-a="wxrefresh">Refresh</button></div><div id="sea"></div><div id="curve"></div>
<div class="ribbon"><span>☀ ${hm(rise)}</span><span class="daylight"></span><span>${hm(set)} sunset</span></div>`:''}
</div><div class="ribbon"><b>Day ${sel} · ${done}/${its.length} done</b><span>${its.filter(x=>getPh(x.id)).length} photos</span></div>
<div class="film">${its.map((x,k)=>`<button data-ph="${esc(x.id)}" data-q="${esc(x.x)}" aria-label="Photo for ${esc(x.x)}">${getPh(x.id)?'<img src="'+pic(getPh(x.id),240)+'">': '<b>＋</b>'}<span>${esc(x.t)}</span></button>`).join('')}</div>`
}
function tickPanel(){
if(!$('ticker')||document.hidden||$('game'))return
const c=clock(),its=itemsFor(sel),up=its.find(x=>mins(x.t)>c.m),live=(c.live||c.pv)&&c.day===sel
let at=Date.parse(TC.iso[sel]+'T'+(its[0]?.t||'00:00')+':00Z')-TZ(),n=Math.floor((at-Date.now())/1000)
$('ticker').textContent=live?(c.pv?'Preview':'Now')+' · '+hm(c.m)+' · '+(up?'Next '+up.t+' '+up.x:'Last stop'):(n>0?'Starts in '+Math.floor(n/86400)+'d '+Math.floor(n/3600%24)+'h '+Math.floor(n/60%60)+'m '+n%60+'s':'Day '+sel+' · '+TC.iso[sel])
if(!$('conditions'))return;const k=TC.wxKey(sel),w=WX.d?.cur?.[k],forecast=WX.d?.[k]?.[TC.iso[sel]]
$('conditions').textContent=w?w[0]+'°C · '+wxName(w[1])+' · '+w[2]+' km/h · updated '+new Date(WX.d.t).toLocaleTimeString()+(forecast?' | Trip day '+forecast[2]+'–'+forecast[1]+'°':' · Current conditions'):WX.busy?'Checking weather…':'Weather unavailable'
let tk=TC.tideKey(sel),today=ist().iso,date=TD.d?.[tk]?.[TC.iso[sel]]?TC.iso[sel]:today,levels=TD.d?.[tk]?.[date]
$('sea').textContent=tk?(levels?'Tides · '+date+' · '+levels.map(([type,m,v])=>(type=='H'?'High ':'Low ')+hm(m)+' ('+v+' m)').join(' · ')+' · Model only, not for navigation':TD.busy?'Checking tides…':'Tide estimates unavailable'):''
if(levels&&levels.length>1){
let mx=Math.max(...levels.map(e=>e[2])),mn=Math.min(...levels.map(e=>e[2]))
let dots=levels.map(e=>[12+e[1]/1440*296,55-40*(e[2]-mn)/(mx-mn||1)])
let path=dots.map(([x,y],j)=>{if(!j)return 'M'+x+' '+y;let [a,b]=dots[j-1],c=(x+a)/2;return 'C'+[c,b,c,y,x,y].join(' ')}).join(' ')
$('curve').innerHTML=`<svg viewBox="0 0 320 82" style="display:block;background:#daeef5;width:100%"><path d="${path}" fill="none" stroke="#176583" stroke-width="3"/>${dots.map(([x,y],j)=>`<circle cx="${x}" cy="${y}" r="4" fill="#164459"/><text y="75" x="${Math.max(20,Math.min(300,x))}" font-size="11" text-anchor="middle" fill="#164459">${hm(levels[j][1])}</text>`).join('')}</svg>`
}

}

function stopMap(){if(watcher!=null)navigator.geolocation.clearWatch(watcher);watcher=null;atlas?.remove();atlas=null}
function mountDay(){
stopMap();tickPanel();if(!$('atlas')||$('game'))return
if(!window.L){window.needScript('leaflet.js').then(ok=>{if(ok&&window.L&&$('atlas')&&!atlas)mountDay()});return}
let pts=TC.dplace[sel].map(k=>TC.sites[k]),ll=pts.map(p=>[p.la,p.lo])
let m=atlas=L.map('atlas',{scrollWheelZoom:false,attributionControl:true}).fitBounds(ll,{padding:[32,32],maxZoom:14})
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(m)
L.polyline(ll,{color:'#dc5429',dashArray:'6 6'}).addTo(m)
ll.forEach((p,j)=>L.circleMarker(p,{radius:7,color:'white',fillColor:'#143c40',fillOpacity:1}).bindTooltip(esc(pts[j].n),{permanent:true,direction:j?'bottom':'top'}).addTo(m))
$('distance').textContent=ll.length===1?'Day location':(ll.slice(1).reduce((v,p,i)=>v+m.distance(ll[i],p),0)/1000).toFixed(1)+' km · straight line'
let dot
$('gps').onclick=()=>{
if(!navigator.geolocation)return toast('GPS unavailable')
if(watcher!=null){navigator.geolocation.clearWatch(watcher);watcher=null;dot?.remove();dot=null;$('gps').textContent='Locate me';m.fitBounds(ll,{padding:[32,32]});return}
$('gps').textContent='Stop GPS'
watcher=navigator.geolocation.watchPosition(({coords:q})=>{if(atlas!==m)return;let p=[q.latitude,q.longitude];if(!dot){dot=L.circleMarker(p,{color:'#166fff',fillOpacity:.8}).addTo(m);m.fitBounds([...ll,p],{padding:[25,25]})}else dot.setLatLng(p)},()=>{if(atlas===m){$('gps').click();toast('Location unavailable. Check permissions.')}})
}
}
boot();
})();

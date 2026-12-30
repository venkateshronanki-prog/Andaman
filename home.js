/* Kiki Adventures home: trip shelf, passport, family and documents, kit. Works offline; family data is end-to-end encrypted and shared through Firestore. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const te=new TextEncoder(),td=new TextDecoder();
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
const inr=n=>'₹'+Math.round(n||0).toLocaleString('en-IN');
function lsGet(k,d){try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
const CACHE='mt-kiki-4';window.APP_V=CACHE;
const BUILD='Kiki Adventures · build 30 Dec 2026 D';

/* ---------------- dates (device local) ---------------- */
const isoP=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?{y:+m[1],mo:+m[2]-1,d:+m[3]}:null};
const todayIso=()=>{const n=new Date();return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0')};
const dnum=s=>{const p=isoP(s);return p?Date.UTC(p.y,p.mo,p.d)/864e5:NaN};
const fmtD=s=>{const p=isoP(s);return p?p.d+' '+MON[p.mo]+' '+p.y:''};
const fmtRange=(a,b)=>{const x=isoP(a),y=isoP(b);if(!x||!y)return'';if(x.y===y.y&&x.mo===y.mo)return x.d+'–'+y.d+' '+MON[x.mo]+' '+x.y;if(x.y===y.y)return x.d+' '+MON[x.mo]+' – '+y.d+' '+MON[y.mo]+' '+y.y;return fmtD(a)+' – '+fmtD(b)};
function ageOn(dob,on){const a=isoP(dob),b=isoP(on||todayIso());if(!a||!b)return null;let y=b.y-a.y;if(b.mo<a.mo||(b.mo===a.mo&&b.d<a.d))y--;return y<0?null:y}
function monthsOn(dob,on){const a=isoP(dob),b=isoP(on||todayIso());if(!a||!b)return null;let m=(b.y-a.y)*12+(b.mo-a.mo);if(b.d<a.d)m--;return m<0?null:m}

/* ---------------- IndexedDB (stores kv and ph in every database of this app) ---------------- */
const TO=(p,ms,v)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(v),ms))]);
function dbOpen(name){return TO(dbOpen0(name),4000,null)}
function dbOpen0(name){return new Promise(res=>{try{const r=indexedDB.open(name);r.onupgradeneeded=()=>{const d=r.result;['kv','ph'].forEach(s=>{if(!d.objectStoreNames.contains(s))d.createObjectStore(s)})};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null);r.onblocked=()=>res(null)}catch(e){res(null)}})}
const DBC={};
async function db(name){if(DBC[name])return DBC[name];const d=await dbOpen(name);if(d){DBC[name]=d;d.onversionchange=()=>{try{d.close()}catch(e){}delete DBC[name]}}return d}
async function dget(name,store,key,again){const d=await db(name);if(!d||!d.objectStoreNames.contains(store))return undefined;let stale=false;
 const v=await TO(new Promise(res=>{try{const q=d.transaction(store).objectStore(store).get(key);q.onsuccess=()=>res(q.result);q.onerror=()=>res(undefined)}catch(e){stale=true;res(undefined)}}),4000,undefined);
 if(stale&&!again){delete DBC[name];return dget(name,store,key,true)}return v}
async function dset(name,store,key,val,again){const d=await db(name);if(!d)return false;let stale=false;const v=await TO(new Promise(res=>{try{const t=d.transaction(store,'readwrite');val===undefined?t.objectStore(store).delete(key):t.objectStore(store).put(val,key);t.oncomplete=()=>res(true);t.onerror=()=>res(false);t.onabort=()=>res(false)}catch(e){stale=true;res(false)}}),5000,false);
 if(stale&&!again){delete DBC[name];return dset(name,store,key,val,true)}return v}
async function dkeys(name,store,again){const d=await db(name);if(!d||!d.objectStoreNames.contains(store))return[];let stale=false;
 const v=await TO(new Promise(res=>{try{const q=d.transaction(store).objectStore(store).getAllKeys();q.onsuccess=()=>res((q.result||[]).map(String));q.onerror=()=>res([])}catch(e){stale=true;res([])}}),4000,[]);
 if(stale&&!again){delete DBC[name];return dkeys(name,store,true)}return v}
async function dexists(name){try{if(indexedDB.databases){const L=await TO(indexedDB.databases(),1500,null);if(Array.isArray(L))return L.some(x=>x.name===name)}}catch(e){}return true}

/* ---------------- crypto ---------------- */
let K=null,RAW=null,FAMID=null;
async function deriveRaw(pass,salt,iter){const base=await crypto.subtle.importKey('raw',te.encode(pass),'PBKDF2',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},base,256))}
async function setKey(raw){RAW=raw;K=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([...raw,...te.encode('family')])));FAMID=[...h].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function sealBytes(u8){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},K,u8));const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return o}
async function openBytes(u8){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u8.subarray(0,12)},K,u8.subarray(12)))}
const seal=async o=>b64(await sealBytes(te.encode(JSON.stringify(o))));
const unseal=async s=>JSON.parse(td.decode(await openBytes(unb64(s))));

/* ---------------- Firestore (family space: trips/<family id>/meta and photos) ---------------- */
function cfg(){return window.FB&&window.FB.projectId&&window.FB.apiKey?window.FB:null}
function enc(v){if(v===null||v===undefined)return{nullValue:null};if(typeof v==='string')return{stringValue:v};if(typeof v==='boolean')return{booleanValue:v};if(typeof v==='number')return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};if(typeof v==='object'){const f={};for(const k in v)f[k]=enc(v[k]);return{mapValue:{fields:f}}}return{nullValue:null}}
function dec(x){if(!x)return null;if('stringValue'in x)return x.stringValue;if('integerValue'in x)return Number(x.integerValue);if('doubleValue'in x)return x.doubleValue;if('booleanValue'in x)return x.booleanValue;if('mapValue'in x){const o={},f=x.mapValue.fields||{};for(const k in f)o[k]=dec(f[k]);return o}return null}
const decF=f=>{const o={};for(const k in(f||{}))o[k]=dec(f[k]);return o};
const encF=o=>{const f={};for(const k in o)f[k]=enc(o[k]);return f};
async function api(method,path,qs,body){const c=cfg();if(!c)throw{code:'nocfg'};
 const url=`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(c.projectId)}/databases/${encodeURIComponent(c.databaseId||'(default)')}/documents/trips/${FAMID}${path?'/'+path:''}`;
 const q=new URLSearchParams();q.set('key',c.apiKey);(qs||[]).forEach(([k,v])=>q.append(k,v));
 let r;try{r=await fetch(url+'?'+q,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined})}catch(e){throw{code:'unavailable'}}
 let j=null;try{j=await r.json()}catch(e){}
 if(r.ok)return{status:r.status,json:j||{}};if(r.status===404)return{status:404,json:null};
 if(r.status===401||r.status===403)throw{code:'denied'};if(r.status===429||r.status>=500)throw{code:'unavailable'};throw{code:'invalid'}}

/* ---------------- family data (encrypted, shared) ---------------- */
const F={fam:{people:[],at:0},kit:{templates:[],at:0},vault:{docs:{},at:0},trips:{list:[],at:0},hidden:{ids:[],at:0}};
const FKEYS=['fam','kit','vault','trips','hidden'];
const SY={live:false,denied:false,busy:false,ut:{},put:{},last:0};
const VPH={};  // vault document data urls (id -> data url)
let OB=[];      // outbox of family writes
const DEV=(()=>{let d=lsGet('mt_dev','');if(!d){d='h'+Math.random().toString(36).slice(2,8);lsSet('mt_dev',d)}return d})();
async function loadLocal(){for(const k of FKEYS){try{const s=await dget('mytrips','kv','f_'+k);if(typeof s==='string'){const o=await unseal(s);if(o&&typeof o==='object')F[k]=Object.assign(F[k],o)}}catch(e){}}
 try{const o=await dget('mytrips','kv','f_ob');if(Array.isArray(o))OB=o}catch(e){}
 try{const p=await dget('mytrips','kv','f_put');if(p&&typeof p==='object')SY.put=p}catch(e){}
 const ks=(await dkeys('mytrips','ph')).filter(k=>k.startsWith('vault-'));for(const k of ks){const v=await dget('mytrips','ph',k);if(typeof v==='string')VPH[k]=v}
 heal()}
function migrate(){let ch=false;if(!F.fam.migr1){F.fam.people.forEach(p=>{if(p&&p.name==='Kiana’s mum'){p.name='Prathyusha';ch=true}});F.fam.migr1=1;if(ch)F.fam.edited=F.fam.edited||0}
 if(!F.fam.migr2){F.fam.people.forEach(p=>{if(p&&p.role==='expecting'){p.role='adult';delete p.due;ch=true}});F.fam.migr2=1;ch=true}return ch}
function migrateKit(){if(F.kit.migr2)return false;const n=F.kit.templates.length;F.kit.templates=F.kit.templates.filter(t=>!t||t.id!=='t-baby');F.kit.migr2=1;return true}
function heal(){if(!Array.isArray(F.fam.people))F.fam.people=[];F.fam.people=F.fam.people.filter(p=>p&&typeof p==='object'&&typeof p.name==='string');
 if(!Array.isArray(F.kit.templates))F.kit.templates=[];F.kit.templates=F.kit.templates.filter(t=>t&&typeof t.name==='string'&&Array.isArray(t.items));
 if(!F.vault.docs||typeof F.vault.docs!=='object')F.vault.docs={};for(const k in F.vault.docs){const d=F.vault.docs[k];if(!d||typeof d!=='object')delete F.vault.docs[k]}if(!Array.isArray(F.trips.list))F.trips.list=[];if(!Array.isArray(F.hidden.ids))F.hidden.ids=[]}
async function saveLocal(k){try{await dset('mytrips','kv','f_'+k,await seal(F[k]));if(k==='fam')await dset('mytrips','kv','fam',await seal(F.fam));if(k==='kit')await dset('mytrips','kv','kit',await seal(F.kit))}catch(e){}}
async function change(k){F[k].at=Date.now();F[k].by=DEV;await saveLocal(k);OB=OB.filter(o=>o.p!=='meta/'+k);OB.push({p:'meta/'+k});await dset('mytrips','kv','f_ob',OB);flush()}
async function queuePh(id,del){OB=OB.filter(o=>o.p!=='photos/'+id);OB.push({p:'photos/'+id,del:!!del});await dset('mytrips','kv','f_ob',OB);flush()}
let flushing=false;
async function flush(){if(flushing||!cfg()||!K||!OB.length||SY.denied)return;flushing=true;
 try{while(OB.length){const o=OB[0];const[c,id]=o.p.split('/');
  try{if(c==='meta'){const k=id;await api('PATCH',o.p,[],{fields:encF({ct:await seal(F[k]),at:F[k].at||Date.now(),by:DEV})})}
   else if(o.del){await api('DELETE',o.p)}
   else{const img=VPH[id];if(img&&img.length<=700000){await api('PATCH',o.p,[],{fields:encF({ct:await seal({img}),at:Date.now(),by:DEV})})}}
   {const i=OB.indexOf(o);if(i>=0)OB.splice(i,1)}await dset('mytrips','kv','f_ob',OB);SY.live=true}
  catch(e){if(e&&e.code==='denied'){SY.denied=true;break}if(e&&e.code==='invalid'){const i=OB.indexOf(o);if(i>=0)OB.splice(i,1);await dset('mytrips','kv','f_ob',OB);continue}SY.live=false;setTimeout(flush,15000);break}}}
 finally{flushing=false;syncDot()}}
async function pull(){if(SY.busy||!cfg()||!K||document.hidden)return;SY.busy=true;let ch=false;
 try{const r=await api('GET','meta',[['pageSize','50']]);const docs=(r.json&&r.json.documents)||[];const remote=new Set(docs.map(d=>d.name.split('/').pop()));
  for(const d of docs){const id=d.name.split('/').pop();if(!FKEYS.includes(id)||OB.some(o=>o.p==='meta/'+id))continue;const f=decF(d.fields);if(typeof f.ct!=='string')continue;
   if((f.at||0)<=(F[id].at||0)&&SY.ut[id]===d.updateTime)continue;
   try{const o=await unseal(f.ct);
    if(id==='vault'&&o&&o.docs&&typeof o.docs==='object'){const m=Object.assign({},F.vault.docs);let mine=false;for(const k in o.docs){const r=o.docs[k],l=m[k];if(!r||typeof r!=='object')continue;if(!l||(r.at||0)>(l.at||0))m[k]=r}for(const k in m){const l=m[k],r=o.docs[k];if(!r||(l&&(l.at||0)>(r.at||0)))mine=true}
     F.vault.docs=m;F.vault.at=Math.max(F.vault.at||0,o.at||0);heal();await saveLocal('vault');ch=true;if(mine)await change('vault')}
    else if(o&&typeof o==='object'&&(o.at||f.at||0)>=(F[id].at||0)){F[id]=Object.assign({},F[id],o);heal();await saveLocal(id);ch=true;if(id==='fam'&&migrate())await change('fam')}SY.ut[id]=d.updateTime}catch(e){}}
  const p=await api('GET','photos',[['pageSize','300'],['mask.fieldPaths','at']]);const pd=(p.json&&p.json.documents)||[];const seen={};
  for(const d of pd){const id=d.name.split('/').pop();if(!id.startsWith('vault-'))continue;seen[id]=1;if(SY.put[id]===d.updateTime||OB.some(o=>o.p==='photos/'+id))continue;
   try{const g=await api('GET','photos/'+id);if(g.status===200){const o=await unseal(decF(g.json.fields).ct);if(o&&typeof o.img==='string'){VPH[id]=o.img;await dset('mytrips','ph',id,o.img);SY.put[id]=d.updateTime;ch=true}}}catch(e){if(e&&e.code==='denied')throw e}}
  for(const id of Object.keys(SY.put)){if(!seen[id]&&!OB.some(o=>o.p==='photos/'+id)){delete SY.put[id];if(!F.vault.docs[id]||F.vault.docs[id].del||F.vault.docs[id].local!==DEV){delete VPH[id];await dset('mytrips','ph',id,undefined);ch=true}}}
  await dset('mytrips','kv','f_put',SY.put);
  // starter family and Kit are only shared once we know the family space has none (so they never overwrite real data)
  for(const k of ['fam','kit'])if(!F[k].at&&!remote.has(k)&&(k==='fam'?F.fam.people.length:F.kit.templates.length)&&!OB.some(o=>o.p==='meta/'+k)){await change(k)}
  SY.live=true;SY.denied=false;SY.last=Date.now()}
 catch(e){SY.live=false;if(e&&e.code==='denied')SY.denied=true}
 finally{SY.busy=false;syncDot();if(ch)soft()}}
setInterval(()=>{if(K)pull()},45000);
setInterval(()=>{if(K&&OB.length)flush()},20000);
window.addEventListener('online',()=>{if(K){flush();pull()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&K){pull();refreshTrips()}});

/* ---------------- seeds: Kit and family, the first time ---------------- */
const SEED_KIT=[
 {id:'t-docs',name:'Documents and money',items:['Photo ID for every traveller (printed and on the phone)','Tickets and hotel vouchers (saved offline in the trip)','Travel insurance details','Cash in small notes','Cards and UPI working','Emergency contacts written down']},
 {id:'t-health',name:'Health kit',items:['Child-safe fever medicine as advised by your doctor','ORS, antiseptic, plasters','Mosquito repellent','Motion-sickness remedy (ask the doctor first in pregnancy)','Any regular medicines','Thermometer']},
 {id:'t-beach',name:'Beach and islands',items:['SPF 50 sunscreen','Hats and sunglasses','Swimwear and rash guards','Water shoes and towels','Kid-size snorkel goggles','Wet bag for damp clothes','Light jacket for cold ferries']},
 {id:'t-kids',name:'Kids on the go',items:['Snacks for the early starts','Wipes and sanitiser','A change of clothes in hand luggage','Favourite toy, book or tablet','Headphones','Water bottle','Light jacket']},
 {id:'t-preg',name:'Pregnancy travel kit',items:['Prenatal vitamins and prescriptions','Antenatal records and the doctor’s number','ORS and dry snacks for queasy moments','Sanitiser','Comfortable shoes with grip','A small cushion for the back','Sealed water bottle']},
 {id:'t-tech',name:'Tech',items:['Power bank','Chargers and cables','Phone holder for the cab','Offline maps downloaded','Headphones']},
 {id:'t-city',name:'City break',items:['Comfortable walking shoes','Small day bag','Umbrella','Light layers','Reusable water bottle']}];
function seed(){let s=false;if(!F.kit.templates.length&&!F.kit.at){F.kit.templates=SEED_KIT.map(t=>Object.assign({},t,{items:t.items.slice()}));s='kit'}
 if(!F.fam.people.length&&!F.fam.at){F.fam.people=[{id:'p1',name:'Venkatesh',role:'adult'},{id:'p2',name:'Prathyusha',role:'adult'},{id:'p3',name:'Kiana',role:'child'}];F.fam.seeded=1;F.fam.migr1=1;s=s?'both':'fam'}
 return s}

/* ---------------- trips ---------------- */
const AN={id:'andaman',title:'Imagicaa and the islands',short:'Andaman',start:'2026-10-10',end:'2026-10-20',scene:'sunset',db:'an-trip',
 route:'Hyderabad → Mumbai → Imagicaa → Port Blair → Havelock → Neil → Hyderabad',
 places:{hyd:{n:'Hyderabad',la:17.385,lo:78.487,st:'Telangana'},khopoli:{n:'Imagicaa, Khopoli',la:18.78,lo:73.34,st:'Maharashtra'},mumbai:{n:'Mumbai',la:19.08,lo:72.88,st:'Maharashtra'},pb:{n:'Port Blair',la:11.64,lo:92.73,st:'Andaman and Nicobar Islands',sea:1},hav:{n:'Havelock (Swaraj Dweep)',la:11.98,lo:92.98,st:'Andaman and Nicobar Islands',sea:1},neil:{n:'Neil (Shaheed Dweep)',la:11.83,lo:93.05,st:'Andaman and Nicobar Islands',sea:1}},
 legs:['hyd','mumbai','khopoli','mumbai','pb','hav','neil','pb','hyd'],home:'hyd'};
let TRIPS=[];   // built trip summaries
const DEFS={};  // id -> decoded trip definition
function hav(a,b,c,d){const R=6371,r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
function kindOf(x){const s=String(x||'').toLowerCase();
 if(/sunset|sunrise/.test(s))return'sun';if(/wake up|alarm/.test(s))return'alarm';if(/breakfast|lunch|dinner|snack|meal|ice cream/.test(s))return'food';
 if(/snorkel|speedboat|glass-bottom|coral|scuba/.test(s))return'snorkel';if(/theme park|water park|rides|splash|wave pool/.test(s))return'park';
 if(/ferry|makruzz|nautika|jetty|boat|cruise/.test(s))return'ferry';if(/flight|airport|departs|land at/.test(s))return'plane';
 if(/beach|sand|swim|cove|lagoon/.test(s))return'beach';if(/museum|fort|temple|palace|jail|ruins|lighthouse|show/.test(s))return'sight';return'pin'}
function summarise(def,src){const M=def.meta||{},id=String(def.id||M.id||'').replace(/[^\w-]/g,'');if(!id)return null;
 const days=(Array.isArray(def.days)?def.days:[]).filter(d=>d&&isoP(d.date)&&Number.isInteger(d.n)).map(d=>Array.isArray(d.items)?d:{...d,items:[]}).sort((a,b)=>a.date<b.date?-1:1);if(!days.length)return null;
 const places={};const P=M.places||{};for(const k in P){const p=P[k];if(p&&isFinite(+p.la)&&isFinite(+p.lo))places[k]={n:String(p.n||k),la:+p.la,lo:+p.lo,st:String(p.st||''),sea:!!p.sea,country:String(p.country||'India')}}
 const legs=[];if(M.home&&places[M.home])legs.push(M.home);days.forEach(d=>(d.places||[]).forEach(k=>{if(places[k]&&legs[legs.length-1]!==k)legs.push(k)}));if(M.home&&places[M.home]&&legs[legs.length-1]!==M.home)legs.push(M.home);
 const book=(Array.isArray(def.book)?def.book:[]).filter(b=>b&&typeof b==='object');
 return {id,title:String(M.title||'Trip'),short:String(M.short||M.title||'Trip'),start:days[0].date,end:days[days.length-1].date,scene:M.heroScene||'pin',db:'tr-'+id,src,route:String(M.route||''),
  places,legs,home:M.home||'',accent:(M.design&&M.design.accent)||'',days:days.map(d=>({n:d.n,date:d.date,title:String(d.title||''),its:d.items.filter(i=>i&&typeof i==='object').map(i=>({id:String(i.id||''),t:String(i.t||''),x:String(i.x||'')}))})),
  flights:book.filter(b=>b.k==='Flight').length,ferries:book.filter(b=>b.k==='Ferry').length,hotels:new Set(book.filter(b=>b.k==='Stay').map(b=>String(b.t).split(',')[0])).size,paid:book.reduce((a,b)=>a+(+b.amt||0),0),def}}
async function andamanSummary(){let P=null;try{P=JSON.parse(td.decode(await openBytes(unb64(window.PAYLOAD.ct))))}catch(e){}
 const book=P?P.book:[];return Object.assign({},AN,{src:'built-in',days:(P?P.days:[]).map(d=>({n:d.n,date:'2026-10-'+String(d.n).padStart(2,'0'),title:d.title,its:d.items.map(i=>({id:i.id,t:i.t,x:i.x}))})),
  flights:book.filter(b=>b.k==='Flight').length,ferries:book.filter(b=>b.k==='Ferry').length,hotels:new Set(book.filter(b=>b.k==='Stay').map(b=>String(b.t).split(',')[0])).size,paid:book.reduce((a,b)=>a+(+b.amt||0),0)})}
function fetchT(u,o,ms){const c=window.AbortController?new AbortController():null;const t=setTimeout(()=>{try{c&&c.abort()}catch(e){}},ms||6000);return fetch(u,Object.assign({},o||{},c?{signal:c.signal}:{})).finally(()=>clearTimeout(t))}
let SHELF=[];
async function loadRepoTrips(net){const out=[];let L=null;
 if(net!==false){try{const r=await fetchT('trips.json',{cache:'no-cache'},6000);if(r.ok)L=await r.json()}catch(e){}}
 if(!Array.isArray(L)){try{const c=await dget('mytrips','kv','trips_json');if(Array.isArray(c))L=c}catch(e){}}else dset('mytrips','kv','trips_json',L);
 for(const e of(L||[])){if(!e||!e.id||!e.file)continue;const id=String(e.id).replace(/[^\w-]/g,'');let def=null;
  if(e.shelf){let sh=null;if(net!==false)try{const r=await fetchT(e.file,{},8000);if(r.ok){sh=JSON.parse(td.decode(await openBytes(new Uint8Array(await r.arrayBuffer()))));if(Array.isArray(sh))await dset('mytrips','kv','shelf',await seal(sh))}}catch(x){}
   if(!Array.isArray(sh)){try{const c=await dget('mytrips','kv','shelf');if(typeof c==='string')sh=await unseal(c)}catch(x){}}
   if(Array.isArray(sh))SHELF=sh.filter(t=>t&&t.tpl&&t.id&&Array.isArray(t.days));continue}
  if(net!==false)try{const r=await fetchT(e.file,{},8000);if(r.ok){def=JSON.parse(td.decode(await openBytes(new Uint8Array(await r.arrayBuffer()))));if(def){def.id=def.id||id;await dset('mytrips','kv','tripdef:'+id,await seal(def))}}}catch(x){}
  if(!def){try{const s=await dget('mytrips','kv','tripdef:'+id);if(typeof s==='string')def=await unseal(s)}catch(x){}}
  try{if(def){def.id=def.id||id;if(e.css&&def.meta){def.meta.design=Object.assign({},def.meta.design||{},{css:e.css})}const s=summarise(def,'repo');if(s){if(e.sample)s.sample=1;out.push(s)}}}catch(x){}}
 return out}
async function loadImported(){const out=[];for(const def of F.trips.list){if(!def||typeof def!=='object')continue;try{const s=summarise(def,'import');if(s){out.push(s);await dset('mytrips','kv','tripdef:'+s.id,await seal(def))}}catch(e){}}return out}
/* small previews for the trip cards: full photos as text in the page made the home screen slow and could run the phone out of memory */
const THH=new Map();
function thk(src,max){let h=0;const n=src.length,st=Math.max(1,(n/97)|0);for(let i=23;i<n;i+=st)h=(h*31+src.charCodeAt(i))|0;return max+'-'+n+'-'+(h>>>0).toString(36)}
async function thumbOf(src,max){try{if(!src||!src.startsWith('data:image/')||src.length<90000)return src;const k=thk(src,max);if(THH.has(k))return THH.get(k);
 const c=await dget('mytrips','kv','th:'+k);if(typeof c==='string'&&c.startsWith('data:image/')){THH.set(k,c);return c}
 const im=new Image();im.decoding='async';im.src=src;await TO(im.decode(),6000);if(!im.naturalWidth)return src;const sc=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.round(im.naturalWidth*sc);cv.height=Math.round(im.naturalHeight*sc);
 const cx=cv.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(im,0,0,cv.width,cv.height);const u=cv.toDataURL('image/jpeg',.84);THH.set(k,u);dset('mytrips','kv','th:'+k,u);return u}catch(e){return src}}
async function tripLocal(t){const o={photos:0,collage:[],spent:0,done:0,total:0,chk:{},state:null};
 try{if(!(await dexists(t.db)))return o;const keys=(await dkeys(t.db,'ph')).filter(k=>!k.startsWith('hi-')&&!k.startsWith('ud-'));o.photos=keys.length;
  const pick=keys.filter(k=>k.startsWith('cover-')).concat(keys.filter(k=>!k.startsWith('cover-'))).slice(0,4);for(const k of pick){const v=await dget(t.db,'ph',k);if(typeof v==='string')o.collage.push({id:k,src:await thumbOf(v,900)})}
  const st=await dget(t.db,'kv','state');if(st&&st.syn){o.state=st;for(const id in(st.syn.exp||{}))o.spent+=+st.syn.exp[id].a||0;o.chk=st.syn.chk||{}}
  const all=new Set();t.days.forEach(d=>d.its.forEach(i=>all.add(i.id)));o.total=all.size;let dn=new Set(st&&Array.isArray(st.done)?st.done:[]);for(const k in o.chk)if(k.startsWith('a_')){o.chk[k]?dn.add(k.slice(2)):dn.delete(k.slice(2))}o.done=[...dn].filter(x=>all.has(x)).length}catch(e){}
 return o}
async function buildTrips(net){const list=[];try{list.push(await andamanSummary())}catch(e){logErr('andaman',e)}
 try{(await loadRepoTrips(net)).forEach(t=>{if(!list.some(x=>x.id===t.id))list.push(t)})}catch(e){}
 try{(await loadImported()).forEach(t=>{if(!list.some(x=>x.id===t.id))list.push(t)})}catch(e){}
 const tday=todayIso();for(const t of list){try{t.status=tday<t.start?'upcoming':tday>t.end?'done':'live';t.local=await TO(tripLocal(t),6000,null)||{photos:0,collage:[],spent:0,done:0,total:0,chk:{},state:null};t.km=legKm(t);if(t.def)DEFS[t.id]=t.def}catch(e){logErr('trip '+t.id,e)}}
 savedShelf=null;TRIPS=list;lsSet('mt_ntrips',String(list.length))}
function legKm(t){let km=0;for(let i=1;i<t.legs.length;i++){const a=t.places[t.legs[i-1]],b=t.places[t.legs[i]];if(a&&b)km+=hav(a.la,a.lo,b.la,b.lo)}return Math.round(km)}
let refreshing=false;async function refreshTrips(){if(refreshing||!K)return;refreshing=true;try{await buildTrips();soft()}catch(e){logErr('refresh',e)}finally{refreshing=false}}
/* a short record of problems, shown in Settings so a screenshot tells what went wrong */
function logErr(w,e){try{const L=JSON.parse(lsGet('mt_log','[]')||'[]');L.unshift(new Date().toISOString().slice(5,16).replace('T',' ')+' '+w+': '+String(e&&(e.message||e.code)||e).slice(0,120));lsSet('mt_log',JSON.stringify(L.slice(0,6)))}catch(x){}}
window.addEventListener('error',e=>logErr('page',e.error||e.message));window.addEventListener('unhandledrejection',e=>logErr('promise',e.reason));
/* coming back to this page from the back/forward cache: database connections may have been closed */
window.addEventListener('pageshow',e=>{if(e.persisted){for(const k in DBC)delete DBC[k];if(K)refreshTrips()}});


/* ---------------- documents from the Andaman trip into the family vault ----------------
   Only personal documents (Aadhaar, passport, PAN, licence, insurance cards, vaccination and similar) are copied.
   Tickets, boarding passes, hotel vouchers and other trip papers stay in the trip. The trip itself is not changed. */
const DOC_TRIP=/(ticket|boarding|flight|ferry|makruzz|nautika|green ocean|indigo|\b6e\b|hotel|resort|booking|voucher|confirmation|itinerary|\bpnr\b|check.?in|imagica|reservation|receipt|invoice|travel insurance|cruise|\bbus\b|train|irctc|tour|entry pass|permit|cab|taxi|bill)/i;
const DOC_PERS=/(aadhaa?r|aadhar|passport|\bpan\b|pan card|permanent account|driving|licen[cs]e|\bdl\b|voter|\bepic\b|birth cert|vaccin|immuni[sz]|health card|medical|prescription|blood group|school id|student id|\bid card\b|identity|ration|ayushman|\babha\b|marriage cert|\bvisa\b|insurance|mediclaim|\boci\b|senior citizen|digi ?locker|e-?aadhaar)/i;
function docKind(n){n=String(n||'');if(DOC_TRIP.test(n))return 'trip';if(DOC_PERS.test(n))return 'personal';return 'other'}
const udNm=u=>{const m=/^data:[^;,]+;name=([^;,]*)[;,]/.exec(u||'');try{return m?decodeURIComponent(m[1]):'Document'}catch(e){return 'Document'}};
function docOwner(n){const low=String(n||'').toLowerCase();const p=F.fam.people.find(p=>{const f=String(p&&p.name||'').toLowerCase().split(/\s+/)[0];return f.length>=3&&low.includes(f)});return p?p.name:''}
let ANID=null;async function anId(){if(ANID)return ANID;const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([...RAW,...te.encode('trip')])));return ANID=[...h].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function anApi(path,qs){const c=cfg();if(!c)throw{code:'nocfg'};const url=`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(c.projectId)}/databases/${encodeURIComponent(c.databaseId||'(default)')}/documents/trips/${await anId()}/${path}`;
 const q=new URLSearchParams();q.set('key',c.apiKey);(qs||[]).forEach(([k,v])=>q.append(k,v));let r;try{r=await fetch(url+'?'+q)}catch(e){throw{code:'unavailable'}}
 let j=null;try{j=await r.json()}catch(e){}if(r.ok)return{status:r.status,json:j||{}};if(r.status===404)return{status:404,json:null};throw{code:r.status===401||r.status===403?'denied':'unavailable'}}
/* every document added in the Andaman trip: from this phone, plus any only in the shared trip space */
async function anDocs(remote){const out={};
 try{if(await dexists(AN.db))for(const k of await dkeys(AN.db,'ph')){if(!k.startsWith('ud-'))continue;const v=await dget(AN.db,'ph',k);if(typeof v==='string'&&v.startsWith('data:'))out[k]=v}}catch(e){}
 if(remote&&cfg()&&navigator.onLine){try{let tok='';for(let pg=0;pg<10;pg++){const qs=[['pageSize','300'],['mask.fieldPaths','at']];if(tok)qs.push(['pageToken',tok]);const r=await anApi('photos',qs);const L=(r.json&&r.json.documents)||[];
   for(const d of L){const id=d.name.split('/').pop();if(!id.startsWith('ud-')||out[id])continue;try{const g=await anApi('photos/'+id);if(g.status===200){const o=await unseal(decF(g.json.fields).ct);if(o&&typeof o.img==='string'&&o.img.startsWith('data:'))out[id]=o.img}}catch(e){}}
   tok=r.json&&r.json.nextPageToken;if(!tok)break}lsSet('mt_anscan','1')}catch(e){}}
 return out}
async function addFromAn(id,url,force){const vid='vault-an-'+id.slice(3).replace(/[^\w-]/g,''),ex=F.vault.docs[vid];if(ex&&!(force&&ex.del))return false;
 const name=udNm(url).replace(/[;,]/g,' ').slice(0,60)||'Document',pdf=/^data:application\/pdf/i.test(url);
 url=url.replace(/^(data:[^;,]+)(;name=[^;,]*)?(;base64,)/,'$1;name='+encodeURIComponent(name)+'$3');VPH[vid]=url;await dset('mytrips','ph',vid,url);
 const big=url.length>700000;F.vault.docs[vid]={name,owner:docOwner(name),exp:'',pdf,at:Date.now(),local:big?DEV:'',from:'Andaman trip'};if(!big)queuePh(vid);return true}
/* automatic: personal documents only, once the shared vault is known (so a document deleted from the vault is not brought back) */
let anBusy=false;async function anImport(){if(anBusy||!K)return;if(cfg()&&!SY.live)return;anBusy=true;
 try{const all=await anDocs(lsGet('mt_anscan','')!=='1');let n=0;for(const id in all)if(docKind(udNm(all[id]))==='personal'&&await addFromAn(id,all[id]))n++;
  if(n){await change('vault');if(TAB==='family')render(true);toast(n+' personal document'+(n>1?'s':'')+' added to the vault from the Andaman trip')}}catch(e){}finally{anBusy=false}}
/* by hand: see everything in the Andaman trip and choose */
async function anSheet(){sheet(`<h2>Documents from the Andaman trip</h2><p class="mnote" style="margin:0" id="anl">Looking for documents…</p>`);
 const all=await anDocs(true);const ids=Object.keys(all).sort((a,b)=>udNm(all[a]).localeCompare(udNm(all[b])));const box=document.querySelector('.msb');if(!box)return;
 if(!ids.length){box.innerHTML=`<p class="mnote" style="margin:0">No documents were added in the Andaman trip on this phone or in the shared space. The built-in tickets and hotel vouchers are trip documents, so they stay in the trip.</p>`;return}
 const row=id=>{const u=all[id],n=udNm(u),k=docKind(n),vid='vault-an-'+id.slice(3).replace(/[^\w-]/g,''),inV=F.vault.docs[vid]&&!F.vault.docs[vid].del,gone=F.vault.docs[vid]&&F.vault.docs[vid].del;
  return `<label class="mswr"><span><b>${esc(n)}</b><small>${inV?'Already in the vault':gone?'Removed from the vault earlier':k==='personal'?'Personal document':k==='trip'?'Trip document, stays in the trip':'Not sure. Tick it if it is a personal document'}${/^data:application\/pdf/i.test(u)?' · PDF':' · Photo'}</small></span><input type="checkbox" data-an="${esc(id)}" ${inV?'checked disabled':k==='personal'&&!gone?'checked':''}></label>`};
 const P=ids.filter(i=>docKind(udNm(all[i]))!=='trip'),T=ids.filter(i=>docKind(udNm(all[i]))==='trip');
 box.innerHTML=`<p class="mnote" style="margin:0">Personal documents are ticked. Trip papers like tickets and hotel vouchers are left in the trip.</p>
  ${P.length?`<div class="mcard" style="padding:4px 14px">${P.map(row).join('')}</div>`:'<p class="mnote">No personal documents found.</p>'}
  ${T.length?`<small class="meye">Trip documents</small><div class="mcard" style="padding:4px 14px">${T.map(row).join('')}</div>`:''}
  <button class="mbtn" data-a="anadd">Add ticked documents to the vault</button>`;anSheet.all=all}
async function anAdd(){const all=anSheet.all||{};let n=0;for(const c of document.querySelectorAll('[data-an]'))if(c.checked&&!c.disabled&&all[c.dataset.an]&&await addFromAn(c.dataset.an,all[c.dataset.an],true))n++;
 if(n)await change('vault');close();render(true);toast(n?n+' document'+(n>1?'s':'')+' added to the vault':'Nothing new to add')}

/* ---------------- passport: stats, stamps, badges ---------------- */
function passport(){const done=TRIPS.filter(t=>t.status!=='upcoming'&&!t.sample);const P={trips:done.length,days:0,nights:0,km:0,flights:0,ferries:0,hotels:0,photos:0,spent:0,places:{},states:new Set(),earliest:null,busiest:null,beaches:0,sunsets:0,parks:0,snorkel:0,sea:0};
 for(const t of done){P.days+=t.days.length;P.nights+=Math.max(0,t.days.length-1);P.km+=t.km;P.flights+=t.flights;P.ferries+=t.ferries;P.hotels+=t.hotels;P.photos+=t.local.photos;P.spent+=t.paid+t.local.spent;
  for(const k in t.places){const p=t.places[k];const key=p.n;if(!P.places[key])P.places[key]=Object.assign({trips:[]},p);P.places[key].trips.push(t.short);if(p.st)P.states.add(p.st);if(p.sea)P.sea++}
  t.days.forEach(d=>{if(!P.busiest||d.its.length>P.busiest.n)P.busiest={n:d.its.length,t:t.short,d:d.title};d.its.forEach(i=>{const k=kindOf(i.x);if(k==='alarm'&&(!P.earliest||i.t<P.earliest.t))P.earliest={t:i.t,trip:t.short,d:d.title};if(k==='beach')P.beaches++;if(k==='sun')P.sunsets++;if(k==='park')P.parks++;if(k==='snorkel')P.snorkel++})})}
 const B=[];const add=(ok,e,n,why)=>B.push({ok,e,n,why});
 add(P.trips>=1,'🧳','First adventure','Finish your first trip');add(P.sea>=2,'🏝️','Island hopper','Stay on two or more islands');add(P.ferries>=3,'⛴️','Ferry captain','Take 3 ferries');add(P.flights>=3,'✈️','Sky high','Take 3 flights');
 add(!!P.earliest&&P.earliest.t<'04:00','⏰','Early bird','Wake up before 4 am for a trip');add(P.sunsets>=2,'🌅','Sun chaser','Catch 2 sunrises or sunsets');add(P.beaches>=4,'🐚','Shell collector','Visit 4 beaches');add(P.parks>=1,'🎢','Thrill seeker','A theme or water park day');
 add(P.snorkel>=1,'🐠','Reef explorer','Glass-bottom boat or snorkelling');add(P.km>=1000,'🧭','1,000 km club','Travel 1,000 km');add(P.km>=5000,'🌏','5,000 km club','Travel 5,000 km');add(P.states.size>=3,'🗺️','State collector','Visit 3 states or territories');add(P.photos>=50,'📸','Memory keeper','Save 50 photos');add(P.trips>=5,'🏅','Seasoned family','Five trips together');
 P.badges=B;return P}
function mapSvg(){const pts=[],lines=[];TRIPS.filter(t=>!t.sample).forEach((t,ti)=>{const col=t.status==='upcoming'?'var(--m-soft)':['var(--m-acc)','var(--m-teal)','var(--m-gold)','var(--m-plum)'][ti%4];
  for(let i=1;i<t.legs.length;i++){const a=t.places[t.legs[i-1]],b=t.places[t.legs[i]];if(a&&b)lines.push({a,b,col,up:t.status==='upcoming'})}for(const k in t.places)pts.push(Object.assign({col},t.places[k]))});
 if(!pts.length)return'';let x0=Math.min(...pts.map(p=>p.lo)),x1=Math.max(...pts.map(p=>p.lo)),y0=Math.min(...pts.map(p=>p.la)),y1=Math.max(...pts.map(p=>p.la));
 const padx=Math.max(1.5,(x1-x0)*.12),pady=Math.max(1.5,(y1-y0)*.12);x0-=padx;x1+=padx;y0-=pady;y1+=pady;const W=340,H=Math.max(200,Math.min(420,W*(y1-y0)/(x1-x0)*1.05));
 const X=lo=>((lo-x0)/(x1-x0))*W,Y=la=>H-((la-y0)/(y1-y0))*H;let g='';
 for(let lo=Math.ceil(x0/5)*5;lo<x1;lo+=5)g+=`<line x1="${X(lo).toFixed(1)}" y1="0" x2="${X(lo).toFixed(1)}" y2="${H}"/>`;for(let la=Math.ceil(y0/5)*5;la<y1;la+=5)g+=`<line x1="0" y1="${Y(la).toFixed(1)}" x2="${W}" y2="${Y(la).toFixed(1)}"/>`;
 const arc=(a,b)=>{const ax=X(a.lo),ay=Y(a.la),bx=X(b.lo),by=Y(b.la),mx=(ax+bx)/2,my=(ay+by)/2,dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,k=Math.min(60,L*.22);return `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${(mx-dy/L*k).toFixed(1)} ${(my+dx/L*k).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`};
 const seen=new Set(),labels=[];const dots=pts.filter(p=>{const k=p.n;if(seen.has(k))return false;seen.add(k);return true});
 dots.forEach(p=>{const x=X(p.lo),y=Y(p.la);if(!labels.some(l=>Math.abs(l.x-x)<46&&Math.abs(l.y-y)<14))labels.push({x,y,n:p.n.replace(/\s*\(.*\)/,'')})});
 return `<svg class="pmap" viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Map of places visited"><g class="grat">${g}</g>${lines.map(l=>`<path d="${arc(l.a,l.b)}" style="stroke:${l.col}"${l.up?' stroke-dasharray="4 5"':''}/>`).join('')}${dots.map(p=>`<circle cx="${X(p.lo).toFixed(1)}" cy="${Y(p.la).toFixed(1)}" r="4.5" style="fill:${p.col}"/>`).join('')}${labels.map(l=>{const right=l.x>W*.62;return `<text x="${(right?l.x-7:l.x+7).toFixed(1)}" y="${(l.y+4).toFixed(1)}"${right?' text-anchor="end"':''}>${esc(l.n)}</text>`}).join('')}</svg>`}

/* ---------------- UI ---------------- */
let TAB='trips';
const NAV=[['trips','Trips','<path d="M4 9h16v10a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><path d="M9 9V6a3 3 0 016 0v3"/>'],['pass','Passport','<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/>'],['family','Family','<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20a6 6 0 0112 0M14 20a4.5 4.5 0 017-3.7"/>'],['kit','Kit','<path d="M9 4h6l1 3H8z"/><rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 12h6"/>']];
function drawNav(){
 const buttons=$('mnav').querySelectorAll('[data-tab]')
 if(buttons.length===NAV.length){buttons.forEach(b=>b.setAttribute('aria-selected',String(TAB===b.dataset.tab)));return}
 $('mnav').innerHTML=NAV.map(([k,l,ic])=>`<button data-tab="${k}" aria-selected="${TAB===k}" aria-label="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><span>${l}</span></button>`).join('')}
function toast(m){const t=$('mtoast');t.textContent=m;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,2800)}
function syncDot(){const e=$('msync');if(!e)return;const n=OB.length;e.className='msync '+(SY.denied?'bad':!navigator.onLine||!SY.live?'off':n?'wait':'ok');e.title=SY.denied?'Sharing is blocked':!navigator.onLine?'Offline, saved on this phone':n?n+' change'+(n>1?'s':'')+' waiting':'Shared with your partner'}
function sheet(h,cls){let t='';const m=/^\s*<h2>([\s\S]*?)<\/h2>/.exec(h);if(m){t=m[1];h=h.slice(m[0].length)}
 $('mlayer').innerHTML=`<div class="mov" id="mov"><div class="msheet ${cls||''}" role="dialog" aria-modal="true"${t?' aria-label="'+t.replace(/<[^>]*>/g,'').replace(/"/g,'&quot;')+'"':''}><div class="mshh" id="mshh"><i class="mgrab" aria-hidden="true"></i><h2>${t}</h2><button class="mdone" data-a="close">Done</button></div><div class="msb">${h}</div></div></div>`}
function close(){Studio.dismiss();$('mlayer').innerHTML=''}
// Keep the original poster nodes on quick tab round trips. Release on any data refresh.
let savedShelf
function render(keep){
 const p=$('mpane'),top=p.scrollTop
 if(keep)savedShelf=null
 if(!keep&&TAB!=='trips'&&p.querySelector('.posterShelf')){
  savedShelf=document.createDocumentFragment()
  savedShelf.append(...p.childNodes)
 }
 drawNav()
 try{
  if(TAB==='trips'&&savedShelf){p.replaceChildren(savedShelf);savedShelf=null}
  else ({trips:vTrips,pass:vPass,family:vFamily,kit:vKit})[TAB]()
 }catch(e){p.innerHTML='<div class="mcard">Something went wrong drawing this page. Pull down or reopen the app.</div>';try{console.warn(e)}catch(x){}}if(keep)p.scrollTop=top;else p.scrollTop=0;syncDot();lsSet('mt_tab',TAB)}
let softT=0;function soft(){if($('mlayer').childElementCount)return;cancelAnimationFrame(softT);softT=requestAnimationFrame(()=>render(true))}
const settingsKey=()=>`<button class="mgear" data-a="settings" aria-label="Settings"><span class="msync" id="msync"></span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></button>`
const head=(eyebrow,title,right)=>`<header class="mhead"><div><div class="mhi">${eyebrow}</div><h1>${title}</h1></div><div class="mhr">${right||''}${settingsKey()}</div></header>`;
function avatars(){const P=F.fam.people.slice(0,4);return P.length?`<div class="mav" aria-hidden="true">${P.map((p,i)=>`<i style="--h:${(i*67+12)%360}">${esc((p.name||'?').replace(/[^\p{L}\p{N}]/gu,'').slice(0,1).toUpperCase()||'•')}</i>`).join('')}</div>`:''}
function photos(t){const c=t.local.collage;if(c.length>=3)return `<div class="mph n3">${c.slice(0,3).map(p=>`<img src="${p.src}" alt="" loading="lazy">`).join('')}</div>`;if(c.length)return `<div class="mph"><img src="${c[0].src}" alt="" loading="lazy"></div>`;return `<div class="mph"><div class="mart">${(window.SCENES||{})[t.scene]||(window.SCENES||{}).sunset||''}</div></div>`}
function openUrl(t,d){return 'trip.html?t='+encodeURIComponent(t.id)+(Number.isInteger(d)?'&d='+d:'')}
function onThisDay(){const n=new Date(),md=String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0'),y=n.getFullYear();const out=[];
 TRIPS.forEach(t=>{if(t.sample)return;t.days.forEach(d=>{if(d.date.slice(5)===md&&+d.date.slice(0,4)<y)out.push({t,d,yrs:y-(+d.date.slice(0,4))})})});return out}
let TQ='',TF='all';
function stInfo(t){const tday=todayIso();
 if(t.status==='live'){const di=t.days.findIndex(d=>d.date===tday);return {cls:'live',pill:`● Live · day ${di+1} of ${t.days.length}`,short:'Live now',go:'Open today’s plan'}}
 if(t.status==='upcoming'){const dd=Math.round(dnum(t.start)-dnum(tday));return {cls:'soon',pill:`In ${dd} day${dd===1?'':'s'}`,short:`In ${dd} day${dd===1?'':'s'}`,go:'Get ready'}}
 return {cls:'done',pill:'Completed',short:'Completed',go:'Open memories'}}
function metaBits(t){const b=[`${t.days.length} days`,`${t.local.photos} photo${t.local.photos===1?'':'s'}`,`${Object.keys(t.places).length} places`];if(t.status==='upcoming')b.push(`Packing ${packPct(t)}%`);return b}
function stampFor(t){if(t.status!=='done')return'';const e=isoP(t.end);return `<span class="mstamp" aria-hidden="true">Completed<br><small>${MON[e.mo]} ${e.y}</small></span>`}
/* Glide: big photo cards in a sideways carousel */
function tripCard(t){if(t.status!=="done"&&t.id!=="andaman"&&!t.sample)return posterCard(t);const S=stInfo(t);
 return `<a class="mtrip" href="${esc(openUrl(t))}" aria-label="${esc(t.title)}">${photos(t)}<div class="mtop"><span class="mpill ${S.cls}">${S.pill}</span>${t.sample?'<span class="mpill">Sample</span>':''}</div>${stampFor(t)}
  <div class="mbot"><small>${esc(fmtRange(t.start,t.end))}</small><h2>${esc(t.title)}</h2><div class="mmeta">${metaBits(t).map(x=>`<span>${x}</span>`).join('')}</div><div class="mgo"><span>${S.go}</span><i aria-hidden="true">→</i></div></div></a>`}
/* Journal: editorial entries, photo above, serif title below */
function cardEntry(t){if(t.status!=="done"&&t.id!=="andaman"&&!t.sample)return posterCard(t);const S=stInfo(t);
 return `<a class="mentry" href="${esc(openUrl(t))}" aria-label="${esc(t.title)}"><div class="meimg">${photos(t)}${stampFor(t)}${t.status!=='done'?`<span class="mpill ${S.cls}">${S.pill}</span>`:''}</div>
  <div class="metx"><small>${esc(fmtRange(t.start,t.end))}${t.sample?' · Sample':''}</small><h2>${esc(t.title)}</h2><p>${metaBits(t).join(' · ')}</p><span class="melink">${S.go} <i aria-hidden="true">→</i></span></div></a>`}
/* Night Glass: bento tiles, the first one wide */
function cardTile(t,hero){if(t.status!=="done"&&t.id!=="andaman"&&!t.sample)return posterCard(t);const S=stInfo(t);
 return `<a class="mtile2${hero?' hero':''}" href="${esc(openUrl(t))}" aria-label="${esc(t.title)}">${photos(t)}<div class="mtop"><span class="mdot ${S.cls}">${S.short}</span>${t.sample?'<span class="mdot">Sample</span>':''}</div>
  <div class="mtb"><small>${esc(fmtRange(t.start,t.end))}</small><h2>${esc(t.title)}</h2>${hero?`<div class="mmeta">${metaBits(t).map(x=>`<span>${x}</span>`).join('')}</div><span class="mgo2">${S.go} <i aria-hidden="true">→</i></span>`:''}</div></a>`}
/* Pastel: a featured card, then compact rows */
function cardFeat(t){if(t.status!=="done"&&t.id!=="andaman"&&!t.sample)return posterCard(t);const S=stInfo(t);
 return `<a class="mfeat" href="${esc(openUrl(t))}" aria-label="${esc(t.title)}"><div class="mfi">${photos(t)}<span class="mpill ${S.cls}">${S.pill}</span>${t.sample?'<span class="mpill r">Sample</span>':''}</div>
  <div class="mft"><div><small>${esc(fmtRange(t.start,t.end))}</small><h2>${esc(t.title)}</h2><div class="mmeta">${metaBits(t).map(x=>`<span>${x}</span>`).join('')}</div></div><i class="marr" aria-hidden="true">→</i></div></a>`}
function cardRow(t){if(t.status!=="done"&&t.id!=="andaman"&&!t.sample)return posterCard(t);const S=stInfo(t);
 return `<a class="mrowc" href="${esc(openUrl(t))}" aria-label="${esc(t.title)}"><div class="mthumb">${photos(t)}</div><div class="mrt"><small class="${S.cls}">${S.short}${t.sample?' · Sample':''}</small><b>${esc(t.title)}</b><span>${esc(fmtRange(t.start,t.end))} · ${t.days.length} days</span></div><i class="marr" aria-hidden="true">→</i></a>`}
function tripMatches(t){if(TF==='live'&&t.status!=='live')return false;if(TF==='soon'&&t.status!=='upcoming')return false;if(TF==='done'&&t.status!=='done')return false;
 if(!TQ)return true;const q=TQ.toLowerCase();return (t.title+' '+t.short+' '+t.route+' '+Object.values(t.places).map(p=>p.n+' '+(p.st||'')).join(' ')+' '+t.days.map(d=>d.title).join(' ')).toLowerCase().includes(q)}
let featured=0
function posterCard(t,mini=false){
 const i=TripArt.world(t.id,t.def?.meta),status=stInfo(t),date=esc(fmtRange(t.start,t.end))
 return `<a class="travelPoster ${mini?'mini':'lead'}" style="--base:${TripArt.colors[i][0]}" href="${esc(openUrl(t))}"><div aria-hidden="true">${t.local.collage.length?photos(t):TripArt.art(i)}</div><small>${mini?date:esc(status.pill)}</small><strong>${esc(t.title)}</strong>${mini?'<i>→</i>':`<span>${date}　·　${t.days.length} days</span><b>Open trip　→</b>`}</a>`
}
function calendar(list){
 const pos=((featured%list.length)+list.length)%list.length
 const more=list.filter((_,j)=>j!==pos)
 return `<div class="collection"><div class="calTitle"><h1>${list.some(t=>t.status==='live')?'Your trips':'Upcoming trips'}</h1>${more.length?'<button data-step="-1" aria-label="Previous trip">←</button><button data-step="1" aria-label="Next trip">→</button>':''}</div>${posterCard(list[pos])}${more.length?`<div class="calMore">More on the calendar <small>${String(more.length).padStart(2,'0')}</small></div><div class="calGrid">${more.map(t=>posterCard(t,true)).join('')}</div>`:''}</div>`
}
function drawCards(){const el=$('mcards');if(!el)return;const order={live:0,upcoming:1,done:2};
 const real=TRIPS.some(t=>!t.sample&&t.id!=='andaman');
 const list=TRIPS.filter(t=>(!t.sample||!real&&!F.hidden.ids.includes(t.id))&&(!t.sample||TF==='all'&&!TQ)&&tripMatches(t)).sort((a,b)=>(a.sample?1:0)-(b.sample?1:0)||order[a.status]-order[b.status]||(a.status==='done'?(a.start>b.start?-1:1):(a.start<b.start?-1:1))||(a.sample?1:0)-(b.sample?1:0));
 const ui=(window.MTP&&window.MTP.cur().ui)||'journal';
 const upcoming=list.filter(t=>t.status!=='done'&&!t.sample&&t.id!=='andaman')
 if(upcoming.length){
  el.className='posterShelf'
  const history=list.filter(t=>!upcoming.includes(t))
  el.innerHTML=calendar(upcoming)+(history.length?`<div class="calMore">Memories</div><div class="mfeed">${history.map(cardEntry).join('')}</div>`:'')
  return
 }
 if(!list.length){el.className='mcards';el.innerHTML=`<div class="mcard mempty">${TQ?'No trip matches “'+esc(TQ)+'”.':'Nothing here yet.'}</div>`;return}
 if(ui==='journal'){el.className='mfeed';el.innerHTML=list.map(cardEntry).join('')}
 else if(ui==='glass'){el.className='mbento';el.innerHTML=list.map((t,i)=>cardTile(t,i===0)).join('')}
 else if(ui==='pastel'){el.className='mpastel';el.innerHTML=cardFeat(list[0])+(list.length>1?`<div class="msec"><h2>More trips</h2><span>${list.length-1}</span></div><div class="mrows">${list.slice(1).map(cardRow).join('')}</div>`:'')}
 else{el.className='mcar'+(list.length===1?' one':'');el.innerHTML=list.map(tripCard).join('')}}
function firstName(){const a=F.fam.people.find(p=>p&&p.role==='adult'&&p.name);return a?a.name.split(' ')[0]:''}
function vTrips(){const P=passport(),nm=firstName(),now=new Date(),hr=now.getHours(),ui=(window.MTP&&window.MTP.cur().ui)||'journal';
 const greet=nm?(hr<12?'Good morning, ':hr<17?'Good afternoon, ':'Good evening, ')+nm:'Welcome back';
 const dl=now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 let h=ui==='journal'?head(esc(dl),'Kiki Adventures',avatars())+`<p class="mdek">${esc(greet)}. Every trip we have taken and the ones to come.</p>`
  :ui==='pastel'?head(esc(greet)+' 👋','Where to next?',avatars())
  :ui==='glass'?head(esc(greet),'Kiki Adventures',avatars())
  :head(esc(greet),'Kiki Adventures',avatars());
 const posters=TRIPS.some(t=>t.status!=='done'&&t.id!=='andaman'&&!t.sample)
 if(posters)h=`<div class="brandLine"><strong><img src="icon-192.png" alt="">Kiki Adventures</strong><button class="kidsKey" data-a="kids">✦ Kids Mode</button><button data-find="1" aria-label="Find trips" aria-expanded="${!!TQ||TF!=='all'}"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg></button>${settingsKey()}</div><div id="findTrips" ${TQ||TF!=='all'?'':'hidden'}>`
 if(!posters&&installNeeded())h+=`<div class="mcard"><b>Add Kiki Adventures to your Home Screen.</b> In Safari tap Share, then Add to Home Screen. It opens full screen and works with no signal. <button class="mlink" data-a="hint">Got it</button></div>`;
 h+=`<label class="msearch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="mq" type="search" placeholder="Search trips, places, days" value="${esc(TQ)}" autocomplete="off" aria-label="Search trips"></label>`;
 h+=`<div class="mchips" role="group" aria-label="Filter trips">${[['all','All'],['live','Live'],['soon','Coming up'],['done','Completed']].map(([k,l])=>`<button data-tf="${k}" aria-pressed="${TF===k}">${l}</button>`).join('')}</div>`;
 if(posters)h+=(SHELF.length?'<button class="mlink" data-weekend="1">Browse weekends →</button>':'')+'</div>'
 h+=`<div id="mcards" class="mcar"></div>`;
 const past=P.trips>0,upcoming=TRIPS.filter(t=>!t.sample&&t.status!=='done')
 const metrics=past?[[P.trips,'Trips'],[P.days,'Days away'],[P.photos,'Photos'],[P.km.toLocaleString(),'km travelled']]:[[upcoming.length,'Trips'],[upcoming.reduce((n,t)=>n+t.days.length,0),'Days planned'],[upcoming.reduce((n,t)=>n+t.local.photos,0),'Photos'],[new Set(upcoming.flatMap(t=>Object.values(t.places||{}).map(p=>p.n))).size,'Places']]
 h+=`<section class="travelTotals"><div class="statTitle"><h2>${past?'Travel highlights':'On the horizon'}</h2><button data-tab="pass">Passport →</button></div><div class="metrics">${metrics.map(([v,l],i)=>`<div><i>${Studio.icon(['flight','calendar','photo','route'][i])}</i><b>${esc(String(v))}</b><small>${l}</small></div>`).join('')}</div></section>`
 if(SHELF.length)h+=shelfHtml();
 const otd=onThisDay();if(otd.length){const o=otd[0],img=(o.t.local.collage[0]||{}).src;h+=`<a class="motd" href="${esc(openUrl(o.t,o.d.n))}">${img?`<img src="${img}" alt="">`:''}<div><span class="mtag gold">On this day · ${o.yrs} year${o.yrs>1?'s':''} ago</span><b>${esc(o.d.title)}</b><small>${esc(o.t.title)}</small></div></a>`}
 h+=`<section class="journeyInvite"><div><small>NEXT ADVENTURE</small><h2>Where to next?</h2><p>Bring your itinerary into Kiki Adventures.</p><button data-a="import">＋ Import a trip file</button></div><aside aria-hidden="true">${TripArt.art(3)}</aside></section>`
 if(installNeeded())h+=`<div class="installTip">${Studio.icon('screen')}<span>For offline access, tap Share → Add to Home Screen.</span><button data-a="hint" aria-label="Dismiss">×</button></div>`
 $('mpane').innerHTML=h;drawCards()}

/* ---------------- weekend road trips: ready-made plans that become a dated trip when you pick a weekend ---------------- */
const WK_HOL=[['2027-03-26','Good Friday long weekend'],['2027-04-17','Mahavir Jayanti long weekend (Sat–Mon)']];
function wkPlanned(tid){return TRIPS.filter(t=>t.src==='import'&&t.id.indexOf(tid+'-')===0)}
function shelfHtml(){return `<div class="msec"><h2>Weekend road trips</h2><span>ready to go</span></div><div class="mshelf">${SHELF.map(w=>{const M=w.meta||{},pl=wkPlanned(w.id).filter(t=>t.status!=='done');
  return `<div class="mwk"><div class="mwkart">${(window.SCENES||{})[M.heroScene]||''}</div><div class="mwkb"><small>${esc(w.nd+' days · best '+(w.best||''))}</small><b>${esc(M.title||'')}</b><span>${esc(w.note||'')}</span>
  ${pl.length?pl.map(t=>`<div class="mwkp"><a href="${esc(openUrl(t))}">Planned: ${esc(fmtRange(t.start,t.end))}</a><button class="mlink" data-a="wkdel" data-id="${esc(t.id)}">Remove</button></div>`).join(''):''}
  <button class="mbtn ghost" data-a="wkpick" data-id="${esc(w.id)}">${pl.length?'Pick another weekend':'Pick a weekend'}</button></div></div>`}).join('')}</div>`}
function nextSats(n){const out=[];const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+((6-d.getDay()+7)%7||7));for(let i=0;i<n;i++){out.push(d.toISOString().slice(0,10));d.setDate(d.getDate()+7)}return out}
function wkSheet(id){const w=SHELF.find(x=>x.id===id);if(!w)return;const t=todayIso();
 const opts=nextSats(4).map(x=>[x,'Sat '+fmtD(x)]).concat(WK_HOL.filter(([x])=>x>t).map(([x,l])=>[x,l+' · '+fmtD(x)]));
 sheet(`<h2>${esc((w.meta||{}).title||'')}</h2><p class="mnote" style="margin:0">${esc(w.nd)} days, best ${esc(w.best||'')}. Choose the first day; the plan, map and packing list are set for those dates and shared with your partner.</p>
  <div class="mthemes" role="group" aria-label="Quick picks">${opts.map(([x,l])=>`<button data-wkd="${x}">${esc(l)}</button>`).join('')}</div>
  <label class="mfield">First day<input class="min" id="wkd" type="date" min="${t}" value="${opts[0][0]}"></label><div class="merr" id="wke" hidden></div>
  <button class="mbtn" data-a="wkgo" data-id="${esc(id)}">Add this trip</button>`)}
async function wkAdd(id){const w=SHELF.find(x=>x.id===id),d=($('wkd')||{}).value||'',p=isoP(d),err=m=>{const e=$('wke');if(e){e.textContent=m;e.hidden=false}};if(!w)return;
 if(!p||d<todayIso()){err('Pick a date from today onwards.');return}
 const def=JSON.parse(JSON.stringify(w));['tpl','nd','best','note'].forEach(k=>delete def[k]);def.id=w.id+'-'+d.replace(/-/g,'');
 if(TRIPS.some(t=>t.id===def.id)){err('This trip is already planned for that day.');return}
 def.days.forEach((x,i)=>{x.date=new Date(Date.UTC(p.y,p.mo,p.d+i)).toISOString().slice(0,10);(x.items||[]).forEach(it=>it.id=String(it.id))});
 def.meta.range='';delete def.meta.range;
 F.trips.list=F.trips.list.filter(x=>x&&x.id!==def.id);F.trips.list.push(def);await dset('mytrips','kv','tripdef:'+def.id,await seal(def));await change('trips');close();await refreshTrips();render(true);toast('Added: '+def.meta.title+' from '+fmtD(d))}
async function wkDel(id){F.trips.list=F.trips.list.filter(x=>x&&x.id!==id);await change('trips');await refreshTrips();render(true);toast('Removed from your trips')}
function packPct(t){try{const st=t.local.state;if(!st||!t.def)return 0;const ess=t.def.ess||[];let tot=0,n=0;const off=(t.def.todo||[]).length;ess.forEach(([a,b],si)=>(b||[]).forEach((_,i)=>{tot++;if(st.syn.chk[(si+off)+'-'+i])n++}));(st.syn.meta&&st.syn.meta.lists||[]).forEach(l=>(l.items||[]).forEach((_,i)=>{tot++;if(st.syn.chk['k'+String(l.id).replace(/[^\w-]/g,'')+'-'+i])n++}));return tot?Math.round(100*n/tot):0}catch(e){return 0}}
function installNeeded(){try{const sa=window.navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);return !sa&&lsGet('mt_nohint','')!=='1'}catch(e){return false}}
function vPass(){const P=passport(),names=F.fam.people.map(p=>p.name).slice(0,4).join(' · ');
 let h=head('Every trip, all together','Passport');
 h+=`<section class="mbook"><div class="mbk1"><small>Family travel passport</small><b>KIKI ADVENTURES</b><span>${esc(names||'Our family')}</span></div><div class="mbk2">${[[P.trips,'trips'],[P.days,'days away'],[Object.keys(P.places).length,'places'],[P.km.toLocaleString('en-IN'),'km travelled'],[P.flights,'flights'],[P.ferries,'ferries'],[P.nights,'nights away'],[P.photos,'photos']].map(([v,l])=>`<div><b>${esc(String(v))}</b><small>${l}</small></div>`).join('')}</div></section>`;
 const m=mapSvg();if(m)h+=`<div class="msec"><h2>Where we have been</h2><span>${P.states.size} state${P.states.size===1?'':'s'} and territories</span></div><div class="mcard mmapc">${m}<p class="mnote">Straight-line distance between the places on each trip, so real road and air distance is a bit more.</p></div>`;
 h+=`<div class="msec"><h2>Stamps</h2></div><div class="mstamps">${TRIPS.filter(t=>!t.sample).map((t,i)=>`<a class="mst ${t.status}" href="${openUrl(t)}" style="--r:${[-8,6,-3,9,-6][i%5]}deg"><small>${esc(MON[isoP(t.start).mo].toUpperCase())} ${isoP(t.start).y}</small><b>${esc(t.short)}</b><span>${t.status==='done'?'VISITED':t.status==='live'?'NOW':'SOON'}</span></a>`).join('')}</div>`;
 h+=`<div class="msec"><h2>Badges</h2><span>${P.badges.filter(b=>b.ok).length} of ${P.badges.length}</span></div><div class="mbadges">${P.badges.map(b=>`<div class="mbg${b.ok?' ok':''}"><i>${b.e}</i><b>${esc(b.n)}</b><small>${esc(b.why)}</small></div>`).join('')}</div>`;
 const facts=[];if(P.earliest)facts.push(['Earliest alarm',P.earliest.t+' · '+P.earliest.trip]);if(P.busiest)facts.push(['Busiest day',P.busiest.n+' plans · '+P.busiest.d]);facts.push(['Beaches visited',String(P.beaches)]);facts.push(['Spent on trips',inr(P.spent)]);
 const kids=F.fam.people.filter(p=>p.role==='child'&&p.dob);kids.forEach(k=>{const ages=TRIPS.filter(t=>!t.sample&&t.status!=='upcoming').map(t=>[t.short,ageOn(k.dob,t.start)]).filter(x=>x[1]!=null);if(ages.length)facts.push([k.name+' on our trips',ages.map(a=>a[0]+' at '+a[1]).join(' · ')])});
 h+=`<div class="msec"><h2>Fun facts</h2></div><div class="mcard mfacts">${facts.map(f=>`<div><small>${esc(f[0])}</small><b>${esc(f[1])}</b></div>`).join('')}</div>`;
 $('mpane').innerHTML=h}
const ROLES=[['adult','Adult'],['child','Child'],['baby','Baby'],['senior','Senior']];
function pDesc(p){
 if(p.dob){const a=ageOn(p.dob);if(a===0||p.role==='baby'){const m=monthsOn(p.dob);return m!=null?m+' month'+(m===1?'':'s')+' old':''}return a!=null?a+' years old':''}return (ROLES.find(r=>r[0]===p.role)||['','Adult'])[1]}
function kidsMenu(){
 const trips=TRIPS.filter(t=>!t.sample&&t.status!=='done'&&t.id!=='andaman')
 sheet(`<h2>Kids Mode</h2><p class="mnote">${trips.length?'Pick a trip to play its 3D adventure.':'Games appear here when you have an upcoming trip.'}</p><div class="gameShelf">${trips.map(t=>`<a class="scenic" href="${esc(openUrl(t))}&amp;kids=1">${TripArt.art(TripArt.world(t.id,t.def?.meta))}<b>${esc(t.title)}</b><span>Play ▶︎</span></a>`).join('')}</div>`)
}
function vFamily(){let h=head('','Family')
 h+=`<button class="scenic" data-a="kids">${TripArt.art(2)}<b>Kids Mode<small>Explore your trips in 3D</small></b><span>Play ▶︎</span></button>
 <div class="msec"><h2>Travellers</h2><button class="mlink" data-a="person" data-i="-1">＋ Add</button></div>
 <div class="mpeople roster">${F.fam.people.map((p,i)=>`<button class="mperson" data-a="person" data-i="${i}"><i style="--h:${(i*68+17)%360}">${esc((p.name||'?').slice(0,1).toUpperCase())}</i><b>${esc(p.name)}</b><small>${esc(pDesc(p))}</small>${Studio.icon('next')}</button>`).join('')}</div>`
 const alerts=docAlerts();if(alerts.length)h+=`<div class="mcard malert">${alerts.map(a=>`<div class="${a[0]}"><b>${esc(a[1])}</b><small>${esc(a[2])}</small></div>`).join('')}</div>`;
 const ids=Object.keys(F.vault.docs).filter(k=>!F.vault.docs[k].del).sort((a,b)=>(F.vault.docs[a].name||'').localeCompare(F.vault.docs[b].name||''));
 h+=`<div class="msec"><h2>Documents vault</h2><span>${ids.length}</span></div><div class="mcard mvault">${ids.length?ids.map(id=>{const d=F.vault.docs[id],has=!!VPH[id];return `<button class="mdoc" data-a="vdoc" data-id="${esc(id)}"><i>${d.pdf?'PDF':'IMG'}</i><span><b>${esc(d.name||'Document')}</b><small>${esc([d.owner,d.exp?'expires '+fmtD(d.exp):'',d.from?'from '+d.from:'',has?'':d.local?'only on the other phone (too big to share)':'not on this phone yet'].filter(Boolean).join(' · '))}</small></span></button>`}).join(''):'<p class="mnote" style="margin:0 0 8px">Keep IDs, insurance and health records available offline across trips.</p>'}<div class="mrow" style="margin-top:8px"><button class="mbtn" data-a="vadd">＋ Add document</button><button class="mbtn ghost" data-a="anvault">From Andaman</button></div></div>`;
 h+=`<p class="mnote">Everything here is encrypted with your passphrase and shared only with your partner’s phone.</p>`;
 $('mpane').innerHTML=h}
function docAlerts(){const out=[],t=todayIso(),next=TRIPS.filter(x=>x.status==='upcoming'&&!x.sample).sort((a,b)=>a.start<b.start?-1:1)[0];
 for(const id in F.vault.docs){const d=F.vault.docs[id];if(d.del||!d.exp)continue;const left=dnum(d.exp)-dnum(t);
  if(left<0)out.push(['bad',(d.name||'A document')+' has expired',(d.owner?d.owner+' · ':'')+'expired '+fmtD(d.exp)]);
  else if(next&&dnum(d.exp)<dnum(next.end)+183)out.push(['warn',(d.name||'A document')+' expires within 6 months of '+next.short,'Expires '+fmtD(d.exp)+'. Many countries need 6 months of passport validity.']);
  else if(left<120)out.push(['warn',(d.name||'A document')+' expires soon','Expires '+fmtD(d.exp)])}
 return out}
function kitMark(name){
 const [h,path]=[
 [/document|money|passport/i,36,'M5 3h14v18H5z M9 16h6 M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
 [/health|medical/i,352,'M3 6h18v15H3z M9 6V3h6v3 M12 10v7 M8.5 13.5h7'],
 [/beach|island/i,184,'M3 11a9 8 0 0 1 18 0z M12 11v7q0 5-4 2 M8 11q1-7 4-8 3 1 4 8'],
 [/kids|child/i,274,'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'],
 [/tech|elec|charg/i,212,'M14 2L4 14h7l-1 8 10-12h-7z'],
 [/cloth|wear/i,320,'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z'],
 [/./,146,'M3 7h18v14H3z M9 7V3h6v4 M7 7v14 M17 7v14']
 ].find(([re])=>re.test(name||'List')).slice(1)
 return `<i style="--h:${h}"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg></i>`
}
function vKit(){let h=head('','Travel kit')
 h+=`<button class="scenic" data-a="tpl" data-i="-1">${TripArt.art(0)}<b>Packing lists<small>${F.kit.templates.length} reusable lists</small></b><span>＋ New</span></button>
 <div class="mkit roster">${F.kit.templates.map((t,i)=>`<button class="mkt" data-a="tpl" data-i="${i}">${kitMark(t.name)}<b>${esc(t.name)}</b><small>${t.items.length} items</small>${Studio.icon('next')}</button>`).join('')}</div>
 <p class="mnote">Open Lists in a trip to use a packing list.</p>`;
 h+=`<div class="msec"><h2>Currency helper</h2></div><div class="mcard mcur"><div class="mcr"><input class="min" id="cxa" type="number" inputmode="decimal" value="100" aria-label="Amount"><select class="min" id="cxc" aria-label="Currency">${['USD','EUR','GBP','AED','SGD','THB','MYR','LKR','NPR','JPY','AUD'].map(c=>`<option${c===lsGet('mt_cxc','USD')?' selected':''}>${c}</option>`).join('')}</select></div><b id="cxo">${cxOut()}</b><small id="cxs">${cxStamp()}</small></div>`;
 $('mpane').innerHTML=h;rates()}
function curRates(){try{return JSON.parse(lsGet('mt_rates','null'))}catch(e){return null}}
function cxOut(){const R=curRates(),a=+(($('cxa')||{}).value||100),c=($('cxc')||{}).value||lsGet('mt_cxc','USD');const r=R&&R.r&&R.r[c];return r?`${a.toLocaleString('en-IN')} ${c} ≈ ${inr(a*r)}`:'Connect once to fetch exchange rates'}
function cxStamp(){const R=curRates();return R?'Rates from the European Central Bank via frankfurter.app, saved '+new Date(R.t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''}
async function rates(){try{const R=curRates();if(R&&Date.now()-R.t<12*3600e3||!navigator.onLine)return;const ac=new AbortController(),to=setTimeout(()=>ac.abort(),8000);const r=await fetch('https://api.frankfurter.app/latest?from=INR',{signal:ac.signal,cache:'no-store'});clearTimeout(to);if(!r.ok)return;const j=await r.json();if(!j||!j.rates)return;const o={t:Date.now(),r:{}};for(const k in j.rates){const v=+j.rates[k];if(v>0)o.r[k]=Math.round(10000/v)/10000}lsSet('mt_rates',JSON.stringify(o));if($('cxo')){$('cxo').textContent=cxOut();$('cxs').textContent=cxStamp()}}catch(e){}}

/* ---------------- sheets ---------------- */
function personSheet(i){const p=i>=0?F.fam.people[i]:{name:'',role:'adult'};
 sheet(`<h2>${i>=0?'Edit':'Add'} a person</h2><label>Name<input class="min" id="pn" maxlength="40" value="${esc(p.name)}" autocomplete="off"></label>
 <label>Who<select class="min" id="pr">${ROLES.map(([k,l])=>`<option value="${k}"${p.role===k?' selected':''}>${l}</option>`).join('')}</select></label>
 <label id="pdl">Date of birth<input class="min" id="pd" type="date" value="${esc(p.dob||'')}"></label>
 <label>Blood group<input class="min" id="pb" maxlength="6" value="${esc(p.blood||'')}" placeholder="e.g. B+"></label>
 <label>Health notes<textarea class="min" id="pt" maxlength="300" placeholder="Allergies, medicines, doctor’s number">${esc(p.notes||'')}</textarea></label>
 <div class="merr" id="pe" hidden></div>
 <div class="mrow"><button class="mbtn" data-a="psave" data-i="${i}">Save</button><button class="mbtn plain" data-a="close">Cancel</button></div>${i>=0?`<button class="mbtn bad" data-a="pdel" data-i="${i}">Remove ${esc(p.name)}</button>`:''}`)}
async function personSave(i){const name=($('pn').value||'').trim().slice(0,40),role=$('pr').value,dt=$('pd').value;if(!name){const e=$('pe');e.textContent='Add a name.';e.hidden=false;return}
 const p=Object.assign({},i>=0?F.fam.people[i]:{id:'p'+Date.now().toString(36)},{name,role,blood:($('pb').value||'').trim().slice(0,6),notes:($('pt').value||'').trim().slice(0,300)});
 p.dob=isoP(dt)?dt:'';delete p.due;
 if(i>=0)F.fam.people[i]=p;else F.fam.people.push(p);F.fam.edited=1;await change('fam');close();render(true);toast('Saved')}
let armed=null;function arm(b,key,label){if(armed===key)return true;armed=key;const t=b.textContent;b.textContent=label;setTimeout(()=>{if(armed===key){armed=null;try{b.textContent=t}catch(e){}}},3500);return false}
async function personDel(i,b){const p=F.fam.people[i];if(!p||!arm(b,'p'+i,'Tap again to remove'))return;F.fam.people.splice(i,1);F.fam.edited=1;await change('fam');close();render(true);toast('Removed')}
function tplSheet(i){const t=i>=0?F.kit.templates[i]:{name:'',items:[]};
 sheet(`<h2>${i>=0?'Edit list':'New list'}</h2><label>List name<input class="min" id="tn" maxlength="50" value="${esc(t.name)}"></label>
 <label>Items, one per line<textarea class="min tall" id="ti" maxlength="4000">${esc(t.items.join('\n'))}</textarea></label><div class="merr" id="te" hidden></div>
 <div class="mrow"><button class="mbtn" data-a="tsave" data-i="${i}">Save</button><button class="mbtn plain" data-a="close">Cancel</button></div>${i>=0?`<button class="mbtn bad" data-a="tdel" data-i="${i}">Delete this list</button>`:''}`,'tall')}
async function tplSave(i){const name=($('tn').value||'').trim().slice(0,50),items=($('ti').value||'').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,80).map(x=>x.slice(0,120));
 if(!name||!items.length){const e=$('te');e.textContent=!name?'Give the list a name.':'Add at least one item.';e.hidden=false;return}
 const t=Object.assign({},i>=0?F.kit.templates[i]:{id:'t'+Date.now().toString(36)},{name,items});if(i>=0)F.kit.templates[i]=t;else F.kit.templates.push(t);await change('kit');close();render(true);toast('Saved')}
async function tplDel(i,b){if(!F.kit.templates[i]||!arm(b,'t'+i,'Tap again to delete'))return;F.kit.templates.splice(i,1);await change('kit');close();render(true);toast('Deleted')}
function vaddSheet(){sheet(`<h2>Add a family document</h2><p class="mnote" style="margin:0">A PDF or a photo. It is encrypted and shared with your partner when it is small enough, and it opens with no signal.</p>
 <label>Name<input class="min" id="vn" maxlength="60" placeholder="e.g. Kiana Aadhaar"></label>
 <label>Whose<select class="min" id="vo"><option value="">Family</option>${F.fam.people.map(p=>`<option>${esc(p.name)}</option>`).join('')}</select></label>
 <label>Expiry date (optional)<input class="min" id="ve" type="date"></label>
 <div class="merr" id="vx" hidden></div><div class="mrow"><button class="mbtn" data-a="vpick">Choose the file</button><button class="mbtn plain" data-a="close">Cancel</button></div>`)}
function vpick(){const name=($('vn').value||'').trim(),owner=$('vo').value,exp=$('ve').value;const pk=document.createElement('input');pk.type='file';pk.accept='application/pdf,image/*';pk.style.display='none';document.body.appendChild(pk);
 pk.onchange=()=>{const f=pk.files&&pk.files[0];setTimeout(()=>pk.remove(),300);if(!f)return;const isPdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name);
  const fin=async url=>{const id='vault-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);const nm=(name||String(f.name||'Document').replace(/\.[^.]+$/,'')).replace(/[;,]/g,' ').slice(0,60);
   url=url.replace(/^(data:[^;,]+)(;name=[^;,]*)?(;base64,)/,'$1;name='+encodeURIComponent(nm)+'$3');VPH[id]=url;await dset('mytrips','ph',id,url);
   const big=url.length>700000;F.vault.docs[id]={name:nm,owner,exp:isoP(exp)?exp:'',pdf:isPdf,at:Date.now(),local:big?DEV:''};await change('vault');if(!big)queuePh(id);close();render(true);toast(big?'Saved on this phone only (too big to share)':'Saved and shared')};
  const r=new FileReader();r.onerror=()=>toast('Could not read that file');
  if(isPdf){if(f.size>10e6){toast('That PDF is over 10 MB');return}r.onload=()=>{let u=String(r.result||'');if(!u.startsWith('data:application/pdf'))u=u.replace(/^data:[^;,]*/,'data:application/pdf');fin(u)};r.readAsDataURL(f)}
  else{r.onload=()=>{const im=new Image();im.onerror=()=>toast('That file is not a photo or PDF');im.onload=()=>{let w=Math.min(1800,im.width),q=.8,u;const cv=document.createElement('canvas');for(let i=0;i<8;i++){cv.width=w;cv.height=Math.max(1,Math.round(im.height*w/im.width));const x=cv.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,cv.width,cv.height);u=cv.toDataURL('image/jpeg',q);if(u.length<=640000)break;w=Math.round(w*.85);q=Math.max(.5,q-.05)}fin(u)};im.src=r.result};r.readAsDataURL(f)}};
 pk.click()}
let vurls=[];
async function vdocView(id){const d=F.vault.docs[id]||{},u=VPH[id];vurls.forEach(x=>URL.revokeObjectURL(x));vurls=[];
 $('mlayer').innerHTML=`<div class="mview"><header><button class="mbtn ghost" data-a="close">Close</button><b>${esc(d.name||'Document')}</b><button class="mbtn plain" data-a="vdel" data-id="${esc(id)}">Delete</button></header><div class="mvc" id="mvc">${u?'<p class="mnote">Opening…</p>':'<p class="mnote">This document has not reached this phone yet. Open the app with a connection on both phones.</p>'}</div><p class="mnote" style="text-align:center">${esc([d.owner,d.exp?'Expires '+fmtD(d.exp):''].filter(Boolean).join(' · '))}</p></div>`;
 if(!u)return;const vc=$('mvc');try{vc.innerHTML='';if(/^data:application\/pdf/i.test(u)&&(window.pdfjsLib||(await window.needScript("pdf.min.js")&&window.pdfjsLib))){const b=atob(u.slice(u.indexOf(',')+1)),bytes=new Uint8Array(b.length);for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);
  pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';const pdf=await pdfjsLib.getDocument({data:bytes}).promise;const dpr=Math.min(window.devicePixelRatio||2,3);
  for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i);const base=pg.getViewport({scale:1});const s=Math.min(3,(Math.min(innerWidth-24,900)*dpr*1.4)/base.width);const vp=pg.getViewport({scale:s});const cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);vc.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}}
 else{const im=new Image();im.src=u;im.alt='';vc.appendChild(im)}}catch(e){vc.innerHTML='<p class="mnote">Could not open this file.</p>'}}
async function vdel(id,b){if(!arm(b,'v'+id,'Tap again'))return;F.vault.docs[id]={del:true,at:Date.now()};delete VPH[id];await dset('mytrips','ph',id,undefined);await change('vault');queuePh(id,true);close();render(true);toast('Deleted')}
function importSheet(){sheet(`<h2>Import a trip file</h2><p class="mnote" style="margin:0">Normally Claude adds new trips here for you. If Claude gave you a trip file instead (it ends in .mytrip), choose it here. It is checked, encrypted and shared with your partner.</p><div class="merr" id="ie" hidden></div><div class="mrow"><button class="mbtn" data-a="ipick">Choose the trip file</button><button class="mbtn plain" data-a="close">Cancel</button></div>`)}
function ipick(){const pk=document.createElement('input');pk.type='file';pk.accept='.mytrip,.json,.bin,application/json,application/octet-stream';pk.style.display='none';document.body.appendChild(pk);
 pk.onchange=async()=>{const f=pk.files&&pk.files[0];setTimeout(()=>pk.remove(),300);if(!f)return;const err=m=>{const e=$('ie');if(e){e.textContent=m;e.hidden=false}else toast(m)};
  if(f.size>3e6){err('That file is too big to be a trip file.');return}
  try{const u8=new Uint8Array(await f.arrayBuffer());let def=null;try{def=JSON.parse(td.decode(await openBytes(u8)))}catch(e){}
   if(!def||!Array.isArray(def.days)){err('This is not a trip file made for this app, or it was made with a different passphrase.');return}
   const s=summarise(def,'import');if(!s){err('The trip file has no dated days.');return}
   if(s.id==='andaman'||TRIPS.some(t=>t.id===s.id&&t.src!=='import')){err('A trip with this name is already in the app.');return}
   def.id=s.id;if((await seal(def)).length>700000){err('This trip file is too big to share between phones. Ask Claude to add it to the app instead.');return}
   F.trips.list=F.trips.list.filter(x=>x&&x.id!==s.id);F.trips.list.push(def);await dset('mytrips','kv','tripdef:'+s.id,await seal(def));await change('trips');close();await refreshTrips();toast('Trip added: '+s.title)}
  catch(e){err('Could not read that file.')}};pk.click()}
const SW_COL={orchid:['#f5e9f6','#873685'],cosmos:['#10152c','#ffbc68'],fjord:['#e3f2f4','#00607a'],sand:['#f7ecda','#b74521'],paper:['#F5F0E6','#C64F33'],sepia:['#F1E6D2','#9C4A1F'],ink:['#14171D','#F07A5C'],mono:['#FFFFFF','#121212'],ocean:['#EDF3F5','#0E6E87'],coral:['#F6EFEA','#D44E2A'],midnight:['#1A1B1F','#FFFFFF'],ember:['#121214','#F26A2E'],aurora:['#0D1514','#2FD3B7'],violet:['#120F1A','#9B7BFF'],sky:['#E6F0F3','#2F7F95'],mint:['#E7F2EB','#2A7F5E'],blush:['#F7EAEC','#B84865'],dusk:['#17202A','#7FC4D6']};
const LOOKPV={
 journal:`<svg viewBox="0 0 120 92"><rect width="120" height="92" fill="#F5F0E6"/><rect x="8" y="7" width="40" height="3" fill="#8a8170"/><rect x="8" y="13" width="58" height="8" rx="1" fill="#1C2230"/><rect x="8" y="26" width="104" height="1" fill="#1C2230"/><rect x="8" y="31" width="104" height="44" rx="5" fill="#FFFDF8" stroke="#E6DDCC"/><rect x="8" y="31" width="104" height="24" rx="5" fill="#7B6CA8"/><rect x="83" y="34" width="24" height="9" rx="2" fill="#C64F33" transform="rotate(-8 95 38)"/><rect x="13" y="59" width="22" height="2.5" fill="#C64F33"/><rect x="13" y="64" width="62" height="5" rx="1" fill="#1C2230"/><rect x="0" y="80" width="120" height="12" fill="#FFFDF8"/><rect x="0" y="80" width="120" height=".8" fill="#E6DDCC"/><rect x="18" y="80" width="12" height="2" fill="#C64F33"/><circle cx="24" cy="86" r="2.4" fill="#1C2230"/><circle cx="48" cy="86" r="2.4" fill="#9a9387"/><circle cx="72" cy="86" r="2.4" fill="#9a9387"/><circle cx="96" cy="86" r="2.4" fill="#9a9387"/></svg>`,
 glide:`<svg viewBox="0 0 120 92"><defs><linearGradient id="pg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f8fa8"/><stop offset="1" stop-color="#c9a27c"/></linearGradient></defs><rect width="120" height="92" fill="#EFEFEF"/><rect x="8" y="8" width="44" height="7" rx="2" fill="#121212"/><rect x="8" y="20" width="70" height="7" rx="3.5" fill="#fff"/><rect x="8" y="32" width="78" height="46" rx="9" fill="url(#pg1)"/><rect x="90" y="32" width="30" height="46" rx="9" fill="#a88d74"/><rect x="14" y="66" width="66" height="8" rx="4" fill="rgba(255,255,255,.45)"/><circle cx="76" cy="70" r="3" fill="#fff"/><rect x="0" y="80" width="120" height="12" rx="6" fill="#141414"/><circle cx="26" cy="86" r="4.5" fill="#fff"/><circle cx="50" cy="86" r="2" fill="#8F8F94"/><circle cx="72" cy="86" r="2" fill="#8F8F94"/><circle cx="94" cy="86" r="2" fill="#8F8F94"/></svg>`,
 glass:`<svg viewBox="0 0 120 92"><defs><radialGradient id="pg2" cx=".85" cy="0" r=".8"><stop offset="0" stop-color="#F26A2E" stop-opacity=".55"/><stop offset="1" stop-color="#F26A2E" stop-opacity="0"/></radialGradient></defs><rect width="120" height="92" fill="#121214"/><rect width="120" height="92" fill="url(#pg2)"/><rect x="8" y="8" width="44" height="7" rx="2" fill="#F5F5F7"/><rect x="8" y="20" width="104" height="30" rx="7" fill="#3a2b35" stroke="rgba(255,255,255,.18)"/><rect x="13" y="41" width="22" height="5" rx="2.5" fill="#F26A2E"/><rect x="8" y="54" width="50" height="22" rx="6" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.15)"/><rect x="62" y="54" width="50" height="22" rx="6" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.15)"/><circle cx="16" cy="61" r="3.5" fill="#F26A2E" opacity=".7"/><circle cx="70" cy="61" r="3.5" fill="#F26A2E" opacity=".7"/><rect x="0" y="80" width="120" height="12" fill="#1b1b1f"/><circle cx="24" cy="85" r="2.6" fill="#F26A2E"/><circle cx="24" cy="90" r="1" fill="#F26A2E"/><circle cx="48" cy="86" r="2.4" fill="#777"/><circle cx="72" cy="86" r="2.4" fill="#777"/><circle cx="96" cy="86" r="2.4" fill="#777"/></svg>`,
 pastel:`<svg viewBox="0 0 120 92"><rect width="120" height="92" fill="#E6F0F3"/><rect x="8" y="8" width="54" height="7" rx="2" fill="#1B2B33"/><rect x="8" y="20" width="104" height="34" rx="8" fill="#fff"/><rect x="11" y="23" width="98" height="20" rx="6" fill="#9cc3cf"/><rect x="14" y="47" width="40" height="4" rx="2" fill="#1B2B33"/><circle cx="101" cy="45" r="6" fill="#2F7F95"/><rect x="8" y="58" width="104" height="17" rx="7" fill="#fff"/><rect x="11" y="61" width="11" height="11" rx="3" fill="#c7dde4"/><rect x="26" y="63" width="40" height="3.5" rx="1.7" fill="#1B2B33"/><rect x="26" y="68" width="26" height="2.5" rx="1.2" fill="#8FA3AB"/><rect x="0" y="80" width="120" height="12" rx="6" fill="#fff"/><rect x="10" y="82" width="30" height="8" rx="4" fill="#d5e7ec"/><circle cx="64" cy="86" r="2.4" fill="#8FA3AB"/><circle cx="84" cy="86" r="2.4" fill="#8FA3AB"/><circle cx="104" cy="86" r="2.4" fill="#8FA3AB"/></svg>`};
function lookHtml(){const P=window.MTP;if(!P)return'';const c=P.cur(),U=P.UI[c.ui];
 return `<div class="mset"><small class="meye">Look</small><div class="mlooks">${Object.keys(P.UI).map(k=>`<button class="mlook" data-ui="${k}" aria-pressed="${k===c.ui}"><span class="mprev ${k}" aria-hidden="true">${LOOKPV[k]||''}</span><b>${esc(P.UI[k].name)}</b><small>${esc(P.UI[k].note)}</small></button>`).join('')}</div>
 <small class="meye">${esc(U.name)} themes</small><div class="mthemes">${themeButtons(c,U)}</div>
 <small class="meye">Inside each trip</small><div class="mseg" role="group" aria-label="Inside each trip"><button data-uitrip="0" aria-pressed="${P.get('mt_uitrip','0')!=='1'}">Trip’s own design</button><button data-uitrip="1" aria-pressed="${P.get('mt_uitrip','0')==='1'}">My look</button></div></div>`}
function a11yHtml(){const P=window.MTP;if(!P)return'';const fs=P.get('an_fs','m');
 const notes={mt_bold:'Heavier letters everywhere',mt_hc:'Darker text and lines',mt_rm:'No sliding, falling or moving effects',mt_rt:'Solid backgrounds instead of see-through glass',mt_big:'Taller buttons and tabs',mt_sp:'More room between lines and letters',mt_lbl:'Icons only in the bottom bar'};
 return `<div class="mset"><small class="meye">Accessibility</small><div><b style="font-size:.9em">Text size</b><div class="mfs" role="group" aria-label="Text size">${[['s','A','15px'],['m','A','17px'],['l','A','19px'],['xl','A','22px'],['xxl','A','25px']].map(([k,l,z])=>`<button data-fs="${k}" aria-pressed="${fs===k}" aria-label="Text size ${k.toUpperCase()}"><span style="font-size:${z}">${l}</span></button>`).join('')}</div></div>
 <div class="mcard" style="padding:4px 14px">${P.A11Y.map(([k,a,l])=>`<label class="mswr"><span><b>${esc(l)}</b><small>${esc(notes[k]||'')}</small></span><input type="checkbox" data-a11y="${k}" ${P.get(k,'0')==='1'?'checked':''}></label>`).join('')}</div>
 <p class="mnote" style="margin:0">These apply to this phone only, on the home screen and inside every trip.</p></div>`}
function settingsSheet(section=''){const c=cfg();sheet(`<h2>Settings</h2>
 <div class="prefHub"><div class="prefHero">${TripArt.art(0)}<div><small>KIKI ADVENTURES</small><b>${esc(MTP.UI[MTP.cur().ui].name)}</b><span>${esc(MTP.UI[MTP.cur().ui].themes[MTP.cur().eff])} · ${esc(document.documentElement.dataset.layout)}</span></div></div></div>
 <section data-panel="look" data-label="Appearance" data-note="Looks, themes and trip colours">${lookHtml()}</section>
 <section data-panel="sliders" data-label="Layout & style" data-note="Posters, type, spacing and motion">${Studio.choices()}</section>
 <section data-panel="type" data-label="Accessibility" data-note="Text size, contrast and controls">${a11yHtml()}</section>
 <section data-panel="cloud" data-label="Sharing & storage" data-note="Sync, saved data and app version">
 <div class="mcard"><small class="meye">Sharing</small><div>${!c?'Not set up':SY.denied?'Blocked. Check the Firebase rules.':SY.live?'Connected. Family, Kit and documents are shared with your partner.':'Offline right now. Changes are saved here and sent later.'}</div>${OB.length?`<small>${OB.length} change${OB.length>1?'s':''} waiting to send</small>`:''}</div>
 <div class="mrow"><button class="mbtn ghost" data-a="sync">Sync now</button><button class="mbtn ghost" data-a="reload">Check for updates</button></div>
 <div class="mcard"><small class="meye">Storage on this phone</small><div id="mstore">Checking…</div></div>
 <p class="mnote">${esc(BUILD)} · ${TRIPS.length} trip${TRIPS.length===1?'':'s'} found · sync ${SY.live?'working':SY.denied?'refused':'waiting'}</p>${(()=>{let L=[];try{L=JSON.parse(lsGet('mt_log','[]')||'[]')}catch(e){}return L.length?`<details class="mcard" style="padding:10px 14px"><summary class="mnote" style="margin:0">Recent problems (${L.length})</summary><pre style="white-space:pre-wrap;font-size:11px;margin:8px 0 0">${esc(L.join('\n'))}</pre></details>`:''})()}
 </section><section data-panel="lock" data-label="Privacy" data-note="Family passphrase and lock"><div class="mcard"><small class="meye">Family passphrase</small><div id="ppv" style="font:600 19px/1.3 ui-monospace,Menlo,monospace;letter-spacing:.04em;margin:6px 0 10px">•••• •••• •••• ••••</div><div class="mrow"><button class="mbtn ghost" data-a="ppshow">Show</button><button class="mbtn ghost" data-a="ppcopy">Copy</button></div><small>To open the app on a new phone or a re-added icon: copy it here, then tap Paste on the lock screen. Share it only within the family.</small></div><p>Locking removes the saved passphrase from this device. Copy it above first.</p><button class="mbtn plain" data-a="lock">Lock app</button></section>`);
 ppGet();
 const body=document.querySelector('.msheet .msb')
 body.addEventListener('designrestore',refreshSheetLook)
 Studio.setup(body,close,section);
 storeInfo()}
function themeButtons(c,U){return `<button data-th="auto" aria-pressed="${c.th==='auto'}"><i style="background:linear-gradient(135deg,${SW_COL[U.light][0]} 50%,${SW_COL[U.dark][0]} 50%)"></i>Match phone</button>${Object.keys(U.themes).map(k=>`<button data-th="${k}" aria-pressed="${c.th===k}"><i style="background:linear-gradient(135deg,${SW_COL[k][0]} 55%,${SW_COL[k][1]} 55%)"></i>${esc(U.themes[k])}</button>`).join('')}`}
function refreshSheetLook(){
 const panel=document.querySelector('.msheet [data-panel="look"]')
 if(!panel)return
 const c=MTP.cur(),ui=MTP.UI[c.ui],chips=panel.querySelector('.mthemes')
 const previous=panel.querySelector('.mlook[aria-pressed=true]')
 if(previous?.dataset.ui!==c.ui){
  panel.querySelectorAll('.mlook').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.ui===c.ui)))
  chips.previousElementSibling.textContent=ui.name+' themes'
  chips.innerHTML=themeButtons(c,ui)
  // Only legacy card layouts change markup when switching styles.
  if(TAB==='trips'&&!document.querySelector('.posterShelf'))render(true)
 }
 chips.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.th===c.th)))
 panel.querySelectorAll('button[data-uitrip]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.uitrip===MTP.get('mt_uitrip','0'))))
}
async function storeInfo(){try{const e=$('mstore');if(!e)return;let t='';if(navigator.storage&&navigator.storage.estimate){const s=await navigator.storage.estimate();t=Math.round((s.usage||0)/1048576)+' MB used'+(s.quota?' of about '+Math.round(s.quota/1048576/1024*10)/10+' GB available':'')}
 let pers='';try{if(navigator.storage&&navigator.storage.persisted)pers=(await navigator.storage.persisted())?' · protected from automatic clean-up':''}catch(x){}
 e.textContent=(t||'Not available on this browser')+pers}catch(x){}}
async function reloadLatest(){if(!navigator.onLine){toast('You are offline. Everything keeps working from this phone.');return}
 try{const c=await caches.open(CACHE);const L=['studio.css','studio.js','./','index.html','trip.html','home.js','home.css','prefs.js','ui.css','fonts/dmsans-400.woff2','fonts/dmsans-500.woff2','fonts/dmsans-600.woff2','fonts/dmsans-700.woff2','fonts/poppins-400.woff2','fonts/poppins-500.woff2','fonts/poppins-600.woff2','fonts/poppins-700.woff2','app.css','app.js','payload.js','scenes.js','config.js','manifest.webmanifest','pdf.min.js','pdf.worker.min.js','trips.json','sw.js'];
  try{const r=await fetch('docs.json',{cache:'reload'});if(r.ok)(await r.json()).forEach(u=>L.push(u))}catch(x){}
  try{const r=await fetch('trips.json',{cache:'reload'});if(r.ok)(await r.json()).forEach(x=>{if(x&&x.file)L.push(x.file);if(x&&x.css)L.push(x.css);(x&&x.docs||[]).forEach(d=>L.push(d))})}catch(x){}
  const first=await fetch('index.html',{cache:'reload'});if(!first||!first.ok){toast('Could not reach the server. Nothing was changed.');return}
  let bad=0;await Promise.all(L.map(async u=>{try{const r=await fetch(u,{cache:'reload'});if(r&&r.ok)await c.put(u,r);else bad++}catch(x){bad++}}));
  try{const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)await r.update()}catch(x){}
  toast(bad?'Updated most files. Reloading…':'Updated. Reloading…');setTimeout(()=>location.reload(),600)}catch(x){toast('Could not update. Nothing was changed.')}}

/* ---------------- events ---------------- */
document.addEventListener('click',async e=>{try{
 if(e.target.id==='mov'){close();return}
 const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
 if(a==="kids"){kidsMenu();return}
 if(b.dataset.tab){if(TAB===b.dataset.tab)return;Studio.navigate(b.dataset.tab);TAB=b.dataset.tab;render();return}
 if(b.dataset.fs){window.MTP.set('an_fs',b.dataset.fs);document.querySelectorAll('.mfs button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));return}
 if(b.dataset.ui){if(b.dataset.ui===MTP.cur().ui)return;window.MTP.set('mt_ui',b.dataset.ui);refreshSheetLook();return}
 if(b.dataset.th){if(b.dataset.th===MTP.cur().th)return;window.MTP.set('mt_th_'+window.MTP.cur().ui,b.dataset.th);refreshSheetLook();return}
 if(b.dataset.uitrip){
  MTP.set('mt_uitrip',b.dataset.uitrip)
  refreshSheetLook()
  toast(b.dataset.uitrip==='1'?'Trips will use your look':'Trips keep their own design')
  return
 }
 if(b.dataset.wkd){const i=$('wkd');if(i)i.value=b.dataset.wkd;document.querySelectorAll('[data-wkd]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));return}
 if(b.dataset.step){featured+=Number(b.dataset.step);drawCards();return}
 if(b.dataset.find){const f=$('findTrips');f.hidden=!f.hidden;b.setAttribute('aria-expanded',String(!f.hidden));if(!f.hidden)$('mq').focus();return}
 if(b.dataset.weekend){document.querySelector('.mshelf')?.scrollIntoView({block:'center'});return}
 if(b.dataset.tf){TF=b.dataset.tf;document.querySelectorAll('[data-tf]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));drawCards();return}
 if(a==='close')close();
 else if(a==='settings')settingsSheet();
 else if(a==='person')personSheet(+b.dataset.i);
 else if(a==='psave')personSave(+b.dataset.i);
 else if(a==='pdel')personDel(+b.dataset.i,b);
 else if(a==='tpl')tplSheet(+b.dataset.i);
 else if(a==='tsave')tplSave(+b.dataset.i);
 else if(a==='tdel')tplDel(+b.dataset.i,b);
 else if(a==='vadd')vaddSheet();
 else if(a==='vpick')vpick();
 else if(a==='vdoc')vdocView(b.dataset.id);
 else if(a==='vdel')vdel(b.dataset.id,b);
 else if(a==='import')importSheet();
 else if(a==='ipick')ipick();
 else if(a==='hint'){lsSet('mt_nohint','1');render(true)}
 else if(a==='hidesample'){F.hidden.ids=[...new Set(F.hidden.ids.concat([b.dataset.id]))];await change('hidden');render(true);toast('Hidden. It comes back if you reinstall.')}
 else if(a==='sync'){toast('Syncing…');await flush();await pull();await refreshTrips();toast(SY.live?'Up to date':'Could not reach the server. Saved on this phone.');close()}
 else if(a==='reload'){if(window.MTUpdate)MTUpdate.check(true);else reloadLatest()}
 else if(a==='anvault')anSheet();
 else if(a==='wkpick')wkSheet(b.dataset.id);
 else if(a==='wkgo')wkAdd(b.dataset.id);
 else if(a==='wkdel')wkDel(b.dataset.id);
 else if(a==='anadd')anAdd();
 else if(a==='ppshow'){const v=await ppGet();const e=$('ppv');if(e)e.textContent=v||'Not available offline yet';b.textContent='Shown'}
 else if(a==='ppcopy'){if(!PPV){toast('One moment, then tap Copy again.');ppGet();return}try{await navigator.clipboard.writeText(PPV);toast('Passphrase copied')}catch(x){const e=$('ppv');if(e){e.textContent=PPV;const r=document.createRange();r.selectNodeContents(e);const sl=getSelection();sl.removeAllRanges();sl.addRange(r)}toast('Selected: tap Copy in the menu')}}
 else if(a==='lock'){if(!arm(b,'lock','Tap again to lock'))return;await dset('mytrips','kv','key',undefined);await dset('an-trip','kv','key',undefined);location.reload()}
 }catch(err){try{console.warn(err)}catch(x){}toast('Something went wrong. Please try again.')}});
document.addEventListener('input',e=>{if(e.target.id==='mq'){TQ=e.target.value.trim().slice(0,60);drawCards();return}if(e.target.dataset&&e.target.dataset.a11y){window.MTP.set(e.target.dataset.a11y,e.target.checked?'1':'0');return}if(e.target.id==='cxa'||e.target.id==='cxc'){if(e.target.id==='cxc')lsSet('mt_cxc',e.target.value);const o=$('cxo');if(o)o.textContent=cxOut()}
});
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.a11y){const v=e.target.checked?'1':'0';if(window.MTP.get(e.target.dataset.a11y,'0')!==v){window.MTP.set(e.target.dataset.a11y,v)}return}if(e.target.id==='cxc'){lsSet('mt_cxc',e.target.value);const o=$('cxo');if(o)o.textContent=cxOut()}});
(function(){let y0=0,on=false,sh=null;document.addEventListener('touchstart',e=>{const hd=e.target.closest&&e.target.closest('#mshh');if(!hd||e.touches.length!==1)return;sh=hd.closest('.msheet');on=true;y0=e.touches[0].clientY},{passive:true});
 document.addEventListener('touchmove',e=>{if(!on||!sh)return;const dy=Math.max(0,e.touches[0].clientY-y0);sh.style.transform=dy?`translateY(${dy}px)`:''},{passive:true});
 document.addEventListener('touchend',e=>{if(!on||!sh)return;on=false;const dy=e.changedTouches[0].clientY-y0;if(dy>110){close()}else sh.style.transform='';sh=null},{passive:true})})();
(function(){let y0=0,ok=false;document.addEventListener('touchstart',e=>{const p=$('mpane');ok=!!p&&p.contains(e.target)&&p.scrollTop<=0&&e.touches.length===1&&!$('mlayer').childElementCount;if(ok)y0=e.touches[0].clientY},{passive:true});
 document.addEventListener('touchend',async e=>{if(!ok)return;ok=false;if(e.changedTouches[0].clientY-y0>90){toast('Syncing…');await flush();await pull();await refreshTrips()}},{passive:true})})();

/* ---------------- unlock and boot ---------------- */
let PPV='';async function ppGet(){if(PPV)return PPV;try{let r=null;try{r=await fetch('pp.bin',{cache:'no-cache'})}catch(x){}if(!r||!r.ok)r=await caches.match('pp.bin');if(!r)return '';PPV=new TextDecoder().decode(await openBytes(new Uint8Array(await r.arrayBuffer()))).trim();return PPV}catch(e){return ''}}
function showLock(msg){savedShelf=null;$('mnav').innerHTML='';$('mpane').innerHTML=`<div class="mlock"><form class="mcard" id="mlf"><img src="icon-192.png" width="76" style="border-radius:22%" alt=""><h1>Kiki Adventures</h1><p class="mnote" style="margin:0">Enter the family passphrase once. This phone will remember it.</p><input class="min" id="pp" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="xxxx-xxxx-xxxx-xxxx" required><div class="merr" id="pe" ${msg?'':'hidden'}>${esc(msg||'')}</div><button class="mbtn" type="submit" id="pb">Unlock</button><button class="mbtn ghost" type="button" id="ppaste">Paste passphrase</button><p class="mnote" style="margin:0">Don’t know it? On a phone where the app is already open: Settings → Privacy → Copy.</p></form></div>`;
 $('ppaste').onclick=async()=>{try{const t=(await navigator.clipboard.readText()).trim();if(!t){showLock('The clipboard is empty. Copy the passphrase first.');return}$('pp').value=t;$('mlf').requestSubmit()}catch(x){$('pp').focus();toast('Long-press the box and choose Paste.')}};
 $('mlf').onsubmit=async ev=>{ev.preventDefault();const pb=$('pb');pb.disabled=true;pb.textContent='Unlocking…';const pass=$('pp').value.trim().toLowerCase().replace(/\s+/g,'');
  try{const P=window.PAYLOAD;const raw=await deriveRaw(pass,unb64(P.salt),P.iter);await setKey(raw);await openBytes(unb64(P.ct));const k=b64(raw);await dset('mytrips','kv','key',k);await dset('an-trip','kv','key',k);await start()}
  catch(e){K=null;showLock('That passphrase did not work. Check it and try again.')}}}
async function start(){await loadLocal();const s=seed();if(s==='kit'||s==='both')await saveLocal('kit');if(s==='fam'||s==='both')await saveLocal('fam');if(migrate()){if(F.fam.at)await change('fam');else await saveLocal('fam')}if(migrateKit()){if(F.kit.at)await change('kit');else await saveLocal('kit')}
 TAB=['trips','pass','family','kit'].includes(lsGet('mt_tab','trips'))?lsGet('mt_tab','trips'):'trips';
 $('mpane').innerHTML='<div class="mskel"><i></i><i></i><i></i></div>';drawNav();
 await buildTrips(false);const link=location.hash.slice(1);if(['family','kit','kids'].includes(link)){TAB=link==='kids'?'trips':link;history.replaceState(null,'',location.pathname+location.search)}render();if(link==='kids')kidsMenu();Studio.bindTabs('trips',()=>TAB,v=>{TAB=v;render()});if(location.hash==='#settings'){history.replaceState(null,'',location.pathname+location.search);settingsSheet()}refreshTrips();pull().finally(()=>anImport());flush();
 // first time on a live or just-finished trip day: offer the trip directly
 try{if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}}
async function boot(){let k=await dget('mytrips','kv','key');
 if(typeof k!=='string'){const old=await dget('an-trip','kv','key');if(typeof old==='string'){k=old;await dset('mytrips','kv','key',k)}}
 if(typeof k==='string'){try{await setKey(unb64(k));await openBytes(unb64(window.PAYLOAD.ct));await start();return}catch(e){await dset('mytrips','kv','key',undefined)}}
 showLock()}
(function(){const pill=$('moff');const up=()=>{pill.hidden=navigator.onLine!==false;syncDot()};window.addEventListener('online',up);window.addEventListener('offline',up);up()})();
window.__home={anImport,anDocs,docKind,get trips(){return TRIPS},get F(){return F},get OB(){return OB},get SY(){return SY},get famId(){return FAMID},pull,flush,refreshTrips,passport,render};
boot();
})();

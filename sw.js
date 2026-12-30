/* My Trips service worker: cache everything, serve from cache, refresh in the background. */
const V='mt-kiki-4';
const OPT=['pp.bin','three.js','play.js','play.html','fun.ttf','b.ttf','leaflet.js','leaflet.css','pdf.min.js','pdf.worker.min.js','icon-180.png','icon-192.png','icon-512.png','trips.json','fonts/dmsans-400.woff2','fonts/dmsans-500.woff2','fonts/dmsans-600.woff2','fonts/dmsans-700.woff2','fonts/poppins-400.woff2','fonts/poppins-500.woff2','fonts/poppins-600.woff2','fonts/poppins-700.woff2'];
const CORE=['pp.bin','studio.js','studio.css','poster.js','leaflet.js','leaflet.css','travel.css','play.html','play.js','three.js','fun.ttf','b.ttf','./','index.html','trip.html','home.js','home.css','prefs.js','ui.css','app.css','app.js','payload.js','scenes.js','config.js','pdf.min.js','pdf.worker.min.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','trips.json','fonts/dmsans-400.woff2','fonts/dmsans-500.woff2','fonts/dmsans-600.woff2','fonts/dmsans-700.woff2','fonts/poppins-400.woff2','fonts/poppins-500.woff2','fonts/poppins-600.woff2','fonts/poppins-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);
 // the app itself must arrive whole, or this update waits for a better connection and the old version keeps working
 await Promise.all(CORE.filter(u=>!OPT.includes(u)).map(u=>c.add(new Request(u,{cache:'reload'}))));
 await Promise.all(OPT.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
 for(const list of ['docs.json','trips.json']){try{const r=await fetch(list,{cache:'reload'});if(r.ok){const l=await r.json();const urls=[];(Array.isArray(l)?l:[]).forEach(x=>{if(typeof x==='string')urls.push(x);else if(x){if(x.file)urls.push(x.file);if(x.css)urls.push(x.css);(x.docs||[]).forEach(d=>urls.push(d))}});await Promise.all(urls.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))}}catch(x){}}
 self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const c=await caches.open(V);
 for(const k of await caches.keys()){if(k===V)continue;
  // keep anything the old version had (offline tickets, documents) that this version could not download yet
  try{const o=await caches.open(k);for(const req of await o.keys()){if(!(await c.match(req,{ignoreSearch:true}))){const res=await o.match(req);if(res)await c.put(req,res)}}}catch(x){}
  await caches.delete(k)}
 await self.clients.claim()})())});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
 // update checks must reach the server: never answer them from the cache
 if(u.pathname.endsWith('/sw.js')||r.cache==='no-store'||r.cache==='reload')return;
 e.respondWith((async()=>{const c=await caches.open(V);
  if(u.pathname.endsWith('/trips.json')){const h=await c.match(r,{ignoreSearch:true});
   // a slow connection must never hold up the trip list: wait at most 3.5 s for the network, then use the saved copy
   const net=fetch(r,{cache:'no-cache'}).then(res=>{if(res&&res.ok){c.put(r,res.clone());return res}return null}).catch(()=>null);
   const res=await Promise.race([net,new Promise(ok=>setTimeout(()=>ok(null),h?3500:12000))]);if(res)return res;if(h){e.waitUntil(net);return h}return new Response('[]',{headers:{'Content-Type':'application/json'}})}
  const hit=await c.match(r,{ignoreSearch:true});
  const net=fetch(r).then(res=>{if(res&&res.ok)c.put(r,res.clone());return res}).catch(()=>null);
  if(hit){e.waitUntil(net);return hit}
  const res=await net;if(res)return res;
  if(r.mode==='navigate'){const p=u.pathname.endsWith('trip.html')?'trip.html':'index.html';const i=await c.match(p)||await c.match('./');if(i)return i}
  return new Response('Offline',{status:503})})())});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});

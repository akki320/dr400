// Speichert die App-Dateien (nicht die Karte, siehe speicher.js) und lädt sie immer vom Gerät.
// Nach jeder Änderung die Version hier, in karte.js und bei ?v= in index.html erhöhen.
const V='1.8.0', CACHE='ofmde-v'+V, CORE=['./','index.html','app.webmanifest','karte.css','karte.js','speicher.js','gebiet.js','plaetze.js','hindernisdaten.js','hindernisse.js','platzdaten.js','flugplaetze.js','ofmdaten.js','strecken.js','gelaendedaten.js','gelaende.js','luftraumdaten.js','luftraum.js','orte.js','osm.js','vendor/brotli.min.js','luftbild.js','satellitdaten.js','satellit.js','vendor/leaflet.min.js','vendor/leaflet.css','icon-180.png','icon-192.png','icon-512.png'];
const abs=u=>new URL(u,self.registration.scope).href, FILES=new Set(CORE.map(abs));
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE); await c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})));
  if(!(await (await c.match(abs('index.html'))).text()).includes('karte.js?v='+V)){await caches.delete(CACHE); throw new Error('index.html passt nicht zu v'+V)}
  await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ofmde-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const k=e.request.url.split(/[?#]/)[0]; if(e.request.method==='GET'&&FILES.has(k)) e.respondWith(caches.open(CACHE).then(c=>c.match(k,{ignoreVary:true})).then(r=>r||fetch(e.request)))});

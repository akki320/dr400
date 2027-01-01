// Offline-Betrieb: Alle Dateien einer Version werden beim ersten Besuch komplett gespeichert und danach immer vom Gerät geladen,
// auch bei schwachem Netz im Flug. Eine neue Version lädt der Browser im Hintergrund; sie gilt ab dem nächsten Öffnen.
// Nach jeder Änderung an einer Datei die Version erhöhen, sonst bleibt auf den Geräten die alte Fassung stehen.
const V='3.2.0', CACHE='efmd-v'+V, CORE=['./','index.html','kurz.html','app.webmanifest','assets/icon-180.png','assets/icon-192.png','assets/icon-512.png','flugzeuge.js','rechenweg.js','strecken.js','hoehenwind.js','taf.js','pdf-export.js','rueckflug.js','platzdaten.js','abschnitte.js','ablauf.js','abgleich.js','vfrkarte.js','offline.js','vendor/leaflet.min.js','vendor/leaflet.css','vendor/firebase.min.js','firebase/config.js','konto.js','assets/flugplaetze.js','assets/dfs-platzdaten.js','vendor/pdf-lib.min.js','vendor/pdf.min.js','vendor/pdf.worker.min.js','assets/lba-formular.js'];
const KARTE='karte-ofm', TILES='https://nwy-tiles-api.prod.newaydata.com/tiles/'; // Karte: füllt vfrkarte.js, bleibt bei neuen Versionen erhalten
const abs=u=>new URL(u,self.registration.scope).href;
async function install(){
  const c=await caches.open(CACHE);
  await c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})));
  const t=await (await c.match(abs('index.html'))).text(); // noch alte index.html vom Server: abbrechen, der Browser versucht es später wieder
  if(!t.includes(`{v:'${V}'`)){await caches.delete(CACHE); throw new Error('index.html passt nicht zu v'+V)}
  await c.put(abs('offline-bereit'),new Response(V)); // Kennzeichen für offline.js: alles vollständig gespeichert
  await self.skipWaiting();
}
self.addEventListener('install',e=>e.waitUntil(install()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('efmd-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const FILES=new Set(CORE.map(abs));
async function own(req,key){
  const c=await caches.open(CACHE), hit=await c.match(key,{ignoreVary:true}); if(hit) return hit;
  const r=await fetch(req,{cache:'no-cache'}); if(r.ok) await c.put(key,r.clone()).catch(()=>{}); return r;
}
self.addEventListener('fetch',e=>{
  const u=e.request.url; if(e.request.method!=='GET') return;
  if(u.startsWith(TILES)){e.respondWith(caches.open(KARTE).then(c=>c.match(u,{ignoreVary:true})).then(r=>r||fetch(e.request))); return}
  const key=u.split(/[?#]/)[0]; if(FILES.has(key)) e.respondWith(own(e.request,key));
});

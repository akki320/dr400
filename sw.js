// Offline-Betrieb: Netz zuerst, sonst die zuletzt geladene Fassung
const CACHE='efmd-v3.1.0', CORE=['./','index.html','kurz.html','flugzeuge.js','rechenweg.js','strecken.js','hoehenwind.js','taf.js','pdf-export.js','rueckflug.js','platzdaten.js','abschnitte.js','ablauf.js','abgleich.js','vfrkarte.js','vendor/leaflet.min.js','vendor/leaflet.css','vendor/firebase.min.js','firebase/config.js','konto.js','assets/flugplaetze.js','assets/dfs-platzdaten.js','vendor/pdf-lib.min.js','assets/lba-formular.js'];
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('efmd-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=e.request.url; if(e.request.method!=='GET'||!(u.startsWith(self.registration.scope)||u.startsWith(PDFJS))) return;
  const own=u.startsWith(self.registration.scope), key=own?u.split(/[?#]/)[0]:e.request; // eigene Dateien immer beim Server prüfen, sonst mischt der Browser-Zwischenspeicher alte und neue
  e.respondWith((own?fetch(e.request,{cache:'no-cache'}):fetch(e.request)).then(r=>{if(r.ok||r.type==='opaque'){const k=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(key,k)))} return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));
});

/* Seite „Offline nutzen“: zeigt, ob das ganze Dashboard auf dem Gerät liegt (gespeichert von sw.js), und meldet neue Versionen */
(()=>{
const can='serviceWorker' in navigator&&!!window.caches&&(location.protocol==='https:'||location.hostname==='localhost'), V=VERSIONS[0].v;
document.querySelectorAll('[data-offline]').forEach(e=>e.hidden=!can);
if(!can){if(localStorage.getItem('efmd_tab')==='off') go('home'); return}
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1;
const app=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const put=(id,h)=>{const e=$(id); if(e._h!==h){e.innerHTML=h; e._h=h}};
const row=(l,s,v,c)=>`<div class="row"><div class="lab">${l}<small>${s}</small></div><span class="${c}">${v}</span></div>`;
let ready=false, tries=0, timer=0;
async function check(){try{const r=await navigator.serviceWorker.getRegistration(); return !!(r&&r.active)&&!!await caches.match(new URL('offline-bereit',r.scope).href,{cacheName:'efmd-v'+V})}catch(e){return false}}
async function draw(){
  clearTimeout(timer); const was=ready; ready=await check();
  if(ready&&!was) try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}
  const busy=!ready&&tries<60&&navigator.onLine!==false; if(busy){tries++; timer=setTimeout(draw,1000)}
  const n=plans().length, k=window.karteOffline?karteOffline():{n:0};
  $('homeOff').textContent=ready?'bereit ›':busy?'wird geladen …':'nicht bereit ›';
  put('offState',row('<b>Dashboard</b>',ready?`v${V} liegt vollständig auf diesem Gerät: alle Flugzeuge, Geschwindigkeiten, Handbuch-Tabellen, Platzdaten, Berechnung und PDF.`:busy?'Wird gerade auf dieses Gerät geladen. Bitte die Seite offen lassen.':'Noch nicht vollständig gespeichert. Bitte mit Internet neu öffnen.',ready?'bereit':busy?'lädt …':'nicht bereit',ready?'t-ok':'t-warn')
    +row('<b>Pläne</b>','Gespeicherte Pläne auf diesem Gerät',String(n),'val')
    +row('<b>VFR-Karte</b>',k.n?`AIRAC ${k.airac}, gültig bis ${k.bis}${k.alt?'. <span class="t-warn">Abgelaufen, bitte neu speichern</span>':''}`:'Je Strecke speichern: Schritt Route, unter der Karte „Offline speichern“',k.n?(k.n===1?'1 Strecke':k.n+' Strecken'):'keine','val'));
  $('offMapDel').hidden=!k.n;
  $('offHow').hidden=app; $('offApp').hidden=!app; $('offIos').hidden=!ios||app;
}
window.drawOffline=draw;
document.addEventListener('click',e=>{if(e.target.closest('[data-go="off"],[data-go="home"]')) draw()});
$('offMapDel').onclick=async()=>{await karteLoeschen(); draw()};
['online','offline'].forEach(t=>window.addEventListener(t,()=>{tries=0; draw()}));
/* Neue Version: sw.js hat sie im Hintergrund gespeichert, die offene Seite ist noch die alte. Eingaben sind laufend gesichert */
navigator.serviceWorker.addEventListener('controllerchange',async()=>{tries=0; await draw(); const k=await caches.keys();
  if(!k.includes('efmd-v'+V)&&k.some(x=>x.startsWith('efmd-v'))) toast('Eine neue Version des Dashboards ist geladen.','Jetzt öffnen',()=>location.reload())});
document.addEventListener('visibilitychange',()=>{if(!document.hidden) navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
draw();
})();

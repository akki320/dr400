/* VFR-Karte im Schritt Route: Kartenkacheln von open flightmaps mit der geplanten Strecke darüber (Leaflet).
   Die Kacheln kommen aus dem Internet und werden nicht gespeichert. Ohne Netz bleibt die Routenskizze (drawRoute) stehen. */
(()=>{
const HOST='https://nwy-tiles-api.prod.newaydata.com/tiles/', CYCLE=28*864e5, REF=Date.UTC(2026,0,22); // REF: Beginn von AIRAC 2601
const OFM='<a href="https://www.openflightmaps.org" target="_blank" rel="noopener">© open flightmaps association</a>, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>, NASA elevation data';
const start=t=>REF+Math.floor((t-REF)/CYCLE)*CYCLE;
const airac=s=>{const y=new Date(s).getUTCFullYear(); return String(y%100).padStart(2,'0')+String(Math.floor((s-Date.UTC(y,0,1))/CYCLE)+1).padStart(2,'0')};
const dt=t=>new Date(t).toLocaleDateString('de-DE',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});
let map=null, layers=[], line=null, labels=null, W=null, di=0, key='', fitted='', big=false, busy=false;
let state='', cyc=null, path=''; // state: '' noch nicht geprüft, 'ok', 'off'
let want=localStorage.getItem('efmd_karte')!=='skizze';

/* Der Server schickt für fehlende Zyklen eine leere Kachel mit Status 200. Deshalb eine bekannte Kachel (Westdeutschland) an der Größe prüfen */
async function filled(p){const r=await fetch(`${HOST}7/66/42.png?path=${p}/aero/latest`); return r.ok&&(await r.blob()).size>5000}
async function probe(){
  if(busy) return; busy=true;
  const s=start(Date.now()); let st='off', c=null, p='';
  try{ if(await filled(airac(s))){st='ok'; c=s; p=airac(s)} else if(await filled('latest')){st='ok'; p='latest'} }catch(e){}
  busy=false; state=st; cyc=c;
  if(st==='ok'&&p!==path){path=p; if(map) tiles()}
  draw();
}
/* Stufe 12 mit 512 Pixeln je Kachel ist die feinste, die der Server hat (13 ist leer). Weiter hinein wäre nur unscharf vergrößert */
function tiles(){
  layers.forEach(l=>l.remove()); const o={minNativeZoom:7,maxNativeZoom:12,minZoom:6,maxZoom:12,attribution:OFM};
  layers=[L.tileLayer(`${HOST}{z}/{x}/{y}.jpg?path=${path}/base/latest`,o),L.tileLayer(`${HOST}{z}/{x}/{y}.png?path=${path}/aero/latest`,o)];
  layers.forEach(l=>l.addTo(map));
}
function create(){
  map=L.map('vfrMap',{zoomControl:false,minZoom:6,maxZoom:12,scrollWheelZoom:false,dragging:!L.Browser.mobile});
  map.attributionControl.setPrefix(false);
  L.control.zoom({zoomInTitle:'Vergrößern',zoomOutTitle:'Verkleinern'}).addTo(map); L.control.scale({imperial:false,position:'topleft'}).addTo(map);
  tiles(); line=L.layerGroup().addTo(map); labels=L.layerGroup().addTo(map); map.on('zoomend',label);
  new ResizeObserver(()=>{if($('vfrMap').offsetWidth){map.invalidateSize({pan:false}); if(fitted!==key) fit()}}).observe($('vfrMap'));
}
const LL=p=>[p.lat,p.lon];
function fit(){ if(!W||!$('vfrMap').offsetWidth) return; map.fitBounds(L.latLngBounds(W.map(LL)),{padding:[34,34],maxZoom:11,animate:false}); fitted=key; label() }
function route(){
  line.clearLayers(); const seg=(pts,o)=>{L.polyline(pts,{color:'#fff',weight:8,opacity:.85,interactive:false}).addTo(line); L.polyline(pts,{weight:4,interactive:false,...o}).addTo(line)};
  if(di<W.length-1) seg(W.slice(di).map(LL),{color:'#e07000',dashArray:'8 7'});
  seg(W.slice(0,di+1).map(LL),{color:'#d1007f'});
  W.forEach((p,i)=>L.circleMarker(LL(p),{radius:i===0||i===di||i===W.length-1?7:5,color:'#fff',weight:2,fillOpacity:1,fillColor:i===0?'#1f9d43':i===di?'#d92d20':i>di?'#e07000':'#d1007f',interactive:false}).addTo(line));
}
/* Namen rechts oder links, über oder unter dem Punkt, wo nichts anderes liegt. Start, Ziel und Ausweichplatz zuerst */
function label(){
  if(!W||!map||fitted!==key) return; labels.clearLayers(); const end=i=>i===0||i===di||i===W.length-1, pts=W.map(p=>map.latLngToLayerPoint(LL(p)));
  const box=(x,y,w,h)=>({x,y,w,h}), hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h, put=pts.map(q=>box(q.x-6,q.y-6,12,12));
  [...W.keys()].sort((a,b)=>end(b)-end(a)).forEach(i=>{const p=W[i], t=p.icao||p.name; if(!t||!p.icao&&isCoord(t)) return;
    const q=pts[i], w=t.length*7.6+12, h=19, b=[[9,-24],[9,5],[-9-w,-24],[-9-w,5]].map(o=>box(q.x+o[0],q.y+o[1],w,h)).find(o=>!put.some(x=>hit(o,x))); if(!b) return; put.push(b);
    const el=document.createElement('span'); el.textContent=t; el.style.top=b.y-q.y+'px'; if(b.x<q.x) el.style.right='9px'; else el.style.left='9px';
    L.marker(LL(p),{icon:L.divIcon({className:'vfl',html:el,iconSize:[0,0]}),interactive:false,keyboard:false}).addTo(labels)});
}
function setBig(v){
  big=v; $('vfrCard').classList.toggle('big',v); document.documentElement.classList.toggle('vfrbig',v); $('vfrBig').textContent=v?'Schließen':'Groß anzeigen'; $('vfrBig').setAttribute('aria-expanded',v);
  map.scrollWheelZoom[v?'enable':'disable'](); if(L.Browser.mobile) map.dragging[v?'enable':'disable']();
  map.invalidateSize({pan:false}); fit();
}
function draw(){
  const show=want&&!!W&&state==='ok';
  if(big&&!show) setBig(false);
  $('mapSwitch').hidden=!W; $('mapSwitch').textContent=want?'Skizze':'VFR-Karte';
  $('vfrCard').hidden=!show; $('routeMap').classList.toggle('prn',show);
  $('vfrOff').hidden=!(want&&W&&state==='off');
  if(!show) return;
  if(!map) create();
  const k=JSON.stringify([di,W.map(p=>[p.lat,p.lon,p.icao,p.name])]);
  if(k!==key){key=k; route(); fit()}
  const e=RT.etd, end=cyc!=null?cyc+CYCLE:null, out=end!=null&&e!=null&&(e<cyc||e>=end);
  $('vfrNote').innerHTML=(cyc!=null?`AIRAC ${airac(cyc)}, gültig bis ${dt(end-864e5)}.`:'Neuester Stand von open flightmaps, Gültigkeit unbekannt.')+(out?' <span class="t-warn">Am Flugtag gilt ein anderer Kartenstand.</span>':'')+' Nur zur Ergänzung, maßgeblich ist die amtliche ICAO-Karte.';
}
window.drawVfr=(w,d)=>{W=w&&w.length>1?w:null; di=d??(w?w.length-1:0); if(W&&want&&!state) probe(); else draw()};
$('mapSwitch').onclick=()=>{want=!want; localStorage.setItem('efmd_karte',want?'vfr':'skizze'); if(want&&state!=='ok') probe(); else draw()};
$('vfrBig').onclick=()=>setBig(!big);
$('vfrRetry').onclick=probe;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&big){setBig(false); $('vfrBig').focus()}});
window.addEventListener('online',()=>{if(W&&want&&state==='off') probe()});
drawVfr(ROUTE&&ROUTE.wps,ROUTE&&ROUTE.wps?destIdx():null);
})();

/* VFR-Karte Deutschland: Anzeige, GPS, Messen, Suche und Steuerung des Downloads. Speicher siehe speicher.js */
(()=>{
const V='1.8.0', S=SPEICHER, $=id=>document.getElementById(id), D2R=Math.PI/180;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ls=(k,v)=>{try{if(v===undefined) return JSON.parse(localStorage.getItem('ofmde_'+k)); localStorage.setItem('ofmde_'+k,JSON.stringify(v))}catch(e){return null}};
const dt=t=>new Date(t).toLocaleDateString('de-DE',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'}), num=n=>n.toLocaleString('de-DE');
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1;
const app=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
let tt=0; function toast(t,b,f){$('toast').textContent=t; if(b){const x=document.createElement('button'); x.textContent=b; x.onclick=f; $('toast').append(x)} $('toast').hidden=false; clearTimeout(tt); if(!b) tt=setTimeout(()=>$('toast').hidden=true,5000)}

/* ---------- Karte ---------- */
const view=ls('view')||{c:[51.2,10.3],z:7};
const map=L.map('map',{zoomControl:false,minZoom:6,maxZoom:14,center:view.c,zoom:view.z,maxBounds:[[44.5,1],[58,20]],maxBoundsViscosity:.6,tap:false});
map.attributionControl.setPrefix(false).addAttribution('© open flightmaps, OpenStreetMap, NASA, Copernicus, ESA WorldCover, DFS');
L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
map.on('moveend',()=>{const c=map.getCenter(); ls('view',{c:[c.lat,c.lng],z:map.getZoom()})});
let grund=null, quelle=null, sat=false, scharf=null, namen=null; // eigene Grundkarte, wenn eingeschaltet: OSM oder (sat) Satellitenbild mit Ortsnamen. Wo ihr eine Kachel fehlt, bleibt die von open flightmaps
let zyk=null; // angezeigter Zyklus (Beginn in ms)
const Kacheln=L.GridLayer.extend({
  createTile(p,done){
    const el=document.createElement('div'), k=`${p.z}/${p.x}/${p.y}`, c=S.airac(zyk); el.className='kachel';
    (async()=>{
      const d=await S.get(c,k).catch(()=>null), nurA=grund&&await quelle.hat(k), u=S.url(c,k), web=!d&&navigator.onLine!==false&&S.inGebiet.has(k);
      const src=d?{b:d.b&&URL.createObjectURL(new Blob([d.b],{type:'image/jpeg'})),a:d.a&&URL.createObjectURL(new Blob([d.a],{type:'image/png'}))}:web?u:{};
      await Promise.all([...(nurA?[]:['b']),...(eb.dfs?[]:['a'])].map(e=>src[e]&&new Promise(ok=>{const i=new Image(); i.alt=''; i.onload=i.onerror=()=>{if(d) URL.revokeObjectURL(src[e]); ok()}; i.style.zIndex=e==='a'?2:1; i.src=src[e]; el.append(i)})));
      done(null,el);
    })();
    return el;
  }});
const layer=new Kacheln({minNativeZoom:S.Z0,maxNativeZoom:S.Z1,minZoom:6,maxZoom:18,zIndex:3,keepBuffer:3,updateWhenIdle:false});
const eb={hind:ls('hindernisse')!==false,platz:ls('plaetze')!==false,dfs:ls('dfs')!==false,vfr:ls('vfr')!==false,rel:ls('relief')!==false}; let luft=null, relief=null;
const ebenen=()=>{const rel=eb.rel&&!!grund&&Gelaende.bereit; for(const [b,k] of [['bHin','hind'],['bPl','platz'],['bDfs','dfs'],['bVfr','vfr']]) $(b).setAttribute('aria-pressed',eb[k]); $('bRel').setAttribute('aria-pressed',rel); $('bVfr').disabled=!eb.dfs; $('bRel').disabled=!grund;
  const rb=rel&&!sat; if(rb&&!relief) relief=Gelaende.ebene().addTo(map); else if(!rb&&relief){relief.remove(); relief=null}
  if(luft&&luft.options.sat!==sat){luft.remove(); luft=null} if(eb.dfs&&!luft) luft=Luftraum.ebene(sat).addTo(map); else if(!eb.dfs&&luft){luft.remove(); luft=null} Hindernisse.an(map,{...eb,rel,sat})};
const frei=()=>eb.dfs&&!!grund&&quelle.aktuell; // Karte ganz ohne open flightmaps
const schalten=(k,key,t,ab)=>{eb[k]=!eb[k]; ls(key,eb[k]); map.closePopup(); ebenen(); toast(t+(eb[k]?map.getZoom()<ab?' an. Zum Sehen weiter hineinzoomen.':' an.':' aus.'))};
$('bHin').onclick=()=>schalten('hind','hindernisse','Hindernisse',9); $('bVfr').onclick=()=>schalten('vfr','vfr','Platzrunden und VFR-Strecken',11); $('bDfs').onclick=()=>{eb.dfs=!eb.dfs; ls('dfs',eb.dfs); map.closePopup(); ebenen(); if(map.hasLayer(layer)) layer.redraw(); zeigen(); toast(eb.dfs?'Lufträume aus den amtlichen Daten der DFS. Antippen zeigt Einzelheiten.':'Lufträume von open flightmaps.')}; $('bPl').onclick=()=>schalten('platz','plaetze','Flugplatzangaben',10); ebenen();
$('bRel').onclick=()=>{if(!Gelaende.bereit) return gelaendeLaden(true); eb.rel=!eb.rel; ls('relief',eb.rel); map.closePopup(); ebenen()};
$('bEb').onclick=()=>{const a=$('ebenen').hidden; map.closePopup(); $('ebenen').hidden=!a; $('bEb').setAttribute('aria-expanded',a)}; const ebZu=()=>{if($('ebenen').hidden) return false; $('ebenen').hidden=true; $('bEb').setAttribute('aria-expanded',false); return true};
let gjob=null, gfehler=''; async function gelaendeLaden(an){if(gjob) return; gjob={n:0}; gfehler=''; toast(`Gelände wird geladen (${Math.round(Gelaende.MB)} MB) …`); osmZeigen(); try{if(await Gelaende.laden(n=>{gjob.n=n; osmZeigen()},()=>false)){if(an){eb.rel=true; ls('relief',true)} ebenen(); toast('Das Gelände ist auf dem Gerät.')}}catch(e){gfehler=e.message; toast(gfehler)} gjob=null; osmZeigen()}
/* ---------- OSM-Grundkarte ---------- */
let ojob=null, ohalt=false, ofehler='';
/* Gewählt ist „osm“ (Standard), „sat“ oder „ofm“. Fehlt die gewählte Karte auf dem Gerät, gilt die nächste. Das Satellitenbild geht mit Internet auch ungeladen, dann liegt die geladene OSM-Karte darunter */
const LUFT='Luftbilder: <a href="https://versatiles.org/sources/" target="_blank" rel="noopener">Landesvermessungen, VersaTiles</a>'; const wahl=()=>{const w=ls('grund')||(ls('osm')===false?'ofm':'osm'); return w==='sat'&&(Satellit.bereit||Luftbild.liste.length||navigator.onLine!==false)?'sat':w!=='ofm'&&OSM.bereit&&OSM.geht?'osm':'ofm'}; let gezeigt='ofm';
function grundkarte(w,neu){if(w) ls('grund',w); const g=wahl(); $('bOsm').setAttribute('aria-pressed',g==='osm'); $('bSat').setAttribute('aria-pressed',g==='sat'); if(g===gezeigt&&!neu) return; gezeigt=g; for(const l of [grund,scharf,namen]) if(l) l.remove(); sat=g==='sat'; quelle=sat&&Satellit.bereit?Satellit:g!=='ofm'&&OSM.bereit&&OSM.geht?OSM:null; grund=quelle&&quelle.ebene().addTo(map); scharf=sat?Satellit.scharf().addTo(map):null; namen=sat?OSM.namen().addTo(map):null; map.setMaxZoom(sat?18:14); map.attributionControl[sat?'addAttribution':'removeAttribution'](LUFT); ebenen(); if(map.hasLayer(layer)) layer.redraw()}
function osmZeigen(){
  $('osmT').innerHTML=!OSM.geht?'<p class="warn">Dafür ist iOS oder iPadOS 16.4 oder neuer nötig.</p>':ojob?`<progress max="${ojob.of}" value="${ojob.n}"></progress><p>${Math.round(ojob.n)} von ${Math.round(ojob.of)} MB geladen. Bitte die App offen lassen.</p>`:
    `<p>${OSM.bereit?`<span class="ok">Auf dem Gerät.</span> ${OSM.aktuell?`Stand ${OSM.stand}. Umschalten mit der Taste „Ebenen“ auf der Karte. Mit „Lufträume der DFS“ braucht die App die Karte von open flightmaps nicht.`:'Es gibt einen neueren Stand.'}`:`Straßen, Orte, Wälder und Gewässer von OpenStreetMap in den Farben der deutschen OSM-Karte, darüber Lufträume, Flugplätze und Hindernisse.${OSM.teil?` Geladen sind ${Math.floor(OSM.teil*100)} %.`:''}`}</p>`;
  if(OSM.bereit&&!ojob) $('osmT').innerHTML+=`<p>Gelände mit Relief und Höhen: ${Gelaende.bereit?'<span class="ok">auf dem Gerät</span>':gjob?`${Math.round(gjob.n)} von ${Math.round(Gelaende.MB)} MB geladen`:'<span class="warn">nicht geladen</span>'}</p>`; if(gfehler) $('osmT').innerHTML+=`<p class="bad">${esc(gfehler)}</p>`; $('gLoad').hidden=!OSM.bereit||!!ojob||!!gjob||Gelaende.bereit; $('gLoad').textContent=`Gelände laden (etwa ${Math.round(Gelaende.MB)} MB)`;
  if(ofehler) $('osmT').innerHTML+=`<p class="bad">${esc(ofehler)}</p>`;
  const sperre=ios&&!app; $('oLoad').hidden=!OSM.geht||sperre||OSM.aktuell; $('oLoad').textContent=ojob?'Anhalten':`${OSM.teil?'Weiter laden':'OSM-Grundkarte laden'} (etwa ${Math.round((OSM.MB+Gelaende.MB)/10)*10} MB)`; $('oDel').hidden=!!ojob||!OSM.bereit&&!OSM.teil;
}
async function osmLaden(){
  if(ojob){ohalt=true; return} ohalt=false; ofehler=''; ojob={n:0,of:OSM.MB}; ls('osmlaeuft',true); zeigen(); wachHalten(); let ganz=false;
  try{try{await navigator.storage.persist()}catch(e){} ganz=await OSM.laden((n,of)=>{ojob.n=n; ojob.of=of; zeigen()},()=>ohalt)}catch(e){ofehler=(e&&e.name==='QuotaExceededError'?'Der freie Speicher auf dem Gerät reicht nicht.':e.message)+' Geladenes bleibt erhalten.'}
  ojob=null; if(ohalt||ganz||!document.hidden) ls('osmlaeuft',false); await OSM.pruefen(); osmZeigen(); if(ganz){grundkarte('osm',true); toast('Die OSM-Grundkarte ist auf dem Gerät.'); if(!Gelaende.bereit) await gelaendeLaden()} await pruefen(); zeigen(); wachHalten();
}
$('oLoad').onclick=osmLaden; $('gLoad').onclick=()=>gelaendeLaden(true); $('oDel').onclick=async()=>{const b=$('oDel'); if(b.dataset.ja!=='1'){b.dataset.ja='1'; b.textContent='Wirklich löschen? Noch einmal tippen'; setTimeout(()=>{b.dataset.ja=''; b.textContent='OSM-Grundkarte löschen'},4000); return} b.dataset.ja=''; b.textContent='OSM-Grundkarte löschen'; await OSM.leer(); await Gelaende.leer(); grundkarte(null,true); await pruefen(); zeigen()};
const blatt=id=>{if(malt) malen(false); lprobe=null; zeigen(); $('sheet').showModal(); $(id).scrollIntoView()}, TEXT={osm:'Grundkarte: OpenStreetMap',sat:'Grundkarte: Satellitenbild',ofm:'Grundkarte: open flightmaps'};
$('bOsm').onclick=()=>{if(!OSM.bereit||!OSM.geht) return blatt('osm'); grundkarte(gezeigt==='osm'?'ofm':'osm'); zeigen(); toast(TEXT[gezeigt])};
$('bSat').onclick=()=>{if(!Satellit.bereit&&!Luftbild.liste.length&&navigator.onLine===false) return blatt('sat'); grundkarte(gezeigt==='sat'?'osm':'sat'); zeigen(); toast(gezeigt==='sat'&&!Satellit.bereit?'Satellitenbild, nur mit Internet. Für den Flug oben rechts auf das Gerät laden.':TEXT[gezeigt])};
/* ---------- Satellitenbild ---------- */
let sjob=null, shalt=false, sfehler='';
function satZeigen(){
  $('satT').innerHTML=(sjob?`<progress max="${sjob.of}" value="${sjob.n}"></progress><p>${Math.round(sjob.n)} von ${Math.round(sjob.of)} MB geladen. Bitte die App offen lassen.</p>`:
    `<p>${Satellit.bereit?`<span class="ok">Auf dem Gerät.</span> ${Satellit.aktuell?'Umschalten mit der Taste „Ebenen“ auf der Karte. Mit Internet lädt die App beim Hineinzoomen scharfe Luftbilder dazu.':'Es gibt einen neueren Stand.'}`:`Mit Internet zeigt die App scharfe Luftbilder, auf denen einzelne Häuser zu erkennen sind. Für den Flug ohne Internet lädst du hier ein gröberes Bild von ganz Deutschland: Aufnahmen des Jahres ${Satellit.jahr}, rund 10 m Auflösung, mit Ortsnamen.${Satellit.teil?` Geladen sind ${Math.floor(Satellit.teil*100)} %.`:''}`}</p>`)+(sfehler?`<p class="bad">${esc(sfehler)}</p>`:'');
  $('sLoad').hidden=ios&&!app||Satellit.aktuell; $('sLoad').textContent=sjob?'Anhalten':`${Satellit.teil?'Weiter laden':'Satellitenbild laden'} (etwa ${Math.round(Satellit.MB/10)*10} MB)`; $('sDel').hidden=!!sjob||!Satellit.bereit&&!Satellit.teil;
}
async function satLaden(){
  if(sjob){shalt=true; return} shalt=false; sfehler=''; sjob={n:0,of:Satellit.MB}; ls('satlaeuft',true); satZeigen(); wachHalten(); let ganz=false;
  try{try{await navigator.storage.persist()}catch(e){} ganz=await Satellit.laden((n,of)=>{sjob.n=n; sjob.of=of; satZeigen()},()=>shalt)}catch(e){sfehler=(e&&e.name==='QuotaExceededError'?'Der freie Speicher auf dem Gerät reicht nicht.':e.message)+' Geladenes bleibt erhalten.'}
  sjob=null; if(shalt||ganz||!document.hidden) ls('satlaeuft',false); await Satellit.pruefen(); if(ganz){grundkarte('sat',true); toast('Das Satellitenbild ist auf dem Gerät.')} await pruefen(); zeigen(); wachHalten();
}
$('sLoad').onclick=satLaden; $('sDel').onclick=async()=>{const b=$('sDel'); if(b.dataset.ja!=='1'){b.dataset.ja='1'; b.textContent='Wirklich löschen? Noch einmal tippen'; setTimeout(()=>{b.dataset.ja=''; b.textContent='Satellitenbild löschen'},4000); return} b.dataset.ja=''; b.textContent='Satellitenbild löschen'; await Satellit.leer(); grundkarte(ls('grund')==='sat'?'osm':null,true); await pruefen(); zeigen()};
$('bIn').onclick=()=>map.zoomIn(); $('bOut').onclick=()=>map.zoomOut();

/* ---------- Scharfe Luftbilder für gewählte Gebiete ---------- */
let ljob=null, lhalt=false, lfehler='', lart='platz', lplatz=null, lprobe=null; let lform=null; const lr={platz:5,weg:2}, RADIEN={platz:[2,5,10,20],weg:[1,2,5]}; // lprobe: {g, mb} nach „Größe prüfen“
const mbt=n=>n>=1000?(n/1000).toFixed(1).replace('.',',')+' GB':`${Math.max(1,Math.round(n))} MB`;
const beiPlatz=c=>{const q=P.map(a=>[a,(a.ll[0]-c.lat)**2+((a.ll[1]-c.lng)*.63)**2]).sort((a,b)=>a[1]-b[1])[0][0]; return q.i||q.n};
const km2=F=>{const k=Math.cos(F[0][0]*D2R), o=F[0]; return Math.abs(F.reduce((s,p,i)=>{const q=F[(i+1)%F.length]; return s+(p[1]-o[1])*(q[0]-o[0])-(q[1]-o[1])*(p[0]-o[0])},0))/2*111.2**2*k};
function gebiet(){ // gewähltes Gebiet oder Hinweis, was fehlt
  const id='g'+Date.now(); if(lart==='platz') return lplatz?{id,name:`${[lplatz.i,lplatz.n].filter(Boolean).join(' ')}, ${lr.platz} km Umkreis`,punkte:[lplatz.ll],r:lr.platz}:'Wähle einen Flugplatz.';
  if(lart==='weg'){if(pts.length<2) return 'Miss zuerst deine Strecke: Tippe auf der Karte auf die Taste mit der Linie und dann die Punkte der Strecke an.'; const nah=p=>{const q=P.map(a=>[a,(a.ll[0]-p[0])**2+((a.ll[1]-p[1])*.63)**2]).sort((a,b)=>a[1]-b[1])[0]; return q[1]<.0025?q[0].i||q[0].n:'freier Punkt'}, nm=pts.slice(1).reduce((s,p,i)=>s+bein(pts[i],p).nm,0); return {id,name:`${nah(pts[0])} – ${nah(pts[pts.length-1])}, ${Math.round(nm)} NM, ${lr.weg} km je Seite`,punkte:pts.map(p=>[...p]),r:lr.weg}}
  if(lart==='frei'){if(!lform) return 'Umfahre das gewünschte Gebiet mit dem Finger auf der Karte.'; const f=km2(lform), m=L.latLngBounds(lform).getCenter(); return {id,name:`Gezeichnet bei ${beiPlatz(m)}, ${num(Math.max(1,Math.round(f)))} km²`,flaeche:lform}}
  const b=map.getBounds(), h=(b.getNorth()-b.getSouth())*111.2, w=(b.getEast()-b.getWest())*111.2*Math.cos(map.getCenter().lat*D2R); if(h*w>3500) return `Der sichtbare Ausschnitt ist mit ${num(Math.round(h*w/100)*100)} km² zu groß. Zoome auf der Karte weiter hinein.`; return {id,name:`Ausschnitt bei ${beiPlatz(map.getCenter())}, ${Math.round(w)} × ${Math.round(h)} km`,eck:[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()]};
}
function luftZeigen(){
  const sperre=ios&&!app, G=Luftbild.liste; let h=G.length?'':'<p>Lade Gebiete in der höchsten Auflösung, damit du einzelne Häuser und Landebahnen auch ohne Internet siehst. Zu sehen sind sie mit der Ebene „Satellitenbild“.</p>';
  for(const g of G){const l=ljob&&ljob.id===g.id; h+=`<div class="geb"><span>${esc(g.name)}<small>${g.fertig?`<b class="ok">auf dem Gerät</b>, ${mbt(g.mb)}`:l?'wird geladen':'unvollständig'}</small></span>${g.fertig||ljob?'':`<button data-id="${g.id}" data-tu="weiter">Weiter laden</button>`}${ljob?'':`<button class="weg" data-id="${g.id}" data-tu="weg">Löschen</button>`}</div>`}
  if(ljob) h+=ljob.of?`<progress max="${ljob.of}" value="${ljob.n}"></progress><p>${mbt(ljob.n)} von ${mbt(ljob.of)} geladen. Bitte die App offen lassen.</p>`:'<p>Laden wird vorbereitet …</p>'; if(lfehler) h+=`<p class="bad">${esc(lfehler)}</p>`; $('luftT').innerHTML=h;
  $('luftF').hidden=sperre||!!ljob; $('lLoad').hidden=sperre||!ljob&&lart==='frei'&&!lform; $('lMal').hidden=sperre||!!ljob||lart!=='frei'; $('lMal').textContent=lform?'Neu zeichnen':'Auf der Karte zeichnen'; if(ljob){$('lLoad').textContent='Anhalten'; $('lLoad').disabled=false; return}
  for(const b of $('lArt').children) b.setAttribute('aria-pressed',b.dataset.w===lart); $('lPlatz').hidden=lart!=='platz'; $('lR').hidden=!RADIEN[lart]; $('lR').setAttribute('aria-label',lart==='weg'?'Breite je Seite der Strecke':'Umkreis');
  if(RADIEN[lart]) $('lR').innerHTML=RADIEN[lart].map(r=>`<button data-r="${r}" aria-pressed="${r===lr[lart]}">${lart==='weg'?'± ':''}${r} km</button>`).join('');
  const g=gebiet(), ok=typeof g!=='string'; $('lInfo').textContent=!ok?g:lprobe?lprobe.warte?'Die Größe wird berechnet …':lprobe.mb<.05?'Dieses Gebiet ist schon auf dem Gerät.':`${g.name}: noch ${mbt(lprobe.mb)} zu laden, am besten im WLAN.`:g.name+'.'; $('lLoad').disabled=!ok||!!lprobe&&(lprobe.warte||lprobe.mb<.05); $('lLoad').textContent=lprobe&&!lprobe.warte?`Laden (${mbt(lprobe.mb)})`:'Größe prüfen';
}
const lneu=()=>{lprobe=null; lfehler=''; luftZeigen()};
async function luftLaden(g){
  if(ljob) return; lhalt=false; lfehler=''; ljob={id:g.id,n:0,of:0}; ls('luftlaeuft',g.id); luftZeigen(); wachHalten(); let ganz=false, t=0;
  try{try{await navigator.storage.persist()}catch(e){} ganz=await Luftbild.laden(g,(n,of)=>{ljob.n=n; ljob.of=of; if(Date.now()-t>250){t=Date.now(); luftZeigen()}},()=>lhalt)}catch(e){lfehler=(e&&e.name==='QuotaExceededError'?'Der freie Speicher auf dem Gerät reicht nicht.':e.message)+' Geladenes bleibt erhalten.'}
  ljob=null; lprobe=null; if(lhalt||ganz||!document.hidden) ls('luftlaeuft',null); await Luftbild.pruefen(); if(ganz){toast('Die scharfen Luftbilder sind auf dem Gerät.'); if(!sat) grundkarte('sat'); else if(scharf) scharf.redraw()} await pruefen(); zeigen(); wachHalten();
}
const luftWeiter=()=>{const g=!ljob&&ls('luftlaeuft')&&Luftbild.liste.find(g=>g.id===ls('luftlaeuft')&&!g.fertig); if(g) luftLaden(g)};
$('lArt').onclick=e=>{const b=e.target.closest('button'); if(b){lart=b.dataset.w; lneu()}}; $('lR').onclick=e=>{const b=e.target.closest('button'); if(b){lr[lart]=+b.dataset.r; lneu()}};
$('lQ').oninput=()=>{const q=glatt($('lQ').value.trim()); lplatz=null; const T=q.length<2?[]:finde(q).slice(0,6); $('lHits').innerHTML=T.map(p=>`<button data-k="${P.indexOf(p)}"><b>${esc(p.i)}</b><span>${esc(p.n)}</span></button>`).join(''); $('lHits').hidden=!T.length; lneu()};
$('lHits').onclick=e=>{const b=e.target.closest('button'); if(!b) return; lplatz=P[+b.dataset.k]; $('lQ').value=[lplatz.i,lplatz.n].filter(Boolean).join(' '); $('lHits').hidden=true; lneu()};
const lTipp=async()=>{if(ljob){lhalt=true; $('lLoad').disabled=true; return} const g=gebiet(); if(typeof g==='string') return; if(lprobe&&!lprobe.warte) return luftLaden(lprobe.g);
  const p=lprobe={g,warte:true}; lfehler=''; luftZeigen(); try{const r=await Luftbild.groesse(g), e=await navigator.storage.estimate().catch(()=>null); if(lprobe!==p) return; p.mb=r.mb; p.warte=false; if(e&&e.quota-e.usage<r.mb*1.1e6) lfehler=`Dafür ist auf dem Gerät zu wenig Platz frei (etwa ${mbt((e.quota-e.usage)/1e6)}).`}catch(e){if(lprobe!==p) return; lprobe=null; lfehler=e.message} luftZeigen()}; $('lLoad').onclick=lTipp;
/* Gebiet frei zeichnen: ein Finger zeichnet den Umriss, zwei Finger verschieben und zoomen die Karte */
let malt=false, mform=null, strich=null; const finger=new Set(), flaeche=L.layerGroup().addTo(map), GROSS=3500;
function malZeigen(){
  flaeche.clearLayers(); $('mal').hidden=!malt; if(!malt) return; const F=strich||mform, o={interactive:false,fillRule:'nonzero',smoothFactor:1,lineJoin:'round'};
  if(F&&F.length>1){const fn=strich?L.polyline:L.polygon; fn(F,{...o,color:'#fff',weight:7,opacity:.9,fill:false}).addTo(flaeche); fn(F,{...o,color:'#007aff',weight:4,fill:!strich,fillOpacity:.25}).addTo(flaeche)}
  const f=mform?km2(mform):0; $('malT').className=f>GROSS?'bad':''; $('malT').textContent=strich||!mform?'Umfahre das Gebiet mit einem Finger. Mit zwei Fingern verschiebst und zoomst du die Karte.':f>GROSS?`${num(Math.round(f/100)*100)} km² sind zu groß. Möglich sind bis ${num(GROSS)} km². Zeichne ein kleineres Gebiet.`:`${num(Math.max(1,Math.round(f)))} km² ausgewählt. Zum Ändern einfach neu zeichnen.`; $('malOk').disabled=!!strich||!mform||f>GROSS;
}
function malen(an){malt=an; strich=null; finger.clear(); map.getContainer().classList.toggle('malt',an); for(const k of ['dragging','doubleClickZoom','boxZoom']) map[k][an?'disable':'enable'](); if(an){mform=lform; map.closePopup(); ebZu(); $('hits').hidden=true; misst=false; messZeigen(); folgt=false; gpsZeigen()} malZeigen()}
const malBlatt=()=>{malen(false); zeigen(); $('sheet').showModal(); $('luft').scrollIntoView()};
map.getContainer().addEventListener('pointerdown',e=>{if(!malt||e.button>0) return; finger.add(e.pointerId); const p=map.mouseEventToLatLng(e); strich=finger.size===1?[[p.lat,p.lng]]:null; malZeigen()},true);
window.addEventListener('pointermove',e=>{if(!malt||!strich||!finger.has(e.pointerId)) return; const p=map.mouseEventToLayerPoint(e); if(p.distanceTo(map.latLngToLayerPoint(strich[strich.length-1]))<4) return; const q=map.layerPointToLatLng(p); strich.push([q.lat,q.lng]); malZeigen()});
for(const t of ['pointerup','pointercancel']) window.addEventListener(t,e=>{if(!finger.delete(e.pointerId)||!malt||!strich) return;
  const A=t==='pointerup'?strich.map(p=>map.latLngToLayerPoint(p)):[], b=A.length>3&&L.bounds(A).getSize(); strich=null; if(b&&Math.min(b.x,b.y)>=12) mform=L.LineUtil.simplify(A,1.5).map(p=>{const q=map.layerPointToLatLng(p); return [q.lat,q.lng]}); malZeigen()});
$('lMal').onclick=()=>{$('sheet').close(); malen(true)}; $('malX').onclick=malBlatt; $('malOk').onclick=()=>{lform=mform; lneu(); malBlatt(); lTipp()};
$('luftT').onclick=async e=>{const b=e.target.closest('button'); if(!b||ljob) return; const g=Luftbild.liste.find(g=>g.id===b.dataset.id); if(!g) return; if(b.dataset.tu==='weiter') return luftLaden(g);
  if(b.dataset.ja!=='1'){b.dataset.ja='1'; b.textContent='Wirklich löschen?'; setTimeout(()=>{if(b.isConnected){b.dataset.ja=''; b.textContent='Löschen'}},4000); return} b.disabled=true; b.textContent='Löscht …'; await Luftbild.loeschen(g.id); grundkarte(); if(scharf) scharf.redraw(); await pruefen(); lneu(); zeigen()};

/* ---------- Kartenstand und Download ---------- */
let da={}, job=null, fehler='', halt=false, belegt=null; // da: Zyklus → Zahl gespeicherter Kacheln
const voll=c=>(da[c]||0)>=S.liste.length, jetzt=()=>S.start(Date.now());
async function pruefen(){
  da={}; try{for(const c of await S.zyklen()) da[c]=await S.count(c)}catch(e){fehler='Der Speicher dieses Geräts lässt sich nicht öffnen.'}
  try{belegt=await navigator.storage.estimate()}catch(e){}
}
/* Gezeigt wird der heutige Zyklus, sobald er ganz geladen ist. Bis dahin bleibt ein älterer vollständiger in Gebrauch, mit Warnung */
function waehlen(){
  const n=jetzt(); let z=n; if(!voll(S.airac(n))) for(let i=1;i<=26;i++) if(voll(S.airac(n-i*28*864e5))){z=n-i*28*864e5; break}
  if(z!==zyk){zyk=z; if(map.hasLayer(layer)) layer.redraw(); else layer.addTo(map)}
}
function zeigen(){
  const c=S.airac(zyk), n=jetzt(), alt=zyk<n, cn=S.airac(n), ok=voll(cn), teil=da[cn]||0, ges=S.liste.length, pz=Math.floor(teil/ges*100);
  const dn=Hindernisse.info(), fr=frei(), ohne=eb.dfs&&!fr&&!ok&&!teil&&!alt; const kurz=ojob&&!fr&&!ok?['warn',`Lädt ${Math.floor(ojob.n/ojob.of*100)} %`]:fr&&!job?(dn.alt?['bad','Daten abgelaufen']:Strecken.info().alt?['warn','Teils abgelaufen']:['ok','Offline bereit']):job?['warn',`Lädt ${Math.floor(job.n/job.of*100)} %`]:alt?['bad','Karte abgelaufen']:ok?Hindernisse.info().alt?['warn','Daten abgelaufen']:['ok','Offline bereit']:teil?['warn',`Nur ${pz} % geladen`]:['warn','Nicht geladen'];
  const ca=fr?S.airac(dn.von):c; $('stand').innerHTML=`<b class="${kurz[0]}">${kurz[1]}</b>AIRAC ${ca}`; $('stand').setAttribute('aria-label',`${kurz[1]}, AIRAC ${ca}. Karte verwalten`);
  const sperre=ios&&!app; $('install').hidden=!sperre;
  const row=(a,b,k='')=>`<div class="row"><span>${a}</span><span class="${k}">${b}</span></div>`;
  let h=fr?row('Karte',`DFS und ${quelle===OSM?'OpenStreetMap':'Satellitenbild'}, vollständig`,'ok')+row('Kartenstand',`AIRAC ${S.airac(dn.von)}, ${dn.alt?'abgelaufen am':'gültig bis'} ${dt(dn.bis)}`,dn.alt?'bad':''):ohne?row('Grundkarte','nicht geladen','warn'):(alt?'':row('Ganz Deutschland',...(ok?['vollständig','ok']:teil?[`${pz} % geladen`,'warn']:['nicht geladen','warn'])))+row('Angezeigter Kartenstand',`AIRAC ${c}, gültig bis ${dt(S.ende(zyk)-864e5)}`,alt?'bad':'');
  let u=''; if(alt&&!fr) h+=row('Aktueller Kartenstand',`AIRAC ${cn}, ${teil?pz+' % geladen':'noch nicht geladen'}`,'warn');
  const hi=dn; h+=row('Amtliche Daten der DFS',`${num(Luftraum.info().f)} Lufträume, ${num(hi.n)} Hindernisse, ${num(Flugplaetze.info().n)} Flugplätze, ${hi.alt?'abgelaufen am':'gültig bis'} ${dt(hi.bis)}`,hi.alt?'bad':''); const sv=Strecken.info(); if(eb.dfs) h+=row('Ergänzt aus open flightmaps',`${num(sv.runden)} Platzrunden, ${num(sv.strecken)} VFR-Strecken, ${num(sv.luft)} Lufträume im Ausland, ${sv.alt?'abgelaufen am':'gültig bis'} ${dt(sv.bis)}`,sv.alt?'bad':'');
  if(belegt&&Object.keys(da).length) h+=row('Speicher belegt',`etwa ${num(Math.round(belegt.usage/1e6))} MB`);
  if(job) u+=`<progress max="${job.of}" value="${job.n}"></progress><p>${num(job.n)} von ${num(job.of)} Kartenteilen, ${num(Math.round(job.mb/1e6))} MB geladen. Bitte die App offen lassen. Nach einer Unterbrechung geht es an derselben Stelle weiter.</p>`;
  else if(ok) u+='<p><span class="ok">Auf dem Gerät.</span> Ihre Lufträume erscheinen, wenn unter „Ebenen“ die Lufträume der DFS aus sind.</p>'; else if(eb.dfs) u+='<p>Nicht nötig, solange die App die Lufträume der DFS zeigt.</p>';
  else if(!sperre) u+='<p>Am besten im WLAN laden. Die App muss dabei offen bleiben.</p>';
  if(ohne&&!sperre&&!ojob&&OSM.geht) h+='<p>Lade zuerst die Grundkarte OpenStreetMap, am besten im WLAN. Die App muss dabei offen bleiben. Danach funktioniert alles ohne Internet.</p>'; if(fehler) u+=`<p class="bad">${esc(fehler)}</p>`;
  $('state').innerHTML=h; $('ofmT').innerHTML=u; osmZeigen(); satZeigen(); luftZeigen();
  $('load').hidden=ok||sperre; $('load').textContent=job?'Anhalten':teil?'Weiter laden':(alt?'Neuen Kartenstand laden':'Ganz Deutschland laden')+' (etwa 1 GB)'; $('load').className=eb.dfs?'':'main';
  $('del').hidden=!!job||!Object.values(da).some(Boolean);
}
let wach=null; const wachHalten=async()=>{try{if((job||ojob||sjob||ljob||gpsId!=null)&&!document.hidden){if(!wach||wach.released) wach=await navigator.wakeLock.request('screen')} else if(wach){await wach.release(); wach=null}}catch(e){}};
async function laden(){
  if(job){halt=true; return}
  const z=jetzt(), c=S.airac(z); fehler=''; halt=false; job={n:da[c]||0,of:S.liste.length,mb:0}; ls('laeuft',true); zeigen(); wachHalten();
  let t=0, ganz=false;
  try{
    try{await navigator.storage.persist()}catch(e){}
    if(!await S.vorhanden(c).catch(()=>{throw new Error('Keine Verbindung zum Kartenserver.')})) throw new Error(`open flightmaps hat den Kartenstand AIRAC ${c} noch nicht veröffentlicht. Bitte später noch einmal versuchen.`);
    ganz=await S.laden(c,(n,of,mb)=>{job.n=n; job.mb=mb; da[c]=n; if(Date.now()-t>400){t=Date.now(); zeigen()}},()=>halt);
  }catch(e){fehler=e&&e.name==='QuotaExceededError'?'Der freie Speicher auf dem Gerät reicht nicht. Nach dem Löschen anderer Daten geht es hier weiter.':e.message; if(!/Quota/.test(e.name)) fehler+=' Geladenes bleibt erhalten.'}
  job=null; if(halt||ganz||!document.hidden) ls('laeuft',false); await pruefen();
  if(voll(c)){for(const x in da) if(x!==c){await S.del(x).catch(()=>{})} await pruefen(); toast('Die Karte ist vollständig auf dem Gerät.')}
  waehlen(); layer.redraw(); zeigen(); wachHalten();
}
$('load').onclick=laden;
$('del').onclick=async()=>{if($('del').dataset.ja!=='1'){$('del').dataset.ja='1'; $('del').textContent='Wirklich löschen? Noch einmal tippen'; setTimeout(()=>{$('del').dataset.ja=''; $('del').textContent='Luftfahrtkarte vom Gerät löschen'},4000); return}
  $('del').dataset.ja=''; $('del').textContent='Luftfahrtkarte vom Gerät löschen'; await S.leer(); fehler=''; await pruefen(); waehlen(); layer.redraw(); zeigen()};
$('stand').onclick=()=>{if(malt) malen(false); lprobe=null; zeigen(); $('sheet').showModal()}; $('shX').onclick=()=>$('sheet').close(); $('sheet').onclick=e=>{if(e.target===$('sheet')) $('sheet').close()};
$('ver').textContent='Version '+V+'.';

/* ---------- GPS ---------- */
let gpsId=null, folgt=false, pos=null, ich=null, kreis=null, voraus=null, uhr=0;
const KT=1.943844, FT=3.28084, drei=n=>String(Math.round(n)%360||360).padStart(3,'0');
const ziel=(la,lo,tc,nm)=>{const d=nm/60*D2R, a=la*D2R, t=tc*D2R, b=Math.asin(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(t)); return [b/D2R,lo+Math.atan2(Math.sin(t)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(b))/D2R]};
function gpsZeigen(){
  $('bGps').setAttribute('aria-pressed',gpsId==null?'false':folgt?'true':'mixed'); $('gps').hidden=gpsId==null; if(gpsId==null) return;
  if(!pos){$('gps').innerHTML='<p>GPS-Position wird gesucht …</p>'; return}
  const c=pos.coords, alt=Date.now()-pos.timestamp>15000, v=c.speed, fahrt=v!=null&&v>1.5, f=(l,w,e)=>`<div><span>${l}</span><b>${w}</b> <small>${e}</small></div>`;
  $('gps').innerHTML=alt?`<p class="bad"><b>Kein aktuelles GPS-Signal.</b> Letzte Position vor ${Math.round((Date.now()-pos.timestamp)/1000)} s.</p>`:
    f('Track',fahrt&&c.heading!=null&&!isNaN(c.heading)?drei(c.heading)+'°':'–','')+f('GS',v!=null?Math.round(v*KT):'–','kt')+f('GPS-Höhe',c.altitude!=null?num(Math.round(c.altitude*FT/10)*10):'–','ft')+f('Genauigkeit','±'+Math.round(c.accuracy),'m');
  const ll=[c.latitude,c.longitude], r=fahrt&&c.heading!=null&&!isNaN(c.heading);
  const farbe=alt?'#8e8e93':'#007aff', svg=r?`<svg viewBox="0 0 44 44" style="transform:rotate(${c.heading}deg)"><path d="M22 5 35 37 22 30 9 37z" fill="${farbe}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`:`<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="10" fill="${farbe}" stroke="#fff" stroke-width="4"/></svg>`;
  const icon=L.divIcon({className:'ich',html:svg,iconSize:[44,44],iconAnchor:[22,22]});
  if(!ich){ich=L.marker(ll,{icon,interactive:false,keyboard:false,zIndexOffset:1000}).addTo(map); kreis=L.circle(ll,{radius:c.accuracy,color:'#007aff',weight:1,fillOpacity:.1,interactive:false}).addTo(map); voraus=L.layerGroup().addTo(map)}
  ich.setLatLng(ll).setIcon(icon); kreis.setLatLng(ll).setRadius(c.accuracy); voraus.clearLayers();
  if(r&&!alt&&v*KT>25){const nm=v*KT/12; L.polyline([ll,ziel(...ll,c.heading,nm)],{color:'#fff',weight:6,interactive:false}).addTo(voraus); L.polyline([ll,ziel(...ll,c.heading,nm)],{color:'#007aff',weight:3,interactive:false}).addTo(voraus)} // Strecke der nächsten 5 Minuten
}
function gpsAus(t){if(gpsId!=null) navigator.geolocation.clearWatch(gpsId); gpsId=null; folgt=false; pos=null; clearInterval(uhr); [ich,kreis,voraus].forEach(l=>l&&l.remove()); ich=kreis=voraus=null; gpsZeigen(); wachHalten(); if(t) toast(t)}
function gpsAn(){
  if(!navigator.geolocation) return toast('Dieses Gerät gibt keine Position weiter.');
  folgt=true; let erst=true;
  gpsId=navigator.geolocation.watchPosition(p=>{pos=p; gpsZeigen(); if(folgt){const ll=[p.coords.latitude,p.coords.longitude]; if(erst) map.setView(ll,Math.max(map.getZoom(),10)); else map.panTo(ll,{animate:true})} erst=false},
    e=>{if(e.code===1) gpsAus('Der Zugriff auf den Standort ist nicht erlaubt. Bitte in den Einstellungen des Geräts freigeben.')},{enableHighAccuracy:true,maximumAge:1000,timeout:30000});
  uhr=setInterval(gpsZeigen,2000); gpsZeigen(); wachHalten();
}
/* Erster Tipp: an und folgen. Nach dem Verschieben: wieder zentrieren. Tipp beim Folgen: aus */
$('bGps').onclick=()=>{if(gpsId==null) gpsAn(); else if(folgt) gpsAus(); else{folgt=true; if(pos) map.panTo([pos.coords.latitude,pos.coords.longitude]); gpsZeigen()}};
map.on('dragstart',()=>{if(folgt){folgt=false; gpsZeigen()}});

/* ---------- Kurs und Entfernung messen ---------- */
let misst=false, pts=ls('mess')||[]; const linie=L.layerGroup().addTo(map);
function bein(a,b){
  const p1=a[0]*D2R, p2=b[0]*D2R, dl=(b[1]-a[1])*D2R, h=Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;
  return {nm:2*Math.asin(Math.sqrt(h))*6371.0088/1.852,tc:(Math.atan2(dl,Math.asinh(Math.tan(p2))-Math.asinh(Math.tan(p1)))/D2R+360)%360}; // Kurs wie mit dem Kursdreieck am mittleren Meridian
}
function messZeigen(){
  $('bMess').setAttribute('aria-pressed',misst); $('mess').hidden=!misst; linie.clearLayers(); ls('mess',pts); $('mBack').disabled=!pts.length;
  const B=pts.slice(1).map((p,i)=>bein(pts[i],p));
  if(pts.length>1) for(const o of [{color:'#fff',weight:8,opacity:.9},{color:'#d1007f',weight:4}]) L.polyline(pts,{...o,interactive:false}).addTo(linie);
  pts.forEach((p,i)=>{const m=L.marker(p,{draggable:misst,keyboard:false,interactive:misst,icon:L.divIcon({className:'',html:'<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="7" fill="#d1007f" stroke="#fff" stroke-width="3"/></svg>',iconSize:[44,44],iconAnchor:[22,22]})}).addTo(linie); m.on('dragend',()=>{const q=m.getLatLng(); pts[i]=[q.lat,q.lng]; messZeigen()})});
  B.forEach((b,i)=>{const a=map.latLngToLayerPoint(pts[i]), e=map.latLngToLayerPoint(pts[i+1]); if(a.distanceTo(e)<90) return; L.marker(map.layerPointToLatLng(a.add(e).divideBy(2)),{interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:`<div class="mlab">${drei(b.tc)}° ${b.nm.toFixed(1).replace('.',',')} NM</div>`})}).addTo(linie)});
  $('messT').innerHTML=!B.length?`<p>${pts.length?'Nächsten Punkt antippen.':'Startpunkt auf der Karte antippen.'}</p>`:'<table>'+B.map((b,i)=>`<tr><td>Abschnitt ${i+1}</td><td>rwK ${drei(b.tc)}°</td><td>${b.nm.toFixed(1).replace('.',',')} NM</td></tr>`).join('')+(B.length>1?`<tr><td>Gesamt</td><td></td><td>${B.reduce((s,b)=>s+b.nm,0).toFixed(1).replace('.',',')} NM</td></tr>`:'')+'</table>';
  $('messT').scrollTop=1e6;
}
map.on('click',e=>{$('hits').hidden=true; $('q').blur(); if(malt) return; if(misst){pts.push([e.latlng.lat,e.latlng.lng]); messZeigen()} else if(!ebZu()) Hindernisse.tipp(e)}); map.on('zoomend',()=>messZeigen());
$('bMess').onclick=()=>{if(malt) malen(false); misst=!misst; messZeigen()}; $('mBack').onclick=()=>{pts.pop(); messZeigen()}; $('mEnd').onclick=()=>{misst=false; messZeigen()};

/* ---------- Flugplatzsuche ---------- */
const dfs=Flugplaetze.liste(), da_=new Set(dfs.map(p=>p.i)); // DFS, open flightmaps, sonst OurAirports
const P=[...dfs.map(p=>({i:p.i,ll:p.p,n:p.n})),...PLAETZE.split('\n').map(l=>{const [i,la,lo,...n]=l.split(';'); return {i,ll:[+la,+lo],n:n.join(';')}}).filter(p=>!da_.has(p.i))], glatt=s=>s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
P.forEach(p=>p.s=glatt(p.i+' '+p.n)); let ring=null, R=[];
const finde=q=>P.filter(p=>p.s.includes(q)).sort((a,b)=>(b.s.startsWith(q)-a.s.startsWith(q))||a.n.localeCompare(b.n)).slice(0,12);
function suchen(){
  const q=glatt($('q').value.trim()); if(q.length<2){$('hits').hidden=true; R=[]; return}
  R=finde(q);
  $('hits').innerHTML=R.length?R.map((p,i)=>`<button data-i="${i}"><b>${esc(p.i)}</b><span>${esc(p.n)}</span></button>`).join(''):'<p>Kein Flugplatz gefunden</p>'; $('hits').hidden=false;
}
function hin(p){$('hits').hidden=true; $('q').value=[p.i,p.n].filter(Boolean).join(' '); $('q').blur(); if(folgt){folgt=false; gpsZeigen()} map.setView(p.ll,sat?14:12); if(ring) ring.remove(); ring=L.circleMarker(p.ll,{radius:26,color:'#ff3b30',weight:4,fill:false,interactive:false}).addTo(map); setTimeout(()=>{if(ring){ring.remove(); ring=null}},8000)}
$('q').oninput=suchen; $('q').onfocus=()=>{$('q').select(); suchen()}; $('q').onkeydown=e=>{if(e.key==='Enter'&&R[0]) hin(R[0])};
$('hits').onclick=e=>{const b=e.target.closest('button'); if(b) hin(R[+b.dataset.i])};

/* ---------- Start ---------- */
document.addEventListener('visibilitychange',()=>{if(document.hidden) return; wachHalten(); Hindernisse.neu(); if(!job){waehlen(); zeigen(); if(ls('laeuft')) laden(); if(!ojob&&ls('osmlaeuft')) osmLaden(); if(!sjob&&ls('satlaeuft')) satLaden(); luftWeiter()} if(navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
window.addEventListener('offline',()=>{grundkarte(); zeigen()}); window.addEventListener('online',()=>{grundkarte(); if(scharf) scharf.redraw(); zeigen(); layer.redraw(); if(!job&&ls('laeuft')) laden(); if(!ojob&&ls('osmlaeuft')) osmLaden(); if(!sjob&&ls('satlaeuft')) satLaden(); luftWeiter()});
messZeigen();
(async()=>{await Promise.all([pruefen(),OSM.pruefen(),Gelaende.pruefen(),Satellit.pruefen(),Luftbild.pruefen()]); grundkarte(); waehlen(); zeigen(); if(ls('osmlaeuft')) osmLaden(); if(ls('satlaeuft')) satLaden(); luftWeiter(); if(ls('laeuft')) laden(); else if(!Object.keys(da).length&&!frei()) $('stand').click()})();
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
  const neu=!!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(neu) toast('Eine neue Version ist geladen.','Jetzt öffnen',()=>location.reload())});
}
})();

/* Kurzversion (kurz.html): nur SkyDemon-Import, Wind und Seite 1 des Flugdurchführungsplans.
   Ersetzt ablauf.js. Rechnet nichts selbst, sondern nutzt calcRoute(), navlog() und den PDF-Export der Vollversion;
   gebaut wird die Seite mit tools/build-kurz.py. window.KURZ schaltet pdf-export.js auf Seite 1 um. */
(()=>{
const SAFE='efmd_safe'; // im gebauten kurz.html heißen alle Schlüssel kurz_…, damit die Planung der Vollversion unberührt bleibt
const row=id=>$(id).closest('.row'), set=(el,h)=>{if(el._h!==h){el.innerHTML=h; el._h=h}};
const safe=()=>hhmmOf($('kSafe').value), mins=t=>{const [h,m]=t.split(':').map(Number); return h*60+m};
window.KURZ={safe:()=>(safe()||':').split(':')};

/* ---------- Aufbau: benötigte Felder der übrigen Schritte auf die eine Seite holen ---------- */
document.title='Flugdurchführungsplan kurz';
const P=$('p-route'), plan=row('rAlt').parentNode, more=row('rVar').parentNode;
P.querySelector('h1').textContent='Flugdurchführungsplan';
P.querySelector('h1').insertAdjacentHTML('afterend','<p class="note" id="kLead">Kurzversion: nur Seite 1. Kraftstoff, Masse und Schwerpunkt, Start- und Landestrecke, Wetter und NOTAM werden hier nicht berechnet oder geprüft.</p>');
plan.insertBefore(row('rTas'),more.closest('details')); plan.insertBefore(row('pwr'),more.closest('details')); $('tasNote').id='kTas';
$('rCouple').closest('.row').hidden=true; $('rCouple').checked=true;
more.append($('wahlBox'));
const col=document.createElement('div');
col.innerHTML=`<h3>Angaben für das Formular</h3><div class="list" id="kForm"><div class="row"><div class="lab">Sichere Flugzeit<small id="kSafeS"></small></div><input type="text" id="kSafe" placeholder="h:mm" autocomplete="off" aria-label="Sichere Flugzeit in Stunden und Minuten"><span class="unit">h</span></div></div>`;
plan.closest('.g2').append(col);
const form=col.querySelector('#kForm'); [row('bSS'),row('bFreqDep'),row('bFreqDst'),$('bInfo').closest('details')].forEach(e=>form.append(e));
$('bInfo').closest('details').querySelector('.val').textContent='4 Zeilen'; row('bSS').querySelector('small').id='kSsS';
$('navTab').closest('details').querySelector('summary').innerHTML='<span class="lab">Bemerkungen je Kontrollpunkt</span>';
$('navTab').closest('details').querySelector('p').remove();
$('plogCmp').closest('details').hidden=true;
P.insertAdjacentHTML('beforeend','<details class="more" id="kInfo" hidden><summary></summary><div class="msgs"></div></details>');
document.querySelector('.brand').insertAdjacentHTML('afterend','<button class="btn sec" type="button" id="kNew">Neuer Flug</button>');
document.querySelector('footer').innerHTML=`Kurzversion v${VERSIONS[0].v} · Eingaben werden lokal im Browser gespeichert · Maßgeblich sind das gültige Flughandbuch und die amtlichen Unterlagen.`;
$('stepBack').remove(); $('stepNext').textContent='PDF erstellen'; $('foot').hidden=false;
$('kSafe').value=localStorage.getItem(SAFE)||'';
$('kSafe').addEventListener('input',()=>{localStorage.setItem(SAFE,$('kSafe').value); all()});

/* ---------- Meldungen ---------- */
const noTas=()=>$('rTas').value!=='plog'&&!!crz(num('rAlt')).kd;
badList=()=>{const t=[]; if(RT.dayMsg&&RT.dayMsg[0]==='bad') t.push(RT.dayMsg[1]);
  const s=safe(); if(s&&RT.tMin>mins(s)) t.push(`Flugzeit ${hm2(RT.tMin)} h ist länger als die sichere Flugzeit ${hm2(mins(s))} h.`);
  if(ROUTE&&RT.rows&&RT.rows.some(r=>!isFinite(r.gs)||r.gs<=0)) t.push('Grundgeschwindigkeit und Zeiten nicht berechenbar.');
  return t};
const DROP=/^(Kraftstoffvorrat im PLOG|SkyDemon rechnet den Mindestkraftstoff)/; // betrifft nur Schritte der Vollversion
impMsg=list=>{
  const l=list.filter(m=>!DROP.test(m[1])).map(([c,t])=>{
    if(/^SkyDemon speichert im Flugplan keine/.test(t)) return ROUTE&&ROUTE.wps&&ROUTE.wps.slice(0,ROUTE.di+1).some(w=>!w.name&&!w.icao)&&['info','SkyDemon speichert im Flugplan keine Wegpunktnamen. Sie kommen dazu, sobald du auch die GPX-Datei oder den PLOG lädst.'];
    if(/^Wind stärker als TAS/.test(t)&&noTas()) return ['bad',`Eigengeschwindigkeit fehlt (${esc(crz(num('rAlt')).kd)}). Bitte die Ausführung unter „Weitere Einstellungen“ wählen, die TAS aus dem PLOG nehmen oder im Navigationsplan eintragen.`];
    return [c,t]}).filter(Boolean);
  const html=a=>a.map(m=>`<div class="msg ${m[0]}"><div>${m[1]}</div></div>`).join(''), top=ROUTE?l.filter(m=>/bad|warn/.test(m[0])):l, rest=l.filter(m=>!top.includes(m));
  $('impMsgs').innerHTML=html(top); const d=$('kInfo'); d.hidden=!rest.length; d.children[0].textContent=rest.length===1?'1 Hinweis':rest.length+' Hinweise'; d.children[1].innerHTML=html(rest)};
const toast0=toast; toast=(t,...a)=>toast0(t.replace(' Tanks und Beladung bitte neu eintragen.',''),...a);

/* ---------- Neuer Flug; eine Datei für eine andere Strecke beginnt ihn von selbst ---------- */
window.flowReset=()=>{}; // Prüfhaken gibt es hier nicht
function neu(){
  IDS.forEach(i=>{if(KEEP.includes(i)) return; const e=$(i); if(e.type==='checkbox') e.checked=DEFAULTS[i]; else e.value=DEFAULTS[i]});
  $('kSafe').value=''; localStorage.removeItem(SAFE); $('rDwTxt').value=''; ROUTE=null; BRMSG=[]; BR={rem:{},day:{},ad:{}}; localStorage.removeItem('efmd_route');
}
$('kNew').onclick=()=>{if(ROUTE&&!confirm('Neuen Flug beginnen? Die aktuelle Planung wird verworfen.')) return; neu(); IMPLOG=[]; all(); window.scrollTo({top:0})};
const ends=(W,d)=>[W[0],W[d]].map(w=>w.icao||'');
const other=(gpx,plog)=>{
  if(!ROUTE||!ROUTE.wps) return false; const o=ends(ROUTE.wps,destIdx()), dif=(a,b)=>!!a&&!!b&&a!==b;
  if(gpx){ if(dif(o[0],gpx.wps[0].icao)) return true; const z=gpx.di!=null?[gpx.wps[gpx.di]]:gpx.wps.slice(1); return !!o[1]&&z.some(w=>w.icao)&&!z.some(w=>w.icao===o[1]) } // GPX nennt das Ziel nicht ausdrücklich
  const l=plog&&plog.legs[plog.mainLegs-1]; return !!l&&dif(o[1],icaoOf(l.to))};
const imp0=applyImport; applyImport=(gpx,plog)=>{
  if(other(gpx,plog)){neu(); IMPLOG.push(['warn','Andere Strecke geladen: Abflugzeit, Wind und alle Angaben des vorigen Flugs sind geleert.'])}
  BRMSG=[]; imp0(gpx,plog)};

/* ---------- Anzeige; wird von drawPlans() nach jeder Rechnung aufgerufen ---------- */
window.drawFlow=()=>{
  const N=navlog(), etd=parseEtd($('rEtd').value), PL=ROUTE&&ROUTE.plog, ap=s=>icaoOf(s)||shortAp(s), plogTas=$('rTas').value==='plog';
  P.classList.toggle('has',!!ROUTE); $('kLead').hidden=!!ROUTE; $('kNew').hidden=!ROUTE; $('foot').hidden=!ROUTE;
  set($('hdRoute'),N?`${esc(ap(N.dep))} → ${esc(ap(N.dst))}`:'Neuer Flug'); set($('hdSub'),etd!=null?`${new Date(etd).toISOString().slice(0,10).split('-').reverse().join('.')} · ${hhmm(etd)} Z`:'');
  if(ROUTE) set($('impInfo'),`${esc(ROUTE.name||'Route')}<small>${[ROUTE.wps&&(ROUTE.src||'GPX'),PL&&'PLOG'].filter(Boolean).join(' und ')} geladen</small>`);
  row('rWdir').hidden=$('rWsrc').value!=='man'; if(window.drawDwd) drawDwd();
  row('pwr').hidden=plogTas; const t=kt(crz(num('rAlt')).tas); set($('kTas'),isFinite(t)?`TAS ${f(t)} kt in ${f(num('rAlt'))} ft`:'');
  $('wahlBox').hidden=!(AC.wahl||[]).some(w=>w.id==='motor'); // die übrigen Ausführungen betreffen nur Tanks und Beladung
  set($('kSafeS'),`max. Flugzeit minus 30 min${PL&&PL.endurMin!=null?`. Höchstflugdauer im PLOG: ${hm2(PL.endurMin)} h`:', leer bleibt das Feld frei'}`);
  if(!ssAuto()) $('bSS').placeholder='hh:mm'; set($('kSsS'),ssAuto()?'leer: Vorschlag aus dem PLOG':'steht nur im PLOG, sonst bitte eintragen');
  set($('sumFreq'),N&&PL&&PL.freqs.length?`${PL.freqs.length} aus dem PLOG`:'');
  // Stand vor dem PDF
  const m=badList().map(x=>['bad',x]), n=N?N.secs.length:0, s=$('kSafe').value.trim(), info=$('bInfo').value.split(/\r?\n/).filter(x=>x.trim()).length;
  if(n>12) m.push(['bad',`Das Formular hat Platz für 12 Abschnitte, die Route hat ${n}. Die übrigen fehlen im PDF.`]);
  if(s&&!safe()) m.push(['bad','Sichere Flugzeit bitte als h:mm eintragen.']);
  if($('bSS').value.trim()&&!hhmmOf($('bSS').value)) m.push(['warn','Sonnenuntergang bitte als HH:MM eintragen.']);
  if(info>4) m.push(['warn','Freigaben und Info: Nur die ersten 4 Zeilen passen ins Formular.']);
  if(N&&etd==null) m.push(['warn','Abflugdatum oder Abflugzeit fehlt.']);
  const leer=[!s&&'Sichere Flugzeit',!$('bSS').value.trim()&&!ssAuto()&&'Sonnenuntergang'].filter(Boolean); if(N&&leer.length) m.push(['info',`Bleibt im PDF leer: ${leer.join(', ')}`]);
  m.push(...BRMSG.filter(x=>x[0]!=='ok')); if(BRMSG.some(x=>x[0]==='ok')&&!m.some(x=>x[0]==='bad')) m.unshift(...BRMSG.filter(x=>x[0]==='ok'));
  const x=m[0]; $('stepMsg').textContent=x?x[1].replace(/<[^>]+>/g,''):'Bereit für das PDF'; $('stepMsg').className='m '+(x?{bad:'t-bad',warn:'t-warn',ok:'t-ok'}[x[0]]||'':'t-ok');
};
document.addEventListener('input',()=>{BRMSG=[]},true); // „PDF erzeugt“ gilt nur bis zur nächsten Eingabe
$('stepNext').onclick=async()=>{BRMSG=[]; try{await exportPDF()}catch(e){console.error(e); BRMSG=[['bad','PDF konnte nicht erzeugt werden: '+esc(e.message)]]} drawFlow()};
$('swapFiles').textContent='Weitere Datei laden'; $('swapFiles').onclick=()=>$('files').click();
$('legAll').onclick=()=>{$('legAll').textContent=$('legTab').classList.toggle('full')?'Weniger Spalten':'Alle Spalten'};

all(); go('route');
})();

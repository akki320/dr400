/* Rückflug: dreht die geladene Route um und passt alles an, was nur für den Hinflug galt.
   Zustand in ROUTE.ret (geht mit der Route in localStorage und in die Planungsdatei):
   hin = vollständige Hinflugplanung, tanks = Tankinhalt beim Start des Hinflugs, burn/refuel = Liter,
   from = Entnahme, etaHin, open = noch nicht geprüfte Eingaben (Feld-IDs), alt = Eingaben zum Ausweichplatz. */
(()=>{
const r1=v=>Math.round(v*10)/10, dec=s=>{const v=parseFloat(String(s).replace(',','.')); return isFinite(v)?v:null};
const TANK={rear:'fr',fl:'ffl',fr:'ffr',aux:'fa'};
const saveRoute=()=>localStorage.setItem('efmd_route',JSON.stringify(ROUTE));
const label=w=>[w.icao,shortAp(w.name)].filter(Boolean).join(' ')||'Flugplatz';
let AP=null;
function airports(){ if(!AP){AP={}; (window.FLUGPLAETZE||'').split('\n').forEach(l=>{const p=l.split(';'); if(p.length>3) AP[p[0]]={icao:p[0],lat:+p[1],lon:+p[2],name:p[3]}})} return AP }
window.retAirports=airports;

/* ---------- Sonnenuntergang (NOAA-Näherung, Sonnenoberrand am Horizont) ---------- */
function sunset(lat,lon,y,m,d){
  const day=Math.round((Date.UTC(y,m-1,d)-Date.UTC(y,0,0))/864e5), g=2*Math.PI/365*(day-1+.25);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dc=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const c=Math.cos(90.833*D2R)/(Math.cos(lat*D2R)*Math.cos(dc))-Math.tan(lat*D2R)*Math.tan(dc); if(Math.abs(c)>1) return '';
  const t=Math.floor(720-4*lon-eq+4*Math.acos(c)/D2R); return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
window.retSunset=()=>{const m=$('rEtd').value.match(/(\d{4})-(\d{2})-(\d{2})/); if(!m||!ROUTE||!ROUTE.ret||!ROUTE.wps) return ''; const z=ROUTE.wps[destIdx()]; return z?sunset(z.lat,z.lon,+m[1],+m[2],+m[3]):''};

/* ---------- Kraftstoff ---------- */
function restFuel(q){ // Tankinhalt beim Start des Rückflugs
  const t=drain(q.tanks,Math.max(0,q.burn),q.from); let a=Math.max(0,q.refuel||0);
  const put=(k,cap)=>{const x=Math.max(0,Math.min(a,cap-t[k])); t[k]+=x; a-=x};
  put('rear',AC.cap.rear??0); const half=a/2; let l=Math.max(0,Math.min(half,AC.cap.fl-t.fl)); t.fl+=l; a-=l; put('fr',AC.cap.fr); put('fl',AC.cap.fl);
  t.rear+=a; // passt nicht mehr: Masse & Schwerpunkt meldet den überfüllten Tank
  const soll=r1(sumL(t)); Object.keys(t).forEach(k=>t[k]=r1(t[k])); const k=Object.keys(t).reduce((x,y)=>t[y]>t[x]&&y!=='rear'||x==='rear'&&t[y]>0?y:x,'rear');
  t[k]=r1(t[k]+soll-sumL(t)); return t; // Rundungsrest, damit die Summe stimmt
}
const sumL=t=>r1(t.rear+t.fl+t.fr+t.aux);
function writeFuel(){const t=restFuel(ROUTE.ret); Object.entries(TANK).forEach(([k,id])=>$(id).value=t[k])}
const fuelManual=()=>{const t=restFuel(ROUTE.ret); return Object.entries(TANK).some(([k,id])=>Math.abs((k==='aux'&&!$('auxOn').checked?0:num(id))-t[k])>.05)};
window.retFuelText=()=>{const q=ROUTE&&ROUTE.ret; if(!q||fuelManual()) return ''; return `${f(sumL(q.tanks),1)} l - ${f(Math.min(q.burn,sumL(q.tanks)),1)} l Hinflug${q.refuel?` + ${f(q.refuel,1)} l nachgetankt`:''} = ${f(WB.totL,1)} l`};

/* ---------- Offene Prüfpunkte ---------- */
const OPEN={rwy:['dep','Bahnrichtung'],avail:['dep','TORA'],surfTO:['dep','Belag'],wspd:['dep','Wind'],oat:['dep','Temperatur'],qnh:['dep','QNH'],
  drwy:['dst','Bahnrichtung'],dlda:['dst','LDA'],brk:['dst','Bremsen'],dwspd:['dst','Wind'],doat:['dst','Temperatur'],dqnh:['dst','QNH'],rWspd:['','Höhenwind der Strecke']};
const ALIAS={wdir:'wspd',dwdir:'dwspd',rWdir:'rWspd',rWsrc:'rWspd',rDw:'rWspd'};
window.retDone=ids=>{const q=ROUTE&&ROUTE.ret; if(!q) return; const k=ids.filter(Boolean).map(i=>ALIAS[i]||i); if(q.open.some(i=>k.includes(i))){q.open=q.open.filter(i=>!k.includes(i)); saveRoute()}};
['input','change'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target.id) retDone([e.target.id])},true)); // vor all()
function openText(){
  const q=ROUTE.ret, W=ROUTE.wps, by=r=>q.open.filter(i=>OPEN[i]&&OPEN[i][0]===r).map(i=>OPEN[i][1]).join(', ');
  return [['dep',W&&W[0]],['dst',W&&W[destIdx()]]].map(([r,w])=>by(r)&&`${w?label(w):r} (${by(r)})`).concat(by('')).filter(Boolean);
}
window.retBad=()=>{if(!ROUTE||!ROUTE.ret) return []; const t=openText(); return t.length?[`Rückflug, noch nicht geprüft: ${t.join('; ')}.`]:[]};

/* ---------- Umdrehen ---------- */
function reverseRoute(){
  if(!ROUTE||!ROUTE.wps) return;
  const hin=JSON.parse(JSON.stringify(planObject())); // ruft all() auf, RT und WB sind danach aktuell
  const W=ROUTE.wps, di=destIdx(), P=ROUTE.plog, aligned=routeAlign(), etaHin=RT.eta;
  const wps=W.slice(0,di+1).reverse().map(({msa,lvl,neu,ov,dg,...w})=>w);
  let plog=P||null;
  if(P){
    const L=aligned?P.legs.slice(0,di):[];
    plog={...P,abgeleitet:true,mainLegs:L.length,etd:null,eta:null,sr:null,mct:null,ss:null,ect:null,minFuel:null,fob:null,endurMin:null,totDist:null,totMin:null,
      depElev:P.dstElev??null,dstElev:P.depElev??null,altElev:null,elevs:null,
      legs:L.map((l,i)=>({...l,to:i?L[i-1].to:label(W[0]),tt:l.tt==null?null:norm360(l.tt+180),tm:l.tm==null?null:norm360(l.tm+180),mh:null,gs:null,cum:null,min:null,cumMin:null})).reverse()};
  }
  const inp=hin.inputs, swap=(a,b)=>{const x=$(a).value; $(a).value=$(b).value; $(b).value=x};
  const ad=k=>BR.ad[k]||{}, dep=wps[0], dst=wps[wps.length-1], key=(w,r)=>w.icao||icaoOf(label(w))||r;
  const str=w=>String(ad(key(w,'')).str||'').split('/').map(x=>/^\s*\d+([.,]\d+)?\s*$/.test(x)?x.trim():'');
  swap('elev','delev'); swap('qnh','dqnh'); swap('oat','doat'); swap('rwy','drwy'); swap('wdir','dwdir'); swap('bFreqDep','bFreqDst');
  setCols(); // andere Massen: Tabellenspalte neu vorschlagen
  $('wspd').value=0; $('dwspd').value=0; ['met','metA','dmet','dmetA'].forEach(i=>$(i).value='');
  swap('tafA','dtafA'); ['','d'].forEach(k=>{const t=tafApplied(k); if(t) applyTaf(k,t)}); // TAF bleibt beim Platz, eingesetzter Wind nicht
  $('avail').value=str(dep)[0]||''; $('dlda').value=str(dst)[1]||''; // TORA und LDA sind verschiedene Werte, daher nur aus den Flugplatzdaten
  const surf=ad(key(dep,'')).surf; $('surfTO').value=surf?(/gras/i.test(surf)?'grass':'hard'):'grass'; // unbekannt: Gras ist die längere Strecke
  if(inp.surfTO==='hard') $('brk').value='brk';
  if(!$('rCouple').checked){$('hw').value=-num('hw')||0; $('altDist').value=0}
  $('rEtd').value=(inp.rEtd.match(/\d{4}-\d{2}-\d{2}/)||[''])[0];
  ['bSS','bInfo','bPib','bPibTs','bNotam','bWxUntil','bWxHead','bWx'].forEach(i=>$(i).value=''); $('bNoNotam').checked=false; $('bGafor').checked=false;
  const cond=r=>{const c=(BR.day[r]||{}).cond; return c?{cond:c}:{}}; BR={...BR,rem:{},day:{dep:cond('dst'),dst:cond('dep')}};
  const ret={abgeleitet:true,hin,etaHin,tanks:{...WB.L},burn:r1(WB.burnL),burnPlan:r1(WB.burnL),refuel:0,from:$('burnFrom').value,open:Object.keys(OPEN),alt:{}};
  ROUTE={...ROUTE,orig:undefined,fremd:undefined,load:null,name:`${wps[0].name||wps[0].icao} - ${dst.name||dst.icao}`,wps,plog,di:wps.length-1,ret};
  IMPLOG=[]; BRMSG=[]; writeFuel(); saveRoute(); BOX=''; if(window.flowReset) flowReset(); all(); if(window.go) go('route');
}
/* Neuer Import über einem Rückflug (aus applyImport) */
window.retImport=(R,gpx,plog)=>{
  if(gpx){ if(gpx.di==null) delete R.di; if(R.plog&&R.plog.abgeleitet) R.plog=null;
    const o=ROUTE&&ROUTE.wps, ap=w=>w.icao||w.name; if(R.ret&&!(o&&ap(o[0])===ap(gpx.wps[0]))) delete R.ret } // anderer Abflugplatz: neuer Flug
  if(!R.ret) return; R.ret={...R.ret,abgeleitet:false};
  if(plog&&!gpx&&R.di!=null&&plog.legs.length===R.di&&R.wps.length>R.di+1) R.wps=R.wps.slice(0,R.di+1); // PLOG ohne Ausweichstrecke
  if(plog&&plog.legs.some(l=>l.ws>0)) R.ret.open=R.ret.open.filter(i=>i!=='rWspd');
};

/* ---------- Ausweichplatz ---------- */
function altPoint(){ // aus den Eingaben: Punkt, null (leer) oder Fehlertext
  const a=ROUTE.ret.alt, z=ROUTE.wps[ROUTE.di], c=(a.icao||'').trim().toUpperCase(); if(!c) return null;
  if(!/^[A-Z]{4}$/.test(c)) return 'Bitte die vierstellige ICAO-Kennung eingeben.';
  if(c===z.icao) return `${c} ist das Ziel des Rückflugs.`;
  const known=(ROUTE.ret.hin.route.wps||[]).find(w=>w.icao===c)||airports()[c];
  if(known) return {lat:known.lat,lon:known.lon,name:known.name,icao:c};
  const nm=dec(a.nm), tc=dec(a.tc); if(!(nm>0)||tc==null) return `${c} ist nicht in der Platzliste. Bitte Entfernung und Kurs vom Ziel aus eintragen.`;
  const d=nm/NM_R, b=tc*D2R, f1=z.lat*D2R, f2=Math.asin(Math.sin(f1)*Math.cos(d)+Math.cos(f1)*Math.sin(d)*Math.cos(b));
  return {lat:f2/D2R,lon:z.lon+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(f1),Math.cos(d)-Math.sin(f1)*Math.sin(f2))/D2R,name:(a.name||'').trim(),icao:c};
}
function setAlt(){
  const a=ROUTE.ret.alt, p=altPoint(), P=ROUTE.plog, di=ROUTE.di; ROUTE.wps=ROUTE.wps.slice(0,di+1);
  if(P){P.legs=P.legs.slice(0,P.mainLegs); P.altElev=null}
  if(p&&typeof p==='object'){
    const msa=dec(a.msa), lvl=dec(a.lvl); ROUTE.wps.push({...p,eleFt:null,level:null,...(msa!=null?{msa}:{}),...(lvl!=null?{lvl}:{})});
    if(P&&P.legs.length){const l=P.legs[P.legs.length-1]; P.legs.push({msa:'',level:'',tas:l.tas,wd:l.wd,ws:l.ws,tt:0,dist:0,cum:null,min:null,cumMin:null,to:label(p)})}
    const H=ROUTE.ret.hin.route, hp=H.plog, hw=H.wps; // Platzhöhe nur, wenn sie der PLOG des Hinflugs kennt
    if(P&&hp) P.altElev=p.icao===hw[0].icao?hp.depElev??null:p.icao===hw[hw.length-1].icao?hp.altElev??null:null;
  }
  saveRoute(); all();
}

window.retSetAlt=setAlt;

/* ---------- Anzeige ---------- */
let BOX='';
const row=(l,s,inner)=>`<div class="row"><div class="lab">${l}<small>${s}</small></div>${inner}</div>`;
const inp=(k,u,ph='',w=96)=>`<input type="text" ${/icao|name/.test(k)?'autocapitalize="characters" autocomplete="off"':'inputmode="decimal"'} data-ret="${k}" aria-label="${ARIA[k]}" placeholder="${esc(ph)}" style="width:${w}px"><span class="unit">${u}</span>`;
const ARIA={'alt.name':'Name des Ausweichflugplatzes','alt.nm':'Entfernung vom Ziel in NM','alt.tc':'Kurs vom Ziel rechtweisend','alt.msa':'MSA der Ausweichstrecke in ft','alt.lvl':'Flughöhe der Ausweichstrecke in ft',burn:'Verbrauch auf dem Hinflug in Litern',refuel:'Nachgetankte Liter'};
const msg=(c,t)=>`<div class="msg ${c}"><div>${t}</div></div>`;
window.drawReturn=()=>{
  const q=ROUTE&&ROUTE.ret, box=$('retBox'); $('retFuelNote').textContent=q?(retFuelText()?`Rückflug: ${retFuelText()}`:'Rückflug: Tanks von Hand geändert, der Restkraftstoff vom Hinflug gilt nicht mehr.'):'';
  if(!ROUTE) {BOX='';return}
  if(!q){ const ok=!!ROUTE.wps, h=`<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>Rückflug</b><div class="note">${ok?'Dreht die Route um und zieht den geplanten Verbrauch vom Tankinhalt ab. Der Hinflug bleibt gespeichert.':'Dafür wird der Flugplan oder die GPX-Datei der Route gebraucht.'}</div></div><button class="btn" type="button" data-act="rev"${ok?'':' disabled style="opacity:.4"'}>Rückflug erzeugen</button></div>`;
    if(BOX!==h) box.innerHTML=BOX=h; return }
  const W=ROUTE.wps, di=destIdx(), z=W[di], a=q.alt, ap=q.abgeleitet?altPoint():null, unk=a.icao&&/^[A-Z]{4}$/i.test(a.icao.trim())&&!airports()[a.icao.trim().toUpperCase()]&&!(q.hin.route.wps||[]).some(w=>w.icao===a.icao.trim().toUpperCase());
  const base=`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><h2 style="margin:0;flex:1">Rückflug ${esc(label(W[0]))} → ${esc(label(z))}</h2><button class="btn sec" type="button" data-act="hin">Zurück zum Hinflug</button><button class="btn sec" type="button" data-act="rev">Nochmals umdrehen</button></div>
  <div class="grid g2"><div><h3>Ausweichflugplatz</h3><div class="list">`+(q.abgeleitet?
      row('Ausweichflugplatz','ICAO-Kennung',`<input type="text" list="retNear" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" data-ret="alt.icao" aria-label="Ausweichflugplatz ICAO" placeholder="z. B. ${near(z)[0]?.icao||''}" style="width:110px;text-transform:uppercase"><datalist id="retNear">${near(z).map(p=>`<option value="${p.icao}">${esc(p.name)} · ${f(p.d)} NM</option>`).join('')}</datalist>`)
      +(unk?row('Name','',inp('alt.name','','',160))+row('Entfernung vom Ziel','',inp('alt.nm','NM'))+row('Kurs vom Ziel','rechtweisend',inp('alt.tc','°')):'')
      +row('MSA der Ausweichstrecke','leer lassen, wenn nicht bekannt',inp('alt.msa','ft'))+row('Flughöhe der Ausweichstrecke','leer: Reiseflughöhe',inp('alt.lvl','ft',String(num('rAlt'))))
      :`<div class="row"><div class="lab">Aus der importierten Route<small>Änderungen über einen neuen Import</small></div></div>`)
    +`</div></div><div><h3>Kraftstoff</h3><div class="list">`+row('Beim Start des Hinflugs','',`<b>${f(sumL(q.tanks),1)}</b><span class="unit">L</span>`)
    +row('Verbrauch auf dem Hinflug',`geplant ${f(q.burnPlan,1)} L, ohne Reserve und Ausweichstrecke`,inp('burn','L'))+row('Nachgetankt','zuerst Haupttank, dann vorne',inp('refuel','L','0'))
    +`<div class="row"><div class="lab"><b>Beim Start des Rückflugs</b><small id="retMan"></small></div><b id="retSum"></b><span class="unit">L</span></div></div></div></div>
  <div class="card" style="margin-top:12px"><b>Vom Hinflug übernehmen</b><div class="note" style="margin:2px 0 8px">Diese Angaben sind beim Umdrehen geleert worden. Übernommenes bitte für den Rückflug prüfen.</div><div style="display:flex;gap:8px;flex-wrap:wrap">${[['notam','NOTAM'],['wx','Wetter-Beratung'],['info','Freigaben / Info'],['rem','Bemerkungen']].map(([k,l])=>`<button class="btn sec" type="button" data-act="take" data-k="${k}">${l}</button>`).join('')}</div></div>
  <div class="msgs" id="retMsgs"></div>`;
  // Neu bauen nur, wenn sich der Aufbau ändert (nicht bei Werten), sonst gingen Eingaben und Klicks verloren
  if(BOX!==base){ const act=document.activeElement, k=box.contains(act)&&act.dataset.ret, pos=k&&act.selectionStart, v=k&&act.value; box.innerHTML=BOX=base;
    const e=k&&box.querySelector(`[data-ret="${k}"]`); if(e){e.value=v; e.focus(); e.setSelectionRange(pos,pos)} }
  const val=k=>k==='burn'?f(q.burn,1).replace(/\./g,''):k==='refuel'?(q.refuel?String(q.refuel).replace('.',','):''):a[k.slice(4)]??'';
  box.querySelectorAll('[data-ret]').forEach(e=>{if(e!==document.activeElement&&e.value!==val(e.dataset.ret)) e.value=val(e.dataset.ret)});
  $('retSum').textContent=f(WB.totL,1); $('retMan').textContent=fuelManual()?'im Schritt Kraftstoff von Hand geändert':'eingetragen im Schritt Kraftstoff';
  const m=[], o=openText(), etd=parseEtd($('rEtd').value), hp=ROUTE.plog;
  if(typeof ap==='string') m.push(msg('warn',esc(ap))); else if(q.abgeleitet&&!ap) m.push(msg('warn','Noch kein Ausweichflugplatz eingegeben. Ausweichkraftstoff ist nicht eingerechnet.'));
  else if(ap) m.push(msg('ok',`Ausweich ${esc(label(ap))}: ${f(RT.aTot)} NM ab ${esc(label(z))}, Kurs ${p3(RT.rows[RT.rows.length-1].tc)}° rechtweisend.${unk||(q.hin.route.wps||[]).some(w=>w.icao===ap.icao)?'':' Lage aus OurAirports, nicht amtlich.'}`));
  if(q.burn>sumL(q.tanks)) m.push(msg('bad','Der Verbrauch auf dem Hinflug ist größer als der Tankinhalt.'));
  if(etd==null) m.push(msg('warn','Abflugzeit des Rückflugs fehlt. Bitte unten bei „Abflugzeit in UTC“ eintragen.'));
  else if(q.etaHin!=null&&etd<q.etaHin) m.push(msg('bad',`Der Rückflug beginnt vor der Ankunft des Hinflugs (${hhmm(q.etaHin)} Z).`));
  if(o.length) m.push(`<div class="msg warn" style="flex-wrap:wrap"><div style="flex:1 1 240px"><b>Noch zu prüfen:</b> ${o.map(esc).join('; ')}.<div class="note">Wind an den Plätzen ist auf 0 gesetzt. Temperatur, QNH, Bahnrichtung und Höhenwind stammen noch vom Hinflug. Ein Punkt verschwindet, sobald du den Wert änderst oder ein METAR übernimmst. Bis dahin steht der Hinweis auch rot im PDF.</div></div><button class="btn sec" type="button" data-act="checked">Alles geprüft</button></div>`);
  if(hp&&hp.abgeleitet&&RT.rows.some(r=>r.lalt>=5000)) m.push(msg('info','Halbkreisflughöhen prüfen: Die Höhen stammen vom Hinflug, der Kurs ist jetzt entgegengesetzt.'));
  const h=m.join(''); if($('retMsgs').innerHTML!==h) $('retMsgs').innerHTML=h;
};
let NEAR={};
function near(z){ const k=z.lat+','+z.lon; if(!NEAR[k]) NEAR={[k]:Object.values(airports()).filter(p=>p.icao!==z.icao).map(p=>({...p,d:gcLeg(z,p).dist})).filter(p=>p.d>1.5).sort((a,b)=>a.d-b.d).slice(0,12)}; return NEAR[k] }

/* ---------- Bedienung ---------- */
$('retBox').addEventListener('input',e=>{
  const k=e.target.dataset.ret, q=ROUTE&&ROUTE.ret; if(!k||!q) return; const v=e.target.value;
  if(k.startsWith('alt.')){q.alt[k.slice(4)]=v; setAlt(); return}
  q[k]=Math.max(0,dec(v)||0); writeFuel(); saveRoute(); all();
});
$('retBox').addEventListener('focusout',()=>setTimeout(drawReturn,0));
$('retBox').addEventListener('click',e=>{
  const b=e.target.closest('[data-act]'); if(!b||b.disabled) return; const act=b.dataset.act, q=ROUTE&&ROUTE.ret;
  if(act==='rev') return reverseRoute();
  if(!q) return;
  if(act==='checked'){q.open=[]; saveRoute(); return all()}
  if(act==='hin'){ if(!confirm('Zurück zum Hinflug? Die Eingaben für den Rückflug gehen verloren, wenn du ihn nicht gespeichert hast.')) return;
    const p=q.hin; BOX=''; applyPlan({...p,briefing:{...p.briefing,ad:{...p.briefing.ad,...BR.ad}}}); return } // Flugplatzdaten: der neuere Stand bleibt
  if(act==='take'){ const i=q.hin.inputs, k=b.dataset.k;
    if(k==='rem') BR.rem={...q.hin.briefing.rem,...BR.rem};
    else ({notam:['bPib','bPibTs','bNotam'],wx:['bGafor','bWxUntil','bWxHead','bWx'],info:['bInfo']})[k].forEach(x=>{const el=$(x); if(el.type==='checkbox') el.checked=!!i[x]; else if(!el.value.trim()) el.value=i[x]??''});
    all(); b.textContent='✓ '+b.textContent.replace(/^✓ /,'') }
});
all();
})();

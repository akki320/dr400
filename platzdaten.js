/* Amtliche Platz- und Bahndaten aus den AIXM-Dateien der DFS (AirportHeliport und Runway).
   Eingebaut ist der Stand aus assets/dfs-platzdaten.js (Rechteinhaberin DFS, CC BY-NC 4.0). Neuere Dateien lassen sich laden
   und bleiben als Kurzfassung in diesem Browser (efmd_dfs); je Datei gilt der neuere Stand:
   {a:{st,p:{EDXX:{u,n,e,v,c,ph,us,tm}}}, r:{st,b:{uuid des Platzes:[{d,l,w,s,n,r:[{d,t,m,T,L,x,n}]}]}}} */
(()=>{
const KEY='efmd_dfs', CYCLE=28*864e5; // die Dateien gelten einen AIRAC-Zyklus
const SURF={GRASS:'Gras',ASPH:'Asphalt',CONC:'Beton',CONC_ASPH:'Beton/Asphalt'};
const ROLES={dep:{p:'',rwy:'rwy',len:'avail',k:'T',lbl:'Abflug',what:'Startstrecke',q:'TORA'},dst:{p:'d',rwy:'drwy',len:'dlda',k:'L',lbl:'Ziel',what:'Landestrecke',q:'LDA'}};
let own={}, D={}; try{own=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
const newest=()=>{const B=window.DFSDATA||{}; D={}; ['a','r'].forEach(k=>{const l=[own[k],B[k]].filter(Boolean).sort((x,y)=>y.st-x.st); if(l[0]) D[k]=l[0]})}; newest();
let MSG=[], reading=false;

/* ---------- Einlesen ---------- */
const all$=(e,n)=>[...e.getElementsByTagNameNS('*',n)], one=(e,n)=>e.getElementsByTagNameNS('*',n)[0];
const kid=(e,n)=>[...e.children].find(c=>c.localName===n), txt=(e,n)=>{const c=kid(e,n), t=c?c.textContent.trim():''; return t||null};
const numOf=(e,n)=>{const t=txt(e,n); return t!=null&&isFinite(t)?+t:null};
const metres=e=>{const t=e?e.textContent.trim():''; return t&&isFinite(t)?Math.round(e.getAttribute('uom')==='FT'?t*.3048:+t):null};
const ref=e=>e?String(e.getAttributeNS('http://www.w3.org/1999/xlink','href')||'').replace('urn:uuid:',''):'';
const clean=t=>t.replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&amp;/g,'&').replace(/\\n/g,' ').replace(/^TXT[A-Z]+:/,'').replace(/\s+/g,' ').trim(), uniq=l=>[...new Set(l.filter(Boolean))];
const noteText=n=>all$(n,'note').map(x=>x.textContent).join('\n');
const notes=(e,ok)=>uniq([...e.children].filter(c=>c.localName==='annotation').flatMap(a=>all$(a,'Note')).filter(n=>ok(txt(n,'propertyName'),txt(n,'purpose'),noteText(n))).map(n=>clean(noteText(n))));
const slice=f=>{const s=kid(f,'timeSlice'); return s&&s.firstElementChild}, idOf=f=>txt(f,'identifier');
function phones(ts){ // je Nummer eine Zeile, Zusätze wie „OPS (PPR)“ zusammengefasst
  const m=new Map(); all$(ts,'TelephoneContact').flatMap(c=>all$(c,'Note')).filter(n=>txt(n,'propertyName')==='voice').forEach(n=>noteText(n).split('\n').forEach(l=>{
    l=clean(l); if(!l) return; const x=l.match(/^(\+[\d\s\/()-]*\d)\s*(.*)$/), k=x?x[1]:l; m.set(k,uniq([...(m.get(k)||[]),x?x[2]:'']))}));
  return [...m].map(([n,l])=>[n,l.join(', ')]);
}
function readAirports(x){
  const p={}; all$(x,'AirportHeliport').forEach(f=>{const t=slice(f), ic=t&&txt(t,'locationIndicatorICAO'); if(!ic) return;
    const av=[...t.children].filter(c=>c.localName==='availability').flatMap(c=>[...c.children]), el=kid(t,'fieldElevation'), e=numOf(t,'fieldElevation');
    p[ic]={u:idOf(f),n:txt(t,'name')||'',e:e==null?null:Math.round(el.getAttribute('uom')==='M'?e/.3048:e),v:numOf(t,'magneticVariation'),
      c:txt(t,'abandoned')==='YES'||av.some(a=>txt(a,'operationalStatus')==='CLOSED')?1:0,ph:phones(t),us:uniq(av.flatMap(a=>notes(a,k=>k==='usage'))),
      tm:uniq(av.flatMap(a=>[...notes(a,k=>k==='timeInterval'),...all$(a,'Timesheet').flatMap(s=>notes(s,()=>true))]))}});
  return p;
}
function readRunways(x){
  const rw={}, dir={}, b={}, rem=(k,q,t)=>q!=='OTHER:REMARK_2_14'&&!/^TXTMARKING/.test(t); // Befeuerung und Markierung weglassen
  all$(x,'Runway').forEach(f=>{const t=slice(f); if(!t||txt(t,'type')!=='RWY'||txt(t,'abandoned')==='YES') return; const s=one(t,'SurfaceCharacteristics'), ap=kid(t,'associatedAirportHeliport');
    if(!/^[A-Z]{4}$/.test(ap&&ap.getAttributeNS('http://www.w3.org/1999/xlink','title')||'')) return;
    const r={d:txt(t,'designator')||'',l:metres(kid(t,'nominalLength')),w:metres(kid(t,'nominalWidth')),s:s&&txt(s,'composition'),n:uniq([...notes(t,rem),...(s?notes(s,rem):[])]),r:[]};
    rw[idOf(f)]=r; (b[ref(ap)]=b[ref(ap)]||[]).push(r)});
  all$(x,'RunwayDirection').forEach(f=>{const t=slice(f), r=t&&rw[ref(kid(t,'usedRunway'))]; if(!r) return;
    const d={d:txt(t,'designator')||'',t:numOf(t,'trueBearing'),m:numOf(t,'magneticBearing'),T:null,L:null,x:null,n:notes(t,rem)}; dir[idOf(f)]=d; r.r.push(d)});
  all$(x,'RunwayCentrelinePoint').forEach(f=>{const t=slice(f), d=t&&dir[ref(kid(t,'onRunway'))]; if(!d||txt(t,'role')==='START_RUN') return; // START_RUN: Start ab Einmündung, kürzer als die Bahn
    all$(t,'RunwayDeclaredDistance').forEach(q=>{const k={TORA:'T',LDA:'L',DTHR:'x'}[txt(q,'type')], v=metres(one(q,'distance')); if(!k) return;
      if(v!=null) d[k]=d[k]==null?v:Math.min(d[k],v); d.n=uniq([...d.n,...all$(q,'Note').map(n=>clean(noteText(n)))])})});
  Object.values(b).forEach(l=>l.forEach(r=>r.r.sort((p,q)=>p.d.localeCompare(q.d))));
  return b;
}
window.isAixm=t=>/<(\w+:)?AIXMBasicMessage[\s>]/.test(t.slice(0,3000));
function readAixm(t){ // liefert den gelesenen Teil: a = Plätze, r = Bahnen
  const x=new DOMParser().parseFromString(t,'text/xml'); if(one(x,'parsererror')) throw new Error('Die Datei ist beschädigt oder unvollständig.');
  const tp=one(x,'validTime'), st=Date.parse(tp?tp.textContent.trim():''); if(!isFinite(st)) throw new Error('In der Datei fehlt der Datenstand.');
  if(one(x,'AirportHeliport')){const p=readAirports(x); if(Object.keys(p).length) return {a:{st,p}}}
  if(one(x,'Runway')){const b=readRunways(x); if(Object.keys(b).length) return {r:{st,b}}}
  throw new Error('Keine Flugplätze oder Bahnen gefunden. Gebraucht werden die DFS-Dateien „AirportHeliport“ und „Runway“.');
}
window.dfsImport=async files=>{ // [{name,text}]; Text wird erst beim Lesen geholt, damit nicht beide Dateien zugleich im Speicher liegen
  MSG=[]; reading=true; draw(); await new Promise(r=>setTimeout(r,30));
  const n={...own}, B=window.DFSDATA||{}; let got=0;
  for(const f of files) try{const t=await f.text(); if(!isAixm(t)) throw new Error('Das ist keine AIXM-Datei der DFS.'); const q=readAixm(t), k=Object.keys(q)[0];
    if(B[k]&&q[k].st<B[k].st) throw new Error(`Der Stand ${dt(q[k].st)} ist älter als der eingebaute.`); Object.assign(n,q); got++}catch(e){MSG.push(['bad',`${esc(f.name)}: ${esc(e.message)}`])}
  reading=false;
  if(got) try{localStorage.setItem(KEY,JSON.stringify(n)); own=n; newest()}catch(e){MSG.push(['bad','Der Browser hat keinen Speicherplatz mehr frei. Die DFS-Daten wurden nicht gespeichert.'])}
  all(); return MSG;
};

/* ---------- Nachschlagen ---------- */
const place=ic=>ic&&D.a&&D.a.p[ic]||null;
function runways(ic){const A=place(ic); return A&&D.r&&D.r.b[A.u]||[]}
/* missweisende Richtung in ganzen Grad; fehlt sie, aus rechtweisender Richtung und Missweisung des Platzes */
function mag(ic,d){const A=place(ic); return d.m!=null?Math.round(d.m):d.t!=null&&A.v!=null?Math.round(norm360(d.t-A.v)):null}
const dirs=ic=>runways(ic).flatMap(r=>r.r.map(d=>({...d,mg:mag(ic,d),R:r})));
const icao=role=>{const N=navlog(); return icaoOf(N&&(role==='alt'?N.alt&&N.alt.name:N[role]))};
function chosen(role,ic=icao(role)){ // die Bahn, die zur eingetragenen Richtung passt; die Piste entscheidet bei Parallelbahnen
  const o=ROLES[role]; if(!o||!$(o.rwy).value.trim()) return null;
  const c=dirs(ic).filter(d=>d.mg===num(o.rwy)), day=BR.day[role]||{}; return c.find(d=>day.ap===ic&&d.d===day.id)||(c.length===1?c[0]:null);
}
window.dfsElev=ic=>{const A=place(ic); return A?A.e:null};
/* Vorschläge für die Flugplatztabelle und das PDF */
window.dfsAuto=(ic,role)=>{
  const A=place(ic); if(!A) return {}; const c=chosen(role,ic), L=runways(ic), r=c?c.R:role==='alt'?[...L].sort((p,q)=>(q.l||0)-(p.l||0))[0]:L.length===1?L[0]:null, o={elev:A.e==null?'':String(A.e)}; if(!r) return o;
  const p=r.r.map(d=>mag(ic,d)).filter(x=>x!=null).map(p3), low=k=>{const v=r.r.map(d=>d[k]); return v.length&&v.every(x=>x!=null)?Math.min(...v):null}, T=low('T'), Ld=low('L'), n=r.n.join(' · ');
  return {...o,rwy:p.join('/'),id:c?c.d:'',len:r.l&&r.w?`${r.l} x ${r.w}`:'',str:role==='alt'&&(T!=null||Ld!=null)?`${T??'–'}/${Ld??'–'}`:'',surf:SURF[r.s]||'',restr:n.length<=70?n:''};
};
function choose(role,i){
  const ic=icao(role), d=dirs(ic)[i], o=ROLES[role]; if(!d) return;
  $(o.rwy).value=d.mg??''; $(o.len).value=d[o.k]??''; const hard=SURF[d.R.s]&&d.R.s!=='GRASS';
  if(role==='dep') $('surfTO').value=hard?'hard':'grass'; else if(hard) $('brk').value='brk'; else if(!istEF()) $('brk').value='nobrk'; // unbekannter Belag: Gras ist die längere Strecke
  BR.day[role]={...(BR.day[role]||{}),id:d.d,ap:ic}; if(window.retDone) retDone([o.rwy,o.len,role==='dep'&&'surfTO']); all();
}
/* Von Hand geänderte Richtung: die gemerkte Piste gilt dann nicht mehr */
Object.entries(ROLES).forEach(([role,o])=>$(o.rwy).addEventListener('input',()=>{const day=BR.day[role]; if(day&&day.ap&&!dirs(day.ap).some(d=>d.d===day.id&&d.mg===num(o.rwy))){delete day.id; delete day.ap}},true));

/* ---------- Prüfungen (Start & Landung) ---------- */
const dt=t=>new Date(t).toISOString().slice(0,10).split('-').reverse().join('.');
/* AIRAC-Nummer JJNN: der wievielte 28-Tage-Zyklus des Jahres an diesem Tag beginnt */
const airac=t=>{const y=new Date(t).getUTCFullYear(); return String(y%100).padStart(2,'0')+String(Math.floor((t-Date.UTC(y,0,1))/CYCLE)+1).padStart(2,'0')};
const stand=()=>{const s=[D.a,D.r].filter(Boolean).map(x=>x.st); return s.length?Math.min(...s):null};
window.dfsChecks=msgs=>{
  let used=false;
  Object.entries(ROLES).forEach(([role,o])=>{const ic=icao(role), A=place(ic); if(!A) return; used=true;
    if(A.c) msgs.push(['bad',`${o.lbl}: ${ic} ist in den DFS-Daten als geschlossen gemeldet.`]);
    const l=dirs(ic); if(!l.length) return; const c=chosen(role,ic), v=$(o.len).value.trim()?num(o.len):null;
    if(!c){msgs.push(['warn',`${o.lbl}: Bahn in ${ic} noch nicht gewählt. Richtung, ${o.what} und Belag gehören zu keiner Bahn aus den DFS-Daten.`]); return}
    if(v!=null&&c[o.k]!=null&&v>c[o.k]) msgs.push(['warn',`${o.lbl}: Eingetragen sind ${f(v)} m, die DFS-Daten nennen für Bahn ${esc(c.d)} nur ${f(c[o.k])} m ${o.q}.`]);
    if(role==='dep'&&$('surfTO').value==='hard'&&!(SURF[c.R.s]&&c.R.s!=='GRASS')) msgs.push(['warn',`${o.lbl}: Gerechnet wird mit Beton/Asphalt, laut DFS-Daten ist der Belag ${c.R.s==='GRASS'?'Gras':'nicht bekannt'}.`]);
    // eigene Angabe, die kürzer ist und in den DFS-Daten nicht vorkommt (z. B. LDA nur auf der Sichtflugkarte)
    const own=String((BR.ad[ic]||{}).str||''), odd=(own.match(/\d{3,4}/g)||[]).map(Number).filter(n=>!l.some(d=>d.T===n||d.L===n)&&v!=null&&v>n);
    if(odd.length) msgs.push(['warn',`${o.lbl}: In deinen Flugplatzdaten steht für ${ic} „${esc(own)}“ m, die DFS-Daten nennen für Bahn ${esc(c.d)} ${c.T??'–'}/${c.L??'–'} m (TORA/LDA). Bitte auf der Sichtflugkarte prüfen.`]);
  });
  const s=stand(), t=parseEtd($('rEtd').value)??Date.now();
  if(used&&t>=s+CYCLE) msgs.push(['warn',`DFS-Daten vom ${dt(s)} (AIRAC ${airac(s)}) sind am Flugtag nicht mehr aktuell. Ab ${dt(s+CYCLE)} gilt AIRAC ${airac(s+CYCLE)}.`]);
  else if(used&&t<Math.max(...[D.a,D.r].filter(Boolean).map(x=>x.st))) msgs.push(['info',`Die DFS-Daten gelten erst ab ${dt(s)}, also nach dem Flugtag.`]);
};

/* ---------- Anzeige ---------- */
const put=(id,h)=>{const e=$(id); if(e._d!==h){e.innerHTML=h; e._d=h}};
window.dfsChips=k=>{ // Knöpfe statt der Richtungen aus der eigenen Tabelle; leer, wenn keine DFS-Daten da sind
  const role=k?'dst':'dep', ic=icao(role), c=chosen(role,ic), o=ROLES[role];
  return dirs(ic).map((d,i)=>`<button type="button" data-dfs="${role}" data-i="${i}" class="${c&&c.d===d.d&&c.R===d.R?'on':''}" aria-label="Bahn ${esc(d.d)}, ${o.q} ${d[o.k]??'unbekannt'}">${esc(d.d)} · ${d[o.k]!=null?f(d[o.k])+' m':'?'}</button>`).join('');
};
function info(ic){
  const A=place(ic), L=runways(ic), tel=n=>n.replace(/\(0\)/g,'').replace(/[^\d+]/g,''), m=x=>x==null?'–':f(x)+' m', p=(h,l)=>l.length?`<h4>${h}</h4>${l.map(t=>`<p>${esc(t)}</p>`).join('')}`:'';
  return (L.length?`<div style="overflow-x:auto"><table><tr><th>Bahn</th><th>mw</th><th>rw</th><th>TORA</th><th>LDA</th></tr>${L.flatMap(r=>r.r).map(d=>`<tr><td><b>${esc(d.d)}</b></td><td>${mag(ic,d)!=null?p3(mag(ic,d))+'°'+(d.m==null?' *':''):'–'}</td><td>${d.t!=null?p3(d.t)+'°':'–'}</td><td>${m(d.T)}</td><td>${m(d.L)}</td></tr>`).join('')}</table></div>`
      +(L.some(r=>r.r.some(d=>d.m==null))?'<p class="note">* aus rechtweisender Richtung und Missweisung gerechnet</p>':'')
      +L.map(r=>`<p><b>${esc(r.d)}</b> ${[SURF[r.s]||'Belag nicht angegeben',r.l&&r.w?`${f(r.l)} × ${f(r.w)} m`:'',...r.n.map(esc),...r.r.flatMap(d=>[d.x?`Schwelle ${esc(d.d)} um ${f(d.x)} m versetzt`:'',...d.n.map(n=>`${esc(d.d)}: ${esc(n)}`)])].filter(Boolean).join(' · ')}</p>`).join('')
    :`<p class="note">${D.r?'Für diesen Platz stehen keine Bahnen in den DFS-Daten.':'Die Runway-Datei fehlt noch.'}</p>`)
    +(A.ph.length?`<h4>Telefon</h4>${A.ph.map(([n,l])=>`<p>${n[0]==='+'?`<a href="tel:${esc(tel(n))}">${esc(n)}</a>`:esc(n)}${l?` <span class="note">${esc(l)}</span>`:''}</p>`).join('')}`:'')
    +p('Nutzung und Beschränkungen',A.us)+p('Hinweise zur Betriebszeit',A.tm)
    +`<p class="note">Originaltext der DFS, AIRAC ${airac(stand())} vom ${dt(stand())}. Kurzfristige Änderungen stehen im NOTAM, Verfahren und Karten in der AIP.</p>`;
}
function draw(){
  ['dep','dst','alt'].forEach(r=>{const ic=icao(r), A=place(ic), b=$('dfs-'+r); b.hidden=!A; if(!A) return;
    put('dfsN-'+r,`${r==='alt'?'Ausweichplatz ':''}${esc(ic)}<small>Bahnen, Telefon, Beschränkungen</small>`); put('dfsI-'+r,info(ic))});
  const s=stand(), etd=parseEtd($('rEtd').value)??Date.now(), full=!!(D.a&&D.r), old=s!=null&&etd>=s+CYCLE, mixed=full&&D.a.st!==D.r.st;
  const m=[...MSG]; if(mixed) m.push(['warn',`Die beiden Dateien haben verschiedene Stände (Plätze ${dt(D.a.st)}, Bahnen ${dt(D.r.st)}).`]);
  const slot=$(full&&!old&&!m.length&&!reading?'dfsLow':'dfsTop'); if($('dfsBox').parentNode!==slot) slot.append($('dfsBox')); $('dfsTop').hidden=slot.id!=='dfsTop';
  const bad=old||mixed||s!=null&&etd<s; $('dfsAirac').hidden=s==null; $('dfsAirac').className='airac '+(bad?'t-warn':'t-ok');
  put('dfsAirac',s==null?'':`DFS-Daten: AIRAC ${mixed?airac(D.a.st)+' / '+airac(D.r.st):airac(s)}${old?' · abgelaufen':mixed?' · verschiedene Stände':etd<s?` · gilt ab ${dt(s)}`:` · gültig bis ${dt(s+CYCLE-864e5)}`}`);
  put('dfsInfo',reading?'Wird gelesen …':s==null?'Dateien „AirportHeliport“ und „Runway“ (XML) laden. Sie bleiben auf diesem Gerät.':
    `AIRAC ${airac(s)}, Stand ${dt(s)}, gültig bis ${dt(s+CYCLE-864e5)}${old?'. Neue Dateien „AirportHeliport“ und „Runway“ laden':''}${full?'':D.a?' · Runway-Datei fehlt noch':' · AirportHeliport-Datei fehlt noch'}<br>Quelle: DFS Deutsche Flugsicherung GmbH, <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>, umgewandelt und gekürzt`);
  $('dfsBtn').textContent=s==null?'Dateien wählen':full?'Aktualisieren':'Datei wählen'; $('dfsBtn').disabled=reading;
  put('dfsMsgs',m.map(x=>`<div class="msg ${x[0]}"><div>${x[1]}</div></div>`).join(''));
}
window.dfsDraw=draw;
$('dfsBtn').onclick=()=>$('dfsFiles').click();
$('dfsFiles').onchange=()=>{const l=[...$('dfsFiles').files]; $('dfsFiles').value=''; if(l.length) dfsImport(l)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-dfs]'); if(b) choose(b.dataset.dfs,+b.dataset.i)});
})();

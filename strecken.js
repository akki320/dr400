/* Start- und Landestrecken, Limits und Tabellen für alle Flugzeuge außer der D-EFMD (die rechnet in rechenweg.js).
   Es gelten nur Werte und Korrekturen aus dem jeweiligen Handbuch (Profile in flugzeuge.js):
   nächsthöhere Tabellenzeile für Druckhöhe und Temperatur, nächsthöhere Massenspalte, Gegenwind nur nach Handbuchregel, nie interpoliert.
   Außerhalb der Tabelle oder ohne Tabelle: „keine Daten“. Alle Strecken als [Roll, 15 m]. */
const colMass=(T,c)=>T.colM?T.colM[c]:c;
const colText=(T,c)=>T.colL&&T.colL[c]||`${f(c,c%1?1:0)} kg`;
function pickColNeu(k,mass){
  const T=COLS[k](), auto=T.auto??([...T.cols].sort((a,b)=>a-b).find(c=>mass<=colMass(T,c)+1e-9)??Math.max(...T.cols)), m=COL[k]??auto;
  $(k).dataset.auto=auto; $(k).value=m; $(k).closest('.row').style.display=T.cols.length>1&&!T.kd?'':'none';
  $(k+'Note').textContent=T.auto!=null?'laut Handbuch':m===auto?`nächsthöhere Handbuchspalte zu ${f(mass,1)} kg`:`Selbst gewählt, vorgesehen ist ${colText(T,auto)}`; return m;
}
function strecke(T,m,mass,A,rough,sf){
  const nix=(kd,x)=>({kd,exact:[NaN,NaN],total:[NaN,NaN],lin:[NaN,NaN],cell:{m},steps:[],...x});
  if(T.kd) return nix(T.kd);
  const hb=AC.hbName||'Handbuch', S=[], st=(k,l,v,n)=>{S.push({k,l,v,n}); return v}, pc=(v,p)=>v.map(x=>rn(x*p/100));
  const mx=colMass(T,m), over=T.masse&&mass>T.masse.ab+1e-9; let cur, note='';
  if(!over&&mass>Math.max(...T.cols.map(c=>colMass(T,c)))+1e-9) return nix(`Die Masse von ${f(mass,1)} kg liegt über der Tabelle`);
  if(T.punkt){
    let D=(rough&&T.dg?T.dg:T.d)[m]; if(!D){D=T.dg[m]; if(!rough) note=T.ohneHart||''}
    if(A.da>.5) return nix(`Das Handbuch nennt nur Werte für NN und 15 °C, hier entsprechen die Bedingungen ${f(A.da)} ft Dichtehöhe`,{grund:D});
    cur=st('base','Handbuchwert für NN, 15 °C',D);
  } else {
    const D=(rough&&T.dg?T.dg:T.d)[m], pa=rn(A.pa), ai=T.alts.findIndex(a=>a>=pa), dev=A.oat-isaT(A.pa);
    if(ai<0) return nix(`Druckhöhe ${f(pa)} ft liegt über der Tabelle (bis ${f(T.alts[T.alts.length-1])} ft)`);
    const t=T.isa?rn(dev,1):A.oat, ti=T.temps?T.temps.findIndex(x=>x>=t-1e-9):0;
    const out=nix(`${f(A.oat,A.oat%1?1:0)} °C bei ${f(pa)} ft liegt über der Tabelle`); if(ti<0) return out;
    const wi=T.w?T.w.reduce((j,w,i)=>A.hw>=w-1e-9?i:j,0):0, D0=D[wi][ai][ti]; if(!D0) return out;
    const l=[`${f(T.alts[ai])} ft`,T.temps&&(T.isa?`ISA ${T.temps[ti]>=0?'+':'−'}${Math.abs(T.temps[ti])} °C`:`${stepT(T.temps[ti])} °C`),T.w&&`${T.w[wi]} kt Gegenwind`].filter(Boolean).join(', ');
    cur=st('base',`Tabelle: ${l}`,D0,`nächsthöhere Zeile zu ${f(pa)} ft${T.temps?` und ${T.isa?`ISA ${t>=0?'+':'−'}${f(Math.abs(t),1)}`:f(A.oat,A.oat%1?1:0)} °C`:''}`);
    if(T.warm){const p=dev>0?rn(dev/T.warm.pro*T.warm.pct,1):0; cur=st('temp',`Temperatur: +${f(p,1)} %`,cur.map((v,i)=>v+pc(cur,p)[i]),p?`${T.warm.t}, hier ${f(dev,1)} °C wärmer`:'nicht wärmer als Standard, kein Abzug')}
  }
  let red=[0,0]; const W=T.wind;
  if(A.hw<-.05&&W&&W.rueck){const R=W.rueck, tw=-A.hw; if(tw>R.max+1e-9) return nix(`Rückenwind ${f(tw,1)} kt, das Handbuch rechnet nur bis ${R.max} kt`);
    const p=Math.ceil(tw/R.pro*R.pct-1e-9); cur=st('wind',`Rückenwind ${f(tw,1)} kt: +${p} %`,cur.map((v,i)=>v+pc(cur,p)[i]),`${R.pct} % je ${R.pro} kt`)}
  else if(W&&A.hw>0){const h=Math.min(A.hw,W.max||30), p=Math.floor(h/W.pro*W.pct+1e-9); red=pc(cur,p); const v0=cur; cur=st('wind',`Gegenwind ${f(A.hw,1)} kt: −${p} %`,cur.map((v,i)=>v-red[i]),`${W.pct} % je ${W.pro} kt${A.hw>h?`, höchstens ${h} kt angerechnet`:''}`); cur.v0=v0}
  if(over){cur=st('masse',`Masse: +${T.masse.pct} %`,Object.assign(cur.map((v,i)=>v+pc(cur,T.masse.pct)[i]),{v0:null}),T.masse.t)}
  if(rough&&T.gras){const z=rn((cur.v0||cur)[T.gras.von]*T.gras.pct/100); cur=st('gras',`Gras: +${f(z)} m`,cur.map(v=>v+z),`${T.gras.t}, auf beide Strecken`)}
  if(sf>1) cur=st('surf',`Sicherheitszuschlag: × ${f(sf,2)}`,cur.map(v=>Math.ceil(v*sf-1e-9)),'eigene Vorgabe');
  const o={steps:S,exact:[...cur],total:[...cur],lin:[...cur],cell:{m},note,max:mx}; let v=S[0].v;
  o.base=S[0].v; ['temp','wind','masse','gras','surf'].forEach(k=>{const s=S.find(x=>x.k===k); o['d_'+k]=s?s.v.map((x,i)=>x-v[i]):null; if(s) v=s.v});
  return o;
}
function aptMsgsNeu(A,lbl,T,msgs){
  if(T.kd) return;
  const R=T.wind&&T.wind.rueck, t='Das Handbuch enthält keine Rückenwindkorrektur.';
  if(A.hw<-.5) msgs.push(R?['warn',`${lbl}: Rückenwind ${f(-A.hw,1)} kt, mit Zuschlag nach Handbuch gerechnet.`]:['bad',`${lbl}: Rückenwind ${f(-A.hw,1)} kt. ${t} Werte gelten nur für Windstille.`]);
  else if(A.hwMin<-.5) msgs.push(['warn',`${lbl}: ${A.vrb?'Wind umlaufend, ohne Windanteil gerechnet. ':''}Laut ${A.src} ist zeitweise Rückenwind bis ${f(-A.hwMin,1)} kt möglich.${R?'':' '+t}`]);
  if(A.hw>.5&&!T.wind&&!T.w) msgs.push(['info',`${lbl}: Gegenwind wird nicht angerechnet, das Handbuch nennt dafür keine Korrektur.`]);
}
function stepsNeu(id,T,o,A,rough){
  const one=(l,v,n)=>`<tr><td>${l}${n?`<div class="note">${n}</div>`:''}</td><td colspan="2">${v}</td></tr>`, two=(l,v,n,c)=>`<tr${c?` class="${c}"`:''}><td>${l}${n?`<div class="note">${n}</div>`:''}</td>${v.map(x=>`<td>${f(x)}</td>`).join('')}</tr>`;
  const q=String(A.qnh).replace('.',','), dq=A.pa-A.elev;
  let h=`<p class="note">${T.src}, ${esc(T.bed||'')}, Spalte ${colText(T,o.cell.m)}, ${rough?'Gras':'Beton / Asphalt'}.</p>`; if(T.kd) h='';
  h+=`<table class="steps"><tr><th colspan="3">1. Druckhöhe</th></tr>${one('Platzhöhe',f(A.elev)+' ft')}${one(`QNH ${q} hPa`,`${dq>0?'+':''}${stepT(dq)} ft`,`(1013 − ${q}) × 27 ft je hPa`)}${one('Druckhöhe',stepT(A.pa)+' ft')}`;
  h+=o.kd?`<tr><th colspan="3">2. Strecke</th></tr>${o.grund?two('Handbuchwert für NN, 15 °C',o.grund):''}${one('Benötigte Strecke','keine Daten',o.kd)}`
    :`<tr><th>2. Strecke</th><th>Roll m</th><th>15 m</th></tr>${o.steps.map(s=>two(s.l,s.v,s.n)).join('')}${two('Benötigte Strecke',o.total,'','tot hl')}`;
  h+=`</table>${[o.note,T.ohneTemp,AC.zuschlag].filter(Boolean).map(t=>`<p class="note">${t}</p>`).join('')}`;
  if($(id)._h!==h){$(id).innerHTML=h; $(id)._h=h}
}
function calcTLNeu(D,Z,sf,msgs){
  const tom=WB.tom, lm=WB.lm, grass=$('surfTO').value==='grass', nobrk=$('brk').value!=='brk', leer=id=>$(id).value.trim()==='';
  const run=(T,k,m,A,r)=>strecke(T,pickColNeu(k,m),m,A,r,sf), to=run(TO,'mTO',tom,D,grass), ld=run(LD,'mLD',lm,Z,nobrk);
  aptMsgsNeu(D,'Abflug',TO,msgs); aptMsgsNeu(Z,'Ziel',LD,msgs);
  [['Startstrecke','toCard','toSteps',TO,to,tom,'Startmasse',D,grass,'avail','Verfügbare Startstrecke (TORA) fehlt.','Startstrecke über 15 m'],['Landestrecke','ldCard','ldSteps',LD,ld,lm,'Landemasse',Z,nobrk,'dlda','Verfügbare Landestrecke (LDA) fehlt.','Landestrecke aus 15 m']].forEach(([n,card,stp,T,o,m,ml,A,r,av,fehlt,lang])=>{
    const a=num(av), [roll,d]=o.exact, ok=d<=a, rok=roll<=a, mass=`<div style="margin-left:auto;text-align:right"><div class="note">${ml} · ${r?'Gras':'Beton'}</div><div style="font-weight:600">${f(m,1)} kg</div></div>`;
    $(card).innerHTML=o.kd?`<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-end"><div><div class="note">über 15 m Hindernis</div><div class="big">keine Daten</div></div>${mass}</div><div class="note" style="margin-top:10px">${o.kd}.${o.grund?` Handbuchwert für NN und 15 °C: ${f(o.grund[1])} m, Rollstrecke ${f(o.grund[0])} m.`:''}</div>`
      :`<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-end"><div><div class="note">über 15 m Hindernis</div><div class="big">${f(d)}<small> m</small></div></div><div><div class="note">Rollstrecke</div><div class="big" style="font-size:30px">${f(roll)}<small> m</small></div></div>${mass}</div>
     <div class="bar"><i style="width:${Math.min(100,d/Math.max(a,1)*100)}%;background:${ok?'var(--green)':rok?'var(--orange)':'var(--red)'}"></i></div>
     <div class="note" style="margin-top:6px">${leer(av)?'Verfügbare Strecke fehlt':ok?`Passt: ${f(a-d)} m Reserve zu ${f(a)} m`:rok?`Rollstrecke passt, 15-m-Strecke aber ${f(d-a)} m länger als ${f(a)} m`:`Länger als die verfügbare Strecke (${f(a)} m)`}</div><div class="note"><b>${colText(T,o.cell.m)}</b> <span class="src">${T.src}</span></div>`;
    stepsNeu(stp,T,o,A,r);
    if(o.kd) msgs.push(['bad',`${n}: keine Daten. ${o.kd}.`]);
    else if(m>o.max+1e-9&&!T.masse) msgs.push(['warn',`${n}: Die gewählte Spalte ${colText(T,o.cell.m)} ist leichter als die Masse (${f(m,1)} kg). Die echte Strecke ist länger.`]);
    if(leer(av)) msgs.push(['bad',fehlt]); else if(!o.kd&&!ok) msgs.push(['bad',`${lang} (${f(d)} m) länger als die verfügbare Strecke (${f(a)} m).`]);
  });
  if(window.dfsChecks) dfsChecks(msgs);
  TLX={D,Z,to,ld,wfD:1,wfZ:1,sf,grass,nobrk,tom,lm,msgs};
}

/* ---------- Reiseleistung ---------- */
/* TAS km/h, Verbrauch und Drehzahl in Höhe alt. IAS-Tabellen: Fahrtmesserkorrektur, dann Dichte der Standardatmosphäre. */
function crz(alt){
  const p=$('pwr').value, C=CRUISE[p];
  if(AC.id==='D-EFMD') return {C,l:`${p} %`,tas:interp1(C.alts,C.tas,alt),rpm:interp1(C.alts,C.rpm,alt),lph:C.lph};
  if(!C||C.kd) return {C:{alts:[0]},l:C?C.l:'–',tas:NaN,rpm:NaN,lph:NaN,kd:C?C.kd:'keine Leistung gewählt'};
  const R=AC.reise, at=y=>Array.isArray(y)?y.length>1?interp1(C.alts,y,alt):y[0]:y, lph=Math.round(at(C.lph)*10)/10, rpm=C.rpm||+p;
  if(R.v==='ias') return {C:{alts:[0,1e9]},l:C.l,lph,rpm,tas:interp1(R.cas.map(x=>x[0]),R.cas.map(x=>x[1]),C.v)/Math.sqrt(Math.pow(1-6.8756e-6*alt,4.2559))};
  return {C:C.alts.length>1?C:{alts:[0,1e9]},l:C.l,lph,rpm,tas:at(C.v)*({kt:1.852,mph:1.609344}[R.v]||1)};
}

/* ---------- Nachschlagen ---------- */
const srcTag=s=>s?` <span class="src">${s}</span>`:'';
function buildPerfTablesNeu(){
  [['toTab',TO,'Startstrecken'],['ldTab',LD,'Landestrecken']].forEach(([id,T,t])=>{
    const cap=`<caption style="text-align:left;padding:10px 12px;font-weight:600">${t} [m]${T.kd?'':` · ${T.src}`}${T.bed?`<div class="note" style="font-weight:400">${T.bed}</div>`:''}</caption>`, c=v=>v?`${f(v[1])} (${f(v[0])})`:'–';
    if(T.kd){$(id).innerHTML=`${cap}<tr><td>keine Daten: ${T.kd}</td></tr>`; return}
    const S=[['d','Beton'],['dg','Gras']].filter(([k])=>T[k]&&T.cols.some(m=>T[k][m]));
    let h=cap;
    if(T.punkt) h+=`<tr><th>Spalte</th>${S.map(s=>`<th>${s[1]}</th>`).join('')}</tr>`+T.cols.map(m=>`<tr><td>${colText(T,m)}</td>${S.map(s=>`<td>${c(T[s[0]][m])}</td>`).join('')}</tr>`).join('');
    else [...T.cols].reverse().forEach(m=>S.forEach(s=>(T.w||[0]).forEach((w,wi)=>{
      h+=`<tr><th>${[colText(T,m),T.dg&&s[1],T.w&&`${w} kt`].filter(Boolean).join(' · ')}</th>${(T.temps||['ISA']).map(x=>`<th>${x==='ISA'?x:T.isa?`ISA ${x>0?'+':x<0?'−':'±'}${Math.abs(x)}`:x+' °C'}</th>`).join('')}</tr>`
        +T.alts.map((a,ai)=>`<tr><td>${f(a)} ft</td>${T[s[0]][m][wi][ai].map(v=>`<td>${c(v)}</td>`).join('')}</tr>`).join('')})));
    $(id).innerHTML=h});
}
function buildCruiseTabNeu(){
  const R=AC.reise, ias=R.v==='ias', u=ias?'IAS km/h':R.v==='kt'?'TAS kt':R.v==='mph'?'TAS mph':'km/h';
  $('cruiseTab').innerHTML=`<tr><th>Leistung</th><th>Höhe ft</th><th>${u}</th><th>L/h</th><th>%</th></tr>`+Object.values(R.e).map(C=>C.kd?`<tr><td>${C.l}</td><td colspan="4">keine Daten: ${C.kd}</td></tr>`
    :(ias?[0]:C.alts).map((a,i)=>`<tr><td>${i?'':C.l}</td><td>${ias||C.alts.length<2&&!a?'–':f(a)}</td><td>${ias?C.v:C.v[i]}</td><td>${f(ias?C.lph:C.lph[i],1)}</td><td>${C.pct?C.pct[i]:'–'}</td></tr>`).join('')).join('');
}
function buildLimitsNeu(){
  const L=AC.lim, k=L.u, F={mph:1.609344,kt:1.852,'km/h':1}[k], cols=[k,...['kt','km/h'].filter(x=>x!==k)];
  const cv=(v,u)=>String(v).split('–').map(x=>f(u===k?+x:+x*F/({kt:1.852,'km/h':1}[u]))).join('–');
  const tab=r=>`<tr><th></th>${cols.map(c=>`<th>${c}</th>`).join('')}<th style="text-align:left">Bemerkung</th></tr>`+r.map(([n,v,d])=>`<tr><td>${n}</td>${cols.map(c=>`<td>${cv(v,c)}</td>`).join('')}<td style="text-align:left;color:var(--text2)">${d||''}</td></tr>`).join('');
  $('vTab').innerHTML=tab(L.v); $('vpTab').innerHTML=tab(L.vp);
  $('vsTab').innerHTML=`<tr>${L.vs.h.map(x=>`<th>${x}</th>`).join('')}</tr>`+L.vs.r.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')+`<tr><td colspan="${L.vs.h.length}" style="text-align:left;color:var(--text2)">${L.vs.n}</td></tr>`;
  const kv=r=>'<tr><th>Größe</th><th>Wert</th></tr>'+r.map(([a,b,s])=>`<tr><td>${a}${srcTag(s)}</td><td>${b}</td></tr>`).join('');
  $('mTab').innerHTML=kv(L.m); $('eTab').innerHTML=kv(L.e); $('oTab').innerHTML=kv(L.o);
}
/* Texte, die je Flugzeug anders lauten (Elemente mit data-ac). Für die D-EFMD bleibt der Text aus index.html stehen. */
function acTexte(){
  const Z=AC.zusatz, d=AC.stand;
  return {
    h1:`Flugvorbereitung für die ${AC.id}`, lead:`Vom SkyDemon-Flugplan zum fertigen Flugdurchführungsplan, gerechnet mit den Handbuchwerten der ${AC.typ}.`,
    leerS:AC.leer, leerV:f(AC.empty.m,1), wbNote:`Schwerpunktgrenzen nach ${AC.hbCg}. ${AC.bezug}${AC.cgKd?` ${AC.cgKd}`:''}`,
    taxi:AC.taxiTxt||'Annahme, nicht im Handbuch', climb:'<span id="steigTxt">Annahme, nicht im Handbuch</span>', rho:AC.rhoTxt||'Annahme, nicht im Handbuch', rTas:'Handbuch',
    limSub:`Geschwindigkeiten in der Einheit des Handbuchs (${AC.lim.u}), wenn nicht anders angegeben IAS. Andere Einheiten sind umgerechnet <span class="src dv">abgeleitet</span>.`,
    lim1:'Betriebsgeschwindigkeiten', lim2:'Verfahrensgeschwindigkeiten', lim3:'Überziehgeschwindigkeiten', lim4:'Triebwerk',
    tabNote:`Erste Zahl: Strecke über 15 m Hindernis; in Klammern: Rollstrecke. Gerechnet wird mit der nächsthöheren Zeile für Druckhöhe und Temperatur und der nächsthöheren Massenspalte, ohne Interpolation.${[TO,LD].map((T,i)=>{const x=[T.warm&&T.warm.t,T.wind&&`Gegenwind −${T.wind.pct} % je ${T.wind.pro} kt`,T.wind&&T.wind.rueck&&`Rückenwind +${T.wind.rueck.pct} % je ${T.wind.rueck.pro} kt bis ${T.wind.rueck.max} kt`,T.gras&&`Gras + ${T.gras.t}`].filter(Boolean); return x.length?` ${i?'Landung':'Start'}: ${x.join(', ')}.`:''}).join('')} ${AC.zuschlag||''}`,
    tabCr:`Reiseleistung <span class="src">${AC.reise.src}</span>`, crNote:AC.reise.note,
    tabX:Z?`<h3>${Z.t}</h3><div class="card tight" style="overflow-x:auto"><table><tr>${Z.h.map(x=>`<th>${x}</th>`).join('')}</tr>${Z.r.map(r=>`<tr>${r.map(x=>`<td>${typeof x==='number'?f(x,x%1?1:0):x}</td>`).join('')}</tr>`).join('')}</table></div><p class="note">${Z.src}</p>`:'',
    docs:`<h2>Dokumente</h2>${AC.docs.map(x=>`<p>${x}</p>`).join('')}<p><b>Lage der Ausweichflugplätze</b> beim Rückflug: OurAirports (gemeinfrei), Stand 26.12.2026. Nicht amtlich, nur für Kurs und Entfernung.</p>`,
    offen:`<h2>Offene Punkte &amp; Annahmen</h2><div class="msgs">${AC.geprueft?`<div class="msg ok"><div><b>Flugzeugdaten geprüft</b> am ${AC.geprueft}. Die folgenden Unstimmigkeiten in den Unterlagen bleiben zum Nachlesen stehen.</div></div>`:'<div class="msg warn"><div><b>Flugzeugdaten ungeprüft.</b> Alle Werte sind aus den Unterlagen übertragen und noch nicht bestätigt.</div></div>'}${AC.offen.map(x=>`<div class="msg warn"><div>${x}</div></div>`).join('')}
      <div class="msg info"><div><b>Rechenregel für Start und Landung.</b> Es gilt immer die nächsthöhere Tabellenzeile für Druckhöhe und Temperatur. Korrekturen für Wind, Gras und Wärme kommen nur aus dem Handbuch dieses Flugzeugs. Fehlt dort ein Wert, steht hier „keine Daten“.</div></div></div>`,
    stand:d};
}

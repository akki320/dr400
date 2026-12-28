/* Start- und Landestrecke als Näherung aus den Handbuchtabellen: drei Massenspalten (die mittlere ist der Mittelwert der beiden
   Handbuchspalten), Höhe und Temperatur zwischen den Tabellenzeilen interpoliert. Tabellen TO, LD und WINDF stehen in index.html. Wird vor dem Hauptskript geladen. */
const nearest=(xs,x)=>xs.reduce((j,v,i)=>Math.abs(v-x)<=Math.abs(xs[j]-x)?i:j,0); // xs aufsteigend, genau in der Mitte der höhere Wert
function addMid(T){ // Mittelwert, auf ganze Meter aufgerundet
  const [a,b]=T.masses; T.mid=(a+b)/2; T.cols=[a,T.mid,b]; T.d[T.mid]={};
  T.alts.forEach(h=>{T.d[T.mid][h]=T.d[a][h].map((r,i)=>r.map((v,k)=>Math.ceil((v+T.d[b][h][i][k])/2)))});
}
const colName=(T,m)=>`${m} kg${m===T.mid?' (Mittelwert)':''}`;

/* ---------- Auswahl der Massenspalte ----------
   COL enthält nur eine eigene Wahl; ohne sie gilt die nächstgelegene Spalte. Sie gehört zum Plan (inputs.mTO, inputs.mLD). */
const COL_KEY='efmd_spalte', COLS={mTO:()=>TO,mLD:()=>LD}; let COL={};
function setCols(o){COL={}; for(const k in COLS) if(o&&COLS[k]().cols.includes(+o[k])) COL[k]=+o[k]; localStorage.setItem(COL_KEY,JSON.stringify(COL))}
function initCols(){
  addMid(TO); addMid(LD); try{setCols(JSON.parse(localStorage.getItem(COL_KEY)||'{}'))}catch(e){setCols()}
  for(const k in COLS){$(k).innerHTML=COLS[k]().cols.map(m=>`<option value="${m}">${colName(COLS[k](),m)}</option>`).join('');
    $(k).addEventListener('change',()=>{setCols({...COL,[k]:+$(k).value===+$(k).dataset.auto?null:$(k).value}); all()})}
}
function pickCol(k,mass){
  const T=COLS[k](), auto=T.cols[nearest(T.cols,mass)], m=COL[k]||auto; $(k).dataset.auto=auto; $(k).value=m;
  $(k+'Note').textContent=COL[k]&&m!==auto?`Selbst gewählt, am nächsten an ${f(mass,1)} kg liegt ${auto} kg`:`Am nächsten an ${f(mass,1)} kg`; return m;
}

/* ---------- Rechnung ---------- */
const windStep=h=>WINDF.reduce((k,w)=>h>=w[0]-1e-9?w[1]:k,1); // nächstniedrigere Handbuchstufe
/* Höhe: von der Tabellenzeile darunter zur Zeile darüber, je bei der mittleren Tabellentemperatur (15, 7, −1 °C), anteilig nach
   Druckhöhe. Temperatur: Abweichung von der mittleren Temperatur in dieser Höhe mal Meter je °C, ebenso anteilig zwischen beiden Zeilen.
   Unter 0 ft bleibt es bei der Zeile 0 ft, über 8000 ft wird hochgerechnet. Alle Strecken als [Roll, 15 m]. */
function tlSteps(T,m,mass,A,rough,wf,sf){
  const c=rough?2:0, pa=Math.max(0,A.pa), j=pa>=T.alts[1]?1:0, h=[T.alts[j],T.alts[j+1]], q=(pa-h[0])/(h[1]-h[0]);
  const at=(h,i)=>[T.d[m][h][i][c+1],T.d[m][h][i][c]], mix=(a,b)=>a.map((v,k)=>v+q*(b[k]-v));
  const t0=T.temps[h[0]][1]+q*(T.temps[h[1]][1]-T.temps[h[0]][1]), dt=A.oat-t0, i=dt<0?0:1; // Zeilen i und i+1 schließen die Temperatur ein
  const mid=h.map(x=>at(x,1)), lo=h.map(x=>at(x,i)), hi=h.map(x=>at(x,i+1)), span=h.map(x=>T.temps[x][i+1]-T.temps[x][i]);
  const rate=h.map((x,n)=>hi[n].map((v,k)=>(v-lo[n][k])/span[n])), r=mix(rate[0],rate[1]);
  const p1=mix(mid[0],mid[1]), p2=p1.map((v,k)=>v+dt*r[k]), p3=p2.map(v=>v*wf), st=[mid[0],p1,p2,p3,p3.map(v=>v*sf)];
  const seq=st.map(p=>p.map(Math.round)), o={cell:{m,h,q,t0,dt,i,c,pa},mid,lo,hi,span,rate,r,st}; // gerundet wird die laufende Summe, damit die Zuschläge genau aufgehen
  ['base','alt','temp','wind','surf'].forEach((k,n)=>o[k]=[0,1].map(j=>seq[n][j]-(n?seq[n-1][j]:0))); o.total=seq[4]; o.exact=st[4];
  o.dec={}; ['alt','temp','wind','surf'].forEach((k,n)=>o.dec[k]=[0,1].map(j=>st[n+1][j]-st[n][j])); // ungerundet für die Rechnung, die ganzen Meter stehen im Formular
  const mm=Math.min(mass,T.masses[1]); o.lin=[1,0].map(k=>perf(T,mm,A.pa,A.oat,c+k)*windLin(A.hw)*sf); // auch Masse und Wind interpoliert, nur zur Kontrolle der Näherung
  o.short=o.lin[1]>o.exact[1]*1.1; return o;
}
const degT=t=>`${t>0?'+':t<0?'−':''}${Math.abs(t)} °C`;
function drawSteps(id,T,o,A,rough,wf,sf,L){
  const {m,h,q,t0,dt,i,pa}=o.cell, s=v=>Math.abs(v)<.05?'0':(v>0?'+':'−')+f(Math.abs(v),1), st=o.st, ad=Math.abs(dt), cold=dt<0;
  const two=g=>`<br>Rollstrecke: ${g(0)}<br>über 15 m: ${g(1)}`;
  const r=(l,v,x,n)=>`<tr${n===2?' class="tot hl"':''}><td>${l}${x?`<div class="note">${x}</div>`:''}</td><td>${n?f(v[0]):s(v[0])}</td><td>${n?f(v[1]):s(v[1])}</td></tr>`;
  const [a,b]=T.masses, B=T.d, c=o.cell.c, k0=T.temps[h[0]][1], k1=T.temps[h[1]][1], perC=n=>`(${f(o.hi[n][1])} − ${f(o.lo[n][1])}) / ${o.span[n]} = ${f(o.rate[n][1],2)} bei ${f(h[n])} ft`;
  const html=`<table class="steps"><tr><th>Rechnung</th><th>Roll m</th><th>15 m</th></tr>`
    +r('Grundstrecke',o.base,`${colName(T,m)}, ${rough?L.rough:L.hard}, Zeile ${f(h[0])} ft, ${degT(k0)}`+(m===T.mid?two(k=>`(${f(B[a][h[0]][1][c+1-k])} + ${f(B[b][h[0]][1][c+1-k])}) / 2`):''),1)
    +r('Höhe',o.dec.alt,`Druckhöhe ${f(A.pa)} ft${Math.round(A.pa)!==Math.round(A.elev)?` (Platzhöhe ${f(A.elev)} ft, QNH ${String(A.qnh).replace('.',',')})`:''}`+(q>0?`<br>Zeile ${f(h[1])} ft, ${degT(k1)} minus Zeile ${f(h[0])} ft, ${degT(k0)}<br>Anteil: ${h[0]?`(${f(pa)} − ${f(h[0])})`:f(pa)} / ${f(h[1]-h[0])} = ${f(q,4)}`+two(k=>`(${f(o.mid[1][k])} − ${f(o.mid[0][k])}) × ${f(q,4)} = ${f(st[1][k]-st[0][k],1)}`):`<br>Zeile ${f(h[0])} ft, kein Zuschlag`))
    +r('Temperatur',o.dec.temp,`Tabelle in ${f(pa)} ft: ${f(t0,1)} °C, tatsächlich ${f(A.oat,A.oat%1?1:0)} °C`+(ad>=.05?`<br>${f(ad,1)} °C ${cold?'kälter':'wärmer'}`+two(k=>`${f(ad,1)} × ${f(o.r[k],2)} m je °C = ${f(ad*o.r[k],1)}`):''))
    +r('Wind',o.dec.wind,wf<1?`Faktor ${f(wf,2)} für ${({0.81:10,0.67:20,0.56:30})[wf]} kt, tatsächlich ${f(A.hw,1)} kt Gegenwind`+two(k=>`${f(st[2][k])} × ${f(wf,2)} − ${f(st[2][k])}`):A.hw<-.5?'Rückenwind: keine Korrektur im FHB':'Unter 10 kt Gegenwind kein Abzug')
    +(sf>1?r('Sicherheitszuschlag',o.dec.surf,`${f((sf-1)*100)} %, eigene Vorgabe`):'')+r('Benötigte Strecke',o.total,'',2)+`</table>
    <p class="note">Tabellenwerte aus FHB ${L.src}, mittlere Spalte auf ganze Meter aufgerundet, Ergebnis auf ganze Meter gerundet. Das FHB nennt keine Formel für Werte zwischen den Zeilen, sie sind linear interpoliert.${ad>=.05?` Meter je °C über 15 m: ${perC(0)}${q>0?` und ${perC(1)}, nach Höhe anteilig ${f(o.r[1],2)}`:''}.`:''} Beim Wind gilt die nächstniedrigere Stufe. Die Druckhöhe ist nach Standardatmosphäre gerechnet, sie steht nicht im FHB.</p>`;
  if($(id)._h!==html){$(id).innerHTML=html; $(id)._h=html}
}

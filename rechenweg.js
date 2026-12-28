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
/* 1 Druckhöhe, 2 Höhe: von der Tabellenzeile darunter zur Zeile darüber, je bei der mittleren Tabellentemperatur (15, 7, −1 °C),
   anteilig nach Druckhöhe. 3 Temperatur: Abweichung von der Tabellentemperatur in dieser Höhe mal Meter je °C, ebenso anteilig.
   4 Windfaktor. Gerechnet wird mit den angezeigten, gerundeten Zwischenwerten, damit jede Zeile mit dem Taschenrechner aufgeht.
   Unter 0 ft bleibt es bei der Zeile 0 ft, über 8000 ft wird hochgerechnet. Alle Strecken als [Roll, 15 m]. */
const rn=(v,d=0)=>Math.sign(v)*Math.round(Math.abs(v)*10**d+1e-6)/10**d;
function tlSteps(T,m,mass,A,rough,wf,sf){
  const c=rough?2:0, pa=Math.max(0,rn(A.pa)), j=pa>=T.alts[1]?1:0, h=[T.alts[j],T.alts[j+1]], q=rn((pa-h[0])/(h[1]-h[0]),4);
  const at=(h,i)=>[T.d[m][h][i][c+1],T.d[m][h][i][c]], tm=h.map(x=>T.temps[x][1]);
  const t0=rn(tm[0]+q*(tm[1]-tm[0]),1), dt=rn(A.oat-t0,1), i=dt<0?0:2; // i: Tabellenzeile auf der kälteren bzw. wärmeren Seite
  const mid=h.map(x=>at(x,1)), far=h.map(x=>at(x,i)), span=h.map(x=>Math.abs(T.temps[x][i]-T.temps[x][1]));
  const rate=h.map((x,n)=>mid[n].map((v,k)=>rn(Math.abs(far[n][k]-v)/span[n],2))), r=rate[0].map((v,k)=>rn(v+q*(rate[1][k]-v),2));
  const add={alt:mid[0].map((v,k)=>rn((mid[1][k]-v)*q,1)),temp:r.map(v=>rn(dt*v,1))};
  const p1=mid[0].map((v,k)=>rn(v+add.alt[k],1)), p2=p1.map((v,k)=>rn(v+add.temp[k],1)), p3=p2.map(v=>rn(v*wf,1)), st=[mid[0],p1,p2,p3,p3.map(v=>rn(v*sf,1))];
  const seq=st.map(p=>p.map(v=>rn(v))), o={cell:{m,h,q,t0,dt,i,c,pa,tm},mid,far,span,rate,r,add,st}; // im Formular stehen ganze Meter, gerundet wird die laufende Summe
  ['base','alt','temp','wind','surf'].forEach((k,n)=>o[k]=[0,1].map(j=>seq[n][j]-(n?seq[n-1][j]:0))); o.total=seq[4]; o.exact=st[4];
  const mm=Math.min(mass,T.masses[1]); o.lin=[1,0].map(k=>perf(T,mm,A.pa,A.oat,c+k)*windLin(A.hw)*sf); // auch Masse und Wind interpoliert, nur zur Kontrolle der Näherung
  o.short=o.lin[1]>o.exact[1]*1.1; return o;
}
const stepT=(v,d=0)=>f(v,d).replace('-','−');
function drawSteps(id,T,o,A,rough,wf,sf,L){
  const {m,h,q,t0,dt,i,pa,tm}=o.cell, st=o.st, ql=f(q,4), hd=t=>`<tr><th>${t}</th><th>Roll m</th><th>15 m</th></tr>`;
  const one=(l,v,b)=>`<tr${b?' class="res"':''}><td>${l}</td><td colspan="2">${v}</td></tr>`, two=(l,v,d,b)=>`<tr${b?` class="${b}"`:''}><td>${l}</td>${v.map(x=>`<td>${stepT(x,d)}</td>`).join('')}</tr>`;
  const sg=v=>v.map(x=>(x>0?'+':'')+stepT(x,1)), txt=(l,v)=>`<tr><td>${l}</td>${v.map(x=>`<td>${x}</td>`).join('')}</tr>`, row=(n,t)=>`${f(h[n])} ft, ${stepT(t)} °C`;
  const dq=A.pa-A.elev, qnh=String(A.qnh).replace('.',','), t2=h.map(x=>T.temps[x][i]);
  let k=1, x=`<tr><th colspan="3">${k++}. Druckhöhe</th></tr>`+one('Platzhöhe',`${f(A.elev)} ft`)
    +(Math.abs(dq)>=.5?one(`QNH ${qnh} hPa<div class="note">145.366 × (1 − (${qnh} / 1013,25)<sup>0,190284</sup>)<br>Überschlag: 27 ft je hPa unter 1013</div>`,`${dq>0?'+':''}${stepT(dq)} ft`):one(`QNH ${qnh} hPa`,'0 ft'))+one('Druckhöhe',`${stepT(A.pa)} ft`,1);
  x+=hd(`${k++}. Höhe`)+two(`Wert ${row(0,tm[0])}`,o.mid[0]);
  if(q>0) x+=two(`Wert ${row(1,tm[1])}`,o.mid[1])+two('Differenz',o.mid[1].map((v,n)=>v-o.mid[0][n]))
    +one(`Anteil: ${h[0]?`(${f(pa)} − ${f(h[0])})`:f(pa)} / ${f(h[1]-h[0])}`,ql)+txt(`Zuschlag: Differenz × ${ql}`,sg(o.add.alt));
  else x+=one('Zuschlag',A.pa<0?'0, unter 0 ft gilt die Zeile 0 ft':'0');
  x+=two(`Strecke in ${f(pa)} ft bei ${stepT(t0,1)} °C`,st[1],1,'res');
  x+=hd(`${k++}. Temperatur`)+one(q>0?`Tabellentemperatur: ${stepT(tm[0])} − ${tm[0]-tm[1]} × ${ql}`:'Tabellentemperatur',`${stepT(t0,1)} °C`)+one('Tatsächlich',`${stepT(A.oat,A.oat%1?1:0)} °C`)+one('Abweichung',`${dt>0?'+':''}${stepT(dt,1)} °C`);
  if(dt) x+=[0,1].slice(0,q>0?2:1).map(n=>two(`Wert ${row(n,t2[n])}`,o.far[n])+two(`Meter je °C in ${f(h[n])} ft<div class="note">Unterschied zu ${stepT(tm[n])} °C, geteilt durch ${o.span[n]}</div>`,o.rate[n],2)).join('')
    +(q>0?two(`Meter je °C in ${f(pa)} ft<div class="note">Differenz der beiden × ${ql}, dazu der Wert in ${f(h[0])} ft</div>`,o.r,2):'')+txt(`Korrektur: ${stepT(dt,1)} × Meter je °C`,sg(o.add.temp));
  x+=two(`Strecke bei ${stepT(A.oat,A.oat%1?1:0)} °C`,st[2],1,'res');
  x+=hd(`${k++}. Wind`)+one(A.hw<-.5?'Rückenwind<div class="note">keine Korrektur im FHB</div>':`Gegenwind ${f(Math.max(0,A.hw),1)} kt<div class="note">${wf<1?`nächstniedrigere Stufe ${({0.81:10,0.67:20,0.56:30})[wf]} kt`:'unter 10 kt kein Abzug'}</div>`,`× ${f(wf,2)}`)+two('Strecke mit Wind',st[3],1,'res');
  if(sf>1) x+=hd(`${k++}. Sicherheitszuschlag`)+one(`${f((sf-1)*100)} %, eigene Vorgabe`,`× ${f(sf,2)}`)+two('Strecke mit Zuschlag',st[4],1,'res');
  const html=`<p class="note">Tabelle FHB ${L.src}, Spalte ${colName(T,m)}, ${rough?L.rough:L.hard}. Jede Zeile rechnet mit den hier gezeigten Werten.</p><table class="steps">${x}${two('Benötigte Strecke, gerundet',o.total,0,'tot hl')}</table>
    <p class="note">Das FHB nennt keine Formel für Werte zwischen den Zeilen, sie sind linear interpoliert. Auch Druckhöhe und Standardatmosphäre stehen nicht im FHB.${m===T.mid?' Die Werte der mittleren Spalte stehen unter „Nachschlagen“, Handbuch-Tabellen.':''}</p>`;
  if($(id)._h!==html){$(id).innerHTML=html; $(id)._h=html}
}

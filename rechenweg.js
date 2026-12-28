/* Start- und Landestrecke als Näherung aus den Handbuchtabellen: drei Massenspalten (die mittlere ist der Mittelwert der beiden
   Handbuchspalten), nächstgelegene Zeile für Höhe und Temperatur. Tabellen TO, LD und WINDF stehen in index.html. Wird vor dem Hauptskript geladen. */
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
function tlSteps(T,m,mass,A,rough,wf,sf){ // jeder Zuschlag ist die Differenz zweier Tabellenwerte, je [Roll, 15 m]
  const h=T.alts[nearest(T.alts,A.pa)], i=nearest(T.temps[h],A.oat), at=(h,i,k)=>[T.d[m][h][i][k+1],T.d[m][h][i][k]];
  const gr=at(h,i,rough?2:0), wnd=gr.map(v=>v*wf), st=[at(0,1,0),at(h,1,0),at(h,i,0),gr,wnd,wnd.map(v=>v*sf)];
  const seq=st.map(p=>p.map(Math.round)), o={cell:{m,h,i,t:T.temps[h][i]},st}; // gerundet wird die laufende Summe, damit die Zuschläge genau aufgehen
  ['base','alt','temp','grass','wind','surf'].forEach((k,n)=>o[k]=[0,1].map(j=>seq[n][j]-(n?seq[n-1][j]:0))); o.total=seq[5]; o.exact=st[5];
  const c=rough?2:0, mm=Math.min(mass,T.masses[1]); o.lin=[1,0].map(k=>perf(T,mm,A.pa,A.oat,c+k)*windLin(A.hw)*sf); // genau interpoliert, nur zur Kontrolle der Näherung
  o.short=o.lin[1]>o.exact[1]*1.1; return o;
}
const degT=t=>`${t>0?'+':t<0?'−':''}${Math.abs(t)} °C`;
function drawSteps(id,T,o,A,rough,wf,sf,L){
  const c=o.cell, s=v=>(v>0?'+':v<0?'−':'')+f(Math.abs(v)), z=(h,t)=>`${f(h)} ft, ${degT(t)}`, t0=T.temps[c.h][1], st=o.st;
  const two=g=>`<br>Rollstrecke: ${g(0)}<br>über 15 m: ${g(1)}`, dif=(a,b)=>two(k=>`${f(st[a][k])} − ${f(st[b][k])}`);
  const r=(l,v,x,q)=>`<tr${q?' class="tot hl"':''}><td>${l}${x?`<div class="note">${x}</div>`:''}</td><td>${q||l==='Grundstrecke'?f(v[0]):s(v[0])}</td><td>${q||l==='Grundstrecke'?f(v[1]):s(v[1])}</td></tr>`;
  const [a,b]=T.masses, B=T.d;
  const h=`<table class="steps"><tr><th>Tabellenzeile</th><th>tatsächlich</th><th>gewählt</th></tr>
    <tr><td>Druckhöhe<div class="note">${f(A.elev)} ft Platzhöhe bei QNH ${String(A.qnh).replace('.',',')}</div></td><td>${f(A.pa)} ft</td><td><b>${f(c.h)} ft</b></td></tr>
    <tr><td>Temperatur</td><td>${f(A.oat,A.oat%1?1:0)} °C</td><td><b>${degT(c.t)}</b></td></tr></table>
    <table class="steps" style="margin-top:12px"><tr><th>Rechnung</th><th>Roll m</th><th>15 m</th></tr>`
    +r('Grundstrecke',o.base,`${colName(T,c.m)}, ${z(0,15)}`+(c.m===T.mid?two(k=>`(${B[a][0][1][1-k]} + ${B[b][0][1][1-k]}) / 2`):''))
    +r('Höhe',o.alt,c.h?`Zeile ${z(c.h,t0)} minus Zeile ${z(0,15)}${dif(1,0)}`:'Zeile 0 ft, keine Korrektur')
    +r('Temperatur',o.temp,c.i!==1?`Zeile ${z(c.h,c.t)} minus Zeile ${z(c.h,t0)}${dif(2,1)}`:`Zeile ${degT(c.t)}, keine Korrektur`)
    +r(L.name,o.grass,rough?`Spalte ${L.rough} minus Spalte ${L.hard}${dif(3,2)}`:L.none)
    +r('Wind',o.wind,wf<1?`Faktor ${f(wf,2)} für ${({0.81:10,0.67:20,0.56:30})[wf]} kt, tatsächlich ${f(A.hw,1)} kt Gegenwind`+two(k=>`${f(st[3][k])} × ${f(wf,2)} − ${f(st[3][k])}`):A.hw<-.5?'Rückenwind: keine Korrektur im FHB':'Unter 10 kt Gegenwind kein Abzug')
    +(sf>1?r('Sicherheitszuschlag',o.surf,`${f((sf-1)*100)} %, eigene Vorgabe`):'')+r('Benötigte Strecke',o.total,'',1)+`</table>
    <p class="note">Werte aus FHB ${L.src}, mittlere Spalte auf ganze Meter aufgerundet. Das FHB nennt keine Formel für Höhe und Temperatur, die Korrekturen sind Differenzen der Tabellenwerte. Es gelten die nächstgelegene Zeile und die nächstniedrigere Windstufe. Die Druckhöhe ist nach Standardatmosphäre gerechnet, sie steht nicht im FHB.</p>`;
  if($(id)._h!==h){$(id).innerHTML=h; $(id)._h=h}
}

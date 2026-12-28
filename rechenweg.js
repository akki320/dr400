/* Prüfungsmodus (nur Werte, die so in den FHB-Tabellen stehen) und die aufgeschlüsselte Rechnung zu Start- und Landestrecke.
   Die Tabellen TO, LD, WINDF und CRUISE stehen in index.html. Wird vor dem Hauptskript geladen. */
const examOn=()=>$('exam').checked;
const EXAM_KEY='efmd_exam'; // Einstellung des Geräts, nicht Teil der Pläne

/* Tabellenmasse von Hand: gilt nur für den aktuellen Flug, damit eine alte Auswahl nicht unbemerkt weiterwirkt */
const EXAM_M='efmd_exam_masse';
const examReset=()=>{['exTO','exLD'].forEach(i=>{$(i).value=''}); localStorage.removeItem(EXAM_M)};
function examLoad(){
  const ids=['exTO','exLD']; try{const v=JSON.parse(localStorage.getItem(EXAM_M)||'[]'); ids.forEach((i,k)=>{$(i).value=v[k]||''; if($(i).selectedIndex<0) $(i).value=''})}catch(e){}
  ids.forEach(i=>$(i).addEventListener('change',()=>{localStorage.setItem(EXAM_M,JSON.stringify(ids.map(x=>$(x).value))); all()}));
}
function examPick(tom,lm){ // Auswahl nur im Prüfungsmodus zeigen und den automatischen Wert dazuschreiben
  [['exTO',TO,tom],['exLD',LD,lm]].forEach(([i,T,m])=>{$(i+'Row').hidden=!examOn(); const t=m>T.masses[1]?'automatisch':`automatisch (${T.masses[nearest(T.masses,m)]} kg)`, o=$(i).options[0]; if(o.textContent!==t) o.textContent=t});
}

/* ---------- Prüfungsmodus: Tabellenzeile wählen ----------
   Masse, Höhe und Temperatur: der nächstgelegene Tabellenwert, genau in der Mitte der höhere. Wind: die nächstniedrigere Stufe. */
const nearest=(xs,x)=>xs.reduce((j,v,i)=>Math.abs(v-x)<=Math.abs(xs[j]-x)?i:j,0); // xs aufsteigend
const PA_TOL=10; // ft. QNH gibt es nur ganzzahlig: 1013 statt 1013,25 hPa sind schon 7 ft
function examCell(T,mass,A){
  const [m0,m1]=T.masses, top=T.alts[T.alts.length-1], o={err:null};
  if(mass>m1+1e-9){o.err=`Masse ${f(mass,1)} kg liegt über der größten Tabellenmasse ${m1} kg`; return o}
  const own=+$(T===TO?'exTO':'exLD').value; o.hand=!!own; o.m=own||T.masses[nearest(T.masses,mass)];
  if(A.pa>top+PA_TOL){o.err=`Druckhöhe ${f(A.pa)} ft liegt über der größten Tabellenhöhe ${f(top)} ft`; return o}
  if(A.oat>A.isa+20.1){o.err=`Temperatur ${f(A.oat,1)} °C liegt mehr als 20 °C über der Standardtemperatur, dort endet die Tabelle`; return o}
  o.h=T.alts[nearest(T.alts,A.pa)]; const ts=T.temps[o.h]; o.i=nearest(ts,A.oat);
  o.t=ts[o.i]; return o;
}
const examWind=h=>WINDF.reduce((k,w)=>h>=w[0]-1e-9?w[1]:k,1);
/* Gleiche Form wie tlSteps(): jeder Zuschlag ist die Differenz zweier Handbuchwerte */
function examSteps(T,mass,A,rough,wf,sf){
  const c=examCell(T,mass,A), at=(h,i,k)=>c.err?[NaN,NaN]:[T.d[c.m][h][i][k+1],T.d[c.m][h][i][k]];
  const gr=at(c.h,c.i,rough?2:0), wnd=gr.map(v=>v*wf); return stepSums([at(0,1,0),at(c.h,1,0),at(c.h,c.i,0),gr,wnd,wnd.map(v=>v*sf)],c);
}
/* Reiseflug: ebenfalls die nächstgelegene Tabellenhöhe */
const examRow=(C,alt)=>nearest(C.alts,alt);
const cruiseAt=(C,k,alt)=>examOn()?C[k][examRow(C,alt)]:interp1(C.alts,C[k],alt);

/* ---------- Rechnung aufschlüsseln ---------- */
const RW=(()=>{
  const sgn=(v,d=0)=>(v>0?'+':v<0?'−':'')+f(Math.abs(v),d), par=(v,d)=>v<0?`(${sgn(v,d)})`:f(v,d), deg=t=>`${sgn(t,t%1?1:0)} °C`;
  const tag=(t,c='')=>`<span class="src ${c}">${t}</span>`, FHB=s=>tag('FHB '+s), OWN=t=>tag(t,'as');
  const fx=h=>`<div class="fx">${h}</div>`, p=h=>`<p class="note">${h}</p>`;
  const ln=(l,x,r)=>`<div class="ln"><span class="l">${l}</span><span>${x}${r!=null?` = <b>${r}</b>`:''}</span></div>`;
  const seg=(xs,x)=>{for(let i=1;i<xs.length;i++) if(x<=xs[i]) return i-1; return xs.length-2}; // Intervall wie in interp1()
  const D=[['über 15 m',0],['Rollstrecke',1]];
  const lin=(l,y0,y1,x,x0,x1,dx=0,dy=0)=>ln(l,`${f(y0,dy)} + (${f(x,dx)} − ${par(x0)}) / (${f(x1)} − ${par(x0)}) × (${f(y1,dy)} − ${f(y0,dy)})`,f(lerp(x,x0,x1,y0,y1),1)+' m');

  function inputs(A,who,src){
    const dPa=A.pa-A.elev;
    return `<p class="note" style="margin-top:0">Das Flughandbuch enthält <b>keine Formel und keinen Faktor</b> für Höhe oder Temperatur, nur die Tabelle ${FHB(src)}. Beide Korrekturen sind deshalb Differenzen aus Tabellenwerten.</p>`
      +`<b>Druckhöhe</b>${OWN('Standardatmosphäre, nicht im FHB')}`+fx('Druckhöhe = Platzhöhe + 145.366 × (1 − (QNH / 1013,25)<sup>0,190284</sup>)')
      +ln('eingesetzt',`${f(A.elev)} + 145.366 × (1 − (${f(A.qnh,A.qnh%1?1:0).replace('.','')} / 1013,25)<sup>0,190284</sup>) = ${f(A.elev)} ${dPa<0?'−':'+'} ${f(Math.abs(dPa))}`,f(A.pa)+' ft')
      +ln('Faustformel',`${f(A.elev)} + (1013 − ${String(A.qnh).replace('.',',')}) × 30`,f(A.elev+(1013-A.qnh)*30)+' ft')
      +p('Die Faustformel (30 ft je hPa) dient nur zur Kontrolle im Kopf. Das FHB schreibt über die Spalte nur „Höhe feet“. Wir lesen sie als Druckhöhe: Die Tabellentemperaturen sind in jeder Höhe die Standardtemperatur und ±20 °C.')
      +`<b>Standardtemperatur in dieser Höhe</b>${OWN('Standardatmosphäre, nicht im FHB')}`+fx('T<sub>ISA</sub> = 15 °C − 1,98 °C × Druckhöhe / 1000 ft')+ln('eingesetzt',`15 − 1,98 × ${par(A.pa)} / 1000`,f(A.isa,1)+' °C')+ln('Abweichung',`${f(A.oat,1)} − ${par(A.isa,1)}`,sgn(A.oat-A.isa,1)+' °C')
      +`<b>${A.hw>=0?'Gegenwind':'Rückenwind'}</b>${OWN('Winkelrechnung, nicht im FHB')}`+fx('Gegenwind = Windstärke × cos (Windrichtung − Bahnrichtung)')
      +ln('eingesetzt',`${f(A.ws)} × cos (${f(A.wdir)}° − ${f(A.off,A.off%1?1:0)}°)`,f(A.hw,1)+' kt')+(A.off!==A.rwy?p(`Bahnrichtung ${f(A.rwy)}° missweisend mit Missweisung auf ${f(A.off,1)}° rechtweisend umgerechnet, weil der Wind aus METAR und TAF rechtweisend gemeldet wird.`):'');
  }

  /* ----- normaler Modus: alle Zwischenschritte der Interpolation ----- */
  function massLin(T,m,h,i,c){const [m0,m1]=T.masses; return [0,1].map(k=>lerp(m,m0,m1,T.d[m0][h][i][c+k],T.d[m1][h][i][c+k]))}
  function point(T,m,pa,t,c){ // Strecke für Masse, Druckhöhe, Temperatur: erst Masse, dann Temperatur, dann Höhe (Ergebnis gleich perf())
    const [m0,m1]=T.masses, a=seg(T.alts,pa), hs=[T.alts[a],T.alts[a+1]], onlyBase=m<=m0, onlyTop=m>=m1;
    const B=hs.map(h=>{const ts=T.temps[h], i=seg(ts,t), v=[massLin(T,m,h,i,c),massLin(T,m,h,i+1,c)]; return {h,ts:[ts[i],ts[i+1]],i,v,y:[0,1].map(k=>lerp(t,ts[i],ts[i+1],v[0][k],v[1][k]))}});
    const y=[0,1].map(k=>lerp(pa,hs[0],hs[1],B[0].y[k],B[1].y[k])), cell=(M,h,i)=>`${T.d[M][h][i][c]} (${T.d[M][h][i][c+1]})`;
    let h=`<div class="ab">1. Tabellenwerte ablesen${onlyBase||onlyTop?'':' und auf die Masse umrechnen'}</div>`;
    if(!onlyBase&&!onlyTop) h+=fx(`S = S<sub>${m0}</sub> + (Masse − ${m0}) / ${m1-m0} × (S<sub>${m1}</sub> − S<sub>${m0}</sub>), hier (${f(m,1)} − ${m0}) / ${m1-m0} = ${f((m-m0)/(m1-m0),3)}`);
    h+=`<div style="overflow-x:auto"><table class="steps"><tr><th>Zeile</th>${onlyTop?'':`<th>${m0} kg</th>`}${onlyBase?'':`<th>${m1} kg</th>`}${onlyBase||onlyTop?'':`<th>${f(m,1)} kg</th>`}</tr>`
      +B.flatMap(b=>[0,1].map(j=>`<tr><td>${f(b.h)} ft, ${deg(b.ts[j])}</td>${onlyTop?'':`<td>${cell(m0,b.h,b.i+j)}</td>`}${onlyBase?'':`<td>${cell(m1,b.h,b.i+j)}</td>`}${onlyBase||onlyTop?'':`<td>${f(b.v[j][0],1)} (${f(b.v[j][1],1)})</td>`}</tr>`)).join('')+'</table></div>'+p('Erste Zahl: Strecke über 15 m. In Klammern: Rollstrecke. Angaben in m.');
    h+=`<div class="ab">2. Auf ${f(t,1)} °C umrechnen</div>`+fx('S = S<sub>kälter</sub> + (T − T<sub>kälter</sub>) / (T<sub>wärmer</sub> − T<sub>kälter</sub>) × (S<sub>wärmer</sub> − S<sub>kälter</sub>)')
      +B.map(b=>D.map(([l,k])=>lin(`${f(b.h)} ft, ${l}`,b.v[0][k],b.v[1][k],t,b.ts[0],b.ts[1],1,1)).join('')+(t<b.ts[0]-1e-9||t>b.ts[1]+1e-9?p(`${f(t,1)} °C steht in ${f(b.h)} ft nicht in der Tabelle (${deg(T.temps[b.h][0])} bis ${deg(T.temps[b.h][2])}). Die Gerade ist hier verlängert (extrapoliert).`):'')).join('');
    h+=`<div class="ab">3. Auf ${f(pa)} ft umrechnen</div>`+fx('S = S<sub>unten</sub> + (Druckhöhe − H<sub>unten</sub>) / (H<sub>oben</sub> − H<sub>unten</sub>) × (S<sub>oben</sub> − S<sub>unten</sub>)')
      +D.map(([l,k])=>lin(l,B[0].y[k],B[1].y[k],pa,hs[0],hs[1],0,1)).join('')+(pa<hs[0]||pa>hs[1]?p('Die Druckhöhe liegt außerhalb der Tabelle. Die Gerade ist hier verlängert (extrapoliert).'):'');
    return {y,h};
  }
  const diff=(a,b,txt)=>`<div class="ab">${txt}</div>`+D.map(([l,k])=>ln(l,`${f(a[k])} − ${f(b[k])}`,sgn(a[k]-b[k])+' m')).join('');
  const rd=y=>y.map(Math.round);
  const windTxt=(A,wf,prev,o,exam)=>{
    const h=A.hw; let t='';
    if(h<=0) return p(h<-.5?'Rückenwind: Das FHB enthält dafür keine Korrektur, gerechnet ist Windstille. Die tatsächliche Strecke ist länger.':'Kein Gegenwind, Faktor 1.');
    t+=p('Faktoren aus dem Handbuch: 10 kt × 0,81 · 20 kt × 0,67 · 30 kt × 0,56. Bei Windstille gilt 1.');
    if(exam) t+=p(`${f(h,1)} kt Gegenwind: Es gilt die nächstniedrigere Stufe (${wf===1?'unter 10 kt kein Abzug':`${{0.81:10,0.67:20,0.56:30}[wf]} kt`}), Faktor ${f(wf,2)}.`);
    else if(h>=30) t+=p('Ab 30 kt gilt der letzte Tabellenfaktor 0,56.');
    else{const x=WINDF.map(w=>w[0]), i=seg(x,h), a=WINDF[i], b=WINDF[i+1]; t+=fx('k = k<sub>unten</sub> + (Wind − W<sub>unten</sub>) / 10 × (k<sub>oben</sub> − k<sub>unten</sub>)')+ln('Faktor k',`${f(a[1],2)} + (${f(h,1)} − ${a[0]}) / 10 × (${f(b[1],2)} − ${f(a[1],2)})`,f(wf,3))}
    if(wf<1) t+=fx('Windkorrektur = Strecke × k − Strecke')+D.map(([l,k])=>ln(l,`${f(prev[k],exam?0:1)} × ${f(wf,exam?2:3)} − ${f(prev[k],exam?0:1)}`,sgn(o.wind[1-k])+' m')).join('');
    return t;
  };
  const total=o=>D.map(([l,k])=>{const j=1-k; return ln(l,[f(o.base[j]),...['alt','temp','grass','wind','surf'].filter(x=>x!=='surf'||o.surf[j]).map(x=>`${o[x][j]<0?'−':'+'} ${f(Math.abs(o[x][j]))}`)].join(' '),f(o.total[j])+' m')}).join('')+p('Reihenfolge: Grundstrecke, Höhe, Temperatur, Belag, Wind.');
  const safety=(sf,prev,o)=>fx(`Zuschlag = Strecke × ${f((sf-1)*100)} %`)+D.map(([l,k])=>ln(l,`${f(prev[k],1)} × ${f(sf-1,2)}`,sgn(o.surf[1-k])+' m')).join('')+p('Eigene Vorgabe unter „Vorgaben“, nicht aus dem Handbuch.');
  const swap=v=>[v[1],v[0]]; // [Roll, 15 m] -> [15 m, Roll]

  function normal(T,m,A,rough,wf,sf,o,L){
    const [m0,m1]=T.masses, mm=Math.max(m0,m), i15=1, b=massLin(T,mm,0,i15,0), P1=point(T,mm,A.pa,A.isa,0), P2=point(T,mm,A.pa,A.oat,0), P3=rough?point(T,mm,A.pa,A.oat,2):P2;
    const S=[['in','Druckhöhe, Temperatur, Wind',null,'',inputs(A,L.who,L.src)]];
    S.push(['base','Grundstrecke',o.base,FHB(L.src),p(`0 ft, +15 °C, Windstille, ${L.hard}.`)+(mm<=m0||mm>=m1?p(`${m<m0?`Die Masse ${f(m,1)} kg liegt unter der kleinsten Tabellenmasse. Es gilt der Wert für ${m0} kg (zur sicheren Seite).`:`Tabellenwert für ${f(mm)} kg.`}`)+D.map(([l,k])=>ln(l,'Tabellenwert',f(b[k])+' m')).join('')
      :fx(`S = S<sub>${m0}</sub> + (Masse − ${m0}) / ${m1-m0} × (S<sub>${m1}</sub> − S<sub>${m0}</sub>)`)+D.map(([l,k])=>lin(l,T.d[m0][0][i15][k],T.d[m1][0][i15][k],mm,m0,m1,1)).join(''))]);
    S.push(['alt','Höhenkorrektur',o.alt,OWN('interpoliert')+FHB(L.src),fx('Höhenkorrektur = S (Druckhöhe, T<sub>ISA</sub>) − Grundstrecke')+p(`Gesucht ist die Strecke in ${f(A.pa)} ft bei der dort normalen Temperatur ${f(A.isa,1)} °C.`)+P1.h+diff(rd(P1.y),rd(b),'4. Grundstrecke abziehen')]);
    S.push(['temp','Temperaturkorrektur',o.temp,OWN('interpoliert')+FHB(L.src),fx('Temperaturkorrektur = S (Druckhöhe, T) − S (Druckhöhe, T<sub>ISA</sub>)')+p(`Dieselbe Rechnung wie bei der Höhe, jetzt mit der tatsächlichen Temperatur ${f(A.oat,1)} °C statt ${f(A.isa,1)} °C.`)+P2.h+diff(rd(P2.y),rd(P1.y),'4. Wert bei Standardtemperatur abziehen')]);
    S.push(['grass',L.roughT,o.grass,rough?OWN('interpoliert')+FHB(L.src):FHB(L.src),rough?fx(`${L.roughT} = S (${L.rough}) − S (${L.hard})`)+p('Dieselbe Rechnung mit der anderen Tabellenspalte.')+P3.h+diff(rd(P3.y),rd(P2.y),`4. Wert für ${L.hard} abziehen`):p(L.none)]);
    S.push(['wind','Windkorrektur',o.wind,FHB(L.src),windTxt(A,wf,P3.y,o,false)]);
    if(sf>1) S.push(['surf','Sicherheitszuschlag',o.surf,OWN('eigene Vorgabe'),safety(sf,P3.y.map(v=>v*wf),o)]);
    S.push(['sum','Benötigte Strecke',o.total,'',total(o)+p('Angezeigt werden ganze Meter. Gerundet wird jeweils die Strecke nach einem Schritt, die Korrektur ist die Differenz dieser gerundeten Strecken. Deshalb geht die Summe genau auf.')]);
    return S;
  }

  function exam(T,m,A,rough,wf,sf,o,L){
    const c=o.cell, S=[['in','Druckhöhe, Temperatur, Wind',null,'',inputs(A,L.who,L.src)]];
    if(c.err){S.push(['row','Tabellenzeile',null,'',p(`<b>Kein Handbuchwert.</b> ${c.err}. Im Prüfungsmodus wird nicht geschätzt.`)]); return S}
    const col=rough?2:0, v=(h,i,k)=>T.d[c.m][h][i][k], [m0,m1]=T.masses, isaTb=T.temps[c.h][1];
    const hTxt=Math.abs(A.pa-c.h)<.5?'steht so in der Tabelle':A.pa<0?'unter 0 ft: niedrigste Tabellenhöhe':'nächstgelegene Tabellenhöhe', tTxt=A.oat===c.t?'steht so in der Tabelle':'nächstgelegene Temperatur dieser Höhe';
    const ai=T.alts.indexOf(c.h), hs=A.pa>c.h&&ai<T.alts.length-1?[c.h,T.alts[ai+1]]:[T.alts[ai-1],c.h].filter(h=>h!=null);
    S.push(['row','Gewählte Tabellenzeile',null,FHB(L.src),`<table class="steps"><tr><th></th><th>tatsächlich</th><th>Tabelle</th></tr>
      <tr><td>Masse<div class="note">${c.hand?'von Hand gewählt':m===c.m?'steht so in der Tabelle':m<m0?'kleinste Tabellenmasse':'nächstgelegene Tabellenmasse'}</div></td><td>${f(m,1)} kg</td><td><b>${c.m} kg</b></td></tr>
      <tr><td>Druckhöhe<div class="note">${hTxt}</div></td><td>${f(A.pa)} ft</td><td><b>${f(c.h)} ft</b></td></tr>
      <tr><td>Temperatur<div class="note">${tTxt}</div></td><td>${f(A.oat,1)} °C</td><td><b>${deg(c.t)}</b></td></tr></table>`
      +p('Es wird nicht interpoliert. Bei Masse, Höhe und Temperatur gilt der nächstgelegene Tabellenwert, genau in der Mitte der höhere (hier also ab '+f((m0+m1)/2)+' kg die Spalte für '+f(m1)+' kg und ab 2000 ft die Zeile für 4000 ft). Beim Gegenwind gilt die nächstniedrigere Stufe. Diese Auswahlregel ist unsere Vorgabe, das FHB nennt keine.')
      +`<div class="ab">Zum Vergleich: interpoliert, mit Wind</div>`+D.map(([l,k])=>ln(l,`Tabelle ${f(o.exact[1-k])} m, interpoliert ${f(o.lin[1-k])} m, Unterschied`,sgn(Math.round(o.exact[1-k])-Math.round(o.lin[1-k]))+' m')).join('')+(o.short?p('<b>Der Tabellenwert ist hier kürzer als der interpolierte</b> ('+shortTxt(o)+'), weil die Zeile für günstigere Bedingungen gilt als die tatsächlichen. Für die Flugentscheidung zählt der längere Wert.'):'')
      +`<div class="ab">Umliegende Handbuchwerte, ${c.m} kg, ${rough?L.rough:L.hard}</div><table class="steps"><tr><th>Zeile</th><th>über 15 m</th><th>Rollstrecke</th></tr>${hs.flatMap(h=>T.temps[h].map((t,i)=>`<tr${h===c.h&&i===c.i?' class="tot hl"':''}><td>${f(h)} ft, ${deg(t)}</td><td>${v(h,i,col)} m</td><td>${v(h,i,col+1)} m</td></tr>`)).join('')}</table>`]);
    const zeile=(h,t)=>`${f(h)} ft, ${deg(t)}`, dif=(a,b)=>D.map(([l,k])=>ln(l,`${a[k]} − ${b[k]}`,sgn(a[k]-b[k])+' m')).join(''), g=(h,i,k)=>[v(h,i,k),v(h,i,k+1)];
    const s0=g(0,1,0), s1=g(c.h,1,0), s2=g(c.h,c.i,0), s3=g(c.h,c.i,col);
    S.push(['base','Grundstrecke',o.base,FHB(L.src),p(`Tabellenwert für ${c.m} kg, 0 ft, +15 °C, Windstille, ${L.hard}.`)+D.map(([l,k])=>ln(l,'Tabellenwert',s0[k]+' m')).join('')]);
    S.push(['alt','Höhenkorrektur',o.alt,FHB(L.src),fx(`Höhenkorrektur = S (${zeile(c.h,isaTb)}) − S (0 ft, +15 °C)`)+dif(s1,s0)+p(c.h?`${deg(isaTb)} ist die Standardtemperatur in ${f(c.h)} ft. So steckt in dieser Differenz nur die Höhe.`:'Tabellenhöhe 0 ft, also keine Höhenkorrektur.')]);
    S.push(['temp','Temperaturkorrektur',o.temp,FHB(L.src),fx(`Temperaturkorrektur = S (${zeile(c.h,c.t)}) − S (${zeile(c.h,isaTb)})`)+dif(s2,s1)+p(c.i===1?'Es gilt die Zeile mit Standardtemperatur, also keine Temperaturkorrektur.':`Gleiche Höhe, nur die Temperatur ändert sich.`)]);
    S.push(['grass',L.roughT,o.grass,FHB(L.src),rough?fx(`${L.roughT} = S (${L.rough}) − S (${L.hard})`)+dif(s3,s2)+p(`Beide Werte aus der Zeile ${zeile(c.h,c.t)}.`):p(L.none)]);
    S.push(['wind','Windkorrektur',o.wind,FHB(L.src),windTxt(A,wf,s3,o,true)]);
    if(sf>1) S.push(['surf','Sicherheitszuschlag',o.surf,OWN('eigene Vorgabe'),safety(sf,s3.map(x=>x*wf),o)]);
    S.push(['sum','Benötigte Strecke',o.total,'',total(o)]);
    return S;
  }

  const open={to:new Set(['row']),ld:new Set(['row'])}, last={};
  function draw(id,key,T,m,A,rough,wf,sf,o){
    const to=key==='to', L=to?{src:'5.2',hard:'Beton',rough:'Gras',roughT:'Graskorrektur',none:'Betonbahn, keine Korrektur.'}
      :{src:'5.5',hard:'mäßig gebremst',rough:'ohne Bremsen, Gras',roughT:'Korrektur ohne Bremsen (Gras)',none:'Mit mäßigem Bremsen gilt laut FHB derselbe Wert für Beton und Gras.'};
    const S=(o.cell?exam:normal)(T,m,A,rough,wf,sf,o,L), v=(x,k,s)=>s[0]==='base'||s[0]==='sum'?f(x[k]):sgn(x[k]);
    const h=`<div class="rwh"><span class="note">${o.cell?'Prüfungsmodus: nur Tabellenwerte':'Zwischen Tabellenwerten linear interpoliert'}</span><button type="button" class="link noprint" data-rw="${key}">Alle öffnen</button></div><div class="rwc"><span></span><span>Roll m</span><span>15 m</span></div>`
      +S.map(s=>`<details class="rw${s[0]==='sum'?' sum':''}" data-k="${s[0]}"><summary><span class="t">${s[1]}</span>${s[2]?`<span>${v(s[2],0,s)}</span><span>${v(s[2],1,s)}</span>`:'<span></span><span></span>'}</summary><div class="b">${s[3]?`<div class="q">Quelle ${s[3]}</div>`:''}${s[4]}</div></details>`).join('');
    if(last[key]===h) return; last[key]=h; const box=$(id); box.innerHTML=h;
    const lab=()=>{const all=[...box.querySelectorAll('details')].every(d=>d.open); box.querySelector('[data-rw]').textContent=all?'Alle schließen':'Alle öffnen'; return all};
    box.querySelectorAll('details').forEach(d=>{d.open=open[key].has(d.dataset.k); d.addEventListener('toggle',()=>{open[key][d.open?'add':'delete'](d.dataset.k); lab()})}); lab();
    box.querySelector('[data-rw]').onclick=()=>{const all=lab(); box.querySelectorAll('details').forEach(d=>{d.open=!all})};
  }
  return {draw};
})();

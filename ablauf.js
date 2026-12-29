/* Ablauf in Schritten. Rechnet nichts selbst, sondern zeigt die Ergebnisse aus index.html (RT, FUEL, WB, TLX) je Schritt an.
   Ein Schritt ist erledigt, wenn die Prüfsumme seiner Werte noch der beim Drücken von „Geprüft“ entspricht. */
(()=>{
const STEPS=[['route','Route'],['wx','Wetter & NOTAM'],['fuel','Kraftstoff'],['wb','Beladung'],['tl','Start & Landung']];
const PAGES=[...STEPS,['fin','Abschluss']];
const WX=['wdir','wspd','oat','qnh','metA','dwdir','dwspd','doat','dqnh','dmetA'];
const FIELDS={
  route:['rEtd','rAlt','rWsrc','rWdir','rWspd','rDw','rVar','rTas','rCouple','bSS','bFreqDep','bFreqDst'],
  wx:[...WX,'rEtd','bGafor','bWxUntil','bWxHead','bWx','bPib','bPibTs','bNoNotam','bNotam','bInfo'],
  fuel:['fr','ffl','ffr','fa','auxOn','pwr','taxi','climbAdd','apL','cont','resMin','dist','calt','hw','altDist'],
  wb:['pil','cop','rl','rr','bag','rho','burnFrom'],
  tl:[...WX,'rwy','avail','surfTO','elev','drwy','dlda','brk','delev','sf','rVar']};
/* Beim Umdrehen übernommene Hinflugwerte (ROUTE.ret.open), die mit dem jeweiligen Schritt als geprüft gelten */
const RETOPEN={route:['rWspd'],wx:['wspd','oat','qnh','dwspd','doat','dqnh'],tl:['rwy','avail','surfTO','drwy','dlda','brk']};
const RETNAME={rWspd:'Höhenwind',wspd:'Wind Start',oat:'Temperatur Start',qnh:'QNH Start',dwspd:'Wind Ziel',doat:'Temperatur Ziel',dqnh:'QNH Ziel',rwy:'Bahn Start',avail:'Startstrecke',surfTO:'Belag',drwy:'Bahn Ziel',dlda:'Landestrecke',brk:'Bremsen'};

const hash=t=>{let h=5381; for(let i=0;i<t.length;i++) h=(h*33^t.charCodeAt(i))>>>0; return t.length+'-'+h};
const set=(el,h)=>{el=typeof el==='string'?$(el):el; if(el._h!==h){el.innerHTML=h; el._h=h}}; // nur bei Änderung, sonst gehen Klicks verloren
const val=id=>{const e=$(id); return e.type==='checkbox'?e.checked:e.value};
const bads=m=>(m||[]).filter(x=>x[0]==='bad').map(x=>x[1]);
const plain=h=>{const d=document.createElement('div'); d.innerHTML=h; return d.textContent};

/* ---------- Prüfstand ---------- */
let done={}; try{done=JSON.parse(localStorage.getItem('efmd_done')||'{}')||{}}catch(e){}
const store=()=>localStorage.setItem('efmd_done',JSON.stringify(done));
window.flowReset=(nur,alt)=>{if(nur) nur.forEach(s=>delete done[s]); else{done={}; if(alt) try{done=JSON.parse(alt)||{}}catch(e){}} store()};
function sig(s){
  const N=navlog(), x=[];
  if(s==='route') x.push(ROUTE&&[ROUTE.wps,ROUTE.plog,ROUTE.ret&&ROUTE.ret.alt],BR.rem);
  if(s==='wx') x.push(N&&[N.dep,N.dst]);
  if(s==='wx'||s==='tl'){const t=['tafA','dtafA'].map(val); if(t.some(Boolean)) x.push(t)} // nur mit TAF, damit alte Haken gültig bleiben
  if(s==='fuel') x.push(FUEL.minReq);
  if(s==='wb') x.push(f(WB.tom,1),f(WB.lm,1),f(WB.tcg,3),f(WB.lcg,3));
  if(s==='tl') x.push(f(WB.tom,1),f(WB.lm,1),adData(N).map(a=>[a.key,BR.ad[a.key]]),BR.day);
  if(s==='tl') x.push('Spalte',$('mTO').value,$('mLD').value);
  if(!istEF()) x.push(AC.id,AC.stand,s==='wb'||s==='fuel'||s==='tl'?[val('bag2'),val('acVar')]:0); // D-EFMD ohne Zusatz, damit alte Haken gültig bleiben
  return hash(JSON.stringify([FIELDS[s].map(val),x]));
}
const metMissing=()=>[['','Abflug'],['d','Ziel']].filter(([p])=>!$(p+'metA').value&&WX.slice(0,4).every(i=>$(p+i).value===DEFAULTS[p+i])).map(x=>x[1]);
/* bad: Warnung, miss: Angabe fehlt (beide stehen dem Haken im Weg), hint: nur Hinweis, sum: Kurzfassung für den Abschluss, ok: Zeile neben „Geprüft“ */
function state(s){
  const N=navlog(), S={bad:[],miss:[],hint:[],sum:'',ok:''};
  if(s==='route'){
    if(!ROUTE) S.miss.push('Noch keine Route geladen');
    else{
      if(RT.etd==null) {const [d,t]=etdParts(); S.miss.push(d?'Abflugzeit fehlt':t?'Abflugdatum fehlt':'Abflugdatum und Abflugzeit fehlen')};
      S.bad.push(...[...$('impMsgs').querySelectorAll('.msg.bad')].map(e=>e.textContent));
      if(ROUTE.ret&&ROUTE.ret.abgeleitet&&!(ROUTE.ret.alt.icao||'').trim()) S.hint.push('Ausweichplatz fehlt');
      S.hint.push(...[...$('impMsgs').querySelectorAll('.msg.warn')].map(e=>e.textContent).slice(0,1));
      S.sum=[`${f(RT.tot)} NM`,`${hm2(RT.tMin)} h`,RT.eta!=null&&`Ankunft ${hhmm(RT.eta)} Z`].filter(Boolean).join(' · ');
      S.ok=RT.dayMsg?'Ankunft vor Sonnenuntergang':'Sonnenuntergang nicht bekannt';
    }
  }
  if(s==='wx'){
    const mm=metMissing(), notam=$('bPib').value.trim()||rawLines('bNotam').some(Boolean), ms=['','d'].map(metarApplied).filter(Boolean).map(m=>m.icao);
    if(mm.length) S.hint.push(`METAR fehlt (${mm.join(', ')})`);
    if(!$('bGafor').checked) S.hint.push('GAFOR nicht eingeholt'); if(!notam) S.hint.push('NOTAM-Angaben fehlen');
    if($('metOut').querySelector('.msg.warn')||$('dmetOut').querySelector('.msg.warn')) S.hint.push('Hinweis bei METAR/TAF beachten');
    const tf=['','d'].map(tafApplied).filter(m=>m&&!m.cnl).map(m=>m.icao);
    S.sum=[ms.length?'METAR '+[...new Set(ms)].join(', '):mm.length===2?'kein METAR':'Werte von Hand',tf.length&&'TAF '+[...new Set(tf)].join(', '),$('bGafor').checked?'GAFOR'+(hhmmOf($('bWxUntil').value)?` bis ${hhmmOf($('bWxUntil').value)} Z`:''):'GAFOR offen',!notam?'NOTAM offen':$('bNoNotam').checked?'keine relevanten NOTAMs':'NOTAM eingetragen'].filter(Boolean).join(' · ');
    S.ok='METAR, GAFOR und NOTAM eingetragen';
  }
  if(s==='fuel'){S.bad=bads(FUEL.msgs); S.bad.push(...bads(WB.msgs).filter(t=>/tank|Tanks|Verbrauch/i.test(t)));
    S.hint=(FUEL.msgs||[]).filter(m=>m[0]==='warn').map(m=>m[1]); S.sum=`${f(FUEL.onboard,1)} L an Bord · ${f(FUEL.minReq,1)} L nötig`; S.ok=`Kraftstoff reicht, ${f(FUEL.extra,1)} L mehr als nötig`}
  if(s==='wb'){S.bad=bads(WB.msgs).filter(t=>!/tank|Tanks|Verbrauch/i.test(t)); S.hint=(WB.msgs||[]).filter(m=>m[0]==='warn').map(m=>m[1]);
    S.sum=`${f(WB.tom,1)} kg beim Start · Schwerpunkt ${isFinite(WB.tcg)?`${cgv(WB.tcg)} ${cgu()}`:'keine Daten'}`; S.ok='Masse und Schwerpunkt im Bereich'}
  if(s==='tl'){S.bad=bads(TLX.msgs); [['elev','Abflug'],['delev','Ziel']].forEach(([i,n])=>{if(!$(i).value.trim()) S.miss.push(`Platzhöhe ${n} fehlt`)}); S.hint=(TLX.msgs||[]).filter(m=>m[0]==='warn').map(m=>m[1]);
    S.sum=`Start ${TLX.to.kd?'keine Daten':f(TLX.to.exact[1])} von ${f(num('avail'))} m · Landung ${TLX.ld.kd?'keine Daten':f(TLX.ld.exact[1])} von ${f(num('dlda'))} m`; S.ok='Beide Bahnen lang genug'}
  const o=ROUTE&&ROUTE.ret?ROUTE.ret.open.filter(i=>(RETOPEN[s]||[]).includes(i)):[]; if(o.length) S.hint.unshift(`Noch vom Hinflug: ${o.map(i=>RETNAME[i]).join(', ')}`);
  S.bad=S.bad.map(plain); const stop=S.bad.length>0; S.bad.push(...S.miss); S.hint=S.hint.map(plain);
  S.done=!S.bad.length&&done[s]===sig(s); S.cls=S.done?'ok':stop?'bad':'';
  return S;
}
const page=()=>{const e=document.querySelector('section.page.on'); return e?e.id.slice(2):''};
const mark=(S,i)=>`<span class="no ${S.cls}">${S.cls==='ok'?'✓':S.cls==='bad'?'!':i+1}</span>`;

/* ---------- Anzeige ---------- */
let metOpen={'':false,d:false}, last='route', busy=false;
function quiet(id){ // Bestätigungen und Infos zusammengeklappt ans Seitenende, Warnungen bleiben oben stehen
  const box=$(id); if(box.querySelector('[data-q]')) return; // seit der letzten Berechnung schon sortiert
  const sec=box.closest('section'); let end=sec.querySelector('.rest'); if(!end){end=document.createElement('div'); end.className='rest'; sec.append(end)}
  const l=[...box.children].filter(e=>e.matches('.msg.ok,.msg.info')); end.textContent='';
  if(l.length){const d=document.createElement('details'); d.className='more'; d.open=!!box._open; d.innerHTML=`<summary>${l.length===1?'1 Hinweis':l.length+' Hinweise'}</summary>`; d.append(...l); d.addEventListener('toggle',()=>{box._open=d.open}); end.append(d)}
  box.hidden=!box.children.length; box.insertAdjacentHTML('beforeend','<i data-q hidden></i>');
}
/* Beladung aus dem SkyDemon-Flugplan: nur anbieten, solange sie von den Eingaben abweicht */
const LOAD=[['pil','Pilot','kg'],['cop','vorn rechts','kg'],['rl','hinten links','kg'],['rr','hinten rechts','kg'],['bag','Gepäck','kg'],['fr','Haupttank','L'],['ffl','vorne links','L'],['ffr','vorne rechts','L'],['fa','Zusatztank','L']];
const loadItems=()=>{const l=ROUTE&&ROUTE.load; return l?LOAD.filter(([i])=>l[i]!=null&&(i!=='fa'||$('auxOn').checked)):[]};
function drawLoad(){const it=loadItems(), l=ROUTE&&ROUTE.load; $('loadRow').hidden=!it.some(([i])=>num(i)!==l[i]);
  $('loadRow').style.display=$('loadRow').hidden?'none':'';
  set('loadInfo',it.filter(([i])=>l[i]>0).map(([i,n,u])=>`${n} ${f(l[i],l[i]%1?1:0)} ${u}`).join(' · '))}
$('loadBtn').onclick=()=>{loadItems().forEach(([i])=>{$(i).value=ROUTE.load[i]}); all()};
const r=(l,s,v,c='')=>`<div class="row"><div class="lab">${l}${s?`<small>${s}</small>`:''}</div>${v?`<span class="${c||'val'}">${v}</span>`:''}</div>`;
const big=(l,v,u,sm)=>`<div><div class="note">${l}</div><div class="big"${sm?' style="font-size:27px"':''}>${v}<small> ${u}</small></div></div>`;
window.drawFlow=()=>{
  if(busy||!WB.tom||!TLX.to) return; busy=true;
  try{
  const N=navlog(), p=page(), etd=parseEtd($('rEtd').value), ST=STEPS.map(s=>state(s[0])), nOpen=ST.filter(s=>!s.done).length, coupled=!!ROUTE&&$('rCouple').checked;
  if(PAGES.some(x=>x[0]===p)) last=p;
  const ap=s=>icaoOf(s)||shortAp(s);
  const home=p==='home'; $('homeBtn').toggleAttribute('aria-current',home);
  set('hdRoute',home?'Flugplanung':N?`${esc(ap(N.dep))} → ${esc(ap(N.dst))}`:'Neuer Flug');
  set('hdSub',home?AC.typ:etd!=null?`${new Date(etd).toISOString().slice(0,10).split('-').reverse().join('.')} · ${hhmm(etd)} Z`:'');
  // Startseite: angefangene Planung beim ersten offenen Schritt fortsetzen
  const nx=PAGES[ST.findIndex(s=>!s.done)]||PAGES[5], run=!!N||!!openPlan()||unsaved(), nP=plans().length;
  $('homeNow').className=run?'run':'';
  set('homeNow',run?`<div class="lab"><b>${N?`${esc(ap(N.dep))} → ${esc(ap(N.dst))}`:'Angefangene Planung'}</b><small>${[etd!=null&&`${new Date(etd).toISOString().slice(0,10).split('-').reverse().join('.')}, ${hhmm(etd)} Z`,nOpen?`${5-nOpen} von 5 Schritten geprüft`:'alle Schritte geprüft'].filter(Boolean).join(' · ')}</small></div><button class="btn sec" type="button" data-new>Neuer Flug</button><button class="btn" type="button" data-go="${nx[0]}">Weiter mit ${esc(nx[1])}</button>`
    :`<button class="btn" type="button" data-go="route">Flug planen</button>${nP?'<button class="btn sec" type="button" data-go="plans">Gespeicherten Plan öffnen</button>':''}`);
  set('homePlans',nP?`${nP} gespeichert ›`:'›');
  // Schrittleiste
  const i=PAGES.findIndex(x=>x[0]===p);
  $('nav').hidden=i<0;
  set('nav',PAGES.map((x,k)=>{const S=k<5?ST[k]:{cls:''}; return `<button type="button" data-go="${x[0]}" class="${S.cls}${k===i?' on':''}"${k===i?' aria-current="step"':''} aria-label="Schritt ${k+1}: ${esc(x[1])}${S.cls==='ok'?', geprüft':S.cls==='bad'?', Warnung':''}">${k===i&&S.cls!=='bad'?`<span class="no">${k+1}</span>`:mark(S,k)}${esc(x[1])}</button>`}).join('')+`<span class="t">Schritt ${i+1} von 6</span>`);
  // 1 Route
  $('p-route').classList.toggle('has',!!ROUTE);
  if(ROUTE) set('impInfo',`${esc(ROUTE.name||'Route')}<small>${ROUTE.ret&&ROUTE.ret.abgeleitet?'aus dem Hinflug abgeleitet':[ROUTE.wps&&(ROUTE.src||'GPX'),ROUTE.plog&&'PLOG'].filter(Boolean).join(' und ')+' geladen'}</small>`);
  drawLoad();
  $('rWindRow').hidden=$('rWsrc').value!=='man'; drawDwd(); $('rWindRow').style.display=$('rWindRow').hidden?'none':'';
  set('sumFreq',N?[N.dep,N.dst].map(a=>{const m=plogFreq(icaoOf(a)).match(/[\d.,]+$/); return m?`${icaoOf(a)} ${m[0]}`:''}).filter(Boolean).join(' · '):'');
  set('sumPlog',ROUTE&&ROUTE.plog&&!ROUTE.plog.abgeleitet?'':'kein eigener PLOG');
  quiet('impMsgs');
  // Rückflug: angelegt wird er am Ende, danach steht er beim Schritt Route
  const slot=$(ROUTE&&ROUTE.ret?'retRoute':'retFin'); if($('retBox').parentNode!==slot) slot.append($('retBox'));
  // 2 Wetter
  ['','d'].forEach(k=>{const t=$(k+'met'), ma=!!metarApplied(k), ta=!!tafApplied(k), hide=(ma||ta)&&!metOpen[k]&&!t.value.trim(); t.hidden=hide; $(k+'metHead').hidden=!hide; $(k+'metHead').textContent=ma&&ta?'Neu einfügen':ma?'TAF einfügen':'METAR einfügen';
    set(k+'wxName',N?esc(ap(k?N.dst:N.dep)):'')});
  const cnt=(id,n)=>{const c=rawLines(id).slice(0,n).filter(Boolean).length; return c?`${c} von ${n} Zeilen`:'leer'};
  set('sumWx',cnt('bWx',6)); set('sumNotam',cnt('bNotam',$('bPib').value.trim()?5:6)); set('sumInfo',cnt('bInfo',4));
  set('wxMsgs',[...$('briefMsgs').querySelectorAll('.msg')].filter(e=>/NOTAM|PIB|Zeile|Gültig bis|PLOG gebraucht/.test(e.textContent)&&!e.matches('.ok')).map(e=>e.outerHTML).join(''));
  // 3 Kraftstoff
  const U=FUEL, L=v=>f(v,1)+' L';
  set('fuelTop',big('An Bord',f(U.onboard,U.onboard%1?1:0),'L')+big('Mindestens nötig',f(U.minReq,1),'L',1)+big('Höchstflugdauer',hm2(U.endur*60),'h',1));
  set('fuelLine',!isFinite(U.extra)?'<span class="t-bad">Bedarf: keine Daten</span>':U.extra>=0?`<span class="t-ok">Reicht, ${L(U.extra)} über dem Minimum</span>`:`<span class="t-bad">Es fehlen ${L(-U.extra)}</span>`);
  $('fuelBar').style.background=U.extra>=0?'var(--green)':'var(--red)';
  set('needList',r(`Strecke ${isFinite(U.tMin)?hm2(U.tMin)+' h':''}`,'',L(U.trip))+r('Rollen, Steigflug, An- und Abflug','',L(U.taxi+U.clb+U.ap))+r(`Unvorhergesehenes ${f(num('cont'))} %`,'',L(U.cont))+(U.altF>0?r(`Ausweichplatz ${f(num('altDist'))} NM`,'',L(U.altF)):'')+r(`Endreserve ${f(num('resMin'))} min`,'',L(U.res))+r('<b>Mindestens nötig</b>','',`<b>${L(U.minReq)}</b>`,'x'));
  set('tasNote',`TAS ${f(kt(crz(num('calt')).tas))} kt in ${f(num('calt'))} ft`);
  set('sumDist',`${f(num('dist'))} NM${coupled?' aus Schritt 1':''}`); set('sumBurn',L(num('burn'))); set('sumAdd',`${f(U.taxi,U.taxi%1?1:0)} + ${f(U.clb,U.clb%1?1:0)} + ${f(U.ap,U.ap%1?1:0)} L`); quiet('fuelMsgs');
  // 4 Beladung
  set('wbFuel',f(WB.totL*WB.rho,1)); set('wbFuelNote',`${f(WB.totL,WB.totL%1?1:0)} L aus Schritt 3`);
  const inN=(m,c)=>c>=fwdN(m)-1e-9&&c<=AC.aftLim+1e-9, MT=f(AC.mtom,AC.mtom%1?1:0).replace('.',''), ML=f(AC.mlm,AC.mlm%1?1:0).replace('.',''), sp=(m,c)=>[`erlaubt ${cgv(fwdN(m))} bis ${cgv(AC.aftLim)} ${cgu()}`,isFinite(c)?`${cgv(c)} ${cgu()}`:'keine Daten',inN(m,c)], res=(l,s,v,ok)=>r(l,s,`<b>${v}</b>`,ok?'t-ok':'t-bad');
  set('wbRes',res('Startmasse','höchstens '+MT+' kg',f(WB.tom,1)+' kg',WB.tom<=AC.mtom)+res('Landemasse','höchstens '+ML+' kg',f(WB.lm,1)+' kg',WB.lm<=AC.mlm)
    +res('Schwerpunkt Start',...sp(WB.tom,WB.tcg))+res('Schwerpunkt Landung',...sp(WB.lm,WB.lcg))); quiet('wbMsgs');
  // 5 Start & Landung
  const ad=adData(N); $('depName').textContent=N?'in '+ap(N.dep):''; $('dstName').textContent=N?'in '+ap(N.dst):'';
  ['','d'].forEach((k,n)=>{const A=k?TLX.Z:TLX.D, rw=String(ad[n].v.rwy||'').match(/\b\d{3}\b/g)||[];
    set(k+'rwyChips',window.dfsChips&&dfsChips(k)||rw.map(x=>`<button type="button" data-rwy="${k}rwy" data-v="${+x}" class="${+x===num(k+'rwy')?'on':''}">${x}°</button>`).join(''));
    set(k?'wxDst':'wxDep',`${f(num(k+'oat'))} °C · ${f(num(k+'qnh')).replace('.','')} hPa`);
    set(k?'wxDstS':'wxDepS',`${A.hw>=-.5?'Gegenwind':'Rückenwind'} ${f(Math.abs(A.hw))} kt · Seitenwind ${f(Math.abs(A.xw))} kt`)});
  if(window.dfsDraw) dfsDraw();
  set('sumAd',ad.filter(a=>a.name).map(a=>ap(a.name)).join(', ')); quiet('tlMsgs');
  // Abschluss
  const warn=ST.some(s=>s.cls==='bad');
  set('finMsgs',warn?`<div class="msg bad"><div>Warnungen in: ${STEPS.filter((x,k)=>ST[k].cls==='bad').map(x=>esc(x[1])).join(', ')}</div></div>`:nOpen?`<div class="msg warn"><div>Noch nicht geprüft: ${STEPS.filter((x,k)=>!ST[k].done).map(x=>esc(x[1])).join(', ')}</div></div>`:'<div class="msg ok"><div>Alle fünf Schritte geprüft. Masse, Kraftstoff und Bahnlängen sind im Rahmen.</div></div>');
  set('finList',STEPS.map((x,k)=>{const S=ST[k], t=S.bad.length?`<span class="${S.cls==='bad'?'t-bad':''}">${esc(S.bad[0])}</span>`:S.done?esc(S.sum):`${esc(S.sum)} · <span class="t-warn">nicht geprüft</span>`;
    return `<button type="button" class="row" data-go="${x[0]}">${mark(S,k)}<span class="lab"><b>${esc(x[1])}</b><small>${t}</small></span><span class="val" style="font-size:21px">›</span></button>`}).join(''));
  set('pdfNote',nOpen?`${nOpen===1?'1 Schritt':nOpen+' Schritte'} noch nicht geprüft`:'LBA-Formular mit Schwerpunkt und Nachweis');
  const o=openPlan(), saved=o&&o.same&&!o.dirty; set('saveNote',saved?`<span class="t-ok">Gespeichert als „${esc(planShort(o.p))}“</span>`:o&&!o.same?'neuer Flug, der geöffnete Plan bleibt erhalten':o?`Änderungen an „${esc(planShort(o.p))}“`:'noch nicht gespeichert'); $('finSave').disabled=saved; $('finSave').style.opacity=saved?.45:'';
  // Fußzeile
  const F=$('foot'), k=STEPS.findIndex(x=>x[0]===p), B=$('stepBack'), X=$('stepNext'), M=$('stepMsg'); F.hidden=p==='fin'||home;
  if(k>=0){const S=ST[k]; B.textContent=k?'Zurück':'Pläne'; B.dataset.go=k?STEPS[k-1][0]:'plans';
    X.hidden=false; X.textContent=S.bad.length?'Weiter':'Geprüft, weiter';
    const t=S.bad[0]||S.hint[0]||S.ok; M.textContent=t.length>90?t.slice(0,88).replace(/\s+\S*$/,'')+' …':t; M.className='m '+(S.bad.length?(S.cls==='bad'?'t-bad':'t-warn'):S.hint.length?'t-warn':'t-ok')}
  else {B.textContent='‹ Zurück zum Flug'; B.dataset.go=last; X.hidden=true; M.textContent=''}
  }finally{busy=false}
};

/* ---------- Bedienung ---------- */
const look=on=>{$('lookMenu').hidden=!on; $('lookBtn').setAttribute('aria-expanded',on)};
$('lookBtn').onclick=e=>{e.stopPropagation(); look($('lookMenu').hidden)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('lookMenu').hidden){look(false); $('lookBtn').focus()}});
document.addEventListener('click',e=>{
  look(false); const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.go) go(b.dataset.go);
  if(b.dataset.new!=null) $('newFlight').click();
  if(b.dataset.rwy){const x=$(b.dataset.rwy); x.value=b.dataset.v; x.dispatchEvent(new Event('input',{bubbles:true}))}
  if(b.dataset.met!=null){metOpen[b.dataset.met]=true; drawFlow(); $(b.dataset.met+'met').focus()}
  if(b.dataset.metar){metOpen={'':false,d:false}; drawFlow()}
  if(b.dataset.act==='open'&&!PLMSG.some(m=>m[0]==='bad')&&cur()&&cur().id===b.dataset.id) go('route');
});
$('stepNext').onclick=()=>{const k=STEPS.findIndex(x=>x[0]===page()); if(k<0) return; const s=STEPS[k][0];
  if(!state(s).bad.length){ if(ROUTE&&ROUTE.ret&&RETOPEN[s]){retDone(RETOPEN[s]); all()} done[s]=sig(s); store() }
  go(PAGES[k+1][0])};
$('swapFiles').onclick=()=>$('files').click();
$('legAll').onclick=()=>{$('legAll').textContent=$('legTab').classList.toggle('full')?'Weniger Spalten':'Alle Spalten'};
$('finSave').onclick=()=>{savePlan(false); if(PLMSG.some(m=>m[0]==='bad')) go('plans')};
/* Neuer Flug: alles leeren außer Flugzeug, Flugzeugwerten und Zuschlägen (KEEP in index.html) */
window.newFlight=()=>{setCols(); IDS.forEach(i=>{if(KEEP.includes(i)) return; const e=$(i); if(e.type==='checkbox') e.checked=DEFAULTS[i]; else e.value=DEFAULTS[i]});
  ROUTE=null; IMPLOG=[]; BRMSG=[]; PLMSG=[]; BR={rem:{},day:{},ad:BR.ad}; localStorage.removeItem('efmd_route'); setCur(null); flowReset(); all()};
$('newFlight').onclick=()=>{if(unsaved()&&!confirm('Die aktuelle Planung hat ungespeicherte Änderungen. Trotzdem einen neuen Flug beginnen?')) return; newFlight(); go('route')};

all();
// Startseite bei jedem neuen Besuch; beim Neuladen (auch wenn iOS den Tab verworfen hat) bleibt die Seite stehen
const t=localStorage.getItem('efmd_tab'); if(PAGES.some(x=>x[0]===t)) last=t;
let fresh=true; try{fresh=!sessionStorage.getItem('efmd_open'); sessionStorage.setItem('efmd_open','1')}catch(e){}
go(!fresh&&t&&$('p-'+t)?t:'home');
})();

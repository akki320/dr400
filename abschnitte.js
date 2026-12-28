/* Route bearbeiten: Punkte der Platzrunde kennzeichnen, Punkte entfernen, ersetzen oder einfügen.
   w.pr am Wegpunkt (ohne Route: an der PLOG-Teilstrecke): true/false = von Hand gesetzt, sonst Automatik in legGroups().
   ROUTE.orig = geladener Stand vor der ersten Änderung, ROUTE.fremd = PLOG gehört nicht mehr Punkt für Punkt zur Route. */
(()=>{
let open=false, form=null, err='', hist=[], html='';
const save=()=>localStorage.setItem('efmd_route',JSON.stringify(ROUTE)), clone=o=>JSON.parse(JSON.stringify(o));
const commit=before=>{if(before) hist.push(before); hist.after=JSON.stringify(ROUTE); save(); all()}; // merkt den Stand vor dem Schritt; after erkennt fremde Änderungen
const samePlace=(a,b)=>gcLeg(a,b).dist<.1;
const wpName=w=>[w.icao,shortAp(w.name)].filter(Boolean).join(' ');

/* Kennzeichen „Platzrunde“ auf dieselben Punkte einer anderen Wegpunktliste übertragen */
window.copyPr=(from,to)=>(to||[]).map(w=>{const s=(from||[]).find(k=>k.pr!=null&&samePlace(k,w)); return s&&w.pr==null?{...w,pr:s.pr}:w});
/* Zurück auf den geladenen Stand; true, wenn es etwas zurückzunehmen gab */
const anyOv=()=>[...(ROUTE.wps||[]),...(ROUTE.plog&&ROUTE.plog.legs||[])].some(w=>w.ov);
const noOv=l=>(l||[]).forEach(w=>{delete w.ov});
const clearOv=()=>{noOv(ROUTE.wps); if(ROUTE.plog) noOv(ROUTE.plog.legs); if(ROUTE.orig) noOv(ROUTE.orig.wps)};
window.legEditOpen=()=>open;
window.routeOrig=()=>{
  if(!ROUTE||!ROUTE.orig&&!anyOv()) return false;
  clearOv(); if(!ROUTE.orig){save(); return true}
  const {orig,fremd,...r}=ROUTE; ROUTE={...r,...clone(orig),wps:copyPr(r.wps,orig.wps)}; if(orig.di==null) delete ROUTE.di;
  save(); return true;
};

/* Neue Wegpunktliste übernehmen. Unveränderte Teilstrecken behalten ihre PLOG-Werte. Neue bekommen Kurs und Strecke
   aus der Lage der Punkte, Wind, TAS und Höhe vom ersetzten Abschnitt; ihre MSA ist unbekannt und bleibt leer. */
function change(nw){
  const W=ROUTE.wps, P=ROUTE.plog, z=W[destIdx()], al=routeAlign(), vr=num('rVar'), before=JSON.stringify(ROUTE);
  const R={...ROUTE,orig:ROUTE.orig||clone({wps:W,di:ROUTE.di,plog:P}),di:nw.indexOf(z)}, out=[...nw];
  const fresh=i=>{const a=W.indexOf(nw[i-1]); return a<0||W[a+1]!==nw[i]};
  for(let i=1;i<nw.length;i++) if(fresh(i)){const {msa,ov,...w}=nw[i]; out[i]={...w,neu:true}}
  if(P&&al){
    const old=P.legs, dur=k=>{const c=old[k].cumMin, p=k?old[k-1].cumMin:0; return c!=null&&p!=null?c-p:old[k].min}, legs=[]; let same=true;
    for(let i=1;i<nw.length;i++){
      const a=W.indexOf(nw[i-1]), b=W.indexOf(nw[i]); let l;
      if(!fresh(i)){ if(!old[a]) break; l={...old[a],min:dur(a)} } // Ausweichstrecke fehlt im PLOG
      else { const t=old[b-1]||old[a], g=gcLeg(nw[i-1],nw[i]), w=windTri(g.tc,t.tas,t.wd,t.ws), c=!P.abgeleitet&&!!t.tas; same=false;
        l={...t,to:b>0?t.to:wpName(nw[i]),msa:'',tt:Math.round(g.tc)%360,tm:null,dist:Math.round(g.dist*10)/10,cum:null,
          mh:c?Math.round(norm360(g.tc+w.wca-vr))%360:null,gs:c?Math.round(w.gs):null,min:c?Math.max(1,Math.round(g.dist/w.gs*60)):null} }
      const p=legs[legs.length-1], add=(x,y)=>x==null||y==null?null:Math.round((x+y)*10)/10;
      l.cumMin=add(p?p.cumMin:0,l.min); if(!same) l.cum=P.abgeleitet?null:add(p?p.cum:0,l.dist); legs.push(l);
    }
    const last=legs[R.di-1]; R.plog={...P,legs,mainLegs:R.di};
    if(!P.abgeleitet){R.plog.totDist=Math.round(legs.slice(0,R.di).reduce((s,l)=>s+l.dist,0)); R.plog.totMin=last.cumMin}
  } else if(P) R.fremd=true;
  R.wps=out; ROUTE=R; form=null; err=''; commit(before);
}

/* Ortsangabe: Flugplatzkennung oder Koordinaten. Ergebnis: Punkt oder null */
function place(s){
  s=String(s||'').trim().toUpperCase().replace(/[′’´]/g,"'").replace(/[″“”]/g,'"').replace(/\bO(?=\s*\d)|(?<=\d['"°]?\s*)O\b/g,'E');
  if(/^[A-Z]{4}$/.test(s)){const a=(ROUTE.wps.find(w=>w.icao===s))||retAirports()[s]; return a?{lat:a.lat,lon:a.lon,icao:s,name:a.name||''}:null}
  let m=s.match(/^(-?\d{1,2}[.,]\d+)°?\s*[,;\s]\s*(-?\d{1,3}[.,]\d+)°?$/), lat, lon;
  if(m){lat=+m[1].replace(',','.'); lon=+m[2].replace(',','.')}
  else {
    m=s.match(/^([NS])([^NSEW]+)([EW])([^NSEW]+)$/); if(m) m=[0,m[1],m[2],m[3],m[4]];
    else {m=s.match(/^([^NSEW]+)([NS])([^NSEW]+)([EW])$/); if(m) m=[0,m[2],m[1],m[4],m[3]]}
    if(!m) return null;
    const deg=(t,n)=>{ t=t.trim().replace(/[,;]\s*$/,'').replace(/(\d),(\d)/g,'$1.$2'); const c=t.match(new RegExp(`^(\\d{${n}})(\\d{2})(\\d{2}(?:\\.\\d+)?)?$`)), q=c?c.slice(1).filter(Boolean):t.match(/\d+(?:\.\d+)?/g);
      if(!q||q.length>3||/[^\d.\s°'"]/.test(t)||q.slice(1).some(x=>+x>=60)) return NaN; return q.reduce((a,x,i)=>a+x/60**i,0)};
    lat=deg(m[2],2)*(m[1]==='S'?-1:1); lon=deg(m[4],3)*(m[3]==='W'?-1:1);
  }
  return isFinite(lat)&&isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon,icao:'',name:''}:null;
}

window.drawLegEdit=()=>{
  const box=$('legEdit'), bt=$('legEditBtn'); bt.textContent=open?'Fertig':'Bearbeiten'; bt.setAttribute('aria-expanded',open);
  if(!open||!ROUTE||!RT.rows||!RT.rows.length){html='';box.innerHTML='';return}
  if(hist.length&&hist.after!==JSON.stringify(ROUTE)) hist=[]; // anderer Plan oder neuer Import
  const main=RT.rows.filter(r=>!r.alt), n=main.length, {a,z}=legGroups(main), W=ROUTE.wps;
  const ico=(t,act,i,name,cls='')=>`<button class="btn sec ${cls}" type="button" data-le="${act}" data-i="${i}" aria-label="${esc(name)}: ${t}">${t}</button>`;
  const frm=()=>`<div class="lform"><input type="text" id="leWo" class="w" aria-label="Ort des Punkts" placeholder="ICAO oder Koordinaten, z. B. N510012 E0070012" autocapitalize="characters" autocomplete="off" spellcheck="false"><input type="text" id="leName" class="w" aria-label="Name des Punkts" placeholder="Name (freiwillig)" autocomplete="off"><button class="btn" type="button" data-le="ok">${form.ins?'Einfügen':'Ersetzen'}</button><button class="btn sec" type="button" data-le="no">Abbrechen</button>${err?`<div class="t-bad">${esc(err)}</div>`:''}</div>`;
  let h=`<div class="list lst"><div class="row"><div class="lab"><b>${esc(W?wpName(W[0]):'Start')||'Start'}</b><small>Start</small></div>${W?ico('Punkt danach','ins',0,'Start'):''}</div>`;
  if(form&&form.ins&&form.i===0) h+=frm();
  main.forEach((r,k)=>{const i=k+1, end=k===n-1, name=legName(r)||wpName(r.to)||`Wegpunkt ${i}`, hid=!end&&(k<a||k>=z), can=!end&&(k<=a||k>=z-1);
    h+=`<div class="row${hid?' hid':''}"><div class="lab">${end?`<b>${esc(wpName(r.to)||name)}</b>`:esc(name)}<small>${end?'Ziel · ':''}${f(r.dist,1)} NM · ${f(r.min)} min${hid?' · nicht im Navlog':''}</small></div>`
      +(can?`<label class="lpr">Platzrunde<span class="sw"><input type="checkbox" data-pr="${k}"${hid?' checked':''} aria-label="${esc(name)} gehört zur Platzrunde"><span></span></span></label>`:'')
      +(W&&!end?`<span class="lbt">${ico('Ersetzen','rep',i,name)}${ico('Entfernen','del',i,name)}${ico('Punkt danach','ins',i,name)}</span>`:'')+'</div>';
    if(form&&form.i===i) h+=frm()});
  h+=`</div><p class="note">„Platzrunde“ nimmt den Punkt aus dem Navlog; seine Strecke und Zeit zählen beim nächsten Punkt mit. „Entfernen“ nimmt ihn ganz aus der Route.${W?'':' Zum Entfernen und Ersetzen bitte zusätzlich den Flugplan oder die GPX-Datei laden.'}</p>`;
  if(hist.length||ROUTE.orig||anyOv()) h+=`<div class="lend">${hist.length?'<button class="btn sec" type="button" data-le="undo">Letzten Schritt zurücknehmen</button>':''}${anyOv()?'<button class="btn sec" type="button" data-le="vals">Alle Werte zurücksetzen</button>':''}${ROUTE.orig?'<button class="btn sec" type="button" data-le="orig">Geladene Route wiederherstellen</button>':''}</div>`;
  if(h!==html||!box.innerHTML){html=h; box.innerHTML=h}
};

$('legEditBtn').onclick=()=>{open=!open; form=null; err=''; $('legErr').textContent=''; all()};

/* ---------- Werte in der Tabelle ---------- */
const target=r=>ROUTE.wps?r.to:r.pl; // hier liegen die Handwerte eines Teilstücks (ov)
const put=(r,o)=>{const w=target(r), ov={...w.ov,...o}; Object.keys(ov).forEach(k=>{if(ov[k]==null) delete ov[k]}); if(Object.keys(ov).length) w.ov=ov; else delete w.ov};
const LIM={lvl:[0,20000],msa:[0,20000],tas:[30,300],tc:[0,360],wca:[-90,90],mh:[0,360],gs:[10,400],dist:[.1,999],min:[1,999],l:[0,400]};
/* Eingabe übernehmen; Ergebnis: Fehlertext oder '' */
function setCell(k,g,txt){
  const {q,p}=RT.cells[g], s=String(txt).trim().replace('−','-');
  if(!s){ if(k==='wind') put(q,{wd:null,ws:null}); else if(k==='eta') p.forEach(x=>put(x.r,{min:null})); else (['dist','min','l'].includes(k)?p.map(x=>x.r):[q]).forEach(r=>put(r,{[k]:null})); return '' }
  if(k==='wind'){const m=s.match(/^(\d{1,3})\s*[\/\- ]\s*(\d{1,3})$/); if(!m||+m[1]>360||+m[2]>=q.tas) return 'Wind bitte als Richtung/Stärke eintragen, z. B. 290/15.'; put(q,{wd:+m[1],ws:+m[2]}); return ''}
  const other=x=>p.reduce((a,y)=>a+(y.r===q?0:y.r[x]),0); let v;
  if(k==='eta'){const t=hhmmOf(s); if(!t) return 'ETA bitte als HH:MM in UTC eintragen.';
    const [h,m]=t.split(':').map(Number), at=p[p.length-1].r.eta, start=at-p.reduce((a,x)=>a+x.r.min,0)*6e4, d=new Date(start); v=Math.round((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),h,m)-start)/6e4); if(v<-720) v+=1440; k='min'; if(v<1) return `Die ETA liegt nicht nach dem Beginn des Abschnitts (${hhmm(start)} Z).`}
  else v=/^(lvl|msa)$/.test(k)?lvlFt(s):/^[+-]?\d+([.,]\d+)?°?$/.test(s)?parseFloat(s.replace(',','.')):NaN;
  const [a,b]=LIM[k]; if(!isFinite(v)||v<a||v>b) return `${LEGCOL[k]}: Bitte einen Wert von ${f(a,k==='dist'?1:0)} bis ${f(b)} eintragen.`;
  if(k==='tc'||k==='mh') v%=360; if(k!=='dist'&&k!=='l') v=Math.round(v);
  if(['dist','min','l'].includes(k)){ const o=other(k); if(v-o<=0&&(o>0||k!=='l')) return `${LEGCOL[k]}: Davon entfallen schon ${f(o,k==='min'?0:1)} auf die Platzrunde, der Wert muss größer sein.`; v=Math.round((v-o)*1000)/1000 }
  put(q,{[k]:v}); return '';
}
function apply(k,g,txt){
  const before=JSON.stringify(ROUTE), e=setCell(k,g,txt), x=document.activeElement, d=x&&x.dataset&&x.dataset.ov?{...x.dataset}:null;
  $('legErr').textContent=e; if(before!==JSON.stringify(ROUTE)) commit(before); else all();
  const y=document.querySelector(e?`#legTab [data-ov="${k}"][data-g="${g}"]`:d?`#legTab [data-ov="${d.ov}"][data-g="${d.g}"]`:'#none'); if(y){y.focus(); y.select()} // Tabelle ist neu gezeichnet
}
$('legTab').addEventListener('change',e=>{const d=e.target.dataset, v=e.target.value; if(d.ov) setTimeout(()=>apply(d.ov,+d.g,v),0)}); // erst wechselt der Fokus ins nächste Feld
$('legTab').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.ov) e.target.blur()});
$('legTab').addEventListener('click',e=>{const b=e.target.closest('[data-rv]'); if(b) apply(b.dataset.rv,+b.dataset.g,'')});

$('legEdit').addEventListener('change',e=>{
  const d=e.target.dataset;
  if(d.pr==null) return;
  const main=RT.rows.filter(r=>!r.alt), k=+d.pr, {a,z}=legGroups(main), set=(j,v)=>{(ROUTE.wps?ROUTE.wps[j+1]:ROUTE.plog.legs[j]).pr=v}, before=JSON.stringify(ROUTE);
  if(e.target.checked) set(k,true); // beim Ausschalten auch die Punkte dahinter, sonst bliebe die Platzrunde lückenhaft
  else if(k<a) for(let j=k;j<Math.min(a,main.length-1);j++) set(j,false);
  else for(let j=z;j<=k;j++) set(j,false);
  commit(before);
  const x=document.querySelector(`#legEdit [data-pr="${k}"]`); if(x) x.focus();
});
$('legEdit').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='leWo'||e.target.id==='leName')) document.querySelector('#legEdit [data-le="ok"]').click()});
$('legEdit').addEventListener('click',e=>{
  const b=e.target.closest('[data-le]'); if(!b) return; const act=b.dataset.le, i=+b.dataset.i, W=ROUTE.wps;
  if(act==='del') return change(W.filter((w,k)=>k!==i));
  if(act==='rep'||act==='ins'){form={i,ins:act==='ins'}; err=''; drawLegEdit(); $('leWo').focus(); return}
  if(act==='no'){form=null; err=''; return drawLegEdit()}
  if(act==='undo'){ROUTE=JSON.parse(hist.pop()); form=null; return commit()}
  if(act==='vals'){const b4=JSON.stringify(ROUTE); clearOv(); $('legErr').textContent=''; return commit(b4)}
  if(act==='orig'){routeOrig(); hist=[]; if(window.retSetAlt&&ROUTE.ret&&ROUTE.ret.abgeleitet) retSetAlt(); else all(); return}
  if(act==='ok'){
    const wo=$('leWo').value, name=$('leName').value.trim(), p=place(wo), fail=t=>{err=t; drawLegEdit(); $('leWo').value=wo; $('leName').value=name; $('leWo').focus()};
    if(!p) return fail('Ort nicht erkannt. Möglich sind eine ICAO-Kennung oder Koordinaten wie N510012 E0070012 oder 51.0033, 7.0033.');
    const j=form.ins?form.i+1:form.i, prev=W[j-1], next=W[form.ins?j:j+1];
    if(samePlace(prev,p)||samePlace(next,p)) return fail('Der Punkt liegt auf dem Punkt davor oder danach.');
    if(gcLeg(prev,p).dist>300) return fail(`Der Punkt liegt ${f(gcLeg(prev,p).dist)} NM vom Punkt davor entfernt. Bitte die Koordinaten prüfen.`);
    const w={...p,name:name||p.name,eleFt:null,level:null}, nw=[...W]; nw.splice(j,form.ins?0:1,w); change(nw);
  }
});
})();

/* Höhenwind aus dem DWD-Bericht: liest eingefügten Text der Flugwetterübersicht („500FT | 280/20KT 09C | …“) oder der
   Segelflugvorhersage je Gebiet („Wind 2000 FT … [° km/h] 290/55 …“). Es reicht der Windabschnitt allein; Gebiet, Datum und
   Uhrzeit dürfen fehlen. Kein Abruf: Der DWD erlaubt die Berichte nur zur eigenen Flugvorbereitung.
   Übernommenes steht als JSON in rDw: {tabs:[{area,cols:[Zeit in ms oder null],rows:[[ft,[[Richtung,kt] oder null,…]],…]}],
   assumed: Datum angenommen, unit: Einheit angenommen, col: gewählte Spalte, wenn Uhrzeiten fehlen}. Gebiet je Punkt: dg am Wegpunkt. */
(()=>{
const DAY=864e5, H=36e5, el=id=>document.getElementById(id), day0=t=>Math.floor(t/DAY)*DAY;
const TOK=new RegExp([
  '(?<area>GAFOR-?\\s*Gebiete?\\s+\\d{1,2}(?:\\s*(?:-|–|bis|und|,|\\/)\\s*\\d{1,2}(?!\\d))*)',
  '(?<date>(?:gültig\\s+vom|Vorhersagen\\s+für\\s+[a-zäöü]+,?)\\s*\\d{1,2}\\.\\d{1,2}\\.\\d{4}(?:,?\\s*\\d{1,2}[.:]\\d{2}(?=\\s*UTC))?)',
  '(?<time>(?<![\\d.:])\\d{1,2}(?:[.:]00)?\\s*UTC\\b)', '(?<hour>\\b(?:Mo|Di|Mi|Do|Fr|Sa|So)\\.?\\s+\\d{1,2}(?![\\d.:]))',
  '(?<wind>(?<!\\d)(?:\\d{3}|VRB)\\s*\\/\\s*\\d{1,3}(?!\\d)\\s*(?:KTS?\\b|KM\\/?H\\b)?)', '(?<alt>(?<![\\d-])\\d{1,2}[.]?\\d{3}\\s*FT\\b|(?<![\\d-])\\d{3}\\s*FT\\b|\\bFL\\s*\\d{2,3}\\b)'].join('|'),'gi');

function parseDwd(text,now=Date.now()){
  const t=String(text||'').replace(/\u00a0/g,' '), tabs=[]; let area='', base=null, start=0, times=[], tEnd=-99, kind='', tab=null, row=null, assumed=false, unit=false;
  const close=()=>{tab=null;row=null};
  for(const m of t.matchAll(TOK)){
    const g=m.groups, at=m.index, end=at+m[0].length;
    if(g.area){area=g.area.replace(/^\D+/,'').replace(/\s*(?:-|bis)\s*/gi,'–').replace(/\s+/g,' '); close()}
    else if(g.date){const d=g.date.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:,?\s*(\d{1,2}))?/); base=Date.UTC(+d[3],d[2]-1,+d[1]); start=d[4]?+d[4]:0; close()}
    else if(g.time||g.hour){const k=g.time?'t':'h', h=+(g.time||g.hour).match(/\d+/)[0]; if(h>24) continue;
      if(k!==kind||at-tEnd>20) times=[]; times.push(h); kind=k; tEnd=end; close()}
    else if(g.alt){const n=g.alt.match(/\d[\d.]*/)[0].replace('.',''); row={ft:/FL/i.test(g.alt)?+n*100:+n,w:[],end}}
    else if(g.wind&&row&&at-row.end<=45){
      const gap=t.slice(row.end,at); if(/\d\s*FT\b/i.test(gap)) continue;
      if(!row.w.length){ // neue Zeile: gehört zur laufenden Tabelle oder beginnt eine neue
        if(!tab||tab.rows.some(r=>r.ft===row.ft)){tab={area,base,start,times:[...times],rows:[]}; tabs.push(tab); times=[]}
        row.kmh=/km\/?h/i.test(gap); tab.rows.push(row)}
      const x=g.wind.match(/^(\d{3}|VRB)\s*\/\s*(\d{1,3})\s*(\D*)$/i), kmh=x[3]?/KM/i.test(x[3]):row.kmh; if(!x[3]&&!kmh) unit=true;
      if(x[1]!=='VRB'&&+x[1]>360) continue;
      const kt=Math.round(+x[2]/(kmh?1.852:1)); row.w.push([/VRB/i.test(x[1])?null:+x[1]%360,kt]); row.end=end}
  }
  const out=[];
  tabs.forEach(b=>{
    const n=b.times.length||Math.max(...b.rows.map(r=>r.w.length)), rows=b.rows.filter(r=>r.w.length===n).map(r=>[r.ft,r.w]).sort((x,y)=>x[0]-y[0]); if(!rows.length) return;
    let cols=Array(n).fill(null);
    if(b.times.length){ let d=b.base;
      if(d==null){assumed=true; d=[-1,0,1].map(k=>day0(now)+k*DAY).sort((x,y)=>Math.abs(x+b.times[0]*H-now)-Math.abs(y+b.times[0]*H-now))[0]} // Tag, an dem die erste Spalte am nächsten an jetzt liegt
      else if(b.times[0]<b.start-3) d+=DAY;
      let p=-Infinity; cols=b.times.map(h=>{let x=d+h*H; while(x<=p) x+=DAY; return p=x})}
    const same=out.find(o=>o.area===b.area&&o.cols[0]!=null&&cols[0]!=null&&o.rows.length===rows.length&&o.rows.every((r,i)=>r[0]===rows[i][0])&&cols[0]>o.cols[o.cols.length-1]);
    if(same&&b.area){same.cols.push(...cols); same.rows.forEach((r,i)=>r[1].push(...rows[i][1]))} else out.push({area:b.area,cols,rows}); // Folgetag desselben Gebiets
  });
  return {tabs:out,assumed,unit};
}

/* Wind in der Höhe: zwischen zwei Höhenstufen als Vektor gemittelt, außerhalb gilt die nächste Stufe */
function windAt(tab,c,ft){
  const R=tab.rows; let i=R.findIndex(r=>r[0]>=ft), out=0; if(i<0){i=R.length-1; out=1} else if(!i&&R[0][0]>ft) out=-1;
  const b=R[i], a=out||b[0]===ft||!i?b:R[i-1], k=a===b?0:(ft-a[0])/(b[0]-a[0]), wb=b[1][c], wa=a[1][c];
  if(k&&(wa[0]==null||wb[0]==null)){const n=k<.5?wa:wb; return {d:n[0]??0,s:n[0]==null?0:n[1],vrb:n[0]==null,out}}
  if(!k) return {d:wb[0]??0,s:wb[0]==null?0:wb[1],vrb:wb[0]==null,out};
  const q=(w,z)=>w[1]*Math[z](w[0]*Math.PI/180), x=q(wa,'sin')*(1-k)+q(wb,'sin')*k, y=q(wa,'cos')*(1-k)+q(wb,'cos')*k;
  return {d:Math.round((Math.atan2(x,y)*180/Math.PI+360)%360)%360,s:Math.round(Math.hypot(x,y)),vrb:false,out};
}
let raw=null, cur=null;
function data(){const v=el('rDw').value; if(v!==raw){raw=v; try{const o=JSON.parse(v); cur=o&&Array.isArray(o.tabs)&&o.tabs.length?o:null}catch(e){cur=null}} return cur}
const store=o=>{el('rDw').value=o?JSON.stringify(o):''; el('rDw').dispatchEvent(new Event('change'))};
const areaName=(t,i,D=cur)=>t.area||(D&&D.tabs.length>1?`Tabelle ${i+1}`:'');

/* Für calcRoute: Gebiet je Teilstrecke (eigene Wahl, sonst wie davor) und Wind zur Zeit t in der Höhe ft */
window.dwdOn=()=>el('rWsrc').value==='dwd'?data():null;
window.dwdLegs=pts=>{const D=data(); let a=0; return pts.map(p=>{const k=p.dg==null?-1:D.tabs.findIndex((t,i)=>areaName(t,i)===p.dg); return k<0?a:a=k})};
window.dwdWind=(ti,ft,t)=>{
  const D=data(), T=D.tabs[ti], open=T.cols.some(c=>c==null);
  const c=open?Math.min(D.col||0,T.cols.length-1):t==null?0:T.cols.reduce((b,x,i)=>Math.abs(x-t)<Math.abs(T.cols[b]-t)?i:b,0);
  return {...windAt(T,c,ft),time:open?null:T.cols[c],gap:open||t==null?0:Math.abs(T.cols[c]-t)/H,open,ti};
};
const when=t=>{const d=new Date(t).toISOString(); return `${d.slice(8,10)}.${d.slice(5,7)}. ${d.slice(11,13)} UTC`};
/* Hinweise zur Übernahme, W = die verwendeten Winde (ein Eintrag je Teilstrecke) */
window.dwdMsgs=(W,etd)=>{
  const D=data(), m=[], u=[...new Set(W.map(w=>w.time))].filter(x=>x!=null).sort((a,b)=>a-b), max=Math.max(0,...W.map(w=>w.gap));
  if(W.some(w=>w.open)) m.push(['warn','Im eingefügten DWD-Wind fehlen die Uhrzeiten. Bitte unter „Höhenwind“ prüfen, ob die richtige Spalte gewählt ist.']);
  else if(etd==null) m.push(['warn',`Ohne Abflugzeit gilt der DWD-Wind der ersten Spalte (${u.map(when).join(', ')}).`]);
  else if(max>3) m.push(['warn',`Der DWD-Wind gilt für ${u.map(when).join(' und ')}, das liegt bis zu ${Math.round(max)} h neben deiner Flugzeit.`]);
  if(D.assumed) m.push(['info',`Im eingefügten DWD-Wind steht kein Datum. Angenommen ist ${when(D.tabs[0].cols.find(c=>c!=null)??Date.now())} für die erste Spalte.`]);
  if(D.unit) m.push(['warn','Im eingefügten DWD-Wind fehlt die Einheit. Gerechnet wird mit Knoten.']);
  if(W.some(w=>w.out)) m.push(['warn',`Für ${W.some(w=>w.out<0)?'niedrige':'hohe'} Teilstrecken enthält der DWD-Wind keine Höhenstufe. Es gilt die nächste vorhandene Stufe.`]);
  if(W.some(w=>w.vrb)) m.push(['warn','Der DWD-Wind ist auf mindestens einer Teilstrecke umlaufend (VRB) und dort mit 0 gerechnet.']);
  if(D.tabs.length>1&&!((ROUTE.wps||ROUTE.plog.legs).some(p=>p.dg!=null))) m.push(['warn',`Der DWD-Wind enthält ${D.tabs.length} Gebiete. Überall gilt das erste (${esc(areaName(D.tabs[0],0))}), bis du unter „Höhenwind“ das Gebiet je Teilstrecke wählst.`]);
  return m;
};

/* ---------- Anzeige ---------- */
let html='';
const tabHtml=(D)=>D.tabs.map((T,i)=>{
  const sel=T.cols.length>6?[0]:T.cols.map((_,k)=>k); // stündliche Vorhersage: nur die erste Spalte zeigen
  return `<div style="overflow-x:auto;margin-top:10px"><table style="width:auto"><tr><th>${T.area?'Gebiet '+esc(T.area):areaName(T,i,D)||'Höhe'}</th>${sel.map(k=>`<th>${T.cols[k]!=null?when(T.cols[k]):'Spalte '+(k+1)}</th>`).join('')}</tr>${T.rows.map(r=>`<tr><td>${f(r[0])} ft</td>${sel.map(k=>`<td>${r[1][k][0]==null?'VRB':p3(r[1][k][0])}/${String(r[1][k][1]).padStart(2,'0')}</td>`).join('')}</tr>`).join('')}</table>${T.cols.length>sel.length?`<div class="note">und ${T.cols.length-1} weitere Stunden${T.cols[0]!=null?' bis '+when(T.cols[T.cols.length-1]):''}</div>`:''}</div>`}).join('');
window.drawDwd=()=>{
  const on=el('rWsrc').value==='dwd'; el('rDwBox').hidden=!on; el('rDwBox').style.display=on?'block':'none'; if(!on) return;
  const txt=el('rDwTxt').value.trim(), D=data(); let h='';
  if(txt){const N=parseDwd(txt);
    h+=N.tabs.length?`<p class="note" style="margin:10px 0 0">Gelesen, Wind in Knoten:</p>${tabHtml(N)}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn" data-dw="set">Übernehmen</button>${D?'<button type="button" class="btn sec" data-dw="add">Zum vorhandenen Wind dazunehmen</button>':''}</div>`
      :`<div class="msg warn" style="margin-top:8px"><div>Kein Höhenwind erkannt. Erwartet werden Zeilen wie „2000FT | 290/25KT 05C | 270/30KT 03C |“ oder „Wind 2000 FT … 290/55“.</div></div>`}
  else if(D){
    const ar=D.tabs.map(T=>T.area).filter(Boolean); h+=`<details style="margin-top:10px"><summary>Übernommener Wind${ar.length?`, Gebiet ${esc(ar.join(' und '))}`:''}</summary>${tabHtml(D)}</details>`;
    if(D.tabs.some(T=>T.cols.some(c=>c==null)&&T.cols.length>1)) h+=`<div class="row" style="padding:10px 0 0"><div class="lab">Spalte<small>Uhrzeiten fehlen im Text</small></div><select data-dwcol aria-label="Spalte des Höhenwinds">${D.tabs.reduce((a,T)=>T.cols.length>a.length?T.cols:a,[]).map((_,k)=>`<option value="${k}"${k===(D.col||0)?' selected':''}>${k+1}. Spalte</option>`).join('')}</select></div>`;
    if(D.tabs.length>1&&RT.rows&&RT.rows.length){
      const main=RT.rows.filter(r=>!r.alt), G=legGroups(main).groups.map(g=>({ix:g.p.map(p=>RT.rows.indexOf(p.r)),to:g.p[g.p.length-1].r.to})); RT.rows.forEach((r,i)=>{if(r.alt) G.push({ix:[i],to:r.to})});
      h+=`<p class="note" style="margin:12px 0 4px">GAFOR-Gebiet je Teilstrecke. Eine Wahl gilt auch für die folgenden Teilstrecken, bis du dort ein anderes Gebiet wählst.</p>`+G.map(g=>{const w=RT.rows[g.ix[g.ix.length-1]].dw; return `<div class="row" style="padding:6px 0"><div class="lab">bis ${esc(g.to.icao||g.to.name||'Wegpunkt')}<small>${w?`${p3(w.d)}/${String(w.s).padStart(2,'0')} in ${f(RT.rows[g.ix[g.ix.length-1]].lalt)} ft`:''}</small></div><select data-dwleg="${g.ix.join()}" aria-label="GAFOR-Gebiet bis ${esc(g.to.icao||g.to.name||'Wegpunkt')}">${D.tabs.map((T,k)=>`<option value="${esc(areaName(T,k))}"${w&&w.ti===k?' selected':''}>${esc(areaName(T,k))}</option>`).join('')}</select></div>`}).join('')}
    h+=`<div style="margin-top:10px"><button type="button" class="btn sec" data-dw="del">Wind entfernen</button></div>`}
  if(h!==html) el('rDwOut').innerHTML=html=h; // nur bei Änderung, sonst gehen Klicks verloren
};
el('rDwTxt').addEventListener('input',()=>window.drawDwd());
el('rDwOut').addEventListener('click',e=>{
  const k=e.target.dataset.dw; if(!k) return;
  if(k==='del') return store(null);
  const N=parseDwd(el('rDwTxt').value), D=data(); if(!N.tabs.length) return;
  if(k==='add'&&D){const at=t=>N.tabs.some(n=>n.area&&n.area===t.area); N.tabs=[...D.tabs.filter(t=>!at(t)),...N.tabs]; N.assumed=N.assumed||D.assumed; N.unit=N.unit||D.unit} // gleiches Gebiet: der neue Wind ersetzt den alten
  el('rDwTxt').value=''; if(window.retDone) retDone(['rWspd']); store({...N,col:0});
});
el('rDwOut').addEventListener('change',e=>{
  const d=e.target.dataset;
  if('dwcol' in d) return store({...data(),col:+e.target.value});
  if(d.dwleg){const L=ROUTE.wps?ROUTE.wps.slice(1):ROUTE.plog.legs; d.dwleg.split(',').forEach(i=>{L[+i].dg=e.target.value}); localStorage.setItem('efmd_route',JSON.stringify(ROUTE)); all()}
});
window.parseDwd=parseDwd;
})();

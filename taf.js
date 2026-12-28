/* TAF aus eingefügtem Text: Lesen, Zustand zu einer Uhrzeit, Anzeige unter „Wetter & NOTAM“. Kein Abruf.
   Übernommenes steht als JSON in tafA (Abflug) und dtafA (Ziel): {icao,time,raw,use:{wind,t}}; use = Wind, der in die Felder eingesetzt wurde.
   Gruppen: '' = Grundvorhersage, FM = ab, BECMG = Übergang (gilt danach weiter), TEMPO/PROB = zeitweise. Zeiten in ms UTC. */
(()=>{
const H=36e5, KINDS=/^(BECMG|TEMPO|PROB\d{2}|FM\d{6})$/;
const PH={DZ:'Sprühregen',RA:'Regen',SN:'Schnee',SG:'Schneegriesel',PL:'Eiskörner',GR:'Hagel',GS:'Graupel',BR:'feuchter Dunst',FG:'Nebel',FU:'Rauch',VA:'Vulkanasche',DU:'Staub',SA:'Sand',HZ:'trockener Dunst',PO:'Staubteufel',SQ:'Böenlinie',FC:'Trombe',SS:'Sandsturm',DS:'Staubsturm'};
const COMBO={SHRA:'Regenschauer',SHSN:'Schneeschauer',SHGR:'Hagelschauer',SHGS:'Graupelschauer',SHPL:'Eiskörnerschauer',TS:'Gewitter',SH:'Schauer',FZRA:'gefrierender Regen',FZDZ:'gefrierender Sprühregen',FZFG:'gefrierender Nebel',MIFG:'flacher Nebel',BCFG:'Nebelschwaden',PRFG:'stellenweise Nebel',DRSN:'Schneefegen',BLSN:'Schneetreiben'};
const WX=new RegExp(`^(\\+|-|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((?:${Object.keys(PH).join('|')})*)$`);

function wxText(w){
  const m=w.match(WX), d=m[2]||'', p=m[3].match(/../g)||[], add={'+':' (stark)','-':' (leicht)',VC:' (in der Nähe)'}[m[1]]||'';
  if(COMBO[d+m[3]]) return COMBO[d+m[3]]+add;
  const rest=p.map(x=>PH[x]);
  if(d==='TS') return 'Gewitter mit '+rest.join(' und ')+add;
  if(!d) return rest.join(' und ')+add;
  if(COMBO[d+p[0]]) return [COMBO[d+p[0]],...rest.slice(1)].join(' und ')+add;
  return w;
}
/* Tag und Stunde in der Nähe von ref; 24 Uhr ist der Beginn des nächsten Tages */
function at(dd,hh,mi,ref){
  if(+hh>24||+mi>59||+hh===24&&+mi) return null;
  const d=+hh===24?metarTime(+dd,0,0,ref-24*H):metarTime(+dd,+hh,+mi,ref); return d==null?null:+hh===24?d+24*H:d;
}
function element(g,w){ // liest ein Wort in die Gruppe; false = nicht verstanden
  let x;
  if(x=w.match(/^(\d{3}|VRB)P?(\d{2,3})(?:GP?(\d{2,3}))?(KT|MPS|KMH)$/)){
    if(x[1]!=='VRB'&&+x[1]>360) return false;
    const k=v=>Math.round(v*({KT:1,MPS:1.943844,KMH:1/1.852})[x[4]]), vrb=x[1]==='VRB';
    g.wind={vrb,dir:vrb?null:+x[1],spd:k(+x[2]),gust:x[3]?k(+x[3]):null,from:null,to:null}; return true}
  if(x=w.match(/^(\d{4})(?:NDV)?$/)){g.vis=+x[1]; return true}
  if(w==='CAVOK'){g.vis=9999; g.wx=[]; g.clouds=[]; g.cavok=true; return true}
  if(w==='NSW'){g.wx=[]; return true}
  if(/^(NSC|SKC|NCD|CLR)$/.test(w)){g.clouds=[]; return true}
  if(x=w.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(CB|TCU)?$/)){(g.clouds=g.clouds||[]).push({c:x[1],ft:x[2]==='///'?null:x[2]*100,t:x[3]||''}); return true}
  if(WX.test(w)){(g.wx=g.wx||[]).push(w); return true}
  return false;
}
window.parseTaf=(text,now=Date.now())=>{
  const t=String(text||'').toUpperCase().replace(/[\s\u00a0]+/g,' '), out={};
  for(const h of t.matchAll(/\b([A-Z][A-Z0-9]{3}) (\d{2})(\d{2})(\d{2})Z (\d{2})(\d{2})\/(\d{2})(\d{2})(?= |=|$)/g)){
    const time=at(h[2],h[3],h[4],now); if(time==null) continue;
    const from=at(h[5],h[6],0,time), to=from==null?null:at(h[7],h[8],0,from); if(to==null||to<=from) continue;
    const body=t.slice(h.index+h[0].length).split(/=|\b(?:TAF|METAR|SPECI|RMK)\b|\b[A-Z][A-Z0-9]{3} \d{6}Z/)[0].trim(), W=body?body.split(' '):[];
    const m={icao:h[1],time,from,to,raw:`TAF ${h[0]} ${body}`.trim(),cnl:W[0]==='CNL',groups:[{k:'',from,to}],unk:[]}; let g=m.groups[0];
    if(!m.cnl) for(let i=0;i<W.length;i++){
      const w=W[i]; let x;
      if(KINDS.test(w)){
        g={k:w.slice(0,5)==='BECMG'?'BECMG':w.slice(0,2)==='FM'?'FM':'TEMPO',from:null,to:null};
        if(g.k==='FM'){g.from=at(w.slice(2,4),w.slice(4,6),w.slice(6),from); g.to=to}
        else{
          if(w.startsWith('PROB')){g.prob=+w.slice(4); g.only=W[i+1]!=='TEMPO'; if(!g.only) i++}
          if(x=(W[i+1]||'').match(/^(\d{2})(\d{2})\/(\d{2})(\d{2})$/)){i++; g.from=at(x[1],x[2],0,from); g.to=at(x[3],x[4],0,from)}
        }
        g.ok=g.from!=null&&g.to!=null&&g.to>=g.from; if(!g.ok) m.unk.push(`${w} ohne gültige Zeit`); m.groups.push(g);
      }
      else if(g.wind&&!g.wind.vrb&&(x=w.match(/^(\d{3})V(\d{3})$/))){g.wind.from=+x[1]; g.wind.to=+x[2]}
      else if(/^T[XN]M?\d{2}\/\d{4}Z$/.test(w)) (m.temp=m.temp||[]).push(w);
      else if(!element(g,w)) m.unk.push(w);
    }
    m.groups=m.groups.filter(g=>g.ok!==false);
    if(!m.cnl&&!['wind','vis','clouds'].some(k=>m.groups[0][k])) continue;
    if(!out[m.icao]||out[m.icao].time<=m.time) out[m.icao]=m; // je Platz nur der neueste
  }
  return Object.values(out);
};
/* Zustand zur Zeit t: main = Grundvorhersage samt abgeschlossener Änderungen, extra = laufende Übergänge und zeitweise Gruppen */
window.tafAt=(m,t)=>{
  if(m.cnl||t==null||t<m.from||t>m.to) return null;
  let main={}; const extra=[];
  for(const g of m.groups){
    const e={}; ['wind','vis','wx','clouds'].forEach(k=>{if(g[k]) e[k]=g[k]}); if(g.vis||g.wx||g.clouds) e.cavok=!!g.cavok;
    if(!g.k||g.k==='FM'){if(t>=g.from) main=e}
    else if(g.k==='BECMG'&&t>=g.to) main={...main,...e};
    else if(t>=g.from&&t<=g.to) extra.push(g);
  }
  return {main,extra};
};
const hz=t=>{const d=new Date(t); return d.toISOString().slice(11,d.getUTCMinutes()?16:13)};
const day=t=>['So','Mo','Di','Mi','Do','Fr','Sa'][new Date(t).getUTCDay()]; // „28. 12 Z“ läse sich wie ein Datum
const span=(a,b)=>day(a)===day(b)?`${day(a)} ${hz(a)}–${hz(b)} Z`:`${day(a)} ${hz(a)} – ${day(b)} ${hz(b)} Z`;
const windText=w=>w.spd===0&&!w.gust?'windstill':`Wind ${w.vrb?'umlaufend':String(w.dir).padStart(3,'0')+'°'} ${w.spd} kt${w.gust?`, Böen ${w.gust} kt`:''}`;
const ceil=c=>/BKN|OVC|VV/.test(c.c)&&c.ft!=null;
function text(e){
  const p=[]; if(e.wind) p.push(windText(e.wind));
  if(e.cavok) p.push('CAVOK');
  else{
    if(e.vis!=null) p.push('Sicht '+(e.vis>=9999?'10 km oder mehr':e.vis>=5000?f(e.vis/1000,e.vis%1000?1:0)+' km':f(e.vis)+' m'));
    if(e.wx) p.push(e.wx.length?e.wx.map(wxText).join(', '):e.k?'Wettererscheinungen enden':''); 
    if(e.clouds) p.push(e.clouds.length?e.clouds.map(c=>`${c.c==='VV'?'Vertikalsicht':c.c} ${c.ft==null?'ohne Höhe':f(c.ft)+' ft'}${c.t?' '+c.t:''}`).join(', '):'keine relevanten Wolken');
  }
  return p.filter(Boolean).join(' · ');
}
const kind=g=>g.k==='FM'?`Ab ${day(g.from)} ${hz(g.from)} Z`:g.k==='BECMG'?`Übergang ${span(g.from,g.to)}, danach`:g.k?`${g.prob?`${g.prob} % Wahrscheinlichkeit, `:''}${g.only?'':g.prob?'zeitweise ':'Zeitweise '}${span(g.from,g.to)}`:'Grundvorhersage';
function risks(e){
  const r=[], wx=(e.wx||[]).join(' '), cl=e.clouds||[], c=cl.filter(ceil).map(x=>x.ft), low=c.length?Math.min(...c):null;
  if(/TS/.test(wx)||cl.some(x=>x.t==='CB')) r.push('Gewitter oder CB'); else if(cl.some(x=>x.t==='TCU')) r.push('hochreichende Quellwolken (TCU)');
  if(/FZ(RA|DZ)/.test(wx)) r.push('gefrierender Niederschlag');
  const v=e.vis!=null&&e.vis<5000, d=low!=null&&low<1500;
  if(v||d) r.push(`${[v&&`Sicht ${f(e.vis)} m`,d&&`Hauptwolkenuntergrenze ${f(low)} ft`].filter(Boolean).join(' und ')} (in einer Kontrollzone nur mit Sonder-VFR, SERA.5005)`);
  return r;
}

window.tafTime=pre=>pre?RT.eta??null:parseEtd($('rEtd').value);
let memo={};
window.tafApplied=pre=>{
  const v=$(pre+'tafA').value; if(!v) return null; if(memo[pre]&&memo[pre].v===v) return memo[pre].m;
  let m=null; try{const o=JSON.parse(v); m=parseTaf(o.raw,o.time)[0]||null; if(m) m.use=o.use||null}catch(e){}
  memo[pre]={v,m}; return m;
};
window.applyTaf=(pre,m,use)=>{$(pre+'tafA').value=m?JSON.stringify({icao:m.icao,time:m.time,raw:m.raw,...(use?{use}:{})}):''};
/* Aus dem TAF eingesetzter Wind, solange er unverändert in den Feldern steht */
window.tafWind=pre=>{const m=tafApplied(pre), w=m&&m.use&&m.use.wind; if(!w||$(pre+'wspd').value==='') return null;
  return (w.vrb?num(pre+'wspd')===0:num(pre+'wdir')===w.dir&&num(pre+'wspd')===w.spd)?w:null};
/* Alle zur Flugzeit vorhergesagten Winde, für die Warnungen bei Start & Landung */
window.tafWinds=pre=>{const m=tafApplied(pre), s=m&&tafAt(m,tafTime(pre)); if(!s) return [];
  return [s.main.wind&&{l:'zur Flugzeit',w:s.main.wind},...s.extra.filter(g=>g.wind).map(g=>({l:g.k==='BECMG'?`Übergang ${span(g.from,g.to)}`:kind(g),w:g.wind}))].filter(Boolean)};
window.setTafWind=pre=>{
  const m=tafApplied(pre), t=tafTime(pre), s=m&&tafAt(m,t), w=s&&s.main.wind; if(!w) return;
  if(!w.vrb) $(pre+'wdir').value=w.dir; $(pre+'wspd').value=w.vrb?0:w.spd;
  const d=BR.day[pre?'dst':'dep']; if(d) delete d.wind;
  if(window.retDone) retDone([pre+'wspd']);
  applyTaf(pre,m,{wind:w,t}); all();
};
window.tafShort=m=>m.cnl?'aufgehoben':`gültig ${span(m.from,m.to)}`;
window.tafHtml=(pre,msg)=>{
  const m=tafApplied(pre); if(!m) return '';
  const t=tafTime(pre), s=tafAt(m,t), was=pre?'Ankunftszeit':'Abflugzeit', N=navlog(), ap=icaoOf(N&&N[pre?'dst':'dep']);
  let h=`<div class="taf"><b>TAF ${esc(m.icao)}</b> · ${tafShort(m)}`;
  if(m.cnl) return h+msg('warn','Dieser TAF ist aufgehoben (CNL). Bitte den aktuellen einfügen.')+'<button type="button" class="link noprint" data-taf="del" style="padding-left:0;margin-top:6px">TAF entfernen</button></div>';
  if(s){
    h+=`<div style="margin-top:8px"><b>Zur ${was} ${day(t)} ${new Date(t).toISOString().slice(11,16)} Z</b><div>${text(s.main)}</div>${s.extra.map(g=>`<div>${kind(g)}: ${text(g)}</div>`).join('')}</div>`;
    const w=s.main.wind, on=tafWind(pre), same=on&&windStr(on)===windStr(w);
    if(w) h+=same?'<div class="note">Dieser Wind ist unten eingesetzt.</div>':`<button type="button" class="btn sec noprint" data-taf="wind" style="margin-top:8px">Wind ${w.vrb?'umlaufend (0 kt)':windStr({...w,gust:null})} aus TAF einsetzen</button>`;
    if(on&&!same) h+=msg('warn',`Eingesetzt ist noch der TAF-Wind ${windStr(on)}. Zur jetzigen ${was} gilt ein anderer.`);
    const r=[...risks(s.main),...s.extra.map(g=>[g,risks(g)]).filter(x=>x[1].length).map(([g,x])=>`${kind(g)}: ${x.join('; ')}`)]; if(r.length) h+=msg('warn',r.join('<br>'));
  }
  else h+=t==null?msg('info',`Sobald die ${was} feststeht (Schritt Route), steht hier die Vorhersage dafür.`):msg('warn',`Die ${was} ${day(t)} ${new Date(t).toISOString().slice(11,16)} Z liegt außerhalb der Gültigkeit.`);
  if(ap&&ap!==m.icao) h+=msg('info',`Der TAF ist von ${esc(m.icao)}, nicht vom Flugplatz ${esc(ap)}.`);
  if(m.unk.length) h+=msg('warn',`Nicht gedeutet: ${m.unk.map(esc).join(', ')}. Bitte im Original nachlesen.`);
  return h+`<details><summary>Ganze Vorhersage</summary>${m.groups.map(g=>`<div class="tg"><b>${kind(g)}</b><div>${text(g)||'–'}</div></div>`).join('')}<div class="note" style="overflow-wrap:anywhere;margin-top:8px">${esc(m.raw)}</div></details><button type="button" class="link noprint" data-taf="del" style="padding-left:0;margin-top:6px">TAF entfernen</button></div>`;
};
})();

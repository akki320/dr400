/* Abgleich der gespeicherten Pläne mit einem Speicherort im Netz. Kennt den Anbieter nicht; der wird über planSync.connect(ort) angeschlossen:
     ort.id                     Kennung des Speicherorts (anderer Ort = Abgleich beginnt von vorn)
     ort.list()              -> [{id,rev,plan}]  plan = Listeneintrag aus efmd_plans, null = gelöscht
     ort.last()              -> {id,rev} der zuletzt geänderte Eintrag oder null (billige Nachfrage, ob es Neues gibt)
     ort.put(id,plan,rev)    -> neue rev; rev = erwarteter Stand (null = neu). Liegt dort ein anderer: Fehler mit conflict=true
   Regeln: Es geht keine Fassung verloren. Auf beiden Seiten geändert = beide bleiben, die ältere als eigener Plan. Geändert schlägt gelöscht.
   Fehlt ein Plan nur (Browserspeicher geleert), wird er wieder geholt; gelöscht wird nur, was ausdrücklich gelöscht wurde.
   efmd_sync: {ort,at,base:{id:{rev,h}}} = Stand beim letzten Abgleich; efmd_del: {id:1} = hier gelöscht, noch nicht abgeglichen */
(()=>{
const read=k=>{try{const o=JSON.parse(localStorage.getItem(k)||'{}'); return o&&typeof o==='object'?o:{}}catch(e){return {}}};
const write=(k,o)=>localStorage.setItem(k,JSON.stringify(o));
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.keys(v).sort().reduce((o,k)=>(o[k]=canon(v[k]),o),{}):v;
const hash=p=>{if(!p) return ''; const t=JSON.stringify(canon(p)); let a=5381,b=52711; for(let i=0;i<t.length;i++){const c=t.charCodeAt(i); a=(a*33^c)>>>0; b=(b*31+c)>>>0} return t.length+'-'+a+'-'+b};
const valid=(id,p)=>p&&p.id===id&&okPlan(p.plan);
const S={ort:null,state:'off',error:'',running:null,again:false,timer:0};
const set=(state,error='')=>{S.state=state; S.error=error; if(window.drawSync) drawSync(status())};
const status=()=>({state:S.state,error:S.error,at:read('efmd_sync').at||''});

/* Vergleicht ohne Seiteneffekte: local/remote/base/del -> neue lokale Liste und was hochzuladen ist */
function merge(local,remote,base,del,newId){
  const L=new Map(local.map(p=>[p.id,p])), R=new Map(remote.map(r=>[r.id,r])), out=new Map(L), nb={}, up=[], changed=[], split=[]; let bad=0;
  for(const id of new Set([...L.keys(),...R.keys()])){
    const l=L.get(id)||null, r=R.get(id)||null, b=base[id]||null;
    if(r&&r.plan&&!valid(id,r.plan)){bad++; if(b) nb[id]=b; continue} // unlesbar oder aus neuerer Version: auf beiden Seiten stehen lassen
    if(!r){if(l) up.push({id,plan:l,rev:null}); continue}
    const hl=hash(l), hr=hash(r.plan), gone=!l&&!!del[id];
    const lc=l?!b||hl!==b.h:gone&&(!b||b.h!==''), rc=!b||r.rev!==b.rev;
    if(hl===hr){nb[id]={rev:r.rev,h:hr}; continue}
    if(lc&&!rc){up.push({id,plan:l,rev:r.rev}); nb[id]=b; continue}
    if(!lc||gone&&b||!r.plan&&!l){ // nur drüben geändert, hier fehlend oder drüben geändert und hier gelöscht
      if(r.plan) out.set(id,r.plan); else out.delete(id); nb[id]={rev:r.rev,h:hr}; changed.push(id); continue}
    if(gone){up.push({id,plan:null,rev:r.rev}); continue}
    if(!r.plan){up.push({id,plan:l,rev:r.rev}); continue} // drüben gelöscht, hier geändert
    const mine=String(l.saved)>=String(r.plan.saved), win=mine?l:r.plan, lose=mine?r.plan:l;
    const c={...lose,id:newId(),name:(planShort(lose)+' (andere Fassung)').slice(0,80)};
    out.set(id,win); out.set(c.id,c); split.push(win); up.push({id:c.id,plan:c,rev:null});
    if(mine){up.push({id,plan:l,rev:r.rev}); nb[id]={rev:r.rev,h:hr}} else {nb[id]={rev:r.rev,h:hr}; changed.push(id)}
  }
  return {list:[...out.values()],base:nb,up,changed,split,bad};
}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const localPlans=()=>{const r=localStorage.getItem('efmd_plans'); if(!r) return []; const l=JSON.parse(r); if(!Array.isArray(l)) throw new Error('Planliste im Browser ist beschädigt.'); return l};

/* Der geöffnete Plan hat sich geändert: ohne eigene Änderungen neu laden, sonst vom Listeneintrag lösen, damit Speichern nichts überschreibt */
function refreshOpen(was,ids){
  if(!was||!ids.includes(was.p.id)) return; const p=plans().find(x=>x.id===was.p.id), t=esc(planShort(was.p));
  if(p&&hash(p.plan)===hash(was.p.plan)) return; // nur umbenannt
  if(p&&!was.dirty){if(showPlan(p.plan,p.id)) PLMSG.unshift(['ok',`„${t}“ wurde auf einem anderen Gerät geändert und neu geladen.`]); return}
  setCur(null); PLMSG=[['warn',p?`„${t}“ wurde auf einem anderen Gerät geändert. Deine offenen Änderungen bleiben hier stehen und werden beim Speichern ein eigener Plan.`:`„${t}“ wurde auf einem anderen Gerät gelöscht. Die geöffnete Planung bleibt hier stehen.`]];
}
async function once(ort){
  const remote=await ort.list(); if(S.ort!==ort) return true;
  // Ab hier bis putPlans ohne Unterbrechung, damit keine Eingabe dazwischenkommt
  let st=read('efmd_sync'); if(st.ort!==ort.id) st={ort:ort.id,base:{}};
  const was=openPlan(), m=merge(localPlans(),remote,st.base||{},read('efmd_del'),newId);
  if((m.changed.length||m.split.length)&&!putPlans(m.list)) throw new Error('Im Browser ist kein Speicherplatz mehr frei.');
  const del=read('efmd_del'); m.changed.forEach(id=>delete del[id]); write('efmd_del',del);
  st.base=m.base; write('efmd_sync',st);
  if(m.split.length) PLMSG=[['warn',`Auf zwei Geräten geändert: ${m.split.map(p=>`„${esc(planShort(p))}“`).join(', ')}. Beide Fassungen sind in der Liste, die ältere mit dem Zusatz „(andere Fassung)“.`]];
  const msg=PLMSG; refreshOpen(was,m.changed); if(m.split.length&&PLMSG!==msg) PLMSG.unshift(...msg);
  if(m.bad) PLMSG.push(['warn',`${m.bad} ${m.bad===1?'Plan ist':'Pläne sind'} im Speicher nicht lesbar oder aus einer neueren Dashboard-Version und wurden ausgelassen.`]);
  drawPlans();
  let clean=true;
  for(const u of m.up){
    if(S.ort!==ort) return true;
    try{const rev=await ort.put(u.id,u.plan,u.rev); const s=read('efmd_sync'); if(s.ort!==ort.id) return true;
      s.base={...s.base,[u.id]:{rev,h:hash(u.plan)}}; write('efmd_sync',s);
      if(!u.plan){const d=read('efmd_del'); delete d[u.id]; write('efmd_del',d)}
    }catch(e){if(e&&e.conflict){clean=false; continue} throw e}
  }
  return clean;
}
async function run(){
  const ort=S.ort; if(!ort) return; if(navigator.onLine===false){set('offline');return}
  set('busy');
  try{
    const work=async()=>{for(let i=0;i<4;i++) if(await once(ort)) return; throw new Error('Der Speicher wird gerade von einem anderen Gerät geändert.')};
    // Sperre gegen einen zweiten Tab. Ein von iOS angehaltener Tab gibt sie nie frei, deshalb höchstens 10 s warten; ort.put schützt auch ohne sie
    if(navigator.locks&&window.AbortController){const c=new AbortController(), t=setTimeout(()=>c.abort(),10000); let got=false;
      try{await navigator.locks.request('efmd_sync',{signal:c.signal},()=>{got=true; clearTimeout(t); return work()})}
      catch(e){if(got||!e||e.name!=='AbortError') throw e; await work()}finally{clearTimeout(t)}}
    else await work();
    if(S.ort!==ort) return;
    const st=read('efmd_sync'); st.at=new Date().toISOString(); write('efmd_sync',st); set('ok');
  }catch(e){if(S.ort!==ort) return; console.warn('Abgleich',e); if(e&&e.offline||navigator.onLine===false) set('offline'); else set(e&&e.auth?'auth':'error',String(e&&e.message||e))}
}
function now(){clearTimeout(S.timer); if(!S.ort) return Promise.resolve(); if(S.running){S.again=true; return S.running}
  return S.running=(async()=>{do{S.again=false; await run()}while(S.again&&S.ort); S.running=null})()}
const soon=()=>{if(!S.ort) return; clearTimeout(S.timer); S.timer=setTimeout(now,1500)};
window.planSync={now,soon,status,merge,
  connect(ort){S.ort=ort; return now()},
  disconnect(){S.ort=null; clearTimeout(S.timer); set('off')}, // Pläne bleiben im Browser
  deleted(id){const d=read('efmd_del'); d[id]=1; write('efmd_del',d)},
  restored(id){const d=read('efmd_del'); delete d[id]; write('efmd_del',d)}};
window.addEventListener('online',now);
window.addEventListener('offline',()=>{if(S.ort) set('offline')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden) now()});
window.addEventListener('focus',()=>soon());
window.addEventListener('pageshow',e=>{if(e.persisted) now()});
/* Solange die Seite sichtbar ist: alle 15 s nach Neuem fragen (ein Lesezugriff), nach einem Fehler erneut versuchen, alle 5 min vollständig */
let tick=0;
setInterval(async()=>{const ort=S.ort; if(!ort||document.hidden||S.running||S.state==='auth') return; tick++;
  if(S.state==='offline'||S.state==='error'&&tick%4===0||tick%20===0){now();return} if(S.state!=='ok') return;
  try{const l=await ort.last(), b=l&&(read('efmd_sync').base||{})[l.id]; if(S.ort===ort&&l&&!(b&&b.rev===l.rev)) now()}catch(e){if(S.ort===ort) now()}},15000);
})();

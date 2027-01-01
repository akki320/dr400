/* Kartenspeicher: alle Kacheln liegen in IndexedDB, je Kachel ein Eintrag „zyklus|z/x/y“ mit Grundkarte (b) und Luftfahrtebene (a).
   Ob eine Karte vollständig ist, ergibt sich allein aus der Zahl der Einträge. So fällt auch auf, wenn das System etwas gelöscht hat. */
(()=>{
const HOST='https://nwy-tiles-api.prod.newaydata.com/tiles/', CYCLE=28*864e5, REF=Date.UTC(2026,0,22), Z0=7, Z1=12; // REF: Beginn von AIRAC 2601. Feiner als Stufe 12 hat der Server nichts
const start=t=>REF+Math.floor((t-REF)/CYCLE)*CYCLE;
const airac=s=>{const y=new Date(s).getUTCFullYear(); return String(y%100).padStart(2,'0')+String(Math.floor((s-Date.UTC(y,0,1))/CYCLE)+1).padStart(2,'0')};
const ende=s=>s+CYCLE;
/* Kacheln für Deutschland: Stufe 12 aus gebiet.js, gröbere Stufen daraus abgeleitet. Grobe zuerst, damit früh eine brauchbare Karte da ist */
const liste=(()=>{const out=[]; for(let z=Z0;z<=Z1;z++){const d=2**(Z1-z), s=new Set(); for(const y in GEBIET){const [a,b]=GEBIET[y]; for(let x=Math.floor(a/d);x<=Math.floor(b/d);x++) s.add(`${z}/${x}/${Math.floor(y/d)}`)} out.push(...s)} return out})();
const inGebiet=new Set(liste);

let db=null;
const open=()=>db||=new Promise((ok,no)=>{const r=indexedDB.open('ofm-deutschland',1); r.onupgradeneeded=()=>r.result.createObjectStore('k'); r.onerror=()=>{db=null; no(r.error)};
  r.onsuccess=()=>{const d=r.result; d.onclose=()=>{db=null}; d.onversionchange=()=>{d.close(); db=null}; ok(d)}});
const tx=async(mode,f)=>{const d=await open(); return new Promise((ok,no)=>{const t=d.transaction('k',mode), q=f(t.objectStore('k')); t.oncomplete=()=>ok(q&&q.result); t.onabort=()=>no(t.error||new Error('Speichern abgebrochen')); t.onerror=()=>{}})};
const alle=c=>IDBKeyRange.bound(c+'|',c+'|\uffff');
const S=window.SPEICHER={start,airac,ende,liste,inGebiet,Z0,Z1,
  get:(c,k)=>tx('readonly',s=>s.get(c+'|'+k)),
  put:(c,k,v)=>tx('readwrite',s=>s.put(v,c+'|'+k)),
  count:c=>tx('readonly',s=>s.count(alle(c))),
  keys:c=>tx('readonly',s=>s.getAllKeys(alle(c))),
  del:c=>tx('readwrite',s=>s.delete(alle(c))),
  leer:()=>tx('readwrite',s=>s.clear()),
  async zyklen(){const out=[]; let from=''; for(;;){const k=await tx('readonly',s=>s.getKey(IDBKeyRange.lowerBound(from,true))); if(k===undefined) return out; const c=k.split('|')[0]; out.push(c); from=c+'|\uffff'}},
  url:(c,k)=>({b:`${HOST}${k}.jpg?path=${c}/base/latest`,a:`${HOST}${k}.png?path=${c}/aero/latest`}),
  /* Für fehlende Zyklen schickt der Server Status 200 mit einer leeren Kachel. Deshalb eine bekannte volle Kachel an der Größe prüfen */
  async vorhanden(c){const r=await fetch(S.url(c,'7/66/42').a,{cache:'no-store'}); return r.ok&&(await r.arrayBuffer()).byteLength>5000},
  /* Eine leere Grundkarte gibt es nirgends, sie heißt: der Server hat die Kachel nicht. Eine leere Luftfahrtebene ist dagegen in ruhigen Gegenden normal.
     Lädt alles, was für den Zyklus noch fehlt. stop() wird vor jeder Kachel gefragt */
  async laden(c,melde,stop){
    const da=new Set((await S.keys(c)).map(k=>k.slice(c.length+1))), rest=liste.filter(k=>!da.has(k)); let i=0, n=liste.length-rest.length, mb=0, err=null;
    const hol=async(u,min)=>{for(let t=0;;t++){let r=null, e=null; try{r=await fetch(u,{cache:'no-store'}); if(r.ok){const b=await r.arrayBuffer(); if(b.byteLength>min){mb+=b.byteLength; return b}}}catch(x){e=x}
      if(t>=3||stop()) throw new Error(r?`Der Kartenserver liefert nicht alle Kartenteile (Antwort ${r.status}).`:'Die Verbindung zum Kartenserver ist unterbrochen.'); await new Promise(f=>setTimeout(f,800*2**t))}};
    await Promise.all(Array.from({length:6},async()=>{while(i<rest.length&&!err&&!stop()){const k=rest[i++], u=S.url(c,k); try{const [b,a]=await Promise.all([hol(u.b,2000),hol(u.a,100)]); await S.put(c,k,{b,a}); n++; melde(n,liste.length,mb)}catch(e){err||=e}}}));
    if(err&&!stop()) throw err; return n===liste.length;
  }};
})();

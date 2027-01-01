/* Scharfe Luftbilder (Stufen 11 bis 17) für gewählte Gebiete auf dem Gerät. Quelle ist die Containerdatei auf download.versatiles.org, wie es die Nutzungsregeln für größere Mengen vorsehen
   (https://versatiles.org/terms/, Aufbau: https://github.com/versatiles-org/versatiles-spec). Gelesen werden nur die nötigen Teile (HTTP Range).
   IndexedDB „ofm-luftbild“: „k“ Kacheln, Schlüssel „z/x/y“, für alle Gebiete gemeinsam. „g“ Gebiete {id, name, punkte, r (km)} oder {id, name, eck: [S, W, N, O]} oder {id, name, flaeche: [[lat, lon] …]}, dazu n, mb, fertig */
(()=>{
const QUELLE='https://download.versatiles.org/satellite-raster/satellite-raster.versatiles', Z0=11, Z1=17, MAX=120000;
let db=null; const open=()=>db||=new Promise((ok,no)=>{const r=indexedDB.open('ofm-luftbild',1); r.onupgradeneeded=()=>{r.result.createObjectStore('k'); r.result.createObjectStore('g',{keyPath:'id'})}; r.onerror=()=>{db=null; no(r.error)}; r.onsuccess=()=>{const d=r.result; d.onclose=()=>{db=null}; d.onversionchange=()=>{d.close(); db=null}; ok(d)}});
const tx=async(st,mode,f)=>{const d=await open(); return new Promise((ok,no)=>{const t=d.transaction(st,mode), q=f(t.objectStore(st)); t.oncomplete=()=>ok(q&&q.result); t.onabort=()=>no(t.error||new Error('Speichern abgebrochen')); t.onerror=()=>{}})};
let G=[]; const pruefen=async()=>{try{G=await tx('g','readonly',s=>s.getAll())}catch(e){G=[]}};
/* ---------- Kacheln eines Gebiets ---------- */
const welt=(la,lo)=>[(lo+180)/360,(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2];
function kacheln(g,nur){ // Menge „z/x/y“. nur: einzelne Stufe
  const M=new Set(), voll=()=>{if(M.size>MAX*1.5) throw new Error('Das Gebiet ist zu groß.')};
  for(let z=nur||Z0;z<=(nur||Z1);z++){const n=2**z, dazu=(x0,y0,x1,y1,f)=>{if((x1-x0)*(y1-y0)>MAX*40) throw new Error('Das Gebiet ist zu groß.'); for(let x=Math.max(0,Math.floor(x0));x<=x1&&x<n;x++) for(let y=Math.max(0,Math.floor(y0));y<=y1&&y<n;y++) if(!f||f(x+.5,y+.5)) M.add(`${z}/${x}/${y}`); voll()};
    if(g.eck){const a=welt(g.eck[2],g.eck[1]), b=welt(g.eck[0],g.eck[3]); dazu(a[0]*n,a[1]*n,b[0]*n,b[1]*n); continue}
    if(g.flaeche){const F=g.flaeche.map(p=>welt(...p).map(v=>v*n)), Q=new Map(); // jede Kachel, die der Umriss berührt, und alles darin. Doppelt umfahrene Stellen zählen mit
      F.forEach((a,i)=>{const b=F[(i+1)%F.length], dx=b[0]-a[0], dy=b[1]-a[1], T=[0,1]; for(const [u,v,d] of [[a[0],b[0],dx],[a[1],b[1],dy]]) for(let k=Math.ceil(Math.min(u,v));k<=Math.max(u,v)&&d;k++) T.push((k-u)/d);
        T.sort((p,q)=>p-q); for(let j=1;j<T.length;j++){const t=(T[j]+T[j-1])/2; M.add(`${z}/${Math.floor(a[0]+dx*t)}/${Math.floor(a[1]+dy*t)}`)} voll();
        for(let y=Math.ceil(Math.min(a[1],b[1])-.5);y+.5<Math.max(a[1],b[1]);y++){Q.has(y)||Q.set(y,[]); Q.get(y).push([a[0]+dx*(y+.5-a[1])/dy,Math.sign(dy)])}});
      for(const [y,K] of Q){K.sort((a,b)=>a[0]-b[0]); let w=0; for(let j=0;j<K.length-1;j++){w+=K[j][1]; if(w) for(let x=Math.ceil(K[j][0]-.5);x+.5<K[j+1][0];x++) M.add(`${z}/${x}/${y}`)} voll()} continue}
    const P=g.punkte; for(let i=0;i<Math.max(1,P.length-1);i++){const p=P[i], q=P[i+1]||p, r=g.r*n/(40075.017*Math.cos(Math.max(Math.abs(p[0]),Math.abs(q[0]))*Math.PI/180)), A=welt(...p).map(v=>v*n), B=welt(...q).map(v=>v*n), dx=B[0]-A[0], dy=B[1]-A[1], l=dx*dx+dy*dy, R=(r+.71)**2;
      const teile=Math.max(1,Math.ceil(Math.sqrt(l)/(2*r+8))); // lange Abschnitte in Stücken, sonst wird das umschließende Rechteck zu groß
      for(let t=0;t<teile;t++){const u=[A[0]+dx*t/teile,A[1]+dy*t/teile], v=[A[0]+dx*(t+1)/teile,A[1]+dy*(t+1)/teile];
        dazu(Math.min(u[0],v[0])-r,Math.min(u[1],v[1])-r,Math.max(u[0],v[0])+r,Math.max(u[1],v[1])+r,(x,y)=>{const s=l?Math.min(1,Math.max(0,((x-A[0])*dx+(y-A[1])*dy)/l)):0; return (x-A[0]-dx*s)**2+(y-A[1]-dy*s)**2<=R})}}}
  return M;
}
/* ---------- Containerdatei lesen ---------- */
let C=null; // {etag, bloecke, index}
const warte=ms=>new Promise(f=>setTimeout(f,ms));
async function lies(o,l,etag,stop=()=>false){
  for(let t=0;;t++){let r=null; try{r=await fetch(QUELLE,{headers:{Range:`bytes=${o}-${o+l-1}`},cache:'no-store',credentials:'omit'}); if(r.status===206){const e=r.headers.get('etag'); if(etag&&e&&e!==etag){const f=new Error('Die Quelle wurde gerade erneuert. Bitte noch einmal laden.'); f.neu=true; throw f} const b=await r.arrayBuffer(); if(b.byteLength===l) return {b,e}}}catch(e){if(e.neu) throw e}
    if(t>=4||stop()) throw new Error(r?'Der Server für die Luftbilder antwortet nicht richtig.':'Die Verbindung ist unterbrochen.'); await warte(Math.max(800*2**t,r&&r.status===429?1000*Math.min(60,+r.headers.get('Retry-After')||15):0))}
}
async function auspacken(b){try{return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('brotli'))).arrayBuffer()}catch(e){const u=brotliDecode(new Uint8Array(b)); return u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength)}} // viele Browser können Brotli hier nicht
const zahl=(v,o)=>Number(v.getBigUint64(o));
async function container(){
  if(C&&Date.now()-C.zeit<36e5) return C; const k=await lies(0,66), v=new DataView(k.b); if(new TextDecoder().decode(k.b.slice(0,14))!=='versatiles_v02') throw new Error('Die Quelle der Luftbilder hat ein neues Format.');
  const d=new DataView(await auspacken((await lies(zahl(v,50),zahl(v,58),k.e)).b)), bl=new Map(); for(let i=0;i+33<=d.byteLength;i+=33) bl.set(`${d.getUint8(i)}/${d.getUint32(i+1)}/${d.getUint32(i+5)}`,{c0:d.getUint8(i+9),r0:d.getUint8(i+10),c1:d.getUint8(i+11),r1:d.getUint8(i+12),o:zahl(d,i+13),l:zahl(d,i+21),i:d.getUint32(i+29)});
  return C={etag:k.e,bl,index:new Map(),zeit:Date.now()};
}
async function orte(M,stop){ // Lage und Länge der Kacheln in der Datei, geordnet
  const c=await container(), W=new Map(), L=[]; for(const k of M){const [z,x,y]=k.split('/').map(Number), b=`${z}/${x>>8}/${y>>8}`; if(c.bl.has(b)){W.has(b)||W.set(b,[]); W.get(b).push([k,x&255,y&255])}}
  const A=[...W]; let i=0; await Promise.all([1,2,3].map(async()=>{while(i<A.length&&!stop()){const [b,T]=A[i++], q=c.bl.get(b); if(!c.index.has(b)) c.index.set(b,new DataView(await auspacken((await lies(q.o+q.l,q.i,c.etag,stop)).b))); const d=c.index.get(b);
    for(const [k,x,y] of T){if(x<q.c0||x>q.c1||y<q.r0||y>q.r1) continue; const j=((y-q.r0)*(q.c1-q.c0+1)+x-q.c0)*12, l=d.getUint32(j+8); if(l) L.push([zahl(d,j)+q.o,l,k])}}}));
  return L.sort((a,b)=>a[0]-b[0]);
}
const fehlende=async M=>{const da=new Set(await tx('k','readonly',s=>s.getAllKeys())); return new Set([...M].filter(k=>!da.has(k)))};
async function groesse(g){const n=kacheln(g,Z1).size; if(n>MAX) throw new Error('Das Gebiet ist zu groß.'); const A=kacheln(g), M=await fehlende(A), L=await orte(M,()=>false); if(!L.length&&M.size===A.size) throw new Error('Für dieses Gebiet gibt es keine scharfen Luftbilder.'); return {mb:L.reduce((s,e)=>s+e[1],0)/1e6,n:L.length}}
async function laden(g,melde,stop){
  const M=kacheln(g), L=await orte(M,stop); if(stop()) return false; const fehlt=await fehlende(M), ges=L.reduce((s,e)=>s+e[1],0)/1e6, R=L.filter(e=>fehlt.has(e[2])); let mb=ges-R.reduce((s,e)=>s+e[1],0)/1e6, err=null, i=0; melde(mb,ges);
  Object.assign(g,{n:L.length,mb:ges,fertig:false}); await tx('g','readwrite',s=>s.put(g)); await pruefen();
  const P=[]; for(const e of R){const p=P[P.length-1], ende=p&&p.o+p.l; if(p&&e[0]-ende<1e5&&e[0]+e[1]-p.o<4e6){p.l=Math.max(p.l,e[0]+e[1]-p.o); p.t.push(e)} else P.push({o:e[0],l:e[1],t:[e]})} // benachbarte Kacheln in einem Abruf
  const etag=C.etag; await Promise.all([1,2,3,4].map(async()=>{while(i<P.length&&!err&&!stop()){const p=P[i++]; try{const {b}=await lies(p.o,p.l,etag,stop); await tx('k','readwrite',s=>{for(const [o,l,k] of p.t) s.put(b.slice(o-p.o,o-p.o+l),k)}); mb+=p.t.reduce((s,e)=>s+e[1],0)/1e6; melde(mb,ges)}catch(e){if(e.neu) C=null; err||=e}}}));
  if(err&&!stop()) throw err; if(i<P.length||err||stop()) return false; g.fertig=true; g.am=Date.now(); await tx('g','readwrite',s=>s.put(g)); await pruefen(); return true;
}
async function loeschen(id){const g=G.find(e=>e.id===id); if(!g) return; const M=kacheln(g); for(const h of G) if(h!==g) for(const k of kacheln(h)) M.delete(k); const A=[...M]; for(let i=0;i<A.length;i+=5000) await tx('k','readwrite',s=>{for(const k of A.slice(i,i+5000)) s.delete(k)}); await tx('g','readwrite',s=>s.delete(id)); await pruefen()}
window.Luftbild={pruefen,groesse,laden,loeschen,kacheln,Z0,get liste(){return G},hol:k=>G.length?tx('k','readonly',s=>s.get(k)).catch(()=>null):Promise.resolve(null)};
})();

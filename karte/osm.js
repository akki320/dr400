/* Grundkarte aus OpenStreetMap-Daten in den Farben des deutschen OSM-Stils. Die Vektorkacheln liegen als Pakete in osm/<Stand>/, auf dem Gerät je Kachel in IndexedDB
   (Schlüssel „Stand|z/x/y“, je fertigem Paket zusätzlich „Stand|P/Name“), und werden hier gezeichnet. Aufbau der Kacheln: siehe tools/build-osm.mjs */
(()=>{
const I=OSMKARTE, SOLL=I.n+I.pakete.length, MB=I.pakete.reduce((s,p)=>s+p[1],0)/1e6, ZD=12, R=2048;
let db=null; const open=()=>db||=new Promise((ok,no)=>{const r=indexedDB.open('ofm-osm',1); r.onupgradeneeded=()=>r.result.createObjectStore('k'); r.onerror=()=>{db=null; no(r.error)}; r.onsuccess=()=>{const d=r.result; d.onclose=()=>{db=null}; d.onversionchange=()=>{d.close(); db=null}; ok(d)}});
const tx=async(mode,f)=>{const d=await open(); return new Promise((ok,no)=>{const t=d.transaction('k',mode), q=f(t.objectStore('k')); t.oncomplete=()=>ok(q&&q.result); t.onabort=()=>no(t.error||new Error('Speichern abgebrochen')); t.onerror=()=>{}})};
const alle=c=>IDBKeyRange.bound(c+'|',c+'|\uffff'), zaehl=c=>tx('readonly',s=>s.count(alle(c)));
let stand=null, teil=0; // stand: auf dem Gerät vollständig vorhandene Fassung
async function pruefen(){
  stand=null; teil=0; try{const n=await zaehl(I.stand); if(n>=SOLL){stand=I.stand; return} teil=n/SOLL; // Bis die neue Fassung ganz da ist, bleibt die alte in Gebrauch
    const k=await tx('readonly',s=>s.getAllKeys(IDBKeyRange.bound('','\uffff'),1)); if(k[0]&&k[0].split('|')[0]!==I.stand) stand=k[0].split('|')[0]}catch(e){}
}
async function laden(melde,stop){
  const da=new Set((await tx('readonly',s=>s.getAllKeys(IDBKeyRange.bound(I.stand+'|P/',I.stand+'|P/\uffff')))).map(k=>k.split('|P/')[1])), rest=I.pakete.filter(p=>!da.has(p[0])); let i=0, err=null, mb=MB-rest.reduce((s,p)=>s+p[1],0)/1e6; melde(mb,MB);
  const hol=async([q,len])=>{for(let t=0;;t++){let r=null; try{r=await fetch(`osm/${I.stand}/${q}.bin`,{cache:'no-store'}); if(r.ok){const b=await r.arrayBuffer(); if(b.byteLength===len) return b}}catch(e){}
    if(t>=3||stop()) throw new Error(r?'Die OSM-Grundkarte ließ sich nicht vollständig laden.':'Die Verbindung ist unterbrochen.'); await new Promise(f=>setTimeout(f,800*2**t))}};
  await Promise.all([1,2,3].map(async()=>{while(i<rest.length&&!err&&!stop()){const p=rest[i++]; try{const b=await hol(p), v=new DataView(b);
    await tx('readwrite',s=>{for(let o=0;o<b.byteLength;){const l=v.getUint32(o+5,true); s.put(b.slice(o+9,o+9+l),`${I.stand}|${v.getUint8(o)}/${v.getUint16(o+1,true)}/${v.getUint16(o+3,true)}`); o+=9+l} s.put(1,I.stand+'|P/'+p[0])}); mb+=p[1]/1e6; melde(mb,MB)}catch(e){err||=e}}}));
  if(err&&!stop()) throw err; const alt=stand; await pruefen(); if(stand===I.stand&&alt&&alt!==I.stand) await tx('readwrite',s=>s.delete(alle(alt))); return stand===I.stand;
}
/* ---------- Kacheln lesen ---------- */
const lru=new Map(), txt=new TextDecoder();
function kachel(k){ // {p: Klasse → Path2D im Raster 2048, t: Beschriftungen}
  const id=stand+'|'+k; let e=lru.get(id); if(e){lru.delete(id); lru.set(id,e); return e}
  e=(async()=>{const d=await tx('readonly',s=>s.get(id)); if(!d) return null; const a=new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), P={}, T=[]; let i=0;
    const vi=()=>{let n=0, s=0, b; do{b=a[i++]; n|=(b&127)<<s; s+=7}while(b>127); return n>>>0}, zz=()=>{const n=vi(); return n>>>1^-(n&1)};
    while(i<a.length){const c=a[i++]; if(c>=30){const x=vi(), y=vi(), l=vi(); T.push([c,x,y,txt.decode(a.subarray(i,i+=l))]); continue}
      const p=P[c]=new Path2D(); for(let n=vi();n--;){let x=0, y=0; for(let m=vi(), j=0;j<m;j++){x+=zz(); y+=zz(); j?p.lineTo(x,y):p.moveTo(x,y)} if(c<8) p.closePath()}} return {p:P,t:T}})().catch(()=>null);
  lru.set(id,e); if(lru.size>40) lru.delete(lru.keys().next().value); return e;
}
/* ---------- Ortsnamen: je Stufe einmal für die ganze Karte verteilt, große zuerst. So reißt kein Name an einer Kachelgrenze ab ---------- */
let O=null; const plan={}, mess=document.createElement('canvas').getContext('2d'), F='-apple-system,BlinkMacSystemFont,"Noto Sans",Arial,sans-serif';
const schrift=(r,z)=>r===0?[z<9?12:z<11?14:16,600]:r===1?[z<11?11:13,500]:[z<13?11:13,400];
function orte(z){
  if(plan[z]) return plan[z]; O||=ORTE.split('\n').map(l=>{const q=l.split(';'); return [q[0],L.CRS.EPSG3857.latLngToPoint(L.latLng(+q[1],+q[2]),0),+q[3]]});
  const netz=new Map(), B=plan[z]=new Map(), f=2**z, max=z<8?0:z<11?1:2, rand=z<12?14:10; let font='', n=0;
  for(const [name,p,r] of O){if(r>max||z===8&&r===1&&++n>500) continue; const [g,w]=schrift(r,z), s=`${w} ${g}px ${F}`; if(s!==font) mess.font=font=s; const b=mess.measureText(name).width/2+2, x=p.x*f, y=p.y*f, k=[x-b,y-g*.7,2*b,g*1.4];
    const c=[]; for(let u=Math.floor((k[0]-rand)/64);u<=Math.floor((k[0]+k[2]+rand)/64);u++) for(let v=Math.floor((k[1]-rand)/64);v<=Math.floor((k[1]+k[3]+rand)/64);v++) c.push(u+','+v);
    if(c.some(q=>(netz.get(q)||[]).some(e=>k[0]-rand<e[0]+e[2]&&e[0]-rand<k[0]+k[2]&&k[1]-rand<e[1]+e[3]&&e[1]-rand<k[1]+k[3]))) continue;
    for(const q of c) netz.has(q)?netz.get(q).push(k):netz.set(q,[k]);
    for(let u=Math.floor((k[0]-3)/256);u<=Math.floor((k[0]+k[2]+3)/256);u++) for(let v=Math.floor((k[1]-3)/256);v<=Math.floor((k[1]+k[3]+3)/256);v++){const q=u+','+v; B.has(q)||B.set(q,[]); B.get(q).push([name,x,y,s,k])}}
  return B;
}
/* ---------- Zeichnen. Farben und Breiten nach openstreetmap-carto-de (CC0) ---------- */
const FL={1:'#e0dfdf',2:'#ebdbe8',3:'#add19e',4:'#cdebb0',5:'rgba(255,85,85,.13)',7:'#aad3df'};
const W={15:[1,2.2,3.5,4.5,4.5,6,7.5,9],14:[1,2.2,3.5,4.5,4.5,6,7.5,9],13:[0,.9,1.4,2.2,2.5,3.4,5,6.5],12:[0,0,1,1.1,1.3,2.5,5,5.5],11:[0,0,0,0,.8,2.3,4,5],19:[0,0,0,0,1.6,2.5,4,5]}, // je Stufe 7 bis 14
  ST=[[11,'#f7fabf','#707d05'],[12,'#fcd6a4','#a06b00'],[19,'#eb9a7c','#b95331'],[13,'#e892a2','#dc2a67'],[14,'#e892a2','#dc2a67'],[15,'#eb7d54','#b95331']];
function malen(c,z,x,y,q,r,sat){ // sat: nur Beschriftung und Grenzen, durchsichtig über dem Satellitenbild
  const g=c.getContext('2d'), d=Math.max(0,z-ZD), n=2**d, sc=256*r*n/R, px=v=>v*r/sc; if(!sat){g.fillStyle='#f2efe9'; g.fillRect(0,0,c.width,c.height)} g.setTransform(sc,0,0,sc,-(x%n)*256*r,-(y%n)*256*r); g.lineJoin='round'; g.lineCap='butt';
  const P=q.p, st=(k,f,w,dash=[])=>{if(!P[k]||!w) return; g.strokeStyle=f; g.lineWidth=px(w); g.setLineDash(dash.map(px)); g.stroke(P[k])};
  if(sat) st(17,'rgba(255,255,255,.8)',z<10?1.5:2.2,[10,5]); else{
  for(const k of [1,2,4,3,5,7]) if(P[k]){g.fillStyle=FL[k]; g.fill(P[k])}
  st(9,'#aad3df',z<10?.7:z<12?1.3:2); st(8,'#aad3df',z<9?.9:z<11?1.6:z<12?2.2:3);
  for(const [k,,f] of ST){const w=W[k][z-7]; if(z>=11&&w>1) st(k,f,w+(z>=12?0:.6))}
  if(z>=10){st(10,'#707070',z<12?1:2); if(z>=12) st(10,'#fff',.9,[6,6])}
  for(const [k,f] of ST){const w=W[k][z-7]; st(k,z<12&&LEISE[k]||f,z>=12?w-1:w)}
  if(z>=9) st(16,'#a9a9c0',z<11?2:z<12?3:z<13?5:9); st(18,'#ac46ac',z<10?.8:1.2,[6,3,1.5,3]); st(17,'#8d618b',z<10?1.5:2.4)} g.setLineDash([]);
  /* Beschriftung */
  g.setTransform(r,0,0,r,0,0); g.textAlign='center'; g.textBaseline='middle'; const o=orte(z).get(x+','+y)||[], X=x*256, Y=y*256, bel=o.map(e=>[e[4][0]-X,e[4][1]-Y,e[4][2],e[4][3]]), dx=(x%n)*256, dy=(y%n)*256;
  for(const [k,u,v,s] of q.t){const a=k!==32; if(sat&&k!==30||k===30&&z<8||k===31&&z<10||k===32&&z<10) continue; g.font=a?`700 9px ${F}`:`italic 400 11px ${F}`; const w=g.measureText(s).width+(a?7:2), h=a?13:13, mx=u*256*n/R-dx, my=v*256*n/R-dy, b=[mx-w/2,my-h/2,w,h];
    if(b[0]<2||b[1]<2||b[0]+w>254||b[1]+h>254||bel.some(e=>b[0]-4<e[0]+e[2]&&e[0]-4<b[0]+w&&b[1]-3<e[1]+e[3]&&e[1]-3<b[1]+h)) continue; bel.push(b);
    if(a){g.fillStyle=k===30?'#2b5fb3':'#f7d23e'; g.strokeStyle=k===30?'#fff':'#333'; g.lineWidth=.8; g.beginPath(); g.rect(...b); g.fill(); g.stroke(); g.fillStyle=k===30?'#fff':'#111'} else{g.lineWidth=2.5; g.strokeStyle='rgba(255,255,255,.75)'; g.strokeText(s,mx,my); g.fillStyle='#4a7f96'} g.fillText(s,mx,my+.5)}
  for(const [s,u,v,f] of o){g.font=f; g.lineWidth=3; g.strokeStyle=sat?'rgba(0,0,0,.75)':'rgba(255,255,255,.8)'; g.strokeText(s,u-X,v-Y); g.fillStyle=sat?'#fff':'#222'; g.fillText(s,u-X,v-Y)}
}
const LEISE={11:'#d3d58f',12:'#e3b676',13:'#e58ba0'}; // schmale Linien etwas kräftiger als die Füllfarbe
const Ebene=L.GridLayer.extend({createTile(p,done){
  const c=document.createElement('canvas'), r=Math.min(3,Math.max(1,devicePixelRatio||1)), n=2**Math.max(0,p.z-ZD); c.width=c.height=256*r;
  const sat=this.options.sat; (sat&&!stand?Promise.resolve(null):kachel(`${Math.min(p.z,ZD)}/${Math.floor(p.x/n)}/${Math.floor(p.y/n)}`)).then(q=>{if(q||sat) malen(c,p.z,p.x,p.y,q||{p:{},t:[]},r,sat); done(null,c)}).catch(e=>done(e,c)); return c}});
window.OSM={pruefen,laden,MB,geht:typeof DecompressionStream!=='undefined',get bereit(){return !!stand},get aktuell(){return stand===I.stand},get teil(){return teil},stand:`${I.stand.slice(6)}.${I.stand.slice(4,6)}.${I.stand.slice(0,4)}`,
  hat:k=>kachel(k).then(Boolean),leer:async()=>{await tx('readwrite',s=>s.clear()); lru.clear(); await pruefen()},
  ebene:()=>new Ebene({minNativeZoom:7,maxNativeZoom:14,minZoom:6,maxZoom:18,zIndex:1,keepBuffer:2,updateWhenIdle:false}), namen:()=>new Ebene({sat:true,minNativeZoom:7,minZoom:6,maxZoom:18,zIndex:3,keepBuffer:2,updateWhenIdle:false})};
})();

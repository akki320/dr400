/* Gelände: Relief über der OSM-Grundkarte, Geländehöhe an einem Punkt und größte Höhe je Feld von 30' × 30'. Aufbau der Kacheln: siehe tools/build-gelaende.py.
   Auf dem Gerät in IndexedDB „ofm-gelaende“, Schlüssel „Stand|z/x/y“ und je fertigem Paket „Stand|P/Name“ */
(()=>{
const I=GELAENDEDATEN, SOLL=I.n+I.pakete.length, MB=I.pakete.reduce((s,p)=>s+p[1],0)/1e6, FF='-apple-system,BlinkMacSystemFont,Arial,sans-serif';
let db=null; const open=()=>db||=new Promise((ok,no)=>{const r=indexedDB.open('ofm-gelaende',1); r.onupgradeneeded=()=>r.result.createObjectStore('k'); r.onerror=()=>{db=null; no(r.error)}; r.onsuccess=()=>{const d=r.result; d.onclose=()=>{db=null}; d.onversionchange=()=>{d.close(); db=null}; ok(d)}});
const tx=async(mode,f)=>{const d=await open(); return new Promise((ok,no)=>{const t=d.transaction('k',mode), q=f(t.objectStore('k')); t.oncomplete=()=>ok(q&&q.result); t.onabort=()=>no(t.error||new Error('Speichern abgebrochen')); t.onerror=()=>{}})};
const alle=IDBKeyRange.bound(I.stand+'|',I.stand+'|\uffff'); let bereit=false;
async function pruefen(){try{bereit=await tx('readonly',s=>s.count(alle))>=SOLL}catch(e){bereit=false}}
async function laden(melde,stop){
  const da=new Set((await tx('readonly',s=>s.getAllKeys(IDBKeyRange.bound(I.stand+'|P/',I.stand+'|P/\uffff')))).map(k=>k.split('|P/')[1])); let mb=0;
  for(const [q,len] of I.pakete){if(da.has(q)){mb+=len/1e6; continue}
    let b=null; for(let t=0;!b;t++){if(stop()) return false; try{const r=await fetch(`gelaende/${I.stand}/${q}.bin`,{cache:'no-store'}); if(r.ok){b=await r.arrayBuffer(); if(b.byteLength!==len) b=null}}catch(e){} if(!b){if(t>=3) throw new Error('Das Gelände ließ sich nicht vollständig laden.'); await new Promise(f=>setTimeout(f,800*2**t))}}
    const v=new DataView(b); await tx('readwrite',s=>{for(let o=0;o<b.byteLength;){const l=v.getUint32(o+5,true); s.put(b.slice(o+9,o+9+l),`${I.stand}|${v.getUint8(o)}/${v.getUint16(o+1,true)}/${v.getUint16(o+3,true)}`); o+=9+l} s.put(1,I.stand+'|P/'+q)}); mb+=len/1e6; melde(mb,MB)}
  await pruefen(); return bereit;
}
const hol=k=>tx('readonly',s=>s.get(I.stand+'|'+k)).catch(()=>null);
/* Relief: Grau der Kachel wird zu Schatten (schwarz) und Licht (weiß) mit passender Deckung */
const Ebene=L.GridLayer.extend({createTile(p,done){
  const c=document.createElement('canvas'); c.width=c.height=256; (async()=>{
    const d=await hol(`${p.z}/${p.x}/${p.y}`); if(!d) return; const l=new DataView(d).getUint32(0,true), u=URL.createObjectURL(new Blob([d.slice(4,4+l)],{type:'image/webp'})), i=new Image();
    try{await new Promise((ok,no)=>{i.onload=ok; i.onerror=no; i.src=u})}finally{URL.revokeObjectURL(u)}
    const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(i,0,0); const m=g.getImageData(0,0,256,256), a=m.data; for(let q=0;q<a.length;q+=4){const v=a[q]-128, t=Math.abs(v)<4?0:v; a[q]=a[q+1]=a[q+2]=t>0?255:20; a[q+3]=t>0?Math.min(110,t*1.4):Math.min(120,-t*1.3)} g.putImageData(m,0,0)})().catch(()=>{}).then(()=>done(null,c)); return c}});
/* Geländehöhe in m: größter Wert in einem Feld von rund 200 m. Werte zu 5 m, aufgerundet */
const lru=new Map();
async function hoehe(ll){
  const q=L.CRS.EPSG3857.latLngToPoint(ll,10), x=Math.floor(q.x/256), y=Math.floor(q.y/256), k=`10/${x}/${y}`; let e=lru.get(k);
  if(!e){e=(async()=>{const d=await hol(k); if(!d) return null; const l=new DataView(d).getUint32(0,true), b=await new Response(new Blob([d.slice(4+l)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), h=new Int16Array(b); for(let r=0;r<128;r++) for(let i=1;i<128;i++) h[r*128+i]+=h[r*128+i-1]; return h})().catch(()=>null); lru.set(k,e); if(lru.size>12) lru.delete(lru.keys().next().value)}
  const h=await e; return h?h[Math.floor((q.y/256-y)*128)*128+Math.floor((q.x/256-x)*128)]*5:null;
}
/* Höhe je Feld wie auf der ICAO-Karte: höchstes Gelände plus 100 m, weil niedrigere Hindernisse nicht gemeldet sind, oder die höchste gemeldete Hindernisspitze. Aufgerundet auf 100 ft.
   Felder, die nicht ganz in Deutschland liegen, sind grau mit Stern: Dort fehlen ausländische Hindernisse */
let F=null, fuer=null;
function felder(O,inDE){if(fuer===O) return F; fuer=O; const H={}; for(const o of O){const k=(Math.floor(o.ll[0]*2)/2).toFixed(1)+','+(Math.floor(o.ll[1]*2)/2).toFixed(1); H[k]=Math.max(H[k]||0,o.m)}
  F=[]; for(const k in I.feld){const [a,b]=k.split(',').map(Number); let n=0; for(let i=0;i<5;i++) for(let j=0;j<5;j++) n+=inDE(a+.01+i*.12,b+.01+j*.12); if(n) F.push({a,b,ganz:n===25,ft:Math.ceil(Math.max(I.feld[k]/.3048+328,H[k]||0)/100)})} return F}
function raster(x,map,z,o,s,O,inDE,sat){
  if(z<7||z>11) return; const pr=(a,b)=>map.project([a,b],z).subtract(o); x.textBaseline='alphabetic'; x.textAlign='left';
  for(const f of felder(O,inDE)){const p=pr(f.a+.5,f.b), q=pr(f.a,f.b+.5); if(q.x<0||p.x>s.x||q.y<0||p.y>s.y) continue;
    if(z>=8){x.strokeStyle=sat?'rgba(255,255,255,.4)':'rgba(40,40,60,.35)'; x.lineWidth=.8; x.setLineDash([]); x.strokeRect(p.x,p.y,q.x-p.x,q.y-p.y)}
    const g=z<8?15:z<9?22:30, t=String(Math.floor(f.ft/10)), e=String(f.ft%10)+(f.ganz?'':'*'), c=f.ganz?'rgba(25,50,120,.8)':'rgba(95,95,105,.8)'; x.font=`700 ${g}px ${FF}`; const w=x.measureText(t).width; x.font=`700 ${Math.round(g*.66)}px ${FF}`; const w2=x.measureText(e).width, X=(p.x+q.x-w-w2)/2, Y=(p.y+q.y)/2+g*.35;
    x.lineWidth=sat?4:3; x.strokeStyle=sat?'rgba(255,255,255,.95)':'rgba(255,255,255,.75)'; x.fillStyle=c; x.font=`700 ${g}px ${FF}`; x.strokeText(t,X,Y); x.fillText(t,X,Y); x.font=`700 ${Math.round(g*.66)}px ${FF}`; x.strokeText(e,X+w,Y-g*.28); x.fillText(e,X+w,Y-g*.28)}
}
window.Gelaende={pruefen,laden,MB,hoehe,raster,get bereit(){return bereit},leer:async()=>{await tx('readwrite',s=>s.clear()); lru.clear(); bereit=false},
  feld:(ll)=>F&&F.find(f=>ll.lat>=f.a&&ll.lat<f.a+.5&&ll.lng>=f.b&&ll.lng<f.b+.5), ebene:()=>new Ebene({minNativeZoom:7,maxNativeZoom:10,minZoom:6,maxZoom:14,zIndex:2,keepBuffer:2,updateWhenIdle:false})};
})();

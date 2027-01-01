/* Satellitenbild als Grundkarte, bei Internet darüber scharfe Luftbilder, darüber Ortsnamen, Autobahnnummern und Grenzen aus osm.js. Aufbau der Kacheln: siehe tools/build-satellit.py.
   Auf dem Gerät in IndexedDB „ofm-satellit“, Schlüssel „Stand|z/x/y“ und je fertigem Paket „Stand|P/Name“ */
(()=>{
const I=SATELLITDATEN, SOLL=I.n+I.pakete.length, MB=I.pakete.reduce((s,p)=>s+p[1],0)/1e6;
let db=null; const open=()=>db||=new Promise((ok,no)=>{const r=indexedDB.open('ofm-satellit',1); r.onupgradeneeded=()=>r.result.createObjectStore('k'); r.onerror=()=>{db=null; no(r.error)}; r.onsuccess=()=>{const d=r.result; d.onclose=()=>{db=null}; d.onversionchange=()=>{d.close(); db=null}; ok(d)}});
const tx=async(mode,f)=>{const d=await open(); return new Promise((ok,no)=>{const t=d.transaction('k',mode), q=f(t.objectStore('k')); t.oncomplete=()=>ok(q&&q.result); t.onabort=()=>no(t.error||new Error('Speichern abgebrochen')); t.onerror=()=>{}})};
const alle=c=>IDBKeyRange.bound(c+'|',c+'|\uffff');
let stand=null, teil=0; // stand: auf dem Gerät vollständig vorhandene Fassung. Bis eine neue ganz da ist, bleibt die alte in Gebrauch
async function pruefen(){
  stand=null; teil=0; try{const n=await tx('readonly',s=>s.count(alle(I.stand))); if(n>=SOLL){stand=I.stand; return} teil=n/SOLL;
    const k=await tx('readonly',s=>s.getAllKeys(IDBKeyRange.bound('','\uffff'),1)); if(k[0]&&k[0].split('|')[0]!==I.stand) stand=k[0].split('|')[0]}catch(e){}
}
async function laden(melde,stop){
  const da=new Set((await tx('readonly',s=>s.getAllKeys(IDBKeyRange.bound(I.stand+'|P/',I.stand+'|P/\uffff')))).map(k=>k.split('|P/')[1])), rest=I.pakete.filter(p=>!da.has(p[0])); let i=0, err=null, mb=MB-rest.reduce((s,p)=>s+p[1],0)/1e6; melde(mb,MB);
  const hol=async([q,len])=>{for(let t=0;;t++){let r=null; try{r=await fetch(`satellit/${I.stand}/${q}.bin`,{cache:'no-store'}); if(r.ok){const b=await r.arrayBuffer(); if(b.byteLength===len) return b}}catch(e){}
    if(t>=3||stop()) throw new Error(r?'Das Satellitenbild ließ sich nicht vollständig laden.':'Die Verbindung ist unterbrochen.'); await new Promise(f=>setTimeout(f,800*2**t))}};
  await Promise.all([1,2,3].map(async()=>{while(i<rest.length&&!err&&!stop()){const p=rest[i++]; try{const b=await hol(p), v=new DataView(b);
    await tx('readwrite',s=>{for(let o=0;o<b.byteLength;){const l=v.getUint32(o+5,true); s.put(b.slice(o+9,o+9+l),`${I.stand}|${v.getUint8(o)}/${v.getUint16(o+1,true)}/${v.getUint16(o+3,true)}`); o+=9+l} s.put(1,I.stand+'|P/'+p[0])}); mb+=p[1]/1e6; melde(mb,MB)}catch(e){err||=e}}}));
  if(err&&!stop()) throw err; const alt=stand; await pruefen(); if(stand===I.stand&&alt&&alt!==I.stand) await tx('readwrite',s=>s.delete(alle(alt))); return stand===I.stand;
}
async function bild(k){const d=await tx('readonly',s=>s.get(stand+'|'+k)); if(!d) return null; const u=URL.createObjectURL(new Blob([d],{type:'image/webp'})), i=new Image(); i.src=u; try{await i.decode()}finally{URL.revokeObjectURL(u)} return i}
/* Die Kacheln haben 512 Bildpunkte. Stufe 11 ist nicht gespeichert, sie entsteht aus vier Kacheln der Stufe 12 */
const Ebene=L.GridLayer.extend({createTile(p,done){
  const c=document.createElement('canvas'), g=c.getContext('2d'); c.width=c.height=512; g.fillStyle='#264254'; g.imageSmoothingQuality='high';
  const teile=p.z===11?[[0,0],[1,0],[0,1],[1,1]].map(async([a,b])=>{const i=await bild(`12/${p.x*2+a}/${p.y*2+b}`); if(i) g.drawImage(i,a*256,b*256,256,256)}):[bild(`${p.z}/${p.x}/${p.y}`).then(i=>i&&g.drawImage(i,0,0))];
  Promise.all(teile).then(()=>done(null,c),e=>done(e,c)); return c}});
/* Scharfe Luftbilder der Landesvermessungen, nur mit Internet, zusammengestellt von VersaTiles (Kacheln mit 512 Bildpunkten, in Deutschland bis Stufe 17).
   Nutzungsregeln: https://versatiles.org/terms/ – nichts auf Vorrat laden, bei Status 429 warten. Gespeicherte Gebiete (luftbild.js) gehen vor. Fehlt eine Kachel, hilft die nächste gröbere ab Stufe 11, sonst bleibt das gespeicherte Bild sichtbar */
const WEB='https://tiles.versatiles.org/tiles/satellite-raster/'; let ruhe=0;
const Scharf=L.GridLayer.extend({
  createTile(p,done){
    const el=document.createElement('div'), ab=new AbortController(); el.className='kachel'; el.style.overflow='hidden'; el.stopp=()=>ab.abort();
    (async()=>{let netz=navigator.onLine!==false; for(let d=0;d<7&&p.z-d>=Math.min(p.z,11);d++){
      const n=2**d, k=`${p.z-d}/${Math.floor(p.x/n)}/${Math.floor(p.y/n)}`, da=await Luftbild.hol(k), zeig=async b=>{const u=URL.createObjectURL(b), i=new Image(); i.alt=''; i.src=u; try{await i.decode()}finally{URL.revokeObjectURL(u)}
        i.style.cssText=`position:absolute;width:${n*100}%;height:${n*100}%;left:${-(p.x%n)*100}%;top:${-(p.y%n)*100}%;right:auto;bottom:auto`; el.append(i)};
      if(da) return await zeig(new Blob([da],{type:'image/webp'})); if(ab.signal.aborted) return; if(!netz||d>3||Date.now()<ruhe) continue;
      let r; try{r=await fetch(WEB+k,{signal:ab.signal,credentials:'omit'})}catch(e){netz=false; continue} // im Flug meldet das Gerät oft Netz, obwohl nichts ankommt
      if(r.status===429||r.status===503){const s=Math.min(300,Math.max(5,+r.headers.get('Retry-After')||30)); if(Date.now()>=ruhe){ruhe=Date.now()+s*1000; setTimeout(()=>{if(this._map) this.redraw()},s*1000+500)} continue}
      if(r.status===404) continue; if(!r.ok) return;
      return await zeig(await r.blob())}})().catch(()=>{}).then(()=>done(null,el)); return el}});
window.Satellit={pruefen,laden,MB,jahr:I.jahr,get bereit(){return !!stand},get aktuell(){return stand===I.stand},get teil(){return teil},
  hat:k=>tx('readonly',s=>s.getKey(stand+'|'+k.replace(/^11\/(\d+)\/(\d+)$/,(m,x,y)=>`12/${x*2}/${y*2}`))).then(Boolean,()=>false),leer:async()=>{await tx('readwrite',s=>s.clear()); await pruefen()},
  ebene:()=>new Ebene({minNativeZoom:7,maxNativeZoom:12,minZoom:6,maxZoom:18,zIndex:1,keepBuffer:2,updateWhenIdle:false}),
  scharf:()=>new Scharf({minNativeZoom:7,maxNativeZoom:17,minZoom:stand?11:6,maxZoom:18,zIndex:2,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false}).on('tileunload',e=>e.tile.stopp())};
})();

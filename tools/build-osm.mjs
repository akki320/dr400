/* Erzeugt die OpenStreetMap-Grundkarte der Karten-App: karte/osm/<Stand>/*.bin (Kachelpakete) und karte/orte.js (Ortsnamen).
   Quelle: Tagesstand von Protomaps (OpenStreetMap-Daten, ODbL). Die Kachelserver von OpenStreetMap erlauben kein Laden auf Vorrat, deshalb dieser Weg.
   Vorher: pmtiles extract https://build.protomaps.com/JJJJMMTT.pmtiles de12.pmtiles --bbox=5.2,46.9,15.6,55.4 --maxzoom=12
           npm i pmtiles @mapbox/vector-tile pbf
   Aufruf: node tools/build-osm.mjs de12.pmtiles JJJJMMTT
   Aufbau eines Pakets: je Kachel uint8 z, uint16 x, uint16 y, uint32 Länge, dann deflate-raw. Inhalt: Folge aus Klasse (uint8), Anzahl und Linien (Punktzahl, dann Zickzack-Differenzen als Varint) im Raster 2048;
   Klassen ab 30 sind Beschriftungen: x, y, Textlänge, UTF-8. */
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import {createRequire} from 'module';
const req=createRequire(path.resolve(process.argv[2])), {PMTiles}=req('pmtiles'), {VectorTile}=req('@mapbox/vector-tile'), pb=req('pbf'), Pbf=pb.PbfReader||pb.default||pb;
const root=path.join(import.meta.dirname,'..'), stand=process.argv[3], out=path.join(root,'karte/osm',stand); fs.rmSync(path.join(root,'karte/osm'),{recursive:true,force:true}); fs.mkdirSync(out,{recursive:true});
class Datei{constructor(p){this.f=fs.openSync(p)} getKey(){return 'd'} async getBytes(o,l){const b=Buffer.alloc(l); fs.readSync(this.f,b,0,l,o); return {data:b.buffer.slice(b.byteOffset,b.byteOffset+l)}}}
const pm=new PMTiles(new Datei(process.argv[2])), w={}; new Function('window',fs.readFileSync(path.join(root,'karte/gebiet.js'),'utf8'))(w);
const ROAD={motorway:15,motorway_link:19,trunk:14,trunk_link:19,primary:13,primary_link:19,secondary:12,secondary_link:19,tertiary:11}, LAND={residential:1,industrial:2,commercial:2,forest:3,wood:3,park:4,cemetery:4,golf_course:4,allotments:4,meadow:4,grassland:4,military:5};
function klasse(n,p,z){
  if(n==='landuse'){const k=LAND[p.kind]; return k===4&&z<10||p.kind==='meadow'&&z<12?0:k}
  if(n==='water') return 7;
  if(n==='roads'){if(p.kind==='rail') return p.kind_detail==='rail'&&!p.service?10:0; if(p.kind==='aeroway') return p.kind_detail==='runway'?16:0; const k=ROAD[p.kind_detail]; return k===11&&z<11||k===12&&z<9||k===19&&z<11?0:k}
  if(n==='boundaries') return p.kind==='country'?17:p.kind==='region'?18:0; return 0;
}
/* Vereinfachen (Douglas-Peucker) im Raster 2048 */
function duenn(p,t){if(p.length<3) return p; const keep=new Uint8Array(p.length); keep[0]=keep[p.length-1]=1; const st=[[0,p.length-1]]; while(st.length){const [a,b]=st.pop(); let m=0,i=-1; const dx=p[b][0]-p[a][0], dy=p[b][1]-p[a][1], l=Math.hypot(dx,dy);
  for(let k=a+1;k<b;k++){const d=l?Math.abs(dx*(p[a][1]-p[k][1])-dy*(p[a][0]-p[k][0]))/l:Math.hypot(p[k][0]-p[a][0],p[k][1]-p[a][1]); if(d>m){m=d; i=k}} if(m>t){keep[i]=1; st.push([a,i],[i,b])}} return p.filter((_,i)=>keep[i])}
const flaeche=p=>{let s=0; for(let i=0,j=p.length-1;i<p.length;j=i++) s+=(p[j][0]-p[i][0])*(p[j][1]+p[i][1]); return Math.abs(s/2)};
const vi=(a,n)=>{while(n>127){a.push(n&127|128); n>>>=7} a.push(n)}, zz=n=>n<<1^n>>31;
const ORTE=new Map(), RANG={city:0,town:1,village:2};
function kachel(buf,z,x,y){
  const t=new VectorTile(new Pbf(new Uint8Array(buf))), K={}, T=[], poly=k=>k<8;
  for(const n of ['landuse','water','roads','boundaries']){const l=t.layers[n]; if(!l) continue;
    for(let i=0;i<l.length;i++){const f=l.feature(i), p=f.properties; let k=klasse(n,p,z); if(!k||f.type===1) continue; if(n==='water'&&f.type===2) k=p.kind==='canal'?9:p.kind==='river'?8:0; if(!k||poly(k)!==(f.type===3)) continue;
      const s=2048/l.extent; let lang=[0]; for(const r of f.loadGeometry()){let q=[]; for(const c of r){const u=Math.round(c.x*s), v=Math.round(c.y*s), e=q[q.length-1]; if(!e||e[0]!==u||e[1]!==v) q.push([u,v])} q=duenn(q,poly(k)?1.3:.8); if(q.length<(poly(k)?4:2)||poly(k)&&flaeche(q)<(z<11?40:24)) continue; (K[k]||=[]).push(q);
        const in_=q.filter(c=>c[0]>120&&c[0]<1928&&c[1]>80&&c[1]<1968); if(in_.length>lang[0]) lang=[in_.length,in_[in_.length>>1]]}
      const ref=k===15||k===14||k===13?(p.ref||'').split(';')[0].replace(/\s+/g,' '):'', nam=(k===8||k===9||k===7&&p.kind==='lake')&&z>=9?p['name:de']||p.name:'';
      if(lang[1]&&ref&&/^[AB] ?\d+/.test(ref)) T.push([k===15?30:31,...lang[1],ref.replace(/^([AB]) ?/,k===15?'A ':'$1 ')]); if(lang[1]&&nam&&nam.length<26&&lang[0]>3) T.push([32,...lang[1],nam])}}
  if(z===12&&t.layers.places){const l=t.layers.places; for(let i=0;i<l.length;i++){const f=l.feature(i), p=f.properties, r=RANG[p.kind_detail]; if(r===undefined||!p.name) continue; const c=f.loadGeometry()[0][0], e=l.extent; if(c.x<0||c.y<0||c.x>=e||c.y>=e) continue; const n=2**z, lo=(x+c.x/e)/n*360-180, la=Math.atan(Math.sinh(Math.PI*(1-2*(y+c.y/e)/n)))*180/Math.PI;
    ORTE.set(`${p.name}|${la.toFixed(2)}|${lo.toFixed(2)}`,[p['name:de']||p.name,la,lo,r,p.population||0])}}
  const a=[]; for(const k in K){a.push(+k); vi(a,K[k].length); for(const q of K[k]){vi(a,q.length); let u=0,v=0; for(const c of q){vi(a,zz(c[0]-u)); vi(a,zz(c[1]-v)); [u,v]=c}}}
  const seen=new Set(); for(const [k,u,v,s] of T){const id=k+s; if(seen.has(id)) continue; seen.add(id); const b=Buffer.from(s); a.push(k); vi(a,u); vi(a,v); vi(a,b.length); a.push(...b)}
  return zlib.deflateRawSync(Buffer.from(a),{level:9});
}
const pak=new Map(); let n=0, sum={};
for(let z=7;z<=12;z++){const d=2**(12-z), S=new Set(); for(const y in w.GEBIET){const [a,b]=w.GEBIET[y]; for(let x=Math.floor(a/d);x<=Math.floor(b/d);x++) S.add(x+'/'+Math.floor(y/d))}
  for(const s of S){const [x,y]=s.split('/').map(Number), r=await pm.getZxy(z,x,y), b=r?kachel(r.data,z,x,y):Buffer.from(zlib.deflateRawSync(Buffer.alloc(0))), h=Buffer.alloc(9); h[0]=z; h.writeUInt16LE(x,1); h.writeUInt16LE(y,3); h.writeUInt32LE(b.length,5);
    const q=z<10?'g':`${x>>z-8}-${y>>z-8}`; if(!pak.has(q)) pak.set(q,[]); pak.get(q).push(h,b); n++; sum[z]=(sum[z]||0)+b.length}}
const L=[]; for(const [q,b] of pak){const B=Buffer.concat(b); fs.writeFileSync(path.join(out,q+'.bin'),B); L.push([q,B.length])}
const O=[...ORTE.values()].sort((a,b)=>a[3]-b[3]||b[4]-a[4]);
fs.writeFileSync(path.join(root,'karte/orte.js'),`// Ortsnamen und Liste der Kachelpakete der OSM-Grundkarte. © OpenStreetMap contributors, ODbL 1.0. Erzeugt mit tools/build-osm.mjs\nwindow.OSMKARTE={stand:'${stand}',n:${n},pakete:${JSON.stringify(L)}};\n// Name;Breite;Länge;Rang (0 Großstadt, 1 Stadt, 2 Dorf), nach Größe sortiert\nwindow.ORTE=${JSON.stringify(O.map(o=>`${o[0].replace(/;/g,',')};${o[1].toFixed(4)};${o[2].toFixed(4)};${o[3]}`).join('\n'))};\n`);
console.log(n,'Kacheln,',L.length,'Pakete,',(L.reduce((s,l)=>s+l[1],0)/1e6).toFixed(1),'MB, größtes',Math.max(...L.map(l=>l[1])),'je Stufe',JSON.stringify(sum),'Orte',O.length,[0,1,2].map(r=>O.filter(o=>o[3]===r).length));

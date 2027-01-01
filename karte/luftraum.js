/* Lufträume, Funkfeuer, Meldepunkte und Hubschrauberlandeplätze aus den Daten der DFS (luftraumdaten.js). Flächen und Linien liegen in Kacheln,
   Beschriftungen und Zeichen werden in der Ebene aus hindernisse.js gezeichnet, damit sie immer im Bild und gerade stehen. */
(()=>{
const D=LUFTRAUMDATEN, tag=s=>Date.parse(s+'T00:00Z'), R2=Math.PI/180, FF='-apple-system,BlinkMacSystemFont,Arial,sans-serif';
const B='#1f4b82', ROT='#c3141b';
/* ab: Zoomstufe, f: Fläche, l: Linie, w: Breite, s: Strichelung, b: Band innen */
const ST={e:{ab:9,w:0},fis:{ab:8,l:'#222',w:1.1,s:[1.5,3.5]},gld:{ab:10,l:'#4a4a4a',w:1.1,s:[7,4]},rmz:{ab:8,f:'rgba(0,95,215,.07)',l:'#0a62c9',w:1.8,s:[9,5]},tmz:{ab:8,l:'#26262b',w:1.7,s:[13,4,2,4]},atz:{ab:9,f:'rgba(0,95,215,.05)',l:'#0a62c9',w:1.6,s:[4,4]},
  dk:{ab:7,l:B,w:2.4,b:'rgba(31,75,130,.2)'},c:{ab:7,l:B,w:2.6,b:'rgba(31,75,130,.3)'},ctr:{ab:7,f:'rgba(255,45,45,.17)',l:B,w:2.8,s:[12,7]},d:{ab:7,f:'rgba(195,20,27,.05)',l:ROT,w:1.8,s:[8,5],b:'rgba(195,20,27,.2)'},r:{ab:7,f:'rgba(195,20,27,.07)',l:ROT,w:2,b:'rgba(195,20,27,.3)'}};
const ORDNUNG=Object.keys(ST), NAME={ctr:'Kontrollzone',c:'Luftraum C',dk:'Luftraum D',e:'Luftraum E',tmz:'TMZ (Transponderpflicht)',rmz:'RMZ (Funkpflicht)',atz:'ATZ',r:'Flugbeschränkungsgebiet',d:'Gefahrengebiet',gld:'Segelflugsektor',pja:'Fallschirmsprunggebiet',acr:'Kunstflugraum',uav:'Modellflug',x:'Laser oder Gasabblasen',fis:'Fluginformation'};
let key='', st=-1, F=[], P=[]; // F: Flächen, P: Punkte
function stand(){
  let i=0; D.stand.forEach((s,k)=>{if(tag(s)<=Date.now()) i=k}); const j=Strecken.akt(); if(i+','+j===key) return false; key=i+','+j; st=i; F=[]; P=[];
  for(const [d] of [...D.d.filter(e=>e[1]>>i&1),...OFMDATEN.l.filter(e=>e[1]>>j&1)]){ if(!d.g){const q=L.CRS.EPSG3857.latLngToPoint(L.latLng(...d.p),0); P.push({...d,x:q.x,y:q.y}); continue}
    const z=d.g.split(',').map(Number), a=new Float64Array(z.length); let u=0, v=0, x0=1e9, y0=1e9, x1=-1e9, y1=-1e9; // Weltkoordinaten der Stufe 0
    for(let k=0;k<z.length;k+=2){u+=z[k]; v+=z[k+1]; const s=Math.sin(u/1e5*R2), x=(v/1e5+180)/360*256, y=(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256; a[k]=x; a[k+1]=y; x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y)}
    const ft=h=>h==='GND'?0:h.startsWith('FL')?h.slice(2)*100:parseInt(h); const o={...d,a,x0,y0,x1,y1,uf:ft(d.u)};
    if(['pja','acr','uav','x'].includes(d.k)) P.push({...o,x:(x0+x1)/2,y:(y0+y1)/2}); else F.push(o)}
  F.sort((a,b)=>ORDNUNG.indexOf(a.k)-ORDNUNG.indexOf(b.k)||b.uf-a.uf); return true;
}
const innen=(a,x,y)=>{let c=false; for(let i=0,j=a.length-2;i<a.length;j=i,i+=2) if(a[i+1]>y!==a[j+1]>y&&x<(a[j]-a[i])*(y-a[i+1])/(a[j+1]-a[i+1])+a[i]) c=!c; return c};
const rand=(a,x,y)=>{let m=1e9; for(let i=2;i<a.length;i+=2){const dx=a[i]-a[i-2], dy=a[i+1]-a[i-1], t=Math.max(0,Math.min(1,((x-a[i-2])*dx+(y-a[i-1])*dy)/(dx*dx+dy*dy||1))), u=a[i-2]+t*dx-x, v=a[i-1]+t*dy-y; m=Math.min(m,u*u+v*v)} return Math.sqrt(m)};
const CD=o=>o.k==='c'||o.k==='dk', hoch=o=>o.uf>=(o.q?5500:6500); // weit über dem üblichen Sichtflug, deshalb zarter
/* Nur per NOTAM aktive und hohe Gebiete: dünne Linie ohne Fläche */
const zart=o=>hoch(o)&&CD(o)||(o.k==='r'||o.k==='d')&&(o.nt||o.uf>=5000||o.y&&o.y!=='P');
const sicht=(o,z)=>z>=ST[o.k].ab&&!(zart(o)&&z<9);
/* Ab Stufe 15 sind die Umrisse so lang, dass gestrichelte Linien den Browser aufhalten. Dort nur die Stücke in der Nähe der Kachel zeichnen, das Strichmuster läuft über die ganze Länge durch */
function linie(x,q,a,f,X,Y,nah){
  if(!nah) return x.stroke(q); let weg=0; const n=a.length, L0=-30, L1=286;
  for(let i=0;i<n;i+=2){const ax=a[i]*f-X, ay=a[i+1]*f-Y, dx=a[(i+2)%n]*f-X-ax, dy=a[(i+3)%n]*f-Y-ay, l=Math.hypot(dx,dy); let s=0, e=1;
    for(const [p,d] of [[ax,dx],[ay,dy]]){if(Math.abs(d)<1e-9){if(p<L0||p>L1) e=-1; continue} const u=(L0-p)/d, v=(L1-p)/d; s=Math.max(s,Math.min(u,v)); e=Math.min(e,Math.max(u,v))}
    if(s<e){x.lineDashOffset=weg+s*l; x.beginPath(); x.moveTo(ax+dx*s,ay+dy*s); x.lineTo(ax+dx*e,ay+dy*e); x.stroke()} weg+=l}
  x.lineDashOffset=0;
}
const Ebene=L.GridLayer.extend({createTile(p){
  const c=document.createElement('canvas'), r=Math.min(3,Math.max(1,devicePixelRatio||1)), sat=this.options.sat, x=c.getContext('2d'), f=2**p.z, nah=p.z>14, X=p.x*256, Y=p.y*256, k=p.z<8?.55:p.z<9?.7:p.z<10?.85:1; c.width=c.height=256*r; x.scale(r,r); x.lineJoin='round';
  for(const o of F){if(!sicht(o,p.z)||o.x1*f<X-9||o.x0*f>X+265||o.y1*f<Y-9||o.y0*f>Y+265) continue;
    const q=new Path2D(), s=ST[o.k], a=o.a; for(let i=0;i<a.length;i+=2) q.lineTo(a[i]*f-X,a[i+1]*f-Y); q.closePath(); const h=zart(o);
    if(s.f&&!h){x.fillStyle=s.f; x.fill(q)}
    if(o.k==='e'||s.b&&!h){x.save(); x.clip(q); x.setLineDash([]); if(o.k==='e') for(const w of [5,10,15]){x.strokeStyle=o.uf<=1000?'rgba(196,50,150,.14)':'rgba(70,120,190,.12)'; x.lineWidth=w*k; linie(x,q,a,f,X,Y,nah)} else{x.lineWidth=18*k; if(sat){x.strokeStyle='rgba(255,255,255,.3)'; linie(x,q,a,f,X,Y,nah)} x.strokeStyle=s.b; linie(x,q,a,f,X,Y,nah)} x.restore()}
    if(s.w){if(sat){x.setLineDash([]); x.strokeStyle=h?'rgba(255,255,255,.45)':'rgba(255,255,255,.75)'; x.lineWidth=((h?1.3:s.w)+2.2)*k; linie(x,q,a,f,X,Y,nah)} x.strokeStyle=s.l; // Auf dem dunklen Satellitenbild hell unterlegt
      x.globalAlpha=h?.65:1; x.lineWidth=(h?1.3:s.w)*k; x.setLineDash((h&&!CD(o)?[10,5]:s.s||[]).map(v=>v*k)); linie(x,q,a,f,X,Y,nah); x.globalAlpha=1}}
  return c}});
/* ---------- Beschriftung ---------- */
const kenn=o=>o.q?(o.n.match(/^([A-Z]{2} [RDP] ?\d+\w*|[A-Z-]+ \d+\w*)/)||[o.n.split(' ')[0]])[0]:o.i.replace(/^ED([RD])/,'ED-$1 '), LAND={LOVV:'Österreich',LKAA:'Tschechien',LSAS:'Schweiz',EPWW:'Polen',LF:'Frankreich',EBBU:'Belgien oder Luxemburg',EHAA:'Niederlande',EKDK:'Dänemark'}, YN={P:'Luftsperrgebiet',TRA:'Zeitweilig reserviertes Gebiet (TRA)',TSA:'Zeitweilig abgesondertes Gebiet (TSA)',CBA:'Grenzüberschreitendes Gebiet (CBA)'};
const kurz=h=>h.replace('FL999','UNL').replace(' MSL','').replace(/^(\d+) GND$/,'$1 GND'), ort=n=>n.replace(/\/[A-ZÄÖÜ -]+$/,'');
function inhalt(o,z){ // [Zeilen, Farbe, Buchstabe]
  const h=[kurz(o.o),kurz(o.u)];
  if(o.k==='c'||o.k==='dk') return {b:o.c||(o.k==='c'?'C':'D'),h};
  if(o.k==='ctr') return {b:o.c||'D',t:['CTR '+o.n.replace(/ SECTOR /,' '),[kurz(o.o)+' / GND',o.f&&o.f[0][0],o.t==='HX'&&'HX'].filter(Boolean).join('  ')],f:B};
  if(o.k==='r'||o.k==='d') return {t:[kenn(o),h.join(' / ')+(o.nt?' NOTAM':'')],f:ROT};
  if(o.k==='tmz'||o.k==='rmz'||o.k==='atz') return {t:[o.k.toUpperCase()+(o.t==='HX'?' HX':''),h.join(' / ')],f:o.k==='tmz'?'#26262b':'#0a4fa5'};
  if(o.k==='gld') return {t:[ort(o.n)+' GLDR',h.join(' / ')],f:'#4a4a4a',d:1};
  if(o.k==='fis') return o.f?{t:['LANGEN INFORMATION'.replace('LANGEN',(o.f[0][1]||'LANGEN').split(' ')[0]),o.f[0][0]],f:'#222',d:1}:null;
  return null;
}
const AB={ctr:9,r:9,d:9,c:9,dk:9,tmz:10,rmz:10,atz:10,gld:11,fis:9}, RANG=['ctr','r','d','c','dk','rmz','tmz','atz','gld','fis'];
const trifft=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
/* Je Luftraum eine Beschriftung im Bild: ein fester Rasterpunkt innerhalb der Fläche, möglichst weit vom Rand und frei von Hindernissen */
function setzen(x,z,o,s,sperr,hind){
  const aus=[], f=2**z, belegt=[...sperr], g=z>=11?11:10;
  for(const a of F.filter(a=>z>=AB[a.k]&&sicht(a,z)).sort((a,b)=>RANG.indexOf(a.k)-RANG.indexOf(b.k)||a.uf-b.uf)){
    const x0=Math.max(a.x0*f,o.x), x1=Math.min(a.x1*f,o.x+s.x), y0=Math.max(a.y0*f,o.y), y1=Math.min(a.y1*f,o.y+s.y); if(x1-x0<12||y1-y0<12||Math.max((a.x1-a.x0),(a.y1-a.y0))*f<(a.k==='r'||a.k==='ctr'?22:44)) continue;
    const t=inhalt(a,z); if(!t) continue; let w, h;
    if(t.h){x.font=`600 ${g}px ${FF}`; w=Math.max(...t.h.map(q=>x.measureText(q).width))+28; h=2*g+9} else{x.font=`700 ${g}px ${FF}`; w=Math.max(...t.t.map(q=>x.measureText(q).width))+8; h=t.t.length*(g+2)+4}
    const S=Math.max(20,Math.min(56,Math.sqrt((x1-x0)*(y1-y0)/160))), K=[]; for(let u=Math.ceil(x0/S)*S;u<=x1;u+=S) for(let v=Math.ceil(y0/S)*S;v<=y1;v+=S) K.push([u,v]); if((a.x1-a.x0)*f<150) K.push([(a.x0+a.x1)/2*f,(a.y0+a.y1)/2*f]);
    let best=null; for(const [u,v] of K){const k=[u-w/2-o.x,v-h/2-o.y,w,h]; if(k[0]<4||k[1]<4||k[0]+w>s.x-4||k[1]+h>s.y-4||!innen(a.a,u/f,v/f)||belegt.some(e=>trifft(k,e))) continue;
      const q=Math.min(rand(a.a,u/f,v/f)*f,60)-14*hind.filter(e=>e.x>k[0]-8&&e.x<k[0]+w+8&&e.y>k[1]&&e.y<k[1]+h+18).length; if(!best||q>best.q) best={q,k}}
    if(!best||best.q<-40) continue; belegt.push(best.k); aus.push({k:best.k,t,g});
  }
  return aus;
}
const kontur=(x,t,a,b,f,w=3)=>{x.lineWidth=w; x.strokeStyle='rgba(255,255,255,.92)'; x.strokeText(t,a,b); x.fillStyle=f; x.fillText(t,a,b)};
function schilder(x,A){x.textBaseline='middle'; x.setLineDash([]); for(const {k:[a,b,w,h],t,g} of A){x.textAlign='center';
  if(t.h){x.fillStyle='rgba(255,255,255,.88)'; x.strokeStyle=B; x.lineWidth=1; x.beginPath(); x.rect(a,b,w,h); x.fill(); x.stroke(); x.fillStyle=B; x.fillRect(a,b,16,h); x.fillStyle='#fff'; x.font=`700 ${g+1}px ${FF}`; x.fillText(t.b,a+8,b+h/2+.5); x.font=`600 ${g}px ${FF}`; x.fillStyle='#111'; const m=a+16+(w-16)/2; x.fillText(t.h[0],m,b+g/2+2.5); x.fillText(t.h[1],m,b+h-g/2-1.5); x.beginPath(); x.moveTo(a+20,b+h/2); x.lineTo(a+w-4,b+h/2); x.stroke()}
  else t.t.forEach((q,i)=>{x.font=`${i||t.d?600:700} ${g}px ${FF}`; kontur(x,q,a+w/2,b+2+(g+2)*(i+.5),t.f,3.5)})} x.textAlign='left'}
/* ---------- Zeichen ---------- */
const PAB={nav:9,vrp:10,hel:11,pja:10,acr:11,uav:12,x:11};
function punkte(x,z,o,s){const f=2**z, out=[]; for(const p of P){if(z<PAB[p.k]||p.ty==='DME'&&z<11) continue; const a=p.x*f-o.x-(p.k==='pja'?17:0), b=p.y*f-o.y; if(a>-20&&b>-20&&a<s.x+20&&b<s.y+20) out.push({p,x:a,y:b})} return out}
function zeichen(x,L,z,belegt){
  x.textBaseline='middle'; x.textAlign='center'; x.setLineDash([]);
  for(const {p,x:a,y:b} of L){const q=new Path2D(); let f='#111', w=1.6, fill='rgba(255,255,255,.85)';
    if(p.k==='vrp'){f='#16168f'; q.moveTo(a,b-7); q.lineTo(a+7,b+5); q.lineTo(a-7,b+5); q.closePath(); fill=f}
    else if(p.k==='hel'){f='#0b7fa8'; q.arc(a,b,6.5,0,7); fill='#fff'}
    else if(p.k==='nav'){if(p.ty.startsWith('NDB')){f='#7a2a7a'; q.arc(a,b,5.5,0,7)} else if(p.ty==='DME'||p.ty==='TACAN') q.rect(a-5,b-5,10,10); else{for(let i=0;i<6;i++) q.lineTo(a+7.5*Math.cos(i*Math.PI/3),b+7.5*Math.sin(i*Math.PI/3)); q.closePath(); if(p.ty!=='VOR') q.rect(a-7.5,b-6.5,15,13)}}
    else if(p.k==='pja'){f='#8a1f8a'; q.arc(a,b-2,7,Math.PI,0); q.closePath(); q.moveTo(a-7,b-2); q.lineTo(a,b+8); q.lineTo(a+7,b-2)}
    else{f='#5c5c66'; q.arc(a,b,6.5,0,7)}
    x.strokeStyle='#fff'; x.lineWidth=w+2.4; x.stroke(q); x.fillStyle=fill; x.fill(q); x.strokeStyle=f; x.lineWidth=w; x.stroke(q);
    if('hel acr uav x'.includes(p.k)){x.font=`700 9px ${FF}`; x.fillStyle=f; x.fillText({hel:'H',acr:'K',uav:'M',x:'!'}[p.k],a,b+.5)}
    if(p.k==='nav'){x.fillStyle=f; x.beginPath(); x.arc(a,b,1.6,0,7); x.fill()}
    const t=p.k==='vrp'?[p.i]:p.k==='nav'&&p.ty!=='DME'?(z>=10?[p.i,p.q||'CH '+p.ch]:[p.i]):null; if(!t) continue; const g=p.k==='vrp'?12:10; x.font=`700 ${g}px ${FF}`; const W=Math.max(...t.map(q=>x.measureText(q).width))+4, H=t.length*(g+1)+2;
    const k=[[a+9,b-H/2,W,H],[a-9-W,b-H/2,W,H],[a-W/2,b-10-H,W,H],[a-W/2,b+9,W,H]].find(k=>!belegt.some(e=>trifft(k,e))); if(!k) continue; belegt.push(k); t.forEach((q,i)=>kontur(x,q,k[0]+W/2,k[1]+1+(g+1)*(i+.5),f,3.5))}
  x.textAlign='left';
}
/* ---------- Antippen ---------- */
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])), lang=h=>h==='GND'?'Boden':h==='FL999'?'unbegrenzt':/^FL/.test(h)?h:h.replace(/^(\d+)/,n=>(+n).toLocaleString('de-DE')+' ft').replace('GND','über Grund');
const hx=t=>t==='H24'?'Tag und Nacht':t.replace(/^HX/,'zeitweise aktiv (HX), Zustand über Funk erfragen').replace(/\bSR\b/g,'Sonnenaufgang').replace(/\bSS\b/g,'Sonnenuntergang');
const eintrag=o=>`<b>${esc(!o.q&&(o.k==='r'||o.k==='d')?o.i.replace(/^ED([RD])/,'ED-$1 ')+' '+o.n:o.k==='fis'?(o.f?o.f[0][1]:'Fluginformation'):o.k==='x'?'Laser oder Gas: '+ort(o.n):['pja','acr','uav','gld'].includes(o.k)?ort(o.n):o.n)}</b><br>${YN[o.y]||(CD(o)?'Luftraum '+(o.c||(o.k==='c'?'C':'D')):NAME[o.k]+(o.c?', Klasse '+o.c:''))}${o.k==='fis'?'':`<br>${lang(o.u)} bis ${lang(o.o)}`}${o.nt?'<br>nur nach Ankündigung per NOTAM aktiv':''}${o.t&&o.k!=='fis'?`<br>${esc(hx(o.t))}`:''}${o.f?'<br>'+o.f.map(f=>`${f[0]} ${esc(f[1])}`).join('<br>'):''}${o.h&&o.k!=='fis'?`<br><small>${esc(o.h)}</small>`:''}${o.q?`<br><small>${LAND[o.q]}. open flightmaps, nicht amtlich</small>`:''}`;
const NAVT={VOR_DME:'VOR/DME',NDB_DME:'NDB/DME'};
const punkt=p=>p.k==='vrp'?`<b>${esc(p.a?p.n:p.i)}</b><br>Meldepunkt${p.a?' '+p.a:''}`:p.k==='hel'?`<b>${esc([p.i,p.n].filter(Boolean).join(' '))}</b><br>Hubschrauberlandeplatz`:p.k==='nav'?`<b>${esc(p.i)} ${esc(p.n)}</b><br>${NAVT[p.ty]||p.ty}${p.q?' '+p.q+(p.ty.startsWith('NDB')?' kHz':' MHz'):''}${p.ch?`, Kanal ${p.ch}`:''}`:eintrag(p);
window.Luftraum={
  stand, ebene:sat=>{stand(); return new Ebene({sat,minNativeZoom:7,minZoom:6,maxZoom:18,zIndex:4,keepBuffer:2,updateWhenIdle:false})}, punkte, zeichen, setzen, schilder,
  inDE(la,lo){const q=L.CRS.EPSG3857.latLngToPoint(L.latLng(la,lo),0); return F.some(o=>o.k==='fis'&&q.x>=o.x0&&q.x<=o.x1&&q.y>=o.y0&&q.y<=o.y1&&innen(o.a,q.x,q.y))},
  tipp(map,ev,L_,V){ // Zeichen zuerst, sonst alle Lufträume an dieser Stelle von unten nach oben
    const auf=(ll,h)=>{L.popup({offset:[0,-6],maxWidth:290,maxHeight:340,autoPanPaddingTopLeft:[10,70],autoPanPaddingBottomRight:[72,60]}).setLatLng(ll).setContent(h).openOn(map); return true}, VS=Strecken.tipp(map,ev,V);
    const z=map.getZoom(), q=map.project(ev.latlng,z), f=2**z; let best=null, d=18; for(const e of L_||[]){const k=Math.hypot(e.p.x*f-(e.p.k==='pja'?17:0)-q.x,e.p.y*f-q.y); if(k<d){d=k; best=e.p}} if(best) return auf(map.unproject([best.x*f,best.y*f],z),punkt(best));
    const X=q.x/f, Y=q.y/f, T=F.filter(o=>X>=o.x0&&X<=o.x1&&Y>=o.y0&&Y<=o.y1&&innen(o.a,X,Y)), e=Math.min(2500,...T.filter(o=>o.k==='e').map(o=>o.uf)), fis=T.filter(o=>o.k==='fis'), rest=[...T.filter(o=>o.k!=='e'&&o.k!=='fis'),...P.filter(o=>o.a&&X>=o.x0&&X<=o.x1&&Y>=o.y0&&Y<=o.y1&&innen(o.a,X,Y))].sort((a,b)=>a.uf-b.uf);
    if(!T.length&&!VS.length) return false;
    return auf(ev.latlng,[...VS,...rest.map(eintrag),...(fis.length?[`<b>Luftraum E</b><br>ab ${e.toLocaleString('de-DE')} ft über Grund, soweit oben nichts anderes steht`]:[]),...fis.map(eintrag)].join('<hr>'))},
  info(){stand(); return {n:F.length+P.length,f:F.filter(o=>!o.q).length,von:tag(D.stand[st]),bis:tag(D.stand[st])+27*864e5}}
};
})();

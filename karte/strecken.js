/* Platzrunden und VFR-Strecken von open flightmaps (ofmdaten.js). Nicht amtlich. Gezeichnet wird in der Ebene aus hindernisse.js */
(()=>{
const D=OFMDATEN, tag=s=>Date.parse(s+'T00:00Z'), FF='-apple-system,BlinkMacSystemFont,Arial,sans-serif';
const ART={m:['Platzrunde Motorflug','#0c3c9c',2.2,[]],g:['Platzrunde Segelflug','#7b3fa0',1.5,[6,4]],u:['Platzrunde UL','#00787a',1.7,[]],an:['VFR-Anflugstrecke','#d0021b',2.2,[1,5]],ab:['VFR-Abflugstrecke','#d0021b',2.2,[1,5]],tr:['VFR-Strecke','#d0021b',2.2,[1,5]],ho:['VFR-Warteraum','#d0021b',2,[1,5]]};
const platz=a=>'mgu'.includes(a); let st=-1, S=[];
const akt=()=>{let i=0; D.stand.forEach((s,k)=>{if(tag(s)<=Date.now()) i=k}); return i};
function stand(){const i=akt(); if(i===st) return; st=i; S=D.s.filter(e=>e[1]>>i&1).map(([d])=>{const z=d.g.split(',').map(Number), w=[]; let u=0, v=0, b=[1e9,1e9,-1e9,-1e9]; for(let k=0;k<z.length;k+=2){u+=z[k]; v+=z[k+1]; const q=L.CRS.EPSG3857.latLngToPoint(L.latLng(u/1e5,v/1e5),0); w.push([q.x,q.y]); b=[Math.min(b[0],q.x),Math.min(b[1],q.y),Math.max(b[2],q.x),Math.max(b[3],q.y)]} return {...d,w,b}})}
const ab=r=>platz(r)?11:9, kurz=h=>h.replace(' MSL','');
function malen(x,z,o,s,sperr){ // liefert die gezeichneten Strecken, Beschriftung erst nach den Zeichen
  stand(); const f=2**z, V=S.filter(e=>z>=ab(e.r)&&e.b[2]*f>o.x&&e.b[0]*f<o.x+s.x&&e.b[3]*f>o.y&&e.b[1]*f<o.y+s.y); x.lineJoin=x.lineCap='round'; const k=z<10?.75:z<12?1:1.25;
  for(const e of V){const q=e.q=new Path2D(); e.w.forEach(p=>q.lineTo(p[0]*f-o.x,p[1]*f-o.y)); x.setLineDash([]); x.strokeStyle='rgba(255,255,255,.75)'; x.lineWidth=(ART[e.r][2]+2.2)*k; x.stroke(q)}
  for(const e of V){const [,c,w,d]=ART[e.r]; x.strokeStyle=c; x.lineWidth=w*k; x.setLineDash(d.map(v=>v*k*(d[0]===1?1:1.1))); x.stroke(e.q); x.setLineDash([]); if(z>=10&&(e.r==='an'||e.r==='ab')) pfeil(x,e,f,o,c,k)}
  return V;
}
const lang=e=>{let m=0, r=null; for(let i=1;i<e.w.length;i++){const l=Math.hypot(e.w[i][0]-e.w[i-1][0],e.w[i][1]-e.w[i-1][1]); if(l>m){m=l; r=[e.w[i-1],e.w[i]]}} return [m,r]};
function pfeil(x,e,f,o,c,k){const [m,r]=lang(e); if(m*f<26) return; const w=Math.atan2(r[1][1]-r[0][1],r[1][0]-r[0][0]), X=(r[0][0]*.4+r[1][0]*.6)*f-o.x, Y=(r[0][1]*.4+r[1][1]*.6)*f-o.y; x.save(); x.translate(X,Y); x.rotate(w); x.beginPath(); x.moveTo(6*k,0); x.lineTo(-5*k,-4.5*k); x.lineTo(-5*k,4.5*k); x.closePath(); x.lineWidth=2; x.strokeStyle='#fff'; x.stroke(); x.fillStyle=c; x.fill(); x.restore()}
function texte(x,z,o,V,sperr){
  const f=2**z, da=new Set(); x.textAlign='center'; x.textBaseline='middle'; x.font=`700 10px ${FF}`;
  for(const e of V){if(z<11) break; const t=platz(e.r)?e.o&&kurz(e.o):z>=11&&[e.u&&e.u!==e.o?'ab '+kurz(e.u):'',e.o?'max '+kurz(e.o):''].filter(Boolean).join(' '); if(!t||da.has(e.a+t+e.r)) continue; const [m,r]=lang(e); if(m*f<24) continue;
    const X=(r[0][0]+r[1][0])/2*f-o.x, Y=(r[0][1]+r[1][1])/2*f-o.y, w=x.measureText(t).width+4, k=[X-w/2,Y-6,w,12]; if(sperr.some(b=>k[0]<b[0]+b[2]&&b[0]<k[0]+w&&k[1]<b[1]+b[3]&&b[1]<k[1]+12)) continue; sperr.push(k); x.lineWidth=3.5; x.strokeStyle='rgba(255,255,255,.95)'; x.strokeText(t,X,Y); x.fillStyle=ART[e.r][1]; x.fillText(t,X,Y)}
  x.textAlign='left';
}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])), h=s=>s.replace(/^(\d+)/,n=>(+n).toLocaleString('de-DE')+' ft').replace('GND','über Grund');
window.Strecken={malen,texte,akt,
  tipp(map,ev,V){const z=map.getZoom(), q=map.project(ev.latlng,z), f=2**z, T=[]; for(const e of V||[]){let d=1e9; for(let i=1;i<e.w.length;i++){const a=e.w[i-1], b=e.w[i], ux=(b[0]-a[0])*f, uy=(b[1]-a[1])*f, t=Math.max(0,Math.min(1,((q.x-a[0]*f)*ux+(q.y-a[1]*f)*uy)/(ux*ux+uy*uy||1))); d=Math.min(d,Math.hypot(a[0]*f+t*ux-q.x,a[1]*f+t*uy-q.y))} if(d<9) T.push(e)}
    return T.slice(0,6).map(e=>`<b>${esc([e.a,/^(TFC|GLIDER|UL)$/.test(e.n)?'':e.n].filter(Boolean).join(' '))}</b><br>${ART[e.r][0]}<br>${platz(e.r)?e.o?h(e.o):'Höhe nicht angegeben':[e.u?'mindestens '+h(e.u):'',e.o?'höchstens '+h(e.o):''].filter(Boolean).join(', ')||'Höhe nicht angegeben'}<br><small>open flightmaps, nicht amtlich</small>`)},
  info(){stand(); const t=tag(D.stand[st])+28*864e5; return {runden:S.filter(e=>platz(e.r)).length,strecken:S.filter(e=>!platz(e.r)).length,luft:D.l.filter(e=>e[1]>>st&1).length,bis:t-864e5,alt:Date.now()>=t}}};
})();

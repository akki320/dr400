/* Ebene mit den amtlichen Hindernissen der DFS (hindernisdaten.js). Nahe Hindernisse werden je Zoomstufe zu einem Zeichen mit der größten Höhe zusammengefasst. */
(()=>{
const CYCLE=28*864e5, tag=s=>Date.parse(s+'T00:00Z'), H=HINDERNISSE, AB=9, TEXT=10; // ab Stufe 9 Zeichen, ab Stufe 10 Höhen
const ART={w:'Windrad',h:'Hochspannungsmast',s:'Schornstein',a:'Mast oder Antenne',t:'Turm',g:'Bauwerk',c:'Kran',b:'Seilbahn',k:'Kabel über Tal',x:'Sonstiges Hindernis'};
const zeig={hind:true,platz:true,dfs:false,vfr:true,rel:false,sat:false};
let st=-1, O=[], K=[], cache={}; // O: Punkte, nach Höhe sortiert. K: Leitungen und Seilbahnen
function stand(){ // heute gültiger Stand, sonst der nächstliegende
  let i=0; H.stand.forEach((s,k)=>{if(tag(s)<=Date.now()) i=k}); if(i===st) return false; st=i; O=[]; K=[]; cache={};
  H.d.split('\n').forEach(z=>{const [name,...p]=z.split('|'); let vor=null; p.forEach(q=>{const [a,b,m,g,c]=q.split(','); if(!(+c.slice(-1)>>i&1)) return;
    const o={ll:[46+a/1e5,5+b/1e5],m:+m,g:+g,a:c[0],l:c[1]==='l',name}; O.push(o);
    if('hkb'.includes(o.a)){const s=name.startsWith('SEIL')?3.5:1; if(vor&&Math.hypot((o.ll[0]-vor.ll[0])*111.2,(o.ll[1]-vor.ll[1])*71)<=s) K.push([vor.ll,o.ll]); vor=o}})});
  O.sort((a,b)=>b.m-a.m); return true;
}
function gruppen(map,z){ // höchstes Hindernis zuerst, alles im Umkreis zählt dazu. Je Stufe einmal für ganz Deutschland, damit sich beim Verschieben nichts ändert
  if(cache[z]) return cache[z]; const R=z>=12?16:26, netz=new Map(), out=[];
  for(const o of O){const p=map.project(o.ll,z), x=Math.floor(p.x/R), y=Math.floor(p.y/R); let g=null;
    for(let i=-1;i<2&&!g;i++) for(let j=-1;j<2&&!g;j++) for(const h of netz.get((x+i)+','+(y+j))||[]) if(Math.hypot(h.p.x-p.x,h.p.y-p.y)<R){g=h; break}
    if(g){g.o.push(o); g.l||=o.l; g.r||=o.g>=1000} else{g={p,o:[o],l:o.l,r:o.g>=1000}; out.push(g); const k=x+','+y; netz.has(k)?netz.get(k).push(g):netz.set(k,[g])}}
  return cache[z]=out;
}
const FREI=g=>[[0,0,g.x,64],[g.x-66,0,66,Math.min(g.y,480)],[0,g.y-34,g.x,34]]; // Platz für die Bedienelemente
const Ebene=L.Renderer.extend({
  options:{padding:.3,pane:'hindernis'},
  _initContainer(){const c=this._container=document.createElement('canvas'); c.className='leaflet-zoom-animated'; c.style.pointerEvents='none'; this._ctx=c.getContext('2d')},
  _destroyContainer(){this._container.remove(); delete this._container; delete this._ctx}, _updatePaths(){}, _layers:{},
  _update(){
    if(this._map._animatingZoom) return; L.Renderer.prototype._update.call(this); const b=this._bounds, s=b.getSize(), c=this._container, r=Math.min(2,devicePixelRatio||1), x=this._ctx, z=this._map.getZoom();
    L.DomUtil.setPosition(c,b.min); c.width=s.x*r; c.height=s.y*r; c.style.width=s.x+'px'; c.style.height=s.y+'px'; x.setTransform(r,0,0,r,0,0); this.sicht=[];
    const o=this._map.getPixelOrigin().add(b.min), pl=this.pl=zeig.platz?Flugplaetze.setzen(x,this._map,z,o,s,zeig.dfs):[]; x.lineJoin=x.lineCap='round'; if(zeig.rel) Gelaende.raster(x,this._map,z,o,s,O,Luftraum.inDE,zeig.sat); this.str=zeig.dfs&&zeig.vfr?Strecken.malen(x,z,o,s):[];
    if(z>=AB&&zeig.hind) this.sicht=gruppen(this._map,z).map(g=>({g,x:g.p.x-o.x,y:g.p.y-o.y})).filter(v=>v.x>-30&&v.y>-30&&v.x<s.x+30&&v.y<s.y+30);
    const sperr=pl.map(q=>q.k); this.pkt=[]; this.sym=[]; let sch=[];
    if(zeig.dfs){this.sym=Flugplaetze.symbole(x,this._map,z,o,s); this.pkt=Luftraum.punkte(x,z,o,s); sperr.push(...this.sym.map(q=>[q.x-9,q.y-9,18,18]),...this.pkt.map(q=>[q.x-8,q.y-8,16,16])); // nur der sichtbare Teil zählt, sonst stünden Beschriftungen außerhalb des Bildes
      const v=this._map.getPixelBounds().min.subtract(o), g=this._map.getSize(), t=new L.Point(o.x+v.x,o.y+v.y), ver=(k,a)=>[k[0]+a*v.x,k[1]+a*v.y,k[2],k[3]]; sch=Luftraum.setzen(x,z,t,g,[...sperr.map(k=>ver(k,-1)),...FREI(g)],this.sicht.map(e=>({x:e.x-v.x,y:e.y-v.y}))).map(e=>({...e,k:ver(e.k,1)})); sperr.push(...sch.map(e=>e.k)); Luftraum.zeichen(x,this.pkt,z,sperr); Flugplaetze.symbole(x,this._map,z,o,s)}
    if(z>=AB&&zeig.hind) this._hind(x,z,o,s,sperr); Strecken.texte(x,z,o,this.str,sperr); if(sch.length) Luftraum.schilder(x,sch); Flugplaetze.malen(x,pl);
  },
  _hind(x,z,o,s,sperr){
    if(z>=10) for(const [w,f,d] of [[5,'#fff',[]],[2,'#111',[10,5]]]){x.lineWidth=w; x.strokeStyle=f; x.setLineDash(d); x.beginPath(); for(const k of K){const a=this._map.project(k[0],z).subtract(o), e=this._map.project(k[1],z).subtract(o); if(Math.max(a.x,e.x)<0||Math.min(a.x,e.x)>s.x||Math.max(a.y,e.y)<0||Math.min(a.y,e.y)>s.y) continue; x.moveTo(a.x,a.y); x.lineTo(e.x,e.y)} x.stroke(); x.setLineDash([])}
    for(const v of this.sicht) zeichen(x,v.x,v.y,v.g,z>=10?1:.72);
    if(z>=TEXT) texte(x,this.sicht,sperr);
  }});
/* Zeichen wie auf der ICAO-Karte: Λ mit Punkt am Fuß, doppelt für Gruppen, Strahlen für Befeuerung. Windräder mit Rotor */
function zeichen(x,px,py,g,f){
  const w=g.o[0].a==='w', n=g.o.length>1, p=new Path2D(), off=n?[-3.5*f,3.5*f]:[0], h=15*f, b=4.5*f;
  if(w) for(const d of off){const t=py-h*.8; p.moveTo(px+d,py); p.lineTo(px+d,t); for(const a of [-90,30,150]){p.moveTo(px+d,t); p.lineTo(px+d+6*f*Math.cos(a*Math.PI/180),t+6*f*Math.sin(a*Math.PI/180))}}
  else for(const d of off){p.moveTo(px+d-b,py); p.lineTo(px+d,py-h); p.lineTo(px+d+b,py)}
  if(g.l&&f===1){const t=py-h-(w?3:1); for(const a of [-150,-90,-30]){const c=Math.cos(a*Math.PI/180), s=Math.sin(a*Math.PI/180); p.moveTo(px+c*5,t+s*5); p.lineTo(px+c*8,t+s*8)}}
  x.strokeStyle='#fff'; x.lineWidth=4.5*f; x.stroke(p); x.strokeStyle=g.r?'#c00000':'#111'; x.lineWidth=1.7*f; x.stroke(p); x.fillStyle=x.strokeStyle; x.beginPath(); x.arc(px,py,1.8*f,0,7); x.fill();
}
function texte(x,v,sperr){
  x.font='600 11px -apple-system,BlinkMacSystemFont,Arial,sans-serif'; x.textBaseline='middle'; const belegt=[...v.map(s=>[s.x-7,s.y-17,14,19]),...sperr], frei=b=>!belegt.some((q,i)=>b[0]<q[0]+q[2]&&q[0]<b[0]+b[2]&&b[1]<q[1]+q[3]&&q[1]<b[1]+b[3]);
  for(const s of v){const o=s.g.o[0], t=[String(o.m),o.g?`(${o.g})`:''].filter(Boolean), w=Math.max(...t.map(q=>x.measureText(q).width)), h=t.length*12; // oben MSL, darunter in Klammern über Grund
    const b=[[s.x+9,s.y-15,w,h],[s.x-9-w,s.y-15,w,h],[s.x-w/2,s.y+4,w,h]].find(frei); if(!b) continue; belegt.push(b);
    t.forEach((q,i)=>{x.lineWidth=3.5; x.strokeStyle='#fff'; x.strokeText(q,b[0],b[1]+6+i*12); x.fillStyle='#111'; x.fillText(q,b[0],b[1]+6+i*12)})}
}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])), zahl=n=>n.toLocaleString('de-DE');
window.Hindernisse={
  an(map,e){stand(); Object.assign(zeig,e); Luftraum.stand(); if(!map.getPane('hindernis')){const p=map.createPane('hindernis'); p.style.zIndex=350; p.style.pointerEvents='none'} this.map=map; if(this.e) this.e._update(); else this.e=new Ebene().addTo(map)},
  neu(){stand(); if(this.e) this.e._update()},
  tipp(ev){const t=this.tippen(ev), pop=this.map._popup; if(!zeig.rel) return t; // Geländehöhe dazu, sobald sie gelesen ist
    Gelaende.hoehe(ev.latlng).then(m=>{if(m==null) return; const f=Gelaende.feld(ev.latlng), h=`<b>Gelände</b><br>hier etwa ${zahl(Math.ceil(m/.3048/10)*10)} ft MSL${f&&this.map.getZoom()<12?`<br>Feld 30′ × 30′: ${zahl(f.ft*100)} ft MSL${f.ganz?'':', ohne Hindernisse im Ausland'}`:''}`;
      if(t){if(pop&&pop.isOpen()&&this.map._popup===pop) pop.setContent(pop.getContent()+'<hr>'+h)} else L.popup({maxWidth:260,autoPanPaddingTopLeft:[10,70],autoPanPaddingBottomRight:[72,60]}).setLatLng(ev.latlng).setContent(h).openOn(this.map)}); return t},
  tippen(ev){ // Angaben zum angetippten Flugplatz oder Hindernis
    if(!this.e||!this.e.sicht) return false; const q=ev.layerPoint.subtract(this.e._bounds.min); let best=null, d=24; for(const s of this.e.sicht){const k=Math.hypot(s.x-q.x,s.y-8-q.y); if(k<d){d=k; best=s}}
    const pl=this.e.pl.find(p=>q.x>=p.k[0]&&q.y>=p.k[1]&&q.x<=p.k[0]+p.k[2]&&q.y<=p.k[1]+p.k[3])||(!best||d>14)&&[...this.e.pl,...this.e.sym].find(p=>Math.hypot(p.x-q.x,p.y-q.y)<(p.k?22:12));
    if(pl){L.popup({offset:[0,-8],maxWidth:280,maxHeight:320,autoPanPaddingTopLeft:[10,70],autoPanPaddingBottomRight:[72,60]}).setLatLng(pl.p.p).setContent(Flugplaetze.text(pl.p)).openOn(this.map); return true}
    if(!best||zeig.dfs&&d>14) return zeig.dfs&&Luftraum.tipp(this.map,ev,this.e.pkt,this.e.str);
    const g=best.g, a=g.o[0], n={}; g.o.forEach(i=>n[ART[i.a]]=(n[ART[i.a]]||0)+1); const gr=Math.max(...g.o.map(i=>i.g));
    L.popup({offset:[0,-14],maxWidth:260,autoPanPaddingTopLeft:[10,70],autoPanPaddingBottomRight:[72,60]}).setLatLng(a.ll).setContent(g.o.length>1?`<b>${g.o.length} Hindernisse</b><br>Höchste Spitze ${zahl(a.m)} ft MSL${gr?`<br>Größte Höhe über Grund ${zahl(gr)} ft`:''}<br>${Object.entries(n).map(([k,c])=>`${k}: ${c}`).join('<br>')}`:
      `<b>${ART[a.a]}</b><br>Spitze ${zahl(a.m)} ft MSL<br>${a.g?zahl(a.g)+' ft über Grund':'Höhe über Grund unbekannt'}<br>${a.l?'befeuert':'keine Befeuerung angegeben'}<br><small>${esc(a.name)}</small>`).openOn(this.map); return true},
  info(){stand(); const b=tag(H.stand[st])+CYCLE; return {n:O.length,von:tag(H.stand[st]),bis:b-864e5,alt:Date.now()>=b||Date.now()<tag(H.stand[st])}}
};
})();

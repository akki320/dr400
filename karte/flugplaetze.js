/* Flugplatzangaben der DFS (platzdaten.js) wie auf der ICAO-Karte: ICAO und Platzhöhe, Name, Frequenz und Landestrecke. Gezeichnet wird in der Ebene aus hindernisse.js */
(()=>{
const D=PLATZDATEN, tag=s=>Date.parse(s+'T00:00Z'), esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])), zahl=n=>n.toLocaleString('de-DE');
const BELAG={ASPH:'Asphalt',CONC:'Beton',GRASS:'Gras',GRAVEL:'Kies',SAND:'Sand',WATER:'Wasser'}, VON=10, ALLE=11; // ab Stufe 10 Plätze mit ICAO-Kennung, ab 11 auch Segelflug- und UL-Gelände
let st=-1, P=[];
function stand(){let i=0; D.stand.forEach((s,k)=>{if(tag(s)<=Date.now()) i=k}); if(i===st) return false; st=i; P=[...D.d.filter(x=>x[1]>>i&1),...OFMDATEN.p.filter(x=>x[1]>>Strecken.akt()&1)].map(x=>({...x[0]}));
  P.forEach(p=>{const l=p.b.map(b=>{const v=b[4].map(d=>d[2]).filter(Boolean); return v.length?Math.min(...v):0}); p.lda=Math.max(0,...l); // je Bahn die kürzere Landestrecke, davon die längste Bahn
    const r=Math.min(...p.f.map(f=>f[0])); p.fq=r<5?[...new Set(p.f.filter(f=>f[0]===r).map(f=>f[1]))].slice(0,2).join(' '):''});
  P.sort((a,b)=>!!b.i-!!a.i||b.lda-a.lda); return true}
const schneidet=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
window.Flugplaetze={
  /* legt die Textblöcke fest, größere Plätze zuerst. Unter dem Platz, weil die Karte selbst den Namen meist darüber schreibt */
  setzen(x,map,z,o,s,alle){
    stand(); const out=[], g=z>=12?13:11, h=g+3; if(z<VON) return out; x.font=`600 ${g}px -apple-system,BlinkMacSystemFont,Arial,sans-serif`; const px=[];
    for(const p of P){if(p.q&&!alle||!p.i&&(z<ALLE||p.h==null&&!p.fq&&!p.lda)) continue; const q=map.project(p.p,z), a=q.x-o.x, b=q.y-o.y; if(a>-80&&b>-60&&a<s.x+80&&b<s.y+60) px.push([p,a,b])}
    for(const [p,a,b] of px){
      const hoe=p.h!=null?p.h+' AMSL':'', u=[p.fq,p.lda?p.lda+'m':''].filter(Boolean).join('  '), t=(p.i?[`${p.i}  ${hoe}`,...(z>=ALLE?[p.n]:[]),u]:[p.n,[hoe,u].filter(Boolean).join('  ')]).map(q=>q.trim()).filter(Boolean);
      const w=Math.max(...t.map(q=>x.measureText(q).width))+8, H=t.length*h+4, d=z>=12?22:13;
      const k=[[a-w/2,b+d],[a+d,b+2],[a-d-w,b+2],[a-w/2,b-d-H-26]].map(q=>[...q,w,H]).find(q=>!out.some(e=>schneidet(e.k,q))&&!px.some(e=>e[0]!==p&&schneidet([e[1]-8,e[2]-8,16,16],q)));
      out.push({p,x:a,y:b,t,k:k||[0,0,0,0],g,h});
    }
    return out;
  },
  /* Platzzeichen mit Bahnrichtung, nur wenn die Luftfahrtebene von open flightmaps aus ist */
  symbole(x,map,z,o,s){stand(); if(z<8) return []; const out=[], r=z<10?5:z<12?7:9;
    for(const p of P){if(!p.i&&z<10) continue; const q=map.project(p.p,z), a=q.x-o.x, b=q.y-o.y; if(a<-12||b<-12||a>s.x+12||b>s.y+12) continue; out.push({p,x:a,y:b}); const hart=p.b.some(e=>/ASPH|CONC/.test(e[3])), f=p.a||!p.i?'#6b5a9a':p.m?'#4d5a2c':'#0b6fa4', w=p.b[0]&&parseInt(p.b[0][0])*10*Math.PI/180;
      x.setLineDash([]); x.beginPath(); x.arc(a,b,r,0,7); x.strokeStyle='#fff'; x.lineWidth=4.5; x.stroke(); x.fillStyle=hart?f:'#fff'; x.fill(); x.strokeStyle=f; x.lineWidth=2; x.stroke();
      if(w||w===0){const u=Math.sin(w)*r*.75, v=-Math.cos(w)*r*.75; x.beginPath(); x.moveTo(a-u,b-v); x.lineTo(a+u,b+v); x.strokeStyle=hart?'#fff':f; x.lineWidth=2.4; x.stroke()}}
    return out},
  malen(x,L){x.textBaseline='middle'; for(const {t,k,g,h} of L){if(!k[2]) continue; x.fillStyle='rgba(255,255,255,.82)'; x.beginPath(); x.roundRect?x.roundRect(...k,4):x.rect(...k); x.fill();
    x.font=`600 ${g}px -apple-system,BlinkMacSystemFont,Arial,sans-serif`; x.fillStyle='#1b2fa8'; t.forEach((q,i)=>x.fillText(q,k[0]+4,k[1]+3+h*(i+.5)))}},
  text(p){
    const f=p.f.map(([r,v,c])=>`<tr><td>${esc(c||'Funk')}</td><td><b>${v}</b></td></tr>`).join(''), m=v=>v?zahl(v)+' m':'–';
    const b=p.b.map(([d,l,w,s,r])=>`<tr><td><b>${esc(d)}</b> ${BELAG[s]||''}</td><td colspan="2">${l?zahl(l)+(w?' × '+w:'')+' m':'–'}</td></tr>`+r.filter(q=>q[1]||q[2]).map(q=>`<tr><td>Richtung ${esc(q[0])}</td><td>${m(q[1])}</td><td>${m(q[2])}</td></tr>`).join('')).join(''), ld=p.b.some(q=>q[4].some(r=>r[1]||r[2]));
    return `<b>${esc([p.i,p.n].filter(Boolean).join(' '))}</b><br>${p.h!=null?`Platzhöhe ${zahl(p.h)} ft MSL`:'Platzhöhe nicht angegeben'}${p.m?'<br>Militärplatz, zivile Nutzung siehe AIP':''}${p.a==='s'?'<br>Segelfluggelände':p.a==='u'?'<br>UL-Gelände':''}${p.ppr?'<br>PPR, Einzelheiten siehe AIP':''}${f?`<table>${f}</table>`:'<br>Keine Frequenz angegeben'}${b?`<table>${ld?'<tr><td></td><td>TORA</td><td>LDA</td></tr>':''}${b}</table>`:''}${p.q?'<br><small>open flightmaps, nicht amtlich</small>':''}`},
  liste(){stand(); return P},
  info(){stand(); return {n:P.filter(p=>!p.q).length}}
};
})();

/* PDF-Export: LBA-Flugdurchführungsplan VFR (Seiten 1 und 2), Schwerpunkt (3), Nachweis (4).
   Feldpositionen aus docs/referenz/gen.py: Pixel eines 110-dpi-Renderings, Ursprung oben links.
   Die Werte kommen ausschließlich aus dem Dashboard (WB, TLX, FUEL, navlog(), briefData()). */
(()=>{
const S=72/110, PH=595.2756, PW=841.8898;
const de=(v,n=1)=>v==null||!isFinite(v)?'':v.toFixed(n).replace('.',',');
const th=v=>v==null||!isFinite(v)?'':String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const nz=v=>isFinite(v)?String(v):'–', zeile=c=>c.err?'kein Handbuchwert':`Tab. ${c.m} kg${c.hand?' (von Hand)':''}, ${th(c.h)} ft, ${c.t>0?'+':''}${c.t} °C`;
const sg=v=>!isFinite(v)?'–':v===0?'0':(v>0?'+':'-')+Math.abs(v);
const pad=v=>String(v).padStart(2,'0');
const hm=min=>{const m=Math.max(0,Math.floor(min+1e-6)); return `${Math.floor(m/60)}:${pad(m%60)}`};
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

function cleaner(font,dash){ // nur Zeichen, die Helvetica (WinAnsi) darstellen kann
  const ok=new Set(font.getCharacterSet());
  return s=>[...String(s??'').normalize('NFC').replace(dash?/[−‑]/g:/[–—−‑]/g,'-').replace(/→/g,'->').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/[\u00a0\u202f\u2009\t\n]/g,' ')]
    .filter(c=>ok.has(c.codePointAt(0))).join('');
}

/* Feldliste [Seite,x0,x1,oben,unten,Text,fett,Ausrichtung] – entspricht build() in gen.py */
function formFields(B){
  const F=[]; let pg=0;
  const add=(x0,x1,yt,yb,s,bold=false,q=0)=>F.push({pg,x0,x1,yt,yb,s:s??'',bold,q});
  const C=(x0,x1,y0,y1,s,bold=false)=>add(x0+1,x1-1,y0+1,y1-1,s,bold,1);
  const N=B.N, etd=B.etd!=null?new Date(B.etd):null;
  // ---------- Seite 1 ----------
  add(304,408,70,96,etd?`${pad(etd.getUTCDate())}.${pad(etd.getUTCMonth()+1)}.${etd.getUTCFullYear()}`:''); add(416,576,70,96,N&&N.dep); add(586,751,70,96,N&&N.dst);
  add(760,924,70,96,'Robin DR400/180'); add(932,1072,70,96,'D-EFMD',true);
  [[121,140],[142,170],[172,200],[202,230]].forEach((y,i)=>add(30,862,y[0],y[1],B.info[i]));
  [[142,169],[172,199]].forEach(y=>{add(1000,1060,y[0],y[1],'–',false,2);add(1196,1255,y[0],y[1],'–',false,2)});
  add(912,1060,202,229,B.freqDep,false,2); add(1106,1255,202,229,B.freqDst,false,2);
  const atis=[[28,128],[128,158],[158,210],[210,262],[262,325],[325,404],[404,470],[470,700],[700,760],[760,812],[812,1052]];
  for(let r=0;r<2;r++) atis.forEach(c=>C(c[0],c[1],268+30*r,298+30*r,''));
  const t2=t=>t?[pad(t.getUTCHours()),pad(t.getUTCMinutes())]:['','']; const eta=etd&&N?new Date(B.etd+N.totMin*60000):null, ss=B.ss?B.ss.split(':'):['',''];
  const [e1,e2]=t2(etd),[a1,a2]=t2(eta);
  [[1083,1113,246,266,e1],[1121,1153,246,266,e2],[1083,1113,276,296,a1],[1121,1153,276,296,a2],[1180,1212,246,266,''],[1220,1252,246,266,''],[1180,1212,276,296,''],[1220,1252,276,296,''],[1121,1153,305,325,ss[0]],[1159,1191,305,325,ss[1]]].forEach(v=>add(v[0],v[1],v[2],v[3],v[4],false,1));
  const safe=FUEL.endur*60>30?hm(FUEL.endur*60-30).split(':'):['0','00'];
  add(995,1030,344,368,safe[0],true,1); add(1037,1070,344,368,safe[1],true,1);
  for(let i=0;i<12;i++){C(975,1023,454+30*i,484+30*i,'');C(1027,1066,454+30*i,484+30*i,'')} // ETO/ATO
  const f3=n=>pad3(n), dist=x=>x<9.95?de(x):th(x);
  function pad3(n){return String(((Math.round(n)%360)+360)%360).padStart(3,'0')}
  const legrow=(y0,L,alt)=>{const y1=y0+30, low=L.msa!=null&&L.lvl<L.msa;
    C(248,302,y0,y0+15,th(L.msa)); C(248,302,y0+15,y1,low?`(${th(L.lvl)})`:th(L.lvl)); C(302,352,y0,y1,'');
    C(352,404,y0,y1,String(L.tas)); C(404,473,y0,y1,L.wind); C(473,518,y0,y1,f3(L.tc));
    add(519,545,y0+1,y0+15,sg(L.wca)); add(540,567,y0+15,y0+29,`${Math.abs(L.vari)}${L.vari<0?'W':'E'}`,false,2);
    C(575,628,y0,y1,f3(L.mh),true); C(637,693,y0,y1,f3(L.mc));
    C(701,757,y0,y1,dist(L.dist)); C(814,868,y0,y1,String(L.gs)); C(868,920,y0,y1,String(L.min));
    if(!alt){C(758,813,y0,y0+15,dist(L.cum)); const cum=L.cum<9.95?Math.round(L.cum*10)/10:Math.round(L.cum); C(758,813,y0+15,y1,'R '+de(Math.max(0,N.totNm-cum)).replace(',0','')); C(921,972,y0,y1,String(L.rest),true)}};
  if(N){
    const secs=N.secs.slice(0,12);
    [N.dep,...secs.map(s=>s.name)].forEach((n,i)=>add(30,166,428+30*i,453+30*i,n,i===0||i===N.secs.length));
    secs.forEach((L,i)=>legrow(440+30*i,L));
    C(758,813,410,438,th(N.totNm),true); C(921,972,410,438,hm(N.totMin),true);
    if(N.alt){add(184,246,826,840,N.alt.icao,true,1); add(184,246,840,853,N.alt.short,false,1); legrow(824,N.alt,true)}
  }
  C(975,1023,824,854,'');
  for(let i=0;i<12;i++) add(1074,1255,442+30*i,468+30*i,N&&N.secs[i]?N.secs[i].rem:'');
  add(1074,1255,826,852,N&&N.alt?N.alt.rem:'');
  // ---------- Seite 2 ----------
  pg=1;
  for(let i=0;i<6;i++) add(28,1254,92+22*i,112+22*i,B.notam[i]);
  const wx=rawLines('bWx'), wu=(hhmmOf($('bWxUntil').value)||':').split(':');
  add(84,101,262,280,$('bGafor').checked?'X':'',true,1); add(318,354,262,282,wu[0],false,1); add(363,405,262,282,wu[1],false,1);
  add(458,1254,264,283,$('bWxHead').value.trim());
  for(let i=0;i<6;i++) add(28,1254,285+21.5*i,305+21.5*i,wx[i]);
  const ac=[[240,282,'rwy'],[282,350,'len'],[350,418,'str'],[418,490,'elev'],[490,535,'temp'],[535,606,'wind'],[606,670,null],[670,740,'surf']];
  B.ad.forEach((a,r)=>{const y=450+22.5*r, v=a.name?a.v:{};
    ac.forEach(c=>C(c[0],c[1],y,y+22,c[2]?v[c[2]]:'')); C(740,782,y,y+22,v.surf?(/gras/i.test(v.surf)?'X':'–'):'');
    add(27,135,y+2,y+21,a.name); add(792,978,y+2,y+21,v.cond); add(991,1255,y+2,y+21,v.restr)});
  // Kraftstoff
  const U=FUEL, tl=l=>hm(l/U.lph*60);
  [[580,hm(Math.round(U.tMin)),U.trip],[602,null,U.taxi],[624,'–',U.clb||null],[645,hm(Math.round(U.apMin)),U.ap],[667,U.altF?hm(Math.round(U.altMin)):'–',U.altF||null],[689,hm(num('resMin')),U.res],[710,null,U.minReq],
   [732,U.extra>=0?tl(U.extra):'–',U.extra],[754,hm(U.endur*60),U.onboard]].forEach(([y,t,l])=>{if(t!==null) C(238,326,y,y+22,t); C(326,413,y,y+22,l==null||!isFinite(l)?'–':de(l))});
  add(240,276,795,812,safe[0],true,1); add(286,322,795,812,safe[1],true,1);
  add(27,412,836,849,`${U.lph} l/h bei ${U.pct} % Leistung (FHB 5.4), auch für Reserve und An-/Abflug`);
  add(27,412,849,862,U.cont>0?`Mindestbedarf inkl. ${de(U.cont)} l Zuschlag (${de(num('cont'),0)} % Reiseflug)`:'');
  // Masse und Schwerpunkt (Moment in kg·mm)
  const row=i=>WB.rows[i], mom=r=>(r[3]??r[1]*r[2])*1000, fu=WB.rows.slice(4), fm=fu.reduce((s,r)=>s+r[1],0), fmo=fu.reduce((s,r)=>s+mom(r),0);
  [[580,de(row(0)[1],2),th(mom(row(0)))],[602,'',''],[624,'',''],[645,de(row(0)[1],2),th(mom(row(0)))],[667,de(row(1)[1]),th(mom(row(1)))],[689,de(row(2)[1]),th(mom(row(2)))],[710,'',''],[754,de(row(3)[1]),th(mom(row(3)))],[776,'',''],[797,'',''],
   [818,de(fm),th(fmo)],[840,de(WB.tom,2),th(WB.tmom*1000)]].forEach(([y,m,o])=>{C(643,729,y,y+22,m,y===840);C(729,812,y,y+22,o,y===840)});
  const wbBad=WB.msgs.some(m=>m[0]==='bad');
  add(425,815,865,878,`SP Start ${th(WB.tmom*1000)} / ${de(WB.tom,2)} = ${de(WB.tcg*1000)} mm · Landung ${de(WB.lm)} kg / ${de(WB.lcg*1000)} mm – ${wbBad?'NICHT im zul. Bereich':`im zul. Bereich (${WB.catU?'N u. U':'N'})`}`);
  // Start- und Landestrecke: Spalten Start Roll/15 m, Landung 15 m/Roll
  const T=TLX.to, L=TLX.ld, c4=[[996,1061],[1061,1127],[1127,1192],[1192,1257]], leer=id=>$(id).value.trim()==='', av=leer('avail')?'':String(num('avail')), ld=leer('dlda')?'':String(num('dlda'));
  const st=(k,g)=>[g(T[k][0]),g(T[k][1]),g(L[k][1]),g(L[k][0])];
  [[600,[av,av,ld,ld]],[623,[null,av,null,null]],[645,['','','','']],[667,st('base',nz)],[689,st('alt',sg)],[710,st('temp',sg)],[732,st('wind',sg)],[754,['–','–','–','–']],[776,st('grass',sg)],[797,st('surf',sg)],[818,st('total',nz)],[840,['','','','']]]
    .forEach(([y,v])=>c4.forEach((c,i)=>{if(v[i]!==null) C(c[0],c[1],y,y+(y===600?23:22),v[i],y===818)}));
  const tab=(m,a,b)=>m>b?`ÜBER Tabelle ${b} kg`:m<=a?`Tab. ${a} kg`:`interpol. ${a}/${b} kg`, id=a=>[icaoOf(a.name)||a.name,a.v.id&&'RWY '+a.v.id].filter(Boolean).join(' ');
  add(825,1257,862,873,`Start ${id(B.ad[0])}: ${th(TLX.tom)} kg (${T.cell?zeile(T.cell):tab(TLX.tom,900,1100)}), Druckhöhe ${th(TLX.D.pa)} ft, ${de(TLX.D.oat,0)} °C, ${TLX.grass?'Gras':'Beton/Asphalt'}`);
  add(825,1257,873,884,`Landung ${id(B.ad[1])}: ${th(TLX.lm)} kg (${L.cell?zeile(L.cell):tab(TLX.lm,845,1045)}), Druckhöhe ${th(TLX.Z.pa)} ft, ${de(TLX.Z.oat,0)} °C, ${TLX.nobrk?'ohne Bremsen, Gras':'mäßig gebremst'}`);
  const wt=TLX.wfD<1||TLX.wfZ<1?`Windfaktor Start ${de(TLX.wfD,2)} / Landung ${de(TLX.wfZ,2)}`:'ohne Wind-Gutschrift';
  add(825,1257,884,895,`${wt}${TLX.sf>1?` · Oberfläche = Sicherheitszuschlag ${de((TLX.sf-1)*100,0)} %`:''} · Neigung und nasse Piste im FHB nicht erfasst`);
  return F;
}

async function chartPng(){ // Schwerpunktdiagramm des Dashboards in den hellen Farben als Bild
  const V={'--sep':'#d9d9de','--text':'#1d1d1f','--text2':'#6e6e73','--blue':'#007aff','--teal':'#30b0c7','--orange':'#ff9500','--card':'#ffffff'};
  const hex=(h,a)=>`rgba(${[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(',')},${a})`;
  let s=cgSVG(true).replace(/color-mix\(in srgb,var\((--\w+)\) (\d+)%,transparent\)/g,(m,v,p)=>hex(V[v],p/100)).replace(/var\((--\w+)\)/g,(m,v)=>V[v]);
  s=s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="560" height="380" ').replace(/(<svg[^>]*>)/,'$1<style>text{font-family:-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif;fill:#6e6e73;font-size:11px}</style>');
  const im=new Image(); im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s); await im.decode();
  const c=document.createElement('canvas'); c.width=1680; c.height=1140; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,1680,1140); x.drawImage(im,0,0,1680,1140);
  return b64(c.toDataURL('image/png').split(',')[1]);
}

window.exportPDF=async function(){
  if(!window.PDFLib||!window.LBA_FORM_B64) throw new Error('Vorlage oder PDF-Bibliothek nicht geladen. Seite neu laden.');
  all(); await buildPDF().then(({bytes,name})=>download(bytes,name,'application/pdf'));
};
async function buildPDF(){
  const {PDFDocument,StandardFonts,rgb,TextAlignment,PDFName}=PDFLib;
  const doc=await PDFDocument.load(b64(LBA_FORM_B64));
  const R=await doc.embedFont(StandardFonts.Helvetica), BO=await doc.embedFont(StandardFonts.HelveticaBold), clean=cleaner(R), cleanT=cleaner(R,true);
  const form=doc.getForm(), pages=doc.getPages(), BLUE=rgb(.05,.15,.55), RED=rgb(.8,.08,.08), INK=rgb(.11,.11,.12), GREY=rgb(.43,.43,.45), LINE=rgb(.82,.82,.85);
  // Schriften im Formular hinterlegen, damit Acrobat und Vorschau beim Bearbeiten dieselbe Schrift nehmen
  const dr=doc.context.obj({Font:doc.context.obj({[R.name]:R.ref,[BO.name]:BO.ref})}); form.acroForm.dict.set(PDFName.of('DR'),dr);
  const B=briefData(), F=formFields(B), tooLong=[];
  F.forEach((q,n)=>{
    const font=q.bold?BO:R, v=clean(q.s), w=(q.x1-q.x0)*S, h=(q.yb-q.yt)*S; let size=h*.68;
    if(v) size=Math.min(size,(w*.92-5)/font.widthOfTextAtSize(v,1));
    if(size<4.4) tooLong.push(v); size=Math.max(4.5,Math.floor(size*2+.5)/2);
    const t=form.createTextField(`f${String(n).padStart(3,'0')}`); if(v) t.setText(v);
    t.addToPage(pages[q.pg],{x:q.x0*S,y:PH-q.yb*S,width:w,height:h,borderWidth:0,textColor:BLUE,backgroundColor:undefined,borderColor:undefined,font});
    t.setFontSize(size); t.setAlignment([TextAlignment.Left,TextAlignment.Center,TextAlignment.Right][q.q]); t.updateAppearances(font);
  });
  // Warnungen rot auf beide Formularseiten
  const T=(p,x,y,s,{size=9,font=R,color=INK,right=false}={})=>{s=cleanT(s); p.drawText(s,{x:right?x-font.widthOfTextAtSize(s,size):x,y:PH-y,size,font,color})};
  const strip=s=>s.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&'), bad=badList().map(strip);
  if(B.N&&B.N.secs.length>12) bad.push(`Navlog unvollständig: ${B.N.secs.length} Abschnitte, das Formular fasst 12.`);
  const wrap=(s,font,size,w)=>{const o=[]; let l=''; cleanT(s).split(' ').forEach(x=>{const n=l?l+' '+x:x; if(font.widthOfTextAtSize(n,size)>w&&l){o.push(l);l=x} else l=n}); if(l) o.push(l); return o};
  if(bad.length){ [[0,20,566,800],[1,18,581,515]].forEach(([p,x,y,w])=>{const all=wrap('WARNUNG: '+bad.join(' · '),BO,7,w), cap=p?2:3, ls=all.slice(0,cap); if(all.length>cap) ls[cap-1]=ls[cap-1].slice(0,p?88:165).replace(/\s+\S*$/,'')+' ... (alle auf Seite 4)'; ls.forEach((l,i)=>T(pages[p],x,y+i*8.5,l,{size:7,font:BO,color:RED}))}) }

  const id=flightId(), date=B.etd!=null?id.date.split('-').reverse().join('.'):'', flug=B.N?`${B.N.dep} – ${B.N.dst}`:'', tail=[flug,date].filter(Boolean).join(', ');
  const hline=(p,x,y,w,c=LINE,t=.6)=>p.drawLine({start:{x,y:PH-y},end:{x:x+w,y:PH-y},thickness:t,color:c});
  const table=(p,x,y,ws,rows,{size=8.5,lh=15,head=true}={})=>{ // erste Spalte links, übrige rechts; Zeile {b:true} fett
    rows.forEach((r,i)=>{const c=r.c||r, hd=head&&i===0, fo=hd||r.b?BO:R; if(r.b) p.drawRectangle({x,y:PH-y-lh+4,width:ws.reduce((a,b)=>a+b,0),height:lh,color:rgb(.92,.95,1)});
      let cx=x; c.forEach((s,k)=>{const o={size:hd?size-1:size,font:fo,color:hd?GREY:r.red?RED:INK}; if(k===0||(r.left&&k===r.left)) T(p,cx+3,y+1.5+lh/2-2,s,o); else T(p,cx+ws[k]-3,y+1.5+lh/2-2,s,{...o,right:true}); cx+=ws[k]});
      y+=lh; hline(p,x,y-4,ws.reduce((a,b)=>a+b,0))}); return y};

  // ---------- Seite 3: Schwerpunkt im Layout des Dashboards ----------
  const p3=doc.addPage([PW,PH]); T(p3,40,42,`Schwerpunktberechnung D-EFMD${tail?' – '+tail:''}`,{size:13,font:BO});
  const img=await doc.embedPng(await chartPng()); p3.drawImage(img,{x:34,y:PH-62-326,width:480,height:480*380/560});
  let y=402; [['Normal (N)',rgb(.86,.93,1),rgb(0,.48,1)],['Utility (U)',rgb(.83,.94,.96),rgb(.19,.69,.78)],['Start',rgb(0,.48,1)],['Landung',rgb(1,.58,0)],['ohne Kraftstoff',GREY]].reduce((x,l)=>{p3.drawRectangle({x,y:PH-y,width:8,height:8,color:l[1],borderColor:l[2]||l[1],borderWidth:.8});T(p3,x+12,y-1,l[0],{size:8.5,color:GREY});return x+28+R.widthOfTextAtSize(l[0],8.5)},60);
  T(p3,60,420,'Ladediagramm nach FHB 2.2/2.3. Bezugsebene: Vorderkante des rechteckigen Flügelteils. MTOM 1100 kg, MLM 1045 kg.',{size:7.5,color:GREY});
  const wr=(r,b)=>({c:[r[0],de(r[1],2),r[2]!=null?de(r[2],3):'',th((r[3]??r[1]*r[2])*1000)],b});
  y=table(p3,530,62,[128,48,42,56],[['Station','Masse kg','Arm m','kg·mm'],...WB.rows.map(r=>wr(r)),wr(['Startmasse',WB.tom,WB.tcg,WB.tmom],true),{c:[`Verbrauch (${de(Math.min(WB.burnL,WB.totL))} l)`,de(WB.lm-WB.tom,2),'',th((WB.lmom-WB.tmom)*1000)]},wr(['Landemasse',WB.lm,WB.lcg,WB.lmom],true),wr(['Masse ohne Kraftstoff',WB.zfm,WB.zcg,WB.zmom])],{size:8});
  y+=14; T(p3,533,y,`SP Start = ${th(WB.tmom*1000)} kg·mm / ${de(WB.tom,2)} kg = ${de(WB.tcg*1000)} mm`,{size:8}); y+=12; T(p3,533,y,`Dichte AVGAS ${de(WB.rho,2)} kg/l (Annahme, FHB nennt keine) · Hebelarme FHB 4.1`,{size:8,color:GREY}); y+=18;
  WB.msgs.forEach(m=>wrap(strip(m[1]),m[0]==='bad'?BO:R,8,262).forEach((l,i)=>{if(!i) p3.drawCircle({x:536,y:PH-y+3,size:2.6,color:{ok:rgb(.2,.78,.35),warn:rgb(1,.58,0),bad:RED,info:GREY}[m[0]]}); T(p3,543,y,l,{size:8,font:m[0]==='bad'?BO:R,color:m[0]==='bad'?RED:INK}); y+=11.5}));

  // ---------- Seite 4: Nachweis ----------
  const p4=doc.addPage([PW,PH]); T(p4,40,42,`Nachweis der Berechnung D-EFMD${tail?' – '+tail:''}`,{size:13,font:BO});
  const n=nz, tabBlock=(x,ttl,src,Tb,m,A,o,rough,wf,labels)=>{
    T(p4,x,66,ttl,{size:10.5,font:BO}); T(p4,x+248,66,src,{size:8,color:GREY,right:true}); let y=78;
    const [m0,m1]=Tb.masses, mm=Math.min(m1,Math.max(m0,m)); const k=A.pa<=Tb.alts[1]?0:1, hs=[Tb.alts[k],Tb.alts[k+1]], col=rough?2:0;
    const at=(mk,h,c)=>interp1(Tb.temps[h],Tb.d[mk][h].map(r=>r[c]),A.oat);
    y=table(p4,x,y,[130,59,59],[['Eingaben','',''],['Masse / gerechnet mit',`${de(m)} kg`,o.cell?o.cell.err?'–':`${o.cell.m} kg`:`${de(mm)} kg`],['Platzhöhe / QNH',`${th(A.elev)} ft`,`${de(A.qnh,0)} hPa`],['Druckhöhe / Dichtehöhe',`${th(A.pa)} ft`,`${th(A.da)} ft`],['Temperatur / ISA',`${de(A.oat)} °C`,`${de(A.isa)} °C`],['Gegenwind / Seitenwind',`${de(A.hw)} kt`,`${de(Math.abs(A.xw))} kt`]],{size:8,lh:13.5})+8;
    const c=o.cell;
    if(c) y=table(p4,x,y,[130,59,59],[[`Handbuchwerte ${labels[rough?1:0]}`,'Roll m','über 15 m'],...(c.err?[['kein Handbuchwert','–','–']]:[[0,1,0],[c.h,1,0],[c.h,c.i,0],...(rough?[[c.h,c.i,2]]:[])].filter((a,i,l)=>l.findIndex(b=>b.join()===a.join())===i).map(([h,i,k])=>[`${c.m} kg, ${th(h)} ft, ${Tb.temps[h][i]} °C${rough?k?', '+labels[1]:', '+labels[0]:''}`,n(Tb.d[c.m][h][i][k+1]),n(Tb.d[c.m][h][i][k])]))],{size:8,lh:13.5})+8;
    else y=table(p4,x,y,[130,59,59],[[`Tabelle ${labels[rough?1:0]}, ${de(A.oat,0)} °C`,'Roll m','über 15 m'],...[m0,m1].flatMap(mk=>hs.map(h=>[`${mk} kg, ${th(h)} ft`,de(at(mk,h,col+1)),de(at(mk,h,col))])),['Interpoliert (ohne Wind)',de(perf(Tb,mm,A.pa,A.oat,col+1)),de(perf(Tb,mm,A.pa,A.oat,col))]],{size:8,lh:13.5})+8;
    y=table(p4,x,y,[130,59,59],[['Rechenschritte','Roll m','über 15 m'],['Grundstrecke (0 ft, 15 °C)',n(o.base[0]),n(o.base[1])],['Höhenzuschlag',sg(o.alt[0]),sg(o.alt[1])],['Temperaturzuschlag',sg(o.temp[0]),sg(o.temp[1])],['Grasbahnzuschlag',sg(o.grass[0]),sg(o.grass[1])],[`Wind (Faktor ${de(wf,2)})`,sg(o.wind[0]),sg(o.wind[1])],[`Sicherheitszuschlag (${de((TLX.sf-1)*100,0)} %)`,sg(o.surf[0]),sg(o.surf[1])],{c:['Benötigte Strecke',n(o.total[0]),n(o.total[1])],b:true},...(o.lin?[{c:['Zum Vergleich interpoliert',de(o.lin[0],0),de(o.lin[1],0)],red:o.short}]:[])],{size:8,lh:13.5}); return y};
  const y1=tabBlock(40,'Startstrecke','FHB 5.2',TO,TLX.tom,TLX.D,TLX.to,TLX.grass,TLX.wfD,['Beton','Gras']);
  tabBlock(302,'Landestrecke','FHB 5.5',LD,TLX.lm,TLX.Z,TLX.ld,TLX.nobrk,TLX.wfZ,['gebremst','Gras ungebr.']);
  T(p4,564,66,'Kraftstoff',{size:10.5,font:BO}); T(p4,802,66,'FHB 5.4',{size:8,color:GREY,right:true}); const U=FUEL;
  let y2=table(p4,564,78,[112,80,46],[['Posten','Rechnung','Liter'],['Reiseflug',RT.fMan&&$('rCouple').checked?'von Hand':`${hm(Math.round(U.tMin))} × ${U.lph} l/h`,de(U.trip)],['Rollen / Anlassen','Annahme',de(U.taxi)],['Steigflug-Zuschlag','Annahme',de(U.clb)],['An- und Abflug',`Vorgabe, ca. ${hm(Math.round(U.apMin))}`,de(U.ap)],['Zuschlag Reiseflug',`${de(num('cont'),0)} %`,de(U.cont)],['Ausweichflugplatz',RT.aMan&&$('rCouple').checked?'von Hand':`${hm(Math.round(U.altMin))} × ${U.lph} l/h`,de(U.altF)],['Reserve',`${hm(num('resMin'))} × ${U.lph} l/h`,de(U.res)],{c:['Mindestbedarf','',de(U.minReq)],b:true},['Vorrat','',de(U.onboard)],{c:['Extra-Kraftstoff','',de(U.extra)],red:U.extra<0},['Verbrauch bis Landung','(für Landemasse)',de(WB.burnL)]],{size:8,lh:13.5})+12;
  [...(window.retFuelText&&retFuelText()?[`Vorrat: ${retFuelText()}`]:[]),`Maximale Flugzeit: (${de(U.onboard)} - ${de(U.taxi)}) l / ${U.lph} l/h = ${hm(U.endur*60)} h`,`Sichere Flugzeit: ${hm(U.endur*60)} - 0:30 = ${hm(Math.max(0,U.endur*60-30))} h`,'Steigleistung: FHB-Seite 5.3 liegt nicht vor, daher Zuschlag.'].forEach(s=>{T(p4,567,y2,s,{size:8});y2+=12});
  let y3=Math.max(y1,y2)+16; T(p4,40,y3,'Druckhöhe = Platzhöhe + 145366 × (1 - (QNH/1013,25)^0,190284) ft. '+(TLX.to.cell?'Prüfungsmodus: nur Tabellenwerte ohne Interpolation; Masse, Höhe und Temperatur nächstgelegen'+(TLX.to.cell.hand||TLX.ld.cell.hand?' (Tabellenmasse '+[TLX.to.cell.hand&&'Start',TLX.ld.cell.hand&&'Landung'].filter(Boolean).join(' und ')+' von Hand gewählt)':'')+', Wind nächstniedriger.':'Zwischen Tabellenwerten wird linear über Temperatur, Höhe und Masse interpoliert; unterhalb der kleinsten Tabellenmasse gilt deren Wert.'),{size:7.5,color:GREY}); y3+=16;
  if(bad.length) bad.forEach(b=>wrap('WARNUNG: '+b,BO,8.5,760).forEach(l=>{T(p4,40,y3,l,{size:8.5,font:BO,color:RED});y3+=11.5}));
  T(p4,40,574,`Erstellt mit Dashboard D-EFMD v${VERSIONS[0].v}. Maßgeblich sind das gültige Flughandbuch und der aktuelle Wägebericht.`,{size:7.5,color:GREY});

  doc.setTitle(`Flugdurchführungsplan D-EFMD ${tail}`); doc.setCreator('Dashboard D-EFMD'); doc.setAuthor('');
  const bytes=await doc.save({updateFieldAppearances:false});
  BRMSG=[['ok','PDF erzeugt.'],...tooLong.map(t=>['warn',`Text zu lang für das Feld, im PDF abgeschnitten: „${esc(t.slice(0,80))}…“`])]; drawBrief();
  return {bytes,name:`Flugdurchfuehrungsplan ${id.route} ${id.date}.pdf`};
}
window.buildPDF=buildPDF;
})();

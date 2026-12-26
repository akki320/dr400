import io, sys, json
from reportlab.pdfgen import canvas
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.lib.colors import Color, transparent
from reportlab.lib.pagesizes import A4, landscape
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, NumberObject, BooleanObject, DictionaryObject
from PIL import Image, ImageDraw, ImageFont
S=72/110; H=595.2756
BLUE=Color(0.05,0.15,0.55)
def lerp(a,b,t): return a+(b-a)*t
def de(x,nd=1): return (f'{x:.{nd}f}').replace('.',',')
def th(x): return f'{round(x):,}'.replace(',','.')
# ---------- performance (FHB DR400/180 S. 5.2 / 5.5) ----------
TOc={0:{-5:(360,180),15:(400,200)},4000:{-13:(475,240),7:(530,270)}}
TOg={0:{-5:(405,225),15:(455,255)},4000:{-13:(550,315),7:(620,360)}}
L845={0:{-5:(425,190),15:(450,200)},4000:{-13:(465,210),7:(495,230)}}
L1045={0:{-5:(500,230),15:(530,250)},4000:{-13:(550,260),7:(585,280)}}
def takeoff(elev,T,grass):
    isa=15-2*elev/1000; base=TOc[0][15]
    alt=[lerp(TOc[0][15][i],TOc[4000][7][i],elev/4000)-base[i] for i in (0,1)]
    tmp=[(TOc[0][15][i]-TOc[0][-5][i])/20*(T-isa) for i in (0,1)]
    conc=[base[i]+alt[i]+tmp[i] for i in (0,1)]
    gr=[conc[i]*(TOg[0][15][i]/TOc[0][15][i]-1) if grass else 0 for i in (0,1)]
    r=lambda v:round(v)
    # returns roll, dist rows: base, alt, temp, grass, total
    rows=[[base[1],base[0]],[alt[1],alt[0]],[tmp[1],tmp[0]],[gr[1],gr[0]]]
    rows=[[r(a),r(b)] for a,b in rows]
    tot=[sum(x[0] for x in rows),sum(x[1] for x in rows)]
    return rows,tot
def landing(elev,T,m):
    mm=max(m,845); f=(mm-845)/200
    L={a:{t:tuple(lerp(L845[a][t][i],L1045[a][t][i],f) for i in (0,1)) for t in L845[a]} for a in L845}
    isa=15-2*elev/1000; base=L[0][15]
    alt=[lerp(L[0][15][i],L[4000][7][i],elev/4000)-base[i] for i in (0,1)]
    tmp=[(L[0][15][i]-L[0][-5][i])/20*(T-isa) for i in (0,1)]
    rows=[[round(base[0]),round(base[1])],[round(alt[0]),round(alt[1])],[round(tmp[0]),round(tmp[1])],[0,0]]
    tot=[sum(x[0] for x in rows),sum(x[1] for x in rows)]
    return rows,tot,mm
def sg(v): return '0' if v==0 else f'{v:+d}'

def build(cfg, formpdf, out, diag_src, diag_out):
    F=[]; PG=[0]
    def add(x0,x1,ytop,ybot,s,bold=False,q=0):
        F.append((PG[0],x0*S,H-ybot*S,(x1-x0)*S,(ybot-ytop)*S,s,bold,q))
    def C(x0,x1,y0,y1,s,bold=False): add(x0+1,x1-1,y0+1,y1-1,s,bold,1)
    # ---- masses
    EM,EMOM=635.85,201053
    fuel_kg=cfg['fuel_l']*0.75; fuel_mom=fuel_kg*1120
    seat=150.0; seat_mom=seat*410; bag=10.0; bag_mom=bag*1900
    TOW=EM+seat+bag+fuel_kg; TOM=EMOM+seat_mom+bag_mom+fuel_mom; TOCG=TOM/TOW
    burn_l=10+cfg['fz']['cruise'][1]+7
    LW=TOW-burn_l*0.75; LM=TOM-burn_l*0.75*1120; LCG=LM/LW
    ZW=TOW-fuel_kg; ZM=TOM-fuel_mom; ZCG=ZM/ZW
    def fwd(m,cat): return 0.205+(m-750)/(350 if cat=='N' else 200)*0.223
    for m,cg in ((TOW,TOCG),(LW,LCG),(ZW,ZCG)):
        assert fwd(m,'U')*1000<=cg<=564 and m<=950
    assert TOW<=1100 and LW<=1045
    cfg['_wb']=dict(TOW=TOW,TOCG=TOCG,LW=LW,LCG=LCG,ZW=ZW,ZCG=ZCG,burn=burn_l)
    # ---------- PAGE 1 ----------
    add(304,408,70,96,cfg['date']); add(416,576,70,96,cfg['dep']); add(586,751,70,96,cfg['dest'])
    add(760,924,70,96,'Robin DR400/180'); add(932,1072,70,96,'D-EFMD',True)
    for i,s in enumerate(cfg['info']): add(30,862,[121,142,172,202][i],[140,170,200,230][i],s)
    add(1000,1060,142,169,'–',q=2); add(1000,1060,172,199,'–',q=2); add(912,1060,202,229,cfg['dep_info'],q=2)
    add(1196,1255,142,169,'–',q=2); add(1196,1255,172,199,'–',q=2); add(1106,1255,202,229,cfg['dest_info'],q=2)
    cols=[(28,128),(128,158),(158,210),(210,262),(262,325),(325,404),(404,470),(470,700),(700,760),(760,812),(812,1052)]
    for r in range(2):
        for (x0,x1) in cols: C(x0,x1,268+30*r,298+30*r,'')
    h,mi=map(int,cfg['etd'].split(':'))
    tot_t=cfg['legs'][-1]['ta']; eta=h*60+mi+tot_t
    ss=cfg['ss'].split(':')
    for (x0,x1,y0,y1,v) in [(1083,1113,246,266,f'{h:02d}'),(1121,1153,246,266,f'{mi:02d}'),(1083,1113,276,296,f'{eta//60:02d}'),(1121,1153,276,296,f'{eta%60:02d}'),
            (1180,1212,246,266,''),(1220,1252,246,266,''),(1180,1212,276,296,''),(1220,1252,276,296,''),
            (1121,1153,305,325,ss[0]),(1159,1191,305,325,ss[1])]:
        add(x0,x1,y0,y1,v,q=1)
    sh,sm=cfg['safe'].split(':')
    add(995,1030,344,368,sh,True,1); add(1037,1070,344,368,sm,True,1)
    names=[cfg['dep']]+[L['to'] for L in cfg['legs']]
    for i,n in enumerate(names): add(30,166,425+30*i+3,425+30*i+28,n,i in (0,len(names)-1))
    tot_d=cfg['total_nm']
    for i,L in enumerate(cfg['legs']):
        e=h*60+mi+L['ta']
        C(975,1023,454+30*i,484+30*i,''); C(1027,1066,454+30*i,484+30*i,'')
    def legrow(y0,L,alt=False):
        y1=y0+30; f=lambda n:f'{n%360:03d}'
        mc=round(L['tc']-3.4)%360; wca=((L['mh']-mc+180)%360)-180; var=((L['tc']-mc+180)%360)-180
        if cfg.get('p4combo'):
            C(248,302,y0,y0+15,th(L['msa'])); C(248,302,y0+15,y1,f"({th(L['lvl'])})" if L['lvl']<L['msa'] else th(L['lvl']))
            C(302,352,y0,y1,'')
        else:
            C(248,302,y0,y1,th(L['msa'])); C(302,352,y0,y1,th(L['lvl']))
        C(352,404,y0,y1,str(L['tas']))
        C(404,473,y0,y1,L['w']); C(473,518,y0,y1,f(L['tc']))
        add(519,545,y0+1,y0+15,sg(wca)); add(540,567,y0+15,y0+29,f'{var}E',q=2)
        C(575,628,y0,y1,f(L['mh']),True); C(637,693,y0,y1,f(mc))
        C(701,757,y0,y1,L['d']); C(814,868,y0,y1,str(L['gs'])); C(868,920,y0,y1,str(L['t']))
        if not alt:
            C(758,813,y0,y0+15,L['da']); C(758,813,y0+15,y1,'R '+de(tot_d-float(L['da'].replace(',','.')),1).replace(',0',''))
            C(921,972,y0,y1,str(tot_t-L['ta']),True)
    for i,L in enumerate(cfg['legs']): legrow(440+30*i,L)
    C(758,813,410,438,str(tot_d),True); C(921,972,410,438,f'0:{tot_t:02d}',True)
    A=cfg['alt']
    add(184,246,826,840,A['icao'],True,1); add(184,246,840,853,A['short'],q=1)
    legrow(824,A,alt=True)
    C(975,1023,824,854,'')
    for i in range(12): add(1074,1255,440+30*i+2,440+30*i+28,cfg['rem'][i] if i<len(cfg['rem']) else '')
    add(1074,1255,826,852,A['rem'])
    # ---------- PAGE 2 ----------
    PG[0]=1
    for i,s in enumerate(cfg['notam']): add(28,1254,92+22*i,112+22*i,s)
    G=cfg.get('gafor')
    add(84,101,262,280,'X' if G else '',True,1)
    add(318,354,262,282,G['until'][0] if G else '',q=1); add(363,405,262,282,G['until'][1] if G else '',q=1)
    add(458,1254,264,283,G['head'] if G else '')
    for i in range(6): add(28,1254,285+21.5*i,305+21.5*i,G['lines'][i] if G and i<len(G['lines']) else '')
    adcols=[(240,282),(282,350),(350,418),(418,490),(490,535),(535,606),(606,670),(670,740),(740,782)]
    for r,row in enumerate(cfg['ad']):
        for (x0,x1),s in zip(adcols,row[1:10]): C(x0,x1,450+22.5*r,472+22.5*r,s)
        add(27,135,452+22.5*r,471+22.5*r,row[0]); add(792,978,452+22.5*r,471+22.5*r,'')
        add(991,1255,452+22.5*r,471+22.5*r,row[10])
    fz=cfg['fz']
    rows=[(580,fz['cruise']),(602,(None,10.0)),(624,('–',None)),(645,('0:12',7.0)),(667,fz['altn']),
          (689,fz.get('res',('0:45',27.0))),(710,(None,fz['min'])),(732,fz['extra']),(754,(cfg['range'],cfg['fuel_l']))]
    for y,(t,l) in rows:
        if t is not None: C(238,326,y,y+22,t)
        C(326,413,y,y+22,'–' if l is None else de(l))
    add(240,276,795,812,sh,True,1); add(286,322,795,812,sm,True,1)
    add(27,412,836,849,'Reiseflug ca. 37-38 l/h, Reserve 36 l/h · An-/Abflug 7 l')
    add(27,412,849,862,f"Mindestbedarf inkl. {de(fz['add'])} l Zuschlag (10 % Reiseflug)")
    mb=[(580,de(EM,2),th(EMOM)),(602,'',''),(624,'',''),(645,de(EM,2),th(EMOM)),(667,de(seat),th(seat_mom)),(689,'0,0','0'),
        (710,'',''),(754,de(bag),th(bag_mom)),(776,'',''),(797,'',''),(818,de(fuel_kg),th(fuel_mom)),(840,de(TOW,2),th(TOM))]
    for y,m,mo in mb: C(643,729,y,y+22,m,y==840); C(729,812,y,y+22,mo,y==840)
    add(425,815,865,878,f"SP Start {th(TOM)} / {de(TOW,2)} = {de(TOCG)} mm · Landung {de(LW,1)} kg / {de(LCG)} mm – im zul. Bereich (N u. U)")
    P=cfg['perf']
    tr,tt=takeoff(P['dep_elev'],P['T'],P['dep_grass'])
    lr,lt,lm=landing(P['dest_elev'],P['T'],LW)
    cols4=[(996,1061),(1061,1127),(1127,1192),(1192,1257)]
    tbl={600:[P['tora'],P['tora'],P['lda'],P['lda']],623:[None,P['tora'],None,None],645:['','','',''],
         667:[str(tr[0][0]),str(tr[0][1]),str(lr[0][0]),str(lr[0][1])],
         689:[sg(tr[1][0]),sg(tr[1][1]),sg(lr[1][0]),sg(lr[1][1])],
         710:[sg(tr[2][0]),sg(tr[2][1]),sg(lr[2][0]),sg(lr[2][1])],
         732:['0','0','0','0'],754:['-','-','-','-'],776:[sg(tr[3][0]),sg(tr[3][1]),'0','0'],797:['0','0','0','0'],
         818:[str(tt[0]),str(tt[1]),str(lt[0]),str(lt[1])],840:['','','','']}
    for y,vals in tbl.items():
        for (x0,x1),v in zip(cols4,vals):
            if v is not None: C(x0,x1,y,y+22 if y!=600 else y+23,v,y==818)
    lmtxt=f"(Tab. 845 kg)" if LW<845 else "(interpol. 845/1045 kg)"
    add(825,1257,862,873,f"Start {P['dep_icao']} RWY {P['dep_rwy']}: {round(TOW)} kg (Tab. 900 kg), {P['dep_elev']} ft, {P['T']} °C, {'Gras' if P['dep_grass'] else 'Asphalt'}")
    add(825,1257,873,884,f"Landung {P['dest_icao']} RWY {P['dest_rwy']}: ca. {round(LW)} kg {lmtxt}, {P['dest_elev']} ft, {P['T']} °C")
    add(825,1257,884,895,"Temp. lt. GAFOR 09 UTC · ohne Wind-Gutschrift · nasse Piste im FHB nicht erfasst")
    cfg['_perf']=dict(to=tt,ld=lt)
    # ---- build
    buf=io.BytesIO(); cv=canvas.Canvas(buf,pagesize=(841.8898,H))
    for pg in (0,1):
        for n,(p,x,y,w,h,v,bold,q) in enumerate(F):
            if p!=pg: continue
            fn='Helvetica-Bold' if bold else 'Helvetica'; vv=v.replace('–','-').replace('→','->')
            size=h*0.68
            if vv: size=min(size,(w*0.92-5)/stringWidth(vv,fn,1))
            size=max(4.5,round(size*2)/2)
            cv.acroForm.textfield(name=f'f{n:03d}',value=vv,x=x,y=y,width=w,height=h,fontName=fn,fontSize=size,borderWidth=0,
                fillColor=transparent,borderColor=transparent,textColor=BLUE,forceBorder=False,maxlen=0)
        cv.showPage()
    cv.save()
    ov=PdfReader(buf); base=PdfReader(formpdf)
    w=PdfWriter(clone_from=ov)
    for pg,bp in zip(w.pages,base.pages): pg.merge_page(bp,over=False)
    qmap={f'f{n:03d}':e[7] for n,e in enumerate(F)}
    for page in w.pages:
        for a in page.get('/Annots',[]):
            a=a.get_object(); a[NameObject('/Q')]=NumberObject(qmap[a['/T']])
    w._root_object['/AcroForm'][NameObject('/NeedAppearances')]=BooleanObject(True)
    def font(b): return w._add_object(DictionaryObject({NameObject('/Type'):NameObject('/Font'),NameObject('/Subtype'):NameObject('/Type1'),
            NameObject('/BaseFont'):NameObject(b),NameObject('/Encoding'):NameObject('/WinAnsiEncoding')}))
    fd=DictionaryObject({NameObject('/Helv'):font('/Helvetica'),NameObject('/HeBo'):font('/Helvetica-Bold')})
    w._root_object['/AcroForm'][NameObject('/DR')]=DictionaryObject({NameObject('/Font'):fd})
    for page in w.pages:
        for an in page.get('/Annots',[]):
            an=an.get_object(); ap=an.get('/AP')
            if ap: ap['/N'].get_object()[NameObject('/Resources')]=DictionaryObject({NameObject('/Font'):fd})
    # ---- diagram page
    im=Image.open(diag_src).convert('RGB'); K=2; im=im.resize((im.width*K,im.height*K),Image.LANCZOS); d=ImageDraw.Draw(im)
    X=lambda m:(542.5+(m-0.205)*892.4)*K
    Y=lambda kg:(430-(kg-750)*0.86)*K if kg<=950 else (258-(kg-950)*0.85)*K
    f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',12*K); fb=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',13*K)
    R=(200,20,20); B=(20,60,170)
    pts={'Z':(ZCG/1000,ZW),'L':(LCG/1000,LW),'S':(TOCG/1000,TOW)}
    d.line([X(pts['Z'][0]),Y(pts['Z'][1]),X(pts['S'][0]),Y(pts['S'][1])],fill=R,width=2*K)
    lab={'S':(f"Start: {de(TOW,2)} kg / {de(TOCG/1000,3)} m",272),'L':(f"Landung: ca. {round(LW)} kg / {de(LCG/1000,3)} m",312),'Z':(f"ohne Kraftstoff: {round(ZW)} kg / {de(ZCG/1000,3)} m",352)}
    for k,(m,kg) in pts.items():
        x,y=X(m),Y(kg); r=5*K; col=R if k!='Z' else B
        for yy in range(int(y),int(649*K),10*K): d.line([x,yy,x,min(yy+5*K,649*K)],fill=col,width=K)
        for xx in range(int(365*K),int(x),10*K): d.line([xx,y,min(xx+5*K,x),y],fill=col,width=K)
        t,ly=lab[k]; ly*=K; d.line([x,y,870*K,ly+8*K],fill=col,width=K); d.ellipse([x-r,y-r,x+r,y+r],fill=col)
        d.text((875*K,ly),t,font=fb if k=='S' else f,fill=col)
    d.text((875*K,392*K),'Schwerpunkt in Kategorie N und U',font=fb,fill=R)
    d.text((875*K,420*K),f'SP = {th(TOM)} kg·mm / {de(TOW,2)} kg',font=f,fill=(0,0,0))
    d.text((875*K,440*K),f'     = {de(TOCG)} mm = {de(TOCG/1000,3)} m',font=f,fill=(0,0,0))
    d.text((875*K,466*K),f"Verbrauch {de(burn_l)} l aus Haupttank",font=f,fill=(0,0,0))
    d.text((875*K,486*K),'(Hebelarm 1,12 m lt. FHB 4.1)',font=f,fill=(0,0,0))
    im.save(diag_out)
    W2,H2=landscape(A4); b2=io.BytesIO(); c2=canvas.Canvas(b2,pagesize=(W2,H2))
    c2.setFont('Helvetica-Bold',13); c2.drawString(40,H2-40,f"Schwerpunktberechnung D-EFMD – {cfg['title']}, {cfg['date']}")
    s=min((W2-80)/im.width,(H2-90)/im.height); c2.drawImage(diag_out,40,H2-70-im.height*s,im.width*s,im.height*s); c2.showPage(); c2.save()
    w.add_page(PdfReader(b2).pages[0])
    w.write(out)

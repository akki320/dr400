import sys; sys.path.insert(0,'/home/claude/scripts')
from gen import build
def L(to,msa,lvl,tas,tc,w,mh,gs,d,da,t,ta): return dict(to=to,msa=msa,lvl=lvl,tas=tas,tc=tc,w=w,mh=mh,gs=gs,d=d,da=da,t=t,ta=ta)
NOTAM_BASE=['PIB EDDZ2612221596 (22.12.2026, 20:27 UTC), gültig 23.12. 00-24 UTC · EDKL und EDLD: keine relevanten NOTAMs',
 'F3755: Hindernisbefeuerung Turm Wuppertal (511648N 0070757E) außer Betrieb bis 01.03.2027',
 'F3475: Windpark 1 NM ESE Wulfen (514253N 0070317E) 927 ft MSL / 806 ft AGL · F3316: Windrad 1,4 NM NW Datteln (513946N 0071659E) 959 ft MSL / 657 ft AGL',
 'D4137: Skybeamer 0,2 NM um 511339N 0064713E (3,6 NM SSE DUS) GND-FL100, tägl. 10-21 UTC · D4136: UAS Duisburg 0,6 NM um 512351N 0064348E, GND-400 ft AGL',
 'Navigation: Wipper VOR WYP U/S · Hamm DVOR/DME HMM 115,65 U/S · NDB LAA eingezogen · COLA DVOR/DME COL R250 unbrauchbar 0-31 NM unter 6.000 ft']
NOTAM_HIN=NOTAM_BASE+['M3289/M3288: UAS Wesel 1 NM um 514255N 0063127E und 0,4 NM um 514138N 0063557E, GND-394 ft AGL, bis 31.12.2026']
NOTAM_ZUR=NOTAM_BASE+['E4372 EDKB (Ausweich): 2 Mobilkräne 630 m SW THR 11, 657 ft MSL / 430 ft AGL, Platzrunde betroffen · EDLN CTR ab 23.12. 19:30 UTC deaktiviert']
WXH='DWD FBEU40 EDZE 221800 (RWZ Essen), gültig 22.12. 18 UTC – 23.12. 15 UTC · nächste Ausgabe 23.12. 05:00 UTC'
WX=['GAFOR-Tabelle liegt nur für 22.12. 12-18 UTC vor (31/33/34 O, 35 Bergisches Land D1) – Ausgabe für den Flugtag am 23.12. ab 05 UTC abrufen',
 'Lage: Tiefdruckzone Nordsee–Mittelmeer, milde Meeresluft; Nacht von W BKN ST 400-800 ft AGL mit Regen/Sprühregen, ostwärts ausbreitend',
 'Mi-Vormittag: im W Ausschichtung, Flachland SCT/BKN ST/SC 500-1.000 ft AGL (Tops ca. 4.000 ft), im O BKN/OVC 300-700 ft AGL, Bergland in Wolken',
 'Mi-Mittag im O anhebend auf 2.000-3.000 ft AMSL; Mi-Nachmittag von W erneut BKN/OVC ab 2.000-3.000 ft AMSL mit Regen, später 1.000-1.500 ft AGL',
 'Sicht meist 15-25 km, im Regen/Sprühregen 2-10 km, bei aufliegender Bewölkung < 500 m · 0°-Grenze 3.500-4.500 ft · Vereisung mäßig in Wolken ab FZLVL',
 'Wind/Temp 09 UTC (Geb. 31-34): 500 ft 230/15 +5 °C · 1.000 ft 230/15 +4 °C · 2.000 ft 260/25 +2 °C | (35-39): 2.000 ft 270/20 +2 °C · SU Düsseldorf 15:28 UTC']
PR_EDKL='EDKL 1.100 ft MSL (33 RH / 15 LH)'; PR_EDLD='EDLD 1.200 ft MSL (08 RH / 26 LH)'
AD_EDKL=lambda w:['EDKL Leverkusen','147/327','925 x 30','895/730','157','5',w,'','Gras','X','PPR · Winter 09:00-17:30 (o. SS) · PR 1.100 ft MSL']
AD_EDLD=lambda w:['EDLD Dinslaken','082/262','1500 x 30','1400/1000','213','5',w,'','Asphalt','–','LDA 26: 1000 m (< 2000 kg) · PR 1.200 ft MSL']
AD_EDLM=['EDLM Marl-Loemühle','07/25','830 x 20','','241','','','','Asphalt','–','Winter 07:30-SS+30 (O/T PPR) · PR 1.300 ft MSL']
AD_EDKB=['EDKB Bonn-Hangelar','','','','197','','','','','','Bonn-Hangelar Radio 135,155 · AD-Daten n. im Pack']
NOTAM_NEW=['VFR eBulletin PIB EDDZ2612230529 (23.12.2026, 07:05 UTC) geprüft – keine relevanten NOTAMs für den Flug vorhanden.','','','','','']
GAFOR=dict(until=('12','00'),head='DWD GAFOR Deutschland 23.12.2026, 10-12 UTC · Querschnitt EDKL-EDLD 09 UTC',
 lines=['GAFOR: Niederrhein/Ruhrgebiet (EDDL, EDLM, EDLD) D1, teils Sprühregen · Raum Köln (EDDK, ETNN) O · EDKL am Übergang O / D1',
  'GAFOR: Bergisches Land (EDKN) M2 – Strecke Sonnborner Kreuz am Rand · Sauerland/Siegerland (EDKD, EDGS) X',
  'Querschnitt: tiefe Wolkenschicht entlang der ganzen Strecke ca. 1.200-2.300 ft AMSL, darunter frei; nächste Schicht um FL120-FL145',
  'Wind um 1.000 ft SW 10-15 kt, ab 3.000 ft W 25 kt · 0°-Grenze ca. 4.300 ft, -10 °C um FL100',
  'Achtung: Abschnitte mit 1.700/1.900 ft (inkl. Ausweichstrecke) liegen in der Wolkenschicht (Untergrenze ca. 1.200 ft) – Höhe anpassen',
  'Vor Abflug METAR/TAF EDDK, EDDL, EDLV prüfen'])
AD_EDKL_HA=['EDKL Leverkusen','147/327','925 x 30','895/730','157','5','230/15','','Gras','X','']
hin_common=dict(date='23.12.2026',dep='EDKL Leverkusen',dest='EDLD Dinslaken',dep_info='Leverkusen Radio 122,430',dest_info='Dinslaken Radio 122,705',
  fuel_l=110.0,range='2:35',safe='2:05',ss='15:25',notam=NOTAM_HIN,wx_head=WXH,wx=WX,
  ad=[AD_EDKL('230/15'),AD_EDLD('230/15'),AD_EDLM],
  perf=dict(dep_icao='EDKL',dep_rwy='15',dep_elev=157,dep_grass=True,dest_icao='EDLD',dest_rwy='26',dest_elev=213,T=5,tora='895',lda='1000'))
zur_common=dict(date='23.12.2026',dep='EDLD Dinslaken',dest='EDKL Leverkusen',dep_info='Dinslaken Radio 122,705',dest_info='Leverkusen Radio 122,430',
  fuel_l=78.0,range='1:41',safe='1:11',ss='15:28',notam=NOTAM_ZUR,wx_head=WXH,wx=WX,
  ad=[AD_EDLD('230/15'),AD_EDKL('230/15'),AD_EDKB],
  perf=dict(dep_icao='EDLD',dep_rwy='26',dep_elev=213,dep_grass=False,dest_icao='EDKL',dest_rwy='33',dest_elev=157,T=5,tora='1400',lda='700'))
EDLM=dict(icao='EDLM',short='Marl-Loem.',msa=2300,lvl=2100,tas=125,tc=81,w='262/26',mh=77,gs=151,d='11',t=5,rem='Marl Radio 134,610 · PR 1.300 ft MSL')
flights={
'Hin':dict(hin_common,title='Hin EDKL–EDLD',etd='09:00',total_nm=48,
  info=['Köln/Bonn Tower (VFR) 124,980  ·  Köln/Bonn Arrival 121,055  ·  ATIS EDDK 112,150 / 132,130',
        'FIS Langen Information 129,875 (nach Verlassen PR)  ·  Langen Radar 135,350 / 128,555  ·  Segelflug Dorsten-Am Kanal 118,690',
        'Achtung: geplante Höhen 1.100-2.100 ft liegen unter der MSA (bis 2.800 ft zwischen AK Wuppertal Nord und EON Tower)',
        f'Platzrunden: {PR_EDKL}  ·  {PR_EDLD}  ·  EDLM 1.300 ft MSL (07 RH / 25 LH)'],
  legs=[L('AK Leverkusen',2000,1100,124,325,'254/17',314,94,'4,7','4,7',3,3),
        L('Fernmeldeturm Witzhelden',2300,1900,125,38,'266/23',26,138,'6,3','11',3,6),
        L('AK Wuppertal Nord',2400,2100,125,27,'268/24',14,135,'13','24',6,11),
        L('EON Tower',2800,2100,125,310,'268/24',299,108,'12','36',7,18),
        L('Dreieck Bottrop',2000,1400,124,333,'249/24',319,113,'7,3','43',4,22),
        L('EDLD Dinslaken',2300,1200,124,319,'245/23',305,118,'4,6','48',2,24)],
  alt=EDLM,
  rem=['PR 15 LH, Abflug aus Gegenanflug','FIS Langen Information 129,875','NOTAM: Turm Wuppertal unbefeuert','BAM 114,000',
       'Segelflug Dorsten-Am Kanal 118,690','Dinslaken Radio 122,705 · via PR'],
  fz=dict(cruise=('0:24',15.2),altn=('0:05',2.7),min=63.5,extra=('1:18',46.5),add=1.5)),
'Hin Ameise':dict(hin_common,p4combo=True,notam=NOTAM_NEW,gafor=GAFOR,ad=[AD_EDKL_HA,AD_EDLD('230/15'),AD_EDLM],title='Hin Ameise EDKL–EDLD',etd='09:00',total_nm=45,
  info=['Köln/Bonn Tower (VFR) 124,980  ·  Köln/Bonn Sector Dünnwald CTR (HX)  ·  Langenfeld Radio 133,165',
        'FIS Langen Information 129,875 (nach Verlassen PR)  ·  Langen Radar 135,350 / 128,555  ·  Segelflug Dorsten-Am Kanal 118,690',
        'Achtung: geplante Höhen 1.300-1.900 ft liegen unter der MSA (bis 2.800 ft Sonnborner Kreuz – EON Tower) · Echo = VRP Düsseldorf',
        f'Platzrunden: {PR_EDKL}  ·  {PR_EDLD}  ·  EDLM 1.300 ft MSL (07 RH / 25 LH)'],
  legs=[L('AK Leverkusen',2000,1300,124,326,'255/18',315,107,'4,6','4,6',3,3),
        L('Echo (EDDL)',2200,1300,124,345,'251/23',331,123,'9,3','14',5,7),
        L('Sonnborner Kreuz',2200,1700,125,62,'261/21',55,147,'6,5','20',3,10),
        L('EON Tower',2800,1900,125,346,'264/23',332,122,'13','33',6,16),
        L('Dreieck Bottrop',2000,1300,124,333,'244/24',319,118,'7,3','40',4,20),
        L('EDLD Dinslaken',2300,1300,124,326,'244/24',312,123,'4,4','45',2,22)],
  alt=dict(EDLM,lvl=1900,w='256/24',mh=78,gs=149),
  rem=['PR 15 LH, Abflug aus Gegenanflug','Langenfeld Radio 133,165','BAM 114,000','NOTAM: Turm Wuppertal unbefeuert',
       'Segelflug Dorsten-Am Kanal 118,690','Dinslaken Radio 122,705'],
  fz=dict(cruise=('0:22',13.2),altn=('0:05',2.8),res=('0:30',18.0),min=52.2,extra=('1:36',57.8),add=1.3)),
'Zurück':dict(zur_common,title='Zurück EDLD–EDKL',etd='10:00',total_nm=48,
  info=['Dinslaken Radio 122,705  ·  FIS Langen Information 129,875 / 123,525  ·  Langen Radar 128,555 / 135,350',
        'Köln/Bonn Tower (VFR) 124,980  ·  Köln/Bonn Arrival 121,055  ·  ATIS EDDK 112,150 / 132,130  ·  Leverkusen Radio 122,430',
        'Achtung: geplante Höhen 1.100-2.100 ft liegen unter der MSA (bis 2.800 ft zwischen EON Tower und AK Wuppertal Nord)',
        f'Platzrunden: {PR_EDLD}  ·  {PR_EDKL}  ·  Ausweich EDKB Bonn-Hangelar Radio 135,155'],
  legs=[L('Dreieck Bottrop',2300,1200,124,139,'242/23',146,128,'4,5','4,5',2,2),
        L('EON Tower',2000,1400,124,153,'246/24',161,117,'7,3','12',4,6),
        L('AK Wuppertal Nord',2800,2100,125,130,'264/24',135,132,'12','24',6,12),
        L('Fernmeldeturm Witzhelden',2400,2100,125,207,'263/24',213,110,'13','37',7,19),
        L('AK Leverkusen',2300,1900,125,218,'261/23',222,108,'6,3','43',4,22),
        L('EDKL Leverkusen',2000,1100,124,145,'254/18',149,139,'4,7','48',3,25)],
  alt=dict(icao='EDKB',short='Bonn-Hang.',msa=2100,lvl=2100,tas=125,tc=158,w='256/20',mh=164,gs=126,d='16',t=8,rem='Bonn-Hangelar Radio 135,155'),
  rem=['Abflug über PR EDLD · Dinslaken Radio','FIS Langen Information 129,875','BAM 114,000','NOTAM: Turm Wuppertal unbefeuert',
       'Köln/Bonn Tower (VFR) 124,980','PR 33 RH: Gegen-, Quer-, Endanflug'],
  fz=dict(cruise=('0:25',14.5),altn=('0:08',4.5),min=64.5,extra=('0:22',13.5),add=1.5)),
'Zurück Ameise':dict(zur_common,p4combo=True,notam=NOTAM_NEW,gafor=GAFOR,title='Zurück Ameise EDLD–EDKL',etd='10:00',total_nm=45,
  info=['Dinslaken Radio 122,705  ·  FIS Langen Information 129,875 / 123,525  ·  Langen Radar 128,555 / 135,350',
        'Langenfeld Radio 133,165  ·  Köln/Bonn Tower (VFR) 124,980  ·  Arrival 121,055  ·  ATIS EDDK 112,150 / 132,130  ·  Leverkusen Radio 122,430',
        'Achtung: geplante Höhen 1.300-1.900 ft liegen unter der MSA (bis 2.800 ft EON Tower – Sonnborner Kreuz) · Echo = VRP Düsseldorf',
        f'Platzrunden: {PR_EDLD}  ·  {PR_EDKL}  ·  Ausweich EDKB Bonn-Hangelar Radio 135,155'],
  legs=[L('Dreieck Bottrop',2300,1300,124,146,'241/24',154,107,'4,4','4,4',2,2),
        L('EON Tower',2000,1300,124,153,'241/24',161,121,'7,3','12',4,6),
        L('Sonnborner Kreuz',2800,1900,125,166,'260/23',174,114,'13','24',7,13),
        L('Echo (EDDL)',2200,1700,125,242,'257/22',241,103,'6,5','31',4,17),
        L('AK Leverkusen',2200,1300,124,165,'246/24',172,122,'9,3','40',5,21),
        L('EDKL Leverkusen',2000,1300,124,146,'253/19',151,128,'4,6','45',2,23)],
  alt=dict(icao='EDKB',short='Bonn-Hang.',msa=2100,lvl=1900,tas=125,tc=158,w='253/19',mh=163,gs=125,d='16',t=8,rem='Bonn-Hangelar Radio 135,155'),
  rem=['Dinslaken Radio 122,705','FIS Langen Information 129,875','NOTAM: Turm Wuppertal unbefeuert','Echo (EDDL) · Langenfeld Radio 133,165',
       'Leverkusen Radio 122,430','PR 33 RH: Gegen-, Quer-, Endanflug'],
  fz=dict(cruise=('0:23',14.5),altn=('0:08',4.6),res=('0:30',18.0),min=55.5,extra=('0:38',22.5),add=1.4)),
}
import os
os.makedirs('/home/claude/out/EDLD',exist_ok=True)
for k,cfg in flights.items():
    fn=k.replace('ü','ue')
    build(cfg,'/home/claude/in/form.pdf',f'/home/claude/out/EDLD/Flugdurchfuehrungsplan {fn} 2026-12-23.pdf',
          '/mnt/user-data/uploads/48731de9-image.png',f'/home/claude/out/EDLD/Ladediagramm {fn} 2026-12-23.png')
    wb=cfg['_wb']; p=cfg['_perf']
    print(k, {a:round(b,1) for a,b in wb.items()}, p)

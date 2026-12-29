/* Flugzeugprofile. Je Flugzeug: Wägung, Hebelarme, Grenzen, Tanks, Leistungstabellen, Limits, Quellen und offene Punkte.
   Regeln: Nur Werte aus den Unterlagen des jeweiligen Flugzeugs. Was dort fehlt oder sich widerspricht, ist null und erscheint
   als „keine Daten“; es wird nichts geschätzt und nichts von einem anderen Muster übernommen.
   Massen kg, Hebelarme m (Anzeige in der Einheit des Handbuchs, cg), Strecken m als [Rollen, über 15 m], Höhen ft, Tanks L ausfliegbar.
   Die D-EFMD rechnet ihre Strecken weiter in rechenweg.js, alle anderen in strecken.js. */
const FZG={};
const HB='Handbuch';

FZG['D-EFMD']={
  id:'D-EFMD', typ:'Robin DR 400/180', typPdf:'Robin DR400/180', stand:'20.10.2021', cg:{k:1,u:'m',d:3},
  empty:{m:635.85,arm:0.316,mom:201.053},           // Rüstbericht 20.10.2021 / FHB 4.1
  st:[{t:'Pilot + Passagier vorne',f:['pil','cop'],arm:0.41,z:'r1'},{t:'Rückbank',f:['rl','rr'],arm:1.19,z:'r2'},{t:'Gepäck',f:['bag'],arm:1.90,z:'b1'}], // FHB 4.1
  tanks:[{k:['rear'],t:'Kraftstoff hinten',arm:1.12},{k:['fl','fr'],t:'Kraftstoff vorne',arm:0.10},{k:['aux'],t:'Zusatztank',arm:1.61}], // FHB 4.1, 8.8
  mtom:1100, mlm:1045, utilMax:950, bagMax:60,       // FHB 2.2, 2.3
  cap:{rear:110,fl:40,fr:40,aux:50},                  // FHB 2.5, 8.8
  mac:1.71, aftLim:0.564, aftU:0.564,                  // FHB 2.2
  cgN:[[750,0.205],[1100,0.428]], cgU:[[750,0.205],[950,0.428]],
  chart:{x0:.15,x1:.62,dx:.05,y0:600,y1:1150,n:[.52,1020],u:[.52,800],ud:[.545,630]},
  xw:{to:22,ld:22,w:15,src:'FHB 5.1'}
};

/* ===== D-EVSC ===== */
FZG['D-EVSC']={
  id:'D-EVSC', typ:'Reims/Cessna F172P', typPdf:'Cessna F172P', geprueft:'29.12.2026', stand:'05.07.2017', cg:{k:1,u:'m',d:3},
  leer:'Wägebericht 05.07.2017', bezug:'Bezugsebene: Vorderseite des Brandschotts.', hbCg:'FHB 2 und 6',
  empty:{m:711,arm:704.13/711,mom:704.13},
  st:[{t:'Pilot + Passagier vorne',f:['pil','cop'],arm:0.94,z:'r1'},{t:'Rückbank',f:['rl','rr'],arm:1.85,z:'r2'},{t:'Gepäckraum 1',f:['bag'],arm:2.41,z:'b1'},{t:'Gepäckraum 2',f:['bag2'],arm:3.12,z:'b2'}],
  tanks:[{k:['fl','fr'],t:'Kraftstoff Flügeltanks',arm:1.22}], cap:{rear:0,fl:94.5,fr:94.5,aux:0},
  mtom:1089, mlm:1089, utilMax:953, bagMax:54, aftLim:1.20, aftU:1.03, cgN:[[885,.89],[1089,1.00]], cgU:[[885,.89],[953,.93]],
  chart:{x0:.80,x1:1.30,dx:.05,y0:650,y1:1150,n:[1.13,1000],nd:[1.16,700],u:[.96,800],ud:[.92,700]},
  felder:{bag:['Gepäckraum 1','höchstens 54 kg, zusammen mit Raum 2'],bag2:['Gepäckraum 2','höchstens 23 kg'],ffl:['Tank links','ausfliegbar 94,5 L'],ffr:['Tank rechts','ausfliegbar 94,5 L']},
  tankHinweis:'Einzutragen ist der ausfliegbare Kraftstoff: Peilwert minus 7,5 L je Tank.',
  pruef:n=>[n('bag')+n('bag2')>54&&`Gepäck zusammen ${f(n('bag')+n('bag2'))} kg, erlaubt sind 54 kg (FHB 6).`,n('bag2')>23&&`Gepäckraum 2 mit ${f(n('bag2'))} kg über 23 kg (FHB 6).`],
  uText:'Beladung erfüllt auch Kategorie U (≤ 953 kg, Rückbank und Gepäckraum leer).', nText:'Kategorie N. Trudeln verboten, Schräglage höchstens 60° (FHB 2).',
  xw:{to:15,ld:15,w:10,src:'FHB 4, nachgewiesen'}, tag:null,
  vor:{rho:'0.72',taxi:'4.2',climbAdd:'8',pwr:'2400'}, rhoTxt:'FHB: 0,72 kg/L', taxiTxt:'FHB 5-7: 4,2 L für Anlassen, Rollen und Start',
  steig:{src:'FHB 5-7',alts:[0,1000,2000,3000,4000,5000,6000,7000,8000,9000,10000,11000,12000],l:[0,1.1,2.2,3.7,5.3,6.4,8.3,9.8,11.7,13.6,15.9,18.5,21.9]},
  reise:{src:'FHB 5-8',note:'Reiseleistung für 1089 kg, ISA, armes Gemisch.',v:'kt',e:{
    2500:{l:'2500 U/min',alts:[2000,4000,6000,8000,10000,12000],v:[114,114,113,112,111,109],lph:[32.2,30.7,29.5,28,26.9,25.7],pct:[76,73,69,66,64,61]},
    2400:{l:'2400 U/min',alts:[2000,4000,6000,8000,10000,12000],v:[109,108,107,106,105,103],lph:[29.1,27.6,26.5,25.4,24.6,25.8],pct:[69,65,63,60,58,56]},
    2300:{l:'2300 U/min',alts:[2000,4000,6000,8000,10000,12000],v:[103,102,101,100,98,96],lph:[26.1,25,24.2,23.5,22.7,22.3],pct:[62,59,57,55,53,51]},
    2200:{l:'2200 U/min',alts:[2000,4000,6000,8000,10000],v:[97,96,95,93,91],lph:[23.8,23.1,22.3,21.6,21.6],pct:[55,54,52,50,49]},
    2100:{l:'2100 U/min',alts:[2000,4000,6000],v:[91,89,88],lph:[21.9,21.6,20.8],pct:[50,48,47]}}},
  to:{src:'FHB 5-5',bed:'Kurzstart, Klappen 10°, befestigte, ebene, trockene Bahn',cols:[907,998,1089],alts:[0,1000,2000,3000,4000,5000,6000,7000,8000],temps:[0,10,20,30,40],
    wind:{pro:9,pct:10,rueck:{pro:2,pct:10,max:10}},gras:{von:0,pct:15,t:'15 % der Rollstrecke'},
    d:{1089:[[[[242,445],[262,479],[282,514],[303,552],[325,593]],[[267,489],[287,526],[309,567],[332,610],[357,657]],[[293,539],[315,582],[340,628],[366,677],[393,750]],[[322,597],[347,646],[375,700],[404,756],[434,818]],[[355,666],[384,721],[413,783],[447,850],[480,924]],[[392,745],[424,811],[457,882],[494,963],[532,1053]],[[434,840],[469,919],[507,1006],[549,1103],[591,1216]],[[482,957],[521,1052],[564,1160],[610,1286],null],[[535,1101],[581,1224],[628,1365],null,null]]],
      998:[[[[198,364],[213,390],[229,419],[245,448],[264,480]],[[216,399],[233,428],[251,460],[270,492],[290,529]],[[238,439],[256,471],[276,506],[297,544],[318,584]],[[261,483],[282,520],[303,559],[326,602],[351,649]],[[288,533],[311,576],[335,622],[360,671],[387,724]],[[317,593],[343,642],[369,693],[398,751],[428,812]],[[350,661],[378,718],[408,779],[440,846],[474,920]],[[387,744],[419,809],[453,881],[489,962],[527,1052]],[[430,841],[465,919],[503,1007],[544,1106],[587,1221]]]],
      907:[[[[160,296],[172,315],[184,338],[198,361],[212,386]],[[174,323],[187,346],[203,370],[216,395],[233,422]],[[190,354],[206,378],[221,405],[238,434],[256,456]],[[210,387],[225,416],[244,447],[262,479],[280,514]],[[230,427],[248,457],[268,492],[288,529],[309,568]],[[253,471],[274,506],[296,546],[317,587],[341,631]],[[280,521],[302,562],[326,607],[351,654],[376,706]],[[309,579],[334,626],[360,678],[389,733],[418,794]],[[343,645],[370,703],[399,762],[430,828],[463,899]]]]}},
  ld:{src:'FHB 5-11',bed:'Klappen 30°, stärkstes Bremsen, befestigte, ebene, trockene Bahn, 61 kt',cols:[1089],alts:[0,1000,2000,3000,4000,5000,6000,7000,8000],temps:[0,10,20,30,40],
    wind:{pro:9,pct:10,rueck:{pro:2,pct:10,max:10}},gras:{von:0,pct:45,t:'45 % der Rollstrecke'},
    d:{1089:[[[[155,376],[162,386],[168,395],[174,404],[178,411]],[[162,386],[168,395],[174,404],[180,415],[186,424]],[[168,395],[174,405],[180,415],[186,424],[192,434]],[[174,405],[180,415],[187,425],[194,436],[200,445]],[[181,416],[187,427],[194,436],[201,448],[207,457]],[[187,427],[195,437],[201,448],[209,460],[215,469]],[[195,437],[291,448],[209,460],[216,472],[222,482]],[[203,450],[210,482],[216,472],[224,485],[232,497]],[[210,462],[218,474],[226,486],[233,498],[241,511]]]]}},
  lim:{u:'kt',v:[['V<sub>NE</sub>',158,'roter Strich'],['V<sub>NO</sub>',127,'gelber Bogen 127–158: nur ruhige Luft'],['V<sub>A</sub> bei 1089 kg',99,''],['V<sub>A</sub> bei 907 kg',92,''],['V<sub>A</sub> bei 726 kg',82,''],['V<sub>A</sub> Kategorie U, 953 kg',102,''],['V<sub>FE</sub> 10°',110,''],['V<sub>FE</sub> 10–30°',85,'weißer Bogen 33–85'],['Grüner Bogen ab',44,'44–127 kt'],['Fenster offen',158,'']],
    vp:[['Steigen nach dem Start','70–80',''],['Kurzstart, 15 m Höhe',56,'Klappen 10°'],['Bestes Steigen V<sub>Y</sub>',76,'NN; 71 kt in 10000 ft'],['Bester Steigwinkel V<sub>X</sub>',60,'NN; 65 kt in 10000 ft'],['Anflug ohne Klappen','65–75',''],['Anflug Klappen 30°','60–70',''],['Kurzlandung',61,'Klappen 30°'],['Durchstarten',55,'Klappen 20°']],
    vs:{h:['kt IAS, hintere SP-Lage','0°','30°','45°','60°'],r:[['Klappen ein',44,47,52,62],['Klappen 10°',35,38,42,49],['Klappen 30°',33,35,39,47]],n:'FHB 5-12, 1089 kg. Bei vorderer Schwerpunktlage mit Klappen 10°: 37, 40, 44, 52 kt; sonst gleich.'},
    m:[['Höchstmasse Start und Landung','1089 kg (Rollen 1092 kg)','2'],['Höchstmasse Kategorie U','953 kg','2'],['Gepäck','Raum 1 max. 54 kg, Raum 2 max. 23 kg, zusammen max. 54 kg','6'],['Schwerpunkt vorne N','0,89 m ≤ 885 kg … 1,00 m bei 1089 kg','2'],['Schwerpunkt hinten N','1,20 m','2'],['Schwerpunkt U','0,89 m ≤ 885 kg … 0,93 m bei 953 kg, hinten 1,03 m','2'],['Lastvielfache N','+3,8 / −1,52, Klappen aus +3,0','2'],['Lastvielfache U','+4,4 / −1,76, Klappen aus +3,0','2'],['Seitenwind nachgewiesen','15 kt','4']],
    e:[['Motor','Lycoming O-320-D2J, 160 PS'],['Höchstdrehzahl','2700 U/min'],['Drehzahl grüner Bereich','2100–2450 (NN), –2575 (5000 ft), –2700 (10000 ft)'],['Öltemperatur','38–118 °C, max. 118 °C'],['Öldruck','min. 20, normal 50–90, max. 115 psi']],
    o:[['Kraftstoff','AVGAS 100LL oder 100/130','2'],['Tanks','2 × 102 L, ausfliegbar 2 × 94,5 L','2'],['Betrieb','Tag-VFR, Nacht und IFR je nach Ausrüstung, nicht in Vereisung','2'],['Trudeln','in Kategorie N verboten','2'],['Klappen','Start 0–10°, Landung 0–30°','2']]},
  zusatz:{t:'Peilstab: Anzeige in mm und Liter je Tank',src:'Fuel-Finger D-EVSC',h:['Liter','mm'],r:[[10,5],[15,15],[20,25],[25,35],[30,40],[35,45],[40,55],[45,60],[50,65],[55,70],[60,80],[65,85],[70,95],[75,100],[80,110],[85,120],[90,130],[95,135],[100,145]]},
  docs:['Flughandbuch Reims/Cessna F172P (1984), Abschnitte 1 bis 7 als Scan','Wägebericht vom 05.07.2017 (711 kg, 0,99 m, 704,13 mkg)','Fuel-Tabelle (Peilstab)'],
  offen:['<b>Leermasse.</b> Der Wägebericht 2017 nennt 711 kg. Auf FHB-Seite 6-12 stehen noch ältere, zum Teil gestrichene Einträge (713 kg, 734,6 kg, 723,7 kg). Bitte klären, welcher Stand gilt.','<b>Nicht ausfliegbarer Kraftstoff.</b> Offen ist, ob die 15 L (10,8 kg) in den 711 kg enthalten sind. Das Dashboard rechnet, als wären sie enthalten, wie es das FHB für die Grundmasse vorsieht.','<b>Druckfehler im FHB, so übernommen:</b> Landung 6000 ft/10 °C Rollstrecke 291 m und 7000 ft/10 °C 482 m (beide eher zu lang), Start 2000 ft/40 °C bei 907 kg 456 m (wohl rund 10 m zu kurz) und bei 1089 kg 750 m (eher zu lang), Reise 12000 ft/2400 U/min 25,8 L/h (eher zu hoch).']
};

/* ===== D-EEVJ ===== */
FZG['D-EEVJ']={
  id:'D-EEVJ', typ:'Reims/Cessna F172M', typPdf:'Cessna F172M', geprueft:'29.12.2026', stand:'26.02.2019', cg:{k:1,u:'m',d:3},
  leer:'FHB 6-39, Eintrag 26.02.2019', bezug:'Bezugsebene: Vorderseite des Brandschotts.', hbCg:'FHB 2 und 6',
  empty:{m:701,arm:703/701,mom:703}, oel:{m:6.8,arm:-2/6.8,mom:-2},
  st:[{t:'Pilot + Passagier vorne',f:['pil','cop'],arm:0.94,z:'r1'},{t:'Rückbank',f:['rl','rr'],arm:1.85,z:'r2'},{t:'Gepäckraum 1',f:['bag'],arm:2.41,z:'b1'},{t:'Gepäckraum 2',f:['bag2'],arm:3.12,z:'b2'}],
  tanks:[{k:['fl','fr'],t:'Kraftstoff Flügeltanks',arm:1.22}], cap:{rear:0,fl:72,fr:72,aux:0},
  mtom:1043, mlm:1043, utilMax:910, bagMax:54, aftLim:1.20, aftU:1.03, cgN:[[885,.89],[1043,.98]], cgU:[[885,.89],[910,.90]],
  chart:{x0:.80,x1:1.30,dx:.05,y0:650,y1:1100,n:[1.13,980],nd:[1.16,700],u:[.96,800],ud:[.92,700]},
  felder:{bag:['Gepäckraum 1','höchstens 54 kg, zusammen mit Raum 2'],bag2:['Gepäckraum 2','höchstens 23 kg'],ffl:['Tank links','ausfliegbar 72 L'],ffr:['Tank rechts','ausfliegbar 72 L']},
  tankHinweis:'Einzutragen ist der ausfliegbare Kraftstoff: Peilwert minus 7,5 L je Tank.',
  pruef:n=>[n('bag')+n('bag2')>54&&`Gepäck zusammen ${f(n('bag')+n('bag2'))} kg, erlaubt sind 54 kg (FHB 6).`,n('bag2')>23&&`Gepäckraum 2 mit ${f(n('bag2'))} kg über 23 kg (FHB 6).`],
  uText:'Beladung erfüllt auch Kategorie U (≤ 910 kg, Rückbank und Gepäckraum leer).', nText:'Kategorie N. Trudeln verboten (FHB 2).',
  xw:{to:20,ld:15,w:10,src:'FHB 4'}, tag:null,
  vor:{rho:'0.72',taxi:'3.8',climbAdd:'7',pwr:'2400'}, rhoTxt:'FHB: 0,72 kg/L', taxiTxt:'FHB 5-6: 3,8 L für Warmlauf und Start',
  steig:{src:'FHB 5-6, 1043 kg',alts:[0,5000,10000],l:[0,6,14.4]},
  reise:{src:'FHB 5-2',note:'Reiseleistung für 1043 kg, ISA.',v:'mph',e:{
    2600:{l:'2600 U/min',alts:[2500,5000,7500,10000],v:[133,133,133,131],lph:[32.6,30.7,28.8,27.6],pct:[78,73,69,66]},
    2500:{l:'2500 U/min',alts:[2500,5000,7500,10000,12500],v:[128,128,126,124,122],lph:[29.1,28,26.9,25.7,24.6],pct:[70,66,63,59,56]},
    2400:{l:'2400 U/min',alts:[2500,5000,7500,10000,12500],v:[122,121,119,117,115],lph:[26.9,25.7,25,24.2,23.5],pct:[63,60,57,54,51]},
    2300:{l:'2300 U/min',alts:[2500,5000,7500,10000],v:[116,114,112,110],lph:[25,24.2,23.5,22.7],pct:[57,54,51,48]},
    2200:{l:'2200 U/min',alts:[2500,5000],v:[109,107],lph:[23.5,22.7],pct:[51,48]}}},
  to:{src:'FHB 5-4',bed:'Klappen ein, befestigte, ebene, trockene Bahn',cols:[770,907,1043],alts:[0,2500,5000,7500],temps:null,w:[0,10,20],
    warm:{pro:14,pct:10,t:'10 % je 14 °C über Standardtemperatur'},gras:{von:1,pct:7,t:'7 % der Strecke über 15 m'},
    d:{1043:[[[[264,465]],[[317,582]],[[383,756]],[[477,1175]]],[[[187,357]],[[229,453]],[[280,596]],[[354,948]]],[[[123,259]],[[154,335]],[[192,451]],[[247,739]]]],
      907:[[[[192,334]],[[230,404]],[[276,495]],[[341,657]]],[[[133,250]],[[162,306]],[[197,381]],[[247,514]]],[[[84,177]],[[104,219]],[[130,277]],[[181,383]]]],
      770:[[[[133,238]],[[158,280]],[[190,334]],[[233,418]]],[[[88,174]],[[108,207]],[[131,250]],[[163,317]]],[[[53,117]],[[66,143]],[[82,175]],[[105,227]]]]}},
  ld:{src:'FHB 5-5',bed:'Klappen 40°, Leerlauf, befestigte, ebene, trockene Bahn, 70 mph',cols:[1043],alts:[0,2500,5000,7500],temps:null,ohneTemp:'Das FHB nennt für die Landung keine Temperaturkorrektur.',
    wind:{pro:5,pct:10,max:20},gras:{von:1,pct:20,t:'20 % der Strecke über 15 m'},d:{1043:[[[[158,381]],[[170,400]],[[184,422]],[[200,445]]]]}},
  lim:{u:'mph',v:[['V<sub>NE</sub>',182,'roter Strich'],['V<sub>NO</sub>',145,'gelber Bogen 145–182: nur ruhige Luft'],['V<sub>A</sub>',112,''],['V<sub>FE</sub>',100,'weißer Bogen 54–100'],['Grüner Bogen ab',61,'61–145 mph']],
    vp:[['Abheben',60,''],['Steigen nach dem Start','75–85',''],['Über Hindernis',68,'Klappen ein; 65 mph mit 10°'],['Bestes Steigen V<sub>Y</sub>',91,'NN; 80 mph in 10000 ft'],['Bester Steigwinkel V<sub>X</sub>',75,''],['Anflug ohne Klappen','70–80',''],['Anflug mit Klappen','65–75',''],['Kurzlandung',70,'Klappen 40°'],['Durchstarten',65,'Klappen 20°']],
    vs:{h:['mph CAS','0°'],r:[['Klappen ein',57],['Klappen 10°',52],['Klappen 40°',49]],n:'FHB 5, 1043 kg.'},
    m:[['Höchstmasse Start und Landung','1043 kg','2'],['Höchstmasse Kategorie U','910 kg','2'],['Gepäck','Raum 1 max. 54 kg, Raum 2 max. 23 kg, zusammen max. 54 kg','6'],['Schwerpunkt vorne N','0,89 m ≤ 885 kg … 0,98 m bei 1043 kg','2'],['Schwerpunkt hinten N','1,20 m','2'],['Schwerpunkt U','0,89 m ≤ 885 kg … 0,90 m bei 910 kg, hinten 1,03 m','2'],['Lastvielfache N','+3,8 / −1,52, Klappen aus +3,0','2'],['Lastvielfache U','+4,4 / −1,76','2'],['Seitenwind','Start 20 kt, Landung 15 kt','4']],
    e:[['Motor','Lycoming O-320-E2D, 150 PS'],['Höchstdrehzahl','2700 U/min'],['Drehzahl grüner Bereich','2200–2500 (NN), –2600 (5000 ft), –2700 (10000 ft)'],['Öltemperatur','max. 118 °C'],['Öldruck','min. 25, normal 60–90, max. 100 psi'],['Ölmenge','7,6 L']],
    o:[['Kraftstoff','AVGAS min. 80/87, 100/130','2'],['Tanks','ausfliegbar 2 × 72 L, nicht ausfliegbar je 7,5 L','2'],['Betrieb','nicht in Vereisung','2'],['Reiseleistung','höchstens 75 %','4']]},
  zusatz:{t:'Peilstab: Anzeige in mm und Liter je Tank',src:'Fuel-Finger D-EEVJ',h:['Liter','mm'],r:[[7.5,15],[15,30],[22.5,42],[30,57],[37.5,70],[45,85],[52.5,97],[60,113],[67.5,127],[75,140]]},
  docs:['Flughandbuch Reims/Cessna F172M (Scan) und eigenes Kapitel 6','Handschriftlicher Eintrag vom 26.02.2019 auf FHB-Seite 6-39 (701,0 kg, 703 mkg)','Fuel-Tabelle (Peilstab)'],
  offen:['<b>Wägebericht 2019 fehlt.</b> Grundlage ist nur der handschriftliche Eintrag im FHB. Der letzte beiliegende Bericht (Umrüstung 04.03.2000) nennt 687,12 kg.','<b>Motoröl.</b> Das FHB-Formular zählt 6,8 kg Öl zusätzlich zur Leermasse, so rechnet auch das Dashboard. Ob das Öl in den 701 kg schon enthalten ist, steht nicht dabei; dann wäre die Masse 6,8 kg zu hoch.','<b>Druckfehler im FHB, so übernommen:</b> Start 907 kg, 20 kt, 7500 ft Rollstrecke 181 m (eher zu lang).','<b>Gegenwind bei der Landung:</b> 10 % je 5 kt nach FHB, das Dashboard rechnet höchstens 20 kt an.']
};

/* ===== D-EQCB ===== */
FZG['D-EQCB']={
  id:'D-EQCB', typ:'Breezer B600 Elegance', typPdf:'Breezer B600', geprueft:'29.12.2026', stand:'06.10.2021', cg:{k:1000,u:'mm',d:0},
  leer:'Wägebericht 06.10.2021', bezug:'Bezugsebene: Flügelvorderkante.', hbCg:'POH VI',
  empty:{m:391.3,arm:.281,mom:391.3*.281},
  st:[{t:'Pilot + Passagier',f:['pil','cop'],arm:.687,z:'r1'},{t:'Gepäck',f:['bag'],arm:1.62,z:'b1'}],
  tanks:[{k:['rear'],t:'Kraftstoff',arm:-.215}], cap:{rear:74,fl:0,fr:0,aux:0},
  mtom:600, mlm:600, utilMax:0, bagMax:15, aftLim:.435, cgN:[[600,.269]], mac:1.36,
  chart:{x0:.22,x1:.48,dx:.02,y0:350,y1:650,n:[.36,480]},
  felder:{cop:['Rechts',''],bag:['Gepäck','höchstens 15 kg'],fr:['Tank','ausfliegbar 74 L']},
  pruef:n=>[(n('pil')>100||n('cop')>100)&&'Je Sitz sind höchstens 100 kg erlaubt (POH).',n('pil')<55&&'Mindestgewicht des Piloten 55 kg unterschritten (POH).'],
  nText:'Kunstflug und Trudeln verboten.', xw:{to:12,ld:12,w:8,src:'POH, nachgewiesen'}, tag:'Das POH erlaubt nur Tag-VFR.',
  vor:{pwr:'65'}, reise:{src:'POH V.7',note:'Handbuchwerte als IAS. TAS daraus mit der Fahrtmesserkorrektur (V.2) und der Dichte der Standardatmosphäre gerechnet.',v:'ias',
    cas:[[160,158],[170,166],[180,175],[190,184],[200,191],[220,208]],e:{75:{l:'75 % · 5000 U/min',v:195,lph:19,rpm:5000},65:{l:'65 % · 4800 U/min',v:180,lph:17,rpm:4800},55:{l:'55 % · 4300 U/min',v:160,lph:14,rpm:4300}}},
  to:{src:'POH V.3',bed:'600 kg, 5500 U/min, Klappen 15°',cols:[600],alts:[0,2000,4000,6000,8000,10000],temps:[-20,-10,0,10,20],isa:1,d:{600:[[[[103,270],[116,304],[129,338],[142,371],[155,405]],[[126,332],[142,373],[158,415],[173,456],[189,498]],[[158,416],[178,468],[198,520],[217,572],[237,624]],[[196,513],[220,577],[245,642],[269,706],[294,770]],[[232,610],[261,686],[291,763],[320,839],[349,915]],[[269,708],[303,796],[337,885],[370,973],[404,1062]]]]},dg:{600:[[[[124,291],[139,327],[155,364],[170,400],[186,436]],[[152,357],[171,402],[190,447],[209,491],[228,536]],[[190,448],[214,504],[238,560],[261,616],[285,672]],[[235,552],[264,621],[294,691],[323,760],[352,829]],[[280,657],[315,739],[350,822],[385,904],[420,986]],[[324,762],[365,857],[406,953],[446,1048],[487,1143]]]]}},
  ld:{src:'POH V.4',bed:'600 kg',cols:[25,1],colL:{25:'600 kg, Klappen 25°',1:'600 kg, Klappen 0°'},colM:{25:600,1:600},auto:25,alts:[0,2000,4000,6000,8000,10000],temps:[-20,-10,0,10,20],isa:1,
    d:{25:[[[[135,351],[152,395],[169,439],[185,482],[202,526]],[[145,379],[163,426],[182,474],[200,521],[218,568]],[[156,408],[176,459],[196,511],[215,562],[235,613]],[[169,440],[190,495],[212,550],[233,605],[254,660]],[[181,472],[204,531],[227,590],[249,649],[272,708]],[[194,506],[218,568],[243,632],[267,695],[291,758]]]],1:[[[[142,401],[160,451],[178,502],[195,552],[213,602]],[[153,433],[172,487],[192,542],[211,596],[230,650]],[[165,467],[186,525],[207,584],[227,642],[248,700]],[[178,504],[201,567],[223,630],[245,693],[267,756]],[[191,540],[215,607],[239,675],[262,742],[286,810]],[[204,577],[230,649],[256,722],[281,794],[307,866]]]]},dg:{25:[[[[162,378],[182,425],[203,473],[223,520],[243,567]],[[175,408],[197,459],[219,510],[240,561],[262,612]],[[188,440],[212,495],[236,551],[259,606],[283,661]],[[203,474],[228,533],[254,593],[279,652],[304,711]],[[218,509],[245,572],[273,636],[300,699],[327,763]],[[233,545],[262,612],[292,681],[321,749],[350,817]]]],1:[[[[171,430],[192,484],[214,538],[235,591],[256,645]],[[184,464],[207,523],[231,581],[254,639],[277,697]],[[199,500],[224,563],[249,626],[273,688],[298,751]],[[214,540],[241,607],[268,675],[294,742],[321,810]],[[229,578],[258,650],[287,723],[315,795],[344,867]],[[246,619],[277,696],[308,774],[338,851],[369,928]]]]}},
  zuschlag:'Laut POH kommen dazu: Bahnneigung 10 % je 1 %, nasses Gras 10 %, beschädigte Grasnarbe 10 %, hohes Gras (über 8 cm) 20 %, weicher Boden 50 %, Pfützen oder Matsch 30 %. Das trägst du als Sicherheitszuschlag unter „Vorgaben“ ein.',
  lim:{u:'km/h',v:[['V<sub>NE</sub>',252,'roter Strich'],['V<sub>NO</sub>',197,'gelber Bogen 197–252: nur ruhige Luft'],['V<sub>A</sub>',179,''],['V<sub>FE</sub>',126,'weißer Bogen 65–126'],['Grüner Bogen ab',69,'69–197 km/h']],
    vp:[['Bester Steigwinkel V<sub>X</sub>',90,''],['Bestes Steigen V<sub>Y</sub>',110,'4,35 m/s bei 600 kg'],['Anflug',100,''],['Kurzlandung',95,'']],
    vs:{h:['km/h IAS','0°'],r:[['Klappen ein (V<sub>S1</sub>)',63],['Landestellung (V<sub>S0</sub>)',59]],n:'POH, 600 kg.'},
    m:[['Höchstmasse Start und Landung','600 kg',''],['Gepäck','max. 15 kg',''],['Sitz','max. 100 kg je Sitz, Pilot min. 55 kg, allein nur links',''],['Schwerpunkt','269–435 mm',''],['Leermassenschwerpunkt','280–300 mm (gewogen 281 mm)',''],['Lastvielfache','+4 / −2 (V<sub>A</sub>), +4 / −1,5 (V<sub>NE</sub>)',''],['Seitenwind nachgewiesen','22 km/h · 12 kt','']],
    e:[['Motor','Rotax 912 ULS2, 69 kW bei 5500 U/min'],['Dauerdrehzahl','5500 U/min'],['Öltemperatur','50–130 °C'],['Öldruck','min. 0,8, normal 2–5, kalt max. 7 bar'],['Kühlmittel','max. 120 °C'],['Kraftstoffdruck','0,15–0,4 bar']],
    o:[['Kraftstoff','ROZ 95 (kein E10/E85), UL91, AVGAS 100LL',''],['Tank','76 L, ausfliegbar 74 L',''],['Betrieb','Tag-VFR, bis 13000 ft',''],['Schräglage','max. 60°','']]},
  docs:['Flug- und Betriebshandbuch POH-B600-E-D, Ausgabe E-03 (12.2017)','Wägebericht mit Ausrüstungsliste vom 06.10.2021 (391,3 kg, 281 mm)'],
  offen:['<b>Wind.</b> Das POH enthält keine Windkorrektur. Gegenwind wird deshalb nicht angerechnet.','<b>Kennzeichen.</b> Die Datei mit dem Wägebericht heißt D-EQBC, im Bericht steht D-EQCB. Das Dashboard folgt dem Bericht.','<b>Vordere Schwerpunktlage.</b> Laut POH I-13 sind an der vorderen Grenze nur rund 540 kg erreichbar.','<b>Kraftstoffdichte 0,75 kg/L</b> ist eine Annahme, das POH nennt keine.']
};

/* ===== D-MBZR ===== */
FZG['D-MBZR']={
  id:'D-MBZR', typ:'Breezer B400-6 (UL)', typPdf:'Breezer B400-6', geprueft:'29.12.2026', stand:'25.09.2026', cg:{k:1000,u:'mm',d:0},
  leer:'Wägebericht 25.09.2026', bezug:'Bezugsebene: Flügelvorderkante.', hbCg:'Handbuch VI',
  empty:{m:378,arm:.267,mom:378*.267},
  st:[{t:'Pilot + Passagier',f:['pil','cop'],arm:.687,z:'r1'},{t:'Gepäck',f:['bag'],arm:1.62,z:'b1'}],
  tanks:[{k:['rear'],t:'Kraftstoff',arm:-.215}], cap:{rear:74.5,fl:0,fr:0,aux:0},
  mtom:600, mlm:600, utilMax:0, bagMax:10, aftLim:.435, cgN:[[600,.269]],
  chart:{x0:.22,x1:.48,dx:.02,y0:350,y1:650,n:[.36,520]},
  felder:{cop:['Rechts',''],bag:['Gepäck','höchstens 10 kg'],fr:['Tank','ausfliegbar 74,5 L']},
  pruef:(n,W)=>[W.lm<450&&`Landemasse ${f(W.lm,1)} kg unter der Mindestflugmasse von 450 kg.`],
  nText:'Kunstflug und Trudeln verboten.', xw:{to:15,ld:15,w:10,src:'Handbuch, nachgewiesen'}, tag:'Ultraleichtflugzeuge dürfen nur am Tag nach Sichtflugregeln fliegen.',
  vor:{pwr:'195'}, reise:{src:'Handbuch V.4',note:'Handbuchwerte als IAS, laut Handbuch nur Anhaltspunkte. TAS daraus mit der Fahrtmesserkorrektur und der Dichte der Standardatmosphäre gerechnet.',v:'ias',
    cas:[[170,168],[180,177],[190,185],[200,192],[220,212],[230,221],[240,230],[250,239]],e:{225:{l:'225 km/h IAS',v:225,lph:27},195:{l:'195 km/h IAS',v:195,lph:20},175:{l:'175 km/h IAS',v:175,lph:17}}},
  to:{src:'Handbuch V.3',bed:'kurzes Gras, NN, Standardatmosphäre',cols:[600],punkt:1,d:{600:null},dg:{600:[98,268]},ohneHart:'Das Handbuch nennt nur Werte für Gras. Sie gelten hier auch für die befestigte Bahn.'},
  ld:{src:'Handbuch V.3',bed:'volle Klappen, kurzes Gras, NN, Standardatmosphäre',cols:[450,600],colL:{450:'Mindestmasse',600:'600 kg'},punkt:1,d:{450:null,600:null},dg:{450:[140,380],600:[170,440]},ohneHart:'Das Handbuch nennt nur Werte für Gras. Sie gelten hier auch für die befestigte Bahn.'},
  lim:{u:'km/h',v:[['V<sub>NE</sub>',256,'roter Strich'],['V<sub>RA</sub> / V<sub>B</sub>',208,'gelber Bogen 208–256: nur ruhige Luft'],['V<sub>A</sub>',181,''],['V<sub>FE</sub> Stufe 15°',145,''],['V<sub>FE</sub> Stufe 25°',130,''],['V<sub>FE</sub> Stufe 3',119,'weißer Bogen 63–119'],['Grüner Bogen ab',85,'85–208 km/h']],
    vp:[['Bestes Steigen',140,'8,5 m/s'],['Anflug',100,''],['Bestes Gleiten',100,'Gleitzahl 9']],
    vs:{h:['km/h IAS','0°'],r:[['Klappen ein (V<sub>S1</sub>)',66],['Landestellung (V<sub>S0</sub>)',50]],n:'Handbuch, 600 kg.'},
    m:[['Höchstmasse Start und Landung','600 kg',''],['Mindestflugmasse','450 kg',''],['Gepäck','max. 10 kg',''],['Schwerpunkt','269–435 mm',''],['Leermassenschwerpunkt','260–295 mm (gewogen 267 mm)',''],['Seitenwind nachgewiesen','28 km/h · 15 kt; im Schlepp 20 km/h · 11 kt',''],['Gegenwind nachgewiesen','46 km/h · 25 kt','']],
    e:[['Motor','Rotax 916 iS, 117 kW (5 min, 5800 U/min), 101 kW (5500 U/min)'],['Öltemperatur','50–130 °C'],['Öldruck','min. 0,8, normal 2–5, max. 7 bar'],['Kühlmittel','max. 120 °C'],['Kraftstoffdruck','2,9–3,1 bar'],['Ölmenge','2,5–3,0 L']],
    o:[['Kraftstoff','ROZ 95, AVGAS 100LL',''],['Tank','76 L, ausfliegbar 74,5 L',''],['Betrieb','Tag-VFR','']]},
  docs:['Flug- und Betriebshandbuch Breezer B400-6, Rev. 0 (Nov. 2024)','Wägebericht vom 25.09.2026 (378,0 kg, 267 mm), nur Seite 1 von 2'],
  offen:['<b>Start- und Landestrecken</b> stehen im Handbuch nur für NN und Standardatmosphäre auf kurzem Gras, ohne Korrektur für Höhe, Temperatur oder Wind. Liegt der Platz höher oder ist es wärmer, zeigt das Dashboard „keine Daten“ und nennt den Grundwert.','<b>Wägebericht.</b> Seite 2 fehlt in den Unterlagen.','<b>Kraftstoffdichte 0,75 kg/L</b> ist eine Annahme. Das Handbuchbeispiel rechnet direkt in kg.']
};

/* ===== D-MNKP ===== */
FZG['D-MNKP']={
  id:'D-MNKP', typ:'Ikarus C42B (UL)', typPdf:'Ikarus C42B', geprueft:'29.12.2026', stand:'23.01.2023', cg:{k:100,u:'cm',d:1},
  leer:'Wägebericht 23.01.2023', bezug:'Bezugsebene: Flügelvorderkante.', hbCg:'Handbuch 6',
  empty:{m:309.3,arm:.412,mom:309.3*.412},
  st:[{t:'Pilot + Passagier',f:['pil','cop'],arm:.40,z:'r1'},{t:'Gepäck',f:['bag'],arm:.95,z:'b1'}],
  tanks:[{k:['rear'],t:'Kraftstoff',arm:.95}], cap:{rear:null,fl:0,fr:0,aux:0},
  mtom:540, mlm:540, utilMax:0, bagMax:10, aftLim:.56, cgN:[[540,.30]], mac:1.36,
  chart:{x0:.25,x1:.61,dx:.05,y0:300,y1:600,n:[.43,480]},
  felder:{cop:['Rechts',''],bag:['Gepäck','höchstens 10 kg'],fr:['Tank','erst Ausführung wählen']},
  wahl:[{id:'motor',l:'Motor',o:[['UL','Rotax 912 UL (80 PS)'],['ULS','Rotax 912 ULS (100 PS)']],set:(a,v)=>{
      a.to={...a.to,kd:null,cols:[540],d:{540:null},dg:{540:v==='UL'?[170,330]:[115,250]}};
      a.reise={...a.reise,e:{4800:v==='UL'?{l:'4800 U/min',alts:[0],v:[150],lph:[15],rpm:4800}:{l:'4800 U/min',alts:[0],v:[159],lph:[17],rpm:4800}}}}},
    {id:'tank',l:'Tank',o:[['65','1 × 65 L'],['130','2 × 65 L']],set:(a,v)=>{a.cap={...a.cap,rear:+v}; a.felder={...a.felder,fr:['Tank',`fasst ${v} L, nicht ausfliegbare Menge unbekannt`]}}}],
  pruef:n=>[n('pil')+n('cop')<55&&'Mindestzuladung von 55 kg auf den Sitzen unterschritten.'],
  nText:'Kunstflug und Trudeln verboten.', xw:{to:15,ld:15,w:10,src:'Handbuch, nachgewiesen'}, tag:'Ultraleichtflugzeuge dürfen nur am Tag nach Sichtflugregeln fliegen.',
  vor:{pwr:'4800'}, reise:{src:'Handbuch 10.4 und 13.3',note:'Das Handbuch nennt nur Näherungswerte ohne Höhe. Gerechnet wird mit der niedrigsten genannten Geschwindigkeit (10.4) und dem höchsten genannten Verbrauch (13.3).',v:'km/h',e:{4800:{l:'4800 U/min',kd:'Motor nicht gewählt'}}},
  to:{src:'Handbuch 10',bed:'540 kg, kurzes Gras, eben und trocken, NN, 15 °C, windstill',cols:[540],punkt:1,kd:'Motor nicht gewählt (Schritt Kraftstoff, Ausführung)',ohneHart:'Das Handbuch nennt nur Werte für Gras. Sie gelten hier auch für die befestigte Bahn.'},
  ld:{src:'Handbuch',cols:[540],kd:'Das Handbuch enthält keine Landestrecken'},
  lim:{u:'km/h',v:[['V<sub>NE</sub>',222,'roter Strich'],['V<sub>B</sub>',185,'gelber Bogen 185–222: nur ruhige Luft'],['V<sub>A</sub>',163,''],['V<sub>FE</sub>',140,'weißer Bogen 77–140'],['Grüner Bogen ab',88,'88–185 km/h']],
    vp:[['Bester Steigwinkel V<sub>X</sub>',112,''],['Bestes Steigen V<sub>Y</sub>',115,''],['Steigen',120,''],['Anflug',112,''],['Größte Reichweite',145,'']],
    vs:{h:['km/h IAS','0°'],r:[['V<sub>S1</sub>',80],['V<sub>S</sub>',75],['V<sub>S0</sub>',70]],n:'Handbuch, 540 kg.'},
    m:[['Höchstmasse Start und Landung','540 kg',''],['Mindestzuladung','55 kg',''],['Gepäck','max. 10 kg',''],['Schwerpunkt','30–56 cm',''],['Leermassenschwerpunkt','28–46 cm (gewogen 41,2 cm)',''],['Lastvielfache','+4 / −2',''],['Seitenwind nachgewiesen','15 kt','']],
    e:[['Motor','Rotax 912 UL (80 PS) oder 912 ULS (100 PS), siehe offene Punkte'],['Drehzahl','max. 5800, dauernd 5500 U/min'],['Öltemperatur','50–140 °C (UL), 50–130 °C (ULS)'],['Zylinderkopf','max. 150 °C (UL), 135 °C (ULS)'],['Kühlmittel','max. 120 °C'],['Öldruck','2–5, max. 7 bar'],['Kraftstoffdruck','0,15–0,4 bar'],['Ölmenge','2,6–3,05 L']],
    o:[['Tank','1 × 65 L oder 2 × 65 L, siehe offene Punkte',''],['Betrieb','Tag-VFR',''],['Schräglage','max. 60°, kein Trudeln','']]},
  docs:['Flug- und Betriebshandbuch C42B nach LTF-UL 2019, Ausgabe 1, Rev. 3','Wägebericht vom 23.01.2023 (309,3 kg, 41,2 cm)'],
  offen:['<b>Motor und Tank</b> gehen aus den Unterlagen nicht hervor. Erst nach deiner Auswahl im Schritt Kraftstoff gibt es Startstrecke, Reisewerte und Tankgröße.','<b>Landestrecken</b> fehlen im Handbuch.','<b>Startstrecke</b> steht nur für NN und 15 °C. Faktoren für Höhe und Temperatur nennt das Handbuch nur im Abschnitt Schlepp, das Dashboard verwendet sie nicht.','<b>Nicht ausfliegbarer Kraftstoff</b> ist nicht angegeben.','<b>Reisewerte des 912 ULS</b> widersprechen sich: 159 km/h (10.4) gegen 170–180 km/h (13.3).','<b>Kraftstoffdichte 0,75 kg/L</b> ist eine Annahme.']
};

/* ===== D-KGTF ===== */
FZG['D-KGTF']={
  id:'D-KGTF', typ:'Diamond HK 36 TC (Motorsegler)', typPdf:'Diamond HK 36 TC', geprueft:'29.12.2026', stand:'21.09.2018', cg:{k:1000,u:'mm',d:0},
  leer:'Wägebericht 21.09.2018', bezug:'Bezugsebene: Flügelvorderkante an der Wurzel.', hbCg:'FHB 2 und 6',
  empty:{m:577,arm:.3711,mom:577*.3711},
  st:[{t:'Pilot + Passagier',f:['pil','cop'],arm:.143,z:'r1'},{t:'Gepäck',f:['bag'],arm:null,z:'b1'}],
  tanks:[{k:['rear'],t:'Kraftstoff',arm:null}], cap:{rear:null,fl:0,fr:0,aux:0},
  mtom:800, mlm:800, mWarn:[770,'nur nach dem Nachtrag AFM-240-02 (STC 10075706) erlaubt. Dann gelten kleinere Höchstgeschwindigkeiten (V<sub>NE</sub> 256, V<sub>RA</sub> 206 km/h). Der Wägebericht nennt noch 770 kg'], utilMax:0, bagMax:12, aftLim:.43, cgN:[[800,.318]],
  chart:{x0:.28,x1:.46,dx:.02,y0:550,y1:850,n:[.38,690]},
  felder:{cop:['Rechts',''],bag:['Gepäck','höchstens 12 kg'],fr:['Tank','erst Ausführung wählen']},
  wahl:[{id:'tank',l:'Tank',o:[['55','Standardtank 55 L'],['79','Langstreckentank 79 L']],set:(a,v)=>{const x=v==='55'?.727:.824, c=v==='55'?54:77;
    a.st=a.st.map(s=>s.z==='b1'?{...s,arm:x}:s); a.tanks=a.tanks.map(t=>({...t,arm:x})); a.cap={...a.cap,rear:c}; a.felder={...a.felder,fr:['Tank',`ausfliegbar ${c} L`]}}}],
  pruef:n=>[(n('pil')>110||n('cop')>110)&&'Je Sitz sind höchstens 110 kg erlaubt (FHB 2).',n('pil')+n('cop')<55&&'Mindestzuladung von 55 kg auf den Sitzen unterschritten (FHB 2).'],
  nText:'Kunstflug und Trudeln verboten.', xw:{to:16,ld:16,w:11,src:'FHB 5.3.1, nachgewiesen'}, tag:'Das FHB erlaubt Tag-VFR, nachts nur mit passender Ausrüstung.',
  vor:{pwr:'2000'}, reise:{src:'FHB 5.3.7',note:'Handbuchwerte gelten für 5900 ft Druckhöhe und werden in jeder Höhe gleich verwendet.',v:'km/h',e:{
    2000:{l:'2000 U/min · 22,0 inHg',alts:[5900],v:[170],lph:[16.8],rpm:2000},2200:{l:'2200 U/min · 22,7 inHg',alts:[5900],v:[180],lph:[19.6],rpm:2200},2260:{l:'2260 U/min · 23,3 inHg',alts:[5900],v:[190],lph:[23.2],rpm:2260}}},
  to:{src:'FHB 5.3.3',bed:'770 kg, Volllast, ebene Asphaltbahn',cols:[770],alts:[0,1310,2620,3940],temps:[0,15,30],w:[0,5,10],gras:{von:0,pct:20,t:'mindestens 20 % der Rollstrecke'},masse:{ab:770,pct:20,t:'über 770 kg, Nachtrag AFM-240-02'},
    d:{770:[[[[163,262],[190,299],[222,339]],[[187,294],[219,367],[257,385]],[[217,332],[255,383],[301,440]],[[251,378],[298,437],[354,498]]],[[[128,216],[150,247],[175,281]],[[147,243],[174,279],[204,319]],[[170,275],[202,317],[239,364]],[[199,312],[237,362],[283,413]]],[[[96,175],[114,200],[134,229]],[[112,197],[133,227],[157,260]],[[130,224],[156,258],[185,298]],[[153,255],[184,295],[220,337]]]]}},
  ld:{src:'FHB',cols:[770],kd:'Das FHB enthält keine Landestrecken'},
  lim:{u:'km/h',v:[['V<sub>NE</sub> bis 2000 m',261,'246 bis 3000 m, 233 bis 4000 m, 221 bis 5000 m, 210 bis 6000 m; über 770 kg 256'],['V<sub>RA</sub>',210,'über 770 kg 206; gelber Bogen: nur ruhige Luft'],['V<sub>A</sub> bei 770 kg',176,'168 bei 700, 162 bei 650, 155 bei 600 kg; 179 bei 800 kg'],['Bremsklappen gerastet',150,''],['Grüner Bogen ab',86,'86–210 km/h; über 770 kg 88–206']],
    vp:[['Rotieren',80,'ungefähr'],['Abheben',90,'ungefähr'],['Steigen mindestens',95,'V<sub>X</sub>; über 770 kg 99'],['Bestes Steigen V<sub>Y</sub>',110,'4,9 m/s; über 770 kg 112'],['Anflug',105,''],['Bestes Gleiten',105,'Gleitzahl 27'],['Geringstes Sinken',97,'1,18 m/s']],
    vs:{h:['km/h IAS','0°'],r:[['Bremsklappen ein',78],['Bremsklappen aus',81]],n:'FHB 5.2.2, 770 kg. Bei 800 kg 80 und 83 km/h.'},
    m:[['Höchstmasse Start und Landung','770 kg; 800 kg mit Nachtrag AFM-240-02','2'],['Nichttragende Teile','610 kg; 640 kg mit Nachtrag','2'],['Sitz','max. 110 kg je Sitz, mindestens 55 kg Zuladung, allein nur links','2'],['Gepäck','max. 12 kg','2'],['Schwerpunkt','318–430 mm','2'],['Leermassenschwerpunkt','367–443 mm (gewogen 371,1 mm)',''],['Lastvielfache','+5,3 / −2,65 (V<sub>A</sub>), +4,0 / −1,5 (V<sub>NE</sub>), Bremsklappen aus +3,5 / 0','2'],['Seitenwind nachgewiesen','30 km/h · 16 kt','5.3.1']],
    e:[['Motor','Rotax 912 S3 (Drehzahlen am Propeller)'],['Startleistung','2385 U/min, 73,5 kW, höchstens 5 min'],['Dauerleistung','2260 U/min, 69 kW'],['Zylinderkopf','max. 135 °C'],['Öltemperatur','50–130 °C'],['Öldruck','min. 0,8, normal 2–5, max. 7 bar'],['Ölmenge','2,0–3,0 L']],
    o:[['Kraftstoff','AVGAS 100LL, Super (EN 228, ROZ 95)','2.13'],['Tank','55 L (54 ausfliegbar) oder 79 L (77 ausfliegbar)','2'],['Betrieb','Tag-VFR, nachts nur mit Ausrüstung, kein IFR, kein Wolkenflug','2'],['Kunstflug / Trudeln','verboten','4.5.9']]},
  docs:['Flughandbuch HK 36 TC-100, Dok. 3.01.12, Rev. 0 (09.01.2002)','Wägebericht vom 21.09.2018 (577 kg, 371,1 mm)','Nachtrag AFM-240-02 (18.05.2022) und Freigabe vom 20.12.2022 zu STC 10075706 für Werk-Nr. 36605 (800 kg)'],
  offen:['<b>Tank.</b> Ob der 55-L- oder der 79-L-Tank eingebaut ist, steht nirgends ausdrücklich. Davon hängen Hebelarm und Schwerpunkt ab. Erst nach deiner Auswahl im Schritt Kraftstoff wird der Schwerpunkt gerechnet.','<b>800 kg.</b> Die Erhöhung auf 800 kg ist für dieses Flugzeug freigegeben, der Wägebericht von 2018 nennt noch 770 kg. Über 770 kg warnt das Dashboard und rechnet die Startstrecke mit 20 % Zuschlag. Bitte klären, ob der Nachtrag eingetragen ist.','<b>Landestrecken</b> fehlen im FHB.','<b>Druckfehler im FHB, so übernommen:</b> Start 1310 ft/15 °C ohne Wind über 15 m 367 m (vermutlich 337 m, also eher zu lang).','<b>Kraftstoffdichte 0,75 kg/L</b> ist eine Annahme.']
};

/* ===== D-MODL ===== */
FZG['D-MODL']={
  id:'D-MODL', typ:'Aerospool WT9 Dynamic (UL)', typPdf:'WT9 Dynamic', geprueft:'29.12.2026', stand:'22.06.2019', cg:{k:1000,u:'mm',d:0},
  leer:'Wägebericht 22.06.2019', bezug:'Bezugsebene: Vorderkante der mittleren Flügeltiefe (1185 mm).', hbCg:'FHB 2.6',
  empty:{m:304.9,arm:.153,mom:304.9*.153},
  st:[{t:'Pilot + Passagier',f:['pil','cop'],arm:null,z:'r1'},{t:'Gepäck',f:['bag'],arm:null,z:'b1'}],
  tanks:[{k:['fl','fr'],t:'Kraftstoff',arm:null}], cap:{rear:0,fl:34.5,fr:34.5,aux:0},
  mtom:472.5, mlm:472.5, utilMax:0, bagMax:10, aftLim:.3*1.185, cgN:[[472.5,.2*1.185]], mac:1.185,
  chart:{x0:.20,x1:.40,dx:.02,y0:250,y1:550,n:[.296,420]},
  cgKd:'Schwerpunkt: keine Daten. Das Flughandbuch nennt keine Hebelarme für Sitze, Kraftstoff und Gepäck.',
  felder:{cop:['Rechts',''],bag:['Gepäck','höchstens 10 kg'],ffl:['Tank links','ausfliegbar 34,5 L'],ffr:['Tank rechts','ausfliegbar 34,5 L']},
  pruef:n=>[n('pil')<70&&'Pilot unter 70 kg: Ballast nötig (FHB 2.6).'],
  nText:'Kunstflug und Trudeln verboten.', xw:{to:10,ld:10,w:7,src:'FHB'}, tag:'Ultraleichtflugzeuge dürfen nur am Tag nach Sichtflugregeln fliegen.',
  vor:{pwr:'200'}, reise:{src:'FHB 5',note:'Handbuchwerte als IAS für 1000 m Höhe, 100-PS-Motor. TAS daraus mit der Fahrtmesserkorrektur und der Dichte der Standardatmosphäre gerechnet.',v:'ias',
    cas:[[140,135],[160,156],[180,175],[200,195],[220,215],[240,233],[260,252]],e:{230:{l:'4700 U/min · 230 km/h IAS',v:230,lph:16,rpm:4700},220:{l:'4600 U/min · 220 km/h IAS',v:220,lph:15,rpm:4600},210:{l:'4500 U/min · 210 km/h IAS',v:210,lph:13.5,rpm:4500},200:{l:'4500 U/min · 200 km/h IAS',v:200,lph:12.5,rpm:4500},180:{l:'4500 U/min · 180 km/h IAS',v:180,lph:10.7,rpm:4500},160:{l:'4500 U/min · 160 km/h IAS',v:160,lph:9.5,rpm:4500}}},
  to:{src:'FHB 5',bed:'472,5 kg, Klappen 15°, NN, Standardatmosphäre, windstill',cols:[472.5],punkt:1,d:{472.5:[145,290]},dg:{472.5:[165,305]}},
  ld:{src:'FHB 5',bed:'472,5 kg, Klappen 38°, NN, Standardatmosphäre, windstill',cols:[472.5],punkt:1,d:{472.5:[210,520]},dg:{472.5:[200,500]}},
  lim:{u:'km/h',v:[['V<sub>NE</sub>',280,'roter Strich'],['V<sub>RA</sub>',230,'gelber Bogen 230–280: nur ruhige Luft'],['V<sub>A</sub>',165,''],['V<sub>FE</sub>',140,'weißer Bogen 50–140'],['Grüner Bogen ab',70,'70–230 km/h']],
    vp:[['Abheben',75,'ungefähr'],['Bestes Steigen',110,'Klappen ein'],['Anflug',100,'110 bei Turbulenz oder Regen'],['Seitengleitflug höchstens',140,'']],
    vs:{h:['km/h IAS','0°'],r:[['Klappen ein (V<sub>S1</sub>)',60],['Klappen 38° (V<sub>S0</sub>)',50]],n:'FHB 5.2.1, 472,5 kg.'},
    m:[['Höchstmasse Start und Landung','472,5 kg',''],['Pilot','mindestens 70 kg, sonst Ballast','2.6'],['Gepäck','max. 10 kg','2.6'],['Schwerpunkt','20–30 % der mittleren Flügeltiefe',''],['Leermassenschwerpunkt','10–14 % (gewogen 12,9 %)',''],['Lastvielfache','+4 / −2',''],['Seitenwind beim Start','max. 18 km/h · 10 kt',''],['Wind insgesamt','kein Flugbetrieb über 36 km/h · 20 kt','']],
    e:[['Motor','Rotax 912 ULS, 100 PS'],['Drehzahl','1800–5800 U/min'],['Öltemperatur','50–130 °C, normal 90–110 °C'],['Zylinderkopf','max. 135 °C'],['Abgas','max. 860 °C'],['Öldruck','1,5–5 bar']],
    o:[['Kraftstoff','MOGAS, AVGAS 100LL nur vorübergehend',''],['Tanks','2 × 37,5 L, laut FHB ausfliegbar 2 × 34,5 L',''],['Betrieb','Tag-VFR, bis 3000 m, nicht in Vereisung',''],['Schräglage','max. 60°, kein Trudeln','']]},
  zusatz:{t:'Größte Kraftstoffmenge in L nach Besatzung und Gepäck, laut FHB für 285 kg Leermasse',src:'FHB 2.6 · D-MODL wiegt leer 304,9 kg, also 19,9 kg mehr: Werte nicht direkt verwenden',h:['Besatzung kg','ohne Gepäck','5 kg','10 kg'],r:[[70,'voll','voll','voll'],[120,'voll','voll','voll'],[130,'voll','voll',66],[140,66,59,52],[150,52,45,38],[160,38,31,24],[170,24,17,10],[180,10,3,0]]},
  docs:['Flughandbuch WT9 Dynamic, Ausgabe F','Wägebericht vom 22.06.2019 (304,9 kg, 12,9 % der mittleren Flügeltiefe)'],
  offen:['<b>Schwerpunkt im Flug nicht berechenbar.</b> Dem Handbuch fehlen die Hebelarme für Sitze, Tanks und Gepäck. Geprüft wird nur die Masse. Der Hersteller kann die Hebelarme nennen.','<b>Ausfliegbarer Kraftstoff.</b> Das FHB nennt 34,5 L je Tank, bei 37,5 L Inhalt und 0,5 L nicht ausfliegbar wären es aber 37 L. Gerechnet wird mit 34,5 L.','<b>Start- und Landestrecken</b> gelten nur für NN und Standardatmosphäre, ohne Korrekturen. Liegt der Platz höher oder ist es wärmer, zeigt das Dashboard „keine Daten“ und nennt den Grundwert.','<b>Seitenwind.</b> Das FHB nennt den Grenzwert nur für den Start, das Dashboard verwendet ihn auch für die Landung.','<b>Einziehfahrwerk.</b> Ob das Flugzeug eins hat, geht aus den Unterlagen nicht eindeutig hervor.','<b>Kraftstoffdichte 0,75 kg/L</b> ist eine Annahme, das FHB rechnet mit rund 0,72 kg/L.']
};

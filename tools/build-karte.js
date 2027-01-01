// Erzeugt karte/gebiet.js (welche Kartenkacheln zu Deutschland gehören) und karte/plaetze.js (Platzsuche).
// Aufruf: node tools/build-karte.js <ne_10m_admin_0_countries_deu.geojson>   (Natural Earth, gemeinfrei)
const fs=require('fs'), path=require('path'), root=path.join(__dirname,'..'), RAND=25, Z=12, N=2**Z; // RAND: km über die Grenze hinaus
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).features.find(f=>f.properties.ADM0_A3==='DEU');
const rings=(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).map(p=>p[0]);
const km=(a,b)=>Math.hypot((a[0]-b[0])*Math.cos((a[1]+b[1])/2*Math.PI/180),a[1]-b[1])*111.2;
const edge=[]; rings.forEach(r=>{for(let i=1;i<r.length;i++){const n=Math.max(1,Math.ceil(km(r[i-1],r[i])/3)); for(let k=0;k<n;k++) edge.push([r[i-1][0]+(r[i][0]-r[i-1][0])*k/n,r[i-1][1]+(r[i][1]-r[i-1][1])*k/n])}});
const inside=p=>rings.some(r=>{let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++) if((r[i][1]>p[1])!==(r[j][1]>p[1])&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) c=!c; return c});
const near=p=>inside(p)||edge.some(e=>Math.abs(e[1]-p[1])<.4&&km(e,p)<=RAND);
const ll=(x,y)=>[x/N*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/N)))*180/Math.PI];
const xs=edge.map(e=>e[0]), x0=Math.floor((Math.min(...xs)-.6+180)/360*N), x1=Math.ceil((Math.max(...xs)+.6+180)/360*N);
const ty=la=>Math.floor((1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*N), y0=ty(55.6), y1=ty(46.8), rows={}; let n=0;
for(let y=y0;y<=y1;y++){let a=null,b=null; for(let x=x0;x<=x1;x++) if(near(ll(x+.5,y+.5))){a??=x; b=x} if(a!=null){rows[y]=[a,b]; n+=b-a+1}} // je Zeile lückenlos
fs.writeFileSync(path.join(root,'karte/gebiet.js'),`// Deutschland mit ${RAND} km Rand: je Kachelzeile der Stufe ${Z} die erste und letzte Spalte. Erzeugt mit tools/build-karte.js aus Natural Earth (gemeinfrei)\nwindow.GEBIET=${JSON.stringify(rows)};\n`);
global.window={}; require(path.join(root,'assets/flugplaetze.js'));
const pl=window.FLUGPLAETZE.trim().split('\n').filter(l=>{const [,la,lo]=l.split(';'); return near([+lo,+la])});
fs.writeFileSync(path.join(root,'karte/plaetze.js'),`// Lage der Flugplätze für die Suche. Quelle: OurAirports (gemeinfrei), gekürzt aus assets/flugplaetze.js. ICAO;Breite;Länge;Name. Nicht amtlich\nwindow.PLAETZE=\`${pl.join('\n')}\`;\n`);
console.log(n,'Kacheln Stufe 12,',pl.length,'Plätze');

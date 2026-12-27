#!/usr/bin/env node
/* Erzeugt assets/dfs-platzdaten.js aus den AIXM-Dateien der DFS, mit demselben Leser wie im Dashboard (braucht Playwright).
   Aufruf: node tools/build-dfs.js AirportHeliport.xml Runway.xml */
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), root=path.resolve(__dirname,'..');
(async()=>{
  const b=await chromium.launch(), p=await b.newPage(); await p.goto('file://'+path.join(root,'index.html'));
  await p.setInputFiles('#dfsFiles',process.argv.slice(2,4)); await p.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('efmd_dfs')||'{}'); return d.a&&d.r},null,{timeout:120000});
  const d=await p.evaluate(()=>JSON.parse(localStorage.getItem('efmd_dfs'))); await b.close();
  if(d.a.st!==d.r.st) throw new Error('Die beiden Dateien haben verschiedene Stände.');
  const lines=(o)=>'{\n'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(o[k])).join(',\n')+'\n}';
  fs.writeFileSync(path.join(root,'assets/dfs-platzdaten.js'),`/* Platz- und Bahndaten, Stand ${new Date(d.a.st).toISOString().slice(0,10)}
   Rechteinhaberin: DFS Deutsche Flugsicherung GmbH, Angaben der Flugplatzbetreiber (Datensätze AirportHeliport und Runway, https://www.aip.dfs.de/datasets/)
   Lizenz: CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/ – nur nicht kommerzielle Nutzung
   Geändert: aus AIXM 5.1.1 umgewandelt und gekürzt (nur Plätze mit ICAO-Kennung, ausgewählte Angaben, Werte gerundet).
   Erzeugt mit tools/build-dfs.js, nicht von Hand ändern. */
window.DFSDATA={a:{st:${d.a.st},p:${lines(d.a.p)}},r:{st:${d.r.st},b:${lines(d.r.b)}}};
`);
})().catch(e=>{console.error(e.message); process.exit(1)});

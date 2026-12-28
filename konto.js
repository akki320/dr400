/* Anmeldung (Firebase Authentication, E-Mail und Passwort) und Speicherort für abgleich.js (Cloud Firestore).
   Ablage: nutzer/{uid}/plaene/{id} = {rev, geaendert, am, plan}; plan = Listeneintrag als JSON-Text, null = gelöscht. Zugriffsregeln: firebase/firestore.rules */
(()=>{
const cfg=window.FIREBASE_CONFIG, on=!!(cfg&&window.FB);
document.querySelectorAll('[data-konto]').forEach(e=>e.hidden=!on);
if(!on){window.drawSync=()=>{}; if(localStorage.getItem('efmd_tab')==='konto') go('home'); return}
const {initializeApp,initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,getFirestore,collection,doc,getDocs,runTransaction,query,orderBy,limit,serverTimestamp}=FB;
const app=initializeApp(cfg), auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]}), db=getFirestore(app);
if(cfg.emulator){FB.connectAuthEmulator(auth,`http://${cfg.emulator}:9099`,{disableWarnings:true}); FB.connectFirestoreEmulator(db,cfg.emulator,8080)}
let user, known=false; // known: Firebase hat die gespeicherte Anmeldung gelesen

/* ---------- Speicherort ---------- */
const fail=e=>{const c=String(e&&e.code||''), x=new Error('Der Abgleich ist fehlgeschlagen'+(c?` (${c}).`:'.'));
  if(e&&e.conflict) return e;
  if(/unavailable|deadline-exceeded|network-request-failed/.test(c)||e instanceof TypeError) x.offline=true;
  else if(/unauthenticated|user-token-expired|user-disabled|user-not-found|invalid-user-token/.test(c)){x.auth=true; x.message='Die Anmeldung ist abgelaufen.'}
  else if(/permission-denied/.test(c)) x.message='Firebase lehnt den Zugriff ab. Bitte die Sicherheitsregeln und die Nutzer-UID darin prüfen.';
  else if(/resource-exhausted/.test(c)) x.message='Das kostenlose Tageskontingent von Firebase ist aufgebraucht. Morgen geht es weiter.';
  return x};
const net=p=>{let t; return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no({code:'deadline-exceeded'}),20000)})]).catch(e=>{throw fail(e)}).finally(()=>clearTimeout(t))};
const place=uid=>{const col=collection(db,'nutzer',uid,'plaene'); return {
  id:cfg.projectId+'/'+uid,
  list:()=>net(getDocs(col)).then(s=>s.docs.map(d=>{const x=d.data(); let plan=null; if(x.plan) try{plan=JSON.parse(x.plan)}catch(e){plan={}} return {id:d.id,rev:x.rev,plan}})),
  last:()=>net(getDocs(query(col,orderBy('am','desc'),limit(1)))).then(s=>s.docs.length?{id:s.docs[0].id,rev:s.docs[0].data().rev}:null), // am = Serverzeit, unabhängig von der Uhr der Geräte
  put(id,plan,rev){const ref=doc(col,id), neu=Date.now().toString(36)+Math.random().toString(36).slice(2,10);
    return net(runTransaction(db,async t=>{const s=await t.get(ref), is=s.exists()?s.data().rev:null; if(is!==rev) throw Object.assign(new Error('conflict'),{conflict:true});
      t.set(ref,{rev:neu,geaendert:new Date().toISOString(),am:serverTimestamp(),plan:plan?JSON.stringify(plan):null}); return neu}))}}};

/* ---------- Anzeige ---------- */
const clock=s=>{const d=new Date(s); if(!s||isNaN(d)) return ''; const t=d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}); return d.toDateString()===new Date().toDateString()?`heute, ${t} Uhr`:`${d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})}, ${t} Uhr`};
function text(s){const at=clock(s.at);
  return {busy:['','Wird abgeglichen …'],ok:['ok','Abgeglichen '+at],offline:['warn','Ohne Netz. Pläne bleiben auf diesem Gerät und werden später abgeglichen'+(at?` (zuletzt ${at})`:'')+'.'],
    auth:['bad','Bitte neu anmelden.'],error:['bad',s.error]}[s.state]||['','']}
window.drawSync=(s=planSync.status())=>{
  const [c,t]=text(s), relog=s.state==='auth', o=openPlan(), open=user&&s.state==='ok'&&(o?o.dirty||!o.same:unsaved());
  const h=!known?'<div class="lab note">Anmeldung wird geprüft …</div>':!user?`<div class="lab"><b>Nicht angemeldet</b><small>Angemeldet liegen die Pläne dauerhaft in deinem Konto, auf jedem Gerät.</small></div><button class="btn sec noprint" type="button" data-go="konto">Anmelden</button>`:
    `<div class="lab"><b>Dein Konto</b><small class="${c?'t-'+c:''}">${esc(t)}</small>${open?'<small class="t-warn">Die aktuelle Planung ist noch nicht gespeichert und liegt nur auf diesem Gerät.</small>':''}</div><button class="btn sec noprint" type="button" ${relog?'data-go="konto">Anmelden':'id="syncNow">Abgleichen'}</button>`;
  if($('syncRow')._h!==h){$('syncRow').innerHTML=h; $('syncRow')._h=h}
  $('planLocal').hidden=!!user; $('planCloud').hidden=!user;
  $('kontoIn').hidden=!!user&&!relog; $('kontoOn').hidden=!user||relog;
  $('homeKonto').textContent=!known?'':user?(s.state==='ok'?'abgeglichen':s.state==='offline'?'ohne Netz':relog?'neu anmelden':'angemeldet'):'nicht angemeldet';
  if(user){$('kontoMail').textContent=user.email||''; $('kontoSync').textContent=t; $('kontoSync').className=c?'t-'+c:''}
};
const say=(k,t)=>{$('kontoMsgs').innerHTML=t?`<div class="msg ${k}"><div>${esc(t)}</div></div>`:''};
const why=e=>{const c=String(e&&e.code||'');
  if(/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'E-Mail oder Passwort stimmt nicht.';
  if(/invalid-email/.test(c)) return 'Das ist keine gültige E-Mail-Adresse.';
  if(/network-request-failed/.test(c)) return 'Kein Netz. Zum Anmelden wird einmal eine Verbindung gebraucht, danach geht es auch ohne.';
  if(/too-many-requests/.test(c)) return 'Zu viele Versuche. Bitte einige Minuten warten.';
  if(/user-disabled/.test(c)) return 'Dieses Konto ist in Firebase gesperrt.';
  return 'Das hat nicht geklappt'+(c?` (${c}).`:'.')};

/* ---------- Bedienung ---------- */
$('kontoForm').onsubmit=async e=>{e.preventDefault(); const b=$('kontoGo'), m=$('kontoUser').value.trim(), p=$('kontoPass').value;
  if(!m||!p){say('warn','Bitte E-Mail und Passwort eingeben.');return}
  b.disabled=true; b.textContent='Anmelden …'; say();
  try{const again=user&&user.uid; const r=await signInWithEmailAndPassword(auth,m,p); $('kontoPass').value=''; if(again===r.user.uid){user=r.user; planSync.connect(place(user.uid))} go('plans')}catch(x){say('bad',why(x))}
  b.disabled=false; b.textContent='Anmelden'};
$('kontoReset').onclick=async()=>{const m=$('kontoUser').value.trim(); if(!m){say('warn','Bitte zuerst die E-Mail-Adresse eingeben.');$('kontoUser').focus();return}
  try{await sendPasswordResetEmail(auth,m); say('ok','Falls es zu dieser Adresse ein Konto gibt, ist eine E-Mail zum Zurücksetzen unterwegs.')}catch(x){say('bad',why(x))}};
$('kontoOut').onclick=()=>signOut(auth).catch(x=>say('bad',why(x)));
$('kontoNow').onclick=()=>planSync.now();
$('syncRow').addEventListener('click',e=>{if(e.target.id==='syncNow') planSync.now()});
onAuthStateChanged(auth,u=>{known=true; user=u; if(u) planSync.connect(place(u.uid)); else planSync.disconnect(); drawSync()});
drawSync();
})();

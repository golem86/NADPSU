// Зв'язок зі спільною базою (Firebase Auth + Firestore).
// Додаток (index.html) спілкується з цим модулем лише через window.CLOUD та колбеки window.onCloud*.
const V = '10.12.2';
const cfg = window.FB_CONFIG;

if (cfg) {
  try {
    const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
    const { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
    const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
    const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, writeBatch, FieldPath, deleteField, setDoc, getDoc, getDocs, deleteDoc, query, orderBy } = fs;

    const app = initializeApp(cfg);
    const auth = getAuth(app);
    let db;
    try {
      db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    } catch (e) {
      db = initializeFirestore(app, {});
    }

    const EMAIL = { ed: 'editor@naryad.local', vw: 'viewer@naryad.local' };
    const mainDoc = doc(db, 'naryad', 'main');
    const monthsMain = collection(db, 'naryad', 'main', 'months');
    const backRef = collection(db, 'naryad', 'main', 'backups');
    const dayRef = collection(db, 'naryad', 'main', 'daily');
    /* «вітрина» для глядачів: pub/main + pub/main/months — без приміток про відсутність і налаштувань; пише лише редактор */
    const pubRef = doc(db, 'pub', 'main');
    const pubMonthsRef = collection(db, 'pub', 'main', 'months');
    let unsub = [];

    window.CLOUD = {
      /* Повертає 'ed' | 'vw' | null (невірний код). Кидає помилку при проблемах з мережею тощо. */
      async login(code) {
        for (const r of ['ed', 'vw']) {
          try {
            await signInWithEmailAndPassword(auth, EMAIL[r], code);
            return r;
          } catch (e) {
            const c = e && e.code || '';
            if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-login-credentials' || c === 'auth/invalid-password') continue;
            throw e;
          }
        }
        return null;
      },
      logout() { return signOut(auth); },
      /* попередні стани: окремі документи naryad/main/backups/{час} */
      backup(o) { return setDoc(doc(backRef, String(o.t)), o); },
      async listBackups() { const q = await getDocs(query(backRef, orderBy('t', 'desc'))); const r = []; q.forEach((d) => r.push(d.data())); return r; },
      delBackup(t) { return deleteDoc(doc(backRef, String(t))); },
      /* щоденні копії: naryad/main/daily/{рррр-мм-дд} — стан на 00:00 цього дня */
      async dayGet(d) { const s = await getDoc(doc(dayRef, d)); return s.exists() ? s.data() : null; },
      daySet(d, o) { return setDoc(doc(dayRef, d), o); },
      async dayList() { const q = await getDocs(dayRef); const r = []; q.forEach((x) => r.push(x.data())); return r; },
      dayDel(d) { return deleteDoc(doc(dayRef, d)); },
      /* поточний вміст вітрини (для порівняння перед записом) */
      async pubRead() {
        const s = await getDoc(pubRef); const q = await getDocs(pubMonthsRef); const MO = {}; q.forEach((d) => { MO[d.id] = d.data(); });
        return { M: s.exists() ? s.data() : null, MO };
      },
      /* ops: [{k:'people'|'types'|'conf'|'set'|'d', id, val}] ; val === null — видалити */
      write(ops, pub) {
        const mainRef = pub ? pubRef : mainDoc, monthsRef = pub ? pubMonthsRef : monthsMain;
        const b = writeBatch(db);
        for (const o of ops) {
          const v = o.val === null ? deleteField() : o.val;
          if (o.k === 'd') {
            const ref = doc(monthsRef, o.id.slice(0, 7));
            const fp = new FieldPath('d', o.id.slice(8));
            b.set(ref, { d: { [o.id.slice(8)]: v } }, { mergeFields: [fp] });
          } else if (o.k === 'set') {
            b.set(mainRef, { set: v }, { mergeFields: [new FieldPath('set')] });
          } else {
            b.set(mainRef, { [o.k]: { [o.id]: v } }, { mergeFields: [new FieldPath(o.k, o.id)] });
          }
        }
        return b.commit();
      }
    };

    onAuthStateChanged(auth, (u) => {
      unsub.forEach((f) => f());
      unsub = [];
      if (!u) { window.onCloudAuth(null); return; }
      const role = u.email === EMAIL.ed ? 'ed' : 'vw';
      window.onCloudAuth(role);
      const src = role === 'ed' ? { m: mainDoc, ms: monthsMain } : { m: pubRef, ms: pubMonthsRef };
      let M, MO, gotM = false, gotMo = false;
      const push = () => { if (gotM && gotMo) window.onCloudData(M, MO); };
      unsub.push(onSnapshot(src.m, (s) => { M = s.exists() ? s.data() : null; gotM = true; push(); }, (e) => window.onCloudErr(e)));
      unsub.push(onSnapshot(src.ms, (s) => { MO = {}; s.forEach((d) => { MO[d.id] = d.data(); }); gotMo = true; push(); }, (e) => window.onCloudErr(e)));
    });
  } catch (e) {
    window.onCloudErr(e);
  }
}

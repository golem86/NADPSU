// Зв'язок зі спільною базою (Firebase Auth + Firestore).
// Додаток (index.html) спілкується з цим модулем лише через window.CLOUD та колбеки window.onCloud*.
const V = '10.12.2';
const cfg = window.FB_CONFIG;

if (cfg) {
  try {
    const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
    const { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
    const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
    const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, writeBatch, FieldPath, deleteField, setDoc, getDoc, getDocs, deleteDoc, query, orderBy, where, limit, serverTimestamp, runTransaction, terminate, clearIndexedDbPersistence, waitForPendingWrites, disableNetwork, enableNetwork } = fs;

    const app = initializeApp(cfg);
    const auth = getAuth(app);
    let db;
    try {
      db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    } catch (e) {
      db = initializeFirestore(app, {});
    }

        /* редактори, що входять через Google (той самий список — у firestore.rules) */
    const EDITORS = ['mr.antiboom.ua@gmail.com', 'olegkol2006@gmail.com'];
    /* інші редактори — список у admin/editors (додає редактор у налаштуваннях) */
    const adminRef = doc(db, 'admin', 'editors');
    void signInWithEmailAndPassword;
    const auditRef = collection(db, 'audit');
    const isOwner = (u) => !!u && EDITORS.includes((u.email || '').toLowerCase()) && u.emailVerified !== false;
    const mainDoc = doc(db, 'naryad', 'main');
    const monthsMain = collection(db, 'naryad', 'main', 'months');
    const backRef = collection(db, 'naryad', 'main', 'backups');
    const dayRef = collection(db, 'naryad', 'main', 'daily');
    /* «вітрина» для глядачів: pub/main + pub/main/months — без причин відсутності й налаштувань; пише лише редактор */
    const pubRef = doc(db, 'pub', 'main');
    const pubMonthsRef = collection(db, 'pub', 'main', 'months');
    /* pub/main/ahead/{рррр-мм-дд} = {v: день} — дні за межею «Графік наперед»; правила відкривають їх глядачам по одному, коли настає час */
    const pubAheadRef = collection(db, 'pub', 'main', 'ahead');
    const accessRef = collection(db, 'access');
    /* технічна підтримка: support/{id} = {u: пошта глядача, ed: відповідь редактора?, tx, t, n?: хто відповів (якщо не власник), ok?: закрито,
       im?: id фото в supimg, a/b?: «не можу заступити» з/по} ; supimg/{id} = {u, d: JPEG у data-адресі, t} */
    const supRef = collection(db, 'support');
    const supImgRef = collection(db, 'supimg');
    const supPhoto = (b, u, d) => { if (!d) return {}; const r = doc(supImgRef); b.set(r, { u, d, t: serverTimestamp() }); return { im: r.id }; };
    let resyncP = null;
    /* зв'язок саме перервався — пробуємо ще раз, а не вважаємо, що даних немає */
    const getRetry = async (r) => { for (let i = 0; ; i++) { try { return await getDoc(r); } catch (e) { if (i > 3 || !e || e.code !== 'unavailable') throw e; await new Promise((q) => setTimeout(q, 400 * (i + 1))); } } };
    const supWatch = (q) => onSnapshot(q, (s) => {
      const L = [];
      s.forEach((d) => { const v = d.data({ serverTimestamps: 'estimate' }); L.push({ id: d.id, u: v.u, ed: !!v.ed, tx: v.tx, n: v.n || '', im: v.im || '', a: v.a || '', b: v.b || '', ok: !!v.ok, t: v.t && v.t.toMillis ? v.t.toMillis() : Date.now() }); });
      if (window.onCloudSupport) window.onCloudSupport(L);
    }, (e) => { console.error(e); if (window.onCloudSupport) window.onCloudSupport(null); });
    let unsub = [];
    /* Дані бази кешуються в браузері (щоб сайт працював без інтернету). Після виходу або втрати доступу цей кеш стираємо:
       на спільному комп'ютері в ньому лишилися б прізвища й графік. MARK — чий кеш зараз на пристрої (ed | vw). */
    const MARK = 'nar_cache', TRIED = 'nar_wiped';
    const mark = () => { try { return localStorage.getItem(MARK) || ''; } catch (e) { return ''; } };
    const setMark = (v) => { try { v ? localStorage.setItem(MARK, v) : localStorage.removeItem(MARK); } catch (e) { /* без сховища немає й кешу */ } };
    let started = false;
    const wipe = async () => {
      const live = started;
      unsub.forEach((f) => f());
      unsub = [];
      if (live) { try { await terminate(db); } catch (e) { console.error(e); } }
      /* інша вкладка сайту може ще тримати кеш — вона теж закриває його, тому пробуємо кілька разів */
      for (let i = 0; i < 6; i++) {
        try { await clearIndexedDbPersistence(db); setMark(''); break; } catch (e) { await new Promise((r) => setTimeout(r, 400)); }
      }
      /* зупинена база вже не працює — відкриваємо сторінку заново */
      if (live) location.reload();
    };
    /* доступ забрали: стираємо кеш один раз за сеанс вкладки (щоб не перезавантажувати по колу) */
    const wipeOnce = () => { try { if (sessionStorage.getItem(TRIED)) return false; sessionStorage.setItem(TRIED, '1'); } catch (e) { return false; } wipe(); return true; };

    window.CLOUD = {
      /* Вхід через Google: адреси зі списку EDITORS — редактор, будь-яка інша адреса Google подає заявку на перегляд */
      async loginGoogle() {
        const p = new GoogleAuthProvider();
        p.setCustomParameters({ prompt: 'select_account' });
        let cred;
        try { cred = await signInWithPopup(auth, p); }
        catch (e) {
          const c = (e && e.code) || '';
          if (c === 'auth/popup-blocked' || c === 'auth/operation-not-supported-in-this-environment') { await signInWithRedirect(auth, p); return null; }
          if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return null;
          throw e;
        }
        return isOwner(cred.user) ? 'ed' : null;
      },
      email() { return (auth.currentUser && auth.currentUser.email) || ''; },
      /* ім'я в акаунті Google — запасний варіант для профілю */
      gname() { return (auth.currentUser && auth.currentUser.displayName) || ''; },
      /* власник вписує своє ім'я (або іншого власника — who): змінюється лише його запис в info, список редакторів не чіпаємо */
      saveMyName(name, pat, who) {
        const by = (auth.currentUser.email || '').toLowerCase();
        return runTransaction(db, async (tr) => {
          const s = await tr.get(adminRef), D = s.exists() ? s.data() : {};
          const em = who || by, old = (D.info || []).find((i) => i.email === em) || {};
          tr.set(adminRef, { list: D.list || [], info: [...(D.info || []).filter((i) => i.email !== em), Object.assign({}, old, { email: em, name, pat })], by, t: Date.now() });
          tr.set(doc(auditRef), { t: Date.now(), by, n: 1, keys: ['editors|ім’я в профілі'] });
        });
      },
      /* заявки на перегляд: access/{email} — status pending | approved | denied; змінює лише редактор */
      setAccess(email, status, extra) { return setDoc(doc(accessRef, email), Object.assign({ status, by: (auth.currentUser && auth.currentUser.email) || '', t2: Date.now() }, extra || {}), { merge: true }); },
      /* заявка нового користувача: {kind:'cadet'|'officer', grp, name} */
      submitRequest(o) {
        const email = (auth.currentUser.email || '').toLowerCase();
        return setDoc(doc(accessRef, email), { email, name: String(o.name || '').slice(0, 100), status: 'pending', t: Date.now(), kind: o.kind === 'officer' ? 'officer' : 'cadet', grp: String(o.grp || '').slice(0, 12), rank: String(o.rank || '').slice(0, 40), pat: String(o.pat || '').slice(0, 40) });
      },
      /* список груп для форми заявки (публікує редактор) */
      async groups() { const s = await getRetry(doc(db, 'meta', 'groups')); return s.exists() ? (s.data().list || []) : []; },
      setGroups(list) { return setDoc(doc(db, 'meta', 'groups'), { list }); },
      delAccess(email) { return deleteDoc(doc(accessRef, email)); },
      owners: EDITORS,
      /* зміна списку редакторів + одночасно доступ до перегляду:
         o.delAccess — прибрати запис глядача (людина стала редактором);
         o.setAccess — створити запис глядача (людину прибрано з редакторів) */
      editorsChange(o) {
        const by = (auth.currentUser && auth.currentUser.email) || '';
        const b = writeBatch(db);
        b.set(adminRef, { list: o.list, info: o.info || [], by, t: Date.now() });
        if (o.delAccess) b.delete(doc(accessRef, o.delAccess));
        if (o.setAccess) b.set(doc(accessRef, o.setAccess.email), o.setAccess);
        b.set(doc(auditRef), { t: Date.now(), by, n: 1, keys: ['editors|' + o.what] });
        return b.commit();
      },
      /* звернення глядача / відповідь редактора (n — прізвище та ініціали редактора, у власника порожнє; пошти редактора глядач не бачить) */
      supSend(tx, o) {
        const u = (auth.currentUser.email || '').toLowerCase(), b = writeBatch(db), x = o || {};
        b.set(doc(supRef), Object.assign({ u, ed: false, tx, t: serverTimestamp() }, supPhoto(b, u, x.img), x.a ? { a: x.a, b: x.b } : {}));
        return b.commit();
      },
      async supImg(id) { const s = await getDoc(doc(supImgRef, id)); return s.exists() ? s.data().d : ''; },
      supReply(u, tx, close, n, img) {
        const by = (auth.currentUser && auth.currentUser.email) || '', b = writeBatch(db);
        if (tx || img) b.set(doc(supRef), Object.assign({ u, ed: true, tx, t: serverTimestamp() }, n ? { n } : {}, supPhoto(b, u, img)));
        (close || []).forEach((id) => b.update(doc(supRef, id), { ok: true }));
        b.set(doc(auditRef), { t: Date.now(), by, n: 1, keys: ['support|' + u + (tx || img ? '' : '|закрито')] });
        return b.commit();
      },
      /* видалити переписку з глядачем до часу upto (новіше звернення, якого редактор ще не бачив, лишається) */
      async supDel(u, upto) {
        const by = (auth.currentUser && auth.currentUser.email) || '', q = await getDocs(query(supRef, where('u', '==', u))), R = [];
        q.forEach((d) => { const t = d.data().t; if (t && t.toMillis && t.toMillis() <= upto) { R.push(d.ref); const im = d.data().im; if (im) R.push(doc(supImgRef, im)); } });
        for (let i = 0; i < R.length; i += 400) {
          const b = writeBatch(db);
          R.slice(i, i + 400).forEach((x) => b.delete(x));
          if (!i) b.set(doc(auditRef), { t: Date.now(), by, n: R.length, keys: ['support|' + u + '|видалено'] });
          await b.commit();
        }
      },
      /* відкрити з'єднання з базою наново (після «сну» телефона воно може завмерти); незбережені зміни лишаються в черзі */
      resync() {
        if (!resyncP) resyncP = (async () => { try { await disableNetwork(db); } finally { await enableNetwork(db); } })().finally(() => { resyncP = null; });
        return resyncP;
      },
      /* видалити всі переписки до часу upto разом із фото */
      async supDelAll(upto) {
        const by = (auth.currentUser && auth.currentUser.email) || '', q = await getDocs(supRef), R = [];
        q.forEach((d) => { const v = d.data(); if (v.t && v.t.toMillis && v.t.toMillis() <= upto) { R.push(d.ref); if (v.im) R.push(doc(supImgRef, v.im)); } });
        for (let i = 0; i < R.length; i += 400) {
          const b = writeBatch(db);
          R.slice(i, i + 400).forEach((x) => b.delete(x));
          if (!i) b.set(doc(auditRef), { t: Date.now(), by, n: R.length, keys: ['support|усі чати|видалено'] });
          await b.commit();
        }
      },
      /* вихід: спершу дочекатися надсилання змін; якщо не вийшло — 'pending' (вийти все одно: force). Кеш стирає onAuthStateChanged */
      async logout(force) {
        if (!force) {
          try { await Promise.race([waitForPendingWrites(db), new Promise((r, j) => setTimeout(() => j(new Error('timeout')), 4000))]); } catch (e) { return 'pending'; }
        }
        await signOut(auth);
        return '';
      },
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
        const a = await getDocs(pubAheadRef); const AH = {}; a.forEach((d) => { AH[d.id] = d.data().v; });
        return { M: s.exists() ? s.data() : null, MO, AH };
      },
      /* глядач: день наперед, якщо він уже відкритий; інакше null */
      async ahead(d) { try { const s = await getDoc(doc(pubAheadRef, d)); return s.exists() ? s.data().v : null; } catch (e) { return e && e.code === 'permission-denied' ? null : undefined; /* undefined — немає зв'язку, день невідомий */ } },
      /* ops: [{k:'people'|'types'|'conf'|'set'|'d', id, val}] ; val === null — видалити */
      /* історія змін для редакторів (глядачам правила читати audit не дають) */
      async auditList(n) { const q = await getDocs(query(auditRef, orderBy('t', 'desc'), limit(n))); const r = []; q.forEach((d) => r.push(d.data())); return r; },
      write(ops, pub, h) {
        const mainRef = pub ? pubRef : mainDoc, monthsRef = pub ? pubMonthsRef : monthsMain;
        const b = writeBatch(db);
        if (!pub && auth.currentUser) {
          /* журнал змін: лише дописується, змінити чи видалити запис правила не дозволяють */
          const keys = ops.slice(0, 40).map((o) => o.k + '|' + (o.id || '') + (o.val === null ? '|видалено' : ''));
          b.set(doc(auditRef), { t: Date.now(), by: auth.currentUser.email || '', n: ops.length, keys, ...(h || {}) });
        }
        for (const o of ops) {
          const v = o.val === null ? deleteField() : o.val;
          if (o.k === 'ah') {
            const ref = doc(pubAheadRef, o.id);
            if (o.val === null) b.delete(ref); else b.set(ref, { v: o.val });
          } else if (o.k === 'd') {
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

    /* підписка на дані: редактор — основна база, глядач — вітрина */
    const startData = (src, role) => {
      setMark(role);
      try { sessionStorage.removeItem(TRIED); } catch (e) { /* нічого */ }
      let M, MO, gotM = false, gotMo = false;
      const push = () => { if (gotM && gotMo) window.onCloudData(M, MO); };
      return [
        onSnapshot(src.m, (s) => { M = s.exists() ? s.data() : null; gotM = true; push(); }, (e) => window.onCloudErr(e)),
        onSnapshot(src.ms, (s) => { MO = {}; s.forEach((d) => { MO[d.id] = d.data(); }); gotMo = true; push(); }, (e) => window.onCloudErr(e))
      ];
    };

    onAuthStateChanged(auth, async (u) => {
      unsub.forEach((f) => f());
      unsub = [];
      if (!u) { window.onCloudAuth(null); wipe(); return; }
      started = true;
      if (!u.email || u.emailVerified === false) { signOut(auth); return; }
      const email = u.email.toLowerCase();
      let editor = isOwner(u);
      if (!editor) {
        try { const s = await getRetry(adminRef); editor = s.exists() && (s.data().list || []).includes(email); } catch (e) { editor = false; }
        if (auth.currentUser !== u) return;
      }
      if (editor) {
        window.onCloudAuth('ed');
        unsub.push(...startData({ m: mainDoc, ms: monthsMain }, 'ed'));
        unsub.push(onSnapshot(adminRef, (s) => { const L = s.exists() ? (s.data().list || []) : []; if (!isOwner(u) && !L.includes(email)) { location.reload(); return; } if (window.onCloudEditors) window.onCloudEditors(L, s.exists() ? (s.data().info || []) : []); }, () => {}));
        unsub.push(onSnapshot(accessRef, (s) => { const L = []; s.forEach((d) => L.push(d.data())); if (window.onCloudAccessList) window.onCloudAccessList(L); }, () => {}));
        unsub.push(supWatch(query(supRef, orderBy('t', 'desc'), limit(400))));
        return;
      }
      /* інший акаунт Google: подає заявку, перегляд відкривається після схвалення редактором */
      const aref = doc(accessRef, email);
      let dataUn = [];
      const stopData = () => { dataUn.forEach((f) => f()); dataUn = []; };
      unsub.push(stopData);
      unsub.push(onSnapshot(aref, async (s) => {
        if (!s.exists()) {
          stopData();
          /* якщо людину щойно зробили редактором — перезавантажити, щоб відкрився редактор */
          try { const ad = await getRetry(adminRef); if ((ad.data().list || []).includes(email)) { location.reload(); return; } } catch (e) { /* не редактор */ }
          if (mark() && !s.metadata.fromCache && wipeOnce()) return;
          window.onCloudAccess('new');
          return;
        }
        const st = s.data().status;
        /* колишній редактор: у кеші ще повна база — стираємо, далі лише вітрина */
        if (mark() === 'ed' && !s.metadata.fromCache && wipeOnce()) return;
        if (st === 'approved') {
          if (!dataUn.length) { window.onCloudAuth('vw'); window.onCloudMe(s.data().pid || '', s.data()); dataUn = startData({ m: pubRef, ms: pubMonthsRef }, 'vw'); dataUn.push(supWatch(query(supRef, where('u', '==', email)))); }
          else window.onCloudMe(s.data().pid || '', s.data());
        } else {
          stopData();
          if (mark() && !s.metadata.fromCache && wipeOnce()) return;
          window.onCloudAccess(st === 'denied' ? 'denied' : 'pending');
        }
      }, (e) => window.onCloudErr(e)));
    });
  } catch (e) {
    window.onCloudErr(e);
  }
}

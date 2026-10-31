/* 光電時光機：Firebase（Firestore＋匿名登入）連線。介面和練習模式的本機資料庫相同。 */
const V = "10.14.1";
const BASE = `https://www.gstatic.com/firebasejs/${V}/`;

export async function createFirebaseStore(cfg) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(BASE + "firebase-app.js"),
    import(BASE + "firebase-auth.js"),
    import(BASE + "firebase-firestore.js")
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const cred = await A.signInAnonymously(auth);
  const uid = cred.user.uid;
  const ref = p => F.doc(db, p);
  const rows = qs => qs.docs.map(d => ({ id: d.id, ...d.data() }));
  /* 即時監聽出錯（斷線、權限暫時失敗）後，3 秒後自動重新監聽，不會永久停住 */
  const keep = (start, onErr) => {
    let stop = null, closed = false;
    const go = () => { stop = start(e => { console.error(e); onErr && onErr(e); if (!closed) setTimeout(() => { if (!closed) go(); }, 3000); }); };
    go(); return () => { closed = true; stop && stop(); };
  };
  return {
    uid, kind: "firebase",
    get: async p => { const s = await F.getDoc(ref(p)); return s.exists() ? s.data() : null; },
    set: (p, d, merge) => F.setDoc(ref(p), d, merge ? { merge: true } : {}),
    update: (p, patch) => F.updateDoc(ref(p), patch),
    getCol: async p => rows(await F.getDocs(F.collection(db, p))),
    watchDoc: (p, cb, onErr) => keep(err => F.onSnapshot(ref(p), s => cb(s.exists() ? s.data() : null), err), onErr),
    watchCol: (p, cb, onErr) => keep(err => F.onSnapshot(F.collection(db, p), qs => cb(rows(qs)), err), onErr)
  };
}

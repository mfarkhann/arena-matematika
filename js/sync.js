// Sinkron ke Firebase. Memakai proyek Firebase yang sama dengan aplikasi latihan olimpiade
// (matematika-keluarga), tetapi datanya di koleksi terpisah "arena", dan nama aplikasi Firebase
// "arena" supaya login dan simpanan di HP tidak tercampur dengan aplikasi olimpiade.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInAnonymously,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager,
  doc, getDoc, setDoc, deleteDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Nilai ini memang tidak rahasia; keamanan data dijaga oleh firestore.rules.
const firebaseConfig = {
  apiKey: "AIzaSyDX1ryryojk-Ll3pGaJlF9lWajwB_gp2_g",
  authDomain: "matematika-keluarga.firebaseapp.com",
  projectId: "matematika-keluarga",
  storageBucket: "matematika-keluarga.firebasestorage.app",
  messagingSenderId: "423695504597",
  appId: "1:423695504597:web:e8507de825f1a3e6773e5c"
};

const app = initializeApp(firebaseConfig, "arena");
const auth = getAuth(app);
// Cache di HP: jawaban saat sinyal hilang dikirim otomatis begitu online lagi.
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentSingleTabManager() }),
  experimentalAutoDetectLongPolling: true
});
const authReady = new Promise(res => { const off = onAuthStateChanged(auth, () => { off(); res(); }); });

// Kode keluarga tidak pernah dikirim ke server; alamat datanya adalah hash kode itu.
async function famId(code) {
  const bytes = new TextEncoder().encode("arena-matematika:" + code.trim());
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}

window.AWAN = {
  ready: () => authReady,
  user: () => auth.currentUser ? { uid: auth.currentUser.uid, anon: auth.currentUser.isAnonymous, email: auth.currentUser.email } : null,
  famId,
  async pastikanMasuk() { await authReady; if (!auth.currentUser) await signInAnonymously(auth); },
  async infoKeluarga(fid) {
    const s = await getDoc(doc(db, "arena", fid));
    return s.exists() ? { ada: true, owner: s.data().ownerUid } : { ada: false };
  },
  buatKeluarga: fid => setDoc(doc(db, "arena", fid), { ownerUid: auth.currentUser.uid, createdAt: Date.now() }),
  masukOrtu: (e, p) => signInWithEmailAndPassword(auth, e, p),
  daftarOrtu: (e, p) => createUserWithEmailAndPassword(auth, e, p),
  async keluar() { await signOut(auth); await signInAnonymously(auth); },
  simpanAnak: (fid, p) => setDoc(doc(db, "arena", fid, "anak", p.id), {
    nama: p.nama, kelas: p.kelas, diubah: p.diubah || Date.now(), data: JSON.parse(JSON.stringify(p))
  }),
  hapusAnak: (fid, id) => deleteDoc(doc(db, "arena", fid, "anak", id)),
  pantauAnak: (fid, cb, err) => onSnapshot(collection(db, "arena", fid, "anak"), { includeMetadataChanges: true },
    s => cb(s.docs.map(d => d.data().data), s.metadata.fromCache, s.metadata.hasPendingWrites,
      s.docs.filter(d => d.metadata.hasPendingWrites).map(d => d.id)),
    e => { if (err) err(e); })
};
window.dispatchEvent(new Event("awan-siap"));
